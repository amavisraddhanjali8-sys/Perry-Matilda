import express, { type Request, type Response } from "express";
import { randomBytes } from "node:crypto";
import {
  requireAdminOrStaff,
  requireAuth,
  type AuthRequest,
} from "../middleware/auth.ts";
import {
  approveProjectVersionRecord,
  createCallbackRequestRecord,
  createCustomerProjectRecord,
  createProjectChangeOrderRecord,
  createProjectMilestoneRecord,
  createProjectSnagRecord,
  createProjectVersionRecord,
  createSelfServiceCaseRecord,
  decideProjectChangeOrderAdmin,
  getChannelAvailability,
  getCustomerProjectByIdOrCode,
  getCustomerProjectDetail,
  getInstallmentConfigStatus,
  getSelfServiceCaseByIdOrRef,
  listAllCallbacksAdmin,
  listAllCustomerProjectsAdmin,
  listAllSelfServiceCasesAdmin,
  listCallbacksForAccount,
  listCustomerProjectsForAccount,
  listEnrichedAssetsForAccount,
  listSelfServiceCasesForAccount,
  reviewSelfServiceCaseAdmin,
  updateCallbackAdmin,
  updateProjectSnagRecord,
} from "../db/customerCareProjectsRepositories.ts";
import {
  getIdempotencyRecord,
  getPaymentByIdOrRef,
  getPrivateStorageStatus,
  listAllServicePaymentsAdmin,
  listRequestsForAccount,
  resolveUserCompanyIds,
  saveIdempotencyRecord,
} from "../db/serviceCentreRepositories.ts";
import {
  listCoupons,
  listEnterpriseOrders,
  listPromotions,
  listRefundRequests,
} from "../db/advancedCommerceRepositories.ts";
import { getOrCreateNotificationPreference } from "../db/lifecycleCrmRepositories.ts";
import { isOperatorRole } from "../../shared/roleHelpers.ts";
import {
  adminReviewSelfServiceCaseSchema,
  adminUpdateCallbackSchema,
  CONFIGURED_SELF_SERVICE_POLICIES,
  createCallbackRequestSchema,
  createCustomerProjectSchema,
  createProjectChangeOrderSchema,
  createProjectMilestoneSchema,
  createProjectSnagSchema,
  createProjectVersionSchema,
  createSelfServiceCaseSchema,
  decideProjectChangeOrderSchema,
  evaluateBenefitEligibility,
  majorToMinor,
  updateProjectSnagSchema,
  type PaymentDepositSummary,
} from "../../shared/customerCareProjectsHelpers.ts";
import type { ServiceApiResponse } from "../../shared/serviceCentreHelpers.ts";

export const v1CustomerCareProjectsRouter = express.Router();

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

// Lightweight sliding-window limiter for customer write endpoints
const rateBuckets = new Map<string, number[]>();
function checkWriteRateLimit(key: string, maxPerMinute = 30): boolean {
  const now = Date.now();
  const windowStart = now - 60_000;
  const list = (rateBuckets.get(key) || []).filter((t) => t > windowStart);
  if (list.length >= maxPerMinute) {
    rateBuckets.set(key, list);
    return false;
  }
  list.push(now);
  rateBuckets.set(key, list);
  return true;
}

async function canAccessCase(
  req: AuthRequest,
  c: { userId: number | null; companyId: number | null; contactEmail: string }
): Promise<boolean> {
  if (!req.user) return false;
  if (isOperatorRole(req.user.role)) return true;
  if (c.userId && c.userId === req.user.userId) return true;
  if (c.contactEmail && c.contactEmail.toLowerCase() === String(req.user.email || "").toLowerCase()) return true;
  if (c.companyId !== null) {
    const companyIds = await resolveUserCompanyIds(req.user.userId, req.user.email);
    if (companyIds.includes(c.companyId)) return true;
  }
  return false;
}

