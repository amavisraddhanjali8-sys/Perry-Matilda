import express, { type Response } from "express";
import { requireAuth, requireAdminOrStaff, type AuthRequest } from "../middleware/auth.ts";
import {
  addCorporateMember,
  approveOrDeployRelease,
  createDeploymentRelease,
  createImprovementItem,
  decideCorporatePurchaseOrder,
  enrollCorporateAccount,
  executeCompleteSystemValidation,
  generateCorporateStatement,
  getCorporatePortalWorkspace,
  getPilotMetricsSummary,
  listBackgroundWorkers,
  listCorporateAccounts,
  listCorporateMembers,
  listCorporatePurchaseOrders,
  listCorporateStatements,
  listDeploymentReleases,
  listImprovementRegister,
  listSystemValidationRuns,
  submitCorporatePurchaseOrder,
  triggerBackgroundWorker,
  updateCorporateAccountTerms,
  updateImprovementItemStatus,
  upsertPilotCustomer,
} from "../db/corporateOpsRepositories.ts";
import {
  ADMIN_CONTROL_AREAS,
  COMMERCIALIZATION_RELEASES,
  CORPORATE_SECTORS,
  MASTER_DATA_DICTIONARY,
} from "../../shared/corporateOpsHelpers.ts";
import { isOperatorRole } from "../../shared/roleHelpers.ts";

export const v1CorporateOpsRouter = express.Router();

function isAdmin(req: AuthRequest): boolean {
  return isOperatorRole(req.user?.role);
}

function safeErr(err: unknown): string {
  const msg = err instanceof Error ? err.message : "Operation failed";
  if (/sql|postgres|syntax|stack|enoent/i.test(msg)) {
    return "An internal processing constraint prevented completing this request.";
  }
  return msg;
}

// ============================================================================
// PHASE 096: B2B & WHOLESALE PORTAL
// ============================================================================

v1CorporateOpsRouter.get("/b2b/sectors", (_req, res: Response) => {
  return res.json({ data: CORPORATE_SECTORS });
});

v1CorporateOpsRouter.get("/b2b/workspace", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const workspace = await getCorporatePortalWorkspace(
      Number(req.user?.userId || 0),
      String(req.user?.email || "")
    );
    return res.json({ data: workspace });
  } catch (err) {
    return res.status(500).json({ message: safeErr(err) });
  }
});

v1CorporateOpsRouter.get("/b2b/accounts", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const accounts = await listCorporateAccounts(
      isAdmin(req) ? undefined : String(req.user?.email || "")
    );
    return res.json({ data: accounts });
  } catch (err) {
    return res.status(500).json({ message: safeErr(err) });
  }
});

v1CorporateOpsRouter.post("/b2b/enroll", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const body = req.body || {};
    if (!body.companyName || !body.sector) {
      return res.status(400).json({ message: "companyName and sector are required." });
    }
    const created = await enrollCorporateAccount({
      companyName: String(body.companyName),
      sector: body.sector,
      registrationNumber: body.registrationNumber ? String(body.registrationNumber) : "",
      taxId: body.taxId ? String(body.taxId) : "",
      primaryContactName: String(body.primaryContactName || req.user?.name || "Authorized Officer"),
      primaryContactEmail: String(req.user?.email || body.primaryContactEmail || ""),
      primaryContactPhone: body.primaryContactPhone ? String(body.primaryContactPhone) : "",
      billingAddress: body.billingAddress ? String(body.billingAddress) : "",
      userId: req.user?.userId ?? null,
    });
    return res.status(201).json({
      message: "Corporate trade application submitted for approval.",
      data: created.account,
      ownerMember: created.ownerMember,
    });
  } catch (err) {
    return res.status(400).json({ message: safeErr(err) });
  }
});

v1CorporateOpsRouter.patch("/b2b/accounts/:id", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const accountId = Number(req.params.id);
    const updated = await updateCorporateAccountTerms(
      accountId,
      req.body || {},
      req.user?.email || "admin"
    );
    if (!updated) return res.status(404).json({ message: "Corporate account not found." });
    return res.json({ message: `Corporate account updated (${updated.status})`, data: updated });
  } catch (err) {
    return res.status(400).json({ message: safeErr(err) });
  }
});

v1CorporateOpsRouter.get("/b2b/accounts/:id/members", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const accountId = Number(req.params.id);
    if (!isAdmin(req)) {
      const own = await listCorporateAccounts(req.user?.email);
      if (!own.some((a) => a.id === accountId)) {
        return res.status(403).json({ message: "Forbidden: Not an authorized member of this corporate account." });
      }
    }
    return res.json({ data: await listCorporateMembers(accountId) });
  } catch (err) {
    return res.status(500).json({ message: safeErr(err) });
  }
});

