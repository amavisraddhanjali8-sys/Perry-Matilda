import express, { type Request, type Response } from "express";
import { randomBytes } from "node:crypto";
import {
  requireAdminOrStaff,
  requireAuth,
  type AuthRequest,
} from "../middleware/auth.ts";
import {
  createCommercialItemRecord,
  createPartnerApplicationRecord,
  createPartnerAssignmentAdmin,
  createPartnerSampleRequestRecord,
  getIntegrationReadiness,
  getNonSecretPortalSettings,
  isUserApprovedPartner,
  listAllPartnerApplicationsAdmin,
  listAllPartnerAssignmentsAdmin,
  listCommercialItemsAdmin,
  listPartnerApplicationsForUser,
  listPartnerAssignmentsScoped,
  listPartnerAvailabilityScoped,
  listPartnerSamplesScoped,
  listPublishedCommercialOffers,
  reviewPartnerApplicationAdmin,
  saveNonSecretPortalSettings,
  transitionCommercialItemAdmin,
  updatePartnerAssignmentScoped,
  upsertPartnerAvailabilityRecord,
} from "../db/partnerOperationsRepositories.ts";
import {
  getIdempotencyRecord,
  getPrivateStorageStatus,
  listAllServicePaymentsAdmin,
  listAllServiceRequestsAdmin,
  listAppointmentSlots,
  recordServiceAuditEvent,
  resolveUserCompanyIds,
  saveIdempotencyRecord,
} from "../db/serviceCentreRepositories.ts";
import {
  listAllCustomerProjectsAdmin,
  listAllSelfServiceCasesAdmin,
} from "../db/customerCareProjectsRepositories.ts";
import {
  listMilestonesScoped,
  listSourcingRequestsScoped,
} from "../db/adviceSourcingRepositories.ts";
import {
  buildSafeCsv,
  createCommercialItemSchema,
  createPartnerApplicationSchema,
  createPartnerAssignmentSchema,
  createPartnerSampleRequestSchema,
  partnerUpdateAssignmentSchema,
  reviewPartnerApplicationSchema,
  transitionCommercialItemSchema,
  updateNonSecretSettingsSchema,
  upsertPartnerAvailabilitySchema,
} from "../../shared/partnerPortalHelpers.ts";
import { isOperatorRole } from "../../shared/roleHelpers.ts";
import type { ServiceApiResponse } from "../../shared/serviceCentreHelpers.ts";

export const v1PartnerOperationsRouter = express.Router();

function getRequestId(req: Request, res: Response): string {
  const existing = res.getHeader("X-Request-Id");
  if (typeof existing === "string" && existing.trim()) return existing;
  const incoming = req.headers["x-request-id"];
  const rid =
    typeof incoming === "string" && /^[a-zA-Z0-9._-]{4,80}$/.test(incoming.trim())
      ? incoming.trim()
      : `req_${randomBytes(6).toString("hex")}`;
  res.setHeader("X-Request-Id", rid);
  return rid;
}

function sendApi<T>(
  req: Request,
  res: Response,
  statusCode: number,
  data: T | null,
  error: string | null = null
) {
  const requestId = getRequestId(req, res);
  const body: ServiceApiResponse<T> = { data, error, requestId };
  return res.status(statusCode).json(body);
}

function firstZodError(issues: Array<{ message: string }>): string {
  return issues[0]?.message || "Please check the entered information and try again.";
}

function extractIdempotencyKey(req: Request): string | null {
  const hdr = req.headers["idempotency-key"];
  if (typeof hdr !== "string") return null;
  const trimmed = hdr.trim();
  if (!trimmed || !/^[a-zA-Z0-9._:-]{6,120}$/.test(trimmed)) return null;
  return trimmed;
}

function inDateRange(iso: string | null | undefined, fromMs: number | null, toMs: number | null): boolean {
  if (!iso) return fromMs === null && toMs === null;
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return false;
  if (fromMs !== null && t < fromMs) return false;
  if (toMs !== null && t > toMs) return false;
  return true;
}

// ============================================================================
// 1. PARTNER APPLICATIONS & APPROVAL-GATED WORKSPACE
// ============================================================================

