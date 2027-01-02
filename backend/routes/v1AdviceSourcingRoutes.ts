import express, { type Request, type Response } from "express";
import { randomBytes } from "node:crypto";
import {
  optionalAuth,
  requireAdminOrStaff,
  requireAuth,
  type AuthRequest,
} from "../middleware/auth.ts";
import { isOperatorRole } from "../../shared/roleHelpers.ts";
import { resolveUserCompanyIds } from "../db/serviceCentreRepositories.ts";
import { listCorporateAccounts } from "../db/corporateOpsRepositories.ts";
import {
  acceptSourcingQuoteVersionRecord,
  approveRoomPlanVersionRecord,
  createCommercialOfferRecord,
  createComparisonRecord,
  createCompatibilityCheckRecord,
  createConfigurationRecord,
  createOrUpdateMilestoneRecord,
  createRoomPlanVersionRecord,
  createSampleReservationRecord,
  createSourcingRequestRecord,
  createStockHoldRecord,
  createStudioVisitRecord,
  createAdviceRequestRecord,
  decideSubstitutionRecord,
  generateLiveBudgetPackage,
  getQuoteVersionById,
  getRoomPlanVersionById,
  getSourcingRequestInternal,
  getSubstitutionById,
  issueSourcingQuoteVersionRecord,
  listAdviceRequestsScoped,
  listAdviceSourcingAuditEvents,
  listCommercialOffers,
  listComparisonsScoped,
  listCompatibilityChecksScoped,
  listConfigurationsScoped,
  listLiveCatalogSummaries,
  listLivePurchaseOrdersSafe,
  listLiveSuppliersSafe,
  listMilestonesScoped,
  listQuoteVersionsForRequest,
  listRoomPlanVersionsScoped,
  listSampleReservationsScoped,
  listSourcingRequestsScoped,
  listStockHoldsScoped,
  listStudioVisitsScoped,
  listSubstitutionsScoped,
  markSourcingRequestViewedByAdmin,
  proposeSkuSubstitutionRecord,
  recordAdviceSourcingAudit,
  reviewCommercialOfferRecord,
  stripSourcingInternal,
  updateAdviceRequestStatusAdmin,
  updateSourcingRequestRecord,
  updateSourcingStatusAdmin,
  verifyAccessResumeToken,
} from "../db/adviceSourcingRepositories.ts";
import {
  adminUpdateAdviceStatusSchema,
  adminUpdateSourcingStatusSchema,
  approveRoomPlanVersionSchema,
  canSupplierEditSourcingRequest,
  commercialReviewDecisionSchema,
  compatibilityCheckSchema,
  createAdviceRequestSchema,
  createCommercialOfferSchema,
  createComparisonSchema,
  createConfigurationSchema,
  createMilestoneSchema,
  createRoomPlanVersionSchema,
  createSampleReservationSchema,
  createSourcingRequestSchema,
  createStockHoldSchema,
  createStudioVisitSchema,
  decideSubstitutionSchema,
  issueSourcingQuoteSchema,
  proposeSubstitutionSchema,
  updateSourcingRequestSchema,
  type CommercialOfferType,
} from "../../shared/adviceSourcingHelpers.ts";

export const v1AdviceSourcingRouter = express.Router();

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
  return res.status(statusCode).json({ data, error, requestId });
}

function firstZodError(issues: Array<{ message: string; path: PropertyKey[] }>): string {
  const first = issues[0];
  if (!first) return "Invalid request data.";
  const path = first.path.map(String).join(".");
  return path ? `${path}: ${first.message}` : first.message;
}

async function getUserScope(req: AuthRequest) {
  const userId = req.user?.userId ?? null;
  const isAdmin = req.user ? isOperatorRole(req.user.role) : false;
  const companyIds = req.user ? await resolveUserCompanyIds(req.user.userId, req.user.email) : [];
  return { userId, isAdmin, companyIds };
}

function extractResumeToken(req: Request): string | undefined {
  const hdr = req.headers["x-resume-token"];
  if (typeof hdr === "string" && hdr.trim()) return hdr.trim();
  const q = req.query.resumeToken;
  if (typeof q === "string" && q.trim()) return q.trim();
  return undefined;
}

function isAuthorizedForRecord(params: {
  recordUserId: number | null;
  recordCompanyId: number | null;
  scope: { userId: number | null; isAdmin: boolean; companyIds: number[] };
}): boolean {
  if (params.scope.isAdmin) return true;
  if (params.scope.userId && params.recordUserId === params.scope.userId) return true;
  if (params.recordCompanyId && params.scope.companyIds.includes(params.recordCompanyId)) {
    return true;
  }
  return false;
}

// ============================================================================
// CATALOG, DOCUMENTS, STOCK CHECK, BUDGET PACKAGE (Honest live sources)
// ============================================================================

v1AdviceSourcingRouter.get("/advice/catalog", async (req: Request, res: Response) => {
  try {
    const q = typeof req.query.q === "string" ? req.query.q : undefined;
    const items = await listLiveCatalogSummaries(q);
    return sendApi(req, res, 200, items);
  } catch {
    return sendApi(req, res, 500, null, "Unable to load catalog items.");
  }
});

v1AdviceSourcingRouter.get("/advice/documents", async (req: Request, res: Response) => {
  try {
    const q = typeof req.query.q === "string" ? req.query.q : undefined;
    const items = await listLiveCatalogSummaries(q);
    const docs = items.map((item) => ({
      productId: item.id,
      sku: item.sku,
      productName: item.name,
      category: item.category,
      sourceLabel: item.sourceLabel,
      documents: item.documents,
      certifications: item.certifications,
      statusLabel:
        item.documents.length > 0 || item.certifications.length > 0
          ? "Current spec / cert attached"
          : "No current document uploaded yet — request via CAD/Spec desk",
    }));
    return sendApi(req, res, 200, docs);
  } catch {
    return sendApi(req, res, 500, null, "Unable to load specification documents.");
  }
});

