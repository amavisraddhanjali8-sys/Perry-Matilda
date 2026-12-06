/**
 * Enterprise Foundation & Infrastructure Security Models
 * Supports Phases 001-010 and Sections 3.5 & 3.6
 */

// ============================================================================
// 1. PHASE 001: SYSTEM INSPECTION & REGISTERS
// ============================================================================
export interface SystemInspectionReport {
  generatedAt: string;
  applicationName: string;
  environment: string;
  featureInventory: {
    domain: string;
    features: {
      name: string;
      code: string;
      status: "ACTIVE" | "ENHANCED" | "PLANNED";
      endpoints: string[];
      databaseEntities: string[];
      description: string;
    }[];
  }[];
  missingFunctionalityRegister: {
    id: string;
    title: string;
    phase: string;
    impact: "HIGH" | "MEDIUM" | "LOW";
    priority: "P0" | "P1" | "P2";
    description: string;
    status: "IMPLEMENTED" | "IN_PROGRESS" | "PLANNED";
  }[];
  architectureSummary: {
    runtime: string;
    framework: string;
    databaseStrategy: string;
    securityLayers: string[];
    communicationProtocols: string[];
  };
  technicalRiskRegister: {
    id: string;
    category: "SECURITY" | "PERFORMANCE" | "COMPLIANCE" | "OPERATIONAL";
    description: string;
    likelihood: "LOW" | "MEDIUM" | "HIGH";
    impact: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
    mitigationStrategy: string;
    residualRisk: "LOW" | "ACCEPTABLE";
  }[];
  developmentSequence: {
    stage: string;
    phases: {
      number: string;
      name: string;
      focus: string;
      status: "DONE" | "IN_PROGRESS" | "SCHEDULED";
    }[];
  }[];
  migrationStrategy: {
    schemaStrategy: string;
    dualWriteActive: boolean;
    rollbackPlan: string;
    auditVerification: string;
  };
}

