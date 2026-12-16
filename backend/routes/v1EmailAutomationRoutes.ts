import express, { type NextFunction, type Request, type Response } from "express";
import { emailAutomationStore } from "../db/emailAutomationStore.ts";
import { renderMasterHtmlEmail, EMAIL_CATEGORIES, MASTER_EMAIL_TEMPLATES } from "../../shared/ecommerceEmailMasterRegister.ts";
import { requireAdminOrStaff, requireAuth, type AuthRequest } from "../middleware/auth.ts";
import { isOperatorRole } from "../../shared/roleHelpers.ts";
import { getSafeErrorMessage, sanitizeEmailAddress } from "../utils/errorResponse.ts";

export const v1EmailAutomationRouter = express.Router();

function safeErr(err: unknown, allowDomain = false): string {
  return getSafeErrorMessage(err, undefined, allowDomain);
}

function getOperator(req: AuthRequest): string {
  return req.user?.email || req.user?.name || "Admin";
}

v1EmailAutomationRouter.use(async (_req: Request, _res: Response, next: NextFunction) => {
  try {
    await emailAutomationStore.ensureHydrated();
  } catch (err) {
    console.error("[EmailAutomation] Hydration skipped:", err instanceof Error ? err.message : err);
  }
  return next();
});

// 1. List email templates with rich filters
v1EmailAutomationRouter.get("/templates", requireAdminOrStaff, (req: AuthRequest, res: Response) => {
  try {
    const category = req.query.category ? String(req.query.category) : undefined;
    const query = req.query.q ? String(req.query.q) : undefined;
    const type = req.query.type ? String(req.query.type) : undefined;
    const trigger = req.query.trigger ? String(req.query.trigger) : undefined;

    const templates = emailAutomationStore.listTemplates({ category, query, type, trigger });
    return res.json({
      success: true,
      data: templates,
      total: templates.length,
      categories: EMAIL_CATEGORIES,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: safeErr(err) });
  }
});

// 2. Categories listing
v1EmailAutomationRouter.get("/categories", requireAdminOrStaff, (_req: AuthRequest, res: Response) => {
  try {
    const analytics = emailAutomationStore.getAnalytics();
    const result = EMAIL_CATEGORIES.map((c) => ({
      ...c,
      count: analytics.templatesByCategory[c.code] || 0,
    }));
    return res.json({ success: true, data: result });
  } catch (err) {
    return res.status(500).json({ success: false, message: safeErr(err) });
  }
});

// 3. Get single template by ID / Code
v1EmailAutomationRouter.get("/templates/:id", requireAdminOrStaff, (req: AuthRequest, res: Response) => {
  try {
    const tpl = emailAutomationStore.getTemplate(String(req.params.id || ""));
    if (!tpl) {
      return res.status(404).json({ success: false, message: `Template ${req.params.id} not found.` });
    }
    const versions = emailAutomationStore.getTemplateVersions(tpl.id);
    return res.json({
      success: true,
      data: tpl,
      versions,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: safeErr(err) });
  }
});

// 4. Create template
v1EmailAutomationRouter.post("/templates", requireAdminOrStaff, (req: AuthRequest, res: Response) => {
  try {
    const operator = getOperator(req);
    const created = emailAutomationStore.createTemplate(req.body || {}, operator);
    return res.status(201).json({
      success: true,
      data: created,
      message: `Template ${created.id} created successfully.`,
    });
  } catch (err) {
    return res.status(400).json({ success: false, message: safeErr(err, true) });
  }
});

// 4b. Update template
v1EmailAutomationRouter.put("/templates/:id", requireAdminOrStaff, (req: AuthRequest, res: Response) => {
  try {
    const operator = getOperator(req);
    const updated = emailAutomationStore.updateTemplate(String(req.params.id || ""), req.body, operator);
    return res.json({
      success: true,
      data: updated,
      message: `Template ${updated.id} successfully updated to v${updated.version}.`,
    });
  } catch (err) {
    return res.status(400).json({ success: false, message: safeErr(err, true) });
  }
});

// 4c. Delete template
v1EmailAutomationRouter.delete("/templates/:id", requireAdminOrStaff, (req: AuthRequest, res: Response) => {
  try {
    const operator = getOperator(req);
    const ok = emailAutomationStore.deleteTemplate(String(req.params.id || ""), operator);
    if (!ok) {
      return res.status(404).json({ success: false, message: `Template ${req.params.id} not found.` });
    }
    return res.json({
      success: true,
      message: `Template ${req.params.id} deleted.`,
    });
  } catch (err) {
    return res.status(400).json({ success: false, message: safeErr(err, true) });
  }
});

