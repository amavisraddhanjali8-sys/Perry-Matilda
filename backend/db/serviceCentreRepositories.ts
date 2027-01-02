import { and, asc, desc, eq, inArray, or } from "drizzle-orm";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { db, isMemoryFallbackActive, markDatabaseOffline } from "./index.ts";
import {
  corporateAccounts,
  corporateMembers,
  serviceAppointmentSlots,
  serviceAuditEvents,
  serviceCardConfigs,
  serviceCentreBookings,
  serviceClaims,
  serviceDefinitions,
  serviceDeliveryEvents,
  serviceEstimateLineItems,
  serviceEstimateVersions,
  serviceIdempotencyKeys,
  servicePayments,
  servicePrivateUploads,
  serviceRequests,
  serviceWorkOrders,
} from "./schema.ts";
import { sha256Hex } from "../utils/securityHelpers.ts";
import { getPublishedFormDefinition } from "../../shared/formEngine/definitions.ts";
import {
  DEFAULT_SERVICE_DEFINITIONS,
  filterServiceDefinitions,
  type BookingConfirmationStatus,
  type DeliveryEventStatus,
  type EstimateChargeCategory,
  type EstimatePriceKind,
  type EstimateVersionStatus,
  type JobCompletionStatus,
  type PaymentReceiptStatus,
  type ServiceAppointmentSlotRecord,
  type ServiceAuditEventRecord,
  type ServiceCategoryCode,
  type ServiceCentreBookingRecord,
  type ServiceChecklistItem,
  type ServiceClaimRecord,
  type ServiceClaimStatus,
  type ServiceClaimType,
  type ServiceCompletionEvidenceItem,
  type ServiceContactConsent,
  type ServiceContactPreferences,
  type ServiceDefinitionRecord,
  type ServiceDeliveryEventRecord,
  type ServiceEstimateLineItemRecord,
  type ServiceEstimateVersionRecord,
  type ServiceFieldDefinition,
  type ServicePaymentMethod,
  type ServicePaymentRecord,
  type ServicePaymentStatus,
  type ServicePrivateStorageStatus,
  type ServicePrivateUploadRecord,
  type ServiceRequestDetail,
  type ServiceRequestRecord,
  type ServiceRequestStatus,
  type ServiceStepDefinition,
  type ServiceWorkOrderRecord,
} from "../../shared/serviceCentreHelpers.ts";
import {
  getDefaultCardConfig,
  getUniqueFieldsForService,
  type ServiceCardBgMode,
  type ServiceCardConfig,
  type ServiceCardEffect,
  type ServiceCardIconKey,
  type UpdateServiceCardConfigInput,
} from "../../shared/serviceCardConfig.ts";
import { getMemoryStore } from "./memoryStore.ts";

// ============================================================================
// PRIVATE BINARY STORAGE AVAILABILITY CHECK
// Never silently store private service photos/docs in public /uploads/.
// ============================================================================

export function isPrivateBinaryStorageConfigured(): boolean {
  const bucket = (process.env.PRIVATE_STORAGE_BUCKET || "").trim();
  const dir = (process.env.PRIVATE_UPLOADS_DIR || "").trim();
  return Boolean(bucket || dir);
}

export function getPrivateStorageStatus(): ServicePrivateStorageStatus {
  if (isPrivateBinaryStorageConfigured()) {
    return {
      configured: true,
      message: "Private file storage is configured for secure uploads.",
    };
  }
  return {
    configured: false,
    message:
      "Private file storage is not connected on this environment. File metadata can be recorded safely, and actual files are not stored in public folders.",
  };
}

// ============================================================================
// SERVICE CENTRE DEVELOPMENT IN-MEMORY FALLBACK STORE
// Used strictly when PostgreSQL is unconfigured or temporarily unreachable.
// ============================================================================

interface StoredServiceRequestInternal extends ServiceRequestRecord {
  resumeTokenHash: string;
}

interface StoredIdempotencyEntry {
  scope: string;
  idempotencyKey: string;
  requestId: number | null;
  responsePayload: Record<string, unknown>;
  createdAt: string;
}

interface ServiceCentreMemoryState {
  nextRequestId: number;
  nextEstimateId: number;
  nextEstimateLineId: number;
  nextBookingId: number;
  nextPaymentId: number;
  nextClaimId: number;
  nextUploadId: number;
  nextAuditId: number;
  nextSlotId: number;
  nextWorkOrderId: number;
  nextDeliveryEventId: number;
  definitions: ServiceDefinitionRecord[];
  requests: StoredServiceRequestInternal[];
  estimates: ServiceEstimateVersionRecord[];
  bookings: ServiceCentreBookingRecord[];
  payments: ServicePaymentRecord[];
  claims: ServiceClaimRecord[];
  uploads: ServicePrivateUploadRecord[];
  auditEvents: ServiceAuditEventRecord[];
  appointmentSlots: ServiceAppointmentSlotRecord[];
  workOrders: ServiceWorkOrderRecord[];
  deliveryEvents: ServiceDeliveryEventRecord[];
  idempotencyKeys: StoredIdempotencyEntry[];
  cardConfigs: Record<string, ServiceCardConfig>;
}

declare global {
  var _perryServiceCentreMem: ServiceCentreMemoryState | undefined;
}

function getMem(): ServiceCentreMemoryState {
  if (!global._perryServiceCentreMem) {
    global._perryServiceCentreMem = {
      nextRequestId: 1,
      nextEstimateId: 1,
      nextEstimateLineId: 1,
      nextBookingId: 1,
      nextPaymentId: 1,
      nextClaimId: 1,
      nextUploadId: 1,
      nextAuditId: 1,
      nextSlotId: 1,
      nextWorkOrderId: 1,
      nextDeliveryEventId: 1,
      definitions: DEFAULT_SERVICE_DEFINITIONS.map((d) => ({
        ...d,
        fields: d.fields.map((f) => ({ ...f })),
        steps: d.steps.map((s) => ({ ...s })),
      })),
      requests: [],
      estimates: [],
      bookings: [],
      payments: [],
      claims: [],
      uploads: [],
      auditEvents: [],
      appointmentSlots: [],
      workOrders: [],
      deliveryEvents: [],
      idempotencyKeys: [],
      cardConfigs: {},
    };
  }
  const mem = global._perryServiceCentreMem;
  if (!Array.isArray(mem.appointmentSlots)) mem.appointmentSlots = [];
  if (!Array.isArray(mem.workOrders)) mem.workOrders = [];
  if (!Array.isArray(mem.deliveryEvents)) mem.deliveryEvents = [];
  if (!Array.isArray(mem.idempotencyKeys)) mem.idempotencyKeys = [];
  if (!mem.cardConfigs || typeof mem.cardConfigs !== "object") mem.cardConfigs = {};
  if (Array.isArray(mem.definitions)) {
    for (const def of DEFAULT_SERVICE_DEFINITIONS) {
      if (!mem.definitions.some((existing) => existing.slug === def.slug)) {
        mem.definitions.push({
          ...def,
          fields: def.fields.map((f) => ({ ...f })),
          steps: def.steps.map((s) => ({ ...s })),
        });
      }
    }
  }
  if (typeof mem.nextSlotId !== "number") mem.nextSlotId = 1;
  if (typeof mem.nextWorkOrderId !== "number") mem.nextWorkOrderId = 1;
  if (typeof mem.nextDeliveryEventId !== "number") mem.nextDeliveryEventId = 1;
  return mem;
}

function genRef(prefix: string): string {
  const datePart = new Date().toISOString().slice(2, 10).replace(/-/g, "");
  const rand = randomBytes(3).toString("hex").toUpperCase();
  return `${prefix}-${datePart}-${rand}`;
}

export function generateResumeToken(): { raw: string; hash: string } {
  const raw = randomBytes(24).toString("base64url");
  return { raw, hash: sha256Hex(raw) };
}

