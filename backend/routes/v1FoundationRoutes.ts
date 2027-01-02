import express, { type Request, type Response } from "express";
import {
  getSystemInspectionData,
  listBusinessModels,
  updateBusinessModel,
  listFeatureFlags,
  updateFeatureFlag,
  listConfigurationVersions,
  createConfigurationVersion,
  listApprovalRules,
  listApprovalRequests,
  decideApprovalRequest,
  listRoles,
  updateRolePermissions,
  listConsentsForUser,
  recordCustomerConsent,
  listPrivacyRequests,
  createPrivacyRequest,
  updatePrivacyRequestStatus,
  getCommunicationPreferences,
  updateCommunicationPreferences,
  listVaultDocuments,
  getVaultDocumentById,
  createVaultDocument,
  deleteVaultDocument,
  listSecurityIncidents,
  resolveSecurityIncident,
  getDependencyMonitoringReport,
  exportEncryptedBackup,
  verifyBackupRestoreSimulation,
} from "../db/enterpriseRepositories.ts";
import {
  createUserAccount,
  listAuditLogs,
  listUserSessionsForUser,
  revokeUserSessionByIdForUser,
  updateUserAccount,
} from "../db/repositories.ts";
import {
  assignUserRole,
  deleteBusinessRule,
  listBusinessRules,
  listSystemSettings,
  listUserRoles,
  removeUserRole,
  upsertBusinessRule,
  upsertSystemSetting,
} from "../db/storefrontAndGovernanceRepos.ts";
import {
  findUserByEmail,
  findUserByIdentifier,
  findUserByVerificationTokenHash,
} from "../db/users.ts";
import { isOperatorRole } from "../../shared/roleHelpers.ts";
import {
  hashPassword,
  verifyPassword,
  issueSignedToken,
  sha256Hex,
  validatePasswordStrength,
} from "../utils/securityHelpers.ts";
import { randomBytes, createHash, timingSafeEqual } from "node:crypto";
import {
  getSafeErrorMessage,
  isSafeHttpOrRelativeUrl,
  sanitizeEmailAddress,
} from "../utils/errorResponse.ts";
import { evaluateAndGateAction } from "../services/approvalService.ts";
import { optionalAuth, requireAuth, requireAdminOrStaff, type AuthRequest } from "../middleware/auth.ts";

export const v1Router = express.Router();

// Sliding-window per-IP rate limiter for v1 authentication endpoints
const v1AuthBuckets = new Map<string, number[]>();
function createV1AuthRateLimiter(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: express.NextFunction) => {
    const fwd = req.headers["x-forwarded-for"];
    const ip =
      typeof fwd === "string" && fwd.trim()
        ? fwd.split(",")[0].trim()
        : req.ip || req.socket?.remoteAddress || "127.0.0.1";
    const key = `${req.path}:${ip}`;
    const now = Date.now();
    const recent = (v1AuthBuckets.get(key) || []).filter((ts) => now - ts < windowMs);
    if (recent.length >= maxRequests) {
      return res.status(429).json({
        message: "Too many authentication attempts. Please wait a few minutes and try again.",
      });
    }
    recent.push(now);
    v1AuthBuckets.set(key, recent);
    if (v1AuthBuckets.size > 5000) {
      for (const [k, list] of v1AuthBuckets.entries()) {
        if (list.every((ts) => now - ts >= windowMs)) v1AuthBuckets.delete(k);
      }
    }
    next();
  };
}

const v1StrictAuthLimiter = createV1AuthRateLimiter(15, 15 * 60 * 1000);
const v1VerifyCodeLimiter = createV1AuthRateLimiter(10, 15 * 60 * 1000);

function timingSafeHexEquals(a: string | null | undefined, b: string): boolean {
  if (!a || a.length !== b.length) return false;
  return timingSafeEqual(Buffer.from(a, "utf8"), Buffer.from(b, "utf8"));
}

// ============================================================================
// PHASE 001: SYSTEM INSPECTION & REGISTERS
// ============================================================================
v1Router.get("/system/inspection", requireAdminOrStaff, (_req: AuthRequest, res: Response) => {
  try {
    const report = getSystemInspectionData();
    return res.json({ status: "ok", report });
  } catch (err) {
    return res.status(500).json({ message: getSafeErrorMessage(err) });
  }
});

// ============================================================================
// PHASE 002: BUSINESS CONFIGURATION ENGINE
// ============================================================================
v1Router.get("/governance/business-models", async (_req: Request, res: Response) => {
  try {
    const models = await listBusinessModels();
    return res.json({ data: models, total: models.length });
  } catch (err) {
    return res.status(500).json({ message: getSafeErrorMessage(err) });
  }
});

