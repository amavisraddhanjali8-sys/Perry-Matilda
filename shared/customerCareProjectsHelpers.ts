import { z } from "zod";

// ============================================================================
// CUSTOMER SELF-SERVICE, CLAIMS, REFUNDS, CALLBACKS & PROJECT TRACKING HELPERS
// Zero invented policy deadlines, prices, refund approvals, or channel claims.
// All monetary amounts for this module are stored as integer minor units
// (e.g., cents / paisa) alongside an explicit ISO currency code.
// ============================================================================

export type SelfServiceCaseType =
  | "COMPLAINT"
  | "SERVICE_ISSUE"
  | "WARRANTY_CLAIM"
  | "RETURN_REQUEST"
  | "TAKE_BACK_REQUEST"
  | "REPLACEMENT_REQUEST";

export const SELF_SERVICE_CASE_TYPES: SelfServiceCaseType[] = [
  "COMPLAINT",
  "SERVICE_ISSUE",
  "WARRANTY_CLAIM",
  "RETURN_REQUEST",
  "TAKE_BACK_REQUEST",
  "REPLACEMENT_REQUEST",
];

export const SELF_SERVICE_CASE_LABELS: Record<SelfServiceCaseType, string> = {
  COMPLAINT: "Complaint",
  SERVICE_ISSUE: "Service issue",
  WARRANTY_CLAIM: "Warranty claim",
  RETURN_REQUEST: "Return request",
  TAKE_BACK_REQUEST: "Take-back request",
  REPLACEMENT_REQUEST: "Replacement request",
};

export type SelfServiceCaseStatus =
  | "SUBMITTED"
  | "UNDER_REVIEW"
  | "AWAITING_INFO"
  | "APPROVED"
  | "REJECTED"
  | "RESOLVED"
  | "CLOSED";

export const SELF_SERVICE_CASE_STATUSES: SelfServiceCaseStatus[] = [
  "SUBMITTED",
  "UNDER_REVIEW",
  "AWAITING_INFO",
  "APPROVED",
  "REJECTED",
  "RESOLVED",
  "CLOSED",
];

// Strictly distinct refund lifecycle states (never collapsed, never auto-approved)
export type RefundLifecycleStatus =
  | "NONE"
  | "REQUESTED"
  | "APPROVED"
  | "GATEWAY_PROCESSED"
  | "RECEIVED"
  | "REJECTED";

export const REFUND_LIFECYCLE_STATUSES: RefundLifecycleStatus[] = [
  "NONE",
  "REQUESTED",
  "APPROVED",
  "GATEWAY_PROCESSED",
  "RECEIVED",
  "REJECTED",
];

export const REFUND_STATE_LABELS: Record<RefundLifecycleStatus, string> = {
  NONE: "No refund requested",
  REQUESTED: "Refund requested",
  APPROVED: "Approved by staff",
  GATEWAY_PROCESSED: "Gateway processed",
  RECEIVED: "Received by customer",
  REJECTED: "Refund declined",
};

// Allowed staff-only refund state transitions
export const ALLOWED_REFUND_TRANSITIONS: Record<RefundLifecycleStatus, RefundLifecycleStatus[]> = {
  NONE: ["REQUESTED"],
  REQUESTED: ["APPROVED", "REJECTED"],
  APPROVED: ["GATEWAY_PROCESSED", "REJECTED"],
  GATEWAY_PROCESSED: ["RECEIVED"],
  RECEIVED: [],
  REJECTED: [],
};

export type CallbackStatus = "REQUESTED" | "SCHEDULED" | "COMPLETED" | "CANCELLED";
export type ContactChannel = "email" | "phone" | "sms" | "whatsapp";

export interface ChannelAvailabilityItem {
  channel: ContactChannel;
  label: string;
  configured: boolean;
  note: string;
}

export interface InstallmentConfigStatus {
  liveProviderConfigured: boolean;
  mode: "REFERRAL_INQUIRY_ONLY" | "LIVE_PROVIDER";
  providerName: string;
  notice: string;
}

export interface ConfiguredPolicyRule {
  caseType: SelfServiceCaseType;
  label: string;
  autoApproveAllowed: false;
  configuredWindowDays: number | null;
  eligibilitySummary: string;
  reviewStepSummary: string;
  policySource: string;
}