v1PartnerOperationsRouter.get("/partners/applications/me", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const companyIds = await resolveUserCompanyIds(req.user!.userId, req.user!.email);
    const apps = await listPartnerApplicationsForUser(req.user!.userId, req.user!.email, companyIds);
    return sendApi(req, res, 200, {
      applications: apps,
      privateStorage: getPrivateStorageStatus(),
    });
  } catch {
    return sendApi(req, res, 500, null, "Unable to load your partner applications.");
  }
});

v1PartnerOperationsRouter.post("/partners/applications", requireAuth, async (req: AuthRequest, res: Response) => {
  const userId = Number(req.user!.userId);
  const idemKey = extractIdempotencyKey(req);
  if (idemKey) {
    const cached = await getIdempotencyRecord<Record<string, unknown>>(`partner_app:${userId}`, idemKey);
    if (cached) return sendApi(req, res, 200, cached);
  }

  const parsed = createPartnerApplicationSchema.safeParse(req.body || {});
  if (!parsed.success) return sendApi(req, res, 400, null, firstZodError(parsed.error.issues));

  try {
    const companyIds = await resolveUserCompanyIds(userId, req.user!.email);
    const created = await createPartnerApplicationRecord({
      ...parsed.data,
      applicantUserId: userId,
      companyId: companyIds[0] ?? null,
      actorRole: req.user!.role || "customer",
    });

    if (idemKey) {
      await saveIdempotencyRecord(`partner_app:${userId}`, idemKey, null, created as unknown as Record<string, unknown>);
    }
    return sendApi(req, res, 201, created);
  } catch {
    return sendApi(req, res, 500, null, "Unable to submit partner application.");
  }
});

v1PartnerOperationsRouter.get("/partners/workspace", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const userId = Number(req.user!.userId);
    const companyIds = await resolveUserCompanyIds(userId, req.user!.email);
    const applications = await listPartnerApplicationsForUser(userId, req.user!.email, companyIds);
    const approved = isOperatorRole(req.user!.role) || applications.some((a) => a.status === "APPROVED");

    // Never expose assignments, partner pricing, or scheduling before staff approval
    if (!approved) {
      return sendApi(req, res, 200, {
        approved: false,
        message: "Partner workspace unlocks only after staff approves your application.",
        applications,
        assignments: [],
        availability: [],
        sampleRequests: [],
        approvedTradeOffers: [],
      });
    }

    const [assignments, availability, sampleRequests, publishedOffers] = await Promise.all([
      listPartnerAssignmentsScoped(userId, companyIds),
      listPartnerAvailabilityScoped(userId),
      listPartnerSamplesScoped(userId),
      listPublishedCommercialOffers(),
    ]);

    return sendApi(req, res, 200, {
      approved: true,
      applications,
      assignments,
      availability,
      sampleRequests,
      approvedTradeOffers: publishedOffers.filter((o) =>
        ["TRADE_PRICING", "NEGOTIATED_CLEARANCE", "SUPPLIER_TERMS"].includes(o.itemType)
      ),
    });
  } catch {
    return sendApi(req, res, 500, null, "Unable to load partner workspace.");
  }
});

v1PartnerOperationsRouter.patch("/partners/assignments/:id", requireAuth, async (req: AuthRequest, res: Response) => {
  const userId = Number(req.user!.userId);
  const companyIds = await resolveUserCompanyIds(userId, req.user!.email);
  const approved = isOperatorRole(req.user!.role) || (await isUserApprovedPartner(userId, companyIds));
  if (!approved) {
    return sendApi(req, res, 403, null, "Approved partner status is required.");
  }

  const parsed = partnerUpdateAssignmentSchema.safeParse(req.body || {});
  if (!parsed.success) return sendApi(req, res, 400, null, firstZodError(parsed.error.issues));

  const resUpdate = await updatePartnerAssignmentScoped(
    String(req.params.id || ""),
    userId,
    companyIds,
    parsed.data,
    String(req.user!.email || "")
  );
  if (resUpdate.forbidden) {
    return sendApi(req, res, 403, null, "You may only update assignments scoped to your partner account.");
  }
  if (!resUpdate.record) return sendApi(req, res, 404, null, "Assignment not found.");
  return sendApi(req, res, 200, resUpdate.record);
});