async function canAccessProject(
  req: AuthRequest,
  p: { userId: number | null; companyId: number | null; ownerEmail: string; participants: Array<{ email: string }> }
): Promise<boolean> {
  if (!req.user) return false;
  if (isOperatorRole(req.user.role)) return true;
  const emailLower = String(req.user.email || "").toLowerCase();
  if (p.userId && p.userId === req.user.userId) return true;
  if (p.ownerEmail.toLowerCase() === emailLower) return true;
  if (p.participants.some((part) => part.email.toLowerCase() === emailLower)) return true;
  if (p.companyId !== null) {
    const companyIds = await resolveUserCompanyIds(req.user.userId, req.user.email);
    if (companyIds.includes(p.companyId)) return true;
  }
  return false;
}

// ============================================================================
// 1. SELF-SERVICE POLICY (configured policy data only — never invented)
// ============================================================================
v1CustomerCareProjectsRouter.get("/self-service/policy", (_req: Request, res: Response) => {
  return sendApi(_req, res, 200, {
    policies: CONFIGURED_SELF_SERVICE_POLICIES,
    privateStorage: getPrivateStorageStatus(),
    channelAvailability: getChannelAvailability(),
    installmentStatus: getInstallmentConfigStatus(),
    autoApproveEnabled: false,
  });
});