export const CONFIGURED_SELF_SERVICE_POLICIES: ConfiguredPolicyRule[] = [
  {
    caseType: "COMPLAINT",
    label: "Complaint",
    autoApproveAllowed: false,
    configuredWindowDays: null,
    eligibilitySummary: "Any customer may submit a complaint about a product, order, delivery, or visit. Staff review every case manually.",
    reviewStepSummary: "A support coordinator reviews your notes and any attached evidence before issuing a written update.",
    policySource: "Standard review workflow (no automated approval)",
  },
  {
    caseType: "SERVICE_ISSUE",
    label: "Service issue",
    autoApproveAllowed: false,
    configuredWindowDays: null,
    eligibilitySummary: "Link an existing service request reference when possible so staff can review visit notes and checklists.",
    reviewStepSummary: "Operations reviews the visit record and confirms whether a follow-up visit or adjustment applies.",
    policySource: "Standard review workflow (no automated approval)",
  },
  {
    caseType: "WARRANTY_CLAIM",
    label: "Warranty claim",
    autoApproveAllowed: false,
    configuredWindowDays: null,
    eligibilitySummary: "Coverage depends strictly on the warranty certificate terms attached to the asset or order. Unregistered items require proof of purchase.",
    reviewStepSummary: "Staff inspect certificate terms, installation date, and evidence before recording a coverage decision.",
    policySource: "Warranty certificate terms only (no fixed period assumed here)",
  },
  {
    caseType: "RETURN_REQUEST",
    label: "Return request",
    autoApproveAllowed: false,
    configuredWindowDays: null,
    eligibilitySummary: "Return eligibility and any restocking conditions depend on the order terms and item condition. Custom or bespoke orders are reviewed individually.",
    reviewStepSummary: "Staff verify order eligibility and condition evidence before approving or declining a return.",
    policySource: "Order-specific return policy (no automatic eligibility window configured)",
  },
  {
    caseType: "TAKE_BACK_REQUEST",
    label: "Take-back request",
    autoApproveAllowed: false,
    configuredWindowDays: null,
    eligibilitySummary: "Take-back requests are reviewed based on item type, location, and current disposal or refurbishment capacity.",
    reviewStepSummary: "Operations confirms whether take-back is available and provides any applicable fee or next step.",
    policySource: "Manual capacity review",
  },
  {
    caseType: "REPLACEMENT_REQUEST",
    label: "Replacement request",
    autoApproveAllowed: false,
    configuredWindowDays: null,
    eligibilitySummary: "Replacements require staff verification of damage, defect, or warranty coverage plus actual stock availability.",
    reviewStepSummary: "Staff review evidence, check current inventory, and confirm the approved outcome before scheduling replacement.",
    policySource: "Manual verification & live stock check",
  },
];

export interface EvidenceMetadataItem {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  note: string;
  storageAvailable: boolean;
  recordedAt: string;
}

export interface CaseTimelineEvent {
  id: string;
  at: string;
  actorRole: string;
  label: string;
  detail: string;
}

export interface CustomerCareCaseRecord {
  id: number;
  referenceCode: string;
  userId: number | null;
  companyId: number | null;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  caseType: SelfServiceCaseType;
  linkedOrderRef: string;
  linkedProductRef: string;
  linkedServiceRequestRef: string;
  linkedAssetId: number | null;
  subject: string;
  description: string;
  status: SelfServiceCaseStatus;
  policySourceLabel: string;
  policyEligibilityNote: string;
  evidenceMetadata: EvidenceMetadataItem[];
  requestRefund: boolean;
  refundStatus: RefundLifecycleStatus;
  refundRequestedMinor: number;
  refundApprovedMinor: number;
  currency: string;
  refundGatewayRef: string;
  refundReceivedAt: string | null;
  staffReviewerEmail: string;
  evidenceReviewNote: string;
  decisionReason: string;
  approvedOutcome: string;
  requiredNextStep: string;
  customerUpdate: string;
  timeline: CaseTimelineEvent[];
  createdAt: string;
  updatedAt: string;
}