v1PartnerOperationsRouter.post("/partners/availability", requireAuth, async (req: AuthRequest, res: Response) => {
  const userId = Number(req.user!.userId);
  const companyIds = await resolveUserCompanyIds(userId, req.user!.email);
  if (!isOperatorRole(req.user!.role) && !(await isUserApprovedPartner(userId, companyIds))) {
    return sendApi(req, res, 403, null, "Approved partner status is required.");
  }
  const parsed = upsertPartnerAvailabilitySchema.safeParse(req.body || {});
  if (!parsed.success) return sendApi(req, res, 400, null, firstZodError(parsed.error.issues));

  const saved = await upsertPartnerAvailabilityRecord({
    partnerUserId: userId,
    companyId: companyIds[0] ?? null,
    ...parsed.data,
  });
  return sendApi(req, res, 201, saved);
});

v1PartnerOperationsRouter.post("/partners/samples", requireAuth, async (req: AuthRequest, res: Response) => {
  const userId = Number(req.user!.userId);
  const companyIds = await resolveUserCompanyIds(userId, req.user!.email);
  if (!isOperatorRole(req.user!.role) && !(await isUserApprovedPartner(userId, companyIds))) {
    return sendApi(req, res, 403, null, "Approved partner status is required.");
  }
  const parsed = createPartnerSampleRequestSchema.safeParse(req.body || {});
  if (!parsed.success) return sendApi(req, res, 400, null, firstZodError(parsed.error.issues));

  const saved = await createPartnerSampleRequestRecord({
    partnerUserId: userId,
    companyId: companyIds[0] ?? null,
    ...parsed.data,
  });
  return sendApi(req, res, 201, saved);
});

// ============================================================================
// 2. PUBLIC PUBLISHED COMMERCIAL OFFERS (sponsorship clearly disclosed, no internal notes)
// ============================================================================

v1PartnerOperationsRouter.get("/commercial-offers/published", async (req: Request, res: Response) => {
  try {
    const offers = await listPublishedCommercialOffers();
    return sendApi(req, res, 200, offers);
  } catch {
    return sendApi(req, res, 500, null, "Unable to load published commercial offers.");
  }
});

// ============================================================================
// 3. STAFF ADMIN: PARTNERS, COMMERCIAL REVIEW, OPS DASHBOARD, CSV EXPORT, CONFIG
// ============================================================================

v1PartnerOperationsRouter.get("/admin/partners/overview", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const [applications, assignments] = await Promise.all([
      listAllPartnerApplicationsAdmin(),
      listAllPartnerAssignmentsAdmin(),
    ]);
    return sendApi(req, res, 200, { applications, assignments });
  } catch {
    return sendApi(req, res, 500, null, "Unable to load partner operations.");
  }
});

v1PartnerOperationsRouter.patch(
  "/admin/partners/applications/:id/review",
  requireAdminOrStaff,
  async (req: AuthRequest, res: Response) => {
    const parsed = reviewPartnerApplicationSchema.safeParse(req.body || {});
    if (!parsed.success) return sendApi(req, res, 400, null, firstZodError(parsed.error.issues));

    const idemKey = extractIdempotencyKey(req);
    const scope = `partner_review:${req.params.id}:${parsed.data.decision}`;
    if (idemKey) {
      const cached = await getIdempotencyRecord<Record<string, unknown>>(scope, idemKey);
      if (cached) return sendApi(req, res, 200, cached);
    }

    const updated = await reviewPartnerApplicationAdmin(
      String(req.params.id || ""),
      parsed.data.decision,
      parsed.data.reviewReason,
      { userId: req.user?.userId ?? null, email: String(req.user?.email || "staff"), role: req.user?.role || "admin" }
    );
    if (!updated) return sendApi(req, res, 404, null, "Partner application not found.");

    if (idemKey) {
      await saveIdempotencyRecord(scope, idemKey, null, updated as unknown as Record<string, unknown>);
    }
    return sendApi(req, res, 200, updated);
  }
);

v1PartnerOperationsRouter.post("/admin/partners/assignments", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  const parsed = createPartnerAssignmentSchema.safeParse(req.body || {});
  if (!parsed.success) return sendApi(req, res, 400, null, firstZodError(parsed.error.issues));

  const created = await createPartnerAssignmentAdmin(parsed.data, {
    userId: req.user?.userId ?? null,
    email: String(req.user?.email || "staff"),
    role: req.user?.role || "admin",
  });
  return sendApi(req, res, 201, created);
});