// ============================================================================
// 2. CONSOLIDATED ACCOUNT SUMMARY, BENEFITS, ASSETS & RECEIPT ACCESS
// ============================================================================
v1CustomerCareProjectsRouter.get("/account/summary", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const userId = Number(req.user!.userId);
    const userEmail = String(req.user!.email || "");
    const companyIds = await resolveUserCompanyIds(userId, userEmail);

    const [
      serviceRequests,
      orders,
      careCases,
      callbacks,
      projects,
      assets,
      allServicePayments,
      legacyRefunds,
      notificationPrefs,
      promotions,
      coupons,
    ] = await Promise.all([
      listRequestsForAccount(userId, companyIds),
      listEnterpriseOrders({ customerUserId: userId }).catch(() => []),
      listSelfServiceCasesForAccount(userId, userEmail, companyIds),
      listCallbacksForAccount(userId, userEmail, companyIds),
      listCustomerProjectsForAccount(userId, userEmail, companyIds),
      listEnrichedAssetsForAccount(userId, userEmail, companyIds).catch(() => []),
      listAllServicePaymentsAdmin().catch(() => []),
      listRefundRequests(userId).catch(() => []),
      getOrCreateNotificationPreference({ userId, email: userEmail }).catch(() => null),
      listPromotions(false).catch(() => []),
      listCoupons().catch(() => []),
    ]);

    const ownReqIds = new Set(serviceRequests.map((r) => r.id));
    const servicePayments = allServicePayments.filter(
      (p) =>
        p.userId === userId ||
        ownReqIds.has(p.requestId) ||
        (p.companyId !== null && companyIds.includes(p.companyId))
    );

    // Build honest payment/deposit summary only from verified app records
    const paymentSummaries: PaymentDepositSummary[] = [];
    for (const order of orders) {
      const currency = order.financials?.currency || "LKR";
      const totalMinor = majorToMinor(Number(order.financials?.totalOrderAmount || 0), currency);
      const paidMinor = majorToMinor(Number(order.financials?.amountPaid || 0), currency);
      const balanceMinor = majorToMinor(Number(order.financials?.balanceDue || 0), currency);
      const depositPercent = Number(order.financials?.depositPercent || 0);
      paymentSummaries.push({
        sourceType: "ORDER",
        referenceCode: order.orderCode || String(order.id),
        currency,
        totalMinor,
        depositRequiredMinor: depositPercent > 0 ? Math.round((totalMinor * depositPercent) / 100) : null,
        paidMinor,
        balanceDueMinor: balanceMinor,
        paymentStatus: order.financials?.paymentState || "PENDING",
        receiptStatus: paidMinor > 0 ? "RECORDED" : "NOT_SUBMITTED",
        verifiedAt: order.createdAt || null,
        note: "Derived directly from the order record.",
      });
    }
    for (const sp of servicePayments) {
      const totalMinor = majorToMinor(Number(sp.amount || 0), sp.currency || "LKR");
      const verified = sp.receiptStatus === "RECEIPT_VERIFIED";
      paymentSummaries.push({
        sourceType: "SERVICE_REQUEST",
        referenceCode: sp.paymentRef,
        currency: sp.currency || "LKR",
        totalMinor,
        depositRequiredMinor: null,
        paidMinor: verified ? totalMinor : 0,
        balanceDueMinor: verified ? 0 : totalMinor,
        paymentStatus: sp.paymentStatus,
        receiptStatus: sp.receiptStatus,
        verifiedAt: verified ? sp.updatedAt : null,
        note: "Derived directly from the service payment record.",
      });
    }

    let referenceOrderTotalMinor = 0;
    for (const o of orders) {
      const m = majorToMinor(Number(o.financials?.totalOrderAmount || 0), "LKR");
      if (m > referenceOrderTotalMinor) referenceOrderTotalMinor = m;
    }

    const benefits = evaluateBenefitEligibility({
      promotions: promotions.map((p) => ({
        id: String(p.id),
        name: p.name,
        isActive: Boolean(p.isActive),
        startDate: p.startAt,
        endDate: p.endAt,
        minOrderAmount: Number(p.minOrderAmount || 0),
        discountType: p.type,
        discountValue: Number(p.value || 0),
        freeDelivery: String(p.type || "").toUpperCase().includes("SHIPPING"),
      })),
      coupons: coupons.map((c) => ({
        code: c.code,
        description: c.title,
        isActive: Boolean(c.isActive),
        expiresAt: c.expiresAt,
        minOrderAmount: Number(c.minOrderAmount || 0),
        discountType: c.discountType,
        discountValue: Number(c.discountValue || 0),
        usageLimit: c.maxUses,
        usedCount: c.usedCount,
      })),
      referenceOrderTotalMinor,
      currency: "LKR",
    });

    return sendApi(req, res, 200, {
      companyIds,
      serviceRequests,
      orders: orders.map((o) => ({
        id: o.id,
        orderCode: o.orderCode,
        status: o.status,
        createdAt: o.createdAt,
        currency: o.financials?.currency || "LKR",
        totalMinor: majorToMinor(Number(o.financials?.totalOrderAmount || 0), o.financials?.currency || "LKR"),
        paidMinor: majorToMinor(Number(o.financials?.amountPaid || 0), o.financials?.currency || "LKR"),
        balanceDueMinor: majorToMinor(Number(o.financials?.balanceDue || 0), o.financials?.currency || "LKR"),
        paymentState: o.financials?.paymentState || "PENDING",
        deliveryStatus: o.delivery?.deliveryStatus || "",
        trackingCode: o.delivery?.trackingCode || "",
        estimatedDeliveryDate: o.delivery?.estimatedDeliveryDate || "",
      })),
      paymentSummaries,
      careCases,
      legacyRefunds,
      callbacks,
      projects,
      assets,
      benefits,
      installmentStatus: getInstallmentConfigStatus(),
      channelAvailability: getChannelAvailability(),
      privateStorage: getPrivateStorageStatus(),
      notificationPreferences: notificationPrefs
        ? {
            emailTransactional: notificationPrefs.emailTransactional,
            emailMarketing: notificationPrefs.emailMarketing,
            whatsappTransactional: notificationPrefs.whatsappTransactional,
            whatsappMarketing: notificationPrefs.whatsappMarketing,
            smsTransactional: notificationPrefs.smsTransactional,
            smsMarketing: notificationPrefs.smsMarketing,
          }
        : null,
    });
  } catch {
    return sendApi(req, res, 500, null, "Unable to load your account summary right now.");
  }
});