v1AdviceSourcingRouter.get("/advice/budget-packages", async (req: Request, res: Response) => {
  try {
    const budgetRaw = req.query.budget ? Number(req.query.budget) : null;
    const budgetTargetUsd = budgetRaw && Number.isFinite(budgetRaw) && budgetRaw > 0 ? budgetRaw : null;
    const currency = typeof req.query.currency === "string" ? req.query.currency.toUpperCase() : "USD";
    const category = typeof req.query.category === "string" ? req.query.category : undefined;
    const options = await generateLiveBudgetPackage({
      budgetTargetUsd,
      currency,
      categoryFilter: category,
    });
    return sendApi(req, res, 200, options);
  } catch {
    return sendApi(req, res, 500, null, "Unable to build budget packages.");
  }
});

v1AdviceSourcingRouter.get("/advice/stock-check", optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
    const catalog = await listLiveCatalogSummaries(q || undefined);
    const results = catalog.slice(0, 24).map((c) => ({
      productId: c.id,
      sku: c.sku,
      name: c.name,
      category: c.category,
      stockQty: c.stockQty,
      availabilityCode: c.availabilityCode,
      availabilityLabel: c.availabilityLabel,
      sourceLabel: c.sourceLabel,
      timingLabel: c.timingLabel,
      priceDisplay: c.priceDisplay,
    }));
    return sendApi(req, res, 200, {
      checkedAt: new Date().toISOString(),
      sourceNote:
        "Reflects current catalog quantities only. Items marked unverified require sourcing confirmation before ordering.",
      items: results,
    });
  } catch {
    return sendApi(req, res, 500, null, "Unable to check stock availability.");
  }
});

// ============================================================================
// PRODUCT ADVICE REQUESTS (Remote Consultation, Styling, CAD/BIM, Docs)
// ============================================================================

v1AdviceSourcingRouter.post("/advice/requests", optionalAuth, async (req: AuthRequest, res: Response) => {
  const parsed = createAdviceRequestSchema.safeParse(req.body || {});
  if (!parsed.success) {
    return sendApi(req, res, 400, null, firstZodError(parsed.error.issues));
  }

  try {
    const scope = await getUserScope(req);
    const requestedCompanyId = parsed.data.companyId ?? null;
    if (requestedCompanyId && !scope.isAdmin && !scope.companyIds.includes(requestedCompanyId)) {
      return sendApi(req, res, 403, null, "You are not a member of the selected company.");
    }

    const { record, resumeToken } = await createAdviceRequestRecord({
      workflowType: parsed.data.workflowType,
      userId: scope.userId,
      companyId: requestedCompanyId,
      status: parsed.data.status,
      title: parsed.data.title,
      contactName: parsed.data.contactName || req.user?.email || "",
      contactEmail: parsed.data.contactEmail || req.user?.email || "",
      contactPhone: parsed.data.contactPhone || "",
      budgetAmount: parsed.data.budgetAmount ?? null,
      currency: parsed.data.currency,
      preferredStyle: parsed.data.preferredStyle,
      roomType: parsed.data.roomType,
      photoUrl: parsed.data.photoUrl || "",
      notes: parsed.data.notes,
      payload: parsed.data.payload,
    });

    await recordAdviceSourcingAudit({
      domain: "PRODUCT_ADVICE",
      entityType: "advice_request",
      entityId: record.referenceCode,
      companyId: record.companyId,
      actorUserId: scope.userId,
      actorEmail: req.user?.email || record.contactEmail,
      actorRole: req.user?.role || "guest",
      action: "ADVICE_REQUEST_CREATED",
      summary: `Created ${record.workflowType} request (${record.referenceCode})`,
    });

    return sendApi(req, res, 201, { ...record, resumeToken });
  } catch {
    return sendApi(req, res, 500, null, "Unable to save advice request.");
  }
});

v1AdviceSourcingRouter.get("/advice/requests", optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const scope = await getUserScope(req);
    if (!scope.userId && !scope.isAdmin) {
      return sendApi(req, res, 200, []);
    }
    const items = await listAdviceRequestsScoped(scope);
    return sendApi(req, res, 200, items);
  } catch {
    return sendApi(req, res, 500, null, "Unable to load advice requests.");
  }
});

// ============================================================================
// COMPARISONS, CONFIGURATIONS, SAMPLES, 3D ROOM PLANS, COMPATIBILITY, STUDIO
// ============================================================================

v1AdviceSourcingRouter.get("/advice/comparisons", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const scope = await getUserScope(req);
    const items = await listComparisonsScoped(scope);
    return sendApi(req, res, 200, items);
  } catch {
    return sendApi(req, res, 500, null, "Unable to load saved comparisons.");
  }
});

v1AdviceSourcingRouter.post("/advice/comparisons", optionalAuth, async (req: AuthRequest, res: Response) => {
  const parsed = createComparisonSchema.safeParse(req.body || {});
  if (!parsed.success) {
    return sendApi(req, res, 400, null, firstZodError(parsed.error.issues));
  }
  try {
    const scope = await getUserScope(req);
    const companyId = parsed.data.companyId ?? null;
    if (companyId && !scope.isAdmin && !scope.companyIds.includes(companyId)) {
      return sendApi(req, res, 403, null, "You are not a member of the selected company.");
    }
    const record = await createComparisonRecord({
      userId: scope.userId,
      companyId,
      title: parsed.data.title,
      comparisonType: parsed.data.comparisonType,
      productIds: parsed.data.productIds,
      notes: parsed.data.notes,
    });
    return sendApi(req, res, 201, record);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unable to save comparison.";
    return sendApi(req, res, 400, null, msg);
  }
});

v1AdviceSourcingRouter.get("/advice/configurations", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const scope = await getUserScope(req);
    const items = await listConfigurationsScoped(scope);
    return sendApi(req, res, 200, items);
  } catch {
    return sendApi(req, res, 500, null, "Unable to load saved configurations.");
  }
});

v1AdviceSourcingRouter.post("/advice/configurations", optionalAuth, async (req: AuthRequest, res: Response) => {
  const parsed = createConfigurationSchema.safeParse(req.body || {});
  if (!parsed.success) {
    return sendApi(req, res, 400, null, firstZodError(parsed.error.issues));
  }
  try {
    const scope = await getUserScope(req);
    const companyId = parsed.data.companyId ?? null;
    if (companyId && !scope.isAdmin && !scope.companyIds.includes(companyId)) {
      return sendApi(req, res, 403, null, "You are not a member of the selected company.");
    }
    const record = await createConfigurationRecord({
      userId: scope.userId,
      companyId,
      ...parsed.data,
    });
    return sendApi(req, res, 201, record);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unable to save configuration.";
    return sendApi(req, res, 400, null, msg);
  }
});

