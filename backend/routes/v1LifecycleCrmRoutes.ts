import express, { type Request, type Response } from "express";
import { requireAuth, requireAdminOrStaff, type AuthRequest } from "../middleware/auth.ts";
import {
  SUPPORTIVE_SERVICE_CATEGORIES,
  type SupportiveServiceCategoryCode,
} from "../../shared/lifecycleCrmHelpers.ts";
import {
  addToSuppressionList,
  advanceWarrantyClaim,
  computeBusinessReportingSummary,
  createComplaint,
  createCrmFollowUpTask,
  createMaintenancePlan,
  createProductAlert,
  createServiceBooking,
  enqueueMessageJob,
  generateWarrantyCertificate,
  getChannelGovernance,
  getCustomerPortalCompleteWorkspace,
  getOrCreateNotificationPreference,
  getUnifiedCustomer360Profile,
  handleUnsubscribeByToken,
  hydrateChannelGovernance,
  listComplaints,
  listCrmFollowUpTasks,
  listCustomerAssets,
  listDeliveryEvents,
  listMaintenancePlans,
  listMarketingAutomations,
  listMessageJobs,
  listNotificationTemplates,
  listProductAlerts,
  listServiceBookings,
  listSpareParts,
  listSupportiveServiceCatalog,
  listSuppressionEntries,
  listTechnicians,
  listWarrantyCertificates,
  listWarrantyClaims,
  listWarrantyRules,
  logMaintenanceRecord,
  recordProductView,
  registerCustomerAsset,
  removeFromSuppressionList,
  retryMessageJob,
  sendMaintenanceReminder,
  submitWarrantyClaim,
  toggleMarketingAutomation,
  transferAssetOwnership,
  triggerMarketingWorkflow,
  updateChannelGovernance,
  updateComplaint,
  updateCrmFollowUpTaskStatus,
  updateNotificationPreference,
  updateServiceBooking,
  upsertNotificationTemplate,
  upsertSparePart,
  upsertTechnician,
  upsertWarrantyRule,
  verifyExternalAsset,
} from "../db/lifecycleCrmRepositories.ts";
import { getCustomerUsers } from "../db/users.ts";
import { getCmsDoc, setCmsDoc } from "../db/repositories.ts";
import { isOperatorRole } from "../../shared/roleHelpers.ts";
import { getSafeErrorMessage } from "../utils/errorResponse.ts";

export const v1LifecycleCrmRouter = express.Router();

function isAdmin(req: AuthRequest): boolean {
  return isOperatorRole(req.user?.role);
}

function getSafePublicGovernance() {
  const gov = getChannelGovernance();
  // Never expose SMTP credentials or API secrets
  return {
    smtp: {
      host: gov.smtp.host,
      port: gov.smtp.port,
      secure: gov.smtp.secure,
      fromAddress: gov.smtp.fromAddress,
      senderDomain: gov.smtp.senderDomain,
      spfVerified: gov.smtp.spfVerified,
      dkimVerified: gov.smtp.dkimVerified,
      dmarcVerified: gov.smtp.dmarcVerified,
      configuredViaEnv: gov.smtp.configuredViaEnv,
    },
    whatsapp: { ...gov.whatsapp },
    sms: { ...gov.sms },
    marketingFrequencyCapPerWeek: gov.marketingFrequencyCapPerWeek,
  };
}

// ============================================================================
// PHASE 076: ADVANCED CUSTOMER PORTAL WORKSPACE & SAVED DESIGNS
// ============================================================================

v1LifecycleCrmRouter.get("/portal/workspace", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.userId;
    const email = req.user?.email || "";
    if (!userId) {
      return res.status(401).json({ message: "Authenticated user ID is required." });
    }
    const workspace = await getCustomerPortalCompleteWorkspace(userId, email);
    const savedDesigns = await getCmsDoc<Record<string, unknown[]>>("customer_saved_designs", {});
    const userKey = String(userId);
    return res.json({
      ...workspace,
      savedDesigns: Array.isArray(savedDesigns[userKey]) ? savedDesigns[userKey] : [],
    });
  } catch (err) {
    return res.status(500).json({ message: getSafeErrorMessage(err) });
  }
});