v1CustomerCareProjectsRouter.get("/account/benefits", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const userId = Number(req.user!.userId);
    const [orders, promotions, coupons] = await Promise.all([
      listEnterpriseOrders({ customerUserId: userId }).catch(() => []),
      listPromotions(false).catch(() => []),
      listCoupons().catch(() => []),
    ]);
    const requestedAmount = req.query.amountMinor ? Number(req.query.amountMinor) : null;
    let referenceOrderTotalMinor = 0;
    if (requestedAmount !== null && Number.isFinite(requestedAmount) && requestedAmount >= 0) {
      referenceOrderTotalMinor = Math.round(requestedAmount);
    } else {
      for (const o of orders) {
        const m = majorToMinor(Number(o.financials?.totalOrderAmount || 0), "LKR");
        if (m > referenceOrderTotalMinor) referenceOrderTotalMinor = m;
      }
    }

    const benefits = evaluateBenefitEligibility({
      promotions: promotions.map((p) => ({
        id: String(p.id),
        name: p.name,
        isActive: Boolean(p.isActive),
        startDate: p.startAt,
        endDate: p.endAt,
        minOrderAmount: Number(p.minOrderAmount || 0),
        discountType: p.type,
        discountValue: Number(p.value || 0),
        freeDelivery: String(p.type || "").toUpperCase().includes("SHIPPING"),
      })),
      coupons: coupons.map((c) => ({
        code: c.code,
        description: c.title,
        isActive: Boolean(c.isActive),
        expiresAt: c.expiresAt,
        minOrderAmount: Number(c.minOrderAmount || 0),
        discountType: c.discountType,
        discountValue: Number(c.discountValue || 0),
        usageLimit: c.maxUses,
        usedCount: c.usedCount,
      })),
      referenceOrderTotalMinor,
      currency: "LKR",
    });

    return sendApi(req, res, 200, {
      referenceOrderTotalMinor,
      currency: "LKR",
      benefits,
      installmentStatus: getInstallmentConfigStatus(),
    });
  } catch {
    return sendApi(req, res, 500, null, "Unable to evaluate benefit rules right now.");
  }
});

v1CustomerCareProjectsRouter.get("/account/assets", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const userId = Number(req.user!.userId);
    const userEmail = String(req.user!.email || "");
    const companyIds = await resolveUserCompanyIds(userId, userEmail);
    const assets = await listEnrichedAssetsForAccount(userId, userEmail, companyIds);
    return sendApi(req, res, 200, assets);
  } catch {
    return sendApi(req, res, 500, null, "Unable to load your product assets right now.");
  }
});

v1CustomerCareProjectsRouter.get("/account/receipts/:paymentId", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const payment = await getPaymentByIdOrRef(String(req.params.paymentId || ""));
    if (!payment) return sendApi(req, res, 404, null, "Receipt record not found.");
    const companyIds = await resolveUserCompanyIds(req.user!.userId, req.user!.email);
    const allowed =
      isOperatorRole(req.user!.role) ||
      payment.userId === req.user!.userId ||
      (payment.companyId !== null && companyIds.includes(payment.companyId));
    if (!allowed) return sendApi(req, res, 403, null, "You do not have access to this receipt.");

    return sendApi(req, res, 200, {
      paymentRef: payment.paymentRef,
      currency: payment.currency,
      amountMinor: majorToMinor(Number(payment.amount || 0), payment.currency),
      paymentStatus: payment.paymentStatus,
      receiptStatus: payment.receiptStatus,
      method: payment.method,
      providerRef: payment.providerRef,
      recordedAt: payment.createdAt,
      updatedAt: payment.updatedAt,
      privateStorage: getPrivateStorageStatus(),
    });
  } catch {
    return sendApi(req, res, 500, null, "Unable to retrieve receipt details.");
  }
});

// ============================================================================
// 3. SELF-SERVICE CASES (Complaints, Warranty, Returns, Take-back, Replacement)
// ============================================================================
v1CustomerCareProjectsRouter.get("/self-service/cases", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const companyIds = await resolveUserCompanyIds(req.user!.userId, req.user!.email);
    const cases = await listSelfServiceCasesForAccount(req.user!.userId, req.user!.email, companyIds);
    return sendApi(req, res, 200, cases);
  } catch {
    return sendApi(req, res, 500, null, "Unable to load your cases.");
  }
});