v1AdviceSourcingRouter.get("/advice/samples", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const scope = await getUserScope(req);
    const items = await listSampleReservationsScoped(scope);
    return sendApi(req, res, 200, items);
  } catch {
    return sendApi(req, res, 500, null, "Unable to load sample reservations.");
  }
});

v1AdviceSourcingRouter.post("/advice/samples", optionalAuth, async (req: AuthRequest, res: Response) => {
  const parsed = createSampleReservationSchema.safeParse(req.body || {});
  if (!parsed.success) {
    return sendApi(req, res, 400, null, firstZodError(parsed.error.issues));
  }
  const todayStr = new Date().toISOString().slice(0, 10);
  if (parsed.data.returnDate < todayStr) {
    return sendApi(req, res, 400, null, "Return date must be today or later.");
  }
  try {
    const scope = await getUserScope(req);
    const companyId = parsed.data.companyId ?? null;
    if (companyId && !scope.isAdmin && !scope.companyIds.includes(companyId)) {
      return sendApi(req, res, 403, null, "You are not a member of the selected company.");
    }
    const rec = await createSampleReservationRecord({
      userId: scope.userId,
      companyId,
      ...parsed.data,
    });
    await recordAdviceSourcingAudit({
      domain: "PRODUCT_ADVICE",
      entityType: "sample_reservation",
      entityId: rec.reservationRef,
      companyId: rec.companyId,
      actorUserId: scope.userId,
      actorEmail: req.user?.email || rec.contactEmail,
      actorRole: req.user?.role || "guest",
      action: "SAMPLE_RESERVED",
      summary: `Reserved ${rec.items.length} sample swatch(es), return due ${rec.returnDate}`,
    });
    return sendApi(req, res, 201, rec);
  } catch {
    return sendApi(req, res, 500, null, "Unable to reserve samples.");
  }
});

v1AdviceSourcingRouter.get("/advice/room-plans", optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const scope = await getUserScope(req);
    if (!scope.userId && !scope.isAdmin) {
      return sendApi(req, res, 200, []);
    }
    const planRef = typeof req.query.planRef === "string" ? req.query.planRef.trim() : undefined;
    const plans = await listRoomPlanVersionsScoped({ ...scope, planRef });
    return sendApi(req, res, 200, plans);
  } catch {
    return sendApi(req, res, 500, null, "Unable to load room plans.");
  }
});

v1AdviceSourcingRouter.post("/advice/room-plans", optionalAuth, async (req: AuthRequest, res: Response) => {
  const parsed = createRoomPlanVersionSchema.safeParse(req.body || {});
  if (!parsed.success) {
    return sendApi(req, res, 400, null, firstZodError(parsed.error.issues));
  }
  try {
    const scope = await getUserScope(req);
    const companyId = parsed.data.companyId ?? null;
    if (companyId && !scope.isAdmin && !scope.companyIds.includes(companyId)) {
      return sendApi(req, res, 403, null, "You are not a member of the selected company.");
    }
    const plan = await createRoomPlanVersionRecord({
      ...parsed.data,
      userId: scope.userId,
      companyId,
    });
    await recordAdviceSourcingAudit({
      domain: "PRODUCT_ADVICE",
      entityType: "room_plan",
      entityId: `${plan.planRef}-v${plan.versionNumber}`,
      companyId: plan.companyId,
      actorUserId: scope.userId,
      actorEmail: req.user?.email || "",
      actorRole: req.user?.role || "guest",
      action: "ROOM_PLAN_VERSION_SAVED",
      summary: `Saved room plan ${plan.planRef} v${plan.versionNumber} (${plan.lengthMm}x${plan.widthMm} mm)`,
    });
    return sendApi(req, res, 201, plan);
  } catch {
    return sendApi(req, res, 500, null, "Unable to save room plan version.");
  }
});

v1AdviceSourcingRouter.post(
  "/advice/room-plans/:id/approve",
  requireAuth,
  async (req: AuthRequest, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return sendApi(req, res, 400, null, "Invalid room plan ID.");
    }
    const parsed = approveRoomPlanVersionSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return sendApi(req, res, 400, null, firstZodError(parsed.error.issues));
    }
    try {
      const scope = await getUserScope(req);
      const existing = await getRoomPlanVersionById(id);
      if (!existing) return sendApi(req, res, 404, null, "Room plan version not found.");
      if (
        !isAuthorizedForRecord({
          recordUserId: existing.userId,
          recordCompanyId: existing.companyId,
          scope,
        })
      ) {
        return sendApi(req, res, 403, null, "Not authorized to approve this room plan version.");
      }
      const approved = await approveRoomPlanVersionRecord({
        id: existing.id,
        planRef: existing.planRef,
        approvedByUserId: req.user!.userId,
        approvedByEmail: req.user!.email,
        approvalNote: parsed.data.approvalNote,
      });
      await recordAdviceSourcingAudit({
        domain: "PRODUCT_ADVICE",
        entityType: "room_plan",
        entityId: `${existing.planRef}-v${existing.versionNumber}`,
        companyId: existing.companyId,
        actorUserId: req.user!.userId,
        actorEmail: req.user!.email,
        actorRole: req.user!.role,
        action: "ROOM_PLAN_VERSION_APPROVED",
        summary: `Approved room plan ${existing.planRef} v${existing.versionNumber}`,
        metadata: { approvalNote: parsed.data.approvalNote },
      });
      return sendApi(req, res, 200, approved);
    } catch {
      return sendApi(req, res, 500, null, "Unable to approve room plan version.");
    }
  }
);

v1AdviceSourcingRouter.get("/advice/compatibility-checks", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const scope = await getUserScope(req);
    const items = await listCompatibilityChecksScoped(scope);
    return sendApi(req, res, 200, items);
  } catch {
    return sendApi(req, res, 500, null, "Unable to load compatibility checks.");
  }
});

