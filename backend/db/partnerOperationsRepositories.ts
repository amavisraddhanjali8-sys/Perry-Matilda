import { randomBytes } from "node:crypto";
import { desc, eq, inArray, or } from "drizzle-orm";
import { db, isDatabaseConfigured, isMemoryFallbackActive, markDatabaseOffline } from "./index.ts";
import {
  commercialReviewItems,
  partnerApplications,
  partnerAssignments,
  partnerAvailability,
  partnerSampleRequests,
  portalNonSecretSettings,
  type CommercialReviewItemRow,
  type PartnerApplicationRow,
  type PartnerAssignmentRow,
  type PartnerAvailabilityRow,
  type PartnerSampleRequestRow,
} from "./schema.ts";
import {
  isPrivateBinaryStorageConfigured,
  recordServiceAuditEvent,
} from "./serviceCentreRepositories.ts";
import {
  ALLOWED_COMMERCIAL_TRANSITIONS,
  DEFAULT_NON_SECRET_SETTINGS,
  type CommercialItemStatus,
  type CommercialItemType,
  type CommercialReviewItemRecord,
  type IntegrationReadinessItem,
  type NonSecretPortalSettings,
  type PartnerApplicationRecord,
  type PartnerApplicationStatus,
  type PartnerApplicationType,
  type PartnerAssignmentRecord,
  type PartnerAssignmentStatus,
  type PartnerAvailabilityRecord,
  type PartnerDocumentMeta,
  type PartnerSampleRequestRecord,
  type PublicCommercialOfferRecord,
} from "../../shared/partnerPortalHelpers.ts";

// ============================================================================
// REAL INTEGRATION READINESS (booleans only — NEVER exposes secrets)
// ============================================================================

export function getIntegrationReadiness(): IntegrationReadinessItem[] {
  const dbReady = Boolean(isDatabaseConfigured && db && !isMemoryFallbackActive());
  const storageReady = isPrivateBinaryStorageConfigured();
  const paymentReady = Boolean(
    process.env.STRIPE_WEBHOOK_SECRET || process.env.PAYHERE_WEBHOOK_SECRET
  );
  const carrierReady = Boolean(
    process.env.CARRIER_TRACKING_API_URL || process.env.CARRIER_TRACKING_API_KEY
  );
  const emailReady = Boolean(
    (process.env.SMTP_USER && process.env.SMTP_PASS) || process.env.RESEND_API_KEY
  );
  const smsReady = Boolean(
    process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_FROM_NUMBER
  );
  const whatsappReady = Boolean(
    process.env.WHATSAPP_API_TOKEN || process.env.WHATSAPP_PHONE_NUMBER_ID
  );
  const installmentReady = Boolean(
    process.env.INSTALLMENT_PROVIDER_NAME && process.env.INSTALLMENT_PROVIDER_API_KEY
  );

  return [
    {
      key: "database",
      label: "PostgreSQL database",
      status: dbReady ? "CONFIGURED" : "NOT_CONFIGURED",
      summary: dbReady
        ? "Connected to configured PostgreSQL database."
        : "Running with development in-memory fallback. Configure server database credentials before production.",
      requiredEnvHint: "DATABASE_URL",
    },
    {
      key: "private_storage",
      label: "Private file storage",
      status: storageReady ? "CONFIGURED" : "NOT_CONFIGURED",
      summary: storageReady
        ? "Private object storage configured for uploads, drawings, evidence, and receipts."
        : "Not connected yet. Only file metadata is saved; private binaries are not stored or exposed publicly.",
      requiredEnvHint: "PRIVATE_STORAGE_BUCKET / S3_*",
    },
    {
      key: "payment_gateway",
      label: "Payment & refund gateway",
      status: paymentReady ? "CONFIGURED" : "NOT_CONFIGURED",
      summary: paymentReady
        ? "Server webhook secret detected for payment reconciliation."
        : "No live payment/refund gateway configured. Payment and refund verification remain manual.",
      requiredEnvHint: "STRIPE_WEBHOOK_SECRET / PAYHERE_WEBHOOK_SECRET",
    },
    {
      key: "carrier_tracking",
      label: "Carrier tracking feed",
      status: carrierReady ? "CONFIGURED" : "NOT_CONFIGURED",
      summary: carrierReady
        ? "External carrier tracking feed detected."
        : "Not connected. Delivery updates come strictly from recorded staff fulfillment events.",
      requiredEnvHint: "CARRIER_TRACKING_API_URL",
    },
    {
      key: "email",
      label: "Email provider",
      status: emailReady ? "CONFIGURED" : "NOT_CONFIGURED",
      summary: emailReady
        ? "Outbound email provider configured."
        : "Not connected. Automated emails will not send until SMTP or Resend is configured on the server.",
      requiredEnvHint: "SMTP_USER + SMTP_PASS or RESEND_API_KEY",
    },
    {
      key: "sms",
      label: "SMS gateway",
      status: smsReady ? "CONFIGURED" : "NOT_CONFIGURED",
      summary: smsReady
        ? "Outbound SMS gateway configured."
        : "Not connected. Automated SMS messages are suppressed.",
      requiredEnvHint: "TWILIO_ACCOUNT_SID / TWILIO_AUTH_TOKEN / TWILIO_FROM_NUMBER",
    },
    {
      key: "whatsapp",
      label: "WhatsApp Business API",
      status: whatsappReady ? "CONFIGURED" : "NOT_CONFIGURED",
      summary: whatsappReady
        ? "WhatsApp Business API configured."
        : "Not connected. Automated WhatsApp alerts are suppressed.",
      requiredEnvHint: "WHATSAPP_API_TOKEN / WHATSAPP_PHONE_NUMBER_ID",
    },
    {
      key: "installments",
      label: "Installment provider",
      status: installmentReady ? "CONFIGURED" : "NOT_CONFIGURED",
      summary: installmentReady
        ? "Live installment partner integration detected."
        : "Not connected. Installments remain referral/inquiry only.",
      requiredEnvHint: "INSTALLMENT_PROVIDER_NAME / INSTALLMENT_PROVIDER_API_KEY",
    },
  ];
}