export interface CustomerCallbackRecord {
  id: number;
  callbackRef: string;
  userId: number | null;
  companyId: number | null;
  linkedType: "NONE" | "ORDER" | "SERVICE_REQUEST" | "PROJECT" | "CASE";
  linkedRef: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  preferredChannel: ContactChannel;
  preferredWindow: string;
  topic: string;
  consentGiven: boolean;
  status: CallbackStatus;
  staffNote: string;
  scheduledFor: string | null;
  createdAt: string;
  updatedAt: string;
}

export type CustomerProjectStatus =
  | "ACTIVE"
  | "AWAITING_APPROVAL"
  | "CHANGE_REQUESTED"
  | "APPROVED"
  | "COMPLETED"
  | "ON_HOLD";

export interface ProjectParticipant {
  name: string;
  email: string;
  role: string;
  organization: string;
}

export interface ProjectDrawingDoc {
  id: string;
  title: string;
  fileName: string;
  revisionLabel: string;
  mimeType: string;
  sizeBytes: number;
  storageAvailable: boolean;
  uploadedAt: string;
}

export interface ProjectBoqLineItem {
  id: string;
  category: string;
  itemCode: string;
  description: string;
  quantity: number;
  unit: string;
  unitPriceMinor: number;
  lineTotalMinor: number;
  note: string;
}

export interface CustomerProjectVersionRecord {
  id: number;
  projectId: number;
  versionNumber: number;
  title: string;
  notes: string;
  drawingDocs: ProjectDrawingDoc[];
  boqItems: ProjectBoqLineItem[];
  subtotalMinor: number;
  taxMinor: number;
  totalMinor: number;
  currency: string;
  status: "DRAFT" | "SHARED_FOR_REVIEW" | "APPROVED" | "SUPERSEDED" | "CHANGE_REQUESTED";
  approvedAt: string | null;
  approvedByUserId: number | null;
  approvedByEmail: string;
  createdByEmail: string;
  createdAt: string;
}

export type ChangeOrderStatus = "REQUESTED" | "UNDER_REVIEW" | "APPROVED" | "DECLINED";

export interface CustomerProjectChangeOrderRecord {
  id: number;
  projectId: number;
  baseVersionId: number | null;
  changeRef: string;
  title: string;
  reason: string;
  deltaMinor: number;
  currency: string;
  status: ChangeOrderStatus;
  requestedByRole: "CUSTOMER" | "STAFF";
  requestedByEmail: string;
  decidedByEmail: string;
  decisionNote: string;
  decidedAt: string | null;
  createdAt: string;
}

export type ProjectMilestoneKind = "MILESTONE" | "SITE_VISIT";
export type ProjectMilestoneStatus = "PLANNED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";

export interface CustomerProjectMilestoneRecord {
  id: number;
  projectId: number;
  kind: ProjectMilestoneKind;
  title: string;
  dueDate: string;
  status: ProjectMilestoneStatus;
  notes: string;
  recordedAt: string;
}

export type ProjectSnagStatus = "OPEN" | "IN_PROGRESS" | "RESOLVED" | "VERIFIED_CLOSED";

export interface CustomerProjectSnagRecord {
  id: number;
  projectId: number;
  snagRef: string;
  title: string;
  description: string;
  ownerName: string;
  dueDate: string;
  status: ProjectSnagStatus;
  resolutionNote: string;
  reportedByEmail: string;
  createdAt: string;
  updatedAt: string;
}

export interface CustomerProjectRecord {
  id: number;
  projectCode: string;
  title: string;
  summary: string;
  userId: number | null;
  companyId: number | null;
  ownerEmail: string;
  status: CustomerProjectStatus;
  currency: string;
  participants: ProjectParticipant[];
  currentVersionNumber: number;
  linkedAssetIds: number[];
  createdAt: string;
  updatedAt: string;
}

export interface CustomerProjectDetail {
  project: CustomerProjectRecord;
  versions: CustomerProjectVersionRecord[];
  changeOrders: CustomerProjectChangeOrderRecord[];
  milestones: CustomerProjectMilestoneRecord[];
  snags: CustomerProjectSnagRecord[];
  linkedAssets: EnrichedCustomerAssetRecord[];
  auditEvents: Array<{
    eventRef: string;
    action: string;
    summary: string;
    actorEmail: string;
    actorRole: string;
    createdAt: string;
  }>;
}

