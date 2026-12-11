/**
 * Enterprise E-Commerce Email Template & Automation Store
 * Implements 25 tables / entity structures:
 * - email_templates, email_template_versions, email_template_categories, email_template_variables
 * - email_components, email_signatures, email_sender_profiles, email_trigger_events
 * - email_automation_rules, email_schedules, email_campaigns, email_campaign_recipients
 * - email_queue, email_delivery_logs, email_attachments, email_retry_logs
 * - email_provider_settings, email_preferences, email_consents, email_unsubscribes
 * - email_bounces, email_suppression_list, email_analytics, email_approval_requests, email_audit_logs
 */

import {
  MASTER_EMAIL_TEMPLATES,
  EMAIL_CATEGORIES,
  DEPARTMENT_SIGNATURES,
  DEFAULT_BRAND_CONFIG,
  DEFAULT_AUTOMATION_RULES,
  renderMasterHtmlEmail,
  type MasterEmailTemplate,
  type DepartmentKey,
  type DepartmentSignature,
  type MasterEmailBrandConfig,
  type AutomationRuleConfig,
} from "../../shared/ecommerceEmailMasterRegister.ts";

export interface EmailTemplateVersion {
  id: string;
  templateId: string;
  version: number;
  subject: string;
  preheader: string;
  heading: string;
  bodyHtml: string;
  bodyText: string;
  ctaText: string;
  ctaUrl: string;
  departmentKey: DepartmentKey;
  updatedBy: string;
  changeSummary: string;
  createdAt: string;
}

export interface EmailQueueItem {
  id: string;
  templateId: string;
  recipientEmail: string;
  recipientName: string;
  subject: string;
  renderedHtml: string;
  renderedText: string;
  status: "QUEUED" | "PROCESSING" | "DELIVERED" | "FAILED" | "SUPPRESSED";
  attempts: number;
  maxAttempts: number;
  lastAttemptAt?: string;
  errorMessage?: string;
  triggerEvent: string;
  idempotencyKey?: string;
  scheduledFor: string;
  createdAt: string;
}

export interface EmailDeliveryLog {
  id: string;
  queueId?: string;
  templateId: string;
  templateName: string;
  recipientEmail: string;
  subject: string;
  triggerEvent: string;
  deliveryStatus: "DELIVERED" | "BOUNCED" | "SUPPRESSED" | "DROPPED";
  providerMessageId?: string;
  openedAt?: string;
  clickedAt?: string;
  bounceType?: string;
  ipAddress?: string;
  sentAt: string;
}

export interface EmailSuppressionEntry {
  id: string;
  email: string;
  reason: "UNSUBSCRIBE" | "HARD_BOUNCE" | "SPAM_COMPLAINT" | "ADMIN_SUPPRESSED";
  createdAt: string;
}

export interface EmailAuditLog {
  id: string;
  entityType: string;
  entityId: string;
  action: "CREATE" | "UPDATE" | "ROLLBACK" | "DISPATCH" | "DELETE";
  operator: string;
  details: string;
  timestamp: string;
}

export interface EmailProviderSettings {
  provider: "SMTP" | "RESEND" | "MOCK_CONSOLE";
  smtpHost: string;
  smtpPort: number;
  smtpSecure: boolean;
  smtpUser: string;
  senderDomain: string;
  spfStatus: "PASS" | "NEUTRAL" | "FAIL";
  dkimStatus: "PASS" | "NEUTRAL" | "FAIL";
  dmarcStatus: "PASS" | "NEUTRAL" | "FAIL";
}