v1CustomerCareProjectsRouter.get("/self-service/cases/:id", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const found = await getSelfServiceCaseByIdOrRef(String(req.params.id || ""));
    if (!found) return sendApi(req, res, 404, null, "Case not found.");
    if (!(await canAccessCase(req, found))) {
      return sendApi(req, res, 403, null, "You do not have access to this case.");
    }
    return sendApi(req, res, 200, found);
  } catch {
    return sendApi(req, res, 500, null, "Unable to load this case.");
  }
});

v1CustomerCareProjectsRouter.post("/self-service/cases", requireAuth, async (req: AuthRequest, res: Response) => {
  const userId = Number(req.user!.userId);
  if (!checkWriteRateLimit(`case:${userId}`, 20)) {
    return sendApi(req, res, 429, null, "Too many requests submitted. Please wait a minute and try again.");
  }

  const idemKey = extractIdempotencyKey(req);
  if (idemKey) {
    const cached = await getIdempotencyRecord<Record<string, unknown>>(`care_case:${userId}`, idemKey);
    if (cached) return sendApi(req, res, 200, cached);
  }

  const parsed = createSelfServiceCaseSchema.safeParse(req.body || {});
  if (!parsed.success) {
    return sendApi(req, res, 400, null, firstZodError(parsed.error.issues));
  }

  try {
    const companyIds = await resolveUserCompanyIds(userId, req.user!.email);
    const created = await createSelfServiceCaseRecord({
      userId,
      companyId: companyIds[0] ?? null,
      ...parsed.data,
      actorRole: req.user!.role || "customer",
    });

    if (idemKey) {
      await saveIdempotencyRecord(`care_case:${userId}`, idemKey, null, created as unknown as Record<string, unknown>);
    }
    return sendApi(req, res, 201, created);
  } catch {
    return sendApi(req, res, 500, null, "Unable to submit your request right now.");
  }
});

// ============================================================================
// 4. CALLBACK REQUESTS
// ============================================================================
v1CustomerCareProjectsRouter.get("/self-service/callbacks", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const companyIds = await resolveUserCompanyIds(req.user!.userId, req.user!.email);
    const list = await listCallbacksForAccount(req.user!.userId, req.user!.email, companyIds);
    return sendApi(req, res, 200, list);
  } catch {
    return sendApi(req, res, 500, null, "Unable to load your callback requests.");
  }
});

v1CustomerCareProjectsRouter.post("/self-service/callbacks", requireAuth, async (req: AuthRequest, res: Response) => {
  const userId = Number(req.user!.userId);
  if (!checkWriteRateLimit(`callback:${userId}`, 15)) {
    return sendApi(req, res, 429, null, "Too many callback requests. Please wait a minute.");
  }

  const idemKey = extractIdempotencyKey(req);
  if (idemKey) {
    const cached = await getIdempotencyRecord<Record<string, unknown>>(`callback:${userId}`, idemKey);
    if (cached) return sendApi(req, res, 200, cached);
  }

  const parsed = createCallbackRequestSchema.safeParse(req.body || {});
  if (!parsed.success) {
    return sendApi(req, res, 400, null, firstZodError(parsed.error.issues));
  }

  try {
    const companyIds = await resolveUserCompanyIds(userId, req.user!.email);
    const channels = getChannelAvailability();
    const chosenChannel = channels.find((c) => c.channel === parsed.data.preferredChannel);

    const created = await createCallbackRequestRecord({
      userId,
      companyId: companyIds[0] ?? null,
      ...parsed.data,
      actorRole: req.user!.role || "customer",
    });

    const payload = {
      callback: created,
      channelNotice:
        chosenChannel && !chosenChannel.configured
          ? `${chosenChannel.label} automation is not connected yet. Your callback request is saved for manual staff follow-up.`
          : null,
    };

    if (idemKey) {
      await saveIdempotencyRecord(`callback:${userId}`, idemKey, null, payload as unknown as Record<string, unknown>);
    }
    return sendApi(req, res, 201, payload);
  } catch {
    return sendApi(req, res, 500, null, "Unable to save your callback request.");
  }
});