export function verifyResumeToken(rawToken: string | undefined | null, storedHash: string | null | undefined): boolean {
  if (!rawToken || !storedHash) return false;
  const trimmed = rawToken.trim();
  if (!trimmed) return false;
  const computed = sha256Hex(trimmed);
  try {
    const a = Buffer.from(computed, "hex");
    const b = Buffer.from(storedHash, "hex");
    if (a.length !== b.length || a.length === 0) return false;
    return timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

function toNum(v: unknown, fallback = 0): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function mapDefRow(r: typeof serviceDefinitions.$inferSelect): ServiceDefinitionRecord {
  return {
    id: r.id,
    slug: r.slug,
    category: r.category as ServiceCategoryCode,
    title: r.title,
    summary: r.summary,
    description: r.description,
    estimatedDurationLabel: r.estimatedDurationLabel,
    startingPrice: toNum(r.startingPrice, 0),
    currency: r.currency || "LKR",
    requiresSiteVisit: Boolean(r.requiresSiteVisit),
    requiresEstimate: Boolean(r.requiresEstimate),
    fields: (Array.isArray(r.fields) ? r.fields : []) as unknown as ServiceFieldDefinition[],
    steps: (Array.isArray(r.steps) ? r.steps : []) as unknown as ServiceStepDefinition[],
    isActive: Boolean(r.isActive),
  };
}

function mapRequestRow(r: typeof serviceRequests.$inferSelect): StoredServiceRequestInternal {
  return {
    id: r.id,
    referenceCode: r.referenceCode,
    userId: r.userId ?? null,
    companyId: r.companyId ?? null,
    serviceId: r.serviceId,
    serviceSlug: r.serviceSlug,
    serviceTitle: r.serviceTitle,
    serviceCategory: r.serviceCategory as ServiceCategoryCode,
    contactName: r.contactName,
    contactEmail: r.contactEmail,
    contactPhone: r.contactPhone,
    location: r.location,
    summary: r.summary,
    formData: (r.formData && typeof r.formData === "object" ? r.formData : {}) as Record<string, unknown>,
    currentStep: r.currentStep,
    totalSteps: r.totalSteps,
    status: r.status as ServiceRequestStatus,
    paymentReceiptStatus: r.paymentReceiptStatus as PaymentReceiptStatus,
    bookingConfirmationStatus: r.bookingConfirmationStatus as BookingConfirmationStatus,
    createdAt: r.createdAt instanceof Date ? r.createdAt.toISOString() : String(r.createdAt),
    updatedAt: r.updatedAt instanceof Date ? r.updatedAt.toISOString() : String(r.updatedAt),
    resumeTokenHash: r.resumeTokenHash || "",
  };
}

function stripRequestSecret(req: StoredServiceRequestInternal): ServiceRequestRecord {
  const { resumeTokenHash: _hidden, ...pub } = req;
  void _hidden;
  return pub;
}

function mapLineRow(r: typeof serviceEstimateLineItems.$inferSelect): ServiceEstimateLineItemRecord {
  return {
    id: r.id,
    estimateVersionId: r.estimateVersionId,
    chargeCategory: (r.chargeCategory || "LABOR") as EstimateChargeCategory,
    label: r.label,
    description: r.description,
    quantity: toNum(r.quantity, 1),
    unitPrice: toNum(r.unitPrice, 0),
    lineTotal: toNum(r.lineTotal, 0),
    sortOrder: r.sortOrder,
  };
}

function mapEstimateRow(
  r: typeof serviceEstimateVersions.$inferSelect,
  lineItems: ServiceEstimateLineItemRecord[]
): ServiceEstimateVersionRecord {
  return {
    id: r.id,
    requestId: r.requestId,
    versionNumber: r.versionNumber,
    status: r.status as EstimateVersionStatus,
    priceKind: (r.priceKind || "ESTIMATE") as EstimatePriceKind,
    currency: r.currency || "LKR",
    subtotalAmount: toNum(r.subtotalAmount, 0),
    taxAmount: toNum(r.taxAmount, 0),
    totalAmount: toNum(r.totalAmount, 0),
    depositAmount: toNum(r.depositAmount, 0),
    validUntil: r.validUntil ?? null,
    exclusions: r.exclusions || "",
    corporatePoRequired: Boolean(r.corporatePoRequired),
    corporatePoRule: r.corporatePoRule || "",
    notes: r.notes || "",
    createdByUserId: r.createdByUserId ?? null,
    acceptedAt: r.acceptedAt ? (r.acceptedAt instanceof Date ? r.acceptedAt.toISOString() : String(r.acceptedAt)) : null,
    acceptedByUserId: r.acceptedByUserId ?? null,
    lineItems,
    createdAt: r.createdAt instanceof Date ? r.createdAt.toISOString() : String(r.createdAt),
  };
}

function mapSlotRow(r: typeof serviceAppointmentSlots.$inferSelect): ServiceAppointmentSlotRecord {
  return {
    id: r.id,
    slotDate: r.slotDate,
    timeWindow: r.timeWindow,
    serviceCategory: r.serviceCategory || "ALL",
    capacity: r.capacity,
    bookedCount: r.bookedCount,
    assignedStaffName: r.assignedStaffName || "",
    isActive: Boolean(r.isActive),
    createdAt: r.createdAt instanceof Date ? r.createdAt.toISOString() : String(r.createdAt),
    updatedAt: r.updatedAt instanceof Date ? r.updatedAt.toISOString() : String(r.updatedAt),
  };
}

function mapWorkOrderRow(r: typeof serviceWorkOrders.$inferSelect): ServiceWorkOrderRecord {
  return {
    id: r.id,
    requestId: r.requestId,
    onSiteContactName: r.onSiteContactName || "",
    onSiteContactPhone: r.onSiteContactPhone || "",
    onSiteContactRelation: r.onSiteContactRelation || "",
    contactConsent: (r.contactConsent && typeof r.contactConsent === "object"
      ? r.contactConsent
      : { consentGiven: false, consentTimestamp: null, shareOnSiteContactWithCrew: false }) as ServiceContactConsent,
    contactPreferences: (r.contactPreferences && typeof r.contactPreferences === "object"
      ? r.contactPreferences
      : { email: true, phone: false, sms: false, whatsapp: false }) as ServiceContactPreferences,
    corporatePoNumber: r.corporatePoNumber || "",
    jobStatus: (r.jobStatus || "NOT_STARTED") as JobCompletionStatus,
    assignedStaffUserId: r.assignedStaffUserId ?? null,
    assignedStaffName: r.assignedStaffName || "",
    assignedStaffContact: r.assignedStaffContact || "",
    visitNotes: r.visitNotes || "",
    checklist: (Array.isArray(r.checklist) ? r.checklist : []) as ServiceChecklistItem[],
    completionEvidence: (Array.isArray(r.completionEvidence) ? r.completionEvidence : []) as ServiceCompletionEvidenceItem[],
    completionSummary: r.completionSummary || "",
    completedAt: r.completedAt ? (r.completedAt instanceof Date ? r.completedAt.toISOString() : String(r.completedAt)) : null,
    createdAt: r.createdAt instanceof Date ? r.createdAt.toISOString() : String(r.createdAt),
    updatedAt: r.updatedAt instanceof Date ? r.updatedAt.toISOString() : String(r.updatedAt),
  };
}

function mapDeliveryEventRow(r: typeof serviceDeliveryEvents.$inferSelect): ServiceDeliveryEventRecord {
  return {
    id: r.id,
    eventRef: r.eventRef,
    requestId: r.requestId,
    bookingId: r.bookingId ?? null,
    eventStatus: r.eventStatus as DeliveryEventStatus,
    summary: r.summary,
    locationNote: r.locationNote || "",
    recordedByEmail: r.recordedByEmail || "",
    recordedAt: r.recordedAt instanceof Date ? r.recordedAt.toISOString() : String(r.recordedAt),
  };
}

function mapBookingRow(r: typeof serviceCentreBookings.$inferSelect): ServiceCentreBookingRecord {
  return {
    id: r.id,
    bookingRef: r.bookingRef,
    requestId: r.requestId,
    userId: r.userId ?? null,
    companyId: r.companyId ?? null,
    preferredDate: r.preferredDate,
    timeWindow: r.timeWindow,
    serviceAddress: r.serviceAddress,
    confirmationStatus: r.confirmationStatus as BookingConfirmationStatus,
    paymentReceiptStatus: r.paymentReceiptStatus as PaymentReceiptStatus,
    cancellationReason: r.cancellationReason || "",
    rescheduleCount: r.rescheduleCount,
    notes: r.notes || "",
    createdAt: r.createdAt instanceof Date ? r.createdAt.toISOString() : String(r.createdAt),
    updatedAt: r.updatedAt instanceof Date ? r.updatedAt.toISOString() : String(r.updatedAt),
  };
}

function mapPaymentRow(r: typeof servicePayments.$inferSelect): ServicePaymentRecord {
  return {
    id: r.id,
    paymentRef: r.paymentRef,
    requestId: r.requestId,
    estimateVersionId: r.estimateVersionId ?? null,
    bookingId: r.bookingId ?? null,
    userId: r.userId ?? null,
    companyId: r.companyId ?? null,
    method: r.method as ServicePaymentMethod,
    currency: r.currency || "LKR",
    amount: toNum(r.amount, 0),
    paymentStatus: r.paymentStatus as ServicePaymentStatus,
    receiptStatus: r.receiptStatus as ServicePaymentRecord["receiptStatus"],
    receiptUploadId: r.receiptUploadId ?? null,
    providerRef: r.providerRef || "",
    createdAt: r.createdAt instanceof Date ? r.createdAt.toISOString() : String(r.createdAt),
    updatedAt: r.updatedAt instanceof Date ? r.updatedAt.toISOString() : String(r.updatedAt),
  };
}

function mapClaimRow(r: typeof serviceClaims.$inferSelect): ServiceClaimRecord {
  return {
    id: r.id,
    claimRef: r.claimRef,
    requestId: r.requestId ?? null,
    bookingId: r.bookingId ?? null,
    userId: r.userId ?? null,
    companyId: r.companyId ?? null,
    claimType: r.claimType as ServiceClaimType,
    subject: r.subject,
    description: r.description,
    status: r.status as ServiceClaimStatus,
    resolutionNote: r.resolutionNote || "",
    createdAt: r.createdAt instanceof Date ? r.createdAt.toISOString() : String(r.createdAt),
    updatedAt: r.updatedAt instanceof Date ? r.updatedAt.toISOString() : String(r.updatedAt),
  };
}

function mapUploadRow(r: typeof servicePrivateUploads.$inferSelect): ServicePrivateUploadRecord {
  return {
    id: r.id,
    uploadRef: r.uploadRef,
    requestId: r.requestId ?? null,
    claimId: r.claimId ?? null,
    userId: r.userId ?? null,
    companyId: r.companyId ?? null,
    fileName: r.fileName,
    mimeType: r.mimeType,
    sizeBytes: r.sizeBytes,
    storageScope: r.storageScope as ServicePrivateUploadRecord["storageScope"],
    storageKey: r.storageKey,
    checksumSha256: r.checksumSha256,
    createdAt: r.createdAt instanceof Date ? r.createdAt.toISOString() : String(r.createdAt),
  };
}

function mapAuditRow(r: typeof serviceAuditEvents.$inferSelect): ServiceAuditEventRecord {
  return {
    id: r.id,
    eventRef: r.eventRef,
    entityType: r.entityType,
    entityId: r.entityId,
    requestId: r.requestId ?? null,
    companyId: r.companyId ?? null,
    actorUserId: r.actorUserId ?? null,
    actorEmail: r.actorEmail || "",
    actorRole: r.actorRole || "guest",
    action: r.action,
    summary: r.summary || "",
    metadata: (r.metadata && typeof r.metadata === "object" ? r.metadata : {}) as Record<string, unknown>,
    createdAt: r.createdAt instanceof Date ? r.createdAt.toISOString() : String(r.createdAt),
  };
}

// ============================================================================
// COMPANY MEMBERSHIP BOUNDARY RESOLUTION (reusing corporate_accounts / members)
// ============================================================================

export async function resolveUserCompanyIds(userId?: number | null, email?: string | null): Promise<number[]> {
  const cleanEmail = (email || "").trim().toLowerCase();
  if (!userId && !cleanEmail) return [];

  if (!isMemoryFallbackActive()) {
    try {
      const ids = new Set<number>();
      if (userId || cleanEmail) {
        const memberRows = await db
          .select({ corporateAccountId: corporateMembers.corporateAccountId })
          .from(corporateMembers)
          .where(
            and(
              eq(corporateMembers.isActive, true),
              or(
                ...(userId ? [eq(corporateMembers.userId, userId)] : []),
                ...(cleanEmail ? [eq(corporateMembers.email, cleanEmail)] : [])
              )
            )
          );
        for (const m of memberRows) ids.add(m.corporateAccountId);
      }
      if (cleanEmail) {
        const acctRows = await db
          .select({ id: corporateAccounts.id })
          .from(corporateAccounts)
          .where(eq(corporateAccounts.primaryContactEmail, cleanEmail));
        for (const a of acctRows) ids.add(a.id);
      }
      return Array.from(ids);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  const store = getMemoryStore();
  const ids = new Set<number>();
  for (const m of store.corporateMembers) {
    if (!m.isActive) continue;
    if ((userId && m.userId === userId) || (cleanEmail && m.email.toLowerCase() === cleanEmail)) {
      ids.add(m.corporateAccountId);
    }
  }
  for (const a of store.corporateAccounts) {
    if (cleanEmail && a.primaryContactEmail.toLowerCase() === cleanEmail) {
      ids.add(a.id);
    }
  }
  return Array.from(ids);
}

// ============================================================================
// SERVICE DEFINITIONS
// ============================================================================

async function ensureServiceDefinitionsSeededDb(): Promise<void> {
  if (isMemoryFallbackActive()) return;
  const existing = await db.select({ id: serviceDefinitions.id }).from(serviceDefinitions).limit(1);
  if (existing.length > 0) return;
  for (const svc of DEFAULT_SERVICE_DEFINITIONS) {
    await db
      .insert(serviceDefinitions)
      .values({
        slug: svc.slug,
        category: svc.category,
        title: svc.title,
        summary: svc.summary,
        description: svc.description,
        estimatedDurationLabel: svc.estimatedDurationLabel,
        startingPrice: svc.startingPrice.toFixed(2),
        currency: svc.currency,
        requiresSiteVisit: svc.requiresSiteVisit,
        requiresEstimate: svc.requiresEstimate,
        fields: svc.fields as unknown as Array<Record<string, unknown>>,
        steps: svc.steps as unknown as Array<Record<string, unknown>>,
        isActive: svc.isActive,
      })
      .onConflictDoNothing({ target: serviceDefinitions.slug });
  }
}

function mapCardConfigRow(r: typeof serviceCardConfigs.$inferSelect): ServiceCardConfig {
  return {
    slug: r.slug,
    line1: r.line1,
    line2: r.line2,
    ctaLabel: r.ctaLabel,
    tagline: r.tagline,
    backgroundMode: (r.backgroundMode === "image" || r.backgroundMode === "color"
      ? r.backgroundMode
      : "gradient") as ServiceCardBgMode,
    bgColor: r.bgColor,
    gradientFrom: r.gradientFrom,
    gradientTo: r.gradientTo,
    gradientAngle: Number(r.gradientAngle) || 130,
    textColor: r.textColor,
    line2Color: r.line2Color,
    buttonBgColor: r.buttonBgColor,
    buttonIconColor: r.buttonIconColor,
    buttonTextColor: r.buttonTextColor,
    imageUrl: r.imageUrl || "",
    overlayColor: r.overlayColor,
    overlayOpacity: Math.min(Math.max(toNum(r.overlayOpacity, 0.45), 0), 0.92),
    effect: r.effect as ServiceCardEffect,
    iconKey: r.iconKey as ServiceCardIconKey,
    updatedAt: r.updatedAt instanceof Date ? r.updatedAt.toISOString() : String(r.updatedAt),
  };
}

export async function listServiceCardConfigsMap(): Promise<Record<string, ServiceCardConfig>> {
  const out: Record<string, ServiceCardConfig> = {};
  for (const def of DEFAULT_SERVICE_DEFINITIONS) {
    out[def.slug] = getDefaultCardConfig(def.slug, def.title);
  }
  if (!isMemoryFallbackActive()) {
    try {
      const rows = await db.select().from(serviceCardConfigs);
      for (const row of rows) {
        out[row.slug] = mapCardConfigRow(row);
      }
      return out;
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  const memConfigs = getMem().cardConfigs;
  for (const [slug, cfg] of Object.entries(memConfigs)) {
    out[slug] = { ...cfg };
  }
  return out;
}

export async function upsertServiceCardConfig(
  slug: string,
  input: UpdateServiceCardConfigInput,
  actorEmail = ""
): Promise<ServiceCardConfig> {
  const cleanSlug = slug.trim().toLowerCase();
  const now = new Date();
  const record: ServiceCardConfig = { slug: cleanSlug, ...input, updatedAt: now.toISOString() };

  if (!isMemoryFallbackActive()) {
    try {
      const [row] = await db
        .insert(serviceCardConfigs)
        .values({
          slug: cleanSlug,
          line1: input.line1,
          line2: input.line2,
          ctaLabel: input.ctaLabel,
          tagline: input.tagline,
          backgroundMode: input.backgroundMode,
          bgColor: input.bgColor,
          gradientFrom: input.gradientFrom,
          gradientTo: input.gradientTo,
          gradientAngle: Math.round(input.gradientAngle),
          textColor: input.textColor,
          line2Color: input.line2Color,
          buttonBgColor: input.buttonBgColor,
          buttonIconColor: input.buttonIconColor,
          buttonTextColor: input.buttonTextColor,
          imageUrl: input.imageUrl,
          overlayColor: input.overlayColor,
          overlayOpacity: input.overlayOpacity.toFixed(2),
          effect: input.effect,
          iconKey: input.iconKey,
          updatedByEmail: actorEmail,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: serviceCardConfigs.slug,
          set: {
            line1: input.line1,
            line2: input.line2,
            ctaLabel: input.ctaLabel,
            tagline: input.tagline,
            backgroundMode: input.backgroundMode,
            bgColor: input.bgColor,
            gradientFrom: input.gradientFrom,
            gradientTo: input.gradientTo,
            gradientAngle: Math.round(input.gradientAngle),
            textColor: input.textColor,
            line2Color: input.line2Color,
            buttonBgColor: input.buttonBgColor,
            buttonIconColor: input.buttonIconColor,
            buttonTextColor: input.buttonTextColor,
            imageUrl: input.imageUrl,
            overlayColor: input.overlayColor,
            overlayOpacity: input.overlayOpacity.toFixed(2),
            effect: input.effect,
            iconKey: input.iconKey,
            updatedByEmail: actorEmail,
            updatedAt: now,
          },
        })
        .returning();
      if (row) return mapCardConfigRow(row);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  getMem().cardConfigs[cleanSlug] = record;
  return record;
}

export async function resetServiceCardConfig(slug: string): Promise<ServiceCardConfig> {
  const cleanSlug = slug.trim().toLowerCase();
  const def = DEFAULT_SERVICE_DEFINITIONS.find((d) => d.slug === cleanSlug);
  const reset = getDefaultCardConfig(cleanSlug, def?.title);
  if (!isMemoryFallbackActive()) {
    try {
      await db.delete(serviceCardConfigs).where(eq(serviceCardConfigs.slug, cleanSlug));
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  delete getMem().cardConfigs[cleanSlug];
  return reset;
}

function enrichServiceDefinition(
  def: ServiceDefinitionRecord,
  configMap: Record<string, ServiceCardConfig>
): ServiceDefinitionRecord {
  const dynamicForm = getPublishedFormDefinition(def.slug);
  const derivedDivision =
    def.divisionCode ||
    dynamicForm?.divisionCode ||
    (def.slug === "site-measurement" || def.slug === "repair-and-parts" || def.slug === "delivery-and-assembly" || def.slug === "furniture-relocation" || def.slug === "removal-and-disposal"
      ? "R"
      : def.slug === "deep-cleaning-and-polish"
      ? "M"
      : def.slug === "space-layout-consultation"
      ? "DQ"
      : def.slug === "delivery-coordination" || def.slug === "restoration-and-refinishing" || def.slug === "re-upholstery"
      ? "PL"
      : "E");
  return {
    ...def,
    divisionCode: derivedDivision,
    hasDynamicForm: Boolean(dynamicForm),
    fields: getUniqueFieldsForService(def.slug, def.fields),
    cardConfig: configMap[def.slug] || getDefaultCardConfig(def.slug, def.title),
  };
}

export async function listServiceDefinitions(options: { q?: string; category?: string } = {}): Promise<ServiceDefinitionRecord[]> {
  const configMap = await listServiceCardConfigsMap();
  if (!isMemoryFallbackActive()) {
    try {
      await ensureServiceDefinitionsSeededDb();
      const rows = await db
        .select()
        .from(serviceDefinitions)
        .where(eq(serviceDefinitions.isActive, true))
        .orderBy(asc(serviceDefinitions.id));
      const enriched = rows.map(mapDefRow).map((d) => enrichServiceDefinition(d, configMap));
      return filterServiceDefinitions(enriched, options);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  const enrichedMem = getMem().definitions.map((d) => enrichServiceDefinition(d, configMap));
  return filterServiceDefinitions(enrichedMem, options);
}

export async function getServiceDefinitionBySlug(slug: string): Promise<ServiceDefinitionRecord | null> {
  const clean = slug.trim().toLowerCase();
  if (!clean) return null;
  const configMap = await listServiceCardConfigsMap();
  if (!isMemoryFallbackActive()) {
    try {
      await ensureServiceDefinitionsSeededDb();
      const [row] = await db
        .select()
        .from(serviceDefinitions)
        .where(eq(serviceDefinitions.slug, clean))
        .limit(1);
      return row ? enrichServiceDefinition(mapDefRow(row), configMap) : null;
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  const found = getMem().definitions.find((d) => d.slug.toLowerCase() === clean) || null;
  return found ? enrichServiceDefinition(found, configMap) : null;
}

export async function getServiceDefinitionById(id: number): Promise<ServiceDefinitionRecord | null> {
  const configMap = await listServiceCardConfigsMap();
  if (!isMemoryFallbackActive()) {
    try {
      const [row] = await db.select().from(serviceDefinitions).where(eq(serviceDefinitions.id, id)).limit(1);
      return row ? enrichServiceDefinition(mapDefRow(row), configMap) : null;
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  const found = getMem().definitions.find((d) => d.id === id) || null;
  return found ? enrichServiceDefinition(found, configMap) : null;
}

// ============================================================================
// AUDIT EVENTS
// ============================================================================

export async function recordServiceAuditEvent(input: {
  entityType: string;
  entityId: string;
  requestId?: number | null;
  companyId?: number | null;
  actorUserId?: number | null;
  actorEmail?: string;
  actorRole?: string;
  action: string;
  summary: string;
  metadata?: Record<string, unknown>;
}): Promise<ServiceAuditEventRecord> {
  const eventRef = genRef("AEV");
  const nowIso = new Date().toISOString();
  if (!isMemoryFallbackActive()) {
    try {
      const [row] = await db
        .insert(serviceAuditEvents)
        .values({
          eventRef,
          entityType: input.entityType,
          entityId: input.entityId,
          requestId: input.requestId ?? null,
          companyId: input.companyId ?? null,
          actorUserId: input.actorUserId ?? null,
          actorEmail: input.actorEmail || "",
          actorRole: input.actorRole || "guest",
          action: input.action,
          summary: input.summary,
          metadata: input.metadata || {},
        })
        .returning();
      if (row) return mapAuditRow(row);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  const mem = getMem();
  const record: ServiceAuditEventRecord = {
    id: mem.nextAuditId++,
    eventRef,
    entityType: input.entityType,
    entityId: input.entityId,
    requestId: input.requestId ?? null,
    companyId: input.companyId ?? null,
    actorUserId: input.actorUserId ?? null,
    actorEmail: input.actorEmail || "",
    actorRole: input.actorRole || "guest",
    action: input.action,
    summary: input.summary,
    metadata: input.metadata || {},
    createdAt: nowIso,
  };
  mem.auditEvents.unshift(record);
  return record;
}

export async function listServiceAuditEvents(options: { requestId?: number; limit?: number } = {}): Promise<ServiceAuditEventRecord[]> {
  const limit = Math.min(Math.max(options.limit || 100, 1), 250);
  if (!isMemoryFallbackActive()) {
    try {
      const rows = options.requestId
        ? await db
            .select()
            .from(serviceAuditEvents)
            .where(eq(serviceAuditEvents.requestId, options.requestId))
            .orderBy(desc(serviceAuditEvents.id))
            .limit(limit)
        : await db.select().from(serviceAuditEvents).orderBy(desc(serviceAuditEvents.id)).limit(limit);
      return rows.map(mapAuditRow);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  const mem = getMem();
  const filtered = options.requestId
    ? mem.auditEvents.filter((e) => e.requestId === options.requestId)
    : mem.auditEvents;
  return filtered.slice(0, limit);
}

// ============================================================================
// SERVICE REQUESTS
// ============================================================================

export async function createServiceRequestRecord(input: {
  userId: number | null;
  companyId: number | null;
  service: ServiceDefinitionRecord;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  location: string;
  summary: string;
  formData: Record<string, unknown>;
  currentStep: number;
  status: "DRAFT" | "SUBMITTED";
  actorEmail?: string;
  actorRole?: string;
}): Promise<ServiceRequestRecord> {
  const referenceCode = genRef("SRQ");
  const { raw: resumeToken, hash: resumeTokenHash } = generateResumeToken();
  const totalSteps = Math.max(input.service.steps.length, 3);
  const clampedStep = Math.min(Math.max(input.currentStep, 1), totalSteps);
  const paymentReceiptStatus: PaymentReceiptStatus =
    input.status === "SUBMITTED" && !input.service.requiresEstimate ? "UNPAID" : "NOT_REQUIRED";
  const now = new Date();

  let saved: StoredServiceRequestInternal | null = null;
  if (!isMemoryFallbackActive()) {
    try {
      const [row] = await db
        .insert(serviceRequests)
        .values({
          referenceCode,
          userId: input.userId,
          companyId: input.companyId,
          serviceId: input.service.id,
          serviceSlug: input.service.slug,
          serviceTitle: input.service.title,
          serviceCategory: input.service.category,
          contactName: input.contactName,
          contactEmail: input.contactEmail.toLowerCase(),
          contactPhone: input.contactPhone,
          location: input.location,
          summary: input.summary,
          formData: input.formData,
          currentStep: clampedStep,
          totalSteps,
          status: input.status,
          paymentReceiptStatus,
          bookingConfirmationStatus: "NOT_BOOKED",
          resumeTokenHash,
        })
        .returning();
      if (row) saved = mapRequestRow(row);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  if (!saved) {
    const mem = getMem();
    saved = {
      id: mem.nextRequestId++,
      referenceCode,
      userId: input.userId,
      companyId: input.companyId,
      serviceId: input.service.id,
      serviceSlug: input.service.slug,
      serviceTitle: input.service.title,
      serviceCategory: input.service.category,
      contactName: input.contactName,
      contactEmail: input.contactEmail.toLowerCase(),
      contactPhone: input.contactPhone,
      location: input.location,
      summary: input.summary,
      formData: { ...input.formData },
      currentStep: clampedStep,
      totalSteps,
      status: input.status,
      paymentReceiptStatus,
      bookingConfirmationStatus: "NOT_BOOKED",
      resumeTokenHash,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };
    mem.requests.unshift(saved);
  }

  await recordServiceAuditEvent({
    entityType: "SERVICE_REQUEST",
    entityId: saved.referenceCode,
    requestId: saved.id,
    companyId: saved.companyId,
    actorUserId: input.userId,
    actorEmail: input.actorEmail || input.contactEmail,
    actorRole: input.actorRole || (input.userId ? "customer" : "guest"),
    action: input.status === "SUBMITTED" ? "REQUEST_SUBMITTED" : "REQUEST_DRAFT_SAVED",
    summary:
      input.status === "SUBMITTED"
        ? `Submitted request ${saved.referenceCode} for ${input.service.title}.`
        : `Saved draft ${saved.referenceCode} for ${input.service.title}.`,
  });

  return {
    ...stripRequestSecret(saved),
    resumeToken,
  };
}

export async function getServiceRequestInternalByIdOrRef(idOrRef: string | number): Promise<StoredServiceRequestInternal | null> {
  const raw = String(idOrRef).trim();
  if (!raw) return null;
  const numericId = /^\d+$/.test(raw) ? Number(raw) : null;

  if (!isMemoryFallbackActive()) {
    try {
      const rows =
        numericId !== null
          ? await db.select().from(serviceRequests).where(eq(serviceRequests.id, numericId)).limit(1)
          : await db.select().from(serviceRequests).where(eq(serviceRequests.referenceCode, raw.toUpperCase())).limit(1);
      if (rows[0]) return mapRequestRow(rows[0]);
      return null;
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  const mem = getMem();
  return (
    mem.requests.find((r) =>
      numericId !== null ? r.id === numericId : r.referenceCode.toUpperCase() === raw.toUpperCase()
    ) || null
  );
}

export async function getServiceRequestDetailById(requestId: number): Promise<ServiceRequestDetail | null> {
  const reqInternal = await getServiceRequestInternalByIdOrRef(requestId);
  if (!reqInternal) return null;

  const service =
    (await getServiceDefinitionById(reqInternal.serviceId)) ||
    (await getServiceDefinitionBySlug(reqInternal.serviceSlug));

  let estimates: ServiceEstimateVersionRecord[] = [];
  let bookings: ServiceCentreBookingRecord[] = [];
  let payments: ServicePaymentRecord[] = [];
  let claims: ServiceClaimRecord[] = [];
  let uploads: ServicePrivateUploadRecord[] = [];
  let auditEvents: ServiceAuditEventRecord[] = [];

  if (!isMemoryFallbackActive()) {
    try {
      const [estRows, bookRows, payRows, claimRows, upRows, audRows, woRows, delRows] = await Promise.all([
        db
          .select()
          .from(serviceEstimateVersions)
          .where(eq(serviceEstimateVersions.requestId, requestId))
          .orderBy(desc(serviceEstimateVersions.versionNumber)),
        db
          .select()
          .from(serviceCentreBookings)
          .where(eq(serviceCentreBookings.requestId, requestId))
          .orderBy(desc(serviceCentreBookings.id)),
        db
          .select()
          .from(servicePayments)
          .where(eq(servicePayments.requestId, requestId))
          .orderBy(desc(servicePayments.id)),
        db
          .select()
          .from(serviceClaims)
          .where(eq(serviceClaims.requestId, requestId))
          .orderBy(desc(serviceClaims.id)),
        db
          .select()
          .from(servicePrivateUploads)
          .where(eq(servicePrivateUploads.requestId, requestId))
          .orderBy(desc(servicePrivateUploads.id)),
        db
          .select()
          .from(serviceAuditEvents)
          .where(eq(serviceAuditEvents.requestId, requestId))
          .orderBy(desc(serviceAuditEvents.id)),
        db
          .select()
          .from(serviceWorkOrders)
          .where(eq(serviceWorkOrders.requestId, requestId))
          .limit(1),
        db
          .select()
          .from(serviceDeliveryEvents)
          .where(eq(serviceDeliveryEvents.requestId, requestId))
          .orderBy(desc(serviceDeliveryEvents.recordedAt), desc(serviceDeliveryEvents.id)),
      ]);

      const estIds = estRows.map((e) => e.id);
      const allLines = estIds.length
        ? await db
            .select()
            .from(serviceEstimateLineItems)
            .where(inArray(serviceEstimateLineItems.estimateVersionId, estIds))
            .orderBy(asc(serviceEstimateLineItems.sortOrder), asc(serviceEstimateLineItems.id))
        : [];
      const lineMap = new Map<number, ServiceEstimateLineItemRecord[]>();
      for (const l of allLines) {
        const list = lineMap.get(l.estimateVersionId) || [];
        list.push(mapLineRow(l));
        lineMap.set(l.estimateVersionId, list);
      }

      estimates = estRows.map((e) => mapEstimateRow(e, lineMap.get(e.id) || []));
      bookings = bookRows.map(mapBookingRow);
      payments = payRows.map(mapPaymentRow);
      claims = claimRows.map(mapClaimRow);
      uploads = upRows.map(mapUploadRow);
      auditEvents = audRows.map(mapAuditRow);
      const workOrder = woRows[0] ? mapWorkOrderRow(woRows[0]) : null;
      const deliveryEvents = delRows.map(mapDeliveryEventRow);

      return {
        ...stripRequestSecret(reqInternal),
        jobStatus: workOrder?.jobStatus ?? "NOT_STARTED",
        assignedStaffName: workOrder?.assignedStaffName ?? "",
        service,
        estimates,
        bookings,
        payments,
        claims,
        uploads,
        auditEvents,
        workOrder,
        deliveryEvents,
        privateStorageStatus: getPrivateStorageStatus(),
      };
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  const mem = getMem();
  const workOrder = mem.workOrders.find((w) => w.requestId === requestId) || null;
  return {
    ...stripRequestSecret(reqInternal),
    jobStatus: workOrder?.jobStatus ?? "NOT_STARTED",
    assignedStaffName: workOrder?.assignedStaffName ?? "",
    service,
    estimates: mem.estimates.filter((e) => e.requestId === requestId).sort((a, b) => b.versionNumber - a.versionNumber),
    bookings: mem.bookings.filter((b) => b.requestId === requestId).sort((a, b) => b.id - a.id),
    payments: mem.payments.filter((p) => p.requestId === requestId).sort((a, b) => b.id - a.id),
    claims: mem.claims.filter((c) => c.requestId === requestId).sort((a, b) => b.id - a.id),
    uploads: mem.uploads.filter((u) => u.requestId === requestId).sort((a, b) => b.id - a.id),
    auditEvents: mem.auditEvents.filter((a) => a.requestId === requestId).sort((a, b) => b.id - a.id),
    workOrder,
    deliveryEvents: mem.deliveryEvents
      .filter((d) => d.requestId === requestId)
      .sort((a, b) => Date.parse(b.recordedAt) - Date.parse(a.recordedAt) || b.id - a.id),
    privateStorageStatus: getPrivateStorageStatus(),
  };
}

export async function updateServiceRequestRecord(
  requestId: number,
  patch: Partial<{
    status: ServiceRequestStatus;
    paymentReceiptStatus: PaymentReceiptStatus;
    bookingConfirmationStatus: BookingConfirmationStatus;
    currentStep: number;
    contactName: string;
    contactEmail: string;
    contactPhone: string;
    location: string;
    summary: string;
    formData: Record<string, unknown>;
  }>,
  actor?: { userId?: number | null; email?: string; role?: string; auditAction?: string; auditSummary?: string }
): Promise<ServiceRequestRecord | null> {
  const existing = await getServiceRequestInternalByIdOrRef(requestId);
  if (!existing) return null;

  const now = new Date();
  const nextData = {
    status: patch.status ?? existing.status,
    paymentReceiptStatus: patch.paymentReceiptStatus ?? existing.paymentReceiptStatus,
    bookingConfirmationStatus: patch.bookingConfirmationStatus ?? existing.bookingConfirmationStatus,
    currentStep: patch.currentStep ?? existing.currentStep,
    contactName: patch.contactName ?? existing.contactName,
    contactEmail: patch.contactEmail !== undefined ? patch.contactEmail.toLowerCase() : existing.contactEmail,
    contactPhone: patch.contactPhone ?? existing.contactPhone,
    location: patch.location ?? existing.location,
    summary: patch.summary ?? existing.summary,
    formData: patch.formData ?? existing.formData,
    updatedAt: now,
  };

  let updated: StoredServiceRequestInternal | null = null;
  if (!isMemoryFallbackActive()) {
    try {
      const [row] = await db
        .update(serviceRequests)
        .set(nextData)
        .where(eq(serviceRequests.id, requestId))
        .returning();
      if (row) updated = mapRequestRow(row);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  if (!updated) {
    const mem = getMem();
    const target = mem.requests.find((r) => r.id === requestId);
    if (!target) return null;
    Object.assign(target, { ...nextData, updatedAt: now.toISOString() });
    updated = target;
  }

  if (actor?.auditAction) {
    await recordServiceAuditEvent({
      entityType: "SERVICE_REQUEST",
      entityId: updated.referenceCode,
      requestId: updated.id,
      companyId: updated.companyId,
      actorUserId: actor.userId ?? null,
      actorEmail: actor.email || "",
      actorRole: actor.role || "system",
      action: actor.auditAction,
      summary: actor.auditSummary || `Updated request ${updated.referenceCode}.`,
    });
  }

  return stripRequestSecret(updated);
}

export async function listRequestsForAccount(userId: number, companyIds: number[]): Promise<ServiceRequestRecord[]> {
  if (!isMemoryFallbackActive()) {
    try {
      const conditions = [eq(serviceRequests.userId, userId)];
      if (companyIds.length > 0) {
        conditions.push(inArray(serviceRequests.companyId, companyIds));
      }
      const rows = await db
        .select()
        .from(serviceRequests)
        .where(conditions.length === 1 ? conditions[0] : or(...conditions))
        .orderBy(desc(serviceRequests.updatedAt));
      return rows.map((r) => stripRequestSecret(mapRequestRow(r)));
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  const companySet = new Set(companyIds);
  return getMem()
    .requests.filter((r) => r.userId === userId || (r.companyId !== null && companySet.has(r.companyId)))
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
    .map(stripRequestSecret);
}

export async function listAllServiceRequestsAdmin(): Promise<ServiceRequestRecord[]> {
  if (!isMemoryFallbackActive()) {
    try {
      const rows = await db
        .select()
        .from(serviceRequests)
        .orderBy(desc(serviceRequests.updatedAt))
        .limit(200);
      const ids = rows.map((r) => r.id);
      const woRows = ids.length
        ? await db.select().from(serviceWorkOrders).where(inArray(serviceWorkOrders.requestId, ids))
        : [];
      const woMap = new Map<number, ServiceWorkOrderRecord>();
      for (const wo of woRows) woMap.set(wo.requestId, mapWorkOrderRow(wo));
      return rows.map((r) => {
        const pub = stripRequestSecret(mapRequestRow(r));
        const wo = woMap.get(r.id);
        return {
          ...pub,
          jobStatus: wo?.jobStatus ?? "NOT_STARTED",
          assignedStaffName: wo?.assignedStaffName ?? "",
        };
      });
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  const mem = getMem();
  return mem.requests
    .slice()
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
    .map((r) => {
      const pub = stripRequestSecret(r);
      const wo = mem.workOrders.find((w) => w.requestId === r.id);
      return {
        ...pub,
        jobStatus: wo?.jobStatus ?? "NOT_STARTED",
        assignedStaffName: wo?.assignedStaffName ?? "",
      };
    });
}

// ============================================================================
// VERSIONED ESTIMATES & LINE ITEMS
// ============================================================================

export async function createEstimateVersionRecord(input: {
  requestId: number;
  currency: string;
  priceKind?: EstimatePriceKind;
  taxRatePercent: number;
  depositAmount?: number;
  validUntil: string | null;
  exclusions?: string;
  corporatePoRequired?: boolean;
  corporatePoRule?: string;
  notes: string;
  createdByUserId: number | null;
  actorEmail: string;
  actorRole: string;
  lineItems: Array<{
    chargeCategory?: EstimateChargeCategory;
    label: string;
    description: string;
    quantity: number;
    unitPrice: number;
  }>;
}): Promise<ServiceEstimateVersionRecord | null> {
  const reqRecord = await getServiceRequestInternalByIdOrRef(input.requestId);
  if (!reqRecord) return null;

  const computedLines = input.lineItems.map((l, idx) => ({
    chargeCategory: (l.chargeCategory || "LABOR") as EstimateChargeCategory,
    label: l.label,
    description: l.description || "",
    quantity: l.quantity,
    unitPrice: l.unitPrice,
    lineTotal: Number((l.quantity * l.unitPrice).toFixed(2)),
    sortOrder: idx,
  }));
  const subtotalAmount = Number(computedLines.reduce((sum, l) => sum + l.lineTotal, 0).toFixed(2));
  const taxAmount = Number(((subtotalAmount * input.taxRatePercent) / 100).toFixed(2));
  const totalAmount = Number((subtotalAmount + taxAmount).toFixed(2));
  const priceKind: EstimatePriceKind = input.priceKind || "ESTIMATE";
  const depositAmount = Number(Math.max(0, input.depositAmount || 0).toFixed(2));
  const exclusions = input.exclusions || "";
  const corporatePoRequired = Boolean(input.corporatePoRequired);
  const corporatePoRule = input.corporatePoRule || "";

  let created: ServiceEstimateVersionRecord | null = null;
  if (!isMemoryFallbackActive()) {
    try {
      const existing = await db
        .select({ id: serviceEstimateVersions.id, versionNumber: serviceEstimateVersions.versionNumber, status: serviceEstimateVersions.status })
        .from(serviceEstimateVersions)
        .where(eq(serviceEstimateVersions.requestId, reqRecord.id))
        .orderBy(desc(serviceEstimateVersions.versionNumber));
      const nextVersion = (existing[0]?.versionNumber || 0) + 1;

      const sentIds = existing.filter((e) => e.status === "SENT").map((e) => e.id);
      if (sentIds.length > 0) {
        await db
          .update(serviceEstimateVersions)
          .set({ status: "SUPERSEDED" })
          .where(inArray(serviceEstimateVersions.id, sentIds));
      }

      const [estRow] = await db
        .insert(serviceEstimateVersions)
        .values({
          requestId: reqRecord.id,
          versionNumber: nextVersion,
          status: "SENT",
          priceKind,
          currency: input.currency || "LKR",
          subtotalAmount: subtotalAmount.toFixed(2),
          taxAmount: taxAmount.toFixed(2),
          totalAmount: totalAmount.toFixed(2),
          depositAmount: depositAmount.toFixed(2),
          validUntil: input.validUntil,
          exclusions,
          corporatePoRequired,
          corporatePoRule,
          notes: input.notes || "",
          createdByUserId: input.createdByUserId,
        })
        .returning();

      if (estRow) {
        const lineRows = await db
          .insert(serviceEstimateLineItems)
          .values(
            computedLines.map((l) => ({
              estimateVersionId: estRow.id,
              chargeCategory: l.chargeCategory,
              label: l.label,
              description: l.description,
              quantity: l.quantity.toFixed(2),
              unitPrice: l.unitPrice.toFixed(2),
              lineTotal: l.lineTotal.toFixed(2),
              sortOrder: l.sortOrder,
            }))
          )
          .returning();
        created = mapEstimateRow(estRow, lineRows.map(mapLineRow));
      }
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  if (!created) {
    const mem = getMem();
    const existing = mem.estimates.filter((e) => e.requestId === reqRecord.id);
    for (const old of existing) {
      if (old.status === "SENT") old.status = "SUPERSEDED";
    }
    const nextVersion = existing.reduce((m, e) => Math.max(m, e.versionNumber), 0) + 1;
    const estId = mem.nextEstimateId++;
    created = {
      id: estId,
      requestId: reqRecord.id,
      versionNumber: nextVersion,
      status: "SENT",
      priceKind,
      currency: input.currency || "LKR",
      subtotalAmount,
      taxAmount,
      totalAmount,
      depositAmount,
      validUntil: input.validUntil,
      exclusions,
      corporatePoRequired,
      corporatePoRule,
      notes: input.notes || "",
      createdByUserId: input.createdByUserId,
      acceptedAt: null,
      acceptedByUserId: null,
      lineItems: computedLines.map((l) => ({
        id: mem.nextEstimateLineId++,
        estimateVersionId: estId,
        ...l,
      })),
      createdAt: new Date().toISOString(),
    };
    mem.estimates.push(created);
  }

  await updateServiceRequestRecord(
    reqRecord.id,
    { status: "ESTIMATE_SENT" },
    {
      userId: input.createdByUserId,
      email: input.actorEmail,
      role: input.actorRole,
      auditAction: "ESTIMATE_SENT",
      auditSummary: `Issued estimate v${created.versionNumber} (${created.currency} ${created.totalAmount}) for ${reqRecord.referenceCode}.`,
    }
  );

  return created;
}

export async function getEstimateVersionById(estimateId: number): Promise<ServiceEstimateVersionRecord | null> {
  if (!isMemoryFallbackActive()) {
    try {
      const [est] = await db
        .select()
        .from(serviceEstimateVersions)
        .where(eq(serviceEstimateVersions.id, estimateId))
        .limit(1);
      if (!est) return null;
      const lines = await db
        .select()
        .from(serviceEstimateLineItems)
        .where(eq(serviceEstimateLineItems.estimateVersionId, est.id))
        .orderBy(asc(serviceEstimateLineItems.sortOrder));
      return mapEstimateRow(est, lines.map(mapLineRow));
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  return getMem().estimates.find((e) => e.id === estimateId) || null;
}

export async function acceptEstimateVersionRecord(
  estimateId: number,
  actor: { userId: number | null; email: string; role: string }
): Promise<ServiceEstimateVersionRecord | null> {
  const existing = await getEstimateVersionById(estimateId);
  if (!existing) return null;
  if (existing.status !== "SENT") {
    return existing;
  }

  const now = new Date();
  let accepted: ServiceEstimateVersionRecord | null = null;
  if (!isMemoryFallbackActive()) {
    try {
      const [updated] = await db
        .update(serviceEstimateVersions)
        .set({
          status: "ACCEPTED",
          acceptedAt: now,
          acceptedByUserId: actor.userId,
        })
        .where(eq(serviceEstimateVersions.id, estimateId))
        .returning();
      if (updated) {
        accepted = mapEstimateRow(updated, existing.lineItems);
      }
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  if (!accepted) {
    const mem = getMem();
    const target = mem.estimates.find((e) => e.id === estimateId);
    if (!target) return null;
    target.status = "ACCEPTED";
    target.acceptedAt = now.toISOString();
    target.acceptedByUserId = actor.userId;
    accepted = target;
  }

  const reqRecord = await getServiceRequestInternalByIdOrRef(existing.requestId);
  if (reqRecord) {
    const nextReceiptStatus: PaymentReceiptStatus =
      reqRecord.paymentReceiptStatus === "RECEIPT_VERIFIED" ? "RECEIPT_VERIFIED" : "UNPAID";
    await updateServiceRequestRecord(
      reqRecord.id,
      { status: "ESTIMATE_ACCEPTED", paymentReceiptStatus: nextReceiptStatus },
      {
        userId: actor.userId,
        email: actor.email,
        role: actor.role,
        auditAction: "ESTIMATE_ACCEPTED",
        auditSummary: `Estimate v${accepted.versionNumber} accepted for ${reqRecord.referenceCode}.`,
      }
    );
  }

  return accepted;
}

// ============================================================================
// BOOKINGS (SEPARATE CONFIRMATION LIFECYCLE FROM PAYMENT RECEIPT)
// ============================================================================

export async function createCentreBookingRecord(input: {
  requestId: number;
  userId: number | null;
  companyId: number | null;
  preferredDate: string;
  timeWindow: string;
  serviceAddress: string;
  notes: string;
  actorEmail: string;
  actorRole: string;
}): Promise<ServiceCentreBookingRecord | null> {
  const reqRecord = await getServiceRequestInternalByIdOrRef(input.requestId);
  if (!reqRecord) return null;

  const bookingRef = genRef("BKG");
  const now = new Date();
  let created: ServiceCentreBookingRecord | null = null;

  if (!isMemoryFallbackActive()) {
    try {
      const [row] = await db
        .insert(serviceCentreBookings)
        .values({
          bookingRef,
          requestId: reqRecord.id,
          userId: input.userId,
          companyId: input.companyId,
          preferredDate: input.preferredDate,
          timeWindow: input.timeWindow,
          serviceAddress: input.serviceAddress,
          confirmationStatus: "PENDING_CONFIRMATION",
          paymentReceiptStatus: reqRecord.paymentReceiptStatus,
          cancellationReason: "",
          rescheduleCount: 0,
          notes: input.notes || "",
        })
        .returning();
      if (row) created = mapBookingRow(row);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  if (!created) {
    const mem = getMem();
    created = {
      id: mem.nextBookingId++,
      bookingRef,
      requestId: reqRecord.id,
      userId: input.userId,
      companyId: input.companyId,
      preferredDate: input.preferredDate,
      timeWindow: input.timeWindow,
      serviceAddress: input.serviceAddress,
      confirmationStatus: "PENDING_CONFIRMATION",
      paymentReceiptStatus: reqRecord.paymentReceiptStatus,
      cancellationReason: "",
      rescheduleCount: 0,
      notes: input.notes || "",
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };
    mem.bookings.unshift(created);
  }

  await updateServiceRequestRecord(
    reqRecord.id,
    {
      bookingConfirmationStatus: "PENDING_CONFIRMATION",
      status: reqRecord.status === "DRAFT" ? "SUBMITTED" : "SCHEDULED",
    },
    {
      userId: input.userId,
      email: input.actorEmail,
      role: input.actorRole,
      auditAction: "BOOKING_CREATED",
      auditSummary: `Requested visit ${bookingRef} for ${input.preferredDate} (${input.timeWindow}).`,
    }
  );

  return created;
}

export async function getCentreBookingByIdOrRef(idOrRef: string | number): Promise<ServiceCentreBookingRecord | null> {
  const raw = String(idOrRef).trim();
  const numericId = /^\d+$/.test(raw) ? Number(raw) : null;

  if (!isMemoryFallbackActive()) {
    try {
      const rows =
        numericId !== null
          ? await db.select().from(serviceCentreBookings).where(eq(serviceCentreBookings.id, numericId)).limit(1)
          : await db.select().from(serviceCentreBookings).where(eq(serviceCentreBookings.bookingRef, raw.toUpperCase())).limit(1);
      if (rows[0]) return mapBookingRow(rows[0]);
      return null;
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  return (
    getMem().bookings.find((b) =>
      numericId !== null ? b.id === numericId : b.bookingRef.toUpperCase() === raw.toUpperCase()
    ) || null
  );
}

export async function rescheduleCentreBookingRecord(
  bookingId: number,
  input: { preferredDate: string; timeWindow: string; notes?: string },
  actor: { userId: number | null; email: string; role: string }
): Promise<ServiceCentreBookingRecord | null> {
  const existing = await getCentreBookingByIdOrRef(bookingId);
  if (!existing) return null;

  const now = new Date();
  const nextCount = existing.rescheduleCount + 1;
  const nextNotes = input.notes !== undefined ? input.notes : existing.notes;
  let updated: ServiceCentreBookingRecord | null = null;

  if (!isMemoryFallbackActive()) {
    try {
      const [row] = await db
        .update(serviceCentreBookings)
        .set({
          preferredDate: input.preferredDate,
          timeWindow: input.timeWindow,
          confirmationStatus: "RESCHEDULED",
          rescheduleCount: nextCount,
          notes: nextNotes,
          updatedAt: now,
        })
        .where(eq(serviceCentreBookings.id, bookingId))
        .returning();
      if (row) updated = mapBookingRow(row);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  if (!updated) {
    const target = getMem().bookings.find((b) => b.id === bookingId);
    if (!target) return null;
    target.preferredDate = input.preferredDate;
    target.timeWindow = input.timeWindow;
    target.confirmationStatus = "RESCHEDULED";
    target.rescheduleCount = nextCount;
    target.notes = nextNotes;
    target.updatedAt = now.toISOString();
    updated = target;
  }

  await updateServiceRequestRecord(
    existing.requestId,
    { bookingConfirmationStatus: "RESCHEDULED" },
    {
      userId: actor.userId,
      email: actor.email,
      role: actor.role,
      auditAction: "BOOKING_RESCHEDULED",
      auditSummary: `Rescheduled booking ${updated.bookingRef} to ${input.preferredDate} (${input.timeWindow}).`,
    }
  );

  return updated;
}

export async function cancelCentreBookingRecord(
  bookingId: number,
  reason: string,
  actor: { userId: number | null; email: string; role: string }
): Promise<ServiceCentreBookingRecord | null> {
  const existing = await getCentreBookingByIdOrRef(bookingId);
  if (!existing) return null;

  const now = new Date();
  let updated: ServiceCentreBookingRecord | null = null;
  if (!isMemoryFallbackActive()) {
    try {
      const [row] = await db
        .update(serviceCentreBookings)
        .set({
          confirmationStatus: "CANCELLED",
          cancellationReason: reason,
          updatedAt: now,
        })
        .where(eq(serviceCentreBookings.id, bookingId))
        .returning();
      if (row) updated = mapBookingRow(row);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  if (!updated) {
    const target = getMem().bookings.find((b) => b.id === bookingId);
    if (!target) return null;
    target.confirmationStatus = "CANCELLED";
    target.cancellationReason = reason;
    target.updatedAt = now.toISOString();
    updated = target;
  }

  await updateServiceRequestRecord(
    existing.requestId,
    { bookingConfirmationStatus: "CANCELLED" },
    {
      userId: actor.userId,
      email: actor.email,
      role: actor.role,
      auditAction: "BOOKING_CANCELLED",
      auditSummary: `Cancelled booking ${updated.bookingRef}: ${reason}`,
    }
  );

  return updated;
}

// ============================================================================
// PRIVATE UPLOAD METADATA
// ============================================================================

export async function createPrivateUploadMetadataRecord(input: {
  uploadRef?: string;
  requestId?: number | null;
  claimId?: number | null;
  userId?: number | null;
  companyId?: number | null;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  storageScope:
    | "PRIVATE_REQUEST"
    | "PRIVATE_RECEIPT"
    | "PRIVATE_CLAIM"
    | "PRIVATE_SUPPLIER"
    | "PRIVATE_CUSTOMER";
  storageKey?: string;
  checksumSha256?: string;
}): Promise<ServicePrivateUploadRecord> {
  const uploadRef = input.uploadRef || genRef("UPL");
  const safeName = input.fileName.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120) || "document";
  const storageKey =
    input.storageKey || `private/${input.storageScope.toLowerCase()}/${uploadRef}-${safeName}`;
  const checksumSha256 =
    input.checksumSha256 || sha256Hex(`${uploadRef}:${safeName}:${input.sizeBytes}:${Date.now()}`);
  const nowIso = new Date().toISOString();

  if (!isMemoryFallbackActive()) {
    try {
      const [row] = await db
        .insert(servicePrivateUploads)
        .values({
          uploadRef,
          requestId: input.requestId ?? null,
          claimId: input.claimId ?? null,
          userId: input.userId ?? null,
          companyId: input.companyId ?? null,
          fileName: safeName,
          mimeType: input.mimeType || "application/octet-stream",
          sizeBytes: input.sizeBytes,
          storageScope: input.storageScope,
          storageKey,
          checksumSha256,
        })
        .returning();
      if (row) return mapUploadRow(row);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  const mem = getMem();
  const record: ServicePrivateUploadRecord = {
    id: mem.nextUploadId++,
    uploadRef,
    requestId: input.requestId ?? null,
    claimId: input.claimId ?? null,
    userId: input.userId ?? null,
    companyId: input.companyId ?? null,
    fileName: safeName,
    mimeType: input.mimeType || "application/octet-stream",
    sizeBytes: input.sizeBytes,
    storageScope: input.storageScope,
    storageKey,
    checksumSha256,
    createdAt: nowIso,
  };
  mem.uploads.unshift(record);
  return record;
}

export async function getPrivateUploadByRef(
  uploadRef: string
): Promise<ServicePrivateUploadRecord | null> {
  const clean = uploadRef.trim().toUpperCase();
  if (!clean) return null;
  if (!isMemoryFallbackActive()) {
    try {
      const [row] = await db
        .select()
        .from(servicePrivateUploads)
        .where(eq(servicePrivateUploads.uploadRef, clean))
        .limit(1);
      if (row) return mapUploadRow(row);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  return getMem().uploads.find((u) => u.uploadRef.toUpperCase() === clean) || null;
}

export async function deletePrivateUploadRecord(uploadRef: string): Promise<boolean> {
  const clean = uploadRef.trim().toUpperCase();
  if (!clean) return false;
  let removed = false;
  if (!isMemoryFallbackActive()) {
    try {
      const rows = await db
        .delete(servicePrivateUploads)
        .where(eq(servicePrivateUploads.uploadRef, clean))
        .returning();
      if (rows.length > 0) removed = true;
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  const mem = getMem();
  const idx = mem.uploads.findIndex((u) => u.uploadRef.toUpperCase() === clean);
  if (idx >= 0) {
    mem.uploads.splice(idx, 1);
    removed = true;
  }
  return removed;
}

// ============================================================================
// PAYMENTS & RECEIPT VERIFICATION (SERVER-AUTHORITATIVE AMOUNTS)
// ============================================================================

export async function createPaymentIntentRecord(input: {
  requestId: number;
  estimateVersionId: number | null;
  bookingId: number | null;
  userId: number | null;
  companyId: number | null;
  method: ServicePaymentMethod;
  currency: string;
  amount: number;
  receiptUploadId: number | null;
  markReceiptSubmitted: boolean;
  actorEmail: string;
  actorRole: string;
}): Promise<ServicePaymentRecord | null> {
  const reqRecord = await getServiceRequestInternalByIdOrRef(input.requestId);
  if (!reqRecord) return null;

  const paymentRef = genRef("PAY");
  const providerRef = `INTENT-${randomBytes(6).toString("hex").toUpperCase()}`;
  const receiptStatus: ServicePaymentRecord["receiptStatus"] = input.markReceiptSubmitted
    ? "RECEIPT_SUBMITTED"
    : "NOT_SUBMITTED";
  const paymentStatus: ServicePaymentStatus = input.markReceiptSubmitted ? "AWAITING_PAYMENT" : "INTENT_CREATED";
  const now = new Date();

  let created: ServicePaymentRecord | null = null;
  if (!isMemoryFallbackActive()) {
    try {
      const [row] = await db
        .insert(servicePayments)
        .values({
          paymentRef,
          requestId: reqRecord.id,
          estimateVersionId: input.estimateVersionId,
          bookingId: input.bookingId,
          userId: input.userId,
          companyId: input.companyId,
          method: input.method,
          currency: input.currency || "LKR",
          amount: input.amount.toFixed(2),
          paymentStatus,
          receiptStatus,
          receiptUploadId: input.receiptUploadId,
          providerRef,
        })
        .returning();
      if (row) created = mapPaymentRow(row);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  if (!created) {
    const mem = getMem();
    created = {
      id: mem.nextPaymentId++,
      paymentRef,
      requestId: reqRecord.id,
      estimateVersionId: input.estimateVersionId,
      bookingId: input.bookingId,
      userId: input.userId,
      companyId: input.companyId,
      method: input.method,
      currency: input.currency || "LKR",
      amount: input.amount,
      paymentStatus,
      receiptStatus,
      receiptUploadId: input.receiptUploadId,
      providerRef,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };
    mem.payments.unshift(created);
  }

  await updateServiceRequestRecord(
    reqRecord.id,
    {
      paymentReceiptStatus: input.markReceiptSubmitted ? "RECEIPT_SUBMITTED" : "UNPAID",
    },
    {
      userId: input.userId,
      email: input.actorEmail,
      role: input.actorRole,
      auditAction: input.markReceiptSubmitted ? "PAYMENT_RECEIPT_SUBMITTED" : "PAYMENT_INTENT_CREATED",
      auditSummary: input.markReceiptSubmitted
        ? `Payment receipt submitted for ${paymentRef} (${input.currency} ${input.amount}).`
        : `Payment intent ${paymentRef} created (${input.currency} ${input.amount}).`,
    }
  );

  return created;
}

export async function getPaymentByIdOrRef(idOrRef: string | number): Promise<ServicePaymentRecord | null> {
  const raw = String(idOrRef).trim();
  const numericId = /^\d+$/.test(raw) ? Number(raw) : null;

  if (!isMemoryFallbackActive()) {
    try {
      const rows =
        numericId !== null
          ? await db.select().from(servicePayments).where(eq(servicePayments.id, numericId)).limit(1)
          : await db.select().from(servicePayments).where(eq(servicePayments.paymentRef, raw.toUpperCase())).limit(1);
      if (rows[0]) return mapPaymentRow(rows[0]);
      return null;
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  return (
    getMem().payments.find((p) =>
      numericId !== null ? p.id === numericId : p.paymentRef.toUpperCase() === raw.toUpperCase()
    ) || null
  );
}

export async function listAllServicePaymentsAdmin(): Promise<ServicePaymentRecord[]> {
  if (!isMemoryFallbackActive()) {
    try {
      const rows = await db.select().from(servicePayments).orderBy(desc(servicePayments.id)).limit(200);
      return rows.map(mapPaymentRow);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  return getMem().payments.slice().sort((a, b) => b.id - a.id);
}

export async function verifyPaymentReceiptAdmin(
  paymentId: number,
  decision: "VERIFIED" | "REJECTED",
  note: string,
  actor: { userId: number | null; email: string; role: string }
): Promise<ServicePaymentRecord | null> {
  const existing = await getPaymentByIdOrRef(paymentId);
  if (!existing) return null;

  const now = new Date();
  const nextReceiptStatus: ServicePaymentRecord["receiptStatus"] =
    decision === "VERIFIED" ? "RECEIPT_VERIFIED" : "REJECTED";
  const nextPaymentStatus: ServicePaymentStatus = decision === "VERIFIED" ? "PAID" : "FAILED";
  let updated: ServicePaymentRecord | null = null;

  if (!isMemoryFallbackActive()) {
    try {
      const [row] = await db
        .update(servicePayments)
        .set({
          paymentStatus: nextPaymentStatus,
          receiptStatus: nextReceiptStatus,
          updatedAt: now,
        })
        .where(eq(servicePayments.id, paymentId))
        .returning();
      if (row) updated = mapPaymentRow(row);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  if (!updated) {
    const target = getMem().payments.find((p) => p.id === paymentId);
    if (!target) return null;
    target.paymentStatus = nextPaymentStatus;
    target.receiptStatus = nextReceiptStatus;
    target.updatedAt = now.toISOString();
    updated = target;
  }

  await updateServiceRequestRecord(
    existing.requestId,
    { paymentReceiptStatus: nextReceiptStatus },
    {
      userId: actor.userId,
      email: actor.email,
      role: actor.role,
      auditAction: decision === "VERIFIED" ? "PAYMENT_RECEIPT_VERIFIED" : "PAYMENT_RECEIPT_REJECTED",
      auditSummary: `Payment ${updated.paymentRef} receipt ${decision.toLowerCase()}${note ? `: ${note}` : "."}`,
    }
  );

  return updated;
}

// ============================================================================
// CLAIMS
// ============================================================================

export async function createServiceClaimRecord(input: {
  requestId: number | null;
  bookingId: number | null;
  userId: number | null;
  companyId: number | null;
  claimType: ServiceClaimType;
  subject: string;
  description: string;
  actorEmail: string;
  actorRole: string;
}): Promise<ServiceClaimRecord> {
  const claimRef = genRef("CLM");
  const now = new Date();
  let created: ServiceClaimRecord | null = null;

  if (!isMemoryFallbackActive()) {
    try {
      const [row] = await db
        .insert(serviceClaims)
        .values({
          claimRef,
          requestId: input.requestId,
          bookingId: input.bookingId,
          userId: input.userId,
          companyId: input.companyId,
          claimType: input.claimType,
          subject: input.subject,
          description: input.description,
          status: "OPEN",
          resolutionNote: "",
        })
        .returning();
      if (row) created = mapClaimRow(row);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  if (!created) {
    const mem = getMem();
    created = {
      id: mem.nextClaimId++,
      claimRef,
      requestId: input.requestId,
      bookingId: input.bookingId,
      userId: input.userId,
      companyId: input.companyId,
      claimType: input.claimType,
      subject: input.subject,
      description: input.description,
      status: "OPEN",
      resolutionNote: "",
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };
    mem.claims.unshift(created);
  }

  await recordServiceAuditEvent({
    entityType: "SERVICE_CLAIM",
    entityId: created.claimRef,
    requestId: input.requestId,
    companyId: input.companyId,
    actorUserId: input.userId,
    actorEmail: input.actorEmail,
    actorRole: input.actorRole,
    action: "CLAIM_OPENED",
    summary: `Opened ${input.claimType.toLowerCase()} claim ${created.claimRef}: ${input.subject}`,
  });

  return created;
}

export async function listServiceClaimsAdmin(): Promise<ServiceClaimRecord[]> {
  if (!isMemoryFallbackActive()) {
    try {
      const rows = await db.select().from(serviceClaims).orderBy(desc(serviceClaims.id)).limit(200);
      return rows.map(mapClaimRow);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  return getMem().claims.slice().sort((a, b) => b.id - a.id);
}

export async function updateServiceClaimAdmin(
  claimId: number,
  status: ServiceClaimStatus,
  resolutionNote: string,
  actor: { userId: number | null; email: string; role: string }
): Promise<ServiceClaimRecord | null> {
  const now = new Date();
  let updated: ServiceClaimRecord | null = null;
  if (!isMemoryFallbackActive()) {
    try {
      const [row] = await db
        .update(serviceClaims)
        .set({ status, resolutionNote, updatedAt: now })
        .where(eq(serviceClaims.id, claimId))
        .returning();
      if (row) updated = mapClaimRow(row);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  if (!updated) {
    const target = getMem().claims.find((c) => c.id === claimId);
    if (!target) return null;
    target.status = status;
    target.resolutionNote = resolutionNote;
    target.updatedAt = now.toISOString();
    updated = target;
  }

  await recordServiceAuditEvent({
    entityType: "SERVICE_CLAIM",
    entityId: updated.claimRef,
    requestId: updated.requestId,
    companyId: updated.companyId,
    actorUserId: actor.userId,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "CLAIM_UPDATED",
    summary: `Claim ${updated.claimRef} moved to ${status}.`,
  });

  return updated;
}

// ============================================================================
// REAL STAFF-MANAGED APPOINTMENT AVAILABILITY (NEVER INVENTED)
// ============================================================================

export async function listAppointmentSlots(options: {
  date?: string;
  category?: string;
  includeInactive?: boolean;
} = {}): Promise<ServiceAppointmentSlotRecord[]> {
  const cat = (options.category || "").trim().toUpperCase();
  const dateFilter = (options.date || "").trim();

  if (!isMemoryFallbackActive()) {
    try {
      const conditions = [];
      if (!options.includeInactive) {
        conditions.push(eq(serviceAppointmentSlots.isActive, true));
      }
      if (dateFilter) {
        conditions.push(eq(serviceAppointmentSlots.slotDate, dateFilter));
      }
      const rows = await db
        .select()
        .from(serviceAppointmentSlots)
        .where(conditions.length ? and(...conditions) : undefined)
        .orderBy(asc(serviceAppointmentSlots.slotDate), asc(serviceAppointmentSlots.timeWindow));
      return rows
        .map(mapSlotRow)
        .filter((s) => !cat || cat === "ALL" || s.serviceCategory === "ALL" || s.serviceCategory === cat);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  return getMem()
    .appointmentSlots.filter((s) => {
      if (!options.includeInactive && !s.isActive) return false;
      if (dateFilter && s.slotDate !== dateFilter) return false;
      if (cat && cat !== "ALL" && s.serviceCategory !== "ALL" && s.serviceCategory !== cat) return false;
      return true;
    })
    .sort((a, b) => a.slotDate.localeCompare(b.slotDate) || a.timeWindow.localeCompare(b.timeWindow));
}

export async function createAppointmentSlotRecord(
  input: {
    slotDate: string;
    timeWindow: string;
    serviceCategory: string;
    capacity: number;
    assignedStaffName: string;
  },
  actor: { userId: number | null; email: string; role: string }
): Promise<ServiceAppointmentSlotRecord> {
  const now = new Date();
  let created: ServiceAppointmentSlotRecord | null = null;
  if (!isMemoryFallbackActive()) {
    try {
      const [row] = await db
        .insert(serviceAppointmentSlots)
        .values({
          slotDate: input.slotDate,
          timeWindow: input.timeWindow,
          serviceCategory: input.serviceCategory.toUpperCase() || "ALL",
          capacity: input.capacity,
          bookedCount: 0,
          assignedStaffName: input.assignedStaffName || "",
          isActive: true,
        })
        .returning();
      if (row) created = mapSlotRow(row);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  if (!created) {
    const mem = getMem();
    created = {
      id: mem.nextSlotId++,
      slotDate: input.slotDate,
      timeWindow: input.timeWindow,
      serviceCategory: input.serviceCategory.toUpperCase() || "ALL",
      capacity: input.capacity,
      bookedCount: 0,
      assignedStaffName: input.assignedStaffName || "",
      isActive: true,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };
    mem.appointmentSlots.push(created);
  }

  await recordServiceAuditEvent({
    entityType: "APPOINTMENT_SLOT",
    entityId: String(created.id),
    actorUserId: actor.userId,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "SLOT_PUBLISHED",
    summary: `Published availability slot ${created.slotDate} ${created.timeWindow} (${created.serviceCategory}).`,
  });

  return created;
}

export async function updateAppointmentSlotRecord(
  slotId: number,
  patch: Partial<{ isActive: boolean; capacity: number; assignedStaffName: string }>,
  actor: { userId: number | null; email: string; role: string }
): Promise<ServiceAppointmentSlotRecord | null> {
  const now = new Date();
  let updated: ServiceAppointmentSlotRecord | null = null;

  if (!isMemoryFallbackActive()) {
    try {
      const updateSet: Record<string, unknown> = { updatedAt: now };
      if (patch.isActive !== undefined) updateSet.isActive = patch.isActive;
      if (patch.capacity !== undefined) updateSet.capacity = patch.capacity;
      if (patch.assignedStaffName !== undefined) updateSet.assignedStaffName = patch.assignedStaffName;
      const [row] = await db
        .update(serviceAppointmentSlots)
        .set(updateSet)
        .where(eq(serviceAppointmentSlots.id, slotId))
        .returning();
      if (row) updated = mapSlotRow(row);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  if (!updated) {
    const slot = getMem().appointmentSlots.find((s) => s.id === slotId);
    if (!slot) return null;
    if (patch.isActive !== undefined) slot.isActive = patch.isActive;
    if (patch.capacity !== undefined) slot.capacity = patch.capacity;
    if (patch.assignedStaffName !== undefined) slot.assignedStaffName = patch.assignedStaffName;
    slot.updatedAt = now.toISOString();
    updated = slot;
  }

  await recordServiceAuditEvent({
    entityType: "APPOINTMENT_SLOT",
    entityId: String(updated.id),
    actorUserId: actor.userId,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "SLOT_UPDATED",
    summary: `Updated availability slot #${updated.id} (${updated.slotDate} ${updated.timeWindow}).`,
  });

  return updated;
}

// ============================================================================
// WORK ORDERS: ON-SITE CONTACT, CONSENT, STAFF ASSIGNMENT, CHECKLIST & EVIDENCE
// ============================================================================

async function upsertWorkOrderPatch(
  requestId: number,
  patch: Partial<{
    onSiteContactName: string;
    onSiteContactPhone: string;
    onSiteContactRelation: string;
    contactConsent: ServiceContactConsent;
    contactPreferences: ServiceContactPreferences;
    corporatePoNumber: string;
    jobStatus: JobCompletionStatus;
    assignedStaffUserId: number | null;
    assignedStaffName: string;
    assignedStaffContact: string;
    visitNotes: string;
    checklist: ServiceChecklistItem[];
    completionEvidence: ServiceCompletionEvidenceItem[];
    completionSummary: string;
    completedAt: Date | null;
  }>
): Promise<ServiceWorkOrderRecord> {
  const now = new Date();
  const defaultConsent: ServiceContactConsent = {
    consentGiven: false,
    consentTimestamp: null,
    shareOnSiteContactWithCrew: false,
  };
  const defaultPrefs: ServiceContactPreferences = {
    email: true,
    phone: false,
    sms: false,
    whatsapp: false,
  };

  if (!isMemoryFallbackActive()) {
    try {
      const [existing] = await db
        .select()
        .from(serviceWorkOrders)
        .where(eq(serviceWorkOrders.requestId, requestId))
        .limit(1);

      if (existing) {
        const updateData: Record<string, unknown> = { updatedAt: now };
        if (patch.onSiteContactName !== undefined) updateData.onSiteContactName = patch.onSiteContactName;
        if (patch.onSiteContactPhone !== undefined) updateData.onSiteContactPhone = patch.onSiteContactPhone;
        if (patch.onSiteContactRelation !== undefined) updateData.onSiteContactRelation = patch.onSiteContactRelation;
        if (patch.contactConsent !== undefined) updateData.contactConsent = patch.contactConsent;
        if (patch.contactPreferences !== undefined) updateData.contactPreferences = patch.contactPreferences;
        if (patch.corporatePoNumber !== undefined) updateData.corporatePoNumber = patch.corporatePoNumber;
        if (patch.jobStatus !== undefined) updateData.jobStatus = patch.jobStatus;
        if (patch.assignedStaffUserId !== undefined) updateData.assignedStaffUserId = patch.assignedStaffUserId;
        if (patch.assignedStaffName !== undefined) updateData.assignedStaffName = patch.assignedStaffName;
        if (patch.assignedStaffContact !== undefined) updateData.assignedStaffContact = patch.assignedStaffContact;
        if (patch.visitNotes !== undefined) updateData.visitNotes = patch.visitNotes;
        if (patch.checklist !== undefined) updateData.checklist = patch.checklist;
        if (patch.completionEvidence !== undefined) updateData.completionEvidence = patch.completionEvidence;
        if (patch.completionSummary !== undefined) updateData.completionSummary = patch.completionSummary;
        if (patch.completedAt !== undefined) updateData.completedAt = patch.completedAt;

        const [updated] = await db
          .update(serviceWorkOrders)
          .set(updateData)
          .where(eq(serviceWorkOrders.id, existing.id))
          .returning();
        if (updated) return mapWorkOrderRow(updated);
      } else {
        const [inserted] = await db
          .insert(serviceWorkOrders)
          .values({
            requestId,
            onSiteContactName: patch.onSiteContactName ?? "",
            onSiteContactPhone: patch.onSiteContactPhone ?? "",
            onSiteContactRelation: patch.onSiteContactRelation ?? "",
            contactConsent: patch.contactConsent ?? defaultConsent,
            contactPreferences: patch.contactPreferences ?? defaultPrefs,
            corporatePoNumber: patch.corporatePoNumber ?? "",
            jobStatus: patch.jobStatus ?? "NOT_STARTED",
            assignedStaffUserId: patch.assignedStaffUserId ?? null,
            assignedStaffName: patch.assignedStaffName ?? "",
            assignedStaffContact: patch.assignedStaffContact ?? "",
            visitNotes: patch.visitNotes ?? "",
            checklist: patch.checklist ?? [],
            completionEvidence: patch.completionEvidence ?? [],
            completionSummary: patch.completionSummary ?? "",
            completedAt: patch.completedAt ?? null,
          })
          .returning();
        if (inserted) return mapWorkOrderRow(inserted);
      }
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  const mem = getMem();
  let wo = mem.workOrders.find((w) => w.requestId === requestId);
  if (!wo) {
    wo = {
      id: mem.nextWorkOrderId++,
      requestId,
      onSiteContactName: "",
      onSiteContactPhone: "",
      onSiteContactRelation: "",
      contactConsent: defaultConsent,
      contactPreferences: defaultPrefs,
      corporatePoNumber: "",
      jobStatus: "NOT_STARTED",
      assignedStaffUserId: null,
      assignedStaffName: "",
      assignedStaffContact: "",
      visitNotes: "",
      checklist: [],
      completionEvidence: [],
      completionSummary: "",
      completedAt: null,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };
    mem.workOrders.push(wo);
  }
  if (patch.onSiteContactName !== undefined) wo.onSiteContactName = patch.onSiteContactName;
  if (patch.onSiteContactPhone !== undefined) wo.onSiteContactPhone = patch.onSiteContactPhone;
  if (patch.onSiteContactRelation !== undefined) wo.onSiteContactRelation = patch.onSiteContactRelation;
  if (patch.contactConsent !== undefined) wo.contactConsent = patch.contactConsent;
  if (patch.contactPreferences !== undefined) wo.contactPreferences = patch.contactPreferences;
  if (patch.corporatePoNumber !== undefined) wo.corporatePoNumber = patch.corporatePoNumber;
  if (patch.jobStatus !== undefined) wo.jobStatus = patch.jobStatus;
  if (patch.assignedStaffUserId !== undefined) wo.assignedStaffUserId = patch.assignedStaffUserId;
  if (patch.assignedStaffName !== undefined) wo.assignedStaffName = patch.assignedStaffName;
  if (patch.assignedStaffContact !== undefined) wo.assignedStaffContact = patch.assignedStaffContact;
  if (patch.visitNotes !== undefined) wo.visitNotes = patch.visitNotes;
  if (patch.checklist !== undefined) wo.checklist = patch.checklist;
  if (patch.completionEvidence !== undefined) wo.completionEvidence = patch.completionEvidence;
  if (patch.completionSummary !== undefined) wo.completionSummary = patch.completionSummary;
  if (patch.completedAt !== undefined) wo.completedAt = patch.completedAt ? patch.completedAt.toISOString() : null;
  wo.updatedAt = now.toISOString();
  return wo;
}

export async function updateContactsConsentRecord(
  requestId: number,
  input: {
    onSiteContactName: string;
    onSiteContactPhone: string;
    onSiteContactRelation: string;
    corporatePoNumber: string;
    consentGiven: boolean;
    shareOnSiteContactWithCrew: boolean;
    contactPreferences?: Partial<ServiceContactPreferences>;
  },
  actor: { userId: number | null; email: string; role: string }
): Promise<ServiceWorkOrderRecord | null> {
  const reqRecord = await getServiceRequestInternalByIdOrRef(requestId);
  if (!reqRecord) return null;

  const currentDetail = await getServiceRequestDetailById(reqRecord.id);
  const prevPrefs = currentDetail?.workOrder?.contactPreferences ?? {
    email: true,
    phone: false,
    sms: false,
    whatsapp: false,
  };
  const nextPrefs: ServiceContactPreferences = {
    email: input.contactPreferences?.email ?? prevPrefs.email,
    phone: input.contactPreferences?.phone ?? prevPrefs.phone,
    sms: input.contactPreferences?.sms ?? prevPrefs.sms,
    whatsapp: input.contactPreferences?.whatsapp ?? prevPrefs.whatsapp,
  };
  const nextConsent: ServiceContactConsent = {
    consentGiven: input.consentGiven,
    consentTimestamp: input.consentGiven ? new Date().toISOString() : null,
    shareOnSiteContactWithCrew: input.shareOnSiteContactWithCrew,
  };

  const saved = await upsertWorkOrderPatch(reqRecord.id, {
    onSiteContactName: input.onSiteContactName,
    onSiteContactPhone: input.onSiteContactPhone,
    onSiteContactRelation: input.onSiteContactRelation,
    corporatePoNumber: input.corporatePoNumber,
    contactConsent: nextConsent,
    contactPreferences: nextPrefs,
  });

  await recordServiceAuditEvent({
    entityType: "SERVICE_WORK_ORDER",
    entityId: reqRecord.referenceCode,
    requestId: reqRecord.id,
    companyId: reqRecord.companyId,
    actorUserId: actor.userId,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "CONTACTS_CONSENT_UPDATED",
    summary: `Updated on-site contact and consent preferences for ${reqRecord.referenceCode}.`,
  });

  return saved;
}

export async function assignWorkOrderStaffRecord(
  requestId: number,
  input: {
    assignedStaffName: string;
    assignedStaffContact: string;
    assignedStaffUserId?: number | null;
    jobStatus?: JobCompletionStatus;
    visitNotes?: string;
  },
  actor: { userId: number | null; email: string; role: string }
): Promise<ServiceWorkOrderRecord | null> {
  const reqRecord = await getServiceRequestInternalByIdOrRef(requestId);
  if (!reqRecord) return null;

  const nextJobStatus: JobCompletionStatus = input.jobStatus || "ASSIGNED";
  const saved = await upsertWorkOrderPatch(reqRecord.id, {
    assignedStaffName: input.assignedStaffName,
    assignedStaffContact: input.assignedStaffContact,
    assignedStaffUserId: input.assignedStaffUserId ?? null,
    jobStatus: nextJobStatus,
    ...(input.visitNotes !== undefined ? { visitNotes: input.visitNotes } : {}),
    ...(nextJobStatus === "COMPLETED" ? { completedAt: new Date() } : {}),
  });

  await recordServiceAuditEvent({
    entityType: "SERVICE_WORK_ORDER",
    entityId: reqRecord.referenceCode,
    requestId: reqRecord.id,
    companyId: reqRecord.companyId,
    actorUserId: actor.userId,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "STAFF_ASSIGNED",
    summary: `Assigned ${input.assignedStaffName} to ${reqRecord.referenceCode} (job status: ${nextJobStatus}).`,
  });

  return saved;
}

export async function updateWorkOrderRecord(
  requestId: number,
  input: {
    jobStatus?: JobCompletionStatus;
    visitNotes?: string;
    checklist?: ServiceChecklistItem[];
    completionEvidence?: ServiceCompletionEvidenceItem[];
    completionSummary?: string;
  },
  actor: { userId: number | null; email: string; role: string }
): Promise<ServiceWorkOrderRecord | null> {
  const reqRecord = await getServiceRequestInternalByIdOrRef(requestId);
  if (!reqRecord) return null;

  const storageConfigured = isPrivateBinaryStorageConfigured();
  const sanitizedEvidence = input.completionEvidence?.map((ev) => ({
    ...ev,
    storageAvailable: storageConfigured,
    recordedAt: ev.recordedAt || new Date().toISOString(),
  }));

  const saved = await upsertWorkOrderPatch(reqRecord.id, {
    ...(input.jobStatus !== undefined ? { jobStatus: input.jobStatus } : {}),
    ...(input.visitNotes !== undefined ? { visitNotes: input.visitNotes } : {}),
    ...(input.checklist !== undefined ? { checklist: input.checklist } : {}),
    ...(sanitizedEvidence !== undefined ? { completionEvidence: sanitizedEvidence } : {}),
    ...(input.completionSummary !== undefined ? { completionSummary: input.completionSummary } : {}),
    ...(input.jobStatus === "COMPLETED" ? { completedAt: new Date() } : {}),
  });

  await recordServiceAuditEvent({
    entityType: "SERVICE_WORK_ORDER",
    entityId: reqRecord.referenceCode,
    requestId: reqRecord.id,
    companyId: reqRecord.companyId,
    actorUserId: actor.userId,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "WORK_ORDER_UPDATED",
    summary: `Updated work order for ${reqRecord.referenceCode}${input.jobStatus ? ` (job status: ${input.jobStatus})` : ""}.`,
  });

  return saved;
}

// ============================================================================
// DELIVERY & FULFILLMENT EVENTS (ONLY RECORDED EVENTS, NEVER INVENTED)
// ============================================================================

export async function listDeliveryEventsForRequest(requestId: number): Promise<ServiceDeliveryEventRecord[]> {
  if (!isMemoryFallbackActive()) {
    try {
      const rows = await db
        .select()
        .from(serviceDeliveryEvents)
        .where(eq(serviceDeliveryEvents.requestId, requestId))
        .orderBy(desc(serviceDeliveryEvents.recordedAt), desc(serviceDeliveryEvents.id));
      return rows.map(mapDeliveryEventRow);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  return getMem()
    .deliveryEvents.filter((e) => e.requestId === requestId)
    .sort((a, b) => Date.parse(b.recordedAt) - Date.parse(a.recordedAt) || b.id - a.id);
}

export async function createDeliveryEventRecord(
  input: {
    requestId: number;
    bookingId?: number | null;
    eventStatus: DeliveryEventStatus;
    summary: string;
    locationNote: string;
  },
  actor: { userId: number | null; email: string; role: string }
): Promise<ServiceDeliveryEventRecord | null> {
  const reqRecord = await getServiceRequestInternalByIdOrRef(input.requestId);
  if (!reqRecord) return null;

  const eventRef = genRef("DLV");
  const now = new Date();
  let created: ServiceDeliveryEventRecord | null = null;

  if (!isMemoryFallbackActive()) {
    try {
      const [row] = await db
        .insert(serviceDeliveryEvents)
        .values({
          eventRef,
          requestId: reqRecord.id,
          bookingId: input.bookingId ?? null,
          eventStatus: input.eventStatus,
          summary: input.summary,
          locationNote: input.locationNote || "",
          recordedByEmail: actor.email || "",
          recordedAt: now,
        })
        .returning();
      if (row) created = mapDeliveryEventRow(row);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  if (!created) {
    const mem = getMem();
    created = {
      id: mem.nextDeliveryEventId++,
      eventRef,
      requestId: reqRecord.id,
      bookingId: input.bookingId ?? null,
      eventStatus: input.eventStatus,
      summary: input.summary,
      locationNote: input.locationNote || "",
      recordedByEmail: actor.email || "",
      recordedAt: now.toISOString(),
    };
    mem.deliveryEvents.unshift(created);
  }

  await recordServiceAuditEvent({
    entityType: "DELIVERY_EVENT",
    entityId: created.eventRef,
    requestId: reqRecord.id,
    companyId: reqRecord.companyId,
    actorUserId: actor.userId,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "DELIVERY_EVENT_RECORDED",
    summary: `Delivery update (${created.eventStatus}): ${created.summary}`,
  });

  return created;
}

// ============================================================================
// IDEMPOTENCY KEYS FOR BOOKING & PAYMENT ACTIONS
// ============================================================================

export async function getIdempotencyRecord<T>(
  scope: string,
  idempotencyKey: string
): Promise<T | null> {
  const cleanKey = idempotencyKey.trim();
  if (!cleanKey) return null;

  if (!isMemoryFallbackActive()) {
    try {
      const [row] = await db
        .select()
        .from(serviceIdempotencyKeys)
        .where(
          and(
            eq(serviceIdempotencyKeys.scope, scope),
            eq(serviceIdempotencyKeys.idempotencyKey, cleanKey)
          )
        )
        .limit(1);
      if (row) return row.responsePayload as unknown as T;
      return null;
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  const found = getMem().idempotencyKeys.find(
    (entry) => entry.scope === scope && entry.idempotencyKey === cleanKey
  );
  return found ? (found.responsePayload as unknown as T) : null;
}

export async function saveIdempotencyRecord(
  scope: string,
  idempotencyKey: string,
  requestId: number | null,
  payload: unknown
): Promise<void> {
  const cleanKey = idempotencyKey.trim();
  if (!cleanKey || !payload || typeof payload !== "object") return;
  const serialized = payload as Record<string, unknown>;

  if (!isMemoryFallbackActive()) {
    try {
      await db
        .insert(serviceIdempotencyKeys)
        .values({
          scope,
          idempotencyKey: cleanKey,
          requestId,
          responsePayload: serialized,
        })
        .onConflictDoNothing();
      return;
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  const mem = getMem();
  if (
    !mem.idempotencyKeys.some(
      (entry) => entry.scope === scope && entry.idempotencyKey === cleanKey
    )
  ) {
    mem.idempotencyKeys.push({
      scope,
      idempotencyKey: cleanKey,
      requestId,
      responsePayload: serialized,
      createdAt: new Date().toISOString(),
    });
  }
}