v1LifecycleCrmRouter.post("/portal/saved-designs", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.userId;
    if (!userId) return res.status(401).json({ message: "Authentication required." });
    const designId = String(req.body?.productId || req.body?.designId || "").trim();
    const productName = String(req.body?.productName || "").trim();
    if (!designId || !productName) {
      return res.status(400).json({ message: "productId and productName are required." });
    }
    const allSaved = await getCmsDoc<Record<string, Array<{ id: string; productId: string; productName: string; coverImage?: string; finishNote?: string; savedAt: string }>>>(
      "customer_saved_designs",
      {}
    );
    const key = String(userId);
    const list = Array.isArray(allSaved[key]) ? [...allSaved[key]] : [];
    if (!list.some((d) => d.productId === designId)) {
      list.unshift({
        id: `SD-${Date.now()}`,
        productId: designId,
        productName,
        coverImage: String(req.body?.coverImage || ""),
        finishNote: String(req.body?.finishNote || ""),
        savedAt: new Date().toISOString(),
      });
    }
    allSaved[key] = list;
    await setCmsDoc("customer_saved_designs", allSaved as unknown as Record<string, unknown>, userId);
    return res.status(201).json({ data: list });
  } catch (err) {
    return res.status(500).json({ message: getSafeErrorMessage(err) });
  }
});

v1LifecycleCrmRouter.delete("/portal/saved-designs/:productId", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.userId;
    if (!userId) return res.status(401).json({ message: "Authentication required." });
    const productId = String(req.params.productId || "");
    const allSaved = await getCmsDoc<Record<string, Array<{ productId: string }>>>("customer_saved_designs", {});
    const key = String(userId);
    const list = (Array.isArray(allSaved[key]) ? allSaved[key] : []).filter((d) => d.productId !== productId);
    allSaved[key] = list;
    await setCmsDoc("customer_saved_designs", allSaved as unknown as Record<string, unknown>, userId);
    return res.json({ data: list });
  } catch (err) {
    return res.status(500).json({ message: getSafeErrorMessage(err) });
  }
});

// ============================================================================
// PHASE 077: DIGITAL PRODUCT OWNERSHIP REGISTER
// ============================================================================

v1LifecycleCrmRouter.get("/assets", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const targetCustomerId = isAdmin(req) && req.query.customerUserId
      ? Number(req.query.customerUserId)
      : isAdmin(req)
        ? undefined
        : req.user?.userId;
    const assets = await listCustomerAssets(targetCustomerId);
    return res.json({ data: assets });
  } catch (err) {
    return res.status(500).json({ message: getSafeErrorMessage(err) });
  }
});

v1LifecycleCrmRouter.post("/assets/register", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const body = req.body || {};
    const productName = String(body.productName || "").trim();
    if (!productName) {
      return res.status(400).json({ message: "Product name is required to register an asset." });
    }
    const targetUserId = isAdmin(req) && body.customerUserId ? Number(body.customerUserId) : Number(req.user?.userId || 0);
    const asset = await registerCustomerAsset({
      customerUserId: targetUserId,
      customerEmail: String(body.customerEmail || req.user?.email || ""),
      customerName: String(body.customerName || req.user?.name || req.user?.email || "Client"),
      orderId: body.orderId ? Number(body.orderId) : null,
      orderCode: body.orderCode ? String(body.orderCode) : "",
      productId: String(body.productId || `EXT-${Date.now().toString(36).toUpperCase()}`),
      productName,
      variantLabel: body.variantLabel ? String(body.variantLabel) : "Standard Specification",
      serialNumber: String(body.serialNumber || `SN-${Date.now().toString(36).toUpperCase()}`),
      ownershipSource: body.ownershipSource === "EXTERNAL_REGISTRATION" ? "EXTERNAL_REGISTRATION" : "INNOVISTA_PURCHASE",
      purchaseDate: body.purchaseDate ? String(body.purchaseDate) : undefined,
      handoverDate: body.handoverDate ? String(body.handoverDate) : undefined,
      externalRetailer: body.externalRetailer ? String(body.externalRetailer) : undefined,
      locationLabel: body.locationLabel ? String(body.locationLabel) : undefined,
      addressLine: body.addressLine ? String(body.addressLine) : undefined,
      city: body.city ? String(body.city) : undefined,
      floorOrRoom: body.floorOrRoom ? String(body.floorOrRoom) : undefined,
      proofDocumentUrl: body.proofDocumentUrl ? String(body.proofDocumentUrl) : undefined,
      proofDocumentTitle: body.proofDocumentTitle ? String(body.proofDocumentTitle) : undefined,
    });
    return res.status(201).json({ message: "Asset registered", data: asset });
  } catch (err) {
    return res.status(500).json({ message: getSafeErrorMessage(err) });
  }
});