// ============================================================================
// 5. CUSTOMER PROJECTS (Room / Design Work)
// ============================================================================
v1CustomerCareProjectsRouter.get("/customer-projects", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const companyIds = await resolveUserCompanyIds(req.user!.userId, req.user!.email);
    const projects = await listCustomerProjectsForAccount(req.user!.userId, req.user!.email, companyIds);
    return sendApi(req, res, 200, projects);
  } catch {
    return sendApi(req, res, 500, null, "Unable to load your projects.");
  }
});

v1CustomerCareProjectsRouter.get("/customer-projects/:id", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const project = await getCustomerProjectByIdOrCode(String(req.params.id || ""));
    if (!project) return sendApi(req, res, 404, null, "Project not found.");
    if (!(await canAccessProject(req, project))) {
      return sendApi(req, res, 403, null, "You do not have access to this project.");
    }
    const companyIds = await resolveUserCompanyIds(req.user!.userId, req.user!.email);
    const detail = await getCustomerProjectDetail(project, project.userId ?? req.user!.userId, req.user!.email, companyIds);
    return sendApi(req, res, 200, {
      ...detail,
      privateStorage: getPrivateStorageStatus(),
    });
  } catch {
    return sendApi(req, res, 500, null, "Unable to load project details.");
  }
});

v1CustomerCareProjectsRouter.post(
  "/customer-projects/:id/versions/:versionId/approve",
  requireAuth,
  async (req: AuthRequest, res: Response) => {
    const userId = Number(req.user!.userId);
    if (!checkWriteRateLimit(`proj_approve:${userId}`, 20)) {
      return sendApi(req, res, 429, null, "Too many approval attempts. Please wait a moment.");
    }

    const project = await getCustomerProjectByIdOrCode(String(req.params.id || ""));
    if (!project) return sendApi(req, res, 404, null, "Project not found.");
    if (!(await canAccessProject(req, project))) {
      return sendApi(req, res, 403, null, "You do not have access to approve this project.");
    }

    const versionId = Number(req.params.versionId);
    if (!Number.isInteger(versionId) || versionId <= 0) {
      return sendApi(req, res, 400, null, "Invalid version identifier.");
    }

    const idemKey = extractIdempotencyKey(req);
    const scope = `proj_approve:${project.id}:${versionId}:${userId}`;
    if (idemKey) {
      const cached = await getIdempotencyRecord<Record<string, unknown>>(scope, idemKey);
      if (cached) return sendApi(req, res, 200, cached);
    }

    const result = await approveProjectVersionRecord(project, versionId, {
      userId,
      email: String(req.user!.email || ""),
      role: req.user!.role || "customer",
    });

    if (!result.version) {
      return sendApi(req, res, 409, null, result.error || "Unable to approve this version.");
    }

    const payload = { version: result.version, alreadyApproved: Boolean(result.alreadyApproved) };
    if (idemKey) {
      await saveIdempotencyRecord(scope, idemKey, null, payload as unknown as Record<string, unknown>);
    }
    return sendApi(req, res, 200, payload);
  }
);