v1CorporateOpsRouter.post("/b2b/accounts/:id/members", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const accountId = Number(req.params.id);
    const body = req.body || {};
    if (!isAdmin(req)) {
      const members = await listCorporateMembers(accountId);
      const isOrgAdmin = members.some(
        (m) =>
          (m.userId === req.user?.userId || m.email.toLowerCase() === (req.user?.email || "").toLowerCase()) &&
          (m.role === "ORG_ADMIN" || m.role === "FINANCE_APPROVER")
      );
      if (!isOrgAdmin) {
        return res.status(403).json({ message: "Only Corporate Org Admins or platform staff can authorize team buyers." });
      }
    }
    if (!body.name || !body.email) {
      return res.status(400).json({ message: "Member name and email are required." });
    }
    const created = await addCorporateMember({
      corporateAccountId: accountId,
      name: String(body.name),
      email: String(body.email),
      role: body.role || "PROCUREMENT_OFFICER",
      approvalLimitAmount: Number(body.approvalLimitAmount || 5000),
      canIssuePo: body.canIssuePo !== false,
    });
    return res.status(201).json({ message: "Authorized corporate user added", data: created });
  } catch (err) {
    return res.status(400).json({ message: safeErr(err) });
  }
});

v1CorporateOpsRouter.get("/b2b/purchase-orders", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    if (isAdmin(req)) {
      const accountId = req.query.accountId ? Number(req.query.accountId) : undefined;
      return res.json({ data: await listCorporatePurchaseOrders(accountId) });
    }
    const ownAccounts = await listCorporateAccounts(req.user?.email);
    const accountIds = new Set(ownAccounts.map((a) => a.id));
    const all = await listCorporatePurchaseOrders();
    return res.json({ data: all.filter((po) => accountIds.has(po.corporateAccountId)) });
  } catch (err) {
    return res.status(500).json({ message: safeErr(err) });
  }
});

v1CorporateOpsRouter.post("/b2b/purchase-orders", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const body = req.body || {};
    const corporateAccountId = Number(body.corporateAccountId);
    if (!corporateAccountId || !body.clientPoReference || !Array.isArray(body.items) || body.items.length === 0) {
      return res.status(400).json({
        message: "corporateAccountId, clientPoReference, and at least one line item are required.",
      });
    }
    if (!isAdmin(req)) {
      const own = await listCorporateAccounts(req.user?.email);
      if (!own.some((a) => a.id === corporateAccountId)) {
        return res.status(403).json({ message: "Forbidden: You are not authorized for this corporate account." });
      }
    }
    const result = await submitCorporatePurchaseOrder({
      corporateAccountId,
      clientPoReference: String(body.clientPoReference),
      submittedByUserId: req.user?.userId ?? null,
      submittedByEmail: String(req.user?.email || "buyer@corporate.lk"),
      deliverySiteAddress: String(body.deliverySiteAddress || "Registered Corporate Site"),
      notes: body.notes ? String(body.notes) : "",
      items: body.items,
    });
    return res.status(201).json({
      message: `Corporate Purchase Order ${result.po.poNumber} recorded (${result.po.status})`,
      decisionReason: result.decisionReason,
      data: result.po,
    });
  } catch (err) {
    return res.status(400).json({ message: safeErr(err) });
  }
});

v1CorporateOpsRouter.post("/b2b/purchase-orders/:id/decide", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const poId = Number(req.params.id);
    const status = req.body?.status;
    if (!["APPROVED", "REJECTED", "INVOICED", "FULFILLED"].includes(status)) {
      return res.status(400).json({ message: "Valid decision status required." });
    }
    const allPos = await listCorporatePurchaseOrders();
    const target = allPos.find((p) => p.id === poId);
    if (!target) return res.status(404).json({ message: "Corporate PO not found." });

    if (!isAdmin(req)) {
      const members = await listCorporateMembers(target.corporateAccountId);
      const approver = members.find(
        (m) =>
          m.isActive &&
          (m.userId === req.user?.userId || m.email.toLowerCase() === (req.user?.email || "").toLowerCase()) &&
          (m.role === "ORG_ADMIN" || m.role === "FINANCE_APPROVER") &&
          m.approvalLimitAmount >= target.netPayableAmount
      );
      if (!approver || status === "INVOICED" || status === "FULFILLED") {
        return res.status(403).json({
          message: "Requires Corporate Finance Approver within spending authority or platform admin.",
        });
      }
    }

    const updated = await decideCorporatePurchaseOrder(poId, {
      status,
      approverEmail: String(req.user?.email || "approver"),
      rejectionReason: req.body?.rejectionReason ? String(req.body.rejectionReason) : undefined,
    });
    return res.json({ message: `PO ${updated?.poNumber} marked ${updated?.status}`, data: updated });
  } catch (err) {
    return res.status(400).json({ message: safeErr(err) });
  }
});