export function generateSystemInspectionReport(): SystemInspectionReport {
  return {
    generatedAt: new Date().toISOString(),
    applicationName: "Innovista Fabriconix Enterprise Architecture",
    environment: "Node.js 22 / React 19 / Express / Vite",
    featureInventory: [
      {
        domain: "Identity & Access (Phases 004 & 005)",
        features: [
          {
            name: "Unified Auth & Session Revocation",
            code: "AUTH_UNIFIED",
            status: "ACTIVE",
            endpoints: ["/api/v1/auth/register", "/api/v1/auth/login", "/api/v1/auth/sessions"],
            databaseEntities: ["users", "user_sessions", "security_challenges"],
            description: "Role-based authentication with device auditing, session tokens, and revocation.",
          },
          {
            name: "Granular Permission Matrix",
            code: "AUTH_RBAC",
            status: "ACTIVE",
            endpoints: ["/api/v1/permissions/matrix", "/api/v1/permissions/roles"],
            databaseEntities: ["roles", "permissions", "role_permissions", "access_scopes"],
            description: "Action-level verbs (View, Create, Update, Approve, Override) across 13 business domains.",
          },
        ],
      },
      {
        domain: "Governance & Approvals (Phase 002 & Section 3.6)",
        features: [
          {
            name: "Dynamic Business Configuration Engine",
            code: "GOV_BIZ_CONFIG",
            status: "ACTIVE",
            endpoints: ["/api/v1/governance/business-models", "/api/v1/governance/feature-flags"],
            databaseEntities: ["business_models", "system_settings", "feature_flags", "configuration_versions"],
            description: "Runtime activation of retail, wholesale, B2B, preorders without code redeployment.",
          },
          {
            name: "Secondary Administrative Approvals",
            code: "GOV_APPROVAL_QUEUE",
            status: "ACTIVE",
            endpoints: ["/api/v1/approvals/requests", "/api/v1/approvals/:id/decide"],
            databaseEntities: ["approval_rules", "approval_requests"],
            description: "Four-eyes principle gating high-risk actions (refunds, bank account modifications, price overrides).",
          },
        ],
      },
      {
        domain: "Infrastructure & Security (Section 3.5)",
        features: [
          {
            name: "Web Application Firewall & Anti-DDoS",
            code: "SEC_WAF",
            status: "ACTIVE",
            endpoints: ["/api/v1/security/incidents", "/api/v1/security/waf-status"],
            databaseEntities: ["security_incidents", "audit_logs"],
            description: "SQLi, XSS, Path Traversal, Bot shielding, and sliding-window rate limiters.",
          },
          {
            name: "Document Vault & Private Storage",
            code: "SEC_DOC_VAULT",
            status: "ACTIVE",
            endpoints: ["/api/v1/documents", "/api/v1/documents/:id/download"],
            databaseEntities: ["vault_documents"],
            description: "Secure storage separating public showroom media from private customer blueprints & warranties.",
          },
        ],
      },
    ],
    missingFunctionalityRegister: [
      {
        id: "MISS-001",
        title: "Secondary Approval for High-Risk Overrides",
        phase: "Phase 002 & 3.6",
        impact: "HIGH",
        priority: "P0",
        description: "Implemented via approval_rules & approval_requests engine.",
        status: "IMPLEMENTED",
      },
      {
        id: "MISS-002",
        title: "Customer Privacy & Consent Lifecycle",
        phase: "Phase 008",
        impact: "HIGH",
        priority: "P0",
        description: "Implemented via customer_consents and GDPR data request queue.",
        status: "IMPLEMENTED",
      },
      {
        id: "MISS-003",
        title: "Centralized Document Vault with Private Access",
        phase: "Phase 009",
        impact: "MEDIUM",
        priority: "P1",
        description: "Implemented via vault_documents with SHA-256 integrity checks.",
        status: "IMPLEMENTED",
      },
    ],
    architectureSummary: {
      runtime: "Node.js 22 LTS (Alpine/Debian Slim)",
      framework: "Express.js 5 API + Vite 7 React 19 Frontend",
      databaseStrategy: "Drizzle ORM over PostgreSQL with synchronous in-memory store fallback",
      securityLayers: [
        "Web Application Firewall (WAF) regex inspection",
        "Sliding-window IP rate limiting & burst protection",
        "Anti-OCR Math/SVG CAPTCHA with Proof-of-Work",
        "Two-person administrative approval controls",
        "Strict CSP, HSTS, X-Content-Type-Options, Referrer-Policy",
      ],
      communicationProtocols: ["HTTPS/TLS 1.3", "WSS (WebSocket HMR disabled in prod)", "RESTful JSON"],
    },
    technicalRiskRegister: [
      {
        id: "RISK-01",
        category: "SECURITY",
        description: "High-value financial refunds or price changes performed unilaterally.",
        likelihood: "MEDIUM",
        impact: "CRITICAL",
        mitigationStrategy: "Mandatory secondary approval (Section 3.6) with cryptographic audit logging.",
        residualRisk: "LOW",
      },
      {
        id: "RISK-02",
        category: "OPERATIONAL",
        description: "Database downtime or cold container restarts wiping state.",
        likelihood: "LOW",
        impact: "HIGH",
        mitigationStrategy: "Resilient memory fallback store + encrypted JSON state snapshots and export/restore testing.",
        residualRisk: "ACCEPTABLE",
      },
      {
        id: "RISK-03",
        category: "COMPLIANCE",
        description: "Customer personal data retention without explicit consent tracking.",
        likelihood: "LOW",
        impact: "HIGH",
        mitigationStrategy: "Phase 008 Consent Engine with immutable consent version history and data erasure queues.",
        residualRisk: "LOW",
      },
    ],
    developmentSequence: [
      {
        stage: "Stage A — System Foundation (Phases 001 - 010)",
        phases: [
          { number: "001", name: "Existing System Inspection", focus: "Architecture & Risk Analysis", status: "DONE" },
          { number: "002", name: "Business Configuration Engine", focus: "Dynamic Business Models & Flags", status: "DONE" },
          { number: "003", name: "Secure Database Architecture", focus: "Domain-partitioned Schemas", status: "DONE" },
          { number: "004", name: "Secure Authentication & Identity", focus: "Unified Session & Token Management", status: "DONE" },
          { number: "005", name: "Advanced Permission Architecture", focus: "Verb-based RBAC Matrix", status: "DONE" },
          { number: "006", name: "Audit Trail Engine", focus: "Tamper-evident Event Hashes", status: "DONE" },
          { number: "007", name: "Administration Portal", focus: "Executive Control Center", status: "DONE" },
          { number: "008", name: "Customer Consent & Privacy", focus: "GDPR Consent & Erasure", status: "DONE" },
          { number: "009", name: "File & Document Architecture", focus: "Public/Private Vault", status: "DONE" },
          { number: "010", name: "Application Design System", focus: "Accessible Component Library", status: "DONE" },
        ],
      },
    ],
    migrationStrategy: {
      schemaStrategy: "Additive non-breaking schema migrations with runtime compatibility checks.",
      dualWriteActive: true,
      rollbackPlan: "Automatic version snapshot rollback in governance engine without server restart.",
      auditVerification: "SHA-256 hash chains across critical security events.",
    },
  };
}