// ============================================================================
// DEV-ONLY IN-MEMORY FALLBACK
// ============================================================================

interface PartnerOpsMemStore {
  nextAppId: number;
  nextAssignId: number;
  nextAvailId: number;
  nextSampleId: number;
  nextCommId: number;
  applications: PartnerApplicationRecord[];
  assignments: PartnerAssignmentRecord[];
  availability: PartnerAvailabilityRecord[];
  samples: PartnerSampleRequestRecord[];
  commercialItems: CommercialReviewItemRecord[];
  settings: NonSecretPortalSettings;
}

const g = globalThis as unknown as { _perryPartnerOpsMem?: PartnerOpsMemStore };
function getMem(): PartnerOpsMemStore {
  if (!g._perryPartnerOpsMem) {
    g._perryPartnerOpsMem = {
      nextAppId: 1,
      nextAssignId: 1,
      nextAvailId: 1,
      nextSampleId: 1,
      nextCommId: 1,
      applications: [],
      assignments: [],
      availability: [],
      samples: [],
      commercialItems: [],
      settings: { ...DEFAULT_NON_SECRET_SETTINGS },
    };
  }
  return g._perryPartnerOpsMem;
}

function makeRef(prefix: string): string {
  return `${prefix}-${new Date().getFullYear()}-${randomBytes(3).toString("hex").toUpperCase()}`;
}

function isoOrNow(v: Date | string | null | undefined): string {
  if (!v) return new Date().toISOString();
  return v instanceof Date ? v.toISOString() : String(v);
}

// ============================================================================
// MAPPERS
// ============================================================================

function mapApp(r: PartnerApplicationRow): PartnerApplicationRecord {
  return {
    id: r.id,
    applicationRef: r.applicationRef,
    applicationType: r.applicationType as PartnerApplicationType,
    applicantUserId: r.applicantUserId,
    companyId: r.companyId,
    companyName: r.companyName,
    registrationNumber: r.registrationNumber || "",
    contactName: r.contactName,
    contactEmail: r.contactEmail,
    contactPhone: r.contactPhone,
    serviceAreas: Array.isArray(r.serviceAreas) ? r.serviceAreas : [],
    capabilities: Array.isArray(r.capabilities) ? r.capabilities : [],
    notes: r.notes || "",
    documents: Array.isArray(r.documents) ? r.documents : [],
    status: r.status as PartnerApplicationStatus,
    reviewerEmail: r.reviewerEmail || "",
    reviewReason: r.reviewReason || "",
    reviewedAt: r.reviewedAt ? isoOrNow(r.reviewedAt) : null,
    createdAt: isoOrNow(r.createdAt),
    updatedAt: isoOrNow(r.updatedAt),
  };
}

function mapAssign(r: PartnerAssignmentRow): PartnerAssignmentRecord {
  return {
    id: r.id,
    assignmentRef: r.assignmentRef,
    partnerUserId: r.partnerUserId,
    partnerEmail: r.partnerEmail,
    companyId: r.companyId,
    assignmentKind: r.assignmentKind as PartnerAssignmentRecord["assignmentKind"],
    linkedRef: r.linkedRef || "",
    poNumber: r.poNumber || "",
    title: r.title,
    scopeSummary: r.scopeSummary,
    scheduledDate: r.scheduledDate || "",
    status: r.status as PartnerAssignmentStatus,
    currency: r.currency || "LKR",
    quoteAmountMinor: typeof r.quoteAmountMinor === "number" ? r.quoteAmountMinor : null,
    quoteNotes: r.quoteNotes || "",
    quoteStatus: (r.quoteStatus || "NONE") as PartnerAssignmentRecord["quoteStatus"],
    milestones: Array.isArray(r.milestones) ? r.milestones : [],
    customerSafeUpdate: r.customerSafeUpdate || "",
    createdAt: isoOrNow(r.createdAt),
    updatedAt: isoOrNow(r.updatedAt),
  };
}