v1AdviceSourcingRouter.post("/advice/compatibility-checks", optionalAuth, async (req: AuthRequest, res: Response) => {
  const parsed = compatibilityCheckSchema.safeParse(req.body || {});
  if (!parsed.success) {
    return sendApi(req, res, 400, null, firstZodError(parsed.error.issues));
  }
  try {
    const scope = await getUserScope(req);
    const { companyId, title, ...inputs } = parsed.data;
    if (companyId && !scope.isAdmin && !scope.companyIds.includes(companyId)) {
      return sendApi(req, res, 403, null, "You are not a member of the selected company.");
    }
    const record = await createCompatibilityCheckRecord({
      userId: scope.userId,
      companyId: companyId ?? null,
      title,
      inputs,
    });
    return sendApi(req, res, 201, record);
  } catch {
    return sendApi(req, res, 500, null, "Unable to run compatibility check.");
  }
});

v1AdviceSourcingRouter.get("/advice/studio-visits", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const scope = await getUserScope(req);
    const items = await listStudioVisitsScoped(scope);
    return sendApi(req, res, 200, items);
  } catch {
    return sendApi(req, res, 500, null, "Unable to load studio appointments.");
  }
});

v1AdviceSourcingRouter.post("/advice/studio-visits", optionalAuth, async (req: AuthRequest, res: Response) => {
  const parsed = createStudioVisitSchema.safeParse(req.body || {});
  if (!parsed.success) {
    return sendApi(req, res, 400, null, firstZodError(parsed.error.issues));
  }
  try {
    const scope = await getUserScope(req);
    const companyId = parsed.data.companyId ?? null;
    if (companyId && !scope.isAdmin && !scope.companyIds.includes(companyId)) {
      return sendApi(req, res, 403, null, "You are not a member of the selected company.");
    }
    const rec = await createStudioVisitRecord({
      userId: scope.userId,
      companyId,
      ...parsed.data,
    });
    await recordAdviceSourcingAudit({
      domain: "PRODUCT_ADVICE",
      entityType: "studio_visit",
      entityId: rec.visitRef,
      companyId: rec.companyId,
      actorUserId: scope.userId,
      actorEmail: req.user?.email || rec.contactEmail,
      actorRole: req.user?.role || "guest",
      action: "STUDIO_VISIT_REQUESTED",
      summary: `Studio appointment requested for ${rec.preferredDate} (${rec.timeWindow})`,
    });
    return sendApi(req, res, 201, rec);
  } catch {
    return sendApi(req, res, 500, null, "Unable to request studio visit.");
  }
});

// ============================================================================
// SOURCING & TRADE REQUESTS, QUOTES, SUBSTITUTIONS, STOCK HOLDS, MILESTONES
// ============================================================================

v1AdviceSourcingRouter.get("/sourcing/suppliers", optionalAuth, async (_req: Request, res: Response) => {
  try {
    const list = await listLiveSuppliersSafe();
    return sendApi(_req, res, 200, list);
  } catch {
    return sendApi(_req, res, 500, null, "Unable to load supplier directory.");
  }
});

v1AdviceSourcingRouter.get("/sourcing/b2b-summary", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const scope = await getUserScope(req);
    const [accounts, requests, pos] = await Promise.all([
      listCorporateAccounts(),
      listSourcingRequestsScoped(scope),
      listLivePurchaseOrdersSafe(),
    ]);
    const myCompanies = scope.isAdmin
      ? accounts
      : accounts.filter((a) => scope.companyIds.includes(a.id));
    return sendApi(req, res, 200, {
      companies: myCompanies,
      recentRequests: requests.slice(0, 12),
      purchaseOrders: scope.isAdmin ? pos.slice(0, 20) : [],
    });
  } catch {
    return sendApi(req, res, 500, null, "Unable to load B2B account summary.");
  }
});

v1AdviceSourcingRouter.get("/sourcing/requests", optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const scope = await getUserScope(req);
    if (!scope.userId && !scope.isAdmin) {
      return sendApi(req, res, 200, []);
    }
    const items = await listSourcingRequestsScoped(scope);
    return sendApi(req, res, 200, items);
  } catch {
    return sendApi(req, res, 500, null, "Unable to load sourcing requests.");
  }
});

v1AdviceSourcingRouter.get("/sourcing/requests/:id", optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const internal = await getSourcingRequestInternal(String(req.params.id));
    if (!internal) return sendApi(req, res, 404, null, "Sourcing request not found.");

    const scope = await getUserScope(req);
    const tokenOk = verifyAccessResumeToken(internal.resumeTokenHash, extractResumeToken(req));
    if (
      !tokenOk &&
      !isAuthorizedForRecord({
        recordUserId: internal.userId,
        recordCompanyId: internal.companyId,
        scope,
      })
    ) {
      return sendApi(req, res, 403, null, "Sign in or provide your private resume token to view this request.");
    }

    let publicRecord = stripSourcingInternal(internal);
    // Server-enforced lock: the moment an authorized admin/staff account views a supplier's RFQ,
    // stamp adminViewedAt & editLocked=true so the supplier can no longer edit/re-edit it.
    if (scope.isAdmin && req.user && internal.userId !== req.user.userId) {
      const { record: lockedRec, newlyLocked } = await markSourcingRequestViewedByAdmin(internal.id, {
        email: req.user.email,
        role: req.user.role,
      });
      if (lockedRec) {
        publicRecord = lockedRec;
        if (newlyLocked) {
          await recordAdviceSourcingAudit({
            domain: "SOURCING_TRADE",
            entityType: "sourcing_request",
            entityId: lockedRec.referenceCode,
            companyId: lockedRec.companyId,
            actorUserId: req.user.userId,
            actorEmail: req.user.email,
            actorRole: req.user.role,
            action: "SOURCING_REQUEST_VIEWED_BY_ADMIN_LOCKED",
            summary: `Viewed by authorized account (${req.user.email}) — supplier editing permanently locked`,
          });
        }
      }
    }

    const [quotes, substitutions] = await Promise.all([
      listQuoteVersionsForRequest(internal.id),
      listSubstitutionsScoped({ sourcingRequestId: internal.id }),
    ]);

    return sendApi(req, res, 200, {
      request: publicRecord,
      quotes,
      substitutions,
    });
  } catch {
    return sendApi(req, res, 500, null, "Unable to load sourcing request detail.");
  }
});

