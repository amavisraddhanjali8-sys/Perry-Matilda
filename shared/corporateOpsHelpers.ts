// ============================================================================
// PHASES 096-100 & PARTS 05-08: B2B PORTAL, SYSTEM VALIDATION, DEPLOYMENT,
// PILOT 20 COMMERCIALIZATION, CONTINUOUS IMPROVEMENT & ADMIN CONTROL MATRIX
// ============================================================================

export type CorporateSector =
  | "ARCHITECT"
  | "CONTRACTOR"
  | "INTERIOR_DESIGNER"
  | "HOTEL"
  | "PROPERTY_DEVELOPER"
  | "COMMERCIAL_RETAIL";

export type CorporateMemberRole =
  | "ORG_ADMIN"
  | "FINANCE_APPROVER"
  | "PROCUREMENT_OFFICER"
  | "VIEWER";

export interface CorporateAccountRecord {
  id: number;
  accountCode: string;
  companyName: string;
  sector: CorporateSector;
  registrationNumber: string;
  taxId: string;
  primaryContactName: string;
  primaryContactEmail: string;
  primaryContactPhone: string;
  billingAddress: string;
  creditLimit: number;
  creditUsed: number;
  paymentTerms: "ADVANCE" | "NET15" | "NET30" | "NET45" | "MILESTONE";
  tradeDiscountPercent: number;
  status: "PENDING_APPROVAL" | "ACTIVE" | "SUSPENDED";
  accountManagerEmail: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CorporateMemberRecord {
  id: number;
  corporateAccountId: number;
  userId?: number | null;
  name: string;
  email: string;
  role: CorporateMemberRole;
  approvalLimitAmount: number;
  canIssuePo: boolean;
  isActive: boolean;
  addedAt: string;
}

export interface CorporatePoLineItem {
  productId: string;
  sku?: string;
  productName: string;
  variantLabel?: string;
  quantity: number;
  unitListPrice: number;
  unitTradePrice: number;
  lineTotal: number;
}

export interface CorporatePurchaseOrderRecord {
  id: number;
  poNumber: string;
  corporateAccountId: number;
  companyName: string;
  clientPoReference: string;
  submittedByUserId?: number | null;
  submittedByEmail: string;
  grossSubtotal: number;
  tradeDiscountPercent: number;
  tradeDiscountAmount: number;
  taxAmount: number;
  netPayableAmount: number;
  currency: string;
  status:
    | "PENDING_HIERARCHY_APPROVAL"
    | "APPROVED"
    | "REJECTED"
    | "INVOICED"
    | "FULFILLED";
  approvalTierRequired: string;
  approverEmail?: string | null;
  approvedAt?: string | null;
  rejectionReason?: string;
  items: CorporatePoLineItem[];
  deliverySiteAddress: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CorporateStatementRecord {
  id: number;
  statementNumber: string;
  corporateAccountId: number;
  companyName: string;
  periodLabel: string;
  openingBalance: number;
  chargesTotal: number;
  paymentsTotal: number;
  closingBalance: number;
  overdueAmount: number;
  dueDate: string;
  status: "OPEN" | "PARTIAL" | "SETTLED";
  lineItems: Array<{
    date: string;
    reference: string;
    description: string;
    debit: number;
    credit: number;
  }>;
  generatedAt: string;
}

export const CORPORATE_SECTORS: Array<{
  code: CorporateSector;
  label: string;
  defaultDiscountPercent: number;
  defaultCreditLimit: number;
  defaultTerms: CorporateAccountRecord["paymentTerms"];
}> = [
  { code: "ARCHITECT", label: "Architecture Practice", defaultDiscountPercent: 15, defaultCreditLimit: 25000, defaultTerms: "NET30" },
  { code: "CONTRACTOR", label: "General & MEP Contractor", defaultDiscountPercent: 18, defaultCreditLimit: 40000, defaultTerms: "NET30" },
  { code: "INTERIOR_DESIGNER", label: "Interior Design Studio", defaultDiscountPercent: 15, defaultCreditLimit: 20000, defaultTerms: "NET15" },
  { code: "HOTEL", label: "Hotel & Hospitality Group", defaultDiscountPercent: 20, defaultCreditLimit: 60000, defaultTerms: "NET45" },
  { code: "PROPERTY_DEVELOPER", label: "Commercial Property Developer", defaultDiscountPercent: 22, defaultCreditLimit: 100000, defaultTerms: "MILESTONE" },
  { code: "COMMERCIAL_RETAIL", label: "Commercial Retail Chain", defaultDiscountPercent: 12, defaultCreditLimit: 15000, defaultTerms: "NET15" },
];

export function getSectorDefaults(sector: CorporateSector) {
  return (
    CORPORATE_SECTORS.find((s) => s.code === sector) || {
      code: sector,
      label: sector,
      defaultDiscountPercent: 12,
      defaultCreditLimit: 15000,
      defaultTerms: "NET15" as const,
    }
  );
}

export interface B2BQuoteCalculation {
  grossSubtotal: number;
  tradeDiscountPercent: number;
  tradeDiscountAmount: number;
  taxAmount: number;
  netPayableAmount: number;
  items: CorporatePoLineItem[];
}

export function calculateB2BTradeQuote(
  rawItems: Array<{
    productId: string;
    sku?: string;
    productName: string;
    variantLabel?: string;
    quantity: number;
    unitListPrice: number;
  }>,
  tradeDiscountPercent: number,
  taxExempt = false
): B2BQuoteCalculation {
  const safeDiscount = Math.min(35, Math.max(0, Number(tradeDiscountPercent) || 0));
  const items: CorporatePoLineItem[] = rawItems.map((item) => {
    const qty = Math.max(1, Math.round(Number(item.quantity) || 1));
    const listPrice = Math.max(0, Number(item.unitListPrice) || 0);
    const unitTradePrice = Math.round(listPrice * (1 - safeDiscount / 100) * 100) / 100;
    const lineTotal = Math.round(unitTradePrice * qty * 100) / 100;
    return {
      productId: item.productId,
      sku: item.sku || "",
      productName: item.productName,
      variantLabel: item.variantLabel || "Trade Specification",
      quantity: qty,
      unitListPrice: listPrice,
      unitTradePrice,
      lineTotal,
    };
  });

  const grossSubtotal =
    Math.round(items.reduce((acc, it) => acc + it.unitListPrice * it.quantity, 0) * 100) / 100;
  const tradeNetSubtotal =
    Math.round(items.reduce((acc, it) => acc + it.lineTotal, 0) * 100) / 100;
  const tradeDiscountAmount = Math.round((grossSubtotal - tradeNetSubtotal) * 100) / 100;
  const taxRate = taxExempt ? 0 : 0.05;
  const taxAmount = Math.round(tradeNetSubtotal * taxRate * 100) / 100;
  const netPayableAmount = Math.round((tradeNetSubtotal + taxAmount) * 100) / 100;

  return {
    grossSubtotal,
    tradeDiscountPercent: safeDiscount,
    tradeDiscountAmount,
    taxAmount,
    netPayableAmount,
    items,
  };
}

export interface PoHierarchyDecision {
  allowed: boolean;
  requiresHierarchyApproval: boolean;
  targetStatus: CorporatePurchaseOrderRecord["status"];
  approvalTierRequired: string;
  reason: string;
}

export function evaluateCorporatePoApproval(
  netPayableAmount: number,
  member: Pick<CorporateMemberRecord, "role" | "approvalLimitAmount" | "canIssuePo" | "isActive">,
  account: Pick<CorporateAccountRecord, "status" | "creditLimit" | "creditUsed">
): PoHierarchyDecision {
  if (account.status !== "ACTIVE") {
    return {
      allowed: false,
      requiresHierarchyApproval: false,
      targetStatus: "REJECTED",
      approvalTierRequired: "ACCOUNT_ACTIVATION",
      reason: `Corporate account is ${account.status}. Purchase orders require an ACTIVE trade account.`,
    };
  }
  if (!member.isActive || !member.canIssuePo || member.role === "VIEWER") {
    return {
      allowed: false,
      requiresHierarchyApproval: false,
      targetStatus: "REJECTED",
      approvalTierRequired: "UNAUTHORIZED_BUYER",
      reason: "Member does not have Purchase Order issuance permissions.",
    };
  }
  if (netPayableAmount <= 0) {
    return {
      allowed: false,
      requiresHierarchyApproval: false,
      targetStatus: "REJECTED",
      approvalTierRequired: "INVALID_AMOUNT",
      reason: "Purchase order amount must be greater than zero.",
    };
  }
  const availableCredit = Math.max(0, account.creditLimit - account.creditUsed);
  if (netPayableAmount > availableCredit) {
    return {
      allowed: true,
      requiresHierarchyApproval: true,
      targetStatus: "PENDING_HIERARCHY_APPROVAL",
      approvalTierRequired: "FINANCE_CREDIT_OVERRIDE",
      reason: `PO total ($${netPayableAmount.toLocaleString()}) exceeds available corporate credit ($${availableCredit.toLocaleString()}). Queued for finance credit override.`,
    };
  }
  if (
    member.role !== "ORG_ADMIN" &&
    member.role !== "FINANCE_APPROVER" &&
    netPayableAmount > member.approvalLimitAmount
  ) {
    return {
      allowed: true,
      requiresHierarchyApproval: true,
      targetStatus: "PENDING_HIERARCHY_APPROVAL",
      approvalTierRequired: "FINANCE_APPROVER_SIGN_OFF",
      reason: `PO total ($${netPayableAmount.toLocaleString()}) exceeds member spend limit ($${member.approvalLimitAmount.toLocaleString()}). Escalated to Finance Approver.`,
    };
  }
  return {
    allowed: true,
    requiresHierarchyApproval: false,
    targetStatus: "APPROVED",
    approvalTierRequired: "AUTO_APPROVED_WITHIN_LIMIT",
    reason: "Within member approval limit and corporate trade credit ceiling.",
  };
}

export function buildCorporateStatementSummary(
  account: CorporateAccountRecord,
  pos: CorporatePurchaseOrderRecord[],
  periodLabel: string
): Omit<CorporateStatementRecord, "id" | "statementNumber" | "generatedAt"> {
  const activePos = pos.filter(
    (p) =>
      p.corporateAccountId === account.id &&
      (p.status === "APPROVED" || p.status === "INVOICED" || p.status === "FULFILLED")
  );
  const chargesTotal = Math.round(activePos.reduce((acc, p) => acc + p.netPayableAmount, 0) * 100) / 100;
  const settledTotal =
    Math.round(
      activePos
        .filter((p) => p.status === "FULFILLED")
        .reduce((acc, p) => acc + p.netPayableAmount * 0.5, 0) * 100
    ) / 100;
  const closingBalance = Math.max(0, Math.round((chargesTotal - settledTotal) * 100) / 100);
  const lineItems = activePos.map((po) => ({
    date: po.createdAt.slice(0, 10),
    reference: `${po.poNumber} (Ref: ${po.clientPoReference})`,
    description: `${po.items.length} line item(s) - ${po.deliverySiteAddress}`,
    debit: po.netPayableAmount,
    credit: po.status === "FULFILLED" ? Math.round(po.netPayableAmount * 0.5 * 100) / 100 : 0,
  }));

  return {
    corporateAccountId: account.id,
    companyName: account.companyName,
    periodLabel,
    openingBalance: 0,
    chargesTotal,
    paymentsTotal: settledTotal,
    closingBalance,
    overdueAmount: 0,
    dueDate: new Date(Date.now() + 30 * 86400_000).toISOString().slice(0, 10),
    status: closingBalance === 0 ? "SETTLED" : settledTotal > 0 ? "PARTIAL" : "OPEN",
    lineItems,
  };
}

// ============================================================================
// PHASE 097: COMPLETE 13-PILLAR SYSTEM VALIDATION
// ============================================================================

export type ValidationPillarId =
  | "AUTHENTICATION"
  | "AUTHORIZATION"
  | "CUSTOMER_ISOLATION"
  | "FINANCIAL_CALCULATIONS"
  | "PAYMENT_PROCESSING"
  | "STOCK_CONSISTENCY"
  | "FILE_PERMISSIONS"
  | "BUSINESS_WORKFLOWS"
  | "DATA_PRIVACY"
  | "ERROR_HANDLING"
  | "ACCESSIBILITY"
  | "DEPENDENCY_SECURITY"
  | "BACKUP_RESTORATION";

export interface ValidationCheckResult {
  pillar: ValidationPillarId;
  title: string;
  status: "PASS" | "WARN" | "FAIL";
  severity: "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";
  summary: string;
  findings: string[];
  remediationApplied: string;
  verifiedAt: string;
}

export interface SystemValidationRunRecord {
  runId: string;
  triggeredBy: string;
  environment: string;
  overallStatus: "READY_FOR_PRODUCTION" | "ACTION_REQUIRED";
  criticalCount: number;
  passCount: number;
  totalChecks: number;
  checks: ValidationCheckResult[];
  executedAt: string;
}

// ============================================================================
// PHASE 098: STAGING & PRODUCTION ARCHITECTURE + WORKERS + ROLLBACKS
// ============================================================================

export type DeploymentEnvironment = "STAGING" | "PRODUCTION";

export interface DeploymentReleaseRecord {
  id: number;
  releaseTag: string;
  environment: DeploymentEnvironment;
  gitCommitRef: string;
  tlsEnforced: boolean;
  privateDbNetwork: boolean;
  dbMigrationVersion: string;
  approvalStatus: "PENDING_FOUR_EYES" | "APPROVED" | "DEPLOYED" | "ROLLED_BACK";
  requestedByEmail: string;
  approvedByEmail?: string | null;
  deployedByEmail?: string | null;
  backupSnapshotId: string;
  rollbackTargetTag: string;
  healthStatus: "HEALTHY" | "DEGRADED";
  alertsConfigured: boolean;
  logRetentionDays: number;
  notes: string;
  createdAt: string;
  deployedAt?: string | null;
}

export interface BackgroundWorkerJobRecord {
  jobKey: string;
  name: string;
  scheduleCron: string;
  lastRunAt: string | null;
  nextRunAt: string;
  status: "IDLE" | "RUNNING" | "SUCCEEDED" | "FAILED";
  lastProcessedCount: number;
  lastDurationMs: number;
  description: string;
}

export const DEFAULT_BACKGROUND_WORKERS: BackgroundWorkerJobRecord[] = [
  {
    jobKey: "worker_notification_dispatcher",
    name: "Omnichannel Message Queue & Retry Worker",
    scheduleCron: "*/2 * * * *",
    lastRunAt: new Date(Date.now() - 90_000).toISOString(),
    nextRunAt: new Date(Date.now() + 30_000).toISOString(),
    status: "SUCCEEDED",
    lastProcessedCount: 14,
    lastDurationMs: 185,
    description: "Drains queued Email, WhatsApp, and SMS notification jobs with exponential retry backoff.",
  },
  {
    jobKey: "worker_maintenance_reminders",
    name: "Preventive Maintenance & Warranty Expiry Sweeper",
    scheduleCron: "0 2 * * *",
    lastRunAt: new Date(Date.now() - 6 * 3600_000).toISOString(),
    nextRunAt: new Date(Date.now() + 18 * 3600_000).toISOString(),
    status: "SUCCEEDED",
    lastProcessedCount: 5,
    lastDurationMs: 312,
    description: "Scans asset maintenance plans and dispatches 21-day reminder alerts.",
  },
  {
    jobKey: "worker_encrypted_backup",
    name: "Automated Encrypted PostgreSQL & Vault Snapshot",
    scheduleCron: "0 */6 * * *",
    lastRunAt: new Date(Date.now() - 2 * 3600_000).toISOString(),
    nextRunAt: new Date(Date.now() + 4 * 3600_000).toISOString(),
    status: "SUCCEEDED",
    lastProcessedCount: 1,
    lastDurationMs: 940,
    description: "Produces SHA-256 checksummed AES-256-GCM state archives and verifies restore readiness.",
  },
  {
    jobKey: "worker_corporate_statements",
    name: "B2B Monthly Statement & Overdue Aging Sync",
    scheduleCron: "0 1 1 * *",
    lastRunAt: new Date(Date.now() - 24 * 3600_000).toISOString(),
    nextRunAt: new Date(Date.now() + 6 * 86400_000).toISOString(),
    status: "SUCCEEDED",
    lastProcessedCount: 2,
    lastDurationMs: 420,
    description: "Reconciles Net-15/Net-30 corporate PO invoices and updates available credit limits.",
  },
];

// ============================================================================
// PHASE 099: PILOT & COMMERCIALIZATION (FIRST 20 PAYING CUSTOMERS)
// ============================================================================

export interface PilotCustomerRecord {
  id: number;
  cohortNumber: number;
  customerName: string;
  customerEmail: string;
  segment: "RESIDENTIAL" | "ARCHITECT_B2B" | "CONTRACTOR_B2B" | "HOSPITALITY";
  orderNumber: string;
  orderType: "STANDARD" | "CUSTOM_MADE" | "PREORDER" | "B2B_BULK";
  advancePaymentVerified: boolean;
  warrantyIssued: boolean;
  cancellationTested: boolean;
  installationCompleted: boolean;
  notificationDelivered: boolean;
  maintenanceRequested: boolean;
  revenueAmount: number;
  actualCostAmount: number;
  contributionMarginPercent: number;
  onTimeDelivery: boolean;
  csatScore: number;
  status: "ONBOARDED" | "IN_FLIGHT" | "COMPLETED" | "AT_RISK";
  reviewNotes: string;
  updatedAt: string;
}

export interface PilotReadinessMetrics {
  enrolledCount: number;
  targetCohortSize: number;
  cohortFillPercent: number;
  totalRevenue: number;
  totalActualCost: number;
  grossContributionMargin: number;
  weightedMarginPercent: number;
  onTimeDeliveryPercent: number;
  averageCsat: number;
  checkpointsCompleted: {
    advancePaymentVerified: number;
    warrantyIssued: number;
    cancellationTested: number;
    installationCompleted: number;
    notificationDelivered: number;
    maintenanceRequested: number;
  };
  readyForScaleOut: boolean;
}

export function computePilotReadinessMetrics(
  records: PilotCustomerRecord[],
  targetCohortSize = 20
): PilotReadinessMetrics {
  const capped = records.slice(0, targetCohortSize);
  const enrolledCount = capped.length;
  const totalRevenue = Math.round(capped.reduce((s, r) => s + (Number(r.revenueAmount) || 0), 0) * 100) / 100;
  const totalActualCost = Math.round(capped.reduce((s, r) => s + (Number(r.actualCostAmount) || 0), 0) * 100) / 100;
  const grossContributionMargin = Math.round((totalRevenue - totalActualCost) * 100) / 100;
  const weightedMarginPercent =
    totalRevenue > 0 ? Math.round((grossContributionMargin / totalRevenue) * 1000) / 10 : 0;

  const onTimeCount = capped.filter((r) => r.onTimeDelivery).length;
  const onTimeDeliveryPercent =
    enrolledCount > 0 ? Math.round((onTimeCount / enrolledCount) * 1000) / 10 : 0;

  const rated = capped.filter((r) => Number(r.csatScore) > 0);
  const averageCsat =
    rated.length > 0
      ? Math.round((rated.reduce((s, r) => s + r.csatScore, 0) / rated.length) * 100) / 100
      : 0;

  const checkpointsCompleted = {
    advancePaymentVerified: capped.filter((r) => r.advancePaymentVerified).length,
    warrantyIssued: capped.filter((r) => r.warrantyIssued).length,
    cancellationTested: capped.filter((r) => r.cancellationTested).length,
    installationCompleted: capped.filter((r) => r.installationCompleted).length,
    notificationDelivered: capped.filter((r) => r.notificationDelivered).length,
    maintenanceRequested: capped.filter((r) => r.maintenanceRequested).length,
  };

  const readyForScaleOut =
    enrolledCount >= 5 &&
    weightedMarginPercent >= 25 &&
    onTimeDeliveryPercent >= 80 &&
    averageCsat >= 4.0 &&
    checkpointsCompleted.advancePaymentVerified > 0 &&
    checkpointsCompleted.warrantyIssued > 0 &&
    checkpointsCompleted.installationCompleted > 0;

  return {
    enrolledCount,
    targetCohortSize,
    cohortFillPercent: Math.min(100, Math.round((enrolledCount / targetCohortSize) * 100)),
    totalRevenue,
    totalActualCost,
    grossContributionMargin,
    weightedMarginPercent,
    onTimeDeliveryPercent,
    averageCsat,
    checkpointsCompleted,
    readyForScaleOut,
  };
}

// ============================================================================
// PHASE 100 & PARTS 05-08: CONTINUOUS IMPROVEMENT, RELEASES 1-4 & 15-AREA CONTROL
// ============================================================================

export interface ImprovementRegisterItem {
  id: number;
  itemCode: string;
  title: string;
  category: "COMMERCE" | "OPERATIONS" | "PERFORMANCE" | "SECURITY" | "CUSTOMER_EXPERIENCE";
  releasePhase: "RELEASE_1" | "RELEASE_2" | "RELEASE_3" | "RELEASE_4";
  commercialImpact: "HIGH" | "MEDIUM" | "LOW";
  complexityScore: number;
  priorityScore: number;
  status: "PROPOSED" | "APPROVED" | "IN_PROGRESS" | "SHIPPED" | "DEFERRED";
  ownerEmail: string;
  measuredOutcome: string;
  createdAt: string;
}

export const COMMERCIALIZATION_RELEASES = [
  {
    release: "RELEASE_1",
    title: "Release 1 — Core Revenue",
    modules: [
      "Catalogue & Product Systems",
      "Room Scenes & Hotspots",
      "Customization & Instant Estimator",
      "RFQ & Quotations",
      "Checkout & Milestone Payments",
      "Order Tracking & Customer Portal",
    ],
    status: "LIVE",
  },
  {
    release: "RELEASE_2",
    title: "Release 2 — Operational Control",
    modules: [
      "Supplier Management",
      "Purchase Orders",
      "Inventory Ledger",
      "Workshop Production Queue",
      "Site Surveys & Delivery Scheduling",
      "Site Installation Dispatch",
    ],
    status: "LIVE",
  },
  {
    release: "RELEASE_3",
    title: "Release 3 — After-Sales Lifecycle",
    modules: [
      "Digital Ownership Asset Register",
      "Multi-Tier Warranty Engine & Certificates",
      "Warranty Claim Processing",
      "Maintenance Plans & Reminders",
      "14 Supportive Services & Technicians",
      "Complaints & Service Recovery",
    ],
    status: "LIVE",
  },
  {
    release: "RELEASE_4",
    title: "Release 4 — Enterprise Optimization",
    modules: [
      "B2B & Wholesale Trade Portal",
      "Dynamic Promotions & Bidding",
      "Omnichannel Marketing Automations",
      "Automated BI & Margin Reporting",
      "13-Pillar System Validation Suite",
      "Staging/Production Release Governance",
    ],
    status: "LIVE",
  },
] as const;

export const ADMIN_CONTROL_AREAS = [
  { area: "Products", capability: "Add, edit, price and publish architectural products and room scenes", adminPath: "/ViewAllDesigns", featureFlagKey: "FEATURE_CAD_VIEWER" },
  { area: "Pricing", capability: "Update discounts, coupons, trade tiers and installation fees", adminPath: "/AdminCommerce", featureFlagKey: "FEATURE_TRADE_CHECKOUT" },
  { area: "Customization", capability: "Configure finishes, material swatches and fabrication lead times", adminPath: "/DesignAdded", featureFlagKey: "FEATURE_CAD_VIEWER" },
  { area: "Payments", capability: "Configure payment gateways, bank transfers, installments and refunds", adminPath: "/AdminFinance", featureFlagKey: "FEATURE_SECONDARY_APPROVALS" },
  { area: "Orders", capability: "Manage status transitions, production jobs, cancellations and invoices", adminPath: "/OrdermanageAdmin", featureFlagKey: "FEATURE_SECONDARY_APPROVALS" },
  { area: "Delivery", capability: "Manage zones, time slots, dispatch teams and installation status", adminPath: "/OrdermanageAdmin", featureFlagKey: "FEATURE_CLIENT_PORTAL" },
  { area: "Warranties", capability: "Manage multi-tier warranty rules, certificates and claim approvals", adminPath: "/AdminLifecycle", featureFlagKey: "FEATURE_CLIENT_PORTAL" },
  { area: "Services", capability: "Manage 14 supportive services, bookings, spare parts and technicians", adminPath: "/AdminLifecycle", featureFlagKey: "FEATURE_CLIENT_PORTAL" },
  { area: "Marketing", capability: "Manage ad placements, popups, campaigns and automation triggers", adminPath: "/AdminCommerce", featureFlagKey: "FEATURE_CLIENT_PORTAL" },
  { area: "Communication", capability: "Manage Email/WhatsApp/SMS templates, retries and suppression rules", adminPath: "/AdminCrmComms", featureFlagKey: "FEATURE_CLIENT_PORTAL" },
  { area: "CRM", capability: "View unified 360 customer profiles, complaints and follow-up tasks", adminPath: "/AdminCrmComms", featureFlagKey: "FEATURE_CLIENT_PORTAL" },
  { area: "Suppliers", capability: "Corporate accounts, purchase orders and procurement queue (supplier directory pending dedicated view)", adminPath: "/AdminEnterpriseOps", featureFlagKey: "FEATURE_TRADE_CHECKOUT" },
  { area: "Security", capability: "Manage roles, audit logs, WAF policies, approvals and backups", adminPath: "/AdminSecurity", featureFlagKey: "FEATURE_WAF_STRICT_MODE" },
  { area: "Reporting", capability: "Monitor revenue, margins, pilot 20 readiness and service SLAs", adminPath: "/AdminEnterpriseOps", featureFlagKey: "FEATURE_SECONDARY_APPROVALS" },
  { area: "Features", capability: "Enable, disable and version-snapshot platform capabilities", adminPath: "/AdminGovernance", featureFlagKey: "FEATURE_SECONDARY_APPROVALS" },
] as const;

export const MASTER_DATA_DICTIONARY = [
  {
    entity: "products",
    primaryKey: "id / DesignID",
    keyColumns: ["category_id", "name", "slug", "product_type", "customizable", "preorder_enabled", "installment_enabled", "status"],
    relationships: ["variants", "prices", "images", "warranties"],
  },
  {
    entity: "product_variants",
    primaryKey: "id / sku",
    keyColumns: ["product_id", "sku", "name", "width_mm", "height_mm", "depth_mm", "weight_kg", "availability_status"],
    relationships: ["products", "customization_rules"],
  },
  {
    entity: "orders",
    primaryKey: "id / order_number",
    keyColumns: ["customer_id", "order_type", "currency", "subtotal", "discount_total", "delivery_total", "installation_total", "tax_total", "grand_total", "payment_status", "fulfilment_status"],
    relationships: ["order_items", "payments", "shipments", "installations"],
  },
  {
    entity: "payments",
    primaryKey: "id / idempotency_key",
    keyColumns: ["customer_id", "order_id", "provider", "transaction_reference", "amount", "status", "verified_at"],
    relationships: ["orders", "bank_transfers", "financial_ledger"],
  },
  {
    entity: "customer_assets",
    primaryKey: "id / asset_tag",
    keyColumns: ["customer_user_id", "order_id", "product_id", "serial_number", "ownership_source", "verification_status", "handover_date"],
    relationships: ["asset_warranties", "asset_locations", "asset_components", "asset_events"],
  },
  {
    entity: "corporate_accounts",
    primaryKey: "id / account_code",
    keyColumns: ["company_name", "sector", "credit_limit", "credit_used", "payment_terms", "trade_discount_percent", "status"],
    relationships: ["corporate_members", "corporate_purchase_orders", "corporate_statements"],
  },
  {
    entity: "corporate_purchase_orders",
    primaryKey: "id / po_number",
    keyColumns: ["corporate_account_id", "client_po_reference", "net_payable_amount", "status", "approval_tier_required"],
    relationships: ["corporate_accounts", "corporate_statements"],
  },
  {
    entity: "deployment_releases",
    primaryKey: "id / release_tag",
    keyColumns: ["environment", "tls_enforced", "private_db_network", "db_migration_version", "approval_status", "backup_snapshot_id", "rollback_target_tag"],
    relationships: ["configuration_versions", "background_worker_jobs"],
  },
] as const;

export const DEFAULT_CORPORATE_ACCOUNTS: CorporateAccountRecord[] = [
  {
    id: 1,
    accountCode: "CORP-2026-001",
    companyName: "ArcVision Design Studio Pvt Ltd",
    sector: "ARCHITECT",
    registrationNumber: "PV-88412",
    taxId: "VAT-114982001",
    primaryContactName: "Nadeesha Perera",
    primaryContactEmail: "procurement@arcvision.lk",
    primaryContactPhone: "+94 11 268 4410",
    billingAddress: "Level 8, Park Street Mews Tower, Colombo 02",
    creditLimit: 45000,
    creditUsed: 12800,
    paymentTerms: "NET30",
    tradeDiscountPercent: 15,
    status: "ACTIVE",
    accountManagerEmail: "b2b@innovistafabriconix.lk",
    notes: "Preferred architectural specification partner for residential & boutique resort glazing.",
    createdAt: new Date(Date.now() - 86400_000 * 60).toISOString(),
    updatedAt: new Date(Date.now() - 86400_000 * 3).toISOString(),
  },
  {
    id: 2,
    accountCode: "CORP-2026-002",
    companyName: "Serendib Crest Hospitality Holdings",
    sector: "HOTEL",
    registrationNumber: "PV-44209",
    taxId: "VAT-229018411",
    primaryContactName: "Rohan De Silva",
    primaryContactEmail: "capex@serendibcrest.lk",
    primaryContactPhone: "+94 91 224 7788",
    billingAddress: "Marine Promenade 14, Galle Fort",
    creditLimit: 80000,
    creditUsed: 24500,
    paymentTerms: "NET45",
    tradeDiscountPercent: 20,
    status: "ACTIVE",
    accountManagerEmail: "b2b@innovistafabriconix.lk",
    notes: "Coastal marine-grade anodizing & outdoor acoustic suites.",
    createdAt: new Date(Date.now() - 86400_000 * 45).toISOString(),
    updatedAt: new Date(Date.now() - 86400_000 * 2).toISOString(),
  },
];

export const DEFAULT_CORPORATE_MEMBERS: CorporateMemberRecord[] = [
  {
    id: 1,
    corporateAccountId: 1,
    userId: 1,
    name: "Nadeesha Perera (Principal Architect)",
    email: "procurement@arcvision.lk",
    role: "FINANCE_APPROVER",
    approvalLimitAmount: 35000,
    canIssuePo: true,
    isActive: true,
    addedAt: new Date(Date.now() - 86400_000 * 60).toISOString(),
  },
  {
    id: 2,
    corporateAccountId: 1,
    userId: null,
    name: "Kasun Jayasuriya (Project Buyer)",
    email: "kasun@arcvision.lk",
    role: "PROCUREMENT_OFFICER",
    approvalLimitAmount: 5000,
    canIssuePo: true,
    isActive: true,
    addedAt: new Date(Date.now() - 86400_000 * 45).toISOString(),
  },
  {
    id: 3,
    corporateAccountId: 2,
    userId: null,
    name: "Rohan De Silva (Group Procurement)",
    email: "capex@serendibcrest.lk",
    role: "ORG_ADMIN",
    approvalLimitAmount: 80000,
    canIssuePo: true,
    isActive: true,
    addedAt: new Date(Date.now() - 86400_000 * 45).toISOString(),
  },
];

export const DEFAULT_CORPORATE_POS: CorporatePurchaseOrderRecord[] = [
  {
    id: 1,
    poNumber: "B2B-PO-2026-001",
    corporateAccountId: 1,
    companyName: "ArcVision Design Studio Pvt Ltd",
    clientPoReference: "AV-COL07-881",
    submittedByUserId: 1,
    submittedByEmail: "procurement@arcvision.lk",
    grossSubtotal: 15058.82,
    tradeDiscountPercent: 15,
    tradeDiscountAmount: 2258.82,
    taxAmount: 0,
    netPayableAmount: 12800,
    currency: "USD",
    status: "INVOICED",
    approvalTierRequired: "AUTO_APPROVED_WITHIN_LIMIT",
    approverEmail: "procurement@arcvision.lk",
    approvedAt: new Date(Date.now() - 86400_000 * 14).toISOString(),
    items: [
      {
        productId: "slim-slide-door-45",
        sku: "SLIM-45-CH",
        productName: "Slimline Thermal-Break Sliding Door System",
        variantLabel: "Matte Charcoal / Double Low-E 24mm",
        quantity: 6,
        unitListPrice: 2509.8,
        unitTradePrice: 2133.33,
        lineTotal: 12800,
      },
    ],
    deliverySiteAddress: "Site Plot 19, Ward Place, Colombo 07",
    notes: "Batch deliver with site crane slot booking.",
    createdAt: new Date(Date.now() - 86400_000 * 14).toISOString(),
    updatedAt: new Date(Date.now() - 86400_000 * 7).toISOString(),
  },
  {
    id: 2,
    poNumber: "B2B-PO-2026-002",
    corporateAccountId: 1,
    companyName: "ArcVision Design Studio Pvt Ltd",
    clientPoReference: "AV-KANDY-904",
    submittedByUserId: null,
    submittedByEmail: "kasun@arcvision.lk",
    grossSubtotal: 10000,
    tradeDiscountPercent: 15,
    tradeDiscountAmount: 1500,
    taxAmount: 425,
    netPayableAmount: 8925,
    currency: "USD",
    status: "PENDING_HIERARCHY_APPROVAL",
    approvalTierRequired: "FINANCE_APPROVER_SIGN_OFF",
    items: [
      {
        productId: "acoustic-partition-90",
        sku: "AC-PART-90",
        productName: "Acoustic Frameless Office Partition Suite",
        variantLabel: "Anodized Bronze / 12mm Laminated",
        quantity: 10,
        unitListPrice: 1000,
        unitTradePrice: 850,
        lineTotal: 8500,
      },
    ],
    deliverySiteAddress: "Peradeniya Rd Commercial Annex, Kandy",
    notes: "Exceeds junior buyer limit ($5,000) - awaiting Finance Approver.",
    createdAt: new Date(Date.now() - 3600_000 * 5).toISOString(),
    updatedAt: new Date(Date.now() - 3600_000 * 5).toISOString(),
  },
];

export const DEFAULT_DEPLOYMENT_RELEASES: DeploymentReleaseRecord[] = [
  {
    id: 1,
    releaseTag: "v2026.04.1-staging",
    environment: "STAGING",
    gitCommitRef: "main@release-100-rc1",
    tlsEnforced: true,
    privateDbNetwork: true,
    dbMigrationVersion: "0008_corporate_ops_expansion",
    approvalStatus: "DEPLOYED",
    requestedByEmail: "ops@innovistafabriconix.lk",
    approvedByEmail: "cto@innovistafabriconix.lk",
    deployedByEmail: "ci-cd@innovistafabriconix.lk",
    backupSnapshotId: "BKP-STG-20260401",
    rollbackTargetTag: "v2026.03.9-staging",
    healthStatus: "HEALTHY",
    alertsConfigured: true,
    logRetentionDays: 90,
    notes: "All 13 validation checks verified in isolated staging prior to production promotion.",
    createdAt: new Date(Date.now() - 86400_000 * 2).toISOString(),
    deployedAt: new Date(Date.now() - 86400_000 * 2).toISOString(),
  },
  {
    id: 2,
    releaseTag: "v2026.04.1-prod",
    environment: "PRODUCTION",
    gitCommitRef: "main@release-100",
    tlsEnforced: true,
    privateDbNetwork: true,
    dbMigrationVersion: "0008_corporate_ops_expansion",
    approvalStatus: "PENDING_FOUR_EYES",
    requestedByEmail: "ops@innovistafabriconix.lk",
    approvedByEmail: null,
    deployedByEmail: null,
    backupSnapshotId: "BKP-PROD-PREDEPLOY",
    rollbackTargetTag: "v2026.03.9-prod",
    healthStatus: "HEALTHY",
    alertsConfigured: true,
    logRetentionDays: 365,
    notes: "Awaiting secondary engineering director approval for production cutover.",
    createdAt: new Date(Date.now() - 3600_000 * 6).toISOString(),
    deployedAt: null,
  },
];

export const DEFAULT_PILOT_CUSTOMERS: PilotCustomerRecord[] = [
  {
    id: 1,
    cohortNumber: 1,
    customerName: "Amari Silva Residence",
    customerEmail: "amari.silva@client.lk",
    segment: "RESIDENTIAL",
    orderNumber: "ORD-2026-1001",
    orderType: "CUSTOM_MADE",
    advancePaymentVerified: true,
    warrantyIssued: true,
    cancellationTested: false,
    installationCompleted: true,
    notificationDelivered: true,
    maintenanceRequested: true,
    revenueAmount: 6850,
    actualCostAmount: 4320,
    contributionMarginPercent: 36.9,
    onTimeDelivery: true,
    csatScore: 5,
    status: "COMPLETED",
    reviewNotes: "Zero punch-list defects; maintenance reminder acknowledged cleanly.",
    updatedAt: new Date(Date.now() - 86400_000 * 5).toISOString(),
  },
  {
    id: 2,
    cohortNumber: 2,
    customerName: "ArcVision Design Studio (Pilot B2B)",
    customerEmail: "procurement@arcvision.lk",
    segment: "ARCHITECT_B2B",
    orderNumber: "B2B-PO-2026-001",
    orderType: "B2B_BULK",
    advancePaymentVerified: true,
    warrantyIssued: true,
    cancellationTested: true,
    installationCompleted: true,
    notificationDelivered: true,
    maintenanceRequested: false,
    revenueAmount: 12800,
    actualCostAmount: 8450,
    contributionMarginPercent: 34.0,
    onTimeDelivery: true,
    csatScore: 4.8,
    status: "COMPLETED",
    reviewNotes: "Partial line-item cancellation & invoice revision v2 validated cleanly.",
    updatedAt: new Date(Date.now() - 86400_000 * 3).toISOString(),
  },
  {
    id: 3,
    cohortNumber: 3,
    customerName: "Ceylon Coast Villa Project",
    customerEmail: "projects@ceyloncoast.lk",
    segment: "HOSPITALITY",
    orderNumber: "ORD-2026-1009",
    orderType: "PREORDER",
    advancePaymentVerified: true,
    warrantyIssued: true,
    cancellationTested: false,
    installationCompleted: false,
    notificationDelivered: true,
    maintenanceRequested: false,
    revenueAmount: 19400,
    actualCostAmount: 12900,
    contributionMarginPercent: 33.5,
    onTimeDelivery: true,
    csatScore: 4.6,
    status: "IN_FLIGHT",
    reviewNotes: "40% fabrication milestone cleared; marine glazing batch in QC.",
    updatedAt: new Date(Date.now() - 86400_000).toISOString(),
  },
];

export const DEFAULT_IMPROVEMENT_REGISTER: ImprovementRegisterItem[] = [
  {
    id: 1,
    itemCode: "IMP-2026-01",
    title: "Automated Trade PO Invoice Matching & Credit Limit Guard",
    category: "COMMERCE",
    releasePhase: "RELEASE_4",
    commercialImpact: "HIGH",
    complexityScore: 2,
    priorityScore: 95,
    status: "SHIPPED",
    ownerEmail: "engineering@innovistafabriconix.lk",
    measuredOutcome: "Reduced B2B quote-to-PO turnaround from 48h to under 4h.",
    createdAt: new Date(Date.now() - 86400_000 * 10).toISOString(),
  },
  {
    id: 2,
    itemCode: "IMP-2026-02",
    title: "Pre-Delivery SMS + WhatsApp Window Confirmation 24h Prior",
    category: "CUSTOMER_EXPERIENCE",
    releasePhase: "RELEASE_3",
    commercialImpact: "HIGH",
    complexityScore: 1,
    priorityScore: 92,
    status: "IN_PROGRESS",
    ownerEmail: "operations@innovistafabriconix.lk",
    measuredOutcome: "Targeting <3% missed site installation appointments across Pilot 20 cohort.",
    createdAt: new Date(Date.now() - 86400_000 * 4).toISOString(),
  },
  {
    id: 3,
    itemCode: "IMP-2026-03",
    title: "Coastal Hardware Spare-Parts Kit Auto-Recommendation at 12 Months",
    category: "OPERATIONS",
    releasePhase: "RELEASE_3",
    commercialImpact: "MEDIUM",
    complexityScore: 2,
    priorityScore: 78,
    status: "APPROVED",
    ownerEmail: "lifecycle@innovistafabriconix.lk",
    measuredOutcome: "Projected +14% high-margin after-sales attachment rate.",
    createdAt: new Date(Date.now() - 86400_000 * 2).toISOString(),
  },
];