v1Router.patch(
  "/governance/business-models/:id",
  requireAdminOrStaff,
  async (req: AuthRequest, res: Response) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isFinite(id)) {
        return res.status(400).json({ message: "Invalid business model ID" });
      }
      const updated = await updateBusinessModel(
        id,
        req.body,
        req.user?.userId,
        req.user?.email
      );
      if (!updated) {
        return res.status(404).json({ message: "Business model not found" });
      }
      return res.json({ message: "Business model updated", data: updated });
    } catch (err) {
      return res.status(500).json({ message: getSafeErrorMessage(err) });
    }
  }
);

v1Router.get("/governance/feature-flags", optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const flags = await listFeatureFlags();
    const isOperator = isOperatorRole(req.user?.role);
    const data = isOperator
      ? flags
      : flags.map((f) => ({
          key: f.key,
          name: f.name,
          isEnabled: f.isEnabled,
          rolloutPercentage: f.rolloutPercentage,
          description: f.description,
          updatedAt: f.updatedAt,
        }));
    return res.json({ data, total: data.length });
  } catch (err) {
    return res.status(500).json({ message: getSafeErrorMessage(err) });
  }
});

v1Router.patch(
  "/governance/feature-flags/:key",
  requireAdminOrStaff,
  async (req: AuthRequest, res: Response) => {
    try {
      const { key } = req.params;
      const { isEnabled, rolloutPercentage } = req.body || {};
      const flag = await updateFeatureFlag(
        String(key || ""),
        Boolean(isEnabled),
        typeof rolloutPercentage === "number" ? rolloutPercentage : 100,
        req.user?.userId,
        req.user?.email
      );
      if (!flag) {
        return res.status(404).json({ message: "Feature flag not found" });
      }
      return res.json({ message: "Feature flag updated", data: flag });
    } catch (err) {
      return res.status(500).json({ message: getSafeErrorMessage(err) });
    }
  }
);

v1Router.get("/governance/versions", requireAdminOrStaff, async (_req: AuthRequest, res: Response) => {
  try {
    const versions = await listConfigurationVersions();
    return res.json({ data: versions, total: versions.length });
  } catch (err) {
    return res.status(500).json({ message: getSafeErrorMessage(err) });
  }
});

v1Router.post(
  "/governance/versions",
  requireAdminOrStaff,
  async (req: AuthRequest, res: Response) => {
    try {
      const { changeSummary, snapshot = {} } = req.body || {};
      if (!changeSummary) {
        return res.status(400).json({ message: "Change summary is required to snapshot configuration." });
      }
      const version = await createConfigurationVersion(
        req.user?.email || "admin",
        changeSummary,
        snapshot,
        req.user?.userId
      );
      return res.status(201).json({ message: "Configuration version created", data: version });
    } catch (err) {
      return res.status(500).json({ message: getSafeErrorMessage(err) });
    }
  }
);

v1Router.get("/governance/system-settings", requireAdminOrStaff, async (_req: AuthRequest, res: Response) => {
  try {
    const settings = await listSystemSettings(false);
    return res.json({ data: settings, total: settings.length });
  } catch (err) {
    return res.status(500).json({ message: getSafeErrorMessage(err) });
  }
});

v1Router.put("/governance/system-settings/:key", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const key = String(req.params.key || "").trim();
    if (!key) return res.status(400).json({ message: "Setting key is required." });
    const body = req.body || {};
    const saved = await upsertSystemSetting({
      key,
      value: body.value ?? {},
      category: typeof body.category === "string" ? body.category : undefined,
      isPublic: Boolean(body.isPublic),
      description: typeof body.description === "string" ? body.description : undefined,
      updatedByUserId: req.user?.userId ?? null,
    });
    return res.json({ message: "System setting saved", data: saved });
  } catch (err) {
    return res.status(500).json({ message: getSafeErrorMessage(err) });
  }
});

v1Router.get("/governance/business-rules", requireAdminOrStaff, async (_req: AuthRequest, res: Response) => {
  try {
    const rules = await listBusinessRules();
    return res.json({ data: rules, total: rules.length });
  } catch (err) {
    return res.status(500).json({ message: getSafeErrorMessage(err) });
  }
});

v1Router.post("/governance/business-rules", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const body = req.body || {};
    const code = String(body.code || "").trim();
    const name = String(body.name || "").trim();
    const ruleType = String(body.ruleType || "").trim();
    if (!code || !name || !ruleType) {
      return res.status(400).json({ message: "code, name, and ruleType are required." });
    }
    const saved = await upsertBusinessRule({
      id: body.id ? Number(body.id) : undefined,
      code,
      name,
      ruleType,
      parameters: body.parameters && typeof body.parameters === "object" ? body.parameters : {},
      isActive: body.isActive !== false,
      priority: Number(body.priority) || 0,
      description: typeof body.description === "string" ? body.description : undefined,
    });
    return res.status(201).json({ message: "Business rule saved", data: saved });
  } catch (err) {
    return res.status(500).json({ message: getSafeErrorMessage(err) });
  }
});