v1CorporateOpsRouter.get("/b2b/statements", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    if (isAdmin(req)) {
      const accountId = req.query.accountId ? Number(req.query.accountId) : undefined;
      return res.json({ data: await listCorporateStatements(accountId) });
    }
    const own = await listCorporateAccounts(req.user?.email);
    const ids = new Set(own.map((a) => a.id));
    const all = await listCorporateStatements();
    return res.json({ data: all.filter((s) => ids.has(s.corporateAccountId)) });
  } catch (err) {
    return res.status(500).json({ message: safeErr(err) });
  }
});

v1CorporateOpsRouter.post("/b2b/accounts/:id/statements", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const accountId = Number(req.params.id);
    if (!isAdmin(req)) {
      const own = await listCorporateAccounts(req.user?.email);
      if (!own.some((a) => a.id === accountId)) {
        return res.status(403).json({ message: "Forbidden: Not your corporate account." });
      }
    }
    const stmt = await generateCorporateStatement(
      accountId,
      String(req.body?.periodLabel || new Date().toISOString().slice(0, 7))
    );
    return res.status(201).json({ message: `Statement ${stmt.statementNumber} generated`, data: stmt });
  } catch (err) {
    return res.status(400).json({ message: safeErr(err) });
  }
});

// ============================================================================
// PHASE 097: COMPLETE 13-PILLAR SYSTEM VALIDATION
// ============================================================================

v1CorporateOpsRouter.get("/validation/runs", requireAdminOrStaff, async (_req: AuthRequest, res: Response) => {
  return res.json({ data: await listSystemValidationRuns() });
});

v1CorporateOpsRouter.post("/validation/run", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const environment = String(req.body?.environment || process.env.APP_ENV || "STAGING").toUpperCase();
    const run = await executeCompleteSystemValidation(
      String(req.user?.email || "admin"),
      environment
    );
    return res.status(201).json({
      message: `System validation ${run.runId}: ${run.passCount}/${run.totalChecks} checks passed`,
      data: run,
    });
  } catch (err) {
    return res.status(500).json({ message: safeErr(err) });
  }
});

// ============================================================================
// PHASE 098, 100 & PARTS 05-08: STAGING/PROD DEPLOYMENT, WORKERS, ROADMAP & CONTROLS
// ============================================================================

v1CorporateOpsRouter.get("/deployment/overview", requireAdminOrStaff, async (_req: AuthRequest, res: Response) => {
  try {
    const [releases, workers] = await Promise.all([
      listDeploymentReleases(),
      listBackgroundWorkers(),
    ]);
    return res.json({
      data: {
        environmentProfile: {
          activeEnvironment: (process.env.APP_ENV || "STAGING").toUpperCase(),
          tlsTerminationReady: true,
          privateDatabaseNetworkingConfigured: Boolean(process.env.SQL_HOST),
          stagingDatabaseSeparated: Boolean(process.env.STAGING_DATABASE_URL),
          backupEncryptionKeyConfigured: Boolean(process.env.BACKUP_ENCRYPTION_KEY || process.env.APP_AUTH_SECRET),
          logRetentionDays: Number(process.env.LOG_RETENTION_DAYS || 90),
          monitoringStatus: "HEALTHY",
          alertingActive: true,
        },
        releases,
        workers,
        commercializationReleases: COMMERCIALIZATION_RELEASES,
        adminControlAreas: ADMIN_CONTROL_AREAS,
        masterDataDictionary: MASTER_DATA_DICTIONARY,
      },
    });
  } catch (err) {
    return res.status(500).json({ message: safeErr(err) });
  }
});