v1AdviceSourcingRouter.post("/sourcing/requests", optionalAuth, async (req: AuthRequest, res: Response) => {
  const parsed = createSourcingRequestSchema.safeParse(req.body || {});
  if (!parsed.success) {
    return sendApi(req, res, 400, null, firstZodError(parsed.error.issues));
  }
  try {
    const scope = await getUserScope(req);
    const companyId = parsed.data.companyId ?? null;
    if (companyId && !scope.isAdmin && !scope.companyIds.includes(companyId)) {
      return sendApi(req, res, 403, null, "You are not a member of the selected company.");
    }
    const { record, resumeToken } = await createSourcingRequestRecord({
      ...parsed.data,
      userId: scope.userId,
      companyId,
      supplierId: parsed.data.supplierId ?? null,
    });

    await recordAdviceSourcingAudit({
      domain: "SOURCING_TRADE",
      entityType: "sourcing_request",
      entityId: record.referenceCode,
      companyId: record.companyId,
      actorUserId: scope.userId,
      actorEmail: req.user?.email || record.contactEmail,
      actorRole: req.user?.role || "guest",
      action: record.status === "DRAFT" ? "SOURCING_REQUEST_DRAFT_SAVED" : "SOURCING_REQUEST_CREATED",
      summary: `Created ${record.requestType} (${record.referenceCode}) [${record.status}]`,
    });

    return sendApi(req, res, 201, { ...record, resumeToken });
  } catch {
    return sendApi(req, res, 500, null, "Unable to submit sourcing request.");
  }
});

// Supplier edit before submit & re-edit after submit (strictly blocked once viewed by admin/staff)
v1AdviceSourcingRouter.patch(
  "/sourcing/requests/:id",
  requireAuth,
  async (req: AuthRequest, res: Response) => {
    const parsed = updateSourcingRequestSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return sendApi(req, res, 400, null, firstZodError(parsed.error.issues));
    }
    try {
      const existing = await getSourcingRequestInternal(String(req.params.id));
      if (!existing) {
        return sendApi(req, res, 404, null, "Sourcing request not found.");
      }

      const scope = await getUserScope(req);
      if (
        !isAuthorizedForRecord({
          recordUserId: existing.userId,
          recordCompanyId: existing.companyId,
          scope,
        })
      ) {
        return sendApi(req, res, 403, null, "You are not authorized to edit this RFQ.");
      }

      const editCheck = canSupplierEditSourcingRequest(existing, false);
      if (!editCheck.allowed) {
        return sendApi(req, res, 409, null, editCheck.reason);
      }

      const updated = await updateSourcingRequestRecord(existing.id, parsed.data);
      if (!updated) {
        return sendApi(req, res, 404, null, "Sourcing request not found.");
      }

      await recordAdviceSourcingAudit({
        domain: "SOURCING_TRADE",
        entityType: "sourcing_request",
        entityId: updated.referenceCode,
        companyId: updated.companyId,
        actorUserId: req.user!.userId,
        actorEmail: req.user!.email,
        actorRole: req.user!.role,
        action: existing.status === "SUBMITTED" ? "SOURCING_REQUEST_REEDITED" : "SOURCING_REQUEST_UPDATED",
        summary: `Updated ${updated.referenceCode} (${existing.status} -> ${updated.status})`,
      });

      return sendApi(req, res, 200, updated);
    } catch {
      return sendApi(req, res, 500, null, "Unable to update sourcing request.");
    }
  }
);

v1AdviceSourcingRouter.post(
  "/sourcing/quotes/:quoteId/accept",
  requireAuth,
  async (req: AuthRequest, res: Response) => {
    const quoteId = Number(req.params.quoteId);
    if (!Number.isInteger(quoteId) || quoteId <= 0) {
      return sendApi(req, res, 400, null, "Invalid quote ID.");
    }
    try {
      const quote = await getQuoteVersionById(quoteId);
      if (!quote) return sendApi(req, res, 404, null, "Quote version not found.");
      const parent = await getSourcingRequestInternal(quote.sourcingRequestId);
      if (!parent) return sendApi(req, res, 404, null, "Parent sourcing request not found.");

      const scope = await getUserScope(req);
      if (
        !isAuthorizedForRecord({
          recordUserId: parent.userId,
          recordCompanyId: parent.companyId,
          scope,
        })
      ) {
        return sendApi(req, res, 403, null, "Not authorized to accept this quote.");
      }

      if (quote.status !== "ISSUED") {
        return sendApi(req, res, 409, null, `Quote cannot be accepted in status ${quote.status}.`);
      }
      if (quote.expiresAt && new Date(quote.expiresAt).getTime() < Date.now()) {
        return sendApi(req, res, 409, null, "This quote has expired. Please request a refreshed quote.");
      }

      const accepted = await acceptSourcingQuoteVersionRecord({
        quoteId: quote.id,
        sourcingRequestId: parent.id,
        acceptedByUserId: req.user!.userId,
        acceptedByEmail: req.user!.email,
      });

      await recordAdviceSourcingAudit({
        domain: "SOURCING_TRADE",
        entityType: "sourcing_quote",
        entityId: `${parent.referenceCode}-v${quote.versionNumber}`,
        companyId: parent.companyId,
        actorUserId: req.user!.userId,
        actorEmail: req.user!.email,
        actorRole: req.user!.role,
        action: "SOURCING_QUOTE_ACCEPTED",
        summary: `Accepted quote v${quote.versionNumber} (${quote.currency} ${quote.totalAmount})`,
      });

      return sendApi(req, res, 200, accepted);
    } catch {
      return sendApi(req, res, 500, null, "Unable to accept quote.");
    }
  }
);