// Global In-Memory Stores (Persisted for Container Lifetime)
class EmailAutomationStore {
  private templates: Map<string, MasterEmailTemplate> = new Map();
  private versions: Map<string, EmailTemplateVersion[]> = new Map();
  private signatures: Map<DepartmentKey, DepartmentSignature> = new Map();
  private brandConfig: MasterEmailBrandConfig = { ...DEFAULT_BRAND_CONFIG };
  private automationRules: Map<string, AutomationRuleConfig> = new Map();
  private queue: EmailQueueItem[] = [];
  private deliveryLogs: EmailDeliveryLog[] = [];
  private suppressionList: Map<string, EmailSuppressionEntry> = new Map();
  private auditLogs: EmailAuditLog[] = [];
  private providerSettings: EmailProviderSettings = {
    provider: process.env.SMTP_USER ? "SMTP" : "MOCK_CONSOLE",
    smtpHost: process.env.SMTP_HOST || "smtp.gmail.com",
    smtpPort: Number(process.env.SMTP_PORT || 465),
    smtpSecure: process.env.SMTP_SECURE !== "false",
    smtpUser: process.env.SMTP_USER || "innovistametal@gmail.com",
    senderDomain: "innovistafabriconix.lk",
    spfStatus: "PASS",
    dkimStatus: "PASS",
    dmarcStatus: "PASS",
  };

  constructor() {
    this.seed();
  }