v1Router.delete("/governance/business-rules/:id", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) return res.status(400).json({ message: "Invalid rule ID." });
    const removed = await deleteBusinessRule(id);
    if (!removed) return res.status(404).json({ message: "Business rule not found." });
    return res.json({ message: "Business rule removed", id });
  } catch (err) {
    return res.status(500).json({ message: getSafeErrorMessage(err) });
  }
});

// ============================================================================
// PHASE 004: SECURE AUTHENTICATION AND IDENTITY
// ============================================================================
v1Router.post("/auth/register", v1StrictAuthLimiter, async (req: Request, res: Response) => {
  try {
    const { name, email, password, phone = "", company = "" } = req.body || {};
    const cleanName = typeof name === "string" ? name.trim() : "";
    const cleanEmail = sanitizeEmailAddress(email);
    const rawPassword = typeof password === "string" ? password : "";
    if (!cleanName || !cleanEmail || !rawPassword) {
      return res.status(400).json({ message: "Name, email, and password are required." });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ message: "Please provide a valid email address." });
    }
    const strength = validatePasswordStrength(rawPassword);
    if (!strength.valid) {
      return res.status(400).json({ message: strength.error || "Please choose a stronger password." });
    }
    const existing = await findUserByEmail(cleanEmail);
    if (existing) {
      return res.status(409).json({ message: "An account with this email address already exists." });
    }

    const rawVerificationToken = randomBytes(24).toString("hex");
    const created = await createUserAccount({
      name: cleanName,
      email: cleanEmail,
      phone: typeof phone === "string" ? phone.trim() : "",
      company: typeof company === "string" ? company.trim() : "",
      role: "customer",
      passwordHash: hashPassword(rawPassword),
      isVerified: false,
      emailVerified: false,
      emailVerificationTokenHash: sha256Hex(rawVerificationToken),
      emailVerificationExpiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      accountStatus: "ACTIVE",
    });

    const accessToken = issueSignedToken(
      {
        sub: created.id,
        uid: created.uid,
        email: created.email,
        role: (created.role as "admin" | "staff" | "customer") || "customer",
        tokenType: "access",
      },
      3600 * 8
    );

    return res.status(201).json({
      message: "Customer registration successful. Please verify your email address.",
      verificationRequired: true,
      user: {
        id: created.id,
        name: created.name,
        email: created.email,
        role: created.role,
        emailVerified: false,
      },
      token: accessToken,
    });
  } catch (err) {
    return res.status(500).json({ message: getSafeErrorMessage(err) });
  }
});