v1CorporateOpsRouter.post("/deployment/releases", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const body = req.body || {};
    if (!body.releaseTag) {
      return res.status(400).json({ message: "releaseTag is required." });
    }
    const created = await createDeploymentRelease({
      releaseTag: String(body.releaseTag),
      environment: body.environment === "PRODUCTION" ? "PRODUCTION" : "STAGING",
      gitCommitRef: String(body.gitCommitRef || "main@head"),
      dbMigrationVersion: String(body.dbMigrationVersion || "0008_corporate_ops_expansion"),
      rollbackTargetTag: String(body.rollbackTargetTag || "v2026.03.9-prod"),
      notes: body.notes ? String(body.notes) : "",
      requestedByEmail: String(req.user?.email || "ops@innovistafabriconix.lk"),
    });
    return res.status(201).json({ message: `Release ${created.releaseTag} staged`, data: created });
  } catch (err) {
    return res.status(400).json({ message: safeErr(err) });
  }
});

v1CorporateOpsRouter.post("/deployment/releases/:id/:action", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const releaseId = Number(req.params.id);
    const rawAction = String(req.params.action || "").toUpperCase();
    if (rawAction !== "APPROVE" && rawAction !== "DEPLOY" && rawAction !== "ROLLBACK") {
      return res.status(400).json({ message: "Invalid action. Use approve, deploy, or rollback." });
    }
    const updated = await approveOrDeployRelease(
      releaseId,
      rawAction,
      String(req.user?.email || "admin")
    );
    if (!updated) return res.status(404).json({ message: "Release record not found." });
    return res.json({ message: `Release ${updated.releaseTag} -> ${updated.approvalStatus}`, data: updated });
  } catch (err) {
    return res.status(400).json({ message: safeErr(err) });
  }
});

v1CorporateOpsRouter.post("/deployment/workers/:jobKey/run", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const updated = await triggerBackgroundWorker(String(req.params.jobKey), String(req.user?.email || "admin"));
    if (!updated) return res.status(404).json({ message: "Worker job not found." });
    return res.json({ message: `Worker ${updated.name} executed`, data: updated });
  } catch (err) {
    return res.status(500).json({ message: safeErr(err) });
  }
});

// ============================================================================
// PHASE 099: PILOT 20 COMMERCIALIZATION TRACKER
// ============================================================================

v1CorporateOpsRouter.get("/pilot/customers", requireAdminOrStaff, async (_req: AuthRequest, res: Response) => {
  try {
    const summary = await getPilotMetricsSummary();
    return res.json({ data: summary.records, metrics: summary.metrics });
  } catch (err) {
    return res.status(500).json({ message: safeErr(err) });
  }
});

v1CorporateOpsRouter.post("/pilot/customers", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const body = req.body || {};
    if (!body.customerName || !body.customerEmail || !body.orderNumber) {
      return res.status(400).json({ message: "customerName, customerEmail, and orderNumber are required." });
    }
    const saved = await upsertPilotCustomer(body);
    const summary = await getPilotMetricsSummary();
    return res.status(201).json({
      message: `Pilot customer #${saved.cohortNumber} saved`,
      data: saved,
      metrics: summary.metrics,
    });
  } catch (err) {
    return res.status(400).json({ message: safeErr(err) });
  }
});

// ============================================================================
// PHASE 100: CONTINUOUS IMPROVEMENT REGISTER
// ============================================================================

v1CorporateOpsRouter.get("/improvement/register", requireAdminOrStaff, async (_req: AuthRequest, res: Response) => {
  return res.json({ data: await listImprovementRegister() });
});

v1CorporateOpsRouter.post("/improvement/register", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const body = req.body || {};
    if (!body.title) return res.status(400).json({ message: "Improvement initiative title is required." });
    const created = await createImprovementItem({
      title: String(body.title),
      category: body.category || "COMMERCE",
      releasePhase: body.releasePhase || "RELEASE_4",
      commercialImpact: body.commercialImpact || "HIGH",
      complexityScore: Number(body.complexityScore || 2),
      ownerEmail: String(body.ownerEmail || req.user?.email || "product@innovistafabriconix.lk"),
      measuredOutcome: body.measuredOutcome ? String(body.measuredOutcome) : "",
    });
    return res.status(201).json({ message: `Added ${created.itemCode}`, data: created });
  } catch (err) {
    return res.status(400).json({ message: safeErr(err) });
  }
});

v1CorporateOpsRouter.patch("/improvement/register/:id", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const updated = await updateImprovementItemStatus(
      Number(req.params.id),
      req.body?.status || "IN_PROGRESS",
      req.body?.measuredOutcome
    );
    if (!updated) return res.status(404).json({ message: "Improvement item not found." });
    return res.json({ message: "Initiative updated", data: updated });
  } catch (err) {
    return res.status(400).json({ message: safeErr(err) });
  }
});
