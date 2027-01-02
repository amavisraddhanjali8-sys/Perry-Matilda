import { z } from "zod";

// ============================================================================
// SHARED ENUMS & CONSTANTS — PRODUCT ADVICE, DISCOVERY, SOURCING & TRADE
// ============================================================================

export const ADVICE_WORKFLOW_TYPES = [
  "REMOTE_CONSULTATION",
  "ROOM_STYLING",
  "BUDGET_PACKAGE",
  "CAD_BIM_SPEC",
  "ROOM_PLAN_3D",
  "DOCUMENT_REQUEST",
  "STOCK_QUOTE_CHECK",
] as const;
export type AdviceWorkflowType = (typeof ADVICE_WORKFLOW_TYPES)[number];

export const ADVICE_STATUSES = [
  "DRAFT",
  "SUBMITTED",
  "IN_REVIEW",
  "PROPOSAL_READY",
  "APPROVED",
  "COMPLETED",
  "CANCELLED",
] as const;
export type AdviceStatus = (typeof ADVICE_STATUSES)[number];

export const SAMPLE_RESERVATION_STATUSES = [
  "REQUESTED",
  "RESERVED",
  "DISPATCHED",
  "RETURN_DUE",
  "RETURNED",
  "CANCELLED",
  "EXPIRED",
] as const;
export type SampleReservationStatus = (typeof SAMPLE_RESERVATION_STATUSES)[number];

export const STUDIO_VISIT_PURPOSES = [
  "SHOWROOM_TOUR",
  "SAMPLE_LIBRARY",
  "PROJECT_BRIEFING",
  "BATHROOM_SPECS",
  "TRADE_ACCOUNT_MEETING",
] as const;
export type StudioVisitPurpose = (typeof STUDIO_VISIT_PURPOSES)[number];

export const STUDIO_VISIT_STATUSES = [
  "REQUESTED",
  "CONFIRMED",
  "RESCHEDULED",
  "COMPLETED",
  "CANCELLED",
] as const;
export type StudioVisitStatus = (typeof STUDIO_VISIT_STATUSES)[number];

export const SOURCING_REQUEST_TYPES = [
  "SUPPLIER_QUALIFICATION",
  "SUPPLIER_SAMPLE_ORDER",
  "SPECIAL_ORDER",
  "TRADE_BULK_RFQ",
  "BOQ_REQUEST",
  "SPARE_PART_REPEAT",
  "B2B_REPEAT_PROCUREMENT",
] as const;
export type SourcingRequestType = (typeof SOURCING_REQUEST_TYPES)[number];

export const SOURCING_STATUSES = [
  "DRAFT",
  "SUBMITTED",
  "SUPPLIER_REVIEW",
  "QUOTE_ISSUED",
  "SUBSTITUTE_PENDING",
  "CUSTOMER_APPROVED",
  "ORDERED",
  "COMPLETED",
  "CANCELLED",
] as const;
export type SourcingStatus = (typeof SOURCING_STATUSES)[number];

export const QUOTE_VERSION_STATUSES = [
  "DRAFT",
  "ISSUED",
  "ACCEPTED",
  "REJECTED",
  "EXPIRED",
  "SUPERSEDED",
] as const;
export type QuoteVersionStatus = (typeof QUOTE_VERSION_STATUSES)[number];

export const SUBSTITUTION_DECISIONS = [
  "PENDING_CUSTOMER_DECISION",
  "APPROVED",
  "REJECTED",
  "CANCELLED",
] as const;
export type SubstitutionDecision = (typeof SUBSTITUTION_DECISIONS)[number];

export const STOCK_HOLD_STATUSES = [
  "PENDING_CONFIRMATION",
  "ACTIVE_HOLD",
  "EXPIRED",
  "CONVERTED_TO_ORDER",
  "RELEASED",
  "UNAVAILABLE",
] as const;
export type StockHoldStatus = (typeof STOCK_HOLD_STATUSES)[number];

export const SUPPLIER_MILESTONE_CODES = [
  "PO_ISSUED",
  "SUPPLIER_CONFIRMED",
  "PRODUCTION_STARTED",
  "QC_INSPECTION",
  "READY_TO_SHIP",
  "IN_TRANSIT",
  "DELIVERED",
] as const;
export type SupplierMilestoneCode = (typeof SUPPLIER_MILESTONE_CODES)[number];

export const COMMERCIAL_OFFER_TYPES = [
  "CLEARANCE",
  "SPONSORED_COLLECTION",
  "PRIVATE_LABEL",
] as const;
export type CommercialOfferType = (typeof COMMERCIAL_OFFER_TYPES)[number];

export const COMMERCIAL_REVIEW_STATUSES = [
  "DRAFT",
  "PENDING_COMMERCIAL_REVIEW",
  "APPROVED_PUBLISHED",
  "REJECTED",
  "ARCHIVED",
] as const;
export type CommercialReviewStatus = (typeof COMMERCIAL_REVIEW_STATUSES)[number];

export const CAD_BIM_FORMATS = ["DWG", "DXF", "RVT", "SKP", "IFC", "OBJ", "GLB"] as const;
export type CadBimFormat = (typeof CAD_BIM_FORMATS)[number];

export const COMPATIBILITY_RESULTS = ["COMPATIBLE", "CHECK_REQUIRED", "INCOMPATIBLE"] as const;
export type CompatibilityResult = (typeof COMPATIBILITY_RESULTS)[number];

export const AVAILABILITY_LABELS = {
  IN_STOCK_VERIFIED: "In stock (catalog)",
  LOW_STOCK_VERIFY: "Low stock — confirm before ordering",
  ON_REQUEST: "Availability unverified — quote on request",
  MADE_TO_ORDER: "Made to order",
  SUPPLIER_PENDING: "Supplier approval pending",
} as const;
export type AvailabilityCode = keyof typeof AVAILABILITY_LABELS;