function mapAvail(r: PartnerAvailabilityRow): PartnerAvailabilityRecord {
  return {
    id: r.id,
    partnerUserId: r.partnerUserId,
    companyId: r.companyId,
    dateIso: r.dateIso,
    timeWindow: r.timeWindow,
    region: r.region || "",
    isAvailable: Boolean(r.isAvailable),
    note: r.note || "",
    updatedAt: isoOrNow(r.updatedAt),
  };
}

function mapSample(r: PartnerSampleRequestRow): PartnerSampleRequestRecord {
  return {
    id: r.id,
    sampleRef: r.sampleRef,
    partnerUserId: r.partnerUserId,
    companyId: r.companyId,
    productRef: r.productRef,
    quantity: Number(r.quantity || 1),
    deliveryAddress: r.deliveryAddress,
    purpose: r.purpose,
    status: r.status as PartnerSampleRequestRecord["status"],
    staffNote: r.staffNote || "",
    createdAt: isoOrNow(r.createdAt),
    updatedAt: isoOrNow(r.updatedAt),
  };
}

function mapCommercial(r: CommercialReviewItemRow): CommercialReviewItemRecord {
  return {
    id: r.id,
    offerRef: r.offerRef,
    itemType: r.itemType as CommercialItemType,
    submittedByUserId: r.submittedByUserId,
    submittedByEmail: r.submittedByEmail || "",
    companyId: r.companyId,
    supplierName: r.supplierName,
    title: r.title,
    publicSummary: r.publicSummary,
    isSponsored: Boolean(r.isSponsored),
    sponsorshipDisclosure: r.sponsorshipDisclosure || "",
    currency: r.currency || "LKR",
    priceMinor: typeof r.priceMinor === "number" ? r.priceMinor : null,
    moq: typeof r.moq === "number" ? r.moq : null,
    effectiveFrom: r.effectiveFrom || "",
    effectiveTo: r.effectiveTo || "",
    status: r.status as CommercialItemStatus,
    internalNotes: r.internalNotes || "",
    reviewerEmail: r.reviewerEmail || "",
    reviewReason: r.reviewReason || "",
    reviewedAt: r.reviewedAt ? isoOrNow(r.reviewedAt) : null,
    publishedAt: r.publishedAt ? isoOrNow(r.publishedAt) : null,
    createdAt: isoOrNow(r.createdAt),
    updatedAt: isoOrNow(r.updatedAt),
  };
}

export function stripCommercialInternal(item: CommercialReviewItemRecord): PublicCommercialOfferRecord {
  return {
    id: item.id,
    offerRef: item.offerRef,
    itemType: item.itemType,
    supplierName: item.supplierName,
    title: item.title,
    publicSummary: item.publicSummary,
    isSponsored: item.isSponsored || item.itemType === "SPONSORED_COLLECTION",
    sponsorshipDisclosure:
      item.sponsorshipDisclosure ||
      (item.isSponsored || item.itemType === "SPONSORED_COLLECTION" ? "Sponsored supplier collection" : ""),
    currency: item.currency,
    priceMinor: item.priceMinor,
    moq: item.moq,
    effectiveFrom: item.effectiveFrom,
    effectiveTo: item.effectiveTo,
    status: "PUBLISHED",
    publishedAt: item.publishedAt,
  };
}

// ============================================================================
// PARTNER APPLICATIONS & APPROVAL GATE
// ============================================================================

export async function isUserApprovedPartner(userId: number, companyIds: number[]): Promise<boolean> {
  const apps = await listPartnerApplicationsForUser(userId, "", companyIds);
  return apps.some((a) => a.status === "APPROVED");
}