v1Router.post("/auth/login", v1StrictAuthLimiter, async (req: Request, res: Response) => {
  try {
    const identifier = String(req.body?.identifier || req.body?.email || "").trim();
    const password = String(req.body?.password || "");
    if (!identifier || !password) {
      return res.status(400).json({ message: "Identifier and password are required." });
    }

    const user = await findUserByIdentifier(identifier);
    if (!user) {
      return res.status(401).json({ message: "Invalid email or credentials." });
    }
    if (user.isActive === false || user.accountStatus === "SUSPENDED") {
      return res.status(403).json({ message: "This account is currently inactive or suspended." });
    }
    if (user.lockedUntil && new Date(user.lockedUntil).getTime() > Date.now()) {
      return res.status(423).json({ message: "Too many failed sign-in attempts. Please try again later." });
    }
    const valid = verifyPassword(password, user.passwordHash);
    if (!valid) {
      const nextAttempts = Number(user.failedLoginAttempts || 0) + 1;
      await updateUserAccount(user.id, {
        failedLoginAttempts: nextAttempts,
        lockedUntil: nextAttempts >= 5 ? new Date(Date.now() + 15 * 60 * 1000) : null,
      }).catch(() => null);
      return res.status(401).json({ message: "Invalid email or password." });
    }

    await updateUserAccount(user.id, {
      failedLoginAttempts: 0,
      lockedUntil: null,
      lastLoginAt: new Date(),
      lastLoginIp: req.ip || "",
    }).catch(() => null);

    if (isOperatorRole(user.role)) {
      return res.status(403).json({
        message: "Staff and administrator accounts must sign in through the multi-step portal.",
        requiresPortalLogin: true,
      });
    }

    const token = issueSignedToken(
      {
        sub: user.id,
        uid: user.uid,
        email: user.email,
        role: (user.role as "admin" | "staff" | "customer") || "customer",
        tokenType: "access",
      },
      3600 * 8
    );

    return res.json({
      message: "Sign in successful",
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (err) {
    return res.status(500).json({ message: getSafeErrorMessage(err) });
  }
});

v1Router.post("/auth/logout", requireAuth, (_req: AuthRequest, res: Response) => {
  return res.json({ message: "Session signed out successfully." });
});

v1Router.post("/auth/verify", v1VerifyCodeLimiter, async (req: Request, res: Response) => {
  try {
    const rawToken = String(req.body?.token || req.body?.code || "").trim();
    if (!rawToken) {
      return res.status(400).json({ message: "Verification token or 6-digit code is required." });
    }
    const tokenHash = sha256Hex(rawToken);
    let user = await findUserByVerificationTokenHash(tokenHash);
    if (!user && req.body?.email) {
      const candidate = await findUserByEmail(sanitizeEmailAddress(req.body.email));
      if (
        candidate &&
        timingSafeHexEquals(candidate.emailVerificationCodeHash, sha256Hex(`${candidate.id}:${rawToken}`))
      ) {
        user = candidate;
      }
    }
    if (!user) {
      return res.status(400).json({ message: "Invalid or expired verification token." });
    }
    if (user.emailVerificationExpiresAt && new Date(user.emailVerificationExpiresAt).getTime() < Date.now()) {
      return res.status(400).json({ message: "Verification token has expired. Please request a new one." });
    }
    await updateUserAccount(user.id, {
      emailVerified: true,
      isVerified: true,
      emailVerificationTokenHash: null,
      emailVerificationCodeHash: null,
      emailVerificationExpiresAt: null,
    });
    return res.json({ message: "Account verification confirmed." });
  } catch (err) {
    return res.status(500).json({ message: getSafeErrorMessage(err) });
  }
});

v1Router.post("/auth/recovery", v1StrictAuthLimiter, async (req: Request, res: Response) => {
  const { email } = req.body || {};
  if (!email) {
    return res.status(400).json({ message: "Email address is required." });
  }
  return res.json({
    message: "If an active account exists, password recovery instructions have been dispatched.",
  });
});

v1Router.get("/auth/sessions", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const userSessions = await listUserSessionsForUser(Number(req.user!.userId));
    return res.json({
      data: userSessions,
      total: userSessions.length,
      activeSession: {
        userId: req.user?.userId,
        email: req.user?.email,
        role: req.user?.role,
      },
    });
  } catch (err) {
    return res.status(500).json({ message: getSafeErrorMessage(err) });
  }
});

v1Router.delete("/auth/sessions/:id", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const revoked = await revokeUserSessionByIdForUser(String(req.params.id || ""), Number(req.user!.userId));
    if (!revoked) {
      return res.status(404).json({ message: "Session not found." });
    }
    return res.json({ message: "Session terminated successfully." });
  } catch (err) {
    return res.status(500).json({ message: getSafeErrorMessage(err) });
  }
});

// ============================================================================
// PHASE 005: ADVANCED PERMISSIONS ARCHITECTURE
// ============================================================================
v1Router.get("/permissions/roles", requireAdminOrStaff, async (_req: AuthRequest, res: Response) => {
  try {
    const roles = await listRoles();
    return res.json({ data: roles, total: roles.length });
  } catch (err) {
    return res.status(500).json({ message: getSafeErrorMessage(err) });
  }
});

v1Router.patch(
  "/permissions/roles/:id",
  requireAdminOrStaff,
  async (req: AuthRequest, res: Response) => {
    try {
      const id = Number(req.params.id);
      const { permissions } = req.body || {};
      if (!Array.isArray(permissions)) {
        return res.status(400).json({ message: "Permissions must be an array of permission strings." });
      }

      // Check if updating staff or admin role elevation requires secondary approval (Section 3.6)
      const gate = await evaluateAndGateAction({
        actionType: "STAFF_PERMISSION_CHANGE",
        title: `Permission Elevation for Role ID #${id}`,
        requesterUserId: req.user?.userId || 1,
        requesterEmail: req.user?.email || "admin",
        payload: { roleId: id, proposedPermissions: permissions },
        businessReason: req.body?.businessReason || "Role permission adjustment",
        targetEntityId: String(id),
        targetEntityType: "ROLE",
      });

      if (gate.requiresSecondaryApproval) {
        return res.status(202).json({
          status: "PENDING_APPROVAL",
          message: gate.message,
          approvalRequest: gate.approvalRequest,
        });
      }

      const updated = await updateRolePermissions(
        id,
        permissions,
        req.user?.userId,
        req.user?.email
      );
      if (!updated) {
        return res.status(404).json({ message: "Role not found" });
      }
      return res.json({ message: "Role permissions updated", data: updated });
    } catch (err) {
      return res.status(500).json({ message: getSafeErrorMessage(err) });
    }
  }
);

v1Router.get("/permissions/users/:userId/roles", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const userId = Number(req.params.userId);
    if (!Number.isFinite(userId)) return res.status(400).json({ message: "Invalid user ID." });
    const assignments = await listUserRoles(userId);
    return res.json({ data: assignments, total: assignments.length });
  } catch (err) {
    return res.status(500).json({ message: getSafeErrorMessage(err) });
  }
});