v1CustomerCareProjectsRouter.post(
  "/customer-projects/:id/change-orders",
  requireAuth,
  async (req: AuthRequest, res: Response) => {
    const project = await getCustomerProjectByIdOrCode(String(req.params.id || ""));
    if (!project) return sendApi(req, res, 404, null, "Project not found.");
    if (!(await canAccessProject(req, project))) {
      return sendApi(req, res, 403, null, "You do not have access to this project.");
    }
    const parsed = createProjectChangeOrderSchema.safeParse(req.body || {});
    if (!parsed.success) return sendApi(req, res, 400, null, firstZodError(parsed.error.issues));

    // Customers cannot inject arbitrary negative or authoritative cost deltas
    const isStaff = isOperatorRole(req.user!.role);
    const co = await createProjectChangeOrderRecord(
      project,
      {
        ...parsed.data,
        deltaMinor: isStaff ? parsed.data.deltaMinor : 0,
        requestedByRole: isStaff ? "STAFF" : "CUSTOMER",
      },
      { userId: req.user!.userId, email: String(req.user!.email || ""), role: req.user!.role || "customer" }
    );
    return sendApi(req, res, 201, co);
  }
);

v1CustomerCareProjectsRouter.post(
  "/customer-projects/:id/snags",
  requireAuth,
  async (req: AuthRequest, res: Response) => {
    const project = await getCustomerProjectByIdOrCode(String(req.params.id || ""));
    if (!project) return sendApi(req, res, 404, null, "Project not found.");
    if (!(await canAccessProject(req, project))) {
      return sendApi(req, res, 403, null, "You do not have access to this project.");
    }
    const parsed = createProjectSnagSchema.safeParse(req.body || {});
    if (!parsed.success) return sendApi(req, res, 400, null, firstZodError(parsed.error.issues));

    const snag = await createProjectSnagRecord(project, parsed.data, {
      userId: req.user!.userId,
      email: String(req.user!.email || ""),
      role: req.user!.role || "customer",
    });
    return sendApi(req, res, 201, snag);
  }
);

// ============================================================================
// 6. STAFF-ONLY ADMIN ROUTES (/api/v1/admin/care-projects/*)
// ============================================================================
v1CustomerCareProjectsRouter.get(
  "/admin/care-projects/overview",
  requireAdminOrStaff,
  async (req: AuthRequest, res: Response) => {
    try {
      const [cases, callbacks, projects] = await Promise.all([
        listAllSelfServiceCasesAdmin(),
        listAllCallbacksAdmin(),
        listAllCustomerProjectsAdmin(),
      ]);
      return sendApi(req, res, 200, {
        cases,
        callbacks,
        projects,
        privateStorage: getPrivateStorageStatus(),
        channelAvailability: getChannelAvailability(),
        installmentStatus: getInstallmentConfigStatus(),
      });
    } catch {
      return sendApi(req, res, 500, null, "Unable to load care & projects admin overview.");
    }
  }
);

v1CustomerCareProjectsRouter.patch(
  "/admin/care-projects/cases/:id/review",
  requireAdminOrStaff,
  async (req: AuthRequest, res: Response) => {
    const parsed = adminReviewSelfServiceCaseSchema.safeParse(req.body || {});
    if (!parsed.success) return sendApi(req, res, 400, null, firstZodError(parsed.error.issues));

    const result = await reviewSelfServiceCaseAdmin(String(req.params.id || ""), parsed.data, {
      userId: req.user?.userId ?? null,
      email: String(req.user?.email || "staff"),
      role: req.user?.role || "admin",
    });

    if (!result.record) {
      return sendApi(req, res, result.error === "Case not found." ? 404 : 400, null, result.error || "Update failed.");
    }
    return sendApi(req, res, 200, result.record);
  }
);

v1CustomerCareProjectsRouter.patch(
  "/admin/care-projects/callbacks/:id",
  requireAdminOrStaff,
  async (req: AuthRequest, res: Response) => {
    const parsed = adminUpdateCallbackSchema.safeParse(req.body || {});
    if (!parsed.success) return sendApi(req, res, 400, null, firstZodError(parsed.error.issues));

    const updated = await updateCallbackAdmin(String(req.params.id || ""), parsed.data, {
      userId: req.user?.userId ?? null,
      email: String(req.user?.email || "staff"),
      role: req.user?.role || "admin",
    });
    if (!updated) return sendApi(req, res, 404, null, "Callback request not found.");
    return sendApi(req, res, 200, updated);
  }
);