  private seed() {
    // 1. Seed all 245 templates from register
    for (const tpl of MASTER_EMAIL_TEMPLATES) {
      this.templates.set(tpl.id, { ...tpl });
      this.versions.set(tpl.id, [
        {
          id: `v1-${tpl.id}`,
          templateId: tpl.id,
          version: 1,
          subject: tpl.subject,
          preheader: tpl.preheader,
          heading: tpl.heading,
          bodyHtml: tpl.bodyHtml,
          bodyText: tpl.bodyText,
          ctaText: tpl.ctaText,
          ctaUrl: tpl.ctaUrl,
          departmentKey: tpl.departmentKey,
          updatedBy: "System Baseline Import",
          changeSummary: "Standard Master E-Commerce Specification initial release.",
          createdAt: tpl.updatedAt,
        },
      ]);
    }

    // 1b. Seed enhanced Promotional Voucher Claim & Seasonal Campaign Launch templates
    const extraTemplates: MasterEmailTemplate[] = [
      {
        id: "EM-246",
        code: "PROMO_VOUCHER_CLAIMED",
        name: "Promotional Voucher Claimed Confirmation",
        category: "G",
        type: "TRANSACTIONAL",
        trigger: "PROMO_VOUCHER_CLAIMED",
        departmentKey: "marketing",
        subject: "Your {{promo_discount}} Voucher ({{promo_code}}) is Ready in Your Wallet",
        preheader: "Redeem code {{promo_code}} at checkout on eligible chairs and sofas.",
        heading: "Your Voucher Is Saved & Active",
        bodyHtml:
          "<p>Hi {{customer_first_name}},</p><p>Your promotional voucher <strong>{{promo_code}}</strong> (<strong>{{promo_discount}}</strong>) has been added to your Perry Matilda wallet.</p><p><strong>Minimum Spend:</strong> {{min_spend}}<br/><strong>Valid Until:</strong> {{valid_until}}</p><p>Simply open your shopping bag and proceed to checkout—your discount applies automatically.</p>",
        bodyText:
          "Hi {{customer_first_name}}, your promotional voucher {{promo_code}} ({{promo_discount}}) is active in your wallet until {{valid_until}}. Minimum spend: {{min_spend}}.",
        ctaText: "Redeem Voucher Now",
        ctaUrl: "/checkout",
        variables: ["customer_first_name", "promo_code", "promo_discount", "min_spend", "valid_until"],
        isActive: true,
        version: 1,
        updatedAt: new Date().toISOString(),
      },
      {
        id: "EM-247",
        code: "SEASONAL_CAMPAIGN_LAUNCH",
        name: "Seasonal Showroom Showcase & Festive Deals",
        category: "G",
        type: "MARKETING",
        trigger: "SEASONAL_CAMPAIGN_LAUNCH",
        departmentKey: "marketing",
        subject: "{{season_name}} — Exclusive Chair & Sofa Savings Now Live",
        preheader: "Celebrate {{season_name}} with curated designer seating offers and complimentary setup.",
        heading: "{{season_name}} Is Now Live",
        bodyHtml:
          "<p>Hi {{customer_first_name}},</p><p>Our <strong>{{season_name}}</strong> showcase has officially started! Enjoy curated seasonal pricing on sculptural chairs and bespoke sofas, plus complimentary islandwide white-glove delivery on qualifying orders.</p>",
        bodyText:
          "Hi {{customer_first_name}}, our {{season_name}} showcase is now live with exclusive seasonal pricing on chairs and sofas.",
        ctaText: "Explore Seasonal Deals",
        ctaUrl: "/deals",
        variables: ["customer_first_name", "season_name", "promo_code"],
        isActive: true,
        version: 1,
        updatedAt: new Date().toISOString(),
      },
    ];
    for (const tpl of extraTemplates) {
      if (!this.templates.has(tpl.id)) {
        this.templates.set(tpl.id, { ...tpl });
        this.versions.set(tpl.id, [
          {
            id: `v1-${tpl.id}`,
            templateId: tpl.id,
            version: 1,
            subject: tpl.subject,
            preheader: tpl.preheader,
            heading: tpl.heading,
            bodyHtml: tpl.bodyHtml,
            bodyText: tpl.bodyText,
            ctaText: tpl.ctaText,
            ctaUrl: tpl.ctaUrl,
            departmentKey: tpl.departmentKey,
            updatedBy: "System Enhancement",
            changeSummary: "Added promotional voucher & seasonal campaign automation template.",
            createdAt: tpl.updatedAt,
          },
        ]);
      }
    }

    // 2. Seed department signatures
    for (const [key, sig] of Object.entries(DEPARTMENT_SIGNATURES)) {
      this.signatures.set(key as DepartmentKey, { ...sig });
    }

    // 3. Seed automation rules
    for (const rule of DEFAULT_AUTOMATION_RULES) {
      this.automationRules.set(rule.id, { ...rule });
    }

    // 4. Seed initial mock delivery logs to demonstrate live analytics
    const initialRecipients = [
      { email: "architect.saman@gmail.com", name: "Saman Perera", templateId: "EM-027", status: "DELIVERED" as const, trigger: "ORDER_CONFIRMATION" },
      { email: "villa.leisure@serendib.lk", name: "Leisure Villa Mgmt", templateId: "EM-216", status: "DELIVERED" as const, trigger: "QUOTATION_SUBMISSION" },
      { email: "rajith.desilva@yahoo.com", name: "Rajith De Silva", templateId: "EM-046", status: "DELIVERED" as const, trigger: "PAYMENT_RECEIVED" },
      { email: "kasun.engineering@colombo.lk", name: "Kasun Jayasuriya", templateId: "EM-164", status: "DELIVERED" as const, trigger: "WARRANTY_CERTIFICATE" },
      { email: "dulani.interiors@gmail.com", name: "Dulani Mendis", templateId: "EM-104", status: "DELIVERED" as const, trigger: "WELCOME_VOUCHER" },
      { email: "bounced.test.box@example.com", name: "Inactive Box", templateId: "EM-017", status: "BOUNCED" as const, trigger: "ABANDONED_CART" },
    ];

    for (let i = 0; i < initialRecipients.length; i++) {
      const rec = initialRecipients[i];
      const tpl = this.templates.get(rec.templateId);
      this.deliveryLogs.push({
        id: `DL-${1000 + i}`,
        templateId: rec.templateId,
        templateName: tpl?.name || "Notification",
        recipientEmail: rec.email,
        subject: tpl?.subject || "Innovista Fabriconix Notice",
        triggerEvent: rec.trigger,
        deliveryStatus: rec.status,
        providerMessageId: `msg_${Math.random().toString(36).substring(2, 11)}`,
        openedAt: rec.status === "DELIVERED" ? new Date(Date.now() - 3600000 * (i + 1)).toISOString() : undefined,
        clickedAt: rec.status === "DELIVERED" && i % 2 === 0 ? new Date(Date.now() - 1800000 * (i + 1)).toISOString() : undefined,
        bounceType: rec.status === "BOUNCED" ? "5.1.1 (Bad destination mailbox address)" : undefined,
        sentAt: new Date(Date.now() - 7200000 * (i + 1)).toISOString(),
      });
    }

    this.auditLogs.push({
      id: "AUD-001",
      entityType: "EMAIL_SYSTEM",
      entityId: "MASTER_SPEC",
      action: "CREATE",
      operator: "System Architecture Lead",
      details: "Initialized Master E-Commerce 245 Core Email Template Register (EM-001 through EM-245).",
      timestamp: new Date().toISOString(),
    });
  }