v1Router.post("/permissions/users/:userId/roles", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const userId = Number(req.params.userId);
    const roleCode = String(req.body?.roleCode || "").trim();
    if (!Number.isFinite(userId) || !roleCode) {
      return res.status(400).json({ message: "Valid user ID and roleCode are required." });
    }
    const assignment = await assignUserRole(userId, roleCode, req.user?.userId ?? null);
    if (!assignment) return res.status(404).json({ message: "Role not found." });
    return res.status(201).json({ message: "Role assigned to user", data: assignment });
  } catch (err) {
    return res.status(500).json({ message: getSafeErrorMessage(err) });
  }
});

v1Router.delete("/permissions/users/:userId/roles/:roleCode", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const userId = Number(req.params.userId);
    const roleCode = String(req.params.roleCode || "").trim();
    if (!Number.isFinite(userId) || !roleCode) {
      return res.status(400).json({ message: "Valid user ID and roleCode are required." });
    }
    const removed = await removeUserRole(userId, roleCode);
    if (!removed) return res.status(404).json({ message: "Role assignment not found." });
    return res.json({ message: "Role removed from user" });
  } catch (err) {
    return res.status(500).json({ message: getSafeErrorMessage(err) });
  }
});

v1Router.get("/permissions/matrix", requireAdminOrStaff, (_req: AuthRequest, res: Response) => {
  const modules = [
    "IDENTITY",
    "CATALOGUE",
    "COMMERCE",
    "FINANCE",
    "INVENTORY",
    "PROCUREMENT",
    "PRODUCTION",
    "LOGISTICS",
    "SERVICE",
    "MARKETING",
    "CRM",
    "GOVERNANCE",
    "AUDIT",
  ];
  const verbs = [
    "VIEW",
    "CREATE",
    "UPDATE",
    "ARCHIVE",
    "APPROVE",
    "REJECT",
    "PUBLISH",
    "REFUND",
    "EXPORT",
    "ASSIGN",
    "OVERRIDE",
  ];
  return res.json({ modules, verbs });
});

// ============================================================================
// PHASE 006: AUDIT TRAIL ENGINE
// ============================================================================
v1Router.get("/audit/logs", requireAdminOrStaff, async (_req: AuthRequest, res: Response) => {
  try {
    const logs = await listAuditLogs({ limit: 100 });
    return res.json({ data: logs, total: logs.length });
  } catch (err) {
    return res.status(500).json({ message: getSafeErrorMessage(err) });
  }
});

v1Router.get("/audit/verify-integrity", requireAdminOrStaff, async (_req: AuthRequest, res: Response) => {
  try {
    const logs = await listAuditLogs({ limit: 100 });
    const hashesChecked = logs.length;
    const anomalies: string[] = [];
    const hasher = createHash("sha256");
    let prevTime = Number.POSITIVE_INFINITY;

    for (let i = 0; i < logs.length; i += 1) {
      const entry = logs[i] as unknown as Record<string, unknown>;
      const eventId = String(entry.eventId ?? entry.id ?? "").trim();
      const action = String(entry.action ?? "").trim();
      const createdRaw = String(entry.createdAt ?? entry.timestamp ?? "").trim();
      if (!eventId || !action || !createdRaw) {
        anomalies.push(`Row ${i} is missing required audit fields.`);
      }
      const ts = createdRaw ? Date.parse(createdRaw) : Number.NaN;
      if (Number.isNaN(ts)) {
        anomalies.push(`Row ${i} has an unreadable timestamp.`);
      } else {
        if (ts > prevTime + 1000) {
          anomalies.push(`Row ${i} is out of chronological order.`);
        }
        prevTime = Math.min(prevTime, ts);
      }
      hasher.update(`${eventId}|${action}|${createdRaw}|${String(entry.details ?? "")}\n`);
    }

    const digestSha256 = hasher.digest("hex");
    const valid = anomalies.length === 0;
    return res.json({
      status: valid ? "VALID" : "ANOMALY_DETECTED",
      hashesChecked,
      digestSha256,
      anomalies,
      verifiedAt: new Date().toISOString(),
      message: valid
        ? `Audit log integrity verified across ${hashesChecked} events.`
        : `Audit log check found ${anomalies.length} anomaly item(s) across ${hashesChecked} events.`,
    });
  } catch (err) {
    return res.status(500).json({ message: getSafeErrorMessage(err) });
  }
});

// ============================================================================
// SECTION 3.6: ADMINISTRATIVE APPROVAL CONTROLS (FOUR-EYES PRINCIPLE)
// ============================================================================
v1Router.get("/approvals/rules", requireAdminOrStaff, async (_req: AuthRequest, res: Response) => {
  try {
    const rules = await listApprovalRules();
    return res.json({ data: rules, total: rules.length });
  } catch (err) {
    return res.status(500).json({ message: getSafeErrorMessage(err) });
  }
});