export interface EnrichedCustomerAssetRecord {
  id: number;
  productName: string;
  productId: string;
  variantLabel: string;
  serialNumber: string;
  modelLabel: string;
  orderCode: string;
  purchaseDate: string | null;
  installationDate: string | null;
  warrantyStatus: string;
  warrantyExpiryDate: string | null;
  warrantyTermsSummary: string;
  warrantyExpirySource: string;
  locationLabel: string;
  linkedServiceRequests: Array<{ referenceCode: string; serviceTitle: string; status: string; updatedAt: string }>;
  linkedCases: Array<{ referenceCode: string; caseType: SelfServiceCaseType; status: string; updatedAt: string }>;
}

export interface BenefitEligibilityResult {
  ruleId: string;
  code: string;
  title: string;
  benefitType: "VOUCHER" | "FREE_DELIVERY" | "PROMOTION";
  eligible: boolean;
  discountSummary: string;
  minSpendMinor: number;
  currency: string;
  validUntil: string | null;
  reasons: string[];
  source: string;
}

export interface PaymentDepositSummary {
  sourceType: "SERVICE_REQUEST" | "ORDER";
  referenceCode: string;
  currency: string;
  totalMinor: number;
  depositRequiredMinor: number | null;
  paidMinor: number;
  balanceDueMinor: number | null;
  paymentStatus: string;
  receiptStatus: string;
  verifiedAt: string | null;
  note: string;
}

// ============================================================================
// MINOR-UNIT MONEY HELPERS
// ============================================================================

const ZERO_DECIMAL_CURRENCIES = new Set(["JPY", "KRW", "VND"]);

export function getCurrencyExponent(currency = "LKR"): number {
  return ZERO_DECIMAL_CURRENCIES.has(String(currency || "LKR").toUpperCase()) ? 0 : 2;
}

export function majorToMinor(amountMajor: number, currency = "LKR"): number {
  const num = Number(amountMajor);
  if (!Number.isFinite(num)) return 0;
  const exp = getCurrencyExponent(currency);
  return Math.round(num * Math.pow(10, exp));
}

export function minorToMajor(amountMinor: number, currency = "LKR"): number {
  const num = Number(amountMinor);
  if (!Number.isFinite(num)) return 0;
  const exp = getCurrencyExponent(currency);
  return num / Math.pow(10, exp);
}

export function formatMinorMoney(amountMinor: number, currency = "LKR"): string {
  const code = String(currency || "LKR").toUpperCase();
  const exp = getCurrencyExponent(code);
  const major = minorToMajor(amountMinor, code);
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: code,
      minimumFractionDigits: exp,
      maximumFractionDigits: exp,
    }).format(major);
  } catch {
    return `${code} ${major.toFixed(exp)}`;
  }
}

export function computeBoqTotalsMinor(
  items: Array<{ quantity: number; unitPriceMinor: number }>,
  taxMinor = 0
): { lineTotals: number[]; subtotalMinor: number; taxMinor: number; totalMinor: number } {
  const lineTotals = items.map((item) => {
    const qty = Math.max(0, Number(item.quantity) || 0);
    const unit = Math.max(0, Math.round(Number(item.unitPriceMinor) || 0));
    return Math.round(qty * unit);
  });
  const subtotalMinor = lineTotals.reduce((acc, n) => acc + n, 0);
  const cleanTax = Math.max(0, Math.round(Number(taxMinor) || 0));
  return {
    lineTotals,
    subtotalMinor,
    taxMinor: cleanTax,
    totalMinor: subtotalMinor + cleanTax,
  };
}

// ============================================================================
// BENEFIT ELIGIBILITY EVALUATOR (strictly from active configured rules)
// ============================================================================