// ============================================================================
// 2. PHASE 002: BUSINESS CONFIGURATION ENGINE
// ============================================================================
export type BusinessModelCategory =
  | "RETAIL"
  | "WHOLESALE"
  | "B2B"
  | "CUSTOM"
  | "READY_STOCK"
  | "PREORDER"
  | "SUPPLIER_BACKED"
  | "SERVICE"
  | "INSTALLMENTS"
  | "DEPOSIT"
  | "QUOTATION"
  | "PROMOTIONAL"
  | "COMMISSION";

export interface BusinessModel {
  id: number;
  code: string;
  name: string;
  category: BusinessModelCategory;
  isActive: boolean;
  description: string;
  minOrderValue: number;
  depositPercentDefault: number;
  allowedPaymentPlans: string[];
  discountTierMax: number;
  requiresSecondaryApproval: boolean;
  approvalThreshold: number;
  configuration: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export const DEFAULT_BUSINESS_MODELS: BusinessModel[] = [
  {
    id: 1,
    code: "RETAIL_SHOWROOM",
    name: "Retail Showroom & Online Store",
    category: "RETAIL",
    isActive: true,
    description: "Direct-to-consumer sales for standard architectural aluminum & furniture designs.",
    minOrderValue: 50,
    depositPercentDefault: 100,
    allowedPaymentPlans: ["FULL", "ADVANCE_50"],
    discountTierMax: 10,
    requiresSecondaryApproval: false,
    approvalThreshold: 5000,
    configuration: { taxInclusive: true, currency: "USD", allowCoupons: true },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 2,
    code: "WHOLESALE_BULK",
    name: "Wholesale Bulk Supply",
    category: "WHOLESALE",
    isActive: true,
    description: "Volume-discounted supply for contractors and hardware distributors.",
    minOrderValue: 5000,
    depositPercentDefault: 50,
    allowedPaymentPlans: ["ADVANCE_50", "ADVANCE_30", "TRADE_NET30"],
    discountTierMax: 25,
    requiresSecondaryApproval: true,
    approvalThreshold: 20000,
    configuration: { minimumUnits: 10, tieredPricing: true },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 3,
    code: "B2B_CONTRACTOR",
    name: "B2B Contractor Trade Program",
    category: "B2B",
    isActive: true,
    description: "Approved builders, architects, and interior designers with trade credit accounts.",
    minOrderValue: 2000,
    depositPercentDefault: 30,
    allowedPaymentPlans: ["ADVANCE_30", "TRADE_NET30"],
    discountTierMax: 20,
    requiresSecondaryApproval: true,
    approvalThreshold: 15000,
    configuration: { verifiedTaxIdRequired: true, netDays: 30 },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 4,
    code: "CUSTOM_FABRICATION",
    name: "Bespoke Architectural Fabrication",
    category: "CUSTOM",
    isActive: true,
    description: "Custom doors, curtain walls, louvers, and bespoke furniture built to specification.",
    minOrderValue: 1500,
    depositPercentDefault: 50,
    allowedPaymentPlans: ["ADVANCE_50", "ADVANCE_30"],
    discountTierMax: 15,
    requiresSecondaryApproval: true,
    approvalThreshold: 10000,
    configuration: { cadReviewRequired: true, siteMeasurementRequired: true },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 5,
    code: "READY_STOCK",
    name: "Ready-Stock Fast Dispatch",
    category: "READY_STOCK",
    isActive: true,
    description: "In-stock luxury chairs, tables, and standard partition panels ready for immediate dispatch.",
    minOrderValue: 100,
    depositPercentDefault: 100,
    allowedPaymentPlans: ["FULL"],
    discountTierMax: 12,
    requiresSecondaryApproval: false,
    approvalThreshold: 3000,
    configuration: { leadDays: 2, sameDayOption: true },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 6,
    code: "PREORDER_ARCHITECTURAL",
    name: "Preorder & Project Manufacturing",
    category: "PREORDER",
    isActive: true,
    description: "Advance booking for upcoming production runs and imported specialized alloys.",
    minOrderValue: 3000,
    depositPercentDefault: 30,
    allowedPaymentPlans: ["ADVANCE_30", "ADVANCE_50"],
    discountTierMax: 18,
    requiresSecondaryApproval: false,
    approvalThreshold: 12000,
    configuration: { manufacturingLeadWeeks: 6 },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 7,
    code: "SUPPLIER_BACKED",
    name: "Supplier-Backed Fulfillment",
    category: "SUPPLIER_BACKED",
    isActive: true,
    description: "Drop-shipped or vendor-managed specialized hardware and glazing products.",
    minOrderValue: 500,
    depositPercentDefault: 100,
    allowedPaymentPlans: ["FULL", "ADVANCE_50"],
    discountTierMax: 10,
    requiresSecondaryApproval: true,
    approvalThreshold: 8000,
    configuration: { automatedPoGeneration: true },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 8,
    code: "SERVICE_MAINTENANCE",
    name: "Installation & Maintenance Services",
    category: "SERVICE",
    isActive: true,
    description: "Annual maintenance contracts, glazing restoration, hardware servicing and site fabrication.",
    minOrderValue: 150,
    depositPercentDefault: 50,
    allowedPaymentPlans: ["FULL", "ADVANCE_50"],
    discountTierMax: 10,
    requiresSecondaryApproval: false,
    approvalThreshold: 5000,
    configuration: { technicianDispatch: true },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 9,
    code: "QUOTATION_RFQ",
    name: "Architectural Quotation (RFQ)",
    category: "QUOTATION",
    isActive: true,
    description: "Custom estimates for multi-story residential and commercial facade projects.",
    minOrderValue: 0,
    depositPercentDefault: 0,
    allowedPaymentPlans: ["ADVANCE_50", "ADVANCE_30", "TRADE_NET30"],
    discountTierMax: 25,
    requiresSecondaryApproval: true,
    approvalThreshold: 25000,
    configuration: { boqUploadAllowed: true, expiresAfterDays: 30 },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 10,
    code: "PROMOTIONAL_FLASH",
    name: "Promotional & Seasonal Campaigns",
    category: "PROMOTIONAL",
    isActive: true,
    description: "Limited-time discounts, promotional bundles, and clearance specials.",
    minOrderValue: 100,
    depositPercentDefault: 100,
    allowedPaymentPlans: ["FULL"],
    discountTierMax: 30,
    requiresSecondaryApproval: true,
    approvalThreshold: 10000,
    configuration: { maxDiscountCapPercent: 35 },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

export interface SystemSetting {
  key: string;
  value: unknown;
  category: "SECURITY" | "COMMERCE" | "NOTIFICATIONS" | "COMPLIANCE" | "INTEGRATIONS";
  isPublic: boolean;
  description: string;
  updatedAt: string;
}

export interface FeatureFlag {
  key: string;
  name: string;
  isEnabled: boolean;
  rolloutPercentage: number;
  targetRoles: string[];
  description: string;
  updatedAt: string;
}

export interface ConfigurationVersion {
  id: number;
  versionNumber: string;
  authorEmail: string;
  changeSummary: string;
  snapshot: Record<string, unknown>;
  status: "ACTIVE" | "ARCHIVED" | "ROLLED_BACK";
  createdAt: string;
}

// ============================================================================
// 3. SECTION 3.6: ADMINISTRATIVE APPROVAL CONTROLS (FOUR-EYES PRINCIPLE)
// ============================================================================
export type ApprovalActionType =
  | "LARGE_REFUND"
  | "SUPPLIER_BANK_CHANGE"
  | "PRICE_OVERRIDE"
  | "FINANCIAL_CORRECTION"
  | "STAFF_PERMISSION_CHANGE"
  | "MARKETING_CAMPAIGN"
  | "SENSITIVE_DATA_EXPORT"
  | "INVENTORY_WRITE_OFF"
  | "WARRANTY_EXCEPTION";

export interface ApprovalRule {
  id: number;
  actionType: ApprovalActionType;
  title: string;
  thresholdAmount: number;
  requiredApproverRoles: string[];
  minApproverLevel: number;
  autoExpireHours: number;
  isActive: boolean;
  description: string;
}

export const DEFAULT_APPROVAL_RULES: ApprovalRule[] = [
  {
    id: 1,
    actionType: "LARGE_REFUND",
    title: "Large Customer Refund Approval",
    thresholdAmount: 500,
    requiredApproverRoles: ["admin", "super_admin", "financial_controller"],
    minApproverLevel: 2,
    autoExpireHours: 48,
    isActive: true,
    description: "Refunds exceeding $500 require secondary approval from finance or senior administration.",
  },
  {
    id: 2,
    actionType: "SUPPLIER_BANK_CHANGE",
    title: "Supplier Bank Account Modification",
    thresholdAmount: 0,
    requiredApproverRoles: ["admin", "super_admin"],
    minApproverLevel: 3,
    autoExpireHours: 72,
    isActive: true,
    description: "Any alteration of supplier payout banking information requires secondary verification to prevent fraud.",
  },
  {
    id: 3,
    actionType: "PRICE_OVERRIDE",
    title: "Significant Price or Discount Override",
    thresholdAmount: 1000,
    requiredApproverRoles: ["admin", "sales_director"],
    minApproverLevel: 2,
    autoExpireHours: 24,
    isActive: true,
    description: "Price discounts exceeding 20% or $1,000 off standard retail require commercial approval.",
  },
  {
    id: 4,
    actionType: "FINANCIAL_CORRECTION",
    title: "Financial Ledger Correction",
    thresholdAmount: 100,
    requiredApproverRoles: ["admin", "financial_controller"],
    minApproverLevel: 3,
    autoExpireHours: 48,
    isActive: true,
    description: "Manual adjustments to order balances, paid totals, or journal items require financial secondary review.",
  },
  {
    id: 5,
    actionType: "STAFF_PERMISSION_CHANGE",
    title: "Staff Permission & Role Elevation",
    thresholdAmount: 0,
    requiredApproverRoles: ["super_admin", "admin"],
    minApproverLevel: 3,
    autoExpireHours: 24,
    isActive: true,
    description: "Promoting staff members to administrator or granting high-risk overrides requires secondary sign-off.",
  },
  {
    id: 6,
    actionType: "MARKETING_CAMPAIGN",
    title: "High-Budget Marketing Campaign Launch",
    thresholdAmount: 2000,
    requiredApproverRoles: ["admin", "executive_admin"],
    minApproverLevel: 2,
    autoExpireHours: 72,
    isActive: true,
    description: "Marketing campaigns exceeding $2,000 budget or broadcast blasts require executive approval.",
  },
  {
    id: 7,
    actionType: "SENSITIVE_DATA_EXPORT",
    title: "Bulk Sensitive Customer Data Export",
    thresholdAmount: 50,
    requiredApproverRoles: ["admin", "super_admin"],
    minApproverLevel: 3,
    autoExpireHours: 12,
    isActive: true,
    description: "Exporting raw customer transaction records, PII, or security logs requires secondary approval.",
  },
  {
    id: 8,
    actionType: "INVENTORY_WRITE_OFF",
    title: "Inventory Stock Write-Off / Scrappage",
    thresholdAmount: 400,
    requiredApproverRoles: ["admin", "procurement_manager"],
    minApproverLevel: 2,
    autoExpireHours: 48,
    isActive: true,
    description: "Writing off damaged glass, miscut aluminum profiles, or lost stock exceeding $400 requires review.",
  },
  {
    id: 9,
    actionType: "WARRANTY_EXCEPTION",
    title: "Out-of-Scope Warranty Coverage Exception",
    thresholdAmount: 250,
    requiredApproverRoles: ["admin", "support_lead"],
    minApproverLevel: 2,
    autoExpireHours: 48,
    isActive: true,
    description: "Granting warranty repair or replacements on expired or non-covered items requires manager consent.",
  },
];

export type ApprovalStatus = "PENDING_APPROVAL" | "APPROVED" | "REJECTED" | "CANCELLED";

export interface ApprovalRequest {
  id: number;
  requestNumber: string;
  actionType: ApprovalActionType;
  title: string;
  requestedByUserId: number;
  requestedByEmail: string;
  status: ApprovalStatus;
  thresholdAmount: number;
  payload: Record<string, unknown>;
  businessReason: string;
  targetEntityId: string;
  targetEntityType: string;
  approvedByUserId?: number | null;
  approvedByEmail?: string | null;
  approvalComment?: string | null;
  rejectionReason?: string | null;
  decisionAt?: string | null;
  expiresAt: string;
  createdAt: string;
}

// ============================================================================
// 4. PHASE 005: ADVANCED PERMISSIONS ARCHITECTURE
// ============================================================================
export type PermissionModule =
  | "IDENTITY"
  | "CATALOGUE"
  | "COMMERCE"
  | "FINANCE"
  | "INVENTORY"
  | "PROCUREMENT"
  | "PRODUCTION"
  | "LOGISTICS"
  | "SERVICE"
  | "MARKETING"
  | "CRM"
  | "GOVERNANCE"
  | "AUDIT";

export type PermissionVerb =
  | "VIEW"
  | "CREATE"
  | "UPDATE"
  | "ARCHIVE"
  | "APPROVE"
  | "REJECT"
  | "PUBLISH"
  | "REFUND"
  | "EXPORT"
  | "ASSIGN"
  | "OVERRIDE";

export interface PermissionItem {
  id: number;
  code: string;
  module: PermissionModule;
  verb: PermissionVerb;
  name: string;
  description: string;
}

export interface RoleItem {
  id: number;
  code: string;
  name: string;
  description: string;
  isSystem: boolean;
  priority: number;
  permissions: string[]; // Permission codes
}

export const SYSTEM_ROLES: RoleItem[] = [
  {
    id: 1,
    code: "super_admin",
    name: "Super Administrator",
    description: "Unrestricted access across all domains with secondary approval signing authority.",
    isSystem: true,
    priority: 100,
    permissions: [
      "IDENTITY:*",
      "CATALOGUE:*",
      "COMMERCE:*",
      "FINANCE:*",
      "INVENTORY:*",
      "PROCUREMENT:*",
      "PRODUCTION:*",
      "LOGISTICS:*",
      "SERVICE:*",
      "MARKETING:*",
      "CRM:*",
      "GOVERNANCE:*",
      "AUDIT:*",
    ],
  },
  {
    id: 2,
    code: "admin",
    name: "Operations Administrator",
    description: "Manages catalog, orders, customers, and staff with secondary approval for routine actions.",
    isSystem: true,
    priority: 80,
    permissions: [
      "CATALOGUE:*",
      "COMMERCE:*",
      "FINANCE:VIEW",
      "FINANCE:CREATE",
      "FINANCE:UPDATE",
      "FINANCE:APPROVE",
      "INVENTORY:*",
      "PROCUREMENT:*",
      "PRODUCTION:*",
      "LOGISTICS:*",
      "SERVICE:*",
      "MARKETING:*",
      "CRM:*",
      "GOVERNANCE:VIEW",
      "AUDIT:VIEW",
    ],
  },
  {
    id: 3,
    code: "financial_controller",
    name: "Financial Controller",
    description: "Oversees payments, order transactions, refunds, and approves financial adjustments.",
    isSystem: true,
    priority: 75,
    permissions: [
      "COMMERCE:VIEW",
      "FINANCE:*",
      "INVENTORY:VIEW",
      "PROCUREMENT:VIEW",
      "GOVERNANCE:APPROVE",
      "AUDIT:VIEW",
      "AUDIT:EXPORT",
    ],
  },
  {
    id: 4,
    code: "product_manager",
    name: "Product Manager",
    description: "Manages product catalog items, 3D/hero product hotspots, finishes, and showroom landing presentation.",
    isSystem: true,
    priority: 65,
    permissions: [
      "CATALOGUE:*",
      "INVENTORY:*",
      "COMMERCE:VIEW",
      "MARKETING:VIEW",
      "MARKETING:UPDATE",
    ],
  },
  {
    id: 5,
    code: "catalogue_manager",
    name: "Catalogue Manager",
    description: "Manages curated product catalogue entries, category layouts, hero slideshows, hotspots, and typography themes.",
    isSystem: true,
    priority: 60,
    permissions: [
      "CATALOGUE:*",
      "MARKETING:VIEW",
      "MARKETING:CREATE",
      "MARKETING:UPDATE",
      "MARKETING:PUBLISH",
    ],
  },
  {
    id: 6,
    code: "advertising_manager",
    name: "Advertising Manager",
    description: "Manages top navbar promotional ribbons, free delivery & service banners, page popups, and campaign placements.",
    isSystem: true,
    priority: 55,
    permissions: [
      "MARKETING:*",
      "COMMERCE:VIEW",
      "CATALOGUE:VIEW",
    ],
  },
  {
    id: 7,
    code: "staff",
    name: "Showroom & Customer Staff",
    description: "Standard staff role for creating orders, servicing customer inquiries and updating inventory.",
    isSystem: true,
    priority: 40,
    permissions: [
      "CATALOGUE:VIEW",
      "CATALOGUE:CREATE",
      "CATALOGUE:UPDATE",
      "COMMERCE:VIEW",
      "COMMERCE:CREATE",
      "INVENTORY:VIEW",
      "CRM:VIEW",
      "CRM:CREATE",
      "CRM:UPDATE",
      "SERVICE:VIEW",
      "SERVICE:CREATE",
    ],
  },
  {
    id: 7,
    code: "customer",
    name: "Verified Customer / Trade Client",
    description: "Authenticated client portal access with privacy preferences and personal order histories.",
    isSystem: true,
    priority: 10,
    permissions: [
      "CATALOGUE:VIEW",
      "COMMERCE:VIEW",
      "COMMERCE:CREATE",
      "CRM:VIEW",
      "SERVICE:VIEW",
      "SERVICE:CREATE",
    ],
  },
];

// ============================================================================
// 5. PHASE 008: CUSTOMER CONSENT & PRIVACY (GDPR / CCPA)
// ============================================================================
export type ConsentType =
  | "TERMS_OF_SERVICE"
  | "PRIVACY_POLICY"
  | "MARKETING_EMAIL"
  | "MARKETING_SMS"
  | "COOKIES_ANALYTICS"
  | "THIRD_PARTY_SHARING";

export interface CustomerConsentRecord {
  id: number;
  userId: number;
  userEmail: string;
  consentType: ConsentType;
  isGranted: boolean;
  versionNumber: string;
  ipAddress: string;
  userAgent: string;
  grantedAt?: string | null;
  revokedAt?: string | null;
}

export type PrivacyRequestType = "DATA_EXPORT" | "DATA_ERASURE" | "RESTRICT_PROCESSING" | "RECTIFICATION";

export interface PrivacyRequestRecord {
  id: number;
  requestNumber: string;
  userId: number;
  userEmail: string;
  requestType: PrivacyRequestType;
  status: "PENDING" | "IN_REVIEW" | "COMPLETED" | "REJECTED";
  reason?: string;
  requestedAt: string;
  completedAt?: string | null;
  responseNotes?: string;
  downloadToken?: string | null;
}

export interface CommunicationPreferences {
  userId: number;
  emailMarketing: boolean;
  smsMarketing: boolean;
  whatsappUpdates: boolean;
  orderUpdatesOnly: boolean;
  updatedAt: string;
}

// ============================================================================
// 6. PHASE 009: FILE AND DOCUMENT VAULT
// ============================================================================
export type VaultDocumentCategory =
  | "PRODUCT_IMAGE"
  | "WARRANTY_DOCUMENT"
  | "CUSTOMER_INVOICE"
  | "DESIGN_DRAWING"
  | "PAYMENT_EVIDENCE"
  | "SUPPLIER_DOCUMENT"
  | "INSPECTION_PHOTO";

export type VaultVisibility = "PUBLIC" | "PRIVATE_CUSTOMER" | "PRIVATE_ADMIN";

export interface VaultDocument {
  id: number;
  documentNumber: string;
  title: string;
  documentCategory: VaultDocumentCategory;
  visibility: VaultVisibility;
  fileUrl: string;
  storageKey: string;
  originalFilename: string;
  mimeType: string;
  fileSizeBytes: number;
  checksumSha256: string;
  uploadedByUserId?: number | null;
  relatedEntityType?: string | null;
  relatedEntityId?: string | null;
  tags: string[];
  createdAt: string;
}

// ============================================================================
// 7. SECTION 3.5: INFRASTRUCTURE PROTECTION & INCIDENT MANAGEMENT
// ============================================================================
export type SecurityIncidentSeverity = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export type SecurityIncidentType =
  | "WAF_BLOCKED_ATTACK"
  | "BRUTE_FORCE"
  | "UNAUTHORIZED_ACCESS"
  | "TAMPER_ATTEMPT"
  | "SUSPICIOUS_UPLOAD"
  | "SYSTEM_ANOMALY"
  | "DDoS_BURST";

export interface SecurityIncident {
  id: number;
  incidentNumber: string;
  title: string;
  severity: SecurityIncidentSeverity;
  incidentType: SecurityIncidentType;
  status: "OPEN" | "INVESTIGATING" | "MITIGATED" | "RESOLVED" | "FALSE_POSITIVE";
  description: string;
  attackerIp: string;
  userAgent: string;
  affectedResources: string[];
  assignedToEmail?: string | null;
  resolutionNotes?: string | null;
  createdAt: string;
  resolvedAt?: string | null;
}

export interface DependencyMonitoringReport {
  lastScannedAt: string;
  totalDependencies: number;
  healthyCount: number;
  outdatedCount: number;
  vulnerabilityAlerts: {
    package: string;
    installedVersion: string;
    severity: "LOW" | "MODERATE" | "HIGH" | "CRITICAL";
    cveId: string;
    description: string;
    recommendation: string;
  }[];
  engineVersion: string;
  complianceState: "PASS" | "NEEDS_UPDATE";
}