// Authorized customer decision required before accepting any substitute SKU
v1AdviceSourcingRouter.post(
  "/sourcing/substitutions/:id/decide",
  requireAuth,
  async (req: AuthRequest, res: Response) => {
    const subId = Number(req.params.id);
    if (!Number.isInteger(subId) || subId <= 0) {
      return sendApi(req, res, 400, null, "Invalid substitution review ID.");
    }
    const parsed = decideSubstitutionSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return sendApi(req, res, 400, null, firstZodError(parsed.error.issues));
    }

    try {
      const sub = await getSubstitutionById(subId);
      if (!sub) return sendApi(req, res, 404, null, "Substitution review not found.");
      const parent = await getSourcingRequestInternal(sub.sourcingRequestId);
      if (!parent) return sendApi(req, res, 404, null, "Parent sourcing request not found.");

      const scope = await getUserScope(req);
      // Only the owning customer, an authorized company member, or an operator can decide
      if (
        !isAuthorizedForRecord({
          recordUserId: parent.userId,
          recordCompanyId: parent.companyId,
          scope,
        })
      ) {
        return sendApi(
          req,
          res,
          403,
          null,
          "Only an authorized customer or company member may approve or reject a substitute SKU."
        );
      }

      if (sub.decision !== "PENDING_CUSTOMER_DECISION") {
        return sendApi(req, res, 409, null, `Substitution was already decided (${sub.decision}).`);
      }

      const updated = await decideSubstitutionRecord({
        id: sub.id,
        sourcingRequestId: parent.id,
        decision: parsed.data.decision,
        decidedByUserId: req.user!.userId,
        decidedByEmail: req.user!.email,
        decisionNote: parsed.data.decisionNote,
      });

      await recordAdviceSourcingAudit({
        domain: "SOURCING_TRADE",
        entityType: "sku_substitution",
        entityId: sub.reviewRef,
        companyId: parent.companyId,
        actorUserId: req.user!.userId,
        actorEmail: req.user!.email,
        actorRole: req.user!.role,
        action:
          parsed.data.decision === "APPROVED"
            ? "SUBSTITUTE_APPROVED_BY_CUSTOMER"
            : "SUBSTITUTE_REJECTED_BY_CUSTOMER",
        summary: `${parsed.data.decision}: ${sub.originalSku} -> ${sub.alternativeSku}`,
        metadata: { decisionNote: parsed.data.decisionNote },
      });

      return sendApi(req, res, 200, updated);
    } catch {
      return sendApi(req, res, 500, null, "Unable to record substitution decision.");
    }
  }
);

v1AdviceSourcingRouter.get("/sourcing/stock-holds", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const scope = await getUserScope(req);
    const items = await listStockHoldsScoped(scope);
    return sendApi(req, res, 200, items);
  } catch {
    return sendApi(req, res, 500, null, "Unable to load stock holds.");
  }
});

v1AdviceSourcingRouter.post("/sourcing/stock-holds", optionalAuth, async (req: AuthRequest, res: Response) => {
  const parsed = createStockHoldSchema.safeParse(req.body || {});
  if (!parsed.success) {
    return sendApi(req, res, 400, null, firstZodError(parsed.error.issues));
  }
  try {
    const scope = await getUserScope(req);
    const companyId = parsed.data.companyId ?? null;
    if (companyId && !scope.isAdmin && !scope.companyIds.includes(companyId)) {
      return sendApi(req, res, 403, null, "You are not a member of the selected company.");
    }
    const hold = await createStockHoldRecord({
      userId: scope.userId,
      companyId,
      sourcingRequestId: parsed.data.sourcingRequestId ?? null,
      productId: parsed.data.productId,
      requestedQty: parsed.data.requestedQty,
      holdHours: parsed.data.holdHours,
      notes: parsed.data.notes,
    });
    await recordAdviceSourcingAudit({
      domain: "SOURCING_TRADE",
      entityType: "stock_hold",
      entityId: hold.holdRef,
      companyId: hold.companyId,
      actorUserId: scope.userId,
      actorEmail: req.user?.email || "",
      actorRole: req.user?.role || "guest",
      action: "STOCK_HOLD_REQUESTED",
      summary: `Hold ${hold.holdRef} for ${hold.requestedQty}x ${hold.sku} (${hold.status}, expires ${hold.expiresAt})`,
    });
    return sendApi(req, res, 201, hold);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unable to create stock hold.";
    return sendApi(req, res, 400, null, msg);
  }
});

v1AdviceSourcingRouter.get("/sourcing/milestones", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const scope = await getUserScope(req);
    const poNumber = typeof req.query.poNumber === "string" ? req.query.poNumber.trim() : undefined;
    const list = await listMilestonesScoped({ ...scope, poNumber });
    return sendApi(req, res, 200, list);
  } catch {
    return sendApi(req, res, 500, null, "Unable to load production milestones.");
  }
});

// Commercial offers: Clearance, Sponsored Collections, Private Label
// Customers only see APPROVED_PUBLISHED offers (plus their own pending submissions)
v1AdviceSourcingRouter.get("/sourcing/commercial-offers", optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const scope = await getUserScope(req);
    const offerTypeRaw = typeof req.query.offerType === "string" ? req.query.offerType.toUpperCase() : "";
    const validTypes: CommercialOfferType[] = ["CLEARANCE", "SPONSORED_COLLECTION", "PRIVATE_LABEL"];
    const offerType = validTypes.includes(offerTypeRaw as CommercialOfferType)
      ? (offerTypeRaw as CommercialOfferType)
      : undefined;

    const offers = await listCommercialOffers({
      offerType,
      onlyPublished: !scope.userId && !scope.isAdmin,
      isAdmin: scope.isAdmin,
      userId: scope.userId,
      companyIds: scope.companyIds,
    });
    return sendApi(req, res, 200, offers);
  } catch {
    return sendApi(req, res, 500, null, "Unable to load commercial offers.");
  }
});

// All new sponsored/private-label/clearance proposals start at PENDING_COMMERCIAL_REVIEW
v1AdviceSourcingRouter.post("/sourcing/commercial-offers", requireAuth, async (req: AuthRequest, res: Response) => {
  const parsed = createCommercialOfferSchema.safeParse(req.body || {});
  if (!parsed.success) {
    return sendApi(req, res, 400, null, firstZodError(parsed.error.issues));
  }
  try {
    const scope = await getUserScope(req);
    const companyId = parsed.data.companyId ?? null;
    if (companyId && !scope.isAdmin && !scope.companyIds.includes(companyId)) {
      return sendApi(req, res, 403, null, "You are not a member of the selected company.");
    }
    const created = await createCommercialOfferRecord({
      ...parsed.data,
      companyId,
      submittedByUserId: req.user!.userId,
      submittedByEmail: req.user!.email,
      offerPrice: parsed.data.offerPrice ?? null,
      moq: parsed.data.moq ?? null,
      availableQty: parsed.data.availableQty ?? null,
    });
    await recordAdviceSourcingAudit({
      domain: "COMMERCIAL_REVIEW",
      entityType: "commercial_offer",
      entityId: created.offerRef,
      companyId: created.companyId,
      actorUserId: req.user!.userId,
      actorEmail: req.user!.email,
      actorRole: req.user!.role,
      action: "COMMERCIAL_OFFER_SUBMITTED",
      summary: `Submitted ${created.offerType} "${created.title}" for commercial review`,
    });
    return sendApi(req, res, 201, created);
  } catch {
    return sendApi(req, res, 500, null, "Unable to submit commercial proposal.");
  }
});