export async function createPartnerApplicationRecord(input: {
  applicationType: PartnerApplicationType;
  applicantUserId: number;
  companyId: number | null;
  companyName: string;
  registrationNumber: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  serviceAreas: string[];
  capabilities: string[];
  notes: string;
  documents: Array<{ label: string; fileName: string; mimeType: string; sizeBytes: number }>;
  submitNow: boolean;
  actorRole: string;
}): Promise<PartnerApplicationRecord> {
  const applicationRef = makeRef("PTR");
  const storageAvailable = isPrivateBinaryStorageConfigured();
  const nowIso = new Date().toISOString();
  const status: PartnerApplicationStatus = input.submitNow ? "PENDING_REVIEW" : "DRAFT";

  const docs: PartnerDocumentMeta[] = input.documents.map((d) => ({
    id: `pdoc_${randomBytes(4).toString("hex")}`,
    label: d.label,
    fileName: d.fileName,
    mimeType: d.mimeType,
    sizeBytes: d.sizeBytes,
    storageAvailable,
    recordedAt: nowIso,
  }));

  let record: PartnerApplicationRecord | null = null;
  if (!isMemoryFallbackActive() && db) {
    try {
      const [inserted] = await db
        .insert(partnerApplications)
        .values({
          applicationRef,
          applicationType: input.applicationType,
          applicantUserId: input.applicantUserId,
          companyId: input.companyId,
          companyName: input.companyName,
          registrationNumber: input.registrationNumber,
          contactName: input.contactName,
          contactEmail: input.contactEmail,
          contactPhone: input.contactPhone,
          serviceAreas: input.serviceAreas,
          capabilities: input.capabilities,
          notes: input.notes,
          documents: docs,
          status,
        })
        .returning();
      record = mapApp(inserted);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  if (!record) {
    const mem = getMem();
    record = {
      id: mem.nextAppId++,
      applicationRef,
      applicationType: input.applicationType,
      applicantUserId: input.applicantUserId,
      companyId: input.companyId,
      companyName: input.companyName,
      registrationNumber: input.registrationNumber,
      contactName: input.contactName,
      contactEmail: input.contactEmail,
      contactPhone: input.contactPhone,
      serviceAreas: input.serviceAreas,
      capabilities: input.capabilities,
      notes: input.notes,
      documents: docs,
      status,
      reviewerEmail: "",
      reviewReason: "",
      reviewedAt: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    mem.applications.unshift(record);
  }

  await recordServiceAuditEvent({
    entityType: "PARTNER_APPLICATION",
    entityId: record.applicationRef,
    companyId: record.companyId,
    actorUserId: input.applicantUserId,
    actorEmail: input.contactEmail,
    actorRole: input.actorRole,
    action: "PARTNER_APPLICATION_SUBMITTED",
    summary: `${input.applicationType} application ${record.applicationRef} (${status}) for ${input.companyName}`,
    metadata: { applicationType: input.applicationType, status },
  });

  return record;
}

export async function listPartnerApplicationsForUser(
  userId: number,
  userEmail: string,
  companyIds: number[]
): Promise<PartnerApplicationRecord[]> {
  if (!isMemoryFallbackActive() && db) {
    try {
      const conds = [eq(partnerApplications.applicantUserId, userId)];
      if (userEmail) conds.push(eq(partnerApplications.contactEmail, userEmail));
      if (companyIds.length > 0) conds.push(inArray(partnerApplications.companyId, companyIds));
      const rows = await db
        .select()
        .from(partnerApplications)
        .where(or(...conds))
        .orderBy(desc(partnerApplications.createdAt));
      return rows.map(mapApp);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  const lower = userEmail.toLowerCase();
  return getMem().applications.filter(
    (a) =>
      a.applicantUserId === userId ||
      (lower && a.contactEmail.toLowerCase() === lower) ||
      (a.companyId !== null && companyIds.includes(a.companyId))
  );
}

export async function listAllPartnerApplicationsAdmin(): Promise<PartnerApplicationRecord[]> {
  if (!isMemoryFallbackActive() && db) {
    try {
      const rows = await db.select().from(partnerApplications).orderBy(desc(partnerApplications.createdAt));
      return rows.map(mapApp);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  return [...getMem().applications];
}

export async function reviewPartnerApplicationAdmin(
  idOrRef: string | number,
  decision: "APPROVED" | "CHANGES_REQUESTED" | "DECLINED",
  reviewReason: string,
  actor: { userId: number | null; email: string; role: string }
): Promise<PartnerApplicationRecord | null> {
  const raw = String(idOrRef).trim();
  const nowIso = new Date().toISOString();
  let updated: PartnerApplicationRecord | null = null;

  if (!isMemoryFallbackActive() && db) {
    try {
      const asNum = Number(raw);
      const rows =
        Number.isInteger(asNum) && asNum > 0 && String(asNum) === raw
          ? await db.select().from(partnerApplications).where(eq(partnerApplications.id, asNum)).limit(1)
          : await db.select().from(partnerApplications).where(eq(partnerApplications.applicationRef, raw)).limit(1);
      const existing = rows[0];
      if (!existing) return null;
      const [row] = await db
        .update(partnerApplications)
        .set({
          status: decision,
          reviewerEmail: actor.email,
          reviewReason,
          reviewedAt: new Date(nowIso),
          updatedAt: new Date(nowIso),
        })
        .where(eq(partnerApplications.id, existing.id))
        .returning();
      updated = mapApp(row);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  if (!updated) {
    const found = getMem().applications.find(
      (a) => String(a.id) === raw || a.applicationRef.toLowerCase() === raw.toLowerCase()
    );
    if (!found) return null;
    found.status = decision;
    found.reviewerEmail = actor.email;
    found.reviewReason = reviewReason;
    found.reviewedAt = nowIso;
    found.updatedAt = nowIso;
    updated = found;
  }

  await recordServiceAuditEvent({
    entityType: "PARTNER_APPLICATION",
    entityId: updated.applicationRef,
    companyId: updated.companyId,
    actorUserId: actor.userId,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: `PARTNER_APPLICATION_${decision}`,
    summary: `Application ${updated.applicationRef} marked ${decision}: ${reviewReason}`,
    metadata: { decision, companyName: updated.companyName },
  });

  return updated;
}

// ============================================================================
// PARTNER WORKSPACE: ASSIGNMENTS, AVAILABILITY & SAMPLE REQUESTS
// ============================================================================

export async function createPartnerAssignmentAdmin(
  input: {
    partnerUserId: number;
    partnerEmail: string;
    companyId: number | null;
    assignmentKind: PartnerAssignmentRecord["assignmentKind"];
    linkedRef: string;
    poNumber: string;
    title: string;
    scopeSummary: string;
    scheduledDate: string;
    currency: string;
  },
  actor: { userId: number | null; email: string; role: string }
): Promise<PartnerAssignmentRecord> {
  const assignmentRef = makeRef("ASN");
  const nowIso = new Date().toISOString();
  let record: PartnerAssignmentRecord | null = null;

  if (!isMemoryFallbackActive() && db) {
    try {
      const [inserted] = await db
        .insert(partnerAssignments)
        .values({
          assignmentRef,
          partnerUserId: input.partnerUserId,
          partnerEmail: input.partnerEmail.toLowerCase(),
          companyId: input.companyId,
          assignmentKind: input.assignmentKind,
          linkedRef: input.linkedRef,
          poNumber: input.poNumber,
          title: input.title,
          scopeSummary: input.scopeSummary,
          scheduledDate: input.scheduledDate,
          status: "ASSIGNED",
          currency: input.currency.toUpperCase(),
        })
        .returning();
      record = mapAssign(inserted);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  if (!record) {
    const mem = getMem();
    record = {
      id: mem.nextAssignId++,
      assignmentRef,
      partnerUserId: input.partnerUserId,
      partnerEmail: input.partnerEmail.toLowerCase(),
      companyId: input.companyId,
      assignmentKind: input.assignmentKind,
      linkedRef: input.linkedRef,
      poNumber: input.poNumber,
      title: input.title,
      scopeSummary: input.scopeSummary,
      scheduledDate: input.scheduledDate,
      status: "ASSIGNED",
      currency: input.currency.toUpperCase(),
      quoteAmountMinor: null,
      quoteNotes: "",
      quoteStatus: "NONE",
      milestones: [],
      customerSafeUpdate: "",
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    mem.assignments.unshift(record);
  }

  await recordServiceAuditEvent({
    entityType: "PARTNER_ASSIGNMENT",
    entityId: record.assignmentRef,
    companyId: record.companyId,
    actorUserId: actor.userId,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "PARTNER_WORK_ASSIGNED",
    summary: `Assigned ${record.assignmentRef} (${record.assignmentKind}) to ${record.partnerEmail}`,
    metadata: { linkedRef: record.linkedRef, poNumber: record.poNumber },
  });

  return record;
}

export async function listPartnerAssignmentsScoped(
  partnerUserId: number,
  companyIds: number[]
): Promise<PartnerAssignmentRecord[]> {
  if (!isMemoryFallbackActive() && db) {
    try {
      const conds = [eq(partnerAssignments.partnerUserId, partnerUserId)];
      if (companyIds.length > 0) conds.push(inArray(partnerAssignments.companyId, companyIds));
      const rows = await db
        .select()
        .from(partnerAssignments)
        .where(or(...conds))
        .orderBy(desc(partnerAssignments.updatedAt));
      return rows.map(mapAssign);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  return getMem().assignments.filter(
    (a) => a.partnerUserId === partnerUserId || (a.companyId !== null && companyIds.includes(a.companyId))
  );
}

export async function listAllPartnerAssignmentsAdmin(): Promise<PartnerAssignmentRecord[]> {
  if (!isMemoryFallbackActive() && db) {
    try {
      const rows = await db.select().from(partnerAssignments).orderBy(desc(partnerAssignments.updatedAt));
      return rows.map(mapAssign);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  return [...getMem().assignments];
}

export async function updatePartnerAssignmentScoped(
  idOrRef: string | number,
  partnerUserId: number,
  companyIds: number[],
  patch: {
    status?: "ACKNOWLEDGED" | "QUOTED" | "IN_PROGRESS" | "AWAITING_REVIEW";
    quoteAmountMinor?: number;
    quoteNotes?: string;
    customerSafeUpdate?: string;
    milestoneId?: string;
    milestoneStatus?: "PENDING" | "IN_PROGRESS" | "DONE";
    newMilestoneLabel?: string;
  },
  actorEmail: string
): Promise<{ record: PartnerAssignmentRecord | null; forbidden?: boolean }> {
  const raw = String(idOrRef).trim();
  const nowIso = new Date().toISOString();

  const list = await listAllPartnerAssignmentsAdmin();
  const existing = list.find(
    (a) => String(a.id) === raw || a.assignmentRef.toLowerCase() === raw.toLowerCase()
  );
  if (!existing) return { record: null };

  const allowed =
    existing.partnerUserId === partnerUserId ||
    (existing.companyId !== null && companyIds.includes(existing.companyId));
  if (!allowed) return { record: null, forbidden: true };

  const nextMilestones = [...existing.milestones];
  if (patch.newMilestoneLabel) {
    nextMilestones.push({
      id: `ms_${randomBytes(3).toString("hex")}`,
      label: patch.newMilestoneLabel,
      status: "PENDING",
      updatedAt: nowIso,
    });
  }
  if (patch.milestoneId && patch.milestoneStatus) {
    const target = nextMilestones.find((m) => m.id === patch.milestoneId);
    if (target) {
      target.status = patch.milestoneStatus;
      target.updatedAt = nowIso;
    }
  }

  const nextQuoteMinor =
    typeof patch.quoteAmountMinor === "number" ? Math.round(patch.quoteAmountMinor) : existing.quoteAmountMinor;
  const nextQuoteStatus: PartnerAssignmentRecord["quoteStatus"] =
    typeof patch.quoteAmountMinor === "number" ? "SUBMITTED" : existing.quoteStatus;
  const nextStatus: PartnerAssignmentStatus = patch.status || existing.status;

  let updated: PartnerAssignmentRecord | null = null;
  if (!isMemoryFallbackActive() && db) {
    try {
      const [row] = await db
        .update(partnerAssignments)
        .set({
          status: nextStatus,
          quoteAmountMinor: nextQuoteMinor,
          quoteNotes: patch.quoteNotes ?? existing.quoteNotes,
          quoteStatus: nextQuoteStatus,
          milestones: nextMilestones,
          customerSafeUpdate: patch.customerSafeUpdate ?? existing.customerSafeUpdate,
          updatedAt: new Date(nowIso),
        })
        .where(eq(partnerAssignments.id, existing.id))
        .returning();
      updated = mapAssign(row);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  if (!updated) {
    existing.status = nextStatus;
    existing.quoteAmountMinor = nextQuoteMinor;
    existing.quoteNotes = patch.quoteNotes ?? existing.quoteNotes;
    existing.quoteStatus = nextQuoteStatus;
    existing.milestones = nextMilestones;
    existing.customerSafeUpdate = patch.customerSafeUpdate ?? existing.customerSafeUpdate;
    existing.updatedAt = nowIso;
    updated = existing;
  }

  await recordServiceAuditEvent({
    entityType: "PARTNER_ASSIGNMENT",
    entityId: updated.assignmentRef,
    companyId: updated.companyId,
    actorUserId: partnerUserId,
    actorEmail,
    actorRole: "partner",
    action: "PARTNER_ASSIGNMENT_UPDATED",
    summary: `Partner updated ${updated.assignmentRef} (status: ${updated.status}, quote: ${updated.quoteStatus})`,
    metadata: { quoteAmountMinor: updated.quoteAmountMinor, currency: updated.currency },
  });

  return { record: updated };
}

export async function upsertPartnerAvailabilityRecord(input: {
  partnerUserId: number;
  companyId: number | null;
  dateIso: string;
  timeWindow: string;
  region: string;
  isAvailable: boolean;
  note: string;
}): Promise<PartnerAvailabilityRecord> {
  const nowIso = new Date().toISOString();
  if (!isMemoryFallbackActive() && db) {
    try {
      const [inserted] = await db
        .insert(partnerAvailability)
        .values(input)
        .returning();
      return mapAvail(inserted);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  const mem = getMem();
  const rec: PartnerAvailabilityRecord = {
    id: mem.nextAvailId++,
    ...input,
    updatedAt: nowIso,
  };
  mem.availability.unshift(rec);
  return rec;
}

export async function listPartnerAvailabilityScoped(partnerUserId: number): Promise<PartnerAvailabilityRecord[]> {
  if (!isMemoryFallbackActive() && db) {
    try {
      const rows = await db
        .select()
        .from(partnerAvailability)
        .where(eq(partnerAvailability.partnerUserId, partnerUserId))
        .orderBy(desc(partnerAvailability.dateIso));
      return rows.map(mapAvail);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  return getMem().availability.filter((a) => a.partnerUserId === partnerUserId);
}

export async function createPartnerSampleRequestRecord(input: {
  partnerUserId: number;
  companyId: number | null;
  productRef: string;
  quantity: number;
  deliveryAddress: string;
  purpose: string;
}): Promise<PartnerSampleRequestRecord> {
  const sampleRef = makeRef("SMP");
  const nowIso = new Date().toISOString();
  if (!isMemoryFallbackActive() && db) {
    try {
      const [inserted] = await db
        .insert(partnerSampleRequests)
        .values({ sampleRef, ...input, status: "REQUESTED" })
        .returning();
      return mapSample(inserted);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  const mem = getMem();
  const rec: PartnerSampleRequestRecord = {
    id: mem.nextSampleId++,
    sampleRef,
    ...input,
    status: "REQUESTED",
    staffNote: "",
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  mem.samples.unshift(rec);
  return rec;
}

export async function listPartnerSamplesScoped(partnerUserId: number): Promise<PartnerSampleRequestRecord[]> {
  if (!isMemoryFallbackActive() && db) {
    try {
      const rows = await db
        .select()
        .from(partnerSampleRequests)
        .where(eq(partnerSampleRequests.partnerUserId, partnerUserId))
        .orderBy(desc(partnerSampleRequests.createdAt));
      return rows.map(mapSample);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  return getMem().samples.filter((s) => s.partnerUserId === partnerUserId);
}

// ============================================================================
// COMMERCIAL REVIEW LIFECYCLE (draft -> submit -> review -> approve -> schedule/publish/close)
// ============================================================================

export async function createCommercialItemRecord(
  input: {
    itemType: CommercialItemType;
    submittedByUserId: number;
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
    internalNotes: string;
    submitNow: boolean;
  },
  actorRole: string
): Promise<CommercialReviewItemRecord> {
  const offerRef = makeRef("COM");
  const nowIso = new Date().toISOString();
  const status: CommercialItemStatus = input.submitNow ? "SUBMITTED" : "DRAFT";
  const isSponsored = input.isSponsored || input.itemType === "SPONSORED_COLLECTION";
  const disclosure =
    input.sponsorshipDisclosure || (isSponsored ? "Sponsored supplier collection" : "");

  let rec: CommercialReviewItemRecord | null = null;
  if (!isMemoryFallbackActive() && db) {
    try {
      const [inserted] = await db
        .insert(commercialReviewItems)
        .values({
          offerRef,
          itemType: input.itemType,
          submittedByUserId: input.submittedByUserId,
          submittedByEmail: input.submittedByEmail,
          companyId: input.companyId,
          supplierName: input.supplierName,
          title: input.title,
          publicSummary: input.publicSummary,
          isSponsored,
          sponsorshipDisclosure: disclosure,
          currency: input.currency.toUpperCase(),
          priceMinor: input.priceMinor,
          moq: input.moq,
          effectiveFrom: input.effectiveFrom,
          effectiveTo: input.effectiveTo,
          status,
          internalNotes: input.internalNotes,
        })
        .returning();
      rec = mapCommercial(inserted);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  if (!rec) {
    const mem = getMem();
    rec = {
      id: mem.nextCommId++,
      offerRef,
      itemType: input.itemType,
      submittedByUserId: input.submittedByUserId,
      submittedByEmail: input.submittedByEmail,
      companyId: input.companyId,
      supplierName: input.supplierName,
      title: input.title,
      publicSummary: input.publicSummary,
      isSponsored,
      sponsorshipDisclosure: disclosure,
      currency: input.currency.toUpperCase(),
      priceMinor: input.priceMinor,
      moq: input.moq,
      effectiveFrom: input.effectiveFrom,
      effectiveTo: input.effectiveTo,
      status,
      internalNotes: input.internalNotes,
      reviewerEmail: "",
      reviewReason: "",
      reviewedAt: null,
      publishedAt: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    mem.commercialItems.unshift(rec);
  }

  await recordServiceAuditEvent({
    entityType: "COMMERCIAL_ITEM",
    entityId: rec.offerRef,
    companyId: rec.companyId,
    actorUserId: input.submittedByUserId,
    actorEmail: input.submittedByEmail,
    actorRole,
    action: "COMMERCIAL_ITEM_CREATED",
    summary: `Created ${rec.itemType} ${rec.offerRef} (${rec.status})`,
    metadata: { itemType: rec.itemType, status: rec.status },
  });

  return rec;
}

export async function listCommercialItemsAdmin(): Promise<CommercialReviewItemRecord[]> {
  if (!isMemoryFallbackActive() && db) {
    try {
      const rows = await db.select().from(commercialReviewItems).orderBy(desc(commercialReviewItems.updatedAt));
      return rows.map(mapCommercial);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  return [...getMem().commercialItems];
}

export async function listPublishedCommercialOffers(): Promise<PublicCommercialOfferRecord[]> {
  const all = await listCommercialItemsAdmin();
  const nowMs = Date.now();
  return all
    .filter((item) => {
      if (item.status !== "PUBLISHED") return false;
      if (item.effectiveFrom && Date.parse(item.effectiveFrom) > nowMs) return false;
      if (item.effectiveTo && Date.parse(item.effectiveTo) + 86_400_000 < nowMs) return false;
      return true;
    })
    .map(stripCommercialInternal);
}

export async function transitionCommercialItemAdmin(
  idOrRef: string | number,
  input: {
    nextStatus: CommercialItemStatus;
    reviewReason: string;
    effectiveFrom?: string;
    effectiveTo?: string;
    internalNotes?: string;
  },
  actor: { userId: number | null; email: string; role: string }
): Promise<{ item: CommercialReviewItemRecord | null; error?: string }> {
  const raw = String(idOrRef).trim();
  const all = await listCommercialItemsAdmin();
  const existing = all.find(
    (c) => String(c.id) === raw || c.offerRef.toLowerCase() === raw.toLowerCase()
  );
  if (!existing) return { item: null, error: "Commercial item not found." };

  const allowed = ALLOWED_COMMERCIAL_TRANSITIONS[existing.status] || [];
  if (!allowed.includes(input.nextStatus)) {
    return {
      item: null,
      error: `Cannot move from ${existing.status} to ${input.nextStatus}. Allowed next steps: ${allowed.join(", ") || "none"}.`,
    };
  }

  const nextFrom = input.effectiveFrom ?? existing.effectiveFrom;
  const nextTo = input.effectiveTo ?? existing.effectiveTo;
  if ((input.nextStatus === "SCHEDULED" || input.nextStatus === "PUBLISHED") && !nextFrom) {
    return { item: null, error: "Effective start date is required before scheduling or publishing." };
  }

  const nowIso = new Date().toISOString();
  const publishedAt = input.nextStatus === "PUBLISHED" ? nowIso : existing.publishedAt;

  let updated: CommercialReviewItemRecord | null = null;
  if (!isMemoryFallbackActive() && db) {
    try {
      const [row] = await db
        .update(commercialReviewItems)
        .set({
          status: input.nextStatus,
          reviewerEmail: actor.email,
          reviewReason: input.reviewReason,
          effectiveFrom: nextFrom,
          effectiveTo: nextTo,
          internalNotes: input.internalNotes ?? existing.internalNotes,
          reviewedAt: new Date(nowIso),
          publishedAt: publishedAt ? new Date(publishedAt) : null,
          updatedAt: new Date(nowIso),
        })
        .where(eq(commercialReviewItems.id, existing.id))
        .returning();
      updated = mapCommercial(row);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  if (!updated) {
    existing.status = input.nextStatus;
    existing.reviewerEmail = actor.email;
    existing.reviewReason = input.reviewReason;
    existing.effectiveFrom = nextFrom;
    existing.effectiveTo = nextTo;
    if (input.internalNotes !== undefined) existing.internalNotes = input.internalNotes;
    existing.reviewedAt = nowIso;
    existing.publishedAt = publishedAt;
    existing.updatedAt = nowIso;
    updated = existing;
  }

  await recordServiceAuditEvent({
    entityType: "COMMERCIAL_ITEM",
    entityId: updated.offerRef,
    companyId: updated.companyId,
    actorUserId: actor.userId,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: `COMMERCIAL_${input.nextStatus}`,
    summary: `${updated.offerRef} moved ${existing.status} -> ${input.nextStatus}: ${input.reviewReason}`,
    metadata: { effectiveFrom: nextFrom, effectiveTo: nextTo },
  });

  return { item: updated };
}

// ============================================================================
// NON-SECRET PORTAL CONFIGURATION
// ============================================================================

export async function getNonSecretPortalSettings(): Promise<NonSecretPortalSettings> {
  if (!isMemoryFallbackActive() && db) {
    try {
      const rows = await db
        .select()
        .from(portalNonSecretSettings)
        .where(eq(portalNonSecretSettings.configKey, "default"))
        .limit(1);
      const r = rows[0];
      if (!r) return { ...DEFAULT_NON_SECRET_SETTINGS };
      return {
        serviceCategoriesNote: r.serviceCategoriesNote,
        eligibilityRulesNote: r.eligibilityRulesNote,
        supportedRegions: Array.isArray(r.supportedRegions) ? r.supportedRegions : [],
        workingHours: r.workingHours,
        publicSupportNotice: r.publicSupportNotice,
        notificationTemplates: Array.isArray(r.notificationTemplates) ? r.notificationTemplates : [],
        updatedByEmail: r.updatedByEmail,
        updatedAt: isoOrNow(r.updatedAt),
      };
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  return { ...getMem().settings };
}

export async function saveNonSecretPortalSettings(
  input: Omit<NonSecretPortalSettings, "updatedByEmail" | "updatedAt">,
  actor: { userId: number | null; email: string; role: string }
): Promise<NonSecretPortalSettings> {
  const nowIso = new Date().toISOString();
  let saved: NonSecretPortalSettings | null = null;

  if (!isMemoryFallbackActive() && db) {
    try {
      const existing = await db
        .select()
        .from(portalNonSecretSettings)
        .where(eq(portalNonSecretSettings.configKey, "default"))
        .limit(1);
      if (existing[0]) {
        await db
          .update(portalNonSecretSettings)
          .set({ ...input, updatedByEmail: actor.email, updatedAt: new Date(nowIso) })
          .where(eq(portalNonSecretSettings.id, existing[0].id));
      } else {
        await db.insert(portalNonSecretSettings).values({
          configKey: "default",
          ...input,
          updatedByEmail: actor.email,
        });
      }
      saved = { ...input, updatedByEmail: actor.email, updatedAt: nowIso };
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  if (!saved) {
    saved = { ...input, updatedByEmail: actor.email, updatedAt: nowIso };
    getMem().settings = saved;
  }

  await recordServiceAuditEvent({
    entityType: "PORTAL_SETTINGS",
    entityId: "default",
    companyId: null,
    actorUserId: actor.userId,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "NON_SECRET_SETTINGS_UPDATED",
    summary: "Updated non-secret portal configuration (copy, regions, hours, templates).",
  });

  return saved;
}