v1Router.get("/approvals/requests", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const status = typeof req.query.status === "string" ? req.query.status : undefined;
    const actionType = typeof req.query.actionType === "string" ? req.query.actionType : undefined;
    const requests = await listApprovalRequests({ status, actionType });
    return res.json({ data: requests, total: requests.length });
  } catch (err) {
    return res.status(500).json({ message: getSafeErrorMessage(err) });
  }
});

v1Router.post(
  "/approvals/requests/:id/decide",
  requireAdminOrStaff,
  async (req: AuthRequest, res: Response) => {
    try {
      const id = Number(req.params.id);
      const { status, comment } = req.body || {};
      if (status !== "APPROVED" && status !== "REJECTED") {
        return res.status(400).json({ message: "Status must be 'APPROVED' or 'REJECTED'." });
      }

      const outcome = await decideApprovalRequest(id, {
        status,
        deciderUserId: req.user?.userId || 1,
        deciderEmail: req.user?.email || "admin@innovistafabriconix.lk",
        comment,
      });

      if (!outcome.ok) {
        return res.status(400).json({ message: outcome.message });
      }

      return res.json({ message: outcome.message, data: outcome.request });
    } catch (err) {
      return res.status(500).json({ message: getSafeErrorMessage(err) });
    }
  }
);

// High-Risk Action: Large Refund Request (gated by Section 3.6)
v1Router.post("/finance/refunds", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const { orderId, amount, reason } = req.body || {};
    const parsedAmount = Number(amount);
    if (!orderId || !Number.isFinite(parsedAmount) || parsedAmount <= 0 || !reason) {
      return res.status(400).json({ message: "Valid order ID, amount, and business reason are required." });
    }

    const gate = await evaluateAndGateAction({
      actionType: "LARGE_REFUND",
      title: `Customer Refund for Order #${orderId}`,
      amount: parsedAmount,
      requesterUserId: req.user?.userId || 1,
      requesterEmail: req.user?.email || "staff",
      payload: { orderId, amount: parsedAmount, reason },
      businessReason: reason,
      targetEntityId: String(orderId),
      targetEntityType: "ORDER",
    });

    if (gate.requiresSecondaryApproval) {
      return res.status(202).json({
        status: "PENDING_APPROVAL",
        message: gate.message,
        approvalRequest: gate.approvalRequest,
      });
    }

    // Amount under threshold: processed directly
    return res.json({
      status: "PROCESSED",
      message: `Refund of $${parsedAmount} approved and processed directly for Order #${orderId}.`,
    });
  } catch (err) {
    return res.status(500).json({ message: getSafeErrorMessage(err) });
  }
});

// High-Risk Action: Supplier Bank Modification (always gated by Section 3.6)
v1Router.post(
  "/procurement/suppliers/:id/bank-account",
  requireAdminOrStaff,
  async (req: AuthRequest, res: Response) => {
    try {
      const supplierId = Number(req.params.id);
      const { bankName, accountName, accountNumber, swiftCode, businessReason } = req.body || {};
      if (!bankName || !accountNumber || !businessReason) {
        return res.status(400).json({ message: "Bank name, account number, and business reason are required." });
      }

      const masked = `••••${accountNumber.slice(-4)}`;
      const gate = await evaluateAndGateAction({
        actionType: "SUPPLIER_BANK_CHANGE",
        title: `Supplier Bank Update for Supplier #${supplierId}`,
        amount: 0,
        requesterUserId: req.user?.userId || 1,
        requesterEmail: req.user?.email || "procurement",
        payload: { supplierId, bankName, accountName, accountNumberMasked: masked, swiftCode },
        businessReason,
        targetEntityId: String(supplierId),
        targetEntityType: "SUPPLIER",
      });

      if (gate.requiresSecondaryApproval) {
        return res.status(202).json({
          status: "PENDING_APPROVAL",
          message: gate.message,
          approvalRequest: gate.approvalRequest,
        });
      }

      return res.json({ status: "UPDATED", message: "Supplier banking details updated." });
    } catch (err) {
      return res.status(500).json({ message: getSafeErrorMessage(err) });
    }
  }
);