v1LifecycleCrmRouter.patch("/assets/:id/verify", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const assetId = Number(req.params.id);
    const status = req.body?.status === "REJECTED" ? "REJECTED" : "VERIFIED";
    const updated = await verifyExternalAsset(
      assetId,
      status,
      req.user?.email || "admin",
      req.body?.note ? String(req.body.note) : undefined
    );
    if (!updated) return res.status(404).json({ message: "Asset not found." });
    return res.json({ message: `Asset marked ${status}`, data: updated });
  } catch (err) {
    return res.status(500).json({ message: getSafeErrorMessage(err) });
  }
});

v1LifecycleCrmRouter.post("/assets/:id/transfer", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const assetId = Number(req.params.id);
    const newOwnerEmail = String(req.body?.newOwnerEmail || "").trim();
    const newOwnerName = String(req.body?.newOwnerName || "").trim();
    if (!newOwnerEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newOwnerEmail)) {
      return res.status(400).json({ message: "Valid transferee email is required." });
    }
    const updated = await transferAssetOwnership({
      assetId,
      currentOwnerUserId: Number(req.user?.userId || 0),
      newOwnerEmail,
      newOwnerName: newOwnerName || newOwnerEmail.split("@")[0],
      newLocationAddress: req.body?.newLocationAddress ? String(req.body.newLocationAddress) : undefined,
      actorEmail: req.user?.email || "customer",
      authorizedByAdmin: isAdmin(req),
    });
    if (!updated) return res.status(404).json({ message: "Asset not found." });
    return res.json({ message: "Authorized ownership transfer recorded", data: updated });
  } catch (err) {
    return res.status(403).json({ message: getSafeErrorMessage(err) });
  }
});

// ============================================================================
// PHASES 078-081: WARRANTY RULES ENGINE, CERTIFICATES & CLAIM WORKFLOW
// ============================================================================

v1LifecycleCrmRouter.get("/warranties/rules", async (_req: Request, res: Response) => {
  try {
    const rules = await listWarrantyRules();
    return res.json({ data: rules });
  } catch (err) {
    return res.status(500).json({ message: getSafeErrorMessage(err) });
  }
});

v1LifecycleCrmRouter.post("/warranties/rules", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const body = req.body || {};
    if (!body.name || !body.periodLabel) {
      return res.status(400).json({ message: "Rule name and periodLabel are required." });
    }
    const rule = await upsertWarrantyRule({
      ...body,
      durationMonths: Number(body.durationMonths || 24),
    });
    return res.status(201).json({ message: "Warranty rule saved", data: rule });
  } catch (err) {
    return res.status(500).json({ message: getSafeErrorMessage(err) });
  }
});

v1LifecycleCrmRouter.get("/warranties/certificates", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const customerId = isAdmin(req) ? undefined : req.user?.userId;
    const certs = await listWarrantyCertificates(customerId);
    return res.json({ data: certs });
  } catch (err) {
    return res.status(500).json({ message: getSafeErrorMessage(err) });
  }
});

v1LifecycleCrmRouter.post("/warranties/certificates", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const body = req.body || {};
    if (!body.customerUserId || !body.customerEmail || !body.productName) {
      return res.status(400).json({ message: "customerUserId, customerEmail, and productName are required." });
    }
    const cert = await generateWarrantyCertificate({
      assetId: body.assetId ? Number(body.assetId) : null,
      orderId: body.orderId ? Number(body.orderId) : null,
      customerUserId: Number(body.customerUserId),
      customerEmail: String(body.customerEmail),
      customerName: String(body.customerName || body.customerEmail),
      productId: String(body.productId || "*"),
      productName: String(body.productName),
      variantLabel: body.variantLabel ? String(body.variantLabel) : "Standard",
      supplierName: body.supplierName ? String(body.supplierName) : undefined,
      installationCompleted: body.installationCompleted !== false,
    });
    return res.status(201).json({ message: "Digital warranty certificate issued with policy snapshot", data: cert });
  } catch (err) {
    return res.status(500).json({ message: getSafeErrorMessage(err) });
  }
});

v1LifecycleCrmRouter.get("/warranties/claims", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const customerId = isAdmin(req) ? undefined : req.user?.userId;
    const claims = await listWarrantyClaims(customerId);
    return res.json({ data: claims });
  } catch (err) {
    return res.status(500).json({ message: getSafeErrorMessage(err) });
  }
});