v1PartnerOperationsRouter.get("/admin/commercial-review", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const items = await listCommercialItemsAdmin();
    return sendApi(req, res, 200, items);
  } catch {
    return sendApi(req, res, 500, null, "Unable to load commercial review queue.");
  }
});

v1PartnerOperationsRouter.post("/admin/commercial-review", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  const parsed = createCommercialItemSchema.safeParse(req.body || {});
  if (!parsed.success) return sendApi(req, res, 400, null, firstZodError(parsed.error.issues));

  const created = await createCommercialItemRecord(
    {
      ...parsed.data,
      submittedByUserId: Number(req.user?.userId || 0),
      submittedByEmail: String(req.user?.email || "staff"),
      companyId: null,
    },
    req.user?.role || "admin"
  );
  return sendApi(req, res, 201, created);
});

v1PartnerOperationsRouter.patch(
  "/admin/commercial-review/:id/transition",
  requireAdminOrStaff,
  async (req: AuthRequest, res: Response) => {
    const parsed = transitionCommercialItemSchema.safeParse(req.body || {});
    if (!parsed.success) return sendApi(req, res, 400, null, firstZodError(parsed.error.issues));

    const idemKey = extractIdempotencyKey(req);
    const scope = `comm_transition:${req.params.id}:${parsed.data.nextStatus}`;
    if (idemKey) {
      const cached = await getIdempotencyRecord<Record<string, unknown>>(scope, idemKey);
      if (cached) return sendApi(req, res, 200, cached);
    }

    const result = await transitionCommercialItemAdmin(String(req.params.id || ""), parsed.data, {
      userId: req.user?.userId ?? null,
      email: String(req.user?.email || "staff"),
      role: req.user?.role || "admin",
    });
    if (!result.item) {
      return sendApi(req, res, result.error === "Commercial item not found." ? 404 : 400, null, result.error || "Transition failed.");
    }

    if (idemKey) {
      await saveIdempotencyRecord(scope, idemKey, null, result.item as unknown as Record<string, unknown>);
    }
    return sendApi(req, res, 200, result.item);
  }
);

// Operational summary dashboard with real records & visible date range
v1PartnerOperationsRouter.get("/admin/operations/summary", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const fromParam = typeof req.query.from === "string" && req.query.from ? req.query.from : null;
    const toParam = typeof req.query.to === "string" && req.query.to ? req.query.to : null;
    const fromMs = fromParam ? Date.parse(fromParam) : null;
    const toMs = toParam ? Date.parse(toParam) + 86_400_000 : null;
    const nowMs = Date.now();
    const sevenDaysAgo = nowMs - 7 * 86_400_000;

    const [
      requests,
      cases,
      projects,
      partnerApps,
      payments,
      sourcingReqs,
      milestones,
      commItems,
      slots,
    ] = await Promise.all([
      listAllServiceRequestsAdmin().catch(() => []),
      listAllSelfServiceCasesAdmin().catch(() => []),
      listAllCustomerProjectsAdmin().catch(() => []),
      listAllPartnerApplicationsAdmin().catch(() => []),
      listAllServicePaymentsAdmin().catch(() => []),
      listSourcingRequestsScoped({ isAdmin: true }).catch(() => []),
      listMilestonesScoped({ isAdmin: true }).catch(() => []),
      listCommercialItemsAdmin().catch(() => []),
      listAppointmentSlots({}).catch(() => []),
    ]);

    const filteredReqs = requests.filter((r) => inDateRange(r.createdAt, fromMs, toMs));
    const filteredCases = cases.filter((c) => inDateRange(c.createdAt, fromMs, toMs));
    const filteredPartnerApps = partnerApps.filter((a) => inDateRange(a.createdAt, fromMs, toMs));

    const openRequests = filteredReqs.filter((r) => !["COMPLETED", "CANCELLED"].includes(r.status)).length;
    const overdueNextActions = filteredReqs.filter(
      (r) =>
        !["COMPLETED", "CANCELLED"].includes(r.status) &&
        Date.parse(r.updatedAt) < sevenDaysAgo
    ).length;
    const upcomingVisits = slots.filter((s) => s.isActive && Date.parse(s.slotDate) >= nowMs - 86_400_000).length;
    const unreviewedClaims = filteredCases.filter((c) => ["SUBMITTED", "UNDER_REVIEW"].includes(c.status)).length;
    const pendingRefunds = filteredCases.filter((c) => ["REQUESTED", "APPROVED", "GATEWAY_PROCESSED"].includes(c.refundStatus)).length;
    const verifiedPayments = payments.filter((p) => p.receiptStatus === "RECEIPT_VERIFIED").length;
    const activeProjects = projects.filter((p) => p.status !== "COMPLETED").length;
    const pendingPartnerApps = filteredPartnerApps.filter((a) => a.status === "PENDING_REVIEW").length;
    const pendingCommercialReviews = commItems.filter((c) => ["SUBMITTED", "UNDER_REVIEW"].includes(c.status)).length;
    const openSourcingQuotes = sourcingReqs.filter((s) => s.status !== "CLOSED").length;
    const activeMilestones = milestones.filter((m) => m.status !== "COMPLETED").length;

    return sendApi(req, res, 200, {
      dateRange: { from: fromParam, to: toParam },
      generatedAt: new Date().toISOString(),
      metrics: {
        openRequests,
        overdueNextActions,
        upcomingVisits,
        unreviewedClaims,
        pendingRefunds,
        verifiedPayments,
        activeProjects,
        pendingPartnerApps,
        pendingCommercialReviews,
        openSourcingQuotes,
        activeMilestones,
      },
      readiness: getIntegrationReadiness(),
    });
  } catch {
    return sendApi(req, res, 500, null, "Unable to compute operational summary.");
  }
});