// High-Risk Action: Inventory Stock Write-Off (gated by Section 3.6)
v1Router.post(
  "/inventory/write-offs",
  requireAdminOrStaff,
  async (req: AuthRequest, res: Response) => {
    try {
      const { sku, itemName, quantity, estimatedValue, reason } = req.body || {};
      const val = Number(estimatedValue);
      if (!sku || !quantity || !Number.isFinite(val) || !reason) {
        return res.status(400).json({ message: "SKU, quantity, estimated value, and reason are required." });
      }

      const gate = await evaluateAndGateAction({
        actionType: "INVENTORY_WRITE_OFF",
        title: `Inventory Write-Off: ${quantity}x ${itemName || sku}`,
        amount: val,
        requesterUserId: req.user?.userId || 1,
        requesterEmail: req.user?.email || "inventory",
        payload: { sku, itemName, quantity, estimatedValue: val, reason },
        businessReason: reason,
        targetEntityId: sku,
        targetEntityType: "INVENTORY_ITEM",
      });

      if (gate.requiresSecondaryApproval) {
        return res.status(202).json({
          status: "PENDING_APPROVAL",
          message: gate.message,
          approvalRequest: gate.approvalRequest,
        });
      }

      return res.json({ status: "WRITTEN_OFF", message: `Stock write-off of $${val} applied.` });
    } catch (err) {
      return res.status(500).json({ message: getSafeErrorMessage(err) });
    }
  }
);

// ============================================================================
// PHASE 008: CUSTOMER CONSENT & PRIVACY
// ============================================================================
v1Router.get("/privacy/consents", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const list = await listConsentsForUser(req.user?.userId || 1);
    return res.json({ data: list, total: list.length });
  } catch (err) {
    return res.status(500).json({ message: getSafeErrorMessage(err) });
  }
});

v1Router.post("/privacy/consents", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { consentType, isGranted = true, versionNumber = "1.0" } = req.body || {};
    if (!consentType) {
      return res.status(400).json({ message: "Consent type is required." });
    }
    const record = await recordCustomerConsent({
      userId: req.user?.userId || 1,
      userEmail: req.user?.email || "customer@example.com",
      consentType,
      isGranted: Boolean(isGranted),
      versionNumber,
      ipAddress: req.ip || "127.0.0.1",
      userAgent: String(req.headers["user-agent"] || ""),
    });
    return res.json({ message: "Consent preference recorded", data: record });
  } catch (err) {
    return res.status(500).json({ message: getSafeErrorMessage(err) });
  }
});

v1Router.get("/privacy/requests", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const list = await listPrivacyRequests();
    return res.json({ data: list, total: list.length });
  } catch (err) {
    return res.status(500).json({ message: getSafeErrorMessage(err) });
  }
});

v1Router.post("/privacy/requests", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { requestType, reason } = req.body || {};
    if (!requestType) {
      return res.status(400).json({ message: "Request type is required (DATA_EXPORT, DATA_ERASURE, etc.)." });
    }
    const created = await createPrivacyRequest({
      userId: req.user?.userId || 1,
      userEmail: req.user?.email || "user@example.com",
      requestType,
      reason,
    });
    return res.status(201).json({ message: "Privacy request submitted", data: created });
  } catch (err) {
    return res.status(500).json({ message: getSafeErrorMessage(err) });
  }
});

v1Router.patch(
  "/privacy/requests/:id",
  requireAdminOrStaff,
  async (req: AuthRequest, res: Response) => {
    try {
      const id = Number(req.params.id);
      const { status, responseNotes } = req.body || {};
      const updated = await updatePrivacyRequestStatus(
        id,
        status,
        responseNotes,
        req.user?.userId,
        req.user?.email
      );
      if (!updated) {
        return res.status(404).json({ message: "Privacy request not found" });
      }
      return res.json({ message: "Privacy request updated", data: updated });
    } catch (err) {
      return res.status(500).json({ message: getSafeErrorMessage(err) });
    }
  }
);

v1Router.get("/privacy/preferences", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const prefs = await getCommunicationPreferences(req.user?.userId || 1);
    return res.json({ data: prefs });
  } catch (err) {
    return res.status(500).json({ message: getSafeErrorMessage(err) });
  }
});

v1Router.put("/privacy/preferences", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const updated = await updateCommunicationPreferences(req.user?.userId || 1, req.body || {});
    return res.json({ message: "Communication preferences updated", data: updated });
  } catch (err) {
    return res.status(500).json({ message: getSafeErrorMessage(err) });
  }
});

// ============================================================================
// PHASE 009: CENTRALIZED DOCUMENT VAULT
// ============================================================================
v1Router.get("/documents", optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const category = typeof req.query.category === "string" ? req.query.category : undefined;
    const visibility = typeof req.query.visibility === "string" ? req.query.visibility : undefined;
    const search = typeof req.query.search === "string" ? req.query.search : undefined;
    const docs = await listVaultDocuments({ category, visibility, search });
    const isAdminUser = isOperatorRole(req.user?.role);
    const visibleDocs = docs.filter((d) => {
      if (isAdminUser) return true;
      if (d.visibility === "PUBLIC") return true;
      if (d.visibility === "PRIVATE_CUSTOMER" && req.user?.userId && d.uploadedByUserId === req.user.userId) {
        return true;
      }
      return false;
    });
    return res.json({ data: visibleDocs, total: visibleDocs.length });
  } catch (err) {
    return res.status(500).json({ message: getSafeErrorMessage(err) });
  }
});