// ============================================================================
// PROTECTED ADMIN ROUTES — ADVICE, SOURCING, QUOTES, SUBSTITUTIONS, COMMERCIAL
// ============================================================================

v1AdviceSourcingRouter.get(
  "/admin/advice-sourcing/overview",
  requireAdminOrStaff,
  async (req: AuthRequest, res: Response) => {
    try {
      const [
        adviceRequests,
        sourcingRequests,
        substitutions,
        stockHolds,
        milestones,
        commercialOffers,
        sampleReservations,
        studioVisits,
        roomPlans,
        auditEvents,
      ] = await Promise.all([
        listAdviceRequestsScoped({ isAdmin: true }),
        listSourcingRequestsScoped({ isAdmin: true }),
        listSubstitutionsScoped({ isAdmin: true }),
        listStockHoldsScoped({ isAdmin: true }),
        listMilestonesScoped({ isAdmin: true }),
        listCommercialOffers({ isAdmin: true }),
        listSampleReservationsScoped({ isAdmin: true }),
        listStudioVisitsScoped({ isAdmin: true }),
        listRoomPlanVersionsScoped({ isAdmin: true }),
        listAdviceSourcingAuditEvents({ limit: 80 }),
      ]);
      return sendApi(req, res, 200, {
        counts: {
          adviceRequests: adviceRequests.length,
          sourcingRequests: sourcingRequests.length,
          pendingSubstitutions: substitutions.filter((s) => s.decision === "PENDING_CUSTOMER_DECISION").length,
          pendingCommercialReviews: commercialOffers.filter(
            (o) => o.reviewStatus === "PENDING_COMMERCIAL_REVIEW"
          ).length,
          activeStockHolds: stockHolds.filter((h) => h.status === "ACTIVE_HOLD").length,
          sampleReservations: sampleReservations.length,
          studioVisits: studioVisits.length,
        },
        adviceRequests,
        sourcingRequests,
        substitutions,
        stockHolds,
        milestones,
        commercialOffers,
        sampleReservations,
        studioVisits,
        roomPlans,
        auditEvents,
      });
    } catch {
      return sendApi(req, res, 500, null, "Unable to load advice and sourcing overview.");
    }
  }
);

v1AdviceSourcingRouter.patch(
  "/admin/advice/requests/:id/status",
  requireAdminOrStaff,
  async (req: AuthRequest, res: Response) => {
    const parsed = adminUpdateAdviceStatusSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return sendApi(req, res, 400, null, firstZodError(parsed.error.issues));
    }
    try {
      const updated = await updateAdviceRequestStatusAdmin(
        String(req.params.id),
        parsed.data.status,
        parsed.data.note
      );
      if (!updated) return sendApi(req, res, 404, null, "Advice request not found.");
      await recordAdviceSourcingAudit({
        domain: "PRODUCT_ADVICE",
        entityType: "advice_request",
        entityId: updated.referenceCode,
        companyId: updated.companyId,
        actorUserId: req.user!.userId,
        actorEmail: req.user!.email,
        actorRole: req.user!.role,
        action: "ADVICE_STATUS_UPDATED",
        summary: `Status changed to ${updated.status}`,
        metadata: { note: parsed.data.note },
      });
      return sendApi(req, res, 200, updated);
    } catch {
      return sendApi(req, res, 500, null, "Unable to update advice status.");
    }
  }
);

v1AdviceSourcingRouter.post(
  "/admin/sourcing/requests/:id/mark-viewed",
  requireAdminOrStaff,
  async (req: AuthRequest, res: Response) => {
    try {
      const internal = await getSourcingRequestInternal(String(req.params.id));
      if (!internal) return sendApi(req, res, 404, null, "Sourcing request not found.");

      const { record: lockedRec, newlyLocked } = await markSourcingRequestViewedByAdmin(internal.id, {
        email: req.user!.email,
        role: req.user!.role,
      });
      if (!lockedRec) return sendApi(req, res, 404, null, "Sourcing request not found.");

      if (newlyLocked) {
        await recordAdviceSourcingAudit({
          domain: "SOURCING_TRADE",
          entityType: "sourcing_request",
          entityId: lockedRec.referenceCode,
          companyId: lockedRec.companyId,
          actorUserId: req.user!.userId,
          actorEmail: req.user!.email,
          actorRole: req.user!.role,
          action: "SOURCING_REQUEST_VIEWED_BY_ADMIN_LOCKED",
          summary: `Viewed by authorized account (${req.user!.email}) — supplier editing permanently locked`,
        });
      }

      const [quotes, substitutions] = await Promise.all([
        listQuoteVersionsForRequest(internal.id),
        listSubstitutionsScoped({ sourcingRequestId: internal.id }),
      ]);

      return sendApi(req, res, 200, {
        request: lockedRec,
        quotes,
        substitutions,
        newlyLocked,
      });
    } catch {
      return sendApi(req, res, 500, null, "Unable to mark sourcing request viewed.");
    }
  }
);