v1LifecycleCrmRouter.post("/warranties/claims", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const body = req.body || {};
    const certificateId = Number(body.certificateId);
    if (!Number.isFinite(certificateId) || !body.issueSummary) {
      return res.status(400).json({ message: "certificateId and issueSummary are required." });
    }
    const claims = await listWarrantyCertificates(isAdmin(req) ? undefined : req.user?.userId);
    if (!claims.some((c) => c.id === certificateId)) {
      return res.status(403).json({ message: "You may only file claims on your own warranty certificates." });
    }
    const claim = await submitWarrantyClaim({
      certificateId,
      customerUserId: Number(req.user?.userId || 0),
      customerName: String(req.user?.name || req.user?.email || "Client"),
      customerEmail: String(req.user?.email || ""),
      issueSummary: String(body.issueSummary),
      issueDetails: String(body.issueDetails || body.issueSummary),
      evidenceUrls: Array.isArray(body.evidenceUrls) ? body.evidenceUrls.map(String) : [],
    });
    return res.status(201).json({ message: "Warranty claim submitted", data: claim });
  } catch (err) {
    return res.status(400).json({ message: getSafeErrorMessage(err) });
  }
});

v1LifecycleCrmRouter.patch("/warranties/claims/:id", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const claimId = Number(req.params.id);
    const body = req.body || {};
    const nextStatus = String(body.status || "");

    // Customers may only move a claim to ACCEPTED_CLOSED or ESCALATED_COMPLAINT on their own claim
    if (!isAdmin(req)) {
      const ownClaims = await listWarrantyClaims(req.user?.userId);
      if (!ownClaims.some((c) => c.id === claimId)) {
        return res.status(403).json({ message: "Forbidden: Not your warranty claim." });
      }
      if (nextStatus !== "ACCEPTED_CLOSED" && nextStatus !== "ESCALATED_COMPLAINT") {
        return res.status(403).json({ message: "Only administrators can perform claim reviews or technician assignment." });
      }
    }

    const updated = await advanceWarrantyClaim(claimId, {
      status: nextStatus as never,
      coverageDecision: body.coverageDecision,
      decisionReason: body.decisionReason,
      resolutionType: body.resolutionType,
      assignedTechnicianId: body.assignedTechnicianId ? Number(body.assignedTechnicianId) : undefined,
      assignedTechnicianName: body.assignedTechnicianName,
      customerAccepted: typeof body.customerAccepted === "boolean" ? body.customerAccepted : undefined,
      customerAcceptanceNote: body.customerAcceptanceNote,
      actorEmail: req.user?.email || "user",
      note: body.note ? String(body.note) : undefined,
    });
    if (!updated) return res.status(404).json({ message: "Warranty claim not found." });
    return res.json({ message: "Warranty claim updated", data: updated });
  } catch (err) {
    return res.status(500).json({ message: getSafeErrorMessage(err) });
  }
});

// ============================================================================
// PHASE 082: MAINTENANCE MANAGEMENT
// ============================================================================

v1LifecycleCrmRouter.get("/maintenance", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const plans = await listMaintenancePlans(isAdmin(req) ? undefined : req.user?.userId);
    return res.json({ data: plans });
  } catch (err) {
    return res.status(500).json({ message: getSafeErrorMessage(err) });
  }
});

v1LifecycleCrmRouter.post("/maintenance", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const body = req.body || {};
    if (!body.customerUserId || !body.productName) {
      return res.status(400).json({ message: "customerUserId and productName are required." });
    }
    const plan = await createMaintenancePlan({
      assetId: body.assetId ? Number(body.assetId) : null,
      customerUserId: Number(body.customerUserId),
      customerEmail: String(body.customerEmail || ""),
      productId: String(body.productId || "*"),
      productName: String(body.productName),
      basis: body.basis === "QUALIFIED_REVIEW" ? "QUALIFIED_REVIEW" : "MANUFACTURER_INSTRUCTION",
      intervalDays: Number(body.intervalDays || 180),
      recommendedTasks: Array.isArray(body.recommendedTasks) ? body.recommendedTasks.map(String) : undefined,
    });
    return res.status(201).json({ message: "Maintenance schedule created", data: plan });
  } catch (err) {
    return res.status(500).json({ message: getSafeErrorMessage(err) });
  }
});

v1LifecycleCrmRouter.post("/maintenance/:id/records", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const planId = Number(req.params.id);
    const body = req.body || {};
    const updated = await logMaintenanceRecord(planId, {
      technicianName: String(body.technicianName || req.user?.name || "Innovista Field Engineer"),
      summary: String(body.summary || "Scheduled inspection & preventive servicing completed."),
      serviceReportUrl: body.serviceReportUrl ? String(body.serviceReportUrl) : undefined,
      recommendations: body.recommendations ? String(body.recommendations) : undefined,
      conditionScore: body.conditionScore ? Number(body.conditionScore) : 5,
    });
    if (!updated) return res.status(404).json({ message: "Maintenance plan not found." });
    return res.json({ message: "Maintenance record logged", data: updated });
  } catch (err) {
    return res.status(500).json({ message: getSafeErrorMessage(err) });
  }
});

