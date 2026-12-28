import { randomBytes } from "node:crypto";
import { desc, eq, inArray, or } from "drizzle-orm";
import { db, isDatabaseConfigured } from "./index.ts";
import {
  customerCallbackRequests,
  customerCareCases,
  customerProjectChangeOrders,
  customerProjectMilestones,
  customerProjects,
  customerProjectSnags,
  customerProjectVersions,
  serviceAuditEvents,
  type CustomerCallbackRequestRow,
  type CustomerCareCaseRow,
  type CustomerProjectChangeOrderRow,
  type CustomerProjectMilestoneRow,
  type CustomerProjectRow,
  type CustomerProjectSnagRow,
  type CustomerProjectVersionRow,
} from "./schema.ts";
import {
  isPrivateBinaryStorageConfigured,
  listRequestsForAccount,
  recordServiceAuditEvent,
} from "./serviceCentreRepositories.ts";
import {
  listCustomerAssets,
  listWarrantyCertificates,
} from "./lifecycleCrmRepositories.ts";
import {
  ALLOWED_REFUND_TRANSITIONS,
  CONFIGURED_SELF_SERVICE_POLICIES,
  computeBoqTotalsMinor,
  REFUND_STATE_LABELS,
  type CallbackStatus,
  type CaseTimelineEvent,
  type ChangeOrderStatus,
  type ChannelAvailabilityItem,
  type ContactChannel,
  type CustomerCallbackRecord,
  type CustomerCareCaseRecord,
  type CustomerProjectChangeOrderRecord,
  type CustomerProjectDetail,
  type CustomerProjectMilestoneRecord,
  type CustomerProjectRecord,
  type CustomerProjectSnagRecord,
  type CustomerProjectStatus,
  type CustomerProjectVersionRecord,
  type EnrichedCustomerAssetRecord,
  type EvidenceMetadataItem,
  type InstallmentConfigStatus,
  type ProjectBoqLineItem,
  type ProjectDrawingDoc,
  type ProjectMilestoneKind,
  type ProjectMilestoneStatus,
  type ProjectParticipant,
  type ProjectSnagStatus,
  type RefundLifecycleStatus,
  type SelfServiceCaseStatus,
  type SelfServiceCaseType,
} from "../../shared/customerCareProjectsHelpers.ts";

// ============================================================================
// REAL CHANNEL & INSTALLMENT INTEGRATION STATUS (from env only)
// ============================================================================

export function getChannelAvailability(): ChannelAvailabilityItem[] {
  const emailConfigured = Boolean(
    (process.env.SMTP_USER && process.env.SMTP_PASS) || process.env.RESEND_API_KEY
  );
  const smsConfigured = Boolean(
    process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_FROM_NUMBER
  );
  const whatsappConfigured = Boolean(
    process.env.WHATSAPP_API_TOKEN || process.env.WHATSAPP_PHONE_NUMBER_ID
  );
  const phoneConfigured = Boolean(process.env.SUPPORT_PHONE_NUMBER || process.env.TWILIO_FROM_NUMBER);

  return [
    {
      channel: "email",
      label: "Email",
      configured: emailConfigured,
      note: emailConfigured
        ? "Email delivery provider is configured."
        : "Not connected yet. Preferences are saved, but automated emails will not send until SMTP or Resend is configured.",
    },
    {
      channel: "sms",
      label: "SMS",
      configured: smsConfigured,
      note: smsConfigured
        ? "SMS gateway is configured."
        : "Not connected yet. Preferences are saved, but SMS alerts will not be dispatched until an SMS provider is configured.",
    },
    {
      channel: "whatsapp",
      label: "WhatsApp",
      configured: whatsappConfigured,
      note: whatsappConfigured
        ? "WhatsApp Business API is configured."
        : "Not connected yet. Preferences are saved, but WhatsApp messages will not be sent until configured.",
    },
    {
      channel: "phone",
      label: "Phone callback",
      configured: phoneConfigured,
      note: phoneConfigured
        ? "Direct phone callback team line is configured."
        : "Manual staff callback only (no automated dialer connected).",
    },
  ];
}

export function getInstallmentConfigStatus(): InstallmentConfigStatus {
  const providerName = String(process.env.INSTALLMENT_PROVIDER_NAME || "").trim();
  const apiKey = String(process.env.INSTALLMENT_PROVIDER_API_KEY || "").trim();
  if (providerName && apiKey) {
    return {
      liveProviderConfigured: true,
      mode: "LIVE_PROVIDER",
      providerName,
      notice: `Installment options are connected to ${providerName}.`,
    };
  }
  return {
    liveProviderConfigured: false,
    mode: "REFERRAL_INQUIRY_ONLY",
    providerName: "",
    notice:
      "No live installment provider is connected. Installment plans are available by referral or inquiry only after staff review.",
  };
}

// ============================================================================
// DEV-ONLY IN-MEMORY FALLBACK
// ============================================================================

interface CareProjectsMemStore {
  nextCaseId: number;
  nextCallbackId: number;
  nextProjectId: number;
  nextVersionId: number;
  nextChangeOrderId: number;
  nextMilestoneId: number;
  nextSnagId: number;
  cases: CustomerCareCaseRecord[];
  callbacks: CustomerCallbackRecord[];
  projects: CustomerProjectRecord[];
  versions: CustomerProjectVersionRecord[];
  changeOrders: CustomerProjectChangeOrderRecord[];
  milestones: CustomerProjectMilestoneRecord[];
  snags: CustomerProjectSnagRecord[];
}

const g = globalThis as unknown as { _perryCareProjectsMem?: CareProjectsMemStore };
function getMem(): CareProjectsMemStore {
  if (!g._perryCareProjectsMem) {
    g._perryCareProjectsMem = {
      nextCaseId: 1,
      nextCallbackId: 1,
      nextProjectId: 1,
      nextVersionId: 1,
      nextChangeOrderId: 1,
      nextMilestoneId: 1,
      nextSnagId: 1,
      cases: [],
      callbacks: [],
      projects: [],
      versions: [],
      changeOrders: [],
      milestones: [],
      snags: [],
    };
  }
  return g._perryCareProjectsMem;
}

function makeRef(prefix: string): string {
  return `${prefix}-${new Date().getFullYear()}-${randomBytes(3).toString("hex").toUpperCase()}`;
}

function isoOrNow(v: Date | string | null | undefined): string {
  if (!v) return new Date().toISOString();
  return v instanceof Date ? v.toISOString() : String(v);
}

// ============================================================================
// ROW MAPPERS
// ============================================================================