// 5. Rollback template
v1EmailAutomationRouter.post("/templates/:id/rollback", requireAdminOrStaff, (req: AuthRequest, res: Response) => {
  try {
    const targetVersion = Number(req.body.version);
    if (!targetVersion) {
      return res.status(400).json({ success: false, message: "Target version number is required." });
    }
    const operator = getOperator(req);
    const rolledBack = emailAutomationStore.rollbackTemplate(String(req.params.id || ""), targetVersion, operator);
    return res.json({
      success: true,
      data: rolledBack,
      message: `Template ${rolledBack.id} successfully rolled back to content from v${targetVersion}.`,
    });
  } catch (err) {
    return res.status(400).json({ success: false, message: safeErr(err, true) });
  }
});

// 6. Preview rendered HTML
v1EmailAutomationRouter.post("/preview", requireAdminOrStaff, (req: AuthRequest, res: Response) => {
  try {
    const { templateId, template, variables, brand } = req.body;
    let tpl = template;
    if (!tpl && templateId) {
      tpl = emailAutomationStore.getTemplate(templateId);
    }
    if (!tpl) {
      tpl = MASTER_EMAIL_TEMPLATES[0];
    }
    const rendered = renderMasterHtmlEmail(tpl, variables || {}, brand || emailAutomationStore.getBrandConfig());
    return res.json({
      success: true,
      data: rendered,
    });
  } catch (err) {
    return res.status(400).json({ success: false, message: safeErr(err) });
  }
});

// 7. Send test email
v1EmailAutomationRouter.post("/send-test", requireAdminOrStaff, (req: Request, res: Response) => {
  try {
    const { templateId, recipientEmail, recipientName, customVariables } = req.body;
    if (!recipientEmail) {
      return res.status(400).json({ success: false, message: "Recipient email is required for test dispatch." });
    }
    const tpl = emailAutomationStore.getTemplate(templateId || "EM-001");
    if (!tpl) {
      return res.status(404).json({ success: false, message: "Selected template not found." });
    }

    const item = emailAutomationStore.enqueueEmail({
      templateId: tpl.id,
      recipientEmail,
      recipientName: recipientName || "Test Recipient",
      variables: customVariables || {
        customer_first_name: "Valued Client",
        order_number: "INV-92810",
        order_date: new Date().toLocaleDateString(),
        currency: "LKR",
        order_total: "145,000.00",
        payment_amount: "145,000.00",
        transaction_id: "TXN-839104",
        delivery_address: "No. 42, Ward Place, Colombo 07, Sri Lanka",
        estimated_delivery: "Within 3-5 business days",
      },
      triggerEvent: "ADMIN_TEST_DISPATCH",
    });

    return res.json({
      success: true,
      data: item,
      message: `Test email (${tpl.id} - ${tpl.name}) dispatched to ${recipientEmail}.`,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: safeErr(err) });
  }
});

// 8. Trigger automated email from authenticated client / admin workflow
v1EmailAutomationRouter.post("/trigger", requireAuth, (req: AuthRequest, res: Response) => {
  try {
    const { event, context, recipientEmail } = req.body || {};
    if (!event) {
      return res.status(400).json({ success: false, message: "Trigger event name is required." });
    }
    const safeContext: Record<string, string | number> = {};
    if (context && typeof context === "object" && !Array.isArray(context)) {
      for (const [k, v] of Object.entries(context as Record<string, unknown>)) {
        if (typeof v === "string" || typeof v === "number") {
          safeContext[k] = v;
        }
      }
    }
    let targetRecipient = recipientEmail ? sanitizeEmailAddress(recipientEmail) : undefined;
    if (!isOperatorRole(req.user?.role)) {
      const ownEmail = sanitizeEmailAddress(req.user?.email);
      if (!ownEmail) {
        return res.status(403).json({ success: false, message: "Verified account email is required." });
      }
      if (targetRecipient && targetRecipient !== ownEmail) {
        return res.status(403).json({ success: false, message: "You can only trigger notifications for your own email address." });
      }
      targetRecipient = ownEmail;
      safeContext.customer_email = ownEmail;
      safeContext.email = ownEmail;
    }
    const result = emailAutomationStore.triggerAutomatedEvent(event, safeContext, targetRecipient);
    return res.json({
      success: true,
      data: result,
      message: `Event '${event}' processed. Queued ${result.queuedCount} email(s) across templates [${result.matchedTemplates.join(", ")}].`,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: safeErr(err) });
  }
});

// 9. Department Signatures
v1EmailAutomationRouter.get("/signatures", requireAdminOrStaff, (_req: AuthRequest, res: Response) => {
  try {
    return res.json({ success: true, data: emailAutomationStore.listSignatures() });
  } catch (err) {
    return res.status(500).json({ success: false, message: safeErr(err) });
  }
});

v1EmailAutomationRouter.put("/signatures/:key", requireAdminOrStaff, (req: AuthRequest, res: Response) => {
  try {
    const operator = getOperator(req);
    const updated = emailAutomationStore.updateSignature(req.params.key as never, req.body, operator);
    return res.json({ success: true, data: updated, message: `Signature for ${updated.departmentName} updated.` });
  } catch (err) {
    return res.status(400).json({ success: false, message: safeErr(err, true) });
  }
});