v1LifecycleCrmRouter.post("/maintenance/:id/remind", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const updated = await sendMaintenanceReminder(Number(req.params.id));
    if (!updated) return res.status(404).json({ message: "Maintenance plan not found." });
    return res.json({ message: "Maintenance reminder dispatched", data: updated });
  } catch (err) {
    return res.status(500).json({ message: getSafeErrorMessage(err) });
  }
});

// ============================================================================
// PHASES 083-087: SUPPORTIVE SERVICES, BOOKINGS, TECHNICIANS, SPARE PARTS, COMPLAINTS
// ============================================================================

v1LifecycleCrmRouter.get("/services/catalog", (_req: Request, res: Response) => {
  return res.json({ data: listSupportiveServiceCatalog() });
});

v1LifecycleCrmRouter.get("/services/bookings", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const bookings = await listServiceBookings(isAdmin(req) ? undefined : req.user?.userId);
    return res.json({ data: bookings });
  } catch (err) {
    return res.status(500).json({ message: getSafeErrorMessage(err) });
  }
});

v1LifecycleCrmRouter.post("/services/bookings", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const body = req.body || {};
    const cat = SUPPORTIVE_SERVICE_CATEGORIES.find((c) => c.code === body.serviceCategory);
    if (!cat || !body.productName || !body.serviceLocation || !body.preferredDate) {
      return res.status(400).json({ message: "Valid serviceCategory, productName, serviceLocation, and preferredDate are required." });
    }
    const booking = await createServiceBooking({
      customerUserId: Number(req.user?.userId || 0),
      customerName: String(req.user?.name || req.user?.email || "Client"),
      customerEmail: String(req.user?.email || ""),
      assetId: body.assetId ? Number(body.assetId) : null,
      isExternalProduct: Boolean(body.isExternalProduct),
      productName: String(body.productName),
      serviceCategory: cat.code as SupportiveServiceCategoryCode,
      description: String(body.description || cat.description),
      photoUrls: Array.isArray(body.photoUrls) ? body.photoUrls.map(String) : [],
      serviceLocation: String(body.serviceLocation),
      preferredDate: String(body.preferredDate),
      preferredTimeWindow: body.preferredTimeWindow ? String(body.preferredTimeWindow) : "09:00 - 12:00",
    });
    return res.status(201).json({ message: "Service booking submitted with quotation", data: booking });
  } catch (err) {
    return res.status(500).json({ message: getSafeErrorMessage(err) });
  }
});

v1LifecycleCrmRouter.patch("/services/bookings/:id", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const bookingId = Number(req.params.id);
    const body = req.body || {};
    if (!isAdmin(req)) {
      const own = await listServiceBookings(req.user?.userId);
      if (!own.some((b) => b.id === bookingId)) {
        return res.status(403).json({ message: "Forbidden: Not your service booking." });
      }
      // Customer can only accept/decline quote, cancel, or rate completed booking
      const updated = await updateServiceBooking(bookingId, {
        quoteStatus: body.quoteStatus === "ACCEPTED" || body.quoteStatus === "DECLINED" ? body.quoteStatus : undefined,
        status: body.status === "CANCELLED" ? "CANCELLED" : undefined,
        customerRating: typeof body.customerRating === "number" ? body.customerRating : undefined,
        note: body.note ? String(body.note) : undefined,
      });
      if (!updated) return res.status(404).json({ message: "Service booking not found." });
      return res.json({ message: "Service booking updated", data: updated });
    }

    const updated = await updateServiceBooking(bookingId, body);
    if (!updated) return res.status(404).json({ message: "Service booking not found." });
    return res.json({ message: "Service booking updated", data: updated });
  } catch (err) {
    return res.status(500).json({ message: getSafeErrorMessage(err) });
  }
});

v1LifecycleCrmRouter.get("/technicians", requireAdminOrStaff, async (_req: AuthRequest, res: Response) => {
  try {
    return res.json({ data: await listTechnicians() });
  } catch (err) {
    return res.status(500).json({ message: getSafeErrorMessage(err) });
  }
});

v1LifecycleCrmRouter.post("/technicians", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const body = req.body || {};
    if (!body.name || !body.email || !body.phone) {
      return res.status(400).json({ message: "Technician name, email, and phone are required." });
    }
    const saved = await upsertTechnician(body);
    return res.status(201).json({ message: "Technician profile saved", data: saved });
  } catch (err) {
    return res.status(500).json({ message: getSafeErrorMessage(err) });
  }
});