// Paginated, searchable, company-scoped operational records
v1PartnerOperationsRouter.get("/admin/operations/records", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const dataset = String(req.query.dataset || "requests");
    const q = String(req.query.q || "").trim().toLowerCase();
    const statusFilter = String(req.query.status || "").trim().toUpperCase();
    const companyFilter = req.query.companyId ? Number(req.query.companyId) : null;
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(100, Math.max(1, Number(req.query.limit || 20)));

    let rows: Array<{
      ref: string;
      title: string;
      status: string;
      companyId: number | null;
      contact: string;
      updatedAt: string;
    }> = [];

    if (dataset === "cases") {
      const list = await listAllSelfServiceCasesAdmin();
      rows = list.map((c) => ({
        ref: c.referenceCode,
        title: `${c.caseType}: ${c.subject}`,
        status: c.status,
        companyId: c.companyId,
        contact: c.contactEmail,
        updatedAt: c.updatedAt,
      }));
    } else if (dataset === "partners") {
      const list = await listAllPartnerApplicationsAdmin();
      rows = list.map((a) => ({
        ref: a.applicationRef,
        title: `${a.applicationType}: ${a.companyName}`,
        status: a.status,
        companyId: a.companyId,
        contact: a.contactEmail,
        updatedAt: a.updatedAt,
      }));
    } else if (dataset === "commercial") {
      const list = await listCommercialItemsAdmin();
      rows = list.map((c) => ({
        ref: c.offerRef,
        title: `${c.itemType}: ${c.title}`,
        status: c.status,
        companyId: c.companyId,
        contact: c.supplierName,
        updatedAt: c.updatedAt,
      }));
    } else {
      const list = await listAllServiceRequestsAdmin();
      rows = list.map((r) => ({
        ref: r.referenceCode,
        title: r.serviceTitle,
        status: r.status,
        companyId: r.companyId,
        contact: r.contactEmail,
        updatedAt: r.updatedAt,
      }));
    }

    const filtered = rows.filter((row) => {
      if (statusFilter && row.status.toUpperCase() !== statusFilter) return false;
      if (companyFilter !== null && Number.isFinite(companyFilter) && row.companyId !== companyFilter) return false;
      if (q && !`${row.ref} ${row.title} ${row.contact} ${row.status}`.toLowerCase().includes(q)) return false;
      return true;
    });

    const start = (page - 1) * limit;
    return sendApi(req, res, 200, {
      dataset,
      page,
      limit,
      total: filtered.length,
      items: filtered.slice(start, start + limit),
    });
  } catch {
    return sendApi(req, res, 500, null, "Unable to load operational records.");
  }
});