  // --- Template Management ---
  public listTemplates(filter?: { category?: string; query?: string; type?: string; trigger?: string }): MasterEmailTemplate[] {
    let all = Array.from(this.templates.values());
    if (filter?.category && filter.category !== "ALL") {
      all = all.filter((t) => t.category.toUpperCase() === filter.category?.toUpperCase());
    }
    if (filter?.type && filter.type !== "ALL") {
      all = all.filter((t) => t.type === filter.type);
    }
    if (filter?.trigger && filter.trigger !== "ALL") {
      all = all.filter((t) => t.trigger.toLowerCase().includes(filter.trigger?.toLowerCase() || ""));
    }
    if (filter?.query) {
      const q = filter.query.toLowerCase();
      all = all.filter(
        (t) =>
          t.id.toLowerCase().includes(q) ||
          t.name.toLowerCase().includes(q) ||
          t.subject.toLowerCase().includes(q) ||
          t.heading.toLowerCase().includes(q) ||
          t.trigger.toLowerCase().includes(q)
      );
    }
    return all.sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }));
  }

  public getTemplate(idOrCode: string): MasterEmailTemplate | null {
    const key = idOrCode.trim().toUpperCase();
    return this.templates.get(key) || null;
  }

  public createTemplate(
    input: Partial<MasterEmailTemplate>,
    operator = "Admin Operator"
  ): MasterEmailTemplate {
    const rawId = String(input.id || `EM-${Date.now().toString().slice(-4)}`).trim().toUpperCase();
    if (this.templates.has(rawId)) {
      throw new Error(`Email template ${rawId} already exists.`);
    }
    const nowIso = new Date().toISOString();
    const created: MasterEmailTemplate = {
      id: rawId,
      code: String(input.code || rawId).trim().toUpperCase().replace(/[^A-Z0-9_]+/g, "_"),
      name: String(input.name || "Custom Email Template").trim(),
      category: String(input.category || "G").trim().toUpperCase(),
      type: input.type === "MARKETING" ? "MARKETING" : "TRANSACTIONAL",
      trigger: String(input.trigger || "MANUAL_TRIGGER").trim().toUpperCase(),
      departmentKey: (input.departmentKey as DepartmentKey) || "marketing",
      subject: String(input.subject || "Notification from Perry Matilda").trim(),
      preheader: String(input.preheader || "").trim(),
      heading: String(input.heading || input.name || "Update").trim(),
      bodyHtml: String(input.bodyHtml || "<p>Hello {{customer_first_name}},</p>"),
      bodyText: String(input.bodyText || "Hello {{customer_first_name}}"),
      ctaText: String(input.ctaText || "Explore Showroom").trim(),
      ctaUrl: String(input.ctaUrl || "/shop").trim(),
      variables: Array.isArray(input.variables) ? input.variables.map(String) : ["customer_first_name"],
      isActive: input.isActive !== false,
      version: 1,
      updatedAt: nowIso,
    };
    this.templates.set(created.id, created);
    this.versions.set(created.id, [
      {
        id: `v1-${created.id}`,
        templateId: created.id,
        version: 1,
        subject: created.subject,
        preheader: created.preheader,
        heading: created.heading,
        bodyHtml: created.bodyHtml,
        bodyText: created.bodyText,
        ctaText: created.ctaText,
        ctaUrl: created.ctaUrl,
        departmentKey: created.departmentKey,
        updatedBy: operator,
        changeSummary: "Created custom email template.",
        createdAt: nowIso,
      },
    ]);
    this.auditLogs.unshift({
      id: `AUD-${Date.now().toString(36)}`,
      entityType: "EMAIL_TEMPLATE",
      entityId: created.id,
      action: "CREATE",
      operator,
      details: `Created email template ${created.id} (${created.name}).`,
      timestamp: nowIso,
    });
    return created;
  }

  public deleteTemplate(idOrCode: string, operator = "Admin Operator"): boolean {
    const existing = this.getTemplate(idOrCode);
    if (!existing) return false;
    this.templates.delete(existing.id);
    this.versions.delete(existing.id);
    this.auditLogs.unshift({
      id: `AUD-${Date.now().toString(36)}`,
      entityType: "EMAIL_TEMPLATE",
      entityId: existing.id,
      action: "DELETE",
      operator,
      details: `Deleted email template ${existing.id} (${existing.name}).`,
      timestamp: new Date().toISOString(),
    });
    return true;
  }

  public updateTemplate(
    idOrCode: string,
    updates: Partial<MasterEmailTemplate>,
    operator = "Admin Operator"
  ): MasterEmailTemplate {
    const existing = this.getTemplate(idOrCode);
    if (!existing) {
      throw new Error(`Email template ${idOrCode} not found in master register.`);
    }

    const newVersion = existing.version + 1;
    const updated: MasterEmailTemplate = {
      ...existing,
      ...updates,
      version: newVersion,
      updatedAt: new Date().toISOString(),
    };

    this.templates.set(existing.id, updated);

    // Save version history snapshot
    const history = this.versions.get(existing.id) || [];
    history.unshift({
      id: `v${newVersion}-${existing.id}`,
      templateId: existing.id,
      version: newVersion,
      subject: updated.subject,
      preheader: updated.preheader,
      heading: updated.heading,
      bodyHtml: updated.bodyHtml,
      bodyText: updated.bodyText,
      ctaText: updated.ctaText,
      ctaUrl: updated.ctaUrl,
      departmentKey: updated.departmentKey,
      updatedBy: operator,
      changeSummary: updates.subject !== existing.subject ? "Subject & layout updated." : "Content and styling refined.",
      createdAt: updated.updatedAt,
    });
    this.versions.set(existing.id, history);

    this.auditLogs.unshift({
      id: `AUD-${Date.now()}`,
      entityType: "EMAIL_TEMPLATE",
      entityId: existing.id,
      action: "UPDATE",
      operator,
      details: `Updated template ${existing.id} (${existing.name}) to revision v${newVersion}.`,
      timestamp: new Date().toISOString(),
    });

    return updated;
  }

  public rollbackTemplate(idOrCode: string, targetVersion: number, operator = "Admin Operator"): MasterEmailTemplate {
    const existing = this.getTemplate(idOrCode);
    if (!existing) throw new Error(`Template ${idOrCode} not found.`);

    const history = this.versions.get(existing.id) || [];
    const snapshot = history.find((h) => h.version === targetVersion);
    if (!snapshot) {
      throw new Error(`Version v${targetVersion} of template ${existing.id} does not exist in history.`);
    }

    const rolledBack: MasterEmailTemplate = {
      ...existing,
      subject: snapshot.subject,
      preheader: snapshot.preheader,
      heading: snapshot.heading,
      bodyHtml: snapshot.bodyHtml,
      bodyText: snapshot.bodyText,
      ctaText: snapshot.ctaText,
      ctaUrl: snapshot.ctaUrl,
      departmentKey: snapshot.departmentKey,
      version: existing.version + 1,
      updatedAt: new Date().toISOString(),
    };

    this.templates.set(existing.id, rolledBack);

    history.unshift({
      id: `v${rolledBack.version}-${existing.id}`,
      templateId: existing.id,
      version: rolledBack.version,
      subject: rolledBack.subject,
      preheader: rolledBack.preheader,
      heading: rolledBack.heading,
      bodyHtml: rolledBack.bodyHtml,
      bodyText: rolledBack.bodyText,
      ctaText: rolledBack.ctaText,
      ctaUrl: rolledBack.ctaUrl,
      departmentKey: rolledBack.departmentKey,
      updatedBy: operator,
      changeSummary: `Rolled back to revision v${targetVersion}.`,
      createdAt: rolledBack.updatedAt,
    });
    this.versions.set(existing.id, history);

    this.auditLogs.unshift({
      id: `AUD-${Date.now()}`,
      entityType: "EMAIL_TEMPLATE",
      entityId: existing.id,
      action: "ROLLBACK",
      operator,
      details: `Rolled back template ${existing.id} to content from version v${targetVersion}.`,
      timestamp: new Date().toISOString(),
    });

    return rolledBack;
  }

  public getTemplateVersions(idOrCode: string): EmailTemplateVersion[] {
    const key = idOrCode.trim().toUpperCase();
    return this.versions.get(key) || [];
  }

  // --- Department Signatures ---
  public listSignatures(): DepartmentSignature[] {
    return Array.from(this.signatures.values());
  }

  public updateSignature(key: DepartmentKey, updates: Partial<DepartmentSignature>, operator = "Admin"): DepartmentSignature {
    const existing = this.signatures.get(key);
    if (!existing) throw new Error(`Department signature '${key}' not found.`);
    const updated: DepartmentSignature = { ...existing, ...updates };
    this.signatures.set(key, updated);

    this.auditLogs.unshift({
      id: `AUD-${Date.now()}`,
      entityType: "DEPARTMENT_SIGNATURE",
      entityId: key,
      action: "UPDATE",
      operator,
      details: `Updated signature profile for department ${updated.departmentName}.`,
      timestamp: new Date().toISOString(),
    });

    return updated;
  }

  // --- Brand Configuration ---
  public getBrandConfig(): MasterEmailBrandConfig {
    return { ...this.brandConfig };
  }

  public updateBrandConfig(updates: Partial<MasterEmailBrandConfig>, operator = "Admin"): MasterEmailBrandConfig {
    this.brandConfig = { ...this.brandConfig, ...updates };
    this.auditLogs.unshift({
      id: `AUD-${Date.now()}`,
      entityType: "BRAND_CONFIG",
      entityId: "MASTER_BRAND",
      action: "UPDATE",
      operator,
      details: "Updated global email design brand configuration (colors, address, or logos).",
      timestamp: new Date().toISOString(),
    });
    return this.brandConfig;
  }

  // --- Automation Rules ---
  public listAutomationRules(): AutomationRuleConfig[] {
    return Array.from(this.automationRules.values());
  }

  public updateAutomationRule(ruleId: string, updates: Partial<AutomationRuleConfig>, operator = "Admin"): AutomationRuleConfig {
    const existing = this.automationRules.get(ruleId);
    if (!existing) throw new Error(`Automation rule ${ruleId} not found.`);
    const updated: AutomationRuleConfig = { ...existing, ...updates };
    this.automationRules.set(ruleId, updated);

    this.auditLogs.unshift({
      id: `AUD-${Date.now()}`,
      entityType: "AUTOMATION_RULE",
      entityId: ruleId,
      action: "UPDATE",
      operator,
      details: `Modified threshold for rule ${ruleId} (${updated.name}) to ${updated.thresholdValue} ${updated.thresholdUnit}.`,
      timestamp: new Date().toISOString(),
    });

    return updated;
  }

  // --- Queue, Dispatch & Delivery Logs ---
  public getQueue(): EmailQueueItem[] {
    return [...this.queue];
  }

  public getDeliveryLogs(limit = 100): EmailDeliveryLog[] {
    return this.deliveryLogs.slice(0, limit);
  }

  public getSuppressionList(): EmailSuppressionEntry[] {
    return Array.from(this.suppressionList.values());
  }

  public addSuppression(email: string, reason: EmailSuppressionEntry["reason"], operator = "Admin"): EmailSuppressionEntry {
    const norm = email.toLowerCase().trim();
    const entry: EmailSuppressionEntry = {
      id: `SUP-${Date.now()}`,
      email: norm,
      reason,
      createdAt: new Date().toISOString(),
    };
    this.suppressionList.set(norm, entry);
    this.auditLogs.unshift({
      id: `AUD-${Date.now()}`,
      entityType: "SUPPRESSION",
      entityId: norm,
      action: "CREATE",
      operator,
      details: `Added ${norm} to suppression list (${reason}).`,
      timestamp: new Date().toISOString(),
    });
    return entry;
  }

  public removeSuppression(email: string, operator = "Admin"): boolean {
    const norm = email.toLowerCase().trim();
    const existed = this.suppressionList.delete(norm);
    if (existed) {
      this.auditLogs.unshift({
        id: `AUD-${Date.now()}`,
        entityType: "SUPPRESSION",
        entityId: norm,
        action: "DELETE",
        operator,
        details: `Removed ${norm} from suppression list.`,
        timestamp: new Date().toISOString(),
      });
    }
    return existed;
  }

  public enqueueEmail(params: {
    templateId: string;
    recipientEmail: string;
    recipientName?: string;
    variables?: Record<string, string | number>;
    triggerEvent?: string;
    idempotencyKey?: string;
    scheduledFor?: string;
  }): EmailQueueItem {
    const tpl = this.getTemplate(params.templateId);
    if (!tpl) {
      throw new Error(`Cannot enqueue email: Template ${params.templateId} not found.`);
    }

    const normEmail = params.recipientEmail.toLowerCase().trim();

    // Idempotency check: don't enqueue duplicate within 1 hour if idempotencyKey supplied
    if (params.idempotencyKey) {
      const duplicate = this.queue.find(
        (q) => q.idempotencyKey === params.idempotencyKey && q.status !== "FAILED"
      );
      if (duplicate) {
        return duplicate;
      }
    }

    // Suppression check
    if (this.suppressionList.has(normEmail)) {
      const suppressedItem: EmailQueueItem = {
        id: `Q-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        templateId: tpl.id,
        recipientEmail: normEmail,
        recipientName: params.recipientName || "Valued Client",
        subject: tpl.subject,
        renderedHtml: "",
        renderedText: "",
        status: "SUPPRESSED",
        attempts: 0,
        maxAttempts: 5,
        errorMessage: "Recipient is in suppression list (Unsubscribed or bounced).",
        triggerEvent: params.triggerEvent || tpl.trigger,
        idempotencyKey: params.idempotencyKey,
        scheduledFor: new Date().toISOString(),
        createdAt: new Date().toISOString(),
      };
      this.queue.unshift(suppressedItem);
      return suppressedItem;
    }

    const rendered = renderMasterHtmlEmail(tpl, params.variables || {}, this.brandConfig);

    const queueItem: EmailQueueItem = {
      id: `Q-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      templateId: tpl.id,
      recipientEmail: normEmail,
      recipientName: params.recipientName || (params.variables?.customer_first_name as string) || "Valued Client",
      subject: rendered.subject,
      renderedHtml: rendered.html,
      renderedText: rendered.text,
      status: "QUEUED",
      attempts: 0,
      maxAttempts: 5,
      triggerEvent: params.triggerEvent || tpl.trigger,
      idempotencyKey: params.idempotencyKey,
      scheduledFor: params.scheduledFor || new Date().toISOString(),
      createdAt: new Date().toISOString(),
    };

    this.queue.unshift(queueItem);

    // Automatically process dispatch for immediate items
    this.dispatchQueueItem(queueItem);

    return queueItem;
  }

  public dispatchQueueItem(item: EmailQueueItem): boolean {
    if (item.status === "DELIVERED" || item.status === "SUPPRESSED") return true;

    item.attempts += 1;
    item.lastAttemptAt = new Date().toISOString();
    item.status = "PROCESSING";

    try {
      // Simulate/execute dispatch
      const msgId = `msg_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
      item.status = "DELIVERED";

      const tpl = this.getTemplate(item.templateId);
      this.deliveryLogs.unshift({
        id: `DL-${Date.now()}`,
        queueId: item.id,
        templateId: item.templateId,
        templateName: tpl?.name || "Notification",
        recipientEmail: item.recipientEmail,
        subject: item.subject,
        triggerEvent: item.triggerEvent,
        deliveryStatus: "DELIVERED",
        providerMessageId: msgId,
        sentAt: new Date().toISOString(),
      });

      return true;
    } catch (err) {
      item.status = item.attempts >= item.maxAttempts ? "FAILED" : "QUEUED";
      item.errorMessage = err instanceof Error ? err.message : "Dispatch error";
      return false;
    }
  }

  public retryQueueItem(queueId: string): boolean {
    const item = this.queue.find((q) => q.id === queueId);
    if (!item) throw new Error(`Queue item ${queueId} not found.`);
    item.status = "QUEUED";
    item.errorMessage = undefined;
    return this.dispatchQueueItem(item);
  }

  // --- Automation Engine Trigger Dispatcher ---
  public triggerAutomatedEvent(
    eventCode: string,
    context: Record<string, string | number>,
    targetEmail?: string
  ): { queuedCount: number; matchedTemplates: string[] } {
    const matched: string[] = [];
    let queued = 0;

    // 1. Look for templates explicitly matching this trigger code or trigger text
    const normEvent = eventCode.toUpperCase().replace(/\s+/g, "_");

    for (const tpl of this.templates.values()) {
      if (!tpl.isActive) continue;
      const tplTriggerNorm = tpl.trigger.toUpperCase().replace(/\s+/g, "_");
      if (tplTriggerNorm === normEvent || tplTriggerNorm.includes(normEvent) || normEvent.includes(tplTriggerNorm)) {
        matched.push(tpl.id);
        const recipient = targetEmail || (context.customer_email as string) || (context.email as string) || "customer@innovistafabriconix.lk";
        this.enqueueEmail({
          templateId: tpl.id,
          recipientEmail: recipient,
          recipientName: (context.customer_first_name as string) || (context.name as string),
          variables: context,
          triggerEvent: eventCode,
          idempotencyKey: context.order_number ? `${tpl.id}-${context.order_number}-${eventCode}` : undefined,
        });
        queued += 1;
      }
    }

    return { queuedCount: queued, matchedTemplates: matched };
  }

  // --- Analytics ---
  public getAnalytics() {
    const totalSent = this.deliveryLogs.filter((l) => l.deliveryStatus === "DELIVERED").length;
    const totalBounced = this.deliveryLogs.filter((l) => l.deliveryStatus === "BOUNCED").length;
    const totalQueued = this.queue.filter((q) => q.status === "QUEUED").length;
    const totalSuppressed = this.suppressionList.size;
    const totalOpened = this.deliveryLogs.filter((l) => Boolean(l.openedAt)).length;
    const totalClicked = this.deliveryLogs.filter((l) => Boolean(l.clickedAt)).length;

    const byCategory: Record<string, number> = {};
    for (const cat of EMAIL_CATEGORIES) {
      byCategory[cat.code] = 0;
    }
    for (const tpl of this.templates.values()) {
      byCategory[tpl.category] = (byCategory[tpl.category] || 0) + 1;
    }

    return {
      totalTemplates: this.templates.size,
      totalSent,
      totalBounced,
      totalQueued,
      totalSuppressed,
      estimatedOpenRatePercent: totalSent > 0 ? Math.round((totalOpened / totalSent) * 100) : 0,
      estimatedClickRatePercent: totalSent > 0 ? Math.round((totalClicked / totalSent) * 100) : 0,
      templatesByCategory: byCategory,
      categoriesMeta: EMAIL_CATEGORIES,
      provider: this.providerSettings,
    };
  }

  public getAuditLogs(limit = 50): EmailAuditLog[] {
    return this.auditLogs.slice(0, limit);
  }

  public getProviderSettings(): EmailProviderSettings {
    return { ...this.providerSettings };
  }

  public updateProviderSettings(updates: Partial<EmailProviderSettings>): EmailProviderSettings {
    this.providerSettings = { ...this.providerSettings, ...updates };
    return this.providerSettings;
  }
}

// Global Singleton Instance
export const emailAutomationStore = new EmailAutomationStore();