v1CustomerCareProjectsRouter.post(
  "/admin/care-projects/projects",
  requireAdminOrStaff,
  async (req: AuthRequest, res: Response) => {
    const parsed = createCustomerProjectSchema.safeParse(req.body || {});
    if (!parsed.success) return sendApi(req, res, 400, null, firstZodError(parsed.error.issues));

    const created = await createCustomerProjectRecord(
      { ...parsed.data, userId: null },
      { userId: req.user?.userId ?? null, email: String(req.user?.email || "staff"), role: req.user?.role || "admin" }
    );
    return sendApi(req, res, 201, created);
  }
);

v1CustomerCareProjectsRouter.post(
  "/admin/care-projects/projects/:id/versions",
  requireAdminOrStaff,
  async (req: AuthRequest, res: Response) => {
    const project = await getCustomerProjectByIdOrCode(String(req.params.id || ""));
    if (!project) return sendApi(req, res, 404, null, "Project not found.");
    const parsed = createProjectVersionSchema.safeParse(req.body || {});
    if (!parsed.success) return sendApi(req, res, 400, null, firstZodError(parsed.error.issues));

    const version = await createProjectVersionRecord(project, parsed.data, {
      userId: req.user?.userId ?? null,
      email: String(req.user?.email || "staff"),
      role: req.user?.role || "admin",
    });
    return sendApi(req, res, 201, version);
  }
);

v1CustomerCareProjectsRouter.patch(
  "/admin/care-projects/projects/:id/change-orders/:coId",
  requireAdminOrStaff,
  async (req: AuthRequest, res: Response) => {
    const project = await getCustomerProjectByIdOrCode(String(req.params.id || ""));
    if (!project) return sendApi(req, res, 404, null, "Project not found.");
    const parsed = decideProjectChangeOrderSchema.safeParse(req.body || {});
    if (!parsed.success) return sendApi(req, res, 400, null, firstZodError(parsed.error.issues));

    const co = await decideProjectChangeOrderAdmin(project, Number(req.params.coId), parsed.data, {
      userId: req.user?.userId ?? null,
      email: String(req.user?.email || "staff"),
      role: req.user?.role || "admin",
    });
    if (!co) return sendApi(req, res, 404, null, "Change order not found.");
    return sendApi(req, res, 200, co);
  }
);

v1CustomerCareProjectsRouter.post(
  "/admin/care-projects/projects/:id/milestones",
  requireAdminOrStaff,
  async (req: AuthRequest, res: Response) => {
    const project = await getCustomerProjectByIdOrCode(String(req.params.id || ""));
    if (!project) return sendApi(req, res, 404, null, "Project not found.");
    const parsed = createProjectMilestoneSchema.safeParse(req.body || {});
    if (!parsed.success) return sendApi(req, res, 400, null, firstZodError(parsed.error.issues));

    const ms = await createProjectMilestoneRecord(project, parsed.data, {
      userId: req.user?.userId ?? null,
      email: String(req.user?.email || "staff"),
      role: req.user?.role || "admin",
    });
    return sendApi(req, res, 201, ms);
  }
);

v1CustomerCareProjectsRouter.patch(
  "/admin/care-projects/projects/:id/snags/:snagId",
  requireAdminOrStaff,
  async (req: AuthRequest, res: Response) => {
    const project = await getCustomerProjectByIdOrCode(String(req.params.id || ""));
    if (!project) return sendApi(req, res, 404, null, "Project not found.");
    const parsed = updateProjectSnagSchema.safeParse(req.body || {});
    if (!parsed.success) return sendApi(req, res, 400, null, firstZodError(parsed.error.issues));

    const updated = await updateProjectSnagRecord(project, Number(req.params.snagId), parsed.data, {
      userId: req.user?.userId ?? null,
      email: String(req.user?.email || "staff"),
      role: req.user?.role || "admin",
    });
    if (!updated) return sendApi(req, res, 404, null, "Snag item not found.");
    return sendApi(req, res, 200, updated);
  }
);