export function evaluateBenefitEligibility(params: {
  promotions: Array<{
    id: string;
    name: string;
    isActive: boolean;
    startDate?: string;
    endDate?: string;
    minOrderAmount?: number;
    discountType?: string;
    discountValue?: number;
    freeDelivery?: boolean;
  }>;
  coupons: Array<{
    code: string;
    description?: string;
    isActive: boolean;
    expiresAt?: string;
    minOrderAmount?: number;
    discountType?: string;
    discountValue?: number;
    usageLimit?: number;
    usedCount?: number;
  }>;
  referenceOrderTotalMinor: number;
  currency?: string;
  now?: Date;
}): BenefitEligibilityResult[] {
  const currency = String(params.currency || "LKR").toUpperCase();
  const nowMs = (params.now || new Date()).getTime();
  const results: BenefitEligibilityResult[] = [];

  for (const promo of params.promotions) {
    const reasons: string[] = [];
    let eligible = true;

    if (!promo.isActive) {
      eligible = false;
      reasons.push("This promotion is currently inactive.");
    }
    if (promo.startDate) {
      const startMs = Date.parse(promo.startDate);
      if (Number.isFinite(startMs) && nowMs < startMs) {
        eligible = false;
        reasons.push(`Not active until ${promo.startDate.slice(0, 10)}.`);
      }
    }
    if (promo.endDate) {
      const endMs = Date.parse(promo.endDate);
      if (Number.isFinite(endMs) && nowMs > endMs) {
        eligible = false;
        reasons.push(`Expired on ${promo.endDate.slice(0, 10)}.`);
      }
    }
    const minMinor = majorToMinor(Number(promo.minOrderAmount || 0), currency);
    if (minMinor > 0 && params.referenceOrderTotalMinor < minMinor) {
      eligible = false;
      reasons.push(
        `Requires minimum spend of ${formatMinorMoney(minMinor, currency)} (current reference total: ${formatMinorMoney(params.referenceOrderTotalMinor, currency)}).`
      );
    }
    if (eligible) {
      reasons.push("Active rule matched based on your verified order total and current date.");
    }

    const isFreeDelivery = Boolean(promo.freeDelivery) || String(promo.discountType || "").toUpperCase().includes("SHIPPING");
    const discountSummary = isFreeDelivery
      ? "Free delivery"
      : promo.discountType === "PERCENTAGE"
        ? `${Number(promo.discountValue || 0)}% off`
        : Number(promo.discountValue || 0) > 0
          ? `${formatMinorMoney(majorToMinor(Number(promo.discountValue || 0), currency), currency)} off`
          : "See configured rule details";

    results.push({
      ruleId: promo.id,
      code: "",
      title: promo.name,
      benefitType: isFreeDelivery ? "FREE_DELIVERY" : "PROMOTION",
      eligible,
      discountSummary,
      minSpendMinor: minMinor,
      currency,
      validUntil: promo.endDate || null,
      reasons,
      source: "Configured promotion rule",
    });
  }

  for (const coupon of params.coupons) {
    const reasons: string[] = [];
    let eligible = true;

    if (!coupon.isActive) {
      eligible = false;
      reasons.push("This voucher code is inactive.");
    }
    if (coupon.expiresAt) {
      const expMs = Date.parse(coupon.expiresAt);
      if (Number.isFinite(expMs) && nowMs > expMs) {
        eligible = false;
        reasons.push(`Voucher expired on ${coupon.expiresAt.slice(0, 10)}.`);
      }
    }
    if (
      typeof coupon.usageLimit === "number" &&
      coupon.usageLimit > 0 &&
      typeof coupon.usedCount === "number" &&
      coupon.usedCount >= coupon.usageLimit
    ) {
      eligible = false;
      reasons.push("Voucher usage limit has been reached.");
    }
    const minMinor = majorToMinor(Number(coupon.minOrderAmount || 0), currency);
    if (minMinor > 0 && params.referenceOrderTotalMinor < minMinor) {
      eligible = false;
      reasons.push(
        `Requires minimum order of ${formatMinorMoney(minMinor, currency)} (current reference total: ${formatMinorMoney(params.referenceOrderTotalMinor, currency)}).`
      );
    }
    if (eligible) {
      reasons.push("Active voucher rule criteria met. Final applicability is re-checked at checkout.");
    }

    const discountSummary =
      String(coupon.discountType || "").toUpperCase() === "PERCENTAGE"
        ? `${Number(coupon.discountValue || 0)}% off`
        : Number(coupon.discountValue || 0) > 0
          ? `${formatMinorMoney(majorToMinor(Number(coupon.discountValue || 0), currency), currency)} off`
          : "See voucher terms";

    results.push({
      ruleId: `coupon_${coupon.code}`,
      code: coupon.code,
      title: coupon.description || `Voucher ${coupon.code}`,
      benefitType: "VOUCHER",
      eligible,
      discountSummary,
      minSpendMinor: minMinor,
      currency,
      validUntil: coupon.expiresAt || null,
      reasons,
      source: "Configured voucher rule",
    });
  }

  return results;
}