function mapCaseRow(r: CustomerCareCaseRow): CustomerCareCaseRecord {
  return {
    id: r.id,
    referenceCode: r.referenceCode,
    userId: r.userId,
    companyId: r.companyId,
    contactName: r.contactName,
    contactEmail: r.contactEmail,
    contactPhone: r.contactPhone,
    caseType: r.caseType as SelfServiceCaseType,
    linkedOrderRef: r.linkedOrderRef,
    linkedProductRef: r.linkedProductRef,
    linkedServiceRequestRef: r.linkedServiceRequestRef,
    linkedAssetId: r.linkedAssetId,
    subject: r.subject,
    description: r.description,
    status: r.status as SelfServiceCaseStatus,
    policySourceLabel: r.policySourceLabel,
    policyEligibilityNote: r.policyEligibilityNote,
    evidenceMetadata: Array.isArray(r.evidenceMetadata) ? r.evidenceMetadata : [],
    requestRefund: Boolean(r.requestRefund),
    refundStatus: (r.refundStatus || "NONE") as RefundLifecycleStatus,
    refundRequestedMinor: Number(r.refundRequestedMinor || 0),
    refundApprovedMinor: Number(r.refundApprovedMinor || 0),
    currency: r.currency || "LKR",
    refundGatewayRef: r.refundGatewayRef || "",
    refundReceivedAt: r.refundReceivedAt ? isoOrNow(r.refundReceivedAt) : null,
    staffReviewerEmail: r.staffReviewerEmail || "",
    evidenceReviewNote: r.evidenceReviewNote || "",
    decisionReason: r.decisionReason || "",
    approvedOutcome: r.approvedOutcome || "",
    requiredNextStep: r.requiredNextStep || "",
    customerUpdate: r.customerUpdate || "",
    timeline: Array.isArray(r.timeline) ? r.timeline : [],
    createdAt: isoOrNow(r.createdAt),
    updatedAt: isoOrNow(r.updatedAt),
  };
}

function mapCallbackRow(r: CustomerCallbackRequestRow): CustomerCallbackRecord {
  return {
    id: r.id,
    callbackRef: r.callbackRef,
    userId: r.userId,
    companyId: r.companyId,
    linkedType: (r.linkedType || "NONE") as CustomerCallbackRecord["linkedType"],
    linkedRef: r.linkedRef || "",
    contactName: r.contactName,
    contactEmail: r.contactEmail,
    contactPhone: r.contactPhone,
    preferredChannel: (r.preferredChannel || "phone") as ContactChannel,
    preferredWindow: r.preferredWindow,
    topic: r.topic,
    consentGiven: Boolean(r.consentGiven),
    status: (r.status || "REQUESTED") as CallbackStatus,
    staffNote: r.staffNote || "",
    scheduledFor: r.scheduledFor || null,
    createdAt: isoOrNow(r.createdAt),
    updatedAt: isoOrNow(r.updatedAt),
  };
}

function mapProjectRow(r: CustomerProjectRow): CustomerProjectRecord {
  return {
    id: r.id,
    projectCode: r.projectCode,
    title: r.title,
    summary: r.summary,
    userId: r.userId,
    companyId: r.companyId,
    ownerEmail: r.ownerEmail,
    status: (r.status || "ACTIVE") as CustomerProjectStatus,
    currency: r.currency || "LKR",
    participants: Array.isArray(r.participants) ? r.participants : [],
    currentVersionNumber: Number(r.currentVersionNumber || 0),
    linkedAssetIds: Array.isArray(r.linkedAssetIds) ? r.linkedAssetIds : [],
    createdAt: isoOrNow(r.createdAt),
    updatedAt: isoOrNow(r.updatedAt),
  };
}

function mapVersionRow(r: CustomerProjectVersionRow): CustomerProjectVersionRecord {
  return {
    id: r.id,
    projectId: r.projectId,
    versionNumber: r.versionNumber,
    title: r.title,
    notes: r.notes || "",
    drawingDocs: Array.isArray(r.drawingDocs) ? r.drawingDocs : [],
    boqItems: Array.isArray(r.boqItems) ? r.boqItems : [],
    subtotalMinor: Number(r.subtotalMinor || 0),
    taxMinor: Number(r.taxMinor || 0),
    totalMinor: Number(r.totalMinor || 0),
    currency: r.currency || "LKR",
    status: (r.status || "SHARED_FOR_REVIEW") as CustomerProjectVersionRecord["status"],
    approvedAt: r.approvedAt ? isoOrNow(r.approvedAt) : null,
    approvedByUserId: r.approvedByUserId,
    approvedByEmail: r.approvedByEmail || "",
    createdByEmail: r.createdByEmail || "",
    createdAt: isoOrNow(r.createdAt),
  };
}

function mapChangeOrderRow(r: CustomerProjectChangeOrderRow): CustomerProjectChangeOrderRecord {
  return {
    id: r.id,
    projectId: r.projectId,
    baseVersionId: r.baseVersionId,
    changeRef: r.changeRef,
    title: r.title,
    reason: r.reason,
    deltaMinor: Number(r.deltaMinor || 0),
    currency: r.currency || "LKR",
    status: (r.status || "REQUESTED") as ChangeOrderStatus,
    requestedByRole: (r.requestedByRole || "CUSTOMER") as "CUSTOMER" | "STAFF",
    requestedByEmail: r.requestedByEmail || "",
    decidedByEmail: r.decidedByEmail || "",
    decisionNote: r.decisionNote || "",
    decidedAt: r.decidedAt ? isoOrNow(r.decidedAt) : null,
    createdAt: isoOrNow(r.createdAt),
  };
}

function mapMilestoneRow(r: CustomerProjectMilestoneRow): CustomerProjectMilestoneRecord {
  return {
    id: r.id,
    projectId: r.projectId,
    kind: (r.kind || "MILESTONE") as ProjectMilestoneKind,
    title: r.title,
    dueDate: r.dueDate || "",
    status: (r.status || "PLANNED") as ProjectMilestoneStatus,
    notes: r.notes || "",
    recordedAt: isoOrNow(r.recordedAt),
  };
}

function mapSnagRow(r: CustomerProjectSnagRow): CustomerProjectSnagRecord {
  return {
    id: r.id,
    projectId: r.projectId,
    snagRef: r.snagRef,
    title: r.title,
    description: r.description,
    ownerName: r.ownerName || "Unassigned",
    dueDate: r.dueDate || "",
    status: (r.status || "OPEN") as ProjectSnagStatus,
    resolutionNote: r.resolutionNote || "",
    reportedByEmail: r.reportedByEmail || "",
    createdAt: isoOrNow(r.createdAt),
    updatedAt: isoOrNow(r.updatedAt),
  };
}

// ============================================================================
// SELF-SERVICE CASES (Complaints, Warranty, Returns, Take-back, Replacement)
// NEVER auto-approves any refund, warranty, return, replacement, or take-back.
// ============================================================================