v1LifecycleCrmRouter.get("/spare-parts", requireAuth, async (_req: AuthRequest, res: Response) => {
  try {
    return res.json({ data: await listSpareParts() });
  } catch (err) {
    return res.status(500).json({ message: getSafeErrorMessage(err) });
  }
});

v1LifecycleCrmRouter.post("/spare-parts", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const body = req.body || {};
    if (!body.partSku || !body.name) {
      return res.status(400).json({ message: "partSku and name are required." });
    }
    const saved = await upsertSparePart(body);
    return res.status(201).json({ message: "Spare part saved", data: saved });
  } catch (err) {
    return res.status(500).json({ message: getSafeErrorMessage(err) });
  }
});

v1LifecycleCrmRouter.get("/complaints", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const list = await listComplaints(isAdmin(req) ? undefined : req.user?.userId);
    return res.json({ data: list });
  } catch (err) {
    return res.status(500).json({ message: getSafeErrorMessage(err) });
  }
});

v1LifecycleCrmRouter.post("/complaints", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const body = req.body || {};
    if (!body.subject || !body.description) {
      return res.status(400).json({ message: "Complaint subject and description are required." });
    }
    const created = await createComplaint({
      customerUserId: Number(req.user?.userId || 0),
      customerName: String(req.user?.name || req.user?.email || "Client"),
      customerEmail: String(req.user?.email || ""),
      relatedType: body.relatedType || "GENERAL",
      relatedRef: body.relatedRef ? String(body.relatedRef) : "",
      subject: String(body.subject),
      description: String(body.description),
      escalationLevel: body.escalationLevel || "L1_SUPPORT",
    });
    return res.status(201).json({ message: "Complaint logged with SLA response deadline", data: created });
  } catch (err) {
    return res.status(500).json({ message: getSafeErrorMessage(err) });
  }
});

v1LifecycleCrmRouter.patch("/complaints/:id", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const complaintId = Number(req.params.id);
    const body = req.body || {};
    if (!isAdmin(req)) {
      const own = await listComplaints(req.user?.userId);
      if (!own.some((c) => c.id === complaintId)) {
        return res.status(403).json({ message: "Forbidden: Not your complaint." });
      }
      // Customer can submit CSAT satisfaction rating/comment or request escalation
      const updated = await updateComplaint(complaintId, {
        satisfactionScore: typeof body.satisfactionScore === "number" ? body.satisfactionScore : undefined,
        satisfactionComment: body.satisfactionComment ? String(body.satisfactionComment) : undefined,
        escalationLevel: body.escalationLevel === "L2_SUPERVISOR" || body.escalationLevel === "L3_MANAGEMENT" ? body.escalationLevel : undefined,
      });
      if (!updated) return res.status(404).json({ message: "Complaint not found." });
      return res.json({ message: "Complaint feedback updated", data: updated });
    }
    const updated = await updateComplaint(complaintId, body);
    if (!updated) return res.status(404).json({ message: "Complaint not found." });
    return res.json({ message: "Complaint updated", data: updated });
  } catch (err) {
    return res.status(500).json({ message: getSafeErrorMessage(err) });
  }
});

// ============================================================================
// PHASE 088: CENTRALIZED CRM
// ============================================================================

v1LifecycleCrmRouter.get("/crm/customers", requireAdminOrStaff, async (_req: AuthRequest, res: Response) => {
  try {
    const customers = await getCustomerUsers();
    return res.json({
      data: customers.map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        phone: u.phone || "",
        company: u.company || "",
        businessTier: u.businessTier || "REGULAR",
        accountStatus: u.accountStatus,
        isVerified: Boolean(u.isVerified),
        createdAt: u.createdAt,
      })),
    });
  } catch (err) {
    return res.status(500).json({ message: getSafeErrorMessage(err) });
  }
});

v1LifecycleCrmRouter.get("/crm/customers/:id", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const profile = await getUnifiedCustomer360Profile(Number(req.params.id));
    if (!profile) return res.status(404).json({ message: "Customer profile not found." });
    return res.json({ data: profile });
  } catch (err) {
    return res.status(500).json({ message: getSafeErrorMessage(err) });
  }
});

v1LifecycleCrmRouter.get("/crm/tasks", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const customerUserId = req.query.customerUserId ? Number(req.query.customerUserId) : undefined;
    return res.json({ data: await listCrmFollowUpTasks(customerUserId) });
  } catch (err) {
    return res.status(500).json({ message: getSafeErrorMessage(err) });
  }
});