// ============================================================================
// ZOD VALIDATION SCHEMAS
// ============================================================================

export const evidenceMetadataInputSchema = z.object({
  fileName: z.string().trim().min(1).max(160),
  mimeType: z.string().trim().max(100).optional().default("application/octet-stream"),
  sizeBytes: z.number().int().min(0).max(50_000_000).optional().default(0),
  note: z.string().trim().max(300).optional().default(""),
});

export const createSelfServiceCaseSchema = z.object({
  caseType: z.enum([
    "COMPLAINT",
    "SERVICE_ISSUE",
    "WARRANTY_CLAIM",
    "RETURN_REQUEST",
    "TAKE_BACK_REQUEST",
    "REPLACEMENT_REQUEST",
  ]),
  contactName: z.string().trim().min(2, "Please enter your name.").max(120),
  contactEmail: z.string().trim().email("Please enter a valid email address.").max(160),
  contactPhone: z.string().trim().max(40).optional().default(""),
  linkedOrderRef: z.string().trim().max(80).optional().default(""),
  linkedProductRef: z.string().trim().max(120).optional().default(""),
  linkedServiceRequestRef: z.string().trim().max(80).optional().default(""),
  linkedAssetId: z.number().int().positive().nullable().optional().default(null),
  subject: z.string().trim().min(4, "Please add a short subject.").max(160),
  description: z.string().trim().min(10, "Please describe the issue (at least 10 characters).").max(2500),
  requestRefund: z.boolean().optional().default(false),
  refundRequestedMinor: z.number().int().min(0).max(500_000_000).optional().default(0),
  currency: z.string().trim().length(3).optional().default("LKR"),
  evidenceMetadata: z.array(evidenceMetadataInputSchema).max(6).optional().default([]),
});

export const adminReviewSelfServiceCaseSchema = z.object({
  status: z.enum([
    "SUBMITTED",
    "UNDER_REVIEW",
    "AWAITING_INFO",
    "APPROVED",
    "REJECTED",
    "RESOLVED",
    "CLOSED",
  ]).optional(),
  evidenceReviewNote: z.string().trim().max(1500).optional(),
  decisionReason: z.string().trim().max(1500).optional(),
  approvedOutcome: z.string().trim().max(500).optional(),
  requiredNextStep: z.string().trim().max(500).optional(),
  customerUpdate: z.string().trim().max(1500).optional(),
  refundStatus: z.enum([
    "REQUESTED",
    "APPROVED",
    "GATEWAY_PROCESSED",
    "RECEIVED",
    "REJECTED",
  ]).optional(),
  refundApprovedMinor: z.number().int().min(0).max(500_000_000).optional(),
  refundGatewayRef: z.string().trim().max(120).optional(),
});

export const createCallbackRequestSchema = z.object({
  linkedType: z.enum(["NONE", "ORDER", "SERVICE_REQUEST", "PROJECT", "CASE"]).optional().default("NONE"),
  linkedRef: z.string().trim().max(80).optional().default(""),
  contactName: z.string().trim().min(2, "Please enter your name.").max(120),
  contactEmail: z.string().trim().email("Please enter a valid email address.").max(160),
  contactPhone: z.string().trim().min(6, "Please provide a callback phone number.").max(40),
  preferredChannel: z.enum(["email", "phone", "sms", "whatsapp"]).optional().default("phone"),
  preferredWindow: z.string().trim().min(3, "Please enter a preferred time window.").max(120),
  topic: z.string().trim().min(4, "Please briefly describe what you need help with.").max(400),
  consentGiven: z.literal(true, {
    message: "Please confirm we may contact you regarding this callback request.",
  }),
});

