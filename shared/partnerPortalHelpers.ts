import { z } from "zod";

// ============================================================================
// PARTNER OPERATIONS, COMMERCIAL REVIEW, ADMIN OPS & NON-SECRET PORTAL CONFIG
// - No auto-approvals anywhere (applications, quotes, offers, payments, jobs)
// - All monetary fields are integer minor units (*Minor) with explicit currency
// - Private internal notes never leak to customers or unapproved partners
// - Safe CSV export neutralizes spreadsheet formula prefixes
// ============================================================================

export type PartnerApplicationType = "TRADE_ACCOUNT" | "SUPPLIER" | "SERVICE_INSTALLER";
export type PartnerApplicationStatus =
  | "DRAFT"
  | "PENDING_REVIEW"
  | "CHANGES_REQUESTED"
  | "APPROVED"
  | "DECLINED";

export const PARTNER_TYPE_LABELS: Record<PartnerApplicationType, string> = {
  TRADE_ACCOUNT: "Trade account",
  SUPPLIER: "Supplier qualification",
  SERVICE_INSTALLER: "Service / installation partner",
};

export const PARTNER_STATUS_LABELS: Record<PartnerApplicationStatus, string> = {
  DRAFT: "Draft",
  PENDING_REVIEW: "Pending staff review",
  CHANGES_REQUESTED: "Changes requested",
  APPROVED: "Approved",
  DECLINED: "Declined",
};

export type PartnerAssignmentStatus =
  | "ASSIGNED"
  | "ACKNOWLEDGED"
  | "QUOTED"
  | "IN_PROGRESS"
  | "AWAITING_REVIEW"
  | "CLOSED";

export type CommercialItemType =
  | "SPONSORED_COLLECTION"
  | "PRIVATE_LABEL"
  | "NEGOTIATED_CLEARANCE"
  | "TRADE_PRICING"
  | "SUPPLIER_TERMS";

export type CommercialItemStatus =
  | "DRAFT"
  | "SUBMITTED"
  | "UNDER_REVIEW"
  | "CHANGES_REQUESTED"
  | "APPROVED"
  | "SCHEDULED"
  | "PUBLISHED"
  | "CLOSED"
  | "DECLINED";

export const COMMERCIAL_TYPE_LABELS: Record<CommercialItemType, string> = {
  SPONSORED_COLLECTION: "Sponsored supplier collection",
  PRIVATE_LABEL: "Private-label proposal",
  NEGOTIATED_CLEARANCE: "Negotiated clearance offer",
  TRADE_PRICING: "Trade pricing",
  SUPPLIER_TERMS: "Supplier terms",
};

export const COMMERCIAL_STATUS_LABELS: Record<CommercialItemStatus, string> = {
  DRAFT: "Draft",
  SUBMITTED: "Submitted for review",
  UNDER_REVIEW: "In staff review",
  CHANGES_REQUESTED: "Changes requested",
  APPROVED: "Approved (not live yet)",
  SCHEDULED: "Scheduled",
  PUBLISHED: "Published",
  CLOSED: "Closed",
  DECLINED: "Declined",
};

// Strict server-side commercial state transitions
export const ALLOWED_COMMERCIAL_TRANSITIONS: Record<CommercialItemStatus, CommercialItemStatus[]> = {
  DRAFT: ["SUBMITTED", "CLOSED"],
  SUBMITTED: ["UNDER_REVIEW", "CHANGES_REQUESTED", "APPROVED", "DECLINED"],
  UNDER_REVIEW: ["CHANGES_REQUESTED", "APPROVED", "DECLINED"],
  CHANGES_REQUESTED: ["SUBMITTED", "CLOSED"],
  APPROVED: ["SCHEDULED", "PUBLISHED", "CLOSED"],
  SCHEDULED: ["PUBLISHED", "CLOSED"],
  PUBLISHED: ["CLOSED"],
  CLOSED: [],
  DECLINED: ["CLOSED"],
};