// Safe formula-neutralized CSV export with audit event
v1PartnerOperationsRouter.get("/admin/operations/export", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const dataset = String(req.query.dataset || "requests");
    const companyFilter = req.query.companyId ? Number(req.query.companyId) : null;
    const allowedDatasets = ["requests", "cases", "partners", "commercial"];
    if (!allowedDatasets.includes(dataset)) {
      return sendApi(req, res, 400, null, "Unsupported export dataset.");
    }

    let headers: string[] = [];
    let csvRows: Array<Array<unknown>> = [];

    if (dataset === "cases") {
      const list = await listAllSelfServiceCasesAdmin();
      headers = ["Reference", "Type", "Status", "RefundStatus", "CompanyId", "ContactEmail", "Subject", "UpdatedAt"];
      csvRows = list
        .filter((c) => companyFilter === null || c.companyId === companyFilter)
        .map((c) => [c.referenceCode, c.caseType, c.status, c.refundStatus, c.companyId ?? "", c.contactEmail, c.subject, c.updatedAt]);
    } else if (dataset === "partners") {
      const list = await listAllPartnerApplicationsAdmin();
      headers = ["Reference", "Type", "Status", "CompanyName", "CompanyId", "ContactEmail", "ReviewedBy", "UpdatedAt"];
      csvRows = list
        .filter((a) => companyFilter === null || a.companyId === companyFilter)
        .map((a) => [a.applicationRef, a.applicationType, a.status, a.companyName, a.companyId ?? "", a.contactEmail, a.reviewerEmail, a.updatedAt]);
    } else if (dataset === "commercial") {
      const list = await listCommercialItemsAdmin();
      headers = ["Reference", "Type", "Status", "Supplier", "Title", "Sponsored", "EffectiveFrom", "EffectiveTo", "Reviewer"];
      csvRows = list
        .filter((c) => companyFilter === null || c.companyId === companyFilter)
        .map((c) => [c.offerRef, c.itemType, c.status, c.supplierName, c.title, c.isSponsored ? "YES" : "NO", c.effectiveFrom, c.effectiveTo, c.reviewerEmail]);
    } else {
      const list = await listAllServiceRequestsAdmin();
      headers = ["Reference", "Service", "Status", "BookingStatus", "PaymentStatus", "CompanyId", "ContactEmail", "UpdatedAt"];
      csvRows = list
        .filter((r) => companyFilter === null || r.companyId === companyFilter)
        .map((r) => [r.referenceCode, r.serviceTitle, r.status, r.bookingConfirmationStatus, r.paymentReceiptStatus, r.companyId ?? "", r.contactEmail, r.updatedAt]);
    }

    await recordServiceAuditEvent({
      entityType: "OPERATIONS_EXPORT",
      entityId: dataset,
      companyId: companyFilter,
      actorUserId: req.user?.userId ?? null,
      actorEmail: String(req.user?.email || "staff"),
      actorRole: req.user?.role || "admin",
      action: "SAFE_CSV_EXPORTED",
      summary: `Exported ${csvRows.length} row(s) from ${dataset} dataset`,
      metadata: { dataset, rowCount: csvRows.length, companyFilter },
    });

    const csv = buildSafeCsv(headers, csvRows);
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="perry-matilda-${dataset}.csv"`);
    res.setHeader("X-Content-Type-Options", "nosniff");
    return res.status(200).send(csv);
  } catch {
    return sendApi(req, res, 500, null, "Unable to export CSV right now.");
  }
});

v1PartnerOperationsRouter.get("/admin/operations/readiness", requireAdminOrStaff, (_req: Request, res: Response) => {
  return sendApi(_req, res, 200, getIntegrationReadiness());
});

v1PartnerOperationsRouter.get("/admin/operations/settings", requireAdminOrStaff, async (req: Request, res: Response) => {
  return sendApi(req, res, 200, await getNonSecretPortalSettings());
});

v1PartnerOperationsRouter.patch("/admin/operations/settings", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  const parsed = updateNonSecretSettingsSchema.safeParse(req.body || {});
  if (!parsed.success) return sendApi(req, res, 400, null, firstZodError(parsed.error.issues));

  const saved = await saveNonSecretPortalSettings(parsed.data, {
    userId: req.user?.userId ?? null,
    email: String(req.user?.email || "staff"),
    role: req.user?.role || "admin",
  });
  return sendApi(req, res, 200, saved);
});