export const adminUpdateCallbackSchema = z.object({
  status: z.enum(["REQUESTED", "SCHEDULED", "COMPLETED", "CANCELLED"]),
  staffNote: z.string().trim().max(1000).optional().default(""),
  scheduledFor: z.string().trim().max(80).nullable().optional().default(null),
});

export const createCustomerProjectSchema = z.object({
  title: z.string().trim().min(3).max(160),
  summary: z.string().trim().min(5).max(1500),
  ownerEmail: z.string().trim().email("Enter the customer email for this project.").max(160),
  companyId: z.number().int().positive().nullable().optional().default(null),
  currency: z.string().trim().length(3).optional().default("LKR"),
  participants: z.array(
    z.object({
      name: z.string().trim().min(1).max(120),
      email: z.string().trim().email().max(160),
      role: z.string().trim().min(1).max(80),
      organization: z.string().trim().max(120).optional().default(""),
    })
  ).max(12).optional().default([]),
  linkedAssetIds: z.array(z.number().int().positive()).max(30).optional().default([]),
});

export const createProjectVersionSchema = z.object({
  title: z.string().trim().min(2).max(160),
  notes: z.string().trim().max(2000).optional().default(""),
  currency: z.string().trim().length(3).optional().default("LKR"),
  taxMinor: z.number().int().min(0).max(500_000_000).optional().default(0),
  drawingDocs: z.array(
    z.object({
      title: z.string().trim().min(1).max(160),
      fileName: z.string().trim().min(1).max(160),
      revisionLabel: z.string().trim().max(40).optional().default("Rev 1"),
      mimeType: z.string().trim().max(100).optional().default("application/pdf"),
      sizeBytes: z.number().int().min(0).max(50_000_000).optional().default(0),
    })
  ).max(15).optional().default([]),
  boqItems: z.array(
    z.object({
      category: z.string().trim().min(1).max(80),
      itemCode: z.string().trim().max(60).optional().default(""),
      description: z.string().trim().min(1).max(300),
      quantity: z.number().positive().max(100_000),
      unit: z.string().trim().max(30).optional().default("unit"),
      unitPriceMinor: z.number().int().min(0).max(500_000_000),
      note: z.string().trim().max(300).optional().default(""),
    })
  ).max(100).optional().default([]),
});

export const createProjectChangeOrderSchema = z.object({
  baseVersionId: z.number().int().positive().nullable().optional().default(null),
  title: z.string().trim().min(3).max(160),
  reason: z.string().trim().min(5).max(1500),
  deltaMinor: z.number().int().min(-500_000_000).max(500_000_000).optional().default(0),
  currency: z.string().trim().length(3).optional().default("LKR"),
});

export const decideProjectChangeOrderSchema = z.object({
  status: z.enum(["UNDER_REVIEW", "APPROVED", "DECLINED"]),
  decisionNote: z.string().trim().max(1000).optional().default(""),
});

export const createProjectMilestoneSchema = z.object({
  kind: z.enum(["MILESTONE", "SITE_VISIT"]).default("MILESTONE"),
  title: z.string().trim().min(2).max(160),
  dueDate: z.string().trim().max(40).optional().default(""),
  status: z.enum(["PLANNED", "IN_PROGRESS", "COMPLETED", "CANCELLED"]).optional().default("PLANNED"),
  notes: z.string().trim().max(1000).optional().default(""),
});

export const createProjectSnagSchema = z.object({
  title: z.string().trim().min(3).max(160),
  description: z.string().trim().min(5).max(1500),
  ownerName: z.string().trim().max(120).optional().default("Unassigned"),
  dueDate: z.string().trim().max(40).optional().default(""),
});

export const updateProjectSnagSchema = z.object({
  status: z.enum(["OPEN", "IN_PROGRESS", "RESOLVED", "VERIFIED_CLOSED"]).optional(),
  ownerName: z.string().trim().max(120).optional(),
  dueDate: z.string().trim().max(40).optional(),
  resolutionNote: z.string().trim().max(1000).optional(),
});