v1LifecycleCrmRouter.post("/crm/tasks", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const body = req.body || {};
    if (!body.customerUserId || !body.title) {
      return res.status(400).json({ message: "customerUserId and title are required." });
    }
    const created = await createCrmFollowUpTask({
      customerUserId: Number(body.customerUserId),
      customerEmail: String(body.customerEmail || ""),
      assignedStaffEmail: String(body.assignedStaffEmail || req.user?.email || "crm@innovista.lk"),
      title: String(body.title),
      channel: body.channel || "CALL",
      dueAt: body.dueAt ? String(body.dueAt) : undefined,
      priority: body.priority || "MEDIUM",
      notes: body.notes ? String(body.notes) : "",
    });
    return res.status(201).json({ message: "CRM follow-up task scheduled", data: created });
  } catch (err) {
    return res.status(500).json({ message: getSafeErrorMessage(err) });
  }
});

v1LifecycleCrmRouter.patch("/crm/tasks/:id", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const updated = await updateCrmFollowUpTaskStatus(Number(req.params.id), req.body?.status || "COMPLETED");
    if (!updated) return res.status(404).json({ message: "CRM task not found." });
    return res.json({ message: "Task updated", data: updated });
  } catch (err) {
    return res.status(500).json({ message: getSafeErrorMessage(err) });
  }
});

// ============================================================================
// PHASES 089-092: COMMUNICATION ORCHESTRATION, SMTP, WHATSAPP, SMS, PREFS
// ============================================================================

v1LifecycleCrmRouter.get("/comms/templates", requireAdminOrStaff, async (_req: AuthRequest, res: Response) => {
  return res.json({ data: await listNotificationTemplates() });
});

v1LifecycleCrmRouter.post("/comms/templates", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const body = req.body || {};
    if (!body.templateKey || !body.name || !body.subject || !body.bodyTemplate) {
      return res.status(400).json({ message: "templateKey, name, subject, and bodyTemplate are required." });
    }
    const saved = await upsertNotificationTemplate(body);
    return res.status(201).json({ message: "Template saved", data: saved });
  } catch (err) {
    return res.status(500).json({ message: getSafeErrorMessage(err) });
  }
});

v1LifecycleCrmRouter.get("/comms/jobs", requireAdminOrStaff, async (_req: AuthRequest, res: Response) => {
  return res.json({ data: await listMessageJobs() });
});

v1LifecycleCrmRouter.post("/comms/jobs", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const body = req.body || {};
    if (!body.recipientContact || !body.channel || !body.templateKey) {
      return res.status(400).json({ message: "recipientContact, channel, and templateKey are required." });
    }
    const job = await enqueueMessageJob({
      recipientUserId: body.recipientUserId ? Number(body.recipientUserId) : null,
      recipientContact: String(body.recipientContact),
      channel: body.channel,
      templateKey: String(body.templateKey),
      variables: body.variables || {},
      customSubject: body.customSubject,
      customBody: body.customBody,
      scheduledAt: body.scheduledAt,
      isPromotional: Boolean(body.isPromotional),
    });
    return res.status(201).json({ message: `Message job ${job.status}`, data: job });
  } catch (err) {
    return res.status(500).json({ message: getSafeErrorMessage(err) });
  }
});

v1LifecycleCrmRouter.post("/comms/jobs/:id/retry", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  const job = await retryMessageJob(Number(req.params.id));
  if (!job) return res.status(404).json({ message: "Message job not found." });
  return res.json({ message: "Retry triggered", data: job });
});

v1LifecycleCrmRouter.get("/comms/events", requireAdminOrStaff, async (_req: AuthRequest, res: Response) => {
  return res.json({ data: await listDeliveryEvents() });
});

v1LifecycleCrmRouter.get("/comms/suppression", requireAdminOrStaff, async (_req: AuthRequest, res: Response) => {
  return res.json({ data: await listSuppressionEntries() });
});

v1LifecycleCrmRouter.post("/comms/suppression", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  const contact = String(req.body?.contact || "").trim();
  if (!contact) return res.status(400).json({ message: "Contact is required." });
  const entry = await addToSuppressionList(contact, req.body?.channel || "EMAIL", req.body?.reason || "ADMIN_SUPPRESSED");
  return res.status(201).json({ data: entry });
});

v1LifecycleCrmRouter.delete("/comms/suppression/:id", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  const removed = await removeFromSuppressionList(Number(req.params.id));
  if (!removed) return res.status(404).json({ message: "Entry not found." });
  return res.json({ message: "Removed from suppression list." });
});

v1LifecycleCrmRouter.get("/comms/governance", requireAdminOrStaff, async (_req: AuthRequest, res: Response) => {
  await hydrateChannelGovernance().catch(() => null);
  return res.json({ data: getSafePublicGovernance() });
});