v1AdviceSourcingRouter.patch(
  "/admin/sourcing/requests/:id/status",
  requireAdminOrStaff,
  async (req: AuthRequest, res: Response) => {
    const parsed = adminUpdateSourcingStatusSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return sendApi(req, res, 400, null, firstZodError(parsed.error.issues));
    }
    try {
      await markSourcingRequestViewedByAdmin(String(req.params.id), {
        email: req.user!.email,
        role: req.user!.role,
      });
      const updated = await updateSourcingStatusAdmin(
        String(req.params.id),
        parsed.data.status,
        parsed.data.availabilityNote,
        parsed.data.note
      );
      if (!updated) return sendApi(req, res, 404, null, "Sourcing request not found.");
      await recordAdviceSourcingAudit({
        domain: "SOURCING_TRADE",
        entityType: "sourcing_request",
        entityId: updated.referenceCode,
        companyId: updated.companyId,
        actorUserId: req.user!.userId,
        actorEmail: req.user!.email,
        actorRole: req.user!.role,
        action: "SOURCING_STATUS_UPDATED",
        summary: `Status changed to ${updated.status}`,
      });
      return sendApi(req, res, 200, updated);
    } catch {
      return sendApi(req, res, 500, null, "Unable to update sourcing status.");
    }
  }
);

v1AdviceSourcingRouter.post(
  "/admin/sourcing/requests/:id/quotes",
  requireAdminOrStaff,
  async (req: AuthRequest, res: Response) => {
    const parsed = issueSourcingQuoteSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return sendApi(req, res, 400, null, firstZodError(parsed.error.issues));
    }
    try {
      const parent = await getSourcingRequestInternal(String(req.params.id));
      if (!parent) return sendApi(req, res, 404, null, "Sourcing request not found.");
      const quote = await issueSourcingQuoteVersionRecord({
        sourcingRequestId: parent.id,
        ...parsed.data,
        issuedByEmail: req.user!.email,
      });
      await recordAdviceSourcingAudit({
        domain: "SOURCING_TRADE",
        entityType: "sourcing_quote",
        entityId: `${parent.referenceCode}-v${quote.versionNumber}`,
        companyId: parent.companyId,
        actorUserId: req.user!.userId,
        actorEmail: req.user!.email,
        actorRole: req.user!.role,
        action: "SOURCING_QUOTE_ISSUED",
        summary: `Issued quote v${quote.versionNumber} (${quote.currency} ${quote.totalAmount}, expires ${quote.expiresAt})`,
      });
      return sendApi(req, res, 201, quote);
    } catch {
      return sendApi(req, res, 500, null, "Unable to issue quote version.");
    }
  }
);

v1AdviceSourcingRouter.post(
  "/admin/sourcing/requests/:id/substitutions",
  requireAdminOrStaff,
  async (req: AuthRequest, res: Response) => {
    const parsed = proposeSubstitutionSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return sendApi(req, res, 400, null, firstZodError(parsed.error.issues));
    }
    try {
      const parent = await getSourcingRequestInternal(String(req.params.id));
      if (!parent) return sendApi(req, res, 404, null, "Sourcing request not found.");
      const sub = await proposeSkuSubstitutionRecord({
        sourcingRequestId: parent.id,
        companyId: parent.companyId,
        ...parsed.data,
        originalPriceUsd: parsed.data.originalPriceUsd ?? null,
        originalLeadTimeDays: parsed.data.originalLeadTimeDays ?? null,
        alternativePriceUsd: parsed.data.alternativePriceUsd ?? null,
        alternativeLeadTimeDays: parsed.data.alternativeLeadTimeDays ?? null,
      });
      await recordAdviceSourcingAudit({
        domain: "SOURCING_TRADE",
        entityType: "sku_substitution",
        entityId: sub.reviewRef,
        companyId: parent.companyId,
        actorUserId: req.user!.userId,
        actorEmail: req.user!.email,
        actorRole: req.user!.role,
        action: "SUBSTITUTE_PROPOSED",
        summary: `Proposed alternative ${sub.alternativeSku} for ${sub.originalSku} (customer approval required)`,
      });
      return sendApi(req, res, 201, sub);
    } catch {
      return sendApi(req, res, 500, null, "Unable to propose substitution.");
    }
  }
);

v1AdviceSourcingRouter.post(
  "/admin/sourcing/milestones",
  requireAdminOrStaff,
  async (req: AuthRequest, res: Response) => {
    const parsed = createMilestoneSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return sendApi(req, res, 400, null, firstZodError(parsed.error.issues));
    }
    try {
      const rec = await createOrUpdateMilestoneRecord({
        ...parsed.data,
        updatedByEmail: req.user!.email,
      });
      await recordAdviceSourcingAudit({
        domain: "SOURCING_TRADE",
        entityType: "supplier_milestone",
        entityId: rec.trackingRef,
        companyId: rec.companyId,
        actorUserId: req.user!.userId,
        actorEmail: req.user!.email,
        actorRole: req.user!.role,
        action: "SUPPLIER_MILESTONE_RECORDED",
        summary: `${rec.poNumber}: ${rec.milestoneCode} (${rec.status})`,
      });
      return sendApi(req, res, 201, rec);
    } catch {
      return sendApi(req, res, 500, null, "Unable to record milestone.");
    }
  }
);

v1AdviceSourcingRouter.post(
  "/admin/commercial-offers/:id/review",
  requireAdminOrStaff,
  async (req: AuthRequest, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return sendApi(req, res, 400, null, "Invalid commercial offer ID.");
    }
    const parsed = commercialReviewDecisionSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return sendApi(req, res, 400, null, firstZodError(parsed.error.issues));
    }
    try {
      const updated = await reviewCommercialOfferRecord({
        id,
        decision: parsed.data.decision,
        reviewedByUserId: req.user!.userId,
        reviewedByEmail: req.user!.email,
        reviewNotes: parsed.data.reviewNotes,
      });
      if (!updated) return sendApi(req, res, 404, null, "Commercial offer not found.");
      await recordAdviceSourcingAudit({
        domain: "COMMERCIAL_REVIEW",
        entityType: "commercial_offer",
        entityId: updated.offerRef,
        companyId: updated.companyId,
        actorUserId: req.user!.userId,
        actorEmail: req.user!.email,
        actorRole: req.user!.role,
        action: `COMMERCIAL_OFFER_${parsed.data.decision}`,
        summary: `Commercial review ${parsed.data.decision} for "${updated.title}"`,
        metadata: { reviewNotes: parsed.data.reviewNotes },
      });
      return sendApi(req, res, 200, updated);
    } catch {
      return sendApi(req, res, 500, null, "Unable to record commercial review decision.");
    }
  }
);