// ============================================================================
// SAFE URL VALIDATOR (blocks javascript: and data: schemes)
// ============================================================================
export function isSafeReferenceUrl(raw?: string | null): boolean {
  if (!raw || !raw.trim()) return true;
  const trimmed = raw.trim();
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

const safeOptionalUrlSchema = z
  .string()
  .max(500)
  .optional()
  .default("")
  .refine((v) => isSafeReferenceUrl(v), {
    message: "URL must start with https://, http://, or /",
  });

// ============================================================================
// DOMAIN RECORD TYPES
// ============================================================================

export interface CatalogSummaryItem {
  id: string;
  sku: string;
  name: string;
  category: string;
  brand: string;
  image: string;
  priceUsd: number | null;
  priceDisplay: string;
  stockQty: number | null;
  availabilityCode: AvailabilityCode;
  availabilityLabel: string;
  sourceLabel: string;
  leadTimeDays: number | null;
  timingLabel: string;
  materials: string[];
  finishes: string[];
  dimensions?: string;
  certifications: Array<{ title: string; code?: string; issuer?: string; validUntil?: string }>;
  documents: Array<{ title: string; fileType: string; url: string; updatedAt?: string }>;
}

export interface ProductAdviceRequestRecord {
  id: number;
  referenceCode: string;
  workflowType: AdviceWorkflowType;
  userId: number | null;
  companyId: number | null;
  status: AdviceStatus;
  title: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  budgetAmount: number | null;
  currency: string;
  preferredStyle: string;
  roomType: string;
  photoUrl: string;
  notes: string;
  payload: Record<string, unknown>;
  nextAction: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProductComparisonItem {
  productId: string;
  sku: string;
  name: string;
  category: string;
  material: string;
  finish: string;
  priceUsd: number | null;
  availabilityLabel: string;
  sourceLabel: string;
  timingLabel: string;
  maintenanceNote: string;
  waterResistance: string;
  dimensions: string;
}

export interface ProductComparisonRecord {
  id: number;
  referenceCode: string;
  userId: number | null;
  companyId: number | null;
  title: string;
  comparisonType: "MATERIAL_FINISH" | "PRODUCT_SKU";
  items: ProductComparisonItem[];
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProductConfigurationRecord {
  id: number;
  referenceCode: string;
  userId: number | null;
  companyId: number | null;
  productId: string;
  sku: string;
  productName: string;
  selectedFinish: string;
  selectedMaterial: string;
  selectedSize: string;
  hardwareOption: string;
  customWidthMm: number | null;
  customDepthMm: number | null;
  customHeightMm: number | null;
  roomWidthMm: number | null;
  roomDepthMm: number | null;
  bundleItems: Array<{ productId: string; name: string; widthMm?: number; depthMm?: number }>;
  bundleFitResult: CompatibilityResult;
  bundleFitNotes: string[];
  unitPriceUsd: number | null;
  priceSource: string;
  availabilityLabel: string;
  createdAt: string;
}

export interface MaterialSampleReservationRecord {
  id: number;
  reservationRef: string;
  userId: number | null;
  companyId: number | null;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  deliveryAddress: string;
  returnDate: string;
  items: Array<{ productId: string; sku: string; label: string; finish: string; quantity: number }>;
  status: SampleReservationStatus;
  sourceLabel: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface RoomPlanItemPlacement {
  id: string;
  productId?: string;
  label: string;
  category: string;
  xMm: number;
  yMm: number;
  widthMm: number;
  depthMm: number;
  heightMm: number;
  rotationDeg: number;
}

export interface RoomPlanVersionRecord {
  id: number;
  planRef: string;
  versionNumber: number;
  userId: number | null;
  companyId: number | null;
  title: string;
  roomType: string;
  lengthMm: number;
  widthMm: number;
  ceilingHeightMm: number;
  placements: RoomPlanItemPlacement[];
  status: "DRAFT" | "READY_FOR_APPROVAL" | "APPROVED" | "SUPERSEDED";
  approvedByUserId: number | null;
  approvedByEmail: string;
  approvalNote: string;
  approvedAt: string | null;
  createdAt: string;
}

export interface CompatibilityCheckInput {
  tapType: "DECK_MOUNTED" | "WALL_MOUNTED" | "TALL_BASIN" | "FREESTANDING";
  tapHoleCount: number;
  tapOutflowReachMm: number;
  mixerCartridgeMm: number;
  basinType: "COUNTERTOP" | "UNDERMOUNT" | "INSET" | "WALL_HUNG" | "FREESTANDING";
  basinTapHoles: number;
  basinHasOverflow: boolean;
  basinWidthMm: number;
  basinDepthMm: number;
  trapType: "BOTTLE_TRAP" | "P_TRAP" | "S_TRAP" | "SPACE_SAVER";
  trapDiameterMm: number;
  wasteDiameterMm: number;
  wasteSlotted: boolean;
  cabinetWidthMm: number;
  cabinetDepthMm: number;
  cabinetDrawersCutout: boolean;
  waterPressureBar: number;
}

export interface CompatibilityIssue {
  pair: string;
  severity: "OK" | "WARN" | "FAIL";
  message: string;
}

export interface CompatibilityCheckRecord {
  id: number;
  checkRef: string;
  userId: number | null;
  companyId: number | null;
  title: string;
  inputs: CompatibilityCheckInput;
  overallResult: CompatibilityResult;
  checks: CompatibilityIssue[];
  createdAt: string;
}

export interface StudioVisitRequestRecord {
  id: number;
  visitRef: string;
  userId: number | null;
  companyId: number | null;
  purpose: StudioVisitPurpose;
  locationName: string;
  preferredDate: string;
  timeWindow: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  requestedSamples: string[];
  notes: string;
  status: StudioVisitStatus;
  createdAt: string;
  updatedAt: string;
}

export interface BoqLineItem {
  lineNo: number;
  sku: string;
  description: string;
  zone: string;
  unit: string;
  quantity: number;
  targetUnitPriceUsd?: number | null;
  notes?: string;
}

export interface LinkedProductRfqItem {
  productId: string;
  sku: string;
  name: string;
  category: string;
  image: string;
  unitPriceDisplay: string;
  quantity: number;
  notes?: string;
}

export interface RequestedServiceRfqItem {
  serviceId: string;
  slug: string;
  title: string;
  category: string;
  image: string;
  quantity: number;
  preferredDate?: string;
  notes?: string;
}

export interface CustomRequirementRfqItem {
  id: string;
  title: string;
  specification: string;
  quantity: number;
  unit: string;
  targetPriceUsd?: number | null;
  imageUrl: string;
  notes?: string;
}

export interface SourcingRequestRecord {
  id: number;
  referenceCode: string;
  requestType: SourcingRequestType;
  userId: number | null;
  companyId: number | null;
  supplierId: number | null;
  status: SourcingStatus;
  title: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  projectSite: string;
  requiredByDate: string;
  currency: string;
  sourceLabel: string;
  availabilityNote: string;
  boqItems: BoqLineItem[];
  linkedProducts: LinkedProductRfqItem[];
  requestedServices: RequestedServiceRfqItem[];
  customRequirements: CustomRequirementRfqItem[];
  adminViewedAt: string | null;
  adminViewedByEmail: string;
  adminViewedByRole: string;
  editLocked: boolean;
  details: Record<string, unknown>;
  nextAction: string;
  createdAt: string;
  updatedAt: string;
}

export interface SourcingQuoteLineItem {
  sku: string;
  description: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  lineTotal: number;
  sourceLabel: string;
  leadTimeDays: number | null;
}

export interface SourcingQuoteVersionRecord {
  id: number;
  sourcingRequestId: number;
  versionNumber: number;
  status: QuoteVersionStatus;
  currency: string;
  subtotalAmount: number;
  taxAmount: number;
  totalAmount: number;
  sourceLabel: string;
  leadTimeSummary: string;
  expiresAt: string;
  notes: string;
  lineItems: SourcingQuoteLineItem[];
  issuedByEmail: string;
  acceptedByUserId: number | null;
  acceptedByEmail: string;
  acceptedAt: string | null;
  createdAt: string;
}

export interface SkuSubstitutionReviewRecord {
  id: number;
  reviewRef: string;
  sourcingRequestId: number;
  companyId: number | null;
  originalSku: string;
  originalName: string;
  originalPriceUsd: number | null;
  originalLeadTimeDays: number | null;
  originalAvailability: string;
  alternativeSku: string;
  alternativeName: string;
  alternativePriceUsd: number | null;
  alternativeLeadTimeDays: number | null;
  alternativeAvailability: string;
  sourceLabel: string;
  quoteExpiresAt: string;
  reason: string;
  specDeltaNotes: string;
  decision: SubstitutionDecision;
  decidedByUserId: number | null;
  decidedByEmail: string;
  decisionNote: string;
  decidedAt: string | null;
  createdAt: string;
}

export interface StockHoldRecord {
  id: number;
  holdRef: string;
  userId: number | null;
  companyId: number | null;
  sourcingRequestId: number | null;
  productId: string;
  sku: string;
  productName: string;
  requestedQty: number;
  confirmedAvailableQty: number | null;
  sourceLabel: string;
  timingLabel: string;
  unitPriceUsd: number | null;
  status: StockHoldStatus;
  expiresAt: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface SupplierOrderMilestoneRecord {
  id: number;
  trackingRef: string;
  purchaseOrderId: number | null;
  sourcingRequestId: number | null;
  companyId: number | null;
  supplierName: string;
  poNumber: string;
  milestoneCode: SupplierMilestoneCode;
  status: "PENDING" | "IN_PROGRESS" | "COMPLETED" | "DELAYED";
  expectedDate: string;
  actualDate: string;
  sourceLabel: string;
  notes: string;
  updatedByEmail: string;
  updatedAt: string;
}

export interface CommercialOfferRecord {
  id: number;
  offerRef: string;
  offerType: CommercialOfferType;
  companyId: number | null;
  submittedByUserId: number | null;
  submittedByEmail: string;
  supplierName: string;
  title: string;
  summary: string;
  skuList: string[];
  currency: string;
  offerPrice: number | null;
  moq: number | null;
  availableQty: number | null;
  sourceLabel: string;
  timingLabel: string;
  expiresAt: string;
  terms: string;
  reviewStatus: CommercialReviewStatus;
  reviewedByUserId: number | null;
  reviewedByEmail: string;
  reviewNotes: string;
  reviewedAt: string | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdviceSourcingAuditEventRecord {
  id: number;
  eventRef: string;
  domain: "PRODUCT_ADVICE" | "SOURCING_TRADE" | "COMMERCIAL_REVIEW";
  entityType: string;
  entityId: string;
  companyId: number | null;
  actorUserId: number | null;
  actorEmail: string;
  actorRole: string;
  action: string;
  summary: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface BudgetPackageOption {
  tier: "ESSENTIAL" | "BALANCED" | "SIGNATURE";
  label: string;
  description: string;
  currency: string;
  estimatedTotalUsd: number | null;
  sourceLabel: string;
  availabilityNote: string;
  items: Array<{
    productId: string;
    sku: string;
    name: string;
    category: string;
    priceUsd: number | null;
    availabilityLabel: string;
    timingLabel: string;
  }>;
}

// ============================================================================
// ZOD VALIDATION SCHEMAS
// ============================================================================

export const createAdviceRequestSchema = z.object({
  workflowType: z.enum(ADVICE_WORKFLOW_TYPES),
  companyId: z.number().int().positive().nullable().optional(),
  title: z.string().trim().min(2).max(160),
  contactName: z.string().trim().min(1).max(120).optional().default(""),
  contactEmail: z.string().trim().email().or(z.literal("")).optional().default(""),
  contactPhone: z.string().trim().max(40).optional().default(""),
  budgetAmount: z.number().min(0).max(500_000_000).nullable().optional(),
  currency: z.enum(["USD", "LKR", "EUR", "GBP", "AED"]).optional().default("USD"),
  preferredStyle: z.string().trim().max(100).optional().default(""),
  roomType: z.string().trim().max(80).optional().default(""),
  photoUrl: safeOptionalUrlSchema,
  notes: z.string().trim().max(2500).optional().default(""),
  status: z.enum(["DRAFT", "SUBMITTED"]).optional().default("SUBMITTED"),
  payload: z.record(z.string(), z.unknown()).optional().default({}),
});

export const createComparisonSchema = z.object({
  companyId: z.number().int().positive().nullable().optional(),
  title: z.string().trim().min(2).max(140),
  comparisonType: z.enum(["MATERIAL_FINISH", "PRODUCT_SKU"]),
  productIds: z.array(z.string().trim().min(1).max(120)).min(2).max(4),
  notes: z.string().trim().max(1200).optional().default(""),
});

export const createConfigurationSchema = z.object({
  companyId: z.number().int().positive().nullable().optional(),
  productId: z.string().trim().min(1).max(120),
  selectedFinish: z.string().trim().max(100).optional().default("Standard"),
  selectedMaterial: z.string().trim().max(100).optional().default("Standard"),
  selectedSize: z.string().trim().max(100).optional().default("Standard"),
  hardwareOption: z.string().trim().max(100).optional().default("Standard"),
  customWidthMm: z.number().min(50).max(10000).nullable().optional(),
  customDepthMm: z.number().min(50).max(10000).nullable().optional(),
  customHeightMm: z.number().min(50).max(5000).nullable().optional(),
  roomWidthMm: z.number().min(300).max(30000).nullable().optional(),
  roomDepthMm: z.number().min(300).max(30000).nullable().optional(),
  bundleItems: z
    .array(
      z.object({
        productId: z.string().trim().min(1).max(120),
        name: z.string().trim().min(1).max(140),
        widthMm: z.number().min(50).max(10000).optional(),
        depthMm: z.number().min(50).max(10000).optional(),
      })
    )
    .max(10)
    .optional()
    .default([]),
});

export const createSampleReservationSchema = z.object({
  companyId: z.number().int().positive().nullable().optional(),
  contactName: z.string().trim().min(2).max(120),
  contactEmail: z.string().trim().email(),
  contactPhone: z.string().trim().max(40).optional().default(""),
  deliveryAddress: z.string().trim().min(6).max(400),
  returnDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD format"),
  items: z
    .array(
      z.object({
        productId: z.string().trim().min(1).max(120),
        sku: z.string().trim().max(80).optional().default(""),
        label: z.string().trim().min(1).max(140),
        finish: z.string().trim().max(80).optional().default("Standard"),
        quantity: z.number().int().min(1).max(5).optional().default(1),
      })
    )
    .min(1)
    .max(8),
  notes: z.string().trim().max(1000).optional().default(""),
});

export const createRoomPlanVersionSchema = z.object({
  planRef: z.string().trim().max(60).optional(),
  companyId: z.number().int().positive().nullable().optional(),
  title: z.string().trim().min(2).max(140),
  roomType: z.string().trim().min(2).max(60),
  lengthMm: z.number().min(1200).max(25000),
  widthMm: z.number().min(1200).max(25000),
  ceilingHeightMm: z.number().min(2000).max(8000).optional().default(2800),
  placements: z
    .array(
      z.object({
        id: z.string().trim().min(1).max(60),
        productId: z.string().trim().max(120).optional(),
        label: z.string().trim().min(1).max(120),
        category: z.string().trim().max(60).optional().default("Furniture"),
        xMm: z.number().min(0).max(25000),
        yMm: z.number().min(0).max(25000),
        widthMm: z.number().min(100).max(10000),
        depthMm: z.number().min(100).max(10000),
        heightMm: z.number().min(100).max(5000).optional().default(800),
        rotationDeg: z.number().min(0).max(360).optional().default(0),
      })
    )
    .max(30)
    .optional()
    .default([]),
});

export const approveRoomPlanVersionSchema = z.object({
  approvalNote: z.string().trim().max(600).optional().default(""),
});

export const compatibilityCheckSchema = z.object({
  companyId: z.number().int().positive().nullable().optional(),
  title: z.string().trim().min(2).max(140).optional().default("Bathroom fixture check"),
  tapType: z.enum(["DECK_MOUNTED", "WALL_MOUNTED", "TALL_BASIN", "FREESTANDING"]),
  tapHoleCount: z.number().int().min(0).max(3),
  tapOutflowReachMm: z.number().min(40).max(400),
  mixerCartridgeMm: z.number().min(20).max(65),
  basinType: z.enum(["COUNTERTOP", "UNDERMOUNT", "INSET", "WALL_HUNG", "FREESTANDING"]),
  basinTapHoles: z.number().int().min(0).max(3),
  basinHasOverflow: z.boolean(),
  basinWidthMm: z.number().min(250).max(2000),
  basinDepthMm: z.number().min(250).max(1000),
  trapType: z.enum(["BOTTLE_TRAP", "P_TRAP", "S_TRAP", "SPACE_SAVER"]),
  trapDiameterMm: z.number().min(25).max(75),
  wasteDiameterMm: z.number().min(25).max(75),
  wasteSlotted: z.boolean(),
  cabinetWidthMm: z.number().min(0).max(2400),
  cabinetDepthMm: z.number().min(0).max(1000),
  cabinetDrawersCutout: z.boolean(),
  waterPressureBar: z.number().min(0.1).max(10),
});

export const createStudioVisitSchema = z.object({
  companyId: z.number().int().positive().nullable().optional(),
  purpose: z.enum(STUDIO_VISIT_PURPOSES),
  locationName: z.string().trim().min(2).max(120).optional().default("Colombo Flagship Showroom & Sample Library"),
  preferredDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD format"),
  timeWindow: z.string().trim().min(3).max(60),
  contactName: z.string().trim().min(2).max(120),
  contactEmail: z.string().trim().email(),
  contactPhone: z.string().trim().max(40).optional().default(""),
  requestedSamples: z.array(z.string().trim().min(1).max(120)).max(10).optional().default([]),
  notes: z.string().trim().max(1200).optional().default(""),
});

export const boqLineItemSchema = z.object({
  lineNo: z.number().int().positive().optional(),
  sku: z.string().trim().max(80).optional().default(""),
  description: z.string().trim().min(2).max(240),
  zone: z.string().trim().max(80).optional().default("General"),
  unit: z.string().trim().max(24).optional().default("pcs"),
  quantity: z.number().positive().max(100000),
  targetUnitPriceUsd: z.number().min(0).max(1_000_000).nullable().optional(),
  notes: z.string().trim().max(400).optional().default(""),
});

export const linkedProductRfqItemSchema = z.object({
  productId: z.string().trim().min(1).max(120),
  sku: z.string().trim().max(80).optional().default(""),
  name: z.string().trim().min(1).max(200),
  category: z.string().trim().max(100).optional().default("Furniture"),
  image: safeOptionalUrlSchema,
  unitPriceDisplay: z.string().trim().max(80).optional().default("Quote on request"),
  quantity: z.number().int().min(1).max(100000).default(1),
  notes: z.string().trim().max(500).optional().default(""),
});

export const requestedServiceRfqItemSchema = z.object({
  serviceId: z.string().trim().min(1).max(120),
  slug: z.string().trim().max(120).optional().default(""),
  title: z.string().trim().min(1).max(200),
  category: z.string().trim().max(100).optional().default("Service"),
  image: safeOptionalUrlSchema,
  quantity: z.number().int().min(1).max(1000).default(1),
  preferredDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).or(z.literal("")).optional().default(""),
  notes: z.string().trim().max(500).optional().default(""),
});

export const customRequirementRfqItemSchema = z.object({
  id: z.string().trim().min(1).max(80),
  title: z.string().trim().min(2).max(200),
  specification: z.string().trim().max(1000).optional().default(""),
  quantity: z.number().positive().max(100000).default(1),
  unit: z.string().trim().min(1).max(24).optional().default("pcs"),
  targetPriceUsd: z.number().min(0).max(50_000_000).nullable().optional(),
  imageUrl: safeOptionalUrlSchema,
  notes: z.string().trim().max(600).optional().default(""),
});

export const createSourcingRequestSchema = z.object({
  requestType: z.enum(SOURCING_REQUEST_TYPES),
  companyId: z.number().int().positive().nullable().optional(),
  supplierId: z.number().int().positive().nullable().optional(),
  title: z.string().trim().min(2).max(160),
  contactName: z.string().trim().min(2).max(120),
  contactEmail: z.string().trim().email(),
  contactPhone: z.string().trim().max(40).optional().default(""),
  projectSite: z.string().trim().max(240).optional().default(""),
  requiredByDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).or(z.literal("")).optional().default(""),
  currency: z.enum(["USD", "LKR", "EUR", "GBP", "AED"]).optional().default("USD"),
  boqItems: z.array(boqLineItemSchema).max(100).optional().default([]),
  linkedProducts: z.array(linkedProductRfqItemSchema).max(50).optional().default([]),
  requestedServices: z.array(requestedServiceRfqItemSchema).max(30).optional().default([]),
  customRequirements: z.array(customRequirementRfqItemSchema).max(50).optional().default([]),
  details: z.record(z.string(), z.unknown()).optional().default({}),
  status: z.enum(["DRAFT", "SUBMITTED"]).optional().default("SUBMITTED"),
});

export const updateSourcingRequestSchema = z.object({
  requestType: z.enum(SOURCING_REQUEST_TYPES).optional(),
  title: z.string().trim().min(2).max(160).optional(),
  contactName: z.string().trim().min(2).max(120).optional(),
  contactEmail: z.string().trim().email().optional(),
  contactPhone: z.string().trim().max(40).optional(),
  projectSite: z.string().trim().max(240).optional(),
  requiredByDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).or(z.literal("")).optional(),
  currency: z.enum(["USD", "LKR", "EUR", "GBP", "AED"]).optional(),
  boqItems: z.array(boqLineItemSchema).max(100).optional(),
  linkedProducts: z.array(linkedProductRfqItemSchema).max(50).optional(),
  requestedServices: z.array(requestedServiceRfqItemSchema).max(30).optional(),
  customRequirements: z.array(customRequirementRfqItemSchema).max(50).optional(),
  notes: z.string().trim().max(2000).optional(),
  status: z.enum(["DRAFT", "SUBMITTED"]).optional(),
});

export const issueSourcingQuoteSchema = z.object({
  currency: z.enum(["USD", "LKR", "EUR", "GBP", "AED"]).optional().default("USD"),
  taxRatePercent: z.number().min(0).max(35).optional().default(0),
  sourceLabel: z.string().trim().min(2).max(120),
  leadTimeSummary: z.string().trim().min(2).max(140),
  expiresAt: z.string().regex(/^\d{4}-\d{2}-\d{2}/, "Expiry date required"),
  notes: z.string().trim().max(1500).optional().default(""),
  lineItems: z
    .array(
      z.object({
        sku: z.string().trim().max(80).optional().default(""),
        description: z.string().trim().min(2).max(220),
        quantity: z.number().positive().max(100000),
        unit: z.string().trim().max(24).optional().default("pcs"),
        unitPrice: z.number().min(0).max(10_000_000),
        sourceLabel: z.string().trim().max(100).optional().default("Supplier quote"),
        leadTimeDays: z.number().int().min(0).max(365).nullable().optional(),
      })
    )
    .min(1)
    .max(100),
});

export const proposeSubstitutionSchema = z.object({
  originalSku: z.string().trim().min(1).max(80),
  originalName: z.string().trim().min(2).max(160),
  originalPriceUsd: z.number().min(0).nullable().optional(),
  originalLeadTimeDays: z.number().int().min(0).max(365).nullable().optional(),
  originalAvailability: z.string().trim().min(2).max(120),
  alternativeSku: z.string().trim().min(1).max(80),
  alternativeName: z.string().trim().min(2).max(160),
  alternativePriceUsd: z.number().min(0).nullable().optional(),
  alternativeLeadTimeDays: z.number().int().min(0).max(365).nullable().optional(),
  alternativeAvailability: z.string().trim().min(2).max(120),
  sourceLabel: z.string().trim().min(2).max(120),
  quoteExpiresAt: z.string().regex(/^\d{4}-\d{2}-\d{2}/, "Quote expiry date required"),
  reason: z.string().trim().min(4).max(600),
  specDeltaNotes: z.string().trim().max(1200).optional().default(""),
});

export const decideSubstitutionSchema = z.object({
  decision: z.enum(["APPROVED", "REJECTED"]),
  decisionNote: z.string().trim().max(800).optional().default(""),
});

export const createStockHoldSchema = z.object({
  companyId: z.number().int().positive().nullable().optional(),
  sourcingRequestId: z.number().int().positive().nullable().optional(),
  productId: z.string().trim().min(1).max(120),
  requestedQty: z.number().int().min(1).max(5000),
  holdHours: z.number().int().min(12).max(168).optional().default(48),
  notes: z.string().trim().max(800).optional().default(""),
});

export const createMilestoneSchema = z.object({
  purchaseOrderId: z.number().int().positive().nullable().optional(),
  sourcingRequestId: z.number().int().positive().nullable().optional(),
  companyId: z.number().int().positive().nullable().optional(),
  supplierName: z.string().trim().min(2).max(140),
  poNumber: z.string().trim().min(2).max(80),
  milestoneCode: z.enum(SUPPLIER_MILESTONE_CODES),
  status: z.enum(["PENDING", "IN_PROGRESS", "COMPLETED", "DELAYED"]),
  expectedDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).or(z.literal("")).optional().default(""),
  actualDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).or(z.literal("")).optional().default(""),
  sourceLabel: z.string().trim().max(120).optional().default("Supplier production update"),
  notes: z.string().trim().max(1000).optional().default(""),
});

export const createCommercialOfferSchema = z.object({
  offerType: z.enum(COMMERCIAL_OFFER_TYPES),
  companyId: z.number().int().positive().nullable().optional(),
  supplierName: z.string().trim().min(2).max(140),
  title: z.string().trim().min(3).max(160),
  summary: z.string().trim().min(5).max(1200),
  skuList: z.array(z.string().trim().min(1).max(80)).max(30).optional().default([]),
  currency: z.enum(["USD", "LKR", "EUR", "GBP", "AED"]).optional().default("USD"),
  offerPrice: z.number().min(0).max(50_000_000).nullable().optional(),
  moq: z.number().int().min(1).max(100000).nullable().optional(),
  availableQty: z.number().int().min(0).max(100000).nullable().optional(),
  sourceLabel: z.string().trim().min(2).max(120),
  timingLabel: z.string().trim().max(120).optional().default("Confirm lead time on enquiry"),
  expiresAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).or(z.literal("")).optional().default(""),
  terms: z.string().trim().max(1500).optional().default(""),
});

export const commercialReviewDecisionSchema = z.object({
  decision: z.enum(["APPROVED_PUBLISHED", "REJECTED", "ARCHIVED"]),
  reviewNotes: z.string().trim().min(3).max(1000),
});

export const adminUpdateAdviceStatusSchema = z.object({
  status: z.enum(ADVICE_STATUSES),
  note: z.string().trim().max(800).optional().default(""),
});

export const adminUpdateSourcingStatusSchema = z.object({
  status: z.enum(SOURCING_STATUSES),
  availabilityNote: z.string().trim().max(400).optional(),
  note: z.string().trim().max(800).optional().default(""),
});

// ============================================================================
// DETERMINISTIC COMPATIBILITY CHECKER (taps, traps, basins, mixers, waste, cabinets)
// ============================================================================
export function evaluateFixtureCompatibility(input: CompatibilityCheckInput): {
  overallResult: CompatibilityResult;
  checks: CompatibilityIssue[];
} {
  const checks: CompatibilityIssue[] = [];

  // 1. Tap holes vs Basin tap holes
  if (input.tapType === "WALL_MOUNTED") {
    if (input.basinTapHoles > 0) {
      checks.push({
        pair: "Tap & Basin",
        severity: "WARN",
        message: "Wall-mounted tap selected, but basin has pre-drilled tap holes. Confirm blanking plug or choose a zero-hole basin.",
      });
    } else {
      checks.push({
        pair: "Tap & Basin",
        severity: "OK",
        message: "Wall-mounted tap matches a zero-hole basin cleanly.",
      });
    }
  } else if (input.tapType === "TALL_BASIN" && input.basinType !== "COUNTERTOP" && input.basinType !== "FREESTANDING") {
    checks.push({
      pair: "Tap & Basin",
      severity: "WARN",
      message: "Tall basin mixer is designed for countertop/vessel basins and may splash on inset or undermount basins.",
    });
  } else if (input.tapHoleCount === input.basinTapHoles) {
    checks.push({
      pair: "Tap & Basin",
      severity: "OK",
      message: `Tap hole count (${input.tapHoleCount}) matches the selected basin.`,
    });
  } else {
    checks.push({
      pair: "Tap & Basin",
      severity: "FAIL",
      message: `Tap requires ${input.tapHoleCount} hole(s), while basin provides ${input.basinTapHoles} hole(s).`,
    });
  }

  // 2. Spout reach vs Basin depth
  const idealMinReach = Math.round(input.basinDepthMm * 0.28);
  const idealMaxReach = Math.round(input.basinDepthMm * 0.58);
  if (input.tapOutflowReachMm < idealMinReach) {
    checks.push({
      pair: "Mixer Reach & Basin Depth",
      severity: "FAIL",
      message: `Spout reach (${input.tapOutflowReachMm} mm) is too short for a ${input.basinDepthMm} mm deep basin; minimum recommended is ~${idealMinReach} mm.`,
    });
  } else if (input.tapOutflowReachMm > idealMaxReach) {
    checks.push({
      pair: "Mixer Reach & Basin Depth",
      severity: "WARN",
      message: `Spout reach (${input.tapOutflowReachMm} mm) may overshoot the waste drain center on a ${input.basinDepthMm} mm basin.`,
    });
  } else {
    checks.push({
      pair: "Mixer Reach & Basin Depth",
      severity: "OK",
      message: `Spout reach (${input.tapOutflowReachMm} mm) sits inside the recommended splash zone (${idealMinReach}–${idealMaxReach} mm).`,
    });
  }

  // 3. Basin overflow vs Waste fitting
  if (input.basinHasOverflow && !input.wasteSlotted) {
    checks.push({
      pair: "Basin Overflow & Waste Fitting",
      severity: "FAIL",
      message: "Basin has an overflow channel and requires a slotted waste fitting to prevent water pooling or leaking.",
    });
  } else if (!input.basinHasOverflow && input.wasteSlotted) {
    checks.push({
      pair: "Basin Overflow & Waste Fitting",
      severity: "FAIL",
      message: "Basin has no overflow channel; use an unslotted waste fitting to avoid trapped water leaks.",
    });
  } else {
    checks.push({
      pair: "Basin Overflow & Waste Fitting",
      severity: "OK",
      message: input.basinHasOverflow
        ? "Slotted waste matches the basin overflow."
        : "Unslotted waste matches the non-overflow basin.",
    });
  }

  // 4. Trap diameter vs Waste diameter
  if (input.trapDiameterMm === input.wasteDiameterMm) {
    checks.push({
      pair: "Trap & Waste Outlet",
      severity: "OK",
      message: `Trap diameter (${input.trapDiameterMm} mm) aligns with waste outlet (${input.wasteDiameterMm} mm).`,
    });
  } else {
    checks.push({
      pair: "Trap & Waste Outlet",
      severity: "FAIL",
      message: `Trap (${input.trapDiameterMm} mm) and waste (${input.wasteDiameterMm} mm) diameters do not match without a reducer.`,
    });
  }

  // 5. Cabinet fit & trap clearance
  if (input.basinType === "WALL_HUNG" || input.basinType === "FREESTANDING") {
    checks.push({
      pair: "Basin & Cabinet",
      severity: "OK",
      message: `${input.basinType.replace("_", " ")} basin does not require an under-basin cabinet cutout; verify wall bracket load or floor drain alignment.`,
    });
  } else if (input.cabinetWidthMm <= 0 || input.cabinetDepthMm <= 0) {
    checks.push({
      pair: "Basin & Cabinet",
      severity: "FAIL",
      message: "Enter cabinet width and depth to verify basin fit.",
    });
  } else {
    if (input.basinWidthMm > input.cabinetWidthMm) {
      checks.push({
        pair: "Basin & Cabinet Width",
        severity: "FAIL",
        message: `Basin width (${input.basinWidthMm} mm) exceeds cabinet width (${input.cabinetWidthMm} mm).`,
      });
    } else if (input.basinDepthMm > input.cabinetDepthMm) {
      checks.push({
        pair: "Basin & Cabinet Depth",
        severity: "FAIL",
        message: `Basin depth (${input.basinDepthMm} mm) exceeds cabinet depth (${input.cabinetDepthMm} mm).`,
      });
    } else {
      checks.push({
        pair: "Basin & Cabinet",
        severity: "OK",
        message: `Basin (${input.basinWidthMm}×${input.basinDepthMm} mm) fits within cabinet (${input.cabinetWidthMm}×${input.cabinetDepthMm} mm).`,
      });
    }

    if (input.trapType === "BOTTLE_TRAP" && !input.cabinetDrawersCutout) {
      checks.push({
        pair: "Trap & Cabinet Drawer",
        severity: "WARN",
        message: "Bottle trap inside a cabinet without a U-cutout drawer may clash with the top drawer; confirm clearance or switch to a space-saver trap.",
      });
    } else {
      checks.push({
        pair: "Trap & Cabinet Drawer",
        severity: "OK",
        message: "Trap style has expected cabinet clearance; confirm exact rough-in height with installer.",
      });
    }
  }

  // 6. Water pressure vs Mixer cartridge
  if (input.waterPressureBar < 0.5) {
    checks.push({
      pair: "Mixer & Water Pressure",
      severity: "WARN",
      message: `Low mains pressure (${input.waterPressureBar} bar). Confirm low-pressure rated mixer cartridge (${input.mixerCartridgeMm} mm) or booster pump.`,
    });
  } else if (input.waterPressureBar > 5.0) {
    checks.push({
      pair: "Mixer & Water Pressure",
      severity: "WARN",
      message: `High pressure (${input.waterPressureBar} bar). Fit a pressure-reducing valve (max recommended 5.0 bar) to protect the ${input.mixerCartridgeMm} mm cartridge.`,
    });
  } else {
    checks.push({
      pair: "Mixer & Water Pressure",
      severity: "OK",
      message: `Water pressure (${input.waterPressureBar} bar) is within normal operating range for a ${input.mixerCartridgeMm} mm cartridge.`,
    });
  }

  const hasFail = checks.some((c) => c.severity === "FAIL");
  const hasWarn = checks.some((c) => c.severity === "WARN");
  const overallResult: CompatibilityResult = hasFail
    ? "INCOMPATIBLE"
    : hasWarn
    ? "CHECK_REQUIRED"
    : "COMPATIBLE";

  return { overallResult, checks };
}

// ============================================================================
// BUNDLE-FIT CHECKER (Room & Custom Dimensions)
// ============================================================================
export function evaluateBundleFit(params: {
  customWidthMm?: number | null;
  customDepthMm?: number | null;
  roomWidthMm?: number | null;
  roomDepthMm?: number | null;
  bundleItems: Array<{ name: string; widthMm?: number; depthMm?: number }>;
}): { result: CompatibilityResult; notes: string[] } {
  const notes: string[] = [];
  let hasFail = false;
  let hasWarn = false;

  const totalWidth =
    (params.customWidthMm || 0) +
    params.bundleItems.reduce((sum, item) => sum + (item.widthMm || 0), 0);
  const maxDepth = Math.max(
    params.customDepthMm || 0,
    ...params.bundleItems.map((i) => i.depthMm || 0),
    0
  );

  if (params.roomWidthMm && params.roomDepthMm) {
    const walkwayBuffer = 600; // minimum 600 mm walkway clearance
    if (totalWidth > params.roomWidthMm) {
      hasFail = true;
      notes.push(`Combined width (${totalWidth} mm) exceeds room width (${params.roomWidthMm} mm).`);
    } else if (params.roomWidthMm - totalWidth < walkwayBuffer) {
      hasWarn = true;
      notes.push(`Only ${params.roomWidthMm - totalWidth} mm side clearance remains (600 mm recommended).`);
    } else {
      notes.push(`Width fit confirmed with ${params.roomWidthMm - totalWidth} mm clearance across room width.`);
    }

    if (maxDepth > params.roomDepthMm) {
      hasFail = true;
      notes.push(`Deepest piece (${maxDepth} mm) exceeds room depth (${params.roomDepthMm} mm).`);
    } else if (params.roomDepthMm - maxDepth < walkwayBuffer) {
      hasWarn = true;
      notes.push(`Only ${params.roomDepthMm - maxDepth} mm front clearance remains (600 mm walkway recommended).`);
    } else {
      notes.push(`Depth fit confirmed with ${params.roomDepthMm - maxDepth} mm front walkway clearance.`);
    }
  } else {
    hasWarn = true;
    notes.push("Room dimensions not entered — add room width and depth for a clearance check.");
  }

  return {
    result: hasFail ? "INCOMPATIBLE" : hasWarn ? "CHECK_REQUIRED" : "COMPATIBLE",
    notes,
  };
}

// ============================================================================
// THREE-OPTION BUDGET PACKAGE BUILDER (Uses ONLY real catalog products)
// ============================================================================
export function buildThreeOptionBudgetPackage(
  catalog: CatalogSummaryItem[],
  budgetTargetUsd: number | null,
  currency: string
): BudgetPackageOption[] {
  const priced = catalog
    .filter((item) => typeof item.priceUsd === "number" && item.priceUsd > 0)
    .sort((a, b) => (a.priceUsd || 0) - (b.priceUsd || 0));

  const pickSlice = (startRatio: number, count: number): CatalogSummaryItem[] => {
    if (priced.length === 0) return catalog.slice(0, count);
    const startIdx = Math.min(
      Math.max(0, Math.floor(priced.length * startRatio)),
      Math.max(0, priced.length - count)
    );
    return priced.slice(startIdx, startIdx + count);
  };

  const toOption = (
    tier: BudgetPackageOption["tier"],
    label: string,
    description: string,
    slice: CatalogSummaryItem[]
  ): BudgetPackageOption => {
    const allPriced = slice.length > 0 && slice.every((i) => typeof i.priceUsd === "number");
    const total = allPriced
      ? Number(slice.reduce((sum, i) => sum + (i.priceUsd || 0), 0).toFixed(2))
      : null;
    const withinBudgetNote =
      budgetTargetUsd && total !== null
        ? total <= budgetTargetUsd
          ? `Indicative catalog subtotal fits within your ${currency} ${budgetTargetUsd.toLocaleString()} target (excl. freight/custom finish).`
          : `Exceeds target by USD ${(total - budgetTargetUsd).toFixed(0)} — ask advisor for alternate finishes.`
        : "Indicative catalog subtotal only; confirm current quote and stock before ordering.";

    return {
      tier,
      label,
      description,
      currency: "USD",
      estimatedTotalUsd: total,
      sourceLabel: slice.length > 0 ? "Unified Showroom Catalog (live catalog pricing)" : "No priced catalog items matched",
      availabilityNote: withinBudgetNote,
      items: slice.map((item) => ({
        productId: item.id,
        sku: item.sku,
        name: item.name,
        category: item.category,
        priceUsd: item.priceUsd,
        availabilityLabel: item.availabilityLabel,
        timingLabel: item.timingLabel,
      })),
    };
  };

  return [
    toOption(
      "ESSENTIAL",
      "Essential",
      "Value-focused catalog selection balancing function and shorter lead times.",
      pickSlice(0, 3)
    ),
    toOption(
      "BALANCED",
      "Balanced",
      "Mid-tier curated mix pairing core finishes with upgraded comfort and durability.",
      pickSlice(0.35, 3)
    ),
    toOption(
      "SIGNATURE",
      "Signature",
      "Flagship showroom pieces designed for statement interiors and long-term performance.",
      pickSlice(0.7, 3)
    ),
  ];
}

export function formatAdviceStatusLabel(status: AdviceStatus): string {
  const map: Record<AdviceStatus, string> = {
    DRAFT: "Draft",
    SUBMITTED: "Submitted",
    IN_REVIEW: "In review",
    PROPOSAL_READY: "Proposal ready",
    APPROVED: "Approved",
    COMPLETED: "Completed",
    CANCELLED: "Cancelled",
  };
  return map[status] || status;
}

export function formatSourcingStatusLabel(status: SourcingStatus): string {
  const map: Record<SourcingStatus, string> = {
    DRAFT: "Draft",
    SUBMITTED: "Submitted",
    SUPPLIER_REVIEW: "Supplier review",
    QUOTE_ISSUED: "Quote issued",
    SUBSTITUTE_PENDING: "Substitute decision needed",
    CUSTOMER_APPROVED: "Customer approved",
    ORDERED: "Ordered",
    COMPLETED: "Completed",
    CANCELLED: "Cancelled",
  };
  return map[status] || status;
}

export function formatCommercialReviewLabel(status: CommercialReviewStatus): string {
  const map: Record<CommercialReviewStatus, string> = {
    DRAFT: "Draft",
    PENDING_COMMERCIAL_REVIEW: "Pending commercial review",
    APPROVED_PUBLISHED: "Approved & published",
    REJECTED: "Rejected",
    ARCHIVED: "Archived",
  };
  return map[status] || status;
}

// ============================================================================
// SUPPLIER RFQ RICH PAYLOAD & ADMIN VIEW-LOCK HELPERS (Pure & Deterministic)
// ============================================================================

export const SUPPLIER_RFQ_LOCKED_STATUSES: ReadonlySet<SourcingStatus> = new Set([
  "QUOTE_ISSUED",
  "SUBSTITUTE_PENDING",
  "CUSTOMER_APPROVED",
  "ORDERED",
  "COMPLETED",
  "CANCELLED",
]);

export function extractSourcingRichPayload(details: Record<string, unknown> | null | undefined): {
  linkedProducts: LinkedProductRfqItem[];
  requestedServices: RequestedServiceRfqItem[];
  customRequirements: CustomRequirementRfqItem[];
  adminViewedAt: string | null;
  adminViewedByEmail: string;
  adminViewedByRole: string;
  editLocked: boolean;
} {
  const d = details && typeof details === "object" ? details : {};
  const linkedProducts = Array.isArray(d.linkedProducts)
    ? (d.linkedProducts as LinkedProductRfqItem[])
    : [];
  const requestedServices = Array.isArray(d.requestedServices)
    ? (d.requestedServices as RequestedServiceRfqItem[])
    : [];
  const customRequirements = Array.isArray(d.customRequirements)
    ? (d.customRequirements as CustomRequirementRfqItem[])
    : [];
  const adminViewedAt =
    typeof d.adminViewedAt === "string" && d.adminViewedAt.trim().length > 0
      ? d.adminViewedAt.trim()
      : null;
  const adminViewedByEmail =
    typeof d.adminViewedByEmail === "string" ? d.adminViewedByEmail.trim() : "";
  const adminViewedByRole =
    typeof d.adminViewedByRole === "string" ? d.adminViewedByRole.trim() : "";
  const editLocked = Boolean(adminViewedAt || d.editLocked === true);

  return {
    linkedProducts,
    requestedServices,
    customRequirements,
    adminViewedAt,
    adminViewedByEmail,
    adminViewedByRole,
    editLocked,
  };
}

/**
 * Merges supplier-editable rich RFQ items into the persisted `details` JSON object,
 * while strictly preserving server-managed admin view-lock metadata so clients can never clear it.
 */
export function mergeSourcingRichDetails(
  existingDetails: Record<string, unknown> | null | undefined,
  patch: {
    linkedProducts?: LinkedProductRfqItem[];
    requestedServices?: RequestedServiceRfqItem[];
    customRequirements?: CustomRequirementRfqItem[];
    notes?: string;
    extraDetails?: Record<string, unknown>;
  }
): Record<string, unknown> {
  const base = existingDetails && typeof existingDetails === "object" ? { ...existingDetails } : {};
  const existingRich = extractSourcingRichPayload(base);

  // Strip any client-supplied lock keys from extraDetails to enforce trust boundaries
  const safeExtra: Record<string, unknown> = {};
  if (patch.extraDetails && typeof patch.extraDetails === "object") {
    for (const [k, v] of Object.entries(patch.extraDetails)) {
      if (
        k === "adminViewedAt" ||
        k === "adminViewedByEmail" ||
        k === "adminViewedByRole" ||
        k === "editLocked"
      ) {
        continue;
      }
      safeExtra[k] = v;
    }
  }

  return {
    ...base,
    ...safeExtra,
    ...(patch.notes !== undefined ? { notes: patch.notes } : {}),
    linkedProducts: patch.linkedProducts ?? existingRich.linkedProducts,
    requestedServices: patch.requestedServices ?? existingRich.requestedServices,
    customRequirements: patch.customRequirements ?? existingRich.customRequirements,
    adminViewedAt: existingRich.adminViewedAt,
    adminViewedByEmail: existingRich.adminViewedByEmail,
    adminViewedByRole: existingRich.adminViewedByRole,
    editLocked: existingRich.editLocked,
  };
}

/**
 * Determines whether an actor is allowed to edit/re-edit a supplier RFQ/Quotation.
 * - Suppliers can freely edit drafts and re-edit submitted RFQs ONLY while no admin/authorized
 *   account has viewed the record (`!adminViewedAt && !editLocked`) and it is not already finalized.
 * - Once viewed by an admin/authorized staff account, suppliers are permanently locked from editing.
 */
export function canSupplierEditSourcingRequest(
  record: Pick<SourcingRequestRecord, "status" | "adminViewedAt" | "editLocked">,
  actorIsAdmin = false
): { allowed: boolean; reason: string } {
  if (actorIsAdmin) {
    return { allowed: true, reason: "Authorized administrator access." };
  }
  if (record.adminViewedAt || record.editLocked) {
    return {
      allowed: false,
      reason: "This RFQ has been viewed by an authorized administrator and can no longer be edited.",
    };
  }
  if (SUPPLIER_RFQ_LOCKED_STATUSES.has(record.status)) {
    return {
      allowed: false,
      reason: `This RFQ is in status ${formatSourcingStatusLabel(record.status)} and can no longer be edited.`,
    };
  }
  return { allowed: true, reason: "Editable until viewed by an authorized administrator." };
}

export function countSourcingAttachmentItems(
  record: Pick<
    SourcingRequestRecord,
    "linkedProducts" | "requestedServices" | "customRequirements" | "boqItems"
  >
): { products: number; services: number; custom: number; boq: number; total: number } {
  const products = record.linkedProducts?.length || 0;
  const services = record.requestedServices?.length || 0;
  const custom = record.customRequirements?.length || 0;
  const boq = record.boqItems?.length || 0;
  return {
    products,
    services,
    custom,
    boq,
    total: products + services + custom + boq,
  };
}