v1LifecycleCrmRouter.put("/comms/governance", requireAdminOrStaff, (req: AuthRequest, res: Response) => {
  updateChannelGovernance(req.body || {});
  return res.json({ message: "Channel governance updated", data: getSafePublicGovernance() });
});

v1LifecycleCrmRouter.get("/comms/preferences", requireAuth, async (req: AuthRequest, res: Response) => {
  const pref = await getOrCreateNotificationPreference({
    userId: req.user?.userId,
    email: req.user?.email,
  });
  return res.json({ data: pref });
});

v1LifecycleCrmRouter.put("/comms/preferences", requireAuth, async (req: AuthRequest, res: Response) => {
  const updated = await updateNotificationPreference(
    { userId: req.user?.userId, email: req.user?.email },
    req.body || {}
  );
  return res.json({ message: "Communication preferences saved", data: updated });
});

v1LifecycleCrmRouter.get("/comms/unsubscribe", async (req: Request, res: Response) => {
  const token = String(req.query.token || "").trim();
  const email = String(req.query.email || "").trim().toLowerCase();
  if (token) {
    const pref = await handleUnsubscribeByToken(token);
    if (!pref) return res.status(404).json({ message: "Unsubscribe token not found." });
    return res.json({ message: `${pref.contactEmail} unsubscribed from promotional communications.` });
  }
  if (email) {
    await updateNotificationPreference({ email }, { emailMarketing: false, whatsappMarketing: false, smsMarketing: false });
    await addToSuppressionList(email, "EMAIL", "UNSUBSCRIBED");
    return res.json({ message: `${email} unsubscribed from promotional communications.` });
  }
  return res.status(400).json({ message: "token or email query parameter is required." });
});

// ============================================================================
// PHASES 094 & 095: MARKETING AUTOMATIONS, PRODUCT ALERTS, VIEWS & BI REPORTING
// ============================================================================

v1LifecycleCrmRouter.get("/marketing/workflows", requireAdminOrStaff, async (_req: AuthRequest, res: Response) => {
  return res.json({ data: await listMarketingAutomations() });
});

v1LifecycleCrmRouter.patch("/marketing/workflows/:id", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  const updated = await toggleMarketingAutomation(Number(req.params.id), req.body || {});
  if (!updated) return res.status(404).json({ message: "Workflow not found." });
  return res.json({ message: "Workflow updated", data: updated });
});

v1LifecycleCrmRouter.post("/marketing/workflows/:id/trigger", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const recipientEmail = String(req.body?.recipientEmail || "").trim();
    if (!recipientEmail) return res.status(400).json({ message: "recipientEmail is required." });
    const resData = await triggerMarketingWorkflow(
      Number(req.params.id),
      recipientEmail,
      req.body?.recipientUserId ? Number(req.body.recipientUserId) : undefined
    );
    return res.json({ message: `Automation dispatched (${resData.job.status})`, data: resData });
  } catch (err) {
    return res.status(400).json({ message: getSafeErrorMessage(err) });
  }
});

v1LifecycleCrmRouter.get("/marketing/alerts", requireAuth, async (req: AuthRequest, res: Response) => {
  return res.json({ data: await listProductAlerts(isAdmin(req) ? undefined : req.user?.userId) });
});

v1LifecycleCrmRouter.post("/marketing/alerts", requireAuth, async (req: AuthRequest, res: Response) => {
  const body = req.body || {};
  if (!body.productId || !body.productName) {
    return res.status(400).json({ message: "productId and productName are required." });
  }
  const alert = await createProductAlert({
    customerUserId: Number(req.user?.userId || 0),
    customerEmail: String(req.user?.email || ""),
    productId: String(body.productId),
    productName: String(body.productName),
    alertType: body.alertType === "BACK_IN_STOCK" ? "BACK_IN_STOCK" : "PRICE_DROP",
    targetPrice: body.targetPrice ? Number(body.targetPrice) : null,
  });
  return res.status(201).json({ message: "Alert subscription saved", data: alert });
});

v1LifecycleCrmRouter.post("/analytics/product-view", (req: Request, res: Response) => {
  const productId = String(req.body?.productId || "");
  const productName = String(req.body?.productName || "");
  if (productId) {
    recordProductView(productId, productName || productId);
  }
  return res.json({ ok: true });
});

v1LifecycleCrmRouter.get("/reports/overview", requireAdminOrStaff, async (_req: AuthRequest, res: Response) => {
  try {
    const summary = await computeBusinessReportingSummary();
    return res.json({ data: summary });
  } catch (err) {
    return res.status(500).json({ message: getSafeErrorMessage(err) });
  }
});