// 10. Automation Rules & Thresholds
v1EmailAutomationRouter.get("/rules", requireAdminOrStaff, (_req: AuthRequest, res: Response) => {
  try {
    return res.json({ success: true, data: emailAutomationStore.listAutomationRules() });
  } catch (err) {
    return res.status(500).json({ success: false, message: safeErr(err) });
  }
});

v1EmailAutomationRouter.put("/rules/:id", requireAdminOrStaff, (req: AuthRequest, res: Response) => {
  try {
    const operator = getOperator(req);
    const updated = emailAutomationStore.updateAutomationRule(String(req.params.id || ""), req.body, operator);
    return res.json({ success: true, data: updated, message: `Rule ${updated.id} updated.` });
  } catch (err) {
    return res.status(400).json({ success: false, message: safeErr(err, true) });
  }
});

// 11. Queue & Retry
v1EmailAutomationRouter.get("/queue", requireAdminOrStaff, (_req: Request, res: Response) => {
  try {
    return res.json({ success: true, data: emailAutomationStore.getQueue() });
  } catch (err) {
    return res.status(500).json({ success: false, message: safeErr(err) });
  }
});

v1EmailAutomationRouter.post("/queue/:id/retry", requireAdminOrStaff, (req: Request, res: Response) => {
  try {
    const ok = emailAutomationStore.retryQueueItem(String(req.params.id || ""));
    return res.json({ success: ok, message: ok ? "Queue item retried successfully." : "Retry attempted." });
  } catch (err) {
    return res.status(400).json({ success: false, message: safeErr(err) });
  }
});

// 12. Delivery Logs
v1EmailAutomationRouter.get("/logs", requireAdminOrStaff, (_req: Request, res: Response) => {
  try {
    return res.json({ success: true, data: emailAutomationStore.getDeliveryLogs(100) });
  } catch (err) {
    return res.status(500).json({ success: false, message: safeErr(err) });
  }
});

// 13. Suppression List
v1EmailAutomationRouter.get("/suppression", requireAdminOrStaff, (_req: Request, res: Response) => {
  try {
    return res.json({ success: true, data: emailAutomationStore.getSuppressionList() });
  } catch (err) {
    return res.status(500).json({ success: false, message: safeErr(err) });
  }
});

v1EmailAutomationRouter.post("/suppression", requireAdminOrStaff, (req: AuthRequest, res: Response) => {
  try {
    const { email, reason } = req.body || {};
    if (!email) return res.status(400).json({ success: false, message: "Email is required." });
    const entry = emailAutomationStore.addSuppression(email, reason || "ADMIN_SUPPRESSED", getOperator(req));
    return res.json({ success: true, data: entry, message: `${email} added to suppression list.` });
  } catch (err) {
    return res.status(400).json({ success: false, message: safeErr(err, true) });
  }
});

v1EmailAutomationRouter.delete("/suppression/:email", requireAdminOrStaff, (req: AuthRequest, res: Response) => {
  try {
    const ok = emailAutomationStore.removeSuppression(String(req.params.email || ""), getOperator(req));
    return res.json({ success: ok, message: ok ? "Removed from suppression." : "Entry not found." });
  } catch (err) {
    return res.status(400).json({ success: false, message: safeErr(err, true) });
  }
});

// 14. Delivery Analytics
v1EmailAutomationRouter.get("/analytics", requireAdminOrStaff, (_req: AuthRequest, res: Response) => {
  try {
    return res.json({ success: true, data: emailAutomationStore.getAnalytics() });
  } catch (err) {
    return res.status(500).json({ success: false, message: safeErr(err) });
  }
});

// 15. Brand & Provider Settings (Admin/Staff protected so SMTP host/user stay private)
v1EmailAutomationRouter.get("/settings", requireAdminOrStaff, (_req: AuthRequest, res: Response) => {
  try {
    return res.json({
      success: true,
      data: {
        brand: emailAutomationStore.getBrandConfig(),
        provider: emailAutomationStore.getProviderSettings(),
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: safeErr(err) });
  }
});

v1EmailAutomationRouter.put("/settings", requireAdminOrStaff, (req: AuthRequest, res: Response) => {
  try {
    const { brand, provider } = req.body || {};
    const operator = getOperator(req);
    if (brand) emailAutomationStore.updateBrandConfig(brand, operator);
    if (provider) emailAutomationStore.updateProviderSettings(provider, operator);
    return res.json({
      success: true,
      message: "Email platform settings updated.",
      data: {
        brand: emailAutomationStore.getBrandConfig(),
        provider: emailAutomationStore.getProviderSettings(),
      },
    });
  } catch (err) {
    return res.status(400).json({ success: false, message: safeErr(err, true) });
  }
});

// 16. Audit Logs
v1EmailAutomationRouter.get("/audit", requireAdminOrStaff, (_req: Request, res: Response) => {
  try {
    return res.json({ success: true, data: emailAutomationStore.getAuditLogs(50) });
  } catch (err) {
    return res.status(500).json({ success: false, message: safeErr(err) });
  }
});