export async function createSelfServiceCaseRecord(input: {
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
  requestRefund: boolean;
  refundRequestedMinor: number;
  currency: string;
  evidenceMetadata: Array<{ fileName: string; mimeType: string; sizeBytes: number; note: string }>;
  actorRole: string;
}): Promise<CustomerCareCaseRecord> {
  const policy =
    CONFIGURED_SELF_SERVICE_POLICIES.find((p) => p.caseType === input.caseType) ||
    CONFIGURED_SELF_SERVICE_POLICIES[0];
  const storageAvailable = isPrivateBinaryStorageConfigured();
  const nowIso = new Date().toISOString();
  const referenceCode = makeRef("SUP");
  const cleanCurrency = input.currency.toUpperCase();
  const initialRefundStatus: RefundLifecycleStatus = input.requestRefund ? "REQUESTED" : "NONE";

  const evidence: EvidenceMetadataItem[] = input.evidenceMetadata.map((item) => ({
    id: `ev_${randomBytes(4).toString("hex")}`,
    fileName: item.fileName,
    mimeType: item.mimeType,
    sizeBytes: item.sizeBytes,
    note: item.note,
    storageAvailable,
    recordedAt: nowIso,
  }));

  const timeline: CaseTimelineEvent[] = [
    {
      id: `tl_${randomBytes(4).toString("hex")}`,
      at: nowIso,
      actorRole: input.actorRole,
      label: "Case submitted",
      detail: input.requestRefund
        ? "Submitted for staff review with refund requested. No automatic approval applied."
        : "Submitted for manual staff review.",
    },
  ];

  let record: CustomerCareCaseRecord;

  if (isDatabaseConfigured && db) {
    const [inserted] = await db
      .insert(customerCareCases)
      .values({
        referenceCode,
        userId: input.userId,
        companyId: input.companyId,
        contactName: input.contactName,
        contactEmail: input.contactEmail,
        contactPhone: input.contactPhone,
        caseType: input.caseType,
        linkedOrderRef: input.linkedOrderRef,
        linkedProductRef: input.linkedProductRef,
        linkedServiceRequestRef: input.linkedServiceRequestRef,
        linkedAssetId: input.linkedAssetId,
        subject: input.subject,
        description: input.description,
        status: "SUBMITTED",
        policySourceLabel: policy.policySource,
        policyEligibilityNote: policy.eligibilitySummary,
        evidenceMetadata: evidence,
        requestRefund: input.requestRefund,
        refundStatus: initialRefundStatus,
        refundRequestedMinor: input.requestRefund ? Math.max(0, Math.round(input.refundRequestedMinor)) : 0,
        refundApprovedMinor: 0,
        currency: cleanCurrency,
        timeline,
      })
      .returning();
    record = mapCaseRow(inserted);
  } else {
    const mem = getMem();
    record = {
      id: mem.nextCaseId++,
      referenceCode,
      userId: input.userId,
      companyId: input.companyId,
      contactName: input.contactName,
      contactEmail: input.contactEmail,
      contactPhone: input.contactPhone,
      caseType: input.caseType,
      linkedOrderRef: input.linkedOrderRef,
      linkedProductRef: input.linkedProductRef,
      linkedServiceRequestRef: input.linkedServiceRequestRef,
      linkedAssetId: input.linkedAssetId,
      subject: input.subject,
      description: input.description,
      status: "SUBMITTED",
      policySourceLabel: policy.policySource,
      policyEligibilityNote: policy.eligibilitySummary,
      evidenceMetadata: evidence,
      requestRefund: input.requestRefund,
      refundStatus: initialRefundStatus,
      refundRequestedMinor: input.requestRefund ? Math.max(0, Math.round(input.refundRequestedMinor)) : 0,
      refundApprovedMinor: 0,
      currency: cleanCurrency,
      refundGatewayRef: "",
      refundReceivedAt: null,
      staffReviewerEmail: "",
      evidenceReviewNote: "",
      decisionReason: "",
      approvedOutcome: "",
      requiredNextStep: policy.reviewStepSummary,
      customerUpdate: "",
      timeline,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    mem.cases.unshift(record);
  }

  await recordServiceAuditEvent({
    entityType: "CARE_CASE",
    entityId: record.referenceCode,
    companyId: record.companyId,
    actorUserId: input.userId,
    actorEmail: input.contactEmail,
    actorRole: input.actorRole,
    action: "CARE_CASE_SUBMITTED",
    summary: `${input.caseType} ${record.referenceCode} submitted${input.requestRefund ? " (refund requested)" : ""}`,
    metadata: {
      caseType: input.caseType,
      requestRefund: input.requestRefund,
      refundRequestedMinor: record.refundRequestedMinor,
      currency: record.currency,
    },
  });

  return record;
}

export async function listSelfServiceCasesForAccount(
  userId: number,
  userEmail: string,
  companyIds: number[]
): Promise<CustomerCareCaseRecord[]> {
  const emailLower = userEmail.toLowerCase();
  if (isDatabaseConfigured && db) {
    const conds = [eq(customerCareCases.userId, userId), eq(customerCareCases.contactEmail, userEmail)];
    if (companyIds.length > 0) {
      conds.push(inArray(customerCareCases.companyId, companyIds));
    }
    const rows = await db
      .select()
      .from(customerCareCases)
      .where(or(...conds))
      .orderBy(desc(customerCareCases.createdAt));
    return rows.map(mapCaseRow);
  }
  return getMem().cases.filter(
    (c) =>
      c.userId === userId ||
      c.contactEmail.toLowerCase() === emailLower ||
      (c.companyId !== null && companyIds.includes(c.companyId))
  );
}

export async function listAllSelfServiceCasesAdmin(): Promise<CustomerCareCaseRecord[]> {
  if (isDatabaseConfigured && db) {
    const rows = await db.select().from(customerCareCases).orderBy(desc(customerCareCases.createdAt));
    return rows.map(mapCaseRow);
  }
  return [...getMem().cases];
}

export async function getSelfServiceCaseByIdOrRef(
  idOrRef: string | number
): Promise<CustomerCareCaseRecord | null> {
  const raw = String(idOrRef).trim();
  if (isDatabaseConfigured && db) {
    const asNum = Number(raw);
    const rows =
      Number.isInteger(asNum) && asNum > 0 && String(asNum) === raw
        ? await db.select().from(customerCareCases).where(eq(customerCareCases.id, asNum)).limit(1)
        : await db.select().from(customerCareCases).where(eq(customerCareCases.referenceCode, raw)).limit(1);
    return rows[0] ? mapCaseRow(rows[0]) : null;
  }
  return (
    getMem().cases.find((c) => String(c.id) === raw || c.referenceCode.toLowerCase() === raw.toLowerCase()) ||
    null
  );
}

export async function reviewSelfServiceCaseAdmin(
  idOrRef: string | number,
  patch: {
    status?: SelfServiceCaseStatus;
    evidenceReviewNote?: string;
    decisionReason?: string;
    approvedOutcome?: string;
    requiredNextStep?: string;
    customerUpdate?: string;
    refundStatus?: Exclude<RefundLifecycleStatus, "NONE">;
    refundApprovedMinor?: number;
    refundGatewayRef?: string;
  },
  actor: { userId: number | null; email: string; role: string }
): Promise<{ record: CustomerCareCaseRecord | null; error?: string }> {
  const existing = await getSelfServiceCaseByIdOrRef(idOrRef);
  if (!existing) return { record: null, error: "Case not found." };

  let nextRefundStatus = existing.refundStatus;
  let refundReceivedAt: string | null = existing.refundReceivedAt;

  if (patch.refundStatus && patch.refundStatus !== existing.refundStatus) {
    const allowed = ALLOWED_REFUND_TRANSITIONS[existing.refundStatus] || [];
    if (!allowed.includes(patch.refundStatus)) {
      return {
        record: null,
        error: `Cannot move refund status directly from "${REFUND_STATE_LABELS[existing.refundStatus]}" to "${REFUND_STATE_LABELS[patch.refundStatus]}". Allowed next steps: ${allowed.map((s) => REFUND_STATE_LABELS[s]).join(", ") || "none"}.`,
      };
    }
    nextRefundStatus = patch.refundStatus;
    if (nextRefundStatus === "RECEIVED") {
      refundReceivedAt = new Date().toISOString();
    }
  }

  const nowIso = new Date().toISOString();
  const nextStatus = patch.status || existing.status;
  const timelineParts: string[] = [];
  if (patch.status && patch.status !== existing.status) timelineParts.push(`Case status -> ${patch.status}`);
  if (patch.refundStatus && patch.refundStatus !== existing.refundStatus) {
    timelineParts.push(`Refund -> ${REFUND_STATE_LABELS[nextRefundStatus]}`);
  }
  if (patch.customerUpdate) timelineParts.push(patch.customerUpdate);

  const newEvent: CaseTimelineEvent = {
    id: `tl_${randomBytes(4).toString("hex")}`,
    at: nowIso,
    actorRole: actor.role,
    label: patch.refundStatus && patch.refundStatus !== existing.refundStatus
      ? `Refund: ${REFUND_STATE_LABELS[nextRefundStatus]}`
      : "Staff review recorded",
    detail: timelineParts.join(" · ") || "Updated review notes.",
  };

  const nextTimeline = [...existing.timeline, newEvent];
  const nextRequestRefund = existing.requestRefund || nextRefundStatus !== "NONE";
  const nextApprovedMinor =
    typeof patch.refundApprovedMinor === "number"
      ? Math.max(0, Math.round(patch.refundApprovedMinor))
      : existing.refundApprovedMinor;

  let updated: CustomerCareCaseRecord;

  if (isDatabaseConfigured && db) {
    const [row] = await db
      .update(customerCareCases)
      .set({
        status: nextStatus,
        staffReviewerEmail: actor.email,
        evidenceReviewNote: patch.evidenceReviewNote ?? existing.evidenceReviewNote,
        decisionReason: patch.decisionReason ?? existing.decisionReason,
        approvedOutcome: patch.approvedOutcome ?? existing.approvedOutcome,
        requiredNextStep: patch.requiredNextStep ?? existing.requiredNextStep,
        customerUpdate: patch.customerUpdate ?? existing.customerUpdate,
        requestRefund: nextRequestRefund,
        refundStatus: nextRefundStatus,
        refundApprovedMinor: nextApprovedMinor,
        refundGatewayRef: patch.refundGatewayRef ?? existing.refundGatewayRef,
        refundReceivedAt: refundReceivedAt ? new Date(refundReceivedAt) : null,
        timeline: nextTimeline,
        updatedAt: new Date(nowIso),
      })
      .where(eq(customerCareCases.id, existing.id))
      .returning();
    updated = mapCaseRow(row);
  } else {
    existing.status = nextStatus;
    existing.staffReviewerEmail = actor.email;
    existing.evidenceReviewNote = patch.evidenceReviewNote ?? existing.evidenceReviewNote;
    existing.decisionReason = patch.decisionReason ?? existing.decisionReason;
    existing.approvedOutcome = patch.approvedOutcome ?? existing.approvedOutcome;
    existing.requiredNextStep = patch.requiredNextStep ?? existing.requiredNextStep;
    existing.customerUpdate = patch.customerUpdate ?? existing.customerUpdate;
    existing.requestRefund = nextRequestRefund;
    existing.refundStatus = nextRefundStatus;
    existing.refundApprovedMinor = nextApprovedMinor;
    existing.refundGatewayRef = patch.refundGatewayRef ?? existing.refundGatewayRef;
    existing.refundReceivedAt = refundReceivedAt;
    existing.timeline = nextTimeline;
    existing.updatedAt = nowIso;
    updated = existing;
  }

  await recordServiceAuditEvent({
    entityType: "CARE_CASE",
    entityId: updated.referenceCode,
    companyId: updated.companyId,
    actorUserId: actor.userId,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: patch.refundStatus && patch.refundStatus !== existing.refundStatus
      ? "REFUND_STATE_ADVANCED"
      : "CARE_CASE_REVIEWED",
    summary: `Case ${updated.referenceCode} updated by staff (${nextStatus}, refund: ${nextRefundStatus})`,
    metadata: {
      previousRefundStatus: existing.refundStatus,
      nextRefundStatus,
      refundApprovedMinor: nextApprovedMinor,
      decisionReason: updated.decisionReason,
    },
  });

  return { record: updated };
}

// ============================================================================
// CALLBACK REQUESTS
// ============================================================================

export async function createCallbackRequestRecord(input: {
  userId: number | null;
  companyId: number | null;
  linkedType: CustomerCallbackRecord["linkedType"];
  linkedRef: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  preferredChannel: ContactChannel;
  preferredWindow: string;
  topic: string;
  consentGiven: boolean;
  actorRole: string;
}): Promise<CustomerCallbackRecord> {
  const callbackRef = makeRef("CBK");
  const nowIso = new Date().toISOString();
  let record: CustomerCallbackRecord;

  if (isDatabaseConfigured && db) {
    const [inserted] = await db
      .insert(customerCallbackRequests)
      .values({
        callbackRef,
        userId: input.userId,
        companyId: input.companyId,
        linkedType: input.linkedType,
        linkedRef: input.linkedRef,
        contactName: input.contactName,
        contactEmail: input.contactEmail,
        contactPhone: input.contactPhone,
        preferredChannel: input.preferredChannel,
        preferredWindow: input.preferredWindow,
        topic: input.topic,
        consentGiven: input.consentGiven,
        status: "REQUESTED",
      })
      .returning();
    record = mapCallbackRow(inserted);
  } else {
    const mem = getMem();
    record = {
      id: mem.nextCallbackId++,
      callbackRef,
      userId: input.userId,
      companyId: input.companyId,
      linkedType: input.linkedType,
      linkedRef: input.linkedRef,
      contactName: input.contactName,
      contactEmail: input.contactEmail,
      contactPhone: input.contactPhone,
      preferredChannel: input.preferredChannel,
      preferredWindow: input.preferredWindow,
      topic: input.topic,
      consentGiven: input.consentGiven,
      status: "REQUESTED",
      staffNote: "",
      scheduledFor: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    mem.callbacks.unshift(record);
  }

  await recordServiceAuditEvent({
    entityType: "CALLBACK_REQUEST",
    entityId: record.callbackRef,
    companyId: record.companyId,
    actorUserId: input.userId,
    actorEmail: input.contactEmail,
    actorRole: input.actorRole,
    action: "CALLBACK_REQUESTED",
    summary: `Callback ${record.callbackRef} requested (${input.preferredChannel})`,
    metadata: { linkedType: input.linkedType, linkedRef: input.linkedRef },
  });

  return record;
}

export async function listCallbacksForAccount(
  userId: number,
  userEmail: string,
  companyIds: number[]
): Promise<CustomerCallbackRecord[]> {
  const emailLower = userEmail.toLowerCase();
  if (isDatabaseConfigured && db) {
    const conds = [eq(customerCallbackRequests.userId, userId), eq(customerCallbackRequests.contactEmail, userEmail)];
    if (companyIds.length > 0) {
      conds.push(inArray(customerCallbackRequests.companyId, companyIds));
    }
    const rows = await db
      .select()
      .from(customerCallbackRequests)
      .where(or(...conds))
      .orderBy(desc(customerCallbackRequests.createdAt));
    return rows.map(mapCallbackRow);
  }
  return getMem().callbacks.filter(
    (c) =>
      c.userId === userId ||
      c.contactEmail.toLowerCase() === emailLower ||
      (c.companyId !== null && companyIds.includes(c.companyId))
  );
}

export async function listAllCallbacksAdmin(): Promise<CustomerCallbackRecord[]> {
  if (isDatabaseConfigured && db) {
    const rows = await db.select().from(customerCallbackRequests).orderBy(desc(customerCallbackRequests.createdAt));
    return rows.map(mapCallbackRow);
  }
  return [...getMem().callbacks];
}

export async function updateCallbackAdmin(
  idOrRef: string | number,
  patch: { status: CallbackStatus; staffNote: string; scheduledFor: string | null },
  actor: { userId: number | null; email: string; role: string }
): Promise<CustomerCallbackRecord | null> {
  const raw = String(idOrRef).trim();
  const nowIso = new Date().toISOString();

  if (isDatabaseConfigured && db) {
    const asNum = Number(raw);
    const existingRows =
      Number.isInteger(asNum) && asNum > 0 && String(asNum) === raw
        ? await db.select().from(customerCallbackRequests).where(eq(customerCallbackRequests.id, asNum)).limit(1)
        : await db.select().from(customerCallbackRequests).where(eq(customerCallbackRequests.callbackRef, raw)).limit(1);
    const existing = existingRows[0];
    if (!existing) return null;
    const [updated] = await db
      .update(customerCallbackRequests)
      .set({
        status: patch.status,
        staffNote: patch.staffNote,
        scheduledFor: patch.scheduledFor,
        updatedAt: new Date(nowIso),
      })
      .where(eq(customerCallbackRequests.id, existing.id))
      .returning();
    await recordServiceAuditEvent({
      entityType: "CALLBACK_REQUEST",
      entityId: updated.callbackRef,
      companyId: updated.companyId,
      actorUserId: actor.userId,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: "CALLBACK_UPDATED",
      summary: `Callback ${updated.callbackRef} marked ${patch.status}`,
      metadata: { status: patch.status },
    });
    return mapCallbackRow(updated);
  }

  const found = getMem().callbacks.find(
    (c) => String(c.id) === raw || c.callbackRef.toLowerCase() === raw.toLowerCase()
  );
  if (!found) return null;
  found.status = patch.status;
  found.staffNote = patch.staffNote;
  found.scheduledFor = patch.scheduledFor;
  found.updatedAt = nowIso;
  return found;
}

// ============================================================================
// ENRICHED ASSETS & WARRANTY HISTORY
// ============================================================================

export async function listEnrichedAssetsForAccount(
  userId: number,
  userEmail: string,
  companyIds: number[]
): Promise<EnrichedCustomerAssetRecord[]> {
  const [assets, certs, requests, cases] = await Promise.all([
    listCustomerAssets(userId),
    listWarrantyCertificates(userId),
    listRequestsForAccount(userId, companyIds),
    listSelfServiceCasesForAccount(userId, userEmail, companyIds),
  ]);

  return assets.map((asset) => {
    const cert = certs.find((c) => c.assetId === asset.id) || certs.find((c) => c.productId === asset.productId);
    const linkedReqs = requests
      .filter(
        (r) =>
          (asset.orderCode && r.summary.toLowerCase().includes(asset.orderCode.toLowerCase())) ||
          (asset.serialNumber && r.summary.toLowerCase().includes(asset.serialNumber.toLowerCase()))
      )
      .map((r) => ({
        referenceCode: r.referenceCode,
        serviceTitle: r.serviceTitle,
        status: r.status,
        updatedAt: r.updatedAt,
      }));
    const linkedCases = cases
      .filter(
        (c) =>
          c.linkedAssetId === asset.id ||
          (asset.orderCode && c.linkedOrderRef.toLowerCase() === asset.orderCode.toLowerCase()) ||
          (asset.productId && c.linkedProductRef.toLowerCase() === asset.productId.toLowerCase())
      )
      .map((c) => ({
        referenceCode: c.referenceCode,
        caseType: c.caseType,
        status: c.status,
        updatedAt: c.updatedAt,
      }));

    return {
      id: asset.id,
      productName: asset.productName,
      productId: asset.productId,
      variantLabel: asset.variantLabel || "",
      serialNumber: asset.serialNumber || "",
      modelLabel: asset.variantLabel || asset.productId || "",
      orderCode: asset.orderCode || "",
      purchaseDate: asset.purchaseDate || null,
      installationDate: asset.handoverDate || null,
      warrantyStatus: cert ? cert.status : "NO_CERTIFICATE_RECORDED",
      warrantyExpiryDate: cert ? cert.expiryDate : null,
      warrantyTermsSummary: cert ? cert.coverageTerms : "No warranty certificate recorded in system yet.",
      warrantyExpirySource: cert
        ? `Issued certificate ${cert.certificateNumber}`
        : "Not available until a certificate is issued",
      locationLabel: asset.locations?.[0]?.locationLabel || asset.locations?.[0]?.city || "",
      linkedServiceRequests: linkedReqs,
      linkedCases,
    };
  });
}

// ============================================================================
// CUSTOMER ROOM / DESIGN PROJECT TRACKING
// ============================================================================

export async function createCustomerProjectRecord(
  input: {
    title: string;
    summary: string;
    ownerEmail: string;
    userId: number | null;
    companyId: number | null;
    currency: string;
    participants: ProjectParticipant[];
    linkedAssetIds: number[];
  },
  actor: { userId: number | null; email: string; role: string }
): Promise<CustomerProjectRecord> {
  const projectCode = makeRef("PRJ");
  const nowIso = new Date().toISOString();
  const cleanCurrency = input.currency.toUpperCase();
  let record: CustomerProjectRecord;

  if (isDatabaseConfigured && db) {
    const [inserted] = await db
      .insert(customerProjects)
      .values({
        projectCode,
        title: input.title,
        summary: input.summary,
        userId: input.userId,
        companyId: input.companyId,
        ownerEmail: input.ownerEmail.toLowerCase(),
        status: "ACTIVE",
        currency: cleanCurrency,
        participants: input.participants,
        currentVersionNumber: 0,
        linkedAssetIds: input.linkedAssetIds,
      })
      .returning();
    record = mapProjectRow(inserted);
  } else {
    const mem = getMem();
    record = {
      id: mem.nextProjectId++,
      projectCode,
      title: input.title,
      summary: input.summary,
      userId: input.userId,
      companyId: input.companyId,
      ownerEmail: input.ownerEmail.toLowerCase(),
      status: "ACTIVE",
      currency: cleanCurrency,
      participants: input.participants,
      currentVersionNumber: 0,
      linkedAssetIds: input.linkedAssetIds,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    mem.projects.unshift(record);
  }

  await recordServiceAuditEvent({
    entityType: "CUSTOMER_PROJECT",
    entityId: record.projectCode,
    companyId: record.companyId,
    actorUserId: actor.userId,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "PROJECT_CREATED",
    summary: `Project ${record.projectCode} created for ${record.ownerEmail}`,
    metadata: { title: record.title, currency: record.currency },
  });

  return record;
}

export async function listCustomerProjectsForAccount(
  userId: number,
  userEmail: string,
  companyIds: number[]
): Promise<CustomerProjectRecord[]> {
  const emailLower = userEmail.toLowerCase();
  if (isDatabaseConfigured && db) {
    const conds = [eq(customerProjects.userId, userId), eq(customerProjects.ownerEmail, emailLower)];
    if (companyIds.length > 0) {
      conds.push(inArray(customerProjects.companyId, companyIds));
    }
    const rows = await db
      .select()
      .from(customerProjects)
      .where(or(...conds))
      .orderBy(desc(customerProjects.updatedAt));
    return rows.map(mapProjectRow);
  }
  return getMem().projects.filter(
    (p) =>
      p.userId === userId ||
      p.ownerEmail.toLowerCase() === emailLower ||
      (p.companyId !== null && companyIds.includes(p.companyId)) ||
      p.participants.some((part) => part.email.toLowerCase() === emailLower)
  );
}

export async function listAllCustomerProjectsAdmin(): Promise<CustomerProjectRecord[]> {
  if (isDatabaseConfigured && db) {
    const rows = await db.select().from(customerProjects).orderBy(desc(customerProjects.updatedAt));
    return rows.map(mapProjectRow);
  }
  return [...getMem().projects];
}

export async function getCustomerProjectByIdOrCode(
  idOrCode: string | number
): Promise<CustomerProjectRecord | null> {
  const raw = String(idOrCode).trim();
  if (isDatabaseConfigured && db) {
    const asNum = Number(raw);
    const rows =
      Number.isInteger(asNum) && asNum > 0 && String(asNum) === raw
        ? await db.select().from(customerProjects).where(eq(customerProjects.id, asNum)).limit(1)
        : await db.select().from(customerProjects).where(eq(customerProjects.projectCode, raw)).limit(1);
    return rows[0] ? mapProjectRow(rows[0]) : null;
  }
  return (
    getMem().projects.find((p) => String(p.id) === raw || p.projectCode.toLowerCase() === raw.toLowerCase()) ||
    null
  );
}

export async function getCustomerProjectDetail(
  project: CustomerProjectRecord,
  accountUserId: number | null,
  accountEmail: string,
  companyIds: number[]
): Promise<CustomerProjectDetail> {
  let versions: CustomerProjectVersionRecord[] = [];
  let changeOrders: CustomerProjectChangeOrderRecord[] = [];
  let milestones: CustomerProjectMilestoneRecord[] = [];
  let snags: CustomerProjectSnagRecord[] = [];
  let auditEvents: CustomerProjectDetail["auditEvents"] = [];

  if (isDatabaseConfigured && db) {
    const [vRows, cRows, mRows, sRows, aRows] = await Promise.all([
      db
        .select()
        .from(customerProjectVersions)
        .where(eq(customerProjectVersions.projectId, project.id))
        .orderBy(desc(customerProjectVersions.versionNumber)),
      db
        .select()
        .from(customerProjectChangeOrders)
        .where(eq(customerProjectChangeOrders.projectId, project.id))
        .orderBy(desc(customerProjectChangeOrders.createdAt)),
      db
        .select()
        .from(customerProjectMilestones)
        .where(eq(customerProjectMilestones.projectId, project.id))
        .orderBy(desc(customerProjectMilestones.recordedAt)),
      db
        .select()
        .from(customerProjectSnags)
        .where(eq(customerProjectSnags.projectId, project.id))
        .orderBy(desc(customerProjectSnags.createdAt)),
      db
        .select()
        .from(serviceAuditEvents)
        .where(eq(serviceAuditEvents.entityId, project.projectCode))
        .orderBy(desc(serviceAuditEvents.createdAt))
        .limit(50),
    ]);
    versions = vRows.map(mapVersionRow);
    changeOrders = cRows.map(mapChangeOrderRow);
    milestones = mRows.map(mapMilestoneRow);
    snags = sRows.map(mapSnagRow);
    auditEvents = aRows.map((a) => ({
      eventRef: a.eventRef,
      action: a.action,
      summary: a.summary,
      actorEmail: a.actorEmail,
      actorRole: a.actorRole,
      createdAt: isoOrNow(a.createdAt),
    }));
  } else {
    const mem = getMem();
    versions = mem.versions
      .filter((v) => v.projectId === project.id)
      .sort((a, b) => b.versionNumber - a.versionNumber);
    changeOrders = mem.changeOrders.filter((c) => c.projectId === project.id);
    milestones = mem.milestones.filter((m) => m.projectId === project.id);
    snags = mem.snags.filter((s) => s.projectId === project.id);
    auditEvents = [];
  }

  let linkedAssets: EnrichedCustomerAssetRecord[] = [];
  if (project.linkedAssetIds.length > 0 && accountUserId) {
    const allAssets = await listEnrichedAssetsForAccount(accountUserId, accountEmail, companyIds);
    linkedAssets = allAssets.filter((a) => project.linkedAssetIds.includes(a.id));
  }

  return {
    project,
    versions,
    changeOrders,
    milestones,
    snags,
    linkedAssets,
    auditEvents,
  };
}

export async function createProjectVersionRecord(
  project: CustomerProjectRecord,
  input: {
    title: string;
    notes: string;
    currency: string;
    taxMinor: number;
    drawingDocs: Array<{ title: string; fileName: string; revisionLabel: string; mimeType: string; sizeBytes: number }>;
    boqItems: Array<{ category: string; itemCode: string; description: string; quantity: number; unit: string; unitPriceMinor: number; note: string }>;
  },
  actor: { userId: number | null; email: string; role: string }
): Promise<CustomerProjectVersionRecord> {
  const storageAvailable = isPrivateBinaryStorageConfigured();
  const nowIso = new Date().toISOString();
  const computed = computeBoqTotalsMinor(input.boqItems, input.taxMinor);
  const boqWithTotals: ProjectBoqLineItem[] = input.boqItems.map((item, idx) => ({
    id: `boq_${randomBytes(4).toString("hex")}`,
    category: item.category,
    itemCode: item.itemCode,
    description: item.description,
    quantity: item.quantity,
    unit: item.unit,
    unitPriceMinor: Math.round(item.unitPriceMinor),
    lineTotalMinor: computed.lineTotals[idx] || 0,
    note: item.note,
  }));

  const docs: ProjectDrawingDoc[] = input.drawingDocs.map((d) => ({
    id: `doc_${randomBytes(4).toString("hex")}`,
    title: d.title,
    fileName: d.fileName,
    revisionLabel: d.revisionLabel,
    mimeType: d.mimeType,
    sizeBytes: d.sizeBytes,
    storageAvailable,
    uploadedAt: nowIso,
  }));

  const nextVersionNumber = project.currentVersionNumber + 1;
  const cleanCurrency = input.currency.toUpperCase();
  let version: CustomerProjectVersionRecord;

  if (isDatabaseConfigured && db) {
    // Supersede older unapproved versions cleanly
    await db
      .update(customerProjectVersions)
      .set({ status: "SUPERSEDED" })
      .where(eq(customerProjectVersions.projectId, project.id));

    const [inserted] = await db
      .insert(customerProjectVersions)
      .values({
        projectId: project.id,
        versionNumber: nextVersionNumber,
        title: input.title,
        notes: input.notes,
        drawingDocs: docs,
        boqItems: boqWithTotals,
        subtotalMinor: computed.subtotalMinor,
        taxMinor: computed.taxMinor,
        totalMinor: computed.totalMinor,
        currency: cleanCurrency,
        status: "SHARED_FOR_REVIEW",
        createdByEmail: actor.email,
      })
      .returning();

    await db
      .update(customerProjects)
      .set({
        currentVersionNumber: nextVersionNumber,
        status: "AWAITING_APPROVAL",
        updatedAt: new Date(nowIso),
      })
      .where(eq(customerProjects.id, project.id));

    version = mapVersionRow(inserted);
  } else {
    const mem = getMem();
    for (const v of mem.versions) {
      if (v.projectId === project.id && v.status !== "APPROVED") {
        v.status = "SUPERSEDED";
      }
    }
    version = {
      id: mem.nextVersionId++,
      projectId: project.id,
      versionNumber: nextVersionNumber,
      title: input.title,
      notes: input.notes,
      drawingDocs: docs,
      boqItems: boqWithTotals,
      subtotalMinor: computed.subtotalMinor,
      taxMinor: computed.taxMinor,
      totalMinor: computed.totalMinor,
      currency: cleanCurrency,
      status: "SHARED_FOR_REVIEW",
      approvedAt: null,
      approvedByUserId: null,
      approvedByEmail: "",
      createdByEmail: actor.email,
      createdAt: nowIso,
    };
    mem.versions.unshift(version);
    const p = mem.projects.find((item) => item.id === project.id);
    if (p) {
      p.currentVersionNumber = nextVersionNumber;
      p.status = "AWAITING_APPROVAL";
      p.updatedAt = nowIso;
    }
  }

  await recordServiceAuditEvent({
    entityType: "CUSTOMER_PROJECT",
    entityId: project.projectCode,
    companyId: project.companyId,
    actorUserId: actor.userId,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "PROJECT_VERSION_PUBLISHED",
    summary: `Published v${nextVersionNumber} (${input.title}) — total ${computed.totalMinor} minor ${cleanCurrency}`,
    metadata: { versionId: version.id, versionNumber: nextVersionNumber, totalMinor: computed.totalMinor, currency: cleanCurrency },
  });

  return version;
}

export async function approveProjectVersionRecord(
  project: CustomerProjectRecord,
  versionId: number,
  actor: { userId: number; email: string; role: string }
): Promise<{ version: CustomerProjectVersionRecord | null; alreadyApproved?: boolean; error?: string }> {
  const nowIso = new Date().toISOString();

  if (isDatabaseConfigured && db) {
    const rows = await db
      .select()
      .from(customerProjectVersions)
      .where(eq(customerProjectVersions.id, versionId))
      .limit(1);
    const existing = rows[0];
    if (!existing || existing.projectId !== project.id) {
      return { version: null, error: "Version not found for this project." };
    }
    if (existing.status === "APPROVED") {
      return { version: mapVersionRow(existing), alreadyApproved: true };
    }
    if (existing.status === "SUPERSEDED") {
      return { version: null, error: "This version has been superseded by a newer revision." };
    }

    const [updated] = await db
      .update(customerProjectVersions)
      .set({
        status: "APPROVED",
        approvedAt: new Date(nowIso),
        approvedByUserId: actor.userId,
        approvedByEmail: actor.email,
      })
      .where(eq(customerProjectVersions.id, existing.id))
      .returning();

    await db
      .update(customerProjects)
      .set({ status: "APPROVED", updatedAt: new Date(nowIso) })
      .where(eq(customerProjects.id, project.id));

    await recordServiceAuditEvent({
      entityType: "CUSTOMER_PROJECT",
      entityId: project.projectCode,
      companyId: project.companyId,
      actorUserId: actor.userId,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: "PROJECT_VERSION_APPROVED",
      summary: `${actor.email} approved version v${updated.versionNumber} (${updated.title})`,
      metadata: {
        versionId: updated.id,
        versionNumber: updated.versionNumber,
        totalMinor: updated.totalMinor,
        currency: updated.currency,
      },
    });

    return { version: mapVersionRow(updated) };
  }

  const mem = getMem();
  const existing = mem.versions.find((v) => v.id === versionId && v.projectId === project.id);
  if (!existing) return { version: null, error: "Version not found for this project." };
  if (existing.status === "APPROVED") return { version: existing, alreadyApproved: true };
  if (existing.status === "SUPERSEDED") {
    return { version: null, error: "This version has been superseded by a newer revision." };
  }
  existing.status = "APPROVED";
  existing.approvedAt = nowIso;
  existing.approvedByUserId = actor.userId;
  existing.approvedByEmail = actor.email;
  const p = mem.projects.find((item) => item.id === project.id);
  if (p) {
    p.status = "APPROVED";
    p.updatedAt = nowIso;
  }

  await recordServiceAuditEvent({
    entityType: "CUSTOMER_PROJECT",
    entityId: project.projectCode,
    companyId: project.companyId,
    actorUserId: actor.userId,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "PROJECT_VERSION_APPROVED",
    summary: `${actor.email} approved version v${existing.versionNumber} (${existing.title})`,
    metadata: { versionId: existing.id, versionNumber: existing.versionNumber, totalMinor: existing.totalMinor, currency: existing.currency },
  });

  return { version: existing };
}

export async function createProjectChangeOrderRecord(
  project: CustomerProjectRecord,
  input: {
    baseVersionId: number | null;
    title: string;
    reason: string;
    deltaMinor: number;
    currency: string;
    requestedByRole: "CUSTOMER" | "STAFF";
  },
  actor: { userId: number | null; email: string; role: string }
): Promise<CustomerProjectChangeOrderRecord> {
  const changeRef = makeRef("CHG");
  const nowIso = new Date().toISOString();
  const cleanCurrency = input.currency.toUpperCase();
  let co: CustomerProjectChangeOrderRecord;

  if (isDatabaseConfigured && db) {
    const [inserted] = await db
      .insert(customerProjectChangeOrders)
      .values({
        projectId: project.id,
        baseVersionId: input.baseVersionId,
        changeRef,
        title: input.title,
        reason: input.reason,
        deltaMinor: Math.round(input.deltaMinor),
        currency: cleanCurrency,
        status: "REQUESTED",
        requestedByRole: input.requestedByRole,
        requestedByEmail: actor.email,
      })
      .returning();

    if (input.requestedByRole === "CUSTOMER") {
      await db
        .update(customerProjects)
        .set({ status: "CHANGE_REQUESTED", updatedAt: new Date(nowIso) })
        .where(eq(customerProjects.id, project.id));
    }
    co = mapChangeOrderRow(inserted);
  } else {
    const mem = getMem();
    co = {
      id: mem.nextChangeOrderId++,
      projectId: project.id,
      baseVersionId: input.baseVersionId,
      changeRef,
      title: input.title,
      reason: input.reason,
      deltaMinor: Math.round(input.deltaMinor),
      currency: cleanCurrency,
      status: "REQUESTED",
      requestedByRole: input.requestedByRole,
      requestedByEmail: actor.email,
      decidedByEmail: "",
      decisionNote: "",
      decidedAt: null,
      createdAt: nowIso,
    };
    mem.changeOrders.unshift(co);
    if (input.requestedByRole === "CUSTOMER") {
      const p = mem.projects.find((item) => item.id === project.id);
      if (p) {
        p.status = "CHANGE_REQUESTED";
        p.updatedAt = nowIso;
      }
    }
  }

  await recordServiceAuditEvent({
    entityType: "CUSTOMER_PROJECT",
    entityId: project.projectCode,
    companyId: project.companyId,
    actorUserId: actor.userId,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "PROJECT_CHANGE_ORDER_CREATED",
    summary: `Change order ${changeRef} (${input.requestedByRole}): ${input.title}`,
    metadata: { changeRef, deltaMinor: co.deltaMinor, currency: cleanCurrency },
  });

  return co;
}

export async function decideProjectChangeOrderAdmin(
  project: CustomerProjectRecord,
  coId: number,
  input: { status: "UNDER_REVIEW" | "APPROVED" | "DECLINED"; decisionNote: string },
  actor: { userId: number | null; email: string; role: string }
): Promise<CustomerProjectChangeOrderRecord | null> {
  const nowIso = new Date().toISOString();

  if (isDatabaseConfigured && db) {
    const [existing] = await db
      .select()
      .from(customerProjectChangeOrders)
      .where(eq(customerProjectChangeOrders.id, coId))
      .limit(1);
    if (!existing || existing.projectId !== project.id) return null;
    const [updated] = await db
      .update(customerProjectChangeOrders)
      .set({
        status: input.status,
        decisionNote: input.decisionNote,
        decidedByEmail: actor.email,
        decidedAt: new Date(nowIso),
      })
      .where(eq(customerProjectChangeOrders.id, existing.id))
      .returning();

    await recordServiceAuditEvent({
      entityType: "CUSTOMER_PROJECT",
      entityId: project.projectCode,
      companyId: project.companyId,
      actorUserId: actor.userId,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: "PROJECT_CHANGE_ORDER_DECIDED",
      summary: `Change order ${updated.changeRef} marked ${input.status}`,
      metadata: { changeRef: updated.changeRef, status: input.status },
    });
    return mapChangeOrderRow(updated);
  }

  const found = getMem().changeOrders.find((c) => c.id === coId && c.projectId === project.id);
  if (!found) return null;
  found.status = input.status;
  found.decisionNote = input.decisionNote;
  found.decidedByEmail = actor.email;
  found.decidedAt = nowIso;
  return found;
}

export async function createProjectMilestoneRecord(
  project: CustomerProjectRecord,
  input: { kind: ProjectMilestoneKind; title: string; dueDate: string; status: ProjectMilestoneStatus; notes: string },
  actor: { userId: number | null; email: string; role: string }
): Promise<CustomerProjectMilestoneRecord> {
  const nowIso = new Date().toISOString();
  let ms: CustomerProjectMilestoneRecord;

  if (isDatabaseConfigured && db) {
    const [inserted] = await db
      .insert(customerProjectMilestones)
      .values({
        projectId: project.id,
        kind: input.kind,
        title: input.title,
        dueDate: input.dueDate,
        status: input.status,
        notes: input.notes,
      })
      .returning();
    ms = mapMilestoneRow(inserted);
  } else {
    const mem = getMem();
    ms = {
      id: mem.nextMilestoneId++,
      projectId: project.id,
      kind: input.kind,
      title: input.title,
      dueDate: input.dueDate,
      status: input.status,
      notes: input.notes,
      recordedAt: nowIso,
    };
    mem.milestones.unshift(ms);
  }

  await recordServiceAuditEvent({
    entityType: "CUSTOMER_PROJECT",
    entityId: project.projectCode,
    companyId: project.companyId,
    actorUserId: actor.userId,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "PROJECT_MILESTONE_RECORDED",
    summary: `${input.kind} recorded: ${input.title} (${input.status})`,
    metadata: { kind: input.kind, status: input.status },
  });

  return ms;
}

export async function createProjectSnagRecord(
  project: CustomerProjectRecord,
  input: { title: string; description: string; ownerName: string; dueDate: string },
  actor: { userId: number | null; email: string; role: string }
): Promise<CustomerProjectSnagRecord> {
  const snagRef = makeRef("SNG");
  const nowIso = new Date().toISOString();
  let snag: CustomerProjectSnagRecord;

  if (isDatabaseConfigured && db) {
    const [inserted] = await db
      .insert(customerProjectSnags)
      .values({
        projectId: project.id,
        snagRef,
        title: input.title,
        description: input.description,
        ownerName: input.ownerName,
        dueDate: input.dueDate,
        status: "OPEN",
        reportedByEmail: actor.email,
      })
      .returning();
    snag = mapSnagRow(inserted);
  } else {
    const mem = getMem();
    snag = {
      id: mem.nextSnagId++,
      projectId: project.id,
      snagRef,
      title: input.title,
      description: input.description,
      ownerName: input.ownerName,
      dueDate: input.dueDate,
      status: "OPEN",
      resolutionNote: "",
      reportedByEmail: actor.email,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    mem.snags.unshift(snag);
  }

  await recordServiceAuditEvent({
    entityType: "CUSTOMER_PROJECT",
    entityId: project.projectCode,
    companyId: project.companyId,
    actorUserId: actor.userId,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "PROJECT_SNAG_REPORTED",
    summary: `Snag ${snagRef} reported: ${input.title}`,
    metadata: { snagRef, ownerName: input.ownerName, dueDate: input.dueDate },
  });

  return snag;
}

export async function updateProjectSnagRecord(
  project: CustomerProjectRecord,
  snagId: number,
  patch: { status?: ProjectSnagStatus; ownerName?: string; dueDate?: string; resolutionNote?: string },
  actor: { userId: number | null; email: string; role: string }
): Promise<CustomerProjectSnagRecord | null> {
  const nowIso = new Date().toISOString();

  if (isDatabaseConfigured && db) {
    const [existing] = await db
      .select()
      .from(customerProjectSnags)
      .where(eq(customerProjectSnags.id, snagId))
      .limit(1);
    if (!existing || existing.projectId !== project.id) return null;
    const [updated] = await db
      .update(customerProjectSnags)
      .set({
        status: patch.status ?? existing.status,
        ownerName: patch.ownerName ?? existing.ownerName,
        dueDate: patch.dueDate ?? existing.dueDate,
        resolutionNote: patch.resolutionNote ?? existing.resolutionNote,
        updatedAt: new Date(nowIso),
      })
      .where(eq(customerProjectSnags.id, existing.id))
      .returning();

    await recordServiceAuditEvent({
      entityType: "CUSTOMER_PROJECT",
      entityId: project.projectCode,
      companyId: project.companyId,
      actorUserId: actor.userId,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: "PROJECT_SNAG_UPDATED",
      summary: `Snag ${updated.snagRef} updated (${updated.status})`,
      metadata: { snagRef: updated.snagRef, status: updated.status },
    });
    return mapSnagRow(updated);
  }

  const found = getMem().snags.find((s) => s.id === snagId && s.projectId === project.id);
  if (!found) return null;
  if (patch.status) found.status = patch.status;
  if (patch.ownerName !== undefined) found.ownerName = patch.ownerName;
  if (patch.dueDate !== undefined) found.dueDate = patch.dueDate;
  if (patch.resolutionNote !== undefined) found.resolutionNote = patch.resolutionNote;
  found.updatedAt = nowIso;
  return found;
}