export interface PartnerDocumentMeta {
  id: string;
  label: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  storageAvailable: boolean;
  recordedAt: string;
}

export interface PartnerApplicationRecord {
  id: number;
  applicationRef: string;
  applicationType: PartnerApplicationType;
  applicantUserId: number | null;
  companyId: number | null;
  companyName: string;
  registrationNumber: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  serviceAreas: string[];
  capabilities: string[];
  notes: string;
  documents: PartnerDocumentMeta[];
  status: PartnerApplicationStatus;
  reviewerEmail: string;
  reviewReason: string;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PartnerAvailabilityRecord {
  id: number;
  partnerUserId: number;
  companyId: number | null;
  dateIso: string;
  timeWindow: string;
  region: string;
  isAvailable: boolean;
  note: string;
  updatedAt: string;
}

export interface PartnerSampleRequestRecord {
  id: number;
  sampleRef: string;
  partnerUserId: number;
  companyId: number | null;
  productRef: string;
  quantity: number;
  deliveryAddress: string;
  purpose: string;
  status: "REQUESTED" | "UNDER_REVIEW" | "DISPATCHED" | "DECLINED";
  staffNote: string;
  createdAt: string;
  updatedAt: string;
}

export interface PartnerAssignmentRecord {
  id: number;
  assignmentRef: string;
  partnerUserId: number;
  partnerEmail: string;
  companyId: number | null;
  assignmentKind: "SERVICE_JOB" | "SUPPLIER_ORDER" | "QUOTE_REQUEST";
  linkedRef: string;
  poNumber: string;
  title: string;
  scopeSummary: string;
  scheduledDate: string;
  status: PartnerAssignmentStatus;
  currency: string;
  quoteAmountMinor: number | null;
  quoteNotes: string;
  quoteStatus: "NONE" | "SUBMITTED" | "UNDER_REVIEW" | "ACCEPTED" | "DECLINED";
  milestones: Array<{ id: string; label: string; status: "PENDING" | "IN_PROGRESS" | "DONE"; updatedAt: string }>;
  customerSafeUpdate: string;
  createdAt: string;
  updatedAt: string;
}

export interface CommercialReviewItemRecord {
  id: number;
  offerRef: string;
  itemType: CommercialItemType;
  submittedByUserId: number | null;
  submittedByEmail: string;
  companyId: number | null;
  supplierName: string;
  title: string;
  publicSummary: string;
  isSponsored: boolean;
  sponsorshipDisclosure: string;
  currency: string;
  priceMinor: number | null;
  moq: number | null;
  effectiveFrom: string;
  effectiveTo: string;
  status: CommercialItemStatus;
  internalNotes: string; // Stripped for non-staff reads!
  reviewerEmail: string;
  reviewReason: string;
  reviewedAt: string | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PublicCommercialOfferRecord {
  id: number;
  offerRef: string;
  itemType: CommercialItemType;
  supplierName: string;
  title: string;
  publicSummary: string;
  isSponsored: boolean;
  sponsorshipDisclosure: string;
  currency: string;
  priceMinor: number | null;
  moq: number | null;
  effectiveFrom: string;
  effectiveTo: string;
  status: "PUBLISHED";
  publishedAt: string | null;
}

export interface IntegrationReadinessItem {
  key: string;
  label: string;
  status: "CONFIGURED" | "NOT_CONFIGURED";
  summary: string;
  requiredEnvHint: string;
}

export interface NonSecretPortalSettings {
  serviceCategoriesNote: string;
  eligibilityRulesNote: string;
  supportedRegions: string[];
  workingHours: string;
  publicSupportNotice: string;
  notificationTemplates: Array<{ key: string; label: string; subject: string; body: string }>;
  updatedByEmail: string;
  updatedAt: string;
}

export const DEFAULT_NON_SECRET_SETTINGS: NonSecretPortalSettings = {
  serviceCategoriesNote: "Core home, trade, measurement, repair, assembly, restoration, removal, cleaning, relocation, and delivery coordination services.",
  eligibilityRulesNote: "All claims, warranties, returns, replacements, take-backs, refunds, and partner applications require manual staff review.",
  supportedRegions: ["Colombo", "Gampaha", "Kalutara", "Kandy", "Galle"],
  workingHours: "Mon–Sat, 08:30–18:00 (Asia/Colombo)",
  publicSupportNotice: "Submit requests online with your reference number. Staff updates appear inside your account.",
  notificationTemplates: [
    {
      key: "request_received",
      label: "Request received",
      subject: "We received your request {{reference}}",
      body: "Thank you. Your request {{reference}} is queued for staff review.",
    },
    {
      key: "decision_posted",
      label: "Review decision posted",
      subject: "Update available for {{reference}}",
      body: "A staff review update has been added to your account for {{reference}}.",
    },
  ],
  updatedByEmail: "system",
  updatedAt: new Date(0).toISOString(),
};

// ============================================================================
// SAFE CSV EXPORT HELPER (prevents spreadsheet formula injection)
// ============================================================================

export function escapeCsvCell(value: unknown): string {
  let str = value === null || value === undefined ? "" : String(value);
  // Neutralize formula execution in Excel / Sheets / LibreOffice
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  const needsQuotes = /[",\n\r]/.test(str);
  const escaped = str.replace(/"/g, '""');
  return needsQuotes ? `"${escaped}"` : escaped;
}

export function buildSafeCsv(headers: string[], rows: Array<Array<unknown>>): string {
  const lines = [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((row) => row.map(escapeCsvCell).join(",")),
  ];
  return lines.join("\r\n");
}

// ============================================================================
// ZOD VALIDATION SCHEMAS
// ============================================================================

export const partnerDocumentInputSchema = z.object({
  label: z.string().trim().min(1).max(120),
  fileName: z.string().trim().min(1).max(160),
  mimeType: z.string().trim().max(100).optional().default("application/pdf"),
  sizeBytes: z.number().int().min(0).max(50_000_000).optional().default(0),
});

export const createPartnerApplicationSchema = z.object({
  applicationType: z.enum(["TRADE_ACCOUNT", "SUPPLIER", "SERVICE_INSTALLER"]),
  companyName: z.string().trim().min(2, "Enter your company or business name.").max(160),
  registrationNumber: z.string().trim().max(80).optional().default(""),
  contactName: z.string().trim().min(2, "Enter a primary contact name.").max(120),
  contactEmail: z.string().trim().email("Enter a valid contact email.").max(160),
  contactPhone: z.string().trim().min(6, "Enter a contact phone number.").max(40),
  serviceAreas: z.array(z.string().trim().min(1).max(80)).max(20).optional().default([]),
  capabilities: z.array(z.string().trim().min(1).max(120)).max(25).optional().default([]),
  notes: z.string().trim().max(2000).optional().default(""),
  documents: z.array(partnerDocumentInputSchema).max(10).optional().default([]),
  submitNow: z.boolean().optional().default(true),
});

export const reviewPartnerApplicationSchema = z.object({
  decision: z.enum(["APPROVED", "CHANGES_REQUESTED", "DECLINED"]),
  reviewReason: z.string().trim().min(3, "Provide a clear review reason.").max(1200),
});

export const createPartnerAssignmentSchema = z.object({
  partnerUserId: z.number().int().positive(),
  partnerEmail: z.string().trim().email().max(160),
  companyId: z.number().int().positive().nullable().optional().default(null),
  assignmentKind: z.enum(["SERVICE_JOB", "SUPPLIER_ORDER", "QUOTE_REQUEST"]),
  linkedRef: z.string().trim().max(80).optional().default(""),
  poNumber: z.string().trim().max(80).optional().default(""),
  title: z.string().trim().min(3).max(160),
  scopeSummary: z.string().trim().min(5).max(1500),
  scheduledDate: z.string().trim().max(40).optional().default(""),
  currency: z.string().trim().length(3).optional().default("LKR"),
});

export const partnerUpdateAssignmentSchema = z.object({
  status: z.enum(["ACKNOWLEDGED", "QUOTED", "IN_PROGRESS", "AWAITING_REVIEW"]).optional(),
  quoteAmountMinor: z.number().int().min(0).max(500_000_000).optional(),
  quoteNotes: z.string().trim().max(1000).optional(),
  customerSafeUpdate: z.string().trim().max(1000).optional(),
  milestoneId: z.string().trim().max(60).optional(),
  milestoneStatus: z.enum(["PENDING", "IN_PROGRESS", "DONE"]).optional(),
  newMilestoneLabel: z.string().trim().min(2).max(120).optional(),
});

export const upsertPartnerAvailabilitySchema = z.object({
  dateIso: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD date format."),
  timeWindow: z.string().trim().min(2).max(60),
  region: z.string().trim().max(80).optional().default(""),
  isAvailable: z.boolean().default(true),
  note: z.string().trim().max(300).optional().default(""),
});

export const createPartnerSampleRequestSchema = z.object({
  productRef: z.string().trim().min(2).max(120),
  quantity: z.number().int().min(1).max(200),
  deliveryAddress: z.string().trim().min(5).max(400),
  purpose: z.string().trim().min(4).max(500),
});

export const createCommercialItemSchema = z.object({
  itemType: z.enum([
    "SPONSORED_COLLECTION",
    "PRIVATE_LABEL",
    "NEGOTIATED_CLEARANCE",
    "TRADE_PRICING",
    "SUPPLIER_TERMS",
  ]),
  supplierName: z.string().trim().min(2).max(160),
  title: z.string().trim().min(3).max(160),
  publicSummary: z.string().trim().min(5).max(1500),
  isSponsored: z.boolean().optional().default(false),
  sponsorshipDisclosure: z.string().trim().max(300).optional().default(""),
  currency: z.string().trim().length(3).optional().default("LKR"),
  priceMinor: z.number().int().min(0).max(500_000_000).nullable().optional().default(null),
  moq: z.number().int().min(1).max(100_000).nullable().optional().default(null),
  effectiveFrom: z.string().trim().max(40).optional().default(""),
  effectiveTo: z.string().trim().max(40).optional().default(""),
  internalNotes: z.string().trim().max(2000).optional().default(""),
  submitNow: z.boolean().optional().default(false),
});

export const transitionCommercialItemSchema = z.object({
  nextStatus: z.enum([
    "SUBMITTED",
    "UNDER_REVIEW",
    "CHANGES_REQUESTED",
    "APPROVED",
    "SCHEDULED",
    "PUBLISHED",
    "CLOSED",
    "DECLINED",
  ]),
  reviewReason: z.string().trim().min(3, "Provide a review reason.").max(1200),
  effectiveFrom: z.string().trim().max(40).optional(),
  effectiveTo: z.string().trim().max(40).optional(),
  internalNotes: z.string().trim().max(2000).optional(),
});

export const updateNonSecretSettingsSchema = z.object({
  serviceCategoriesNote: z.string().trim().max(1500),
  eligibilityRulesNote: z.string().trim().max(1500),
  supportedRegions: z.array(z.string().trim().min(1).max(80)).max(40),
  workingHours: z.string().trim().min(3).max(160),
  publicSupportNotice: z.string().trim().max(800),
  notificationTemplates: z.array(
    z.object({
      key: z.string().trim().min(1).max(60),
      label: z.string().trim().min(1).max(120),
      subject: z.string().trim().min(1).max(200),
      body: z.string().trim().min(1).max(1500),
    })
  ).max(20),
});