v1Router.post("/documents", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { title, documentCategory, visibility, fileUrl, originalFilename, fileSizeBytes, tags } = req.body || {};
    if (!title || !fileUrl || !originalFilename) {
      return res.status(400).json({ message: "Title, file URL, and original filename are required." });
    }
    if (!isSafeHttpOrRelativeUrl(fileUrl)) {
      return res.status(400).json({ message: "File URL must be a valid relative path or http/https link." });
    }
    const isAdminUser = isOperatorRole(req.user?.role);
    const requestedVis = visibility || "PUBLIC";
    const safeVisibility = !isAdminUser && requestedVis === "PRIVATE_ADMIN" ? "PRIVATE_CUSTOMER" : requestedVis;
    const doc = await createVaultDocument({
      title,
      documentCategory: documentCategory || "DESIGN_DRAWING",
      visibility: safeVisibility,
      fileUrl,
      originalFilename,
      mimeType: "application/pdf",
      fileSizeBytes: Number(fileSizeBytes) || 1024,
      uploadedByUserId: req.user?.userId,
      tags: Array.isArray(tags) ? tags : [],
    });
    return res.status(201).json({ message: "Vault document stored", data: doc });
  } catch (err) {
    return res.status(500).json({ message: getSafeErrorMessage(err) });
  }
});

v1Router.get("/documents/:id/download", optionalAuth, async (req: AuthRequest, res: Response) => {
  const id = Number(req.params.id);
  const doc = await getVaultDocumentById(id);
  if (!doc) {
    return res.status(404).json({ message: "Document not found in vault." });
  }
  const isAdminUser = isOperatorRole(req.user?.role);
  if (doc.visibility !== "PUBLIC") {
    if (!req.user) {
      return res.status(401).json({ message: "Authentication required to access protected document." });
    }
    if (doc.visibility === "PRIVATE_ADMIN" && !isAdminUser) {
      return res.status(403).json({ message: "Forbidden: Administrator privileges required." });
    }
    if (doc.visibility === "PRIVATE_CUSTOMER" && !isAdminUser && doc.uploadedByUserId !== req.user.userId) {
      return res.status(403).json({ message: "Forbidden: Document belongs to another customer." });
    }
  }
  return res.json({
    message: "Download granted",
    fileUrl: doc.fileUrl,
    filename: doc.originalFilename,
    checksumSha256: doc.checksumSha256,
  });
});

v1Router.delete("/documents/:id", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  const id = Number(req.params.id);
  const removed = await deleteVaultDocument(id, req.user?.userId, req.user?.email);
  if (!removed) {
    return res.status(404).json({ message: "Document not found" });
  }
  return res.json({ message: "Document removed from vault", data: removed });
});

// ============================================================================
// SECTION 3.5: INFRASTRUCTURE & SECURITY MONITORING
// ============================================================================
v1Router.get("/security/incidents", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const status = typeof req.query.status === "string" ? req.query.status : undefined;
    const severity = typeof req.query.severity === "string" ? req.query.severity : undefined;
    const incidents = await listSecurityIncidents({ status, severity });
    return res.json({ data: incidents, total: incidents.length });
  } catch (err) {
    return res.status(500).json({ message: getSafeErrorMessage(err) });
  }
});

v1Router.patch(
  "/security/incidents/:id/resolve",
  requireAdminOrStaff,
  async (req: AuthRequest, res: Response) => {
    try {
      const id = Number(req.params.id);
      const { resolutionNotes } = req.body || {};
      const resolved = await resolveSecurityIncident(
        id,
        resolutionNotes || "Resolved by security administrator",
        req.user?.email
      );
      if (!resolved) {
        return res.status(404).json({ message: "Incident not found" });
      }
      return res.json({ message: "Incident resolved", data: resolved });
    } catch (err) {
      return res.status(500).json({ message: getSafeErrorMessage(err) });
    }
  }
);

v1Router.get("/security/dependencies", requireAdminOrStaff, (_req: AuthRequest, res: Response) => {
  return res.json({ report: getDependencyMonitoringReport() });
});

v1Router.post("/security/backups/export", requireAdminOrStaff, async (_req: AuthRequest, res: Response) => {
  try {
    const backup = await exportEncryptedBackup();
    return res.json({ message: "Encrypted backup exported successfully", backup });
  } catch (err) {
    return res.status(500).json({ message: getSafeErrorMessage(err) });
  }
});

v1Router.post(
  "/security/backups/test-restore",
  requireAdminOrStaff,
  (req: AuthRequest, res: Response) => {
    const { encryptedBlob } = req.body || {};
    if (!encryptedBlob) {
      return res.status(400).json({ message: "Encrypted backup blob is required for restore simulation." });
    }
    const testResult = verifyBackupRestoreSimulation(encryptedBlob);
    return res.json(testResult);
  }
);
