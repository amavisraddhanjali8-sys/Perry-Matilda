import { authFetch } from "../utils/adminPortalHelpers";
import type {
  DeliveryEventStatus,
  EstimateChargeCategory,
  EstimatePriceKind,
  JobCompletionStatus,
  NotificationPreferenceSummary,
  ServiceApiResponse,
  ServiceAppointmentSlotRecord,
  ServiceAuditEventRecord,
  ServiceCentreBookingRecord,
  ServiceChecklistItem,
  ServiceClaimRecord,
  ServiceClaimStatus,
  ServiceClaimType,
  ServiceCompletionEvidenceItem,
  ServiceContactPreferences,
  ServiceDefinitionRecord,
  ServiceDeliveryEventRecord,
  ServiceEstimateVersionRecord,
  ServicePaymentMethod,
  ServicePaymentRecord,
  ServicePrivateStorageStatus,
  ServiceRequestDetail,
  ServiceRequestRecord,
  ServiceRequestStatus,
  ServiceWorkOrderRecord,
} from "../../../shared/serviceCentreHelpers";
import type {
  ServiceCardConfig,
  UpdateServiceCardConfigInput,
} from "../../../shared/serviceCardConfig";
import type {
  AdminFormDetail,
  AdminFormSummary,
  FormVersionSummary,
  MessageInboxThread,
  MessageVisibility,
  SaveFormDraftInput,
  ServiceRequestMessageRecord,
} from "../../../shared/formEngine/builderSchema";
import type { FormDefinition } from "../../../shared/formEngine/types";

const SAVED_DRAFTS_KEY = "pm_service_centre_drafts_v1";

export interface SavedServiceDraftRef {
  id: number;
  referenceCode: string;
  resumeToken?: string;
  serviceSlug: string;
  serviceTitle: string;
  status: ServiceRequestStatus;
  updatedAt: string;
}

export function readSavedServiceDrafts(): SavedServiceDraftRef[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(SAVED_DRAFTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveServiceDraftRef(entry: SavedServiceDraftRef): void {
  if (typeof window === "undefined") return;
  try {
    const current = readSavedServiceDrafts().filter(
      (item) => item.referenceCode !== entry.referenceCode
    );
    const prevMatch = readSavedServiceDrafts().find(
      (item) => item.referenceCode === entry.referenceCode
    );
    const merged: SavedServiceDraftRef = {
      ...entry,
      resumeToken: entry.resumeToken || prevMatch?.resumeToken,
    };
    const next = [merged, ...current].slice(0, 12);
    localStorage.setItem(SAVED_DRAFTS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
}

export function findResumeTokenForRef(idOrRef: string | number): string | undefined {
  const key = String(idOrRef).trim().toUpperCase();
  const match = readSavedServiceDrafts().find(
    (item) => String(item.id) === key || item.referenceCode.toUpperCase() === key
  );
  return match?.resumeToken;
}

async function apiJson<T>(
  url: string,
  options: {
    method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
    body?: unknown;
    resumeToken?: string;
    idempotencyKey?: string;
  } = {}
): Promise<ServiceApiResponse<T>> {
  const headers: Record<string, string> = {
    Accept: "application/json",
  };
  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  if (options.resumeToken) {
    headers["X-Resume-Token"] = options.resumeToken;
  }
  if (options.idempotencyKey) {
    headers["Idempotency-Key"] = options.idempotencyKey;
  }

  const res = await authFetch(url, {
    method: options.method || "GET",
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  let payload: ServiceApiResponse<T> | null = null;
  try {
    payload = (await res.json()) as ServiceApiResponse<T>;
  } catch {
    payload = null;
  }

  const requestId = payload?.requestId || res.headers.get("X-Request-Id") || "";
  if (!res.ok) {
    const errMsg = payload?.error || `Request failed (${res.status}). Please try again.`;
    const err = new Error(errMsg) as Error & { status?: number; requestId?: string };
    err.status = res.status;
    err.requestId = requestId;
    throw err;
  }

  return {
    data: payload ? payload.data : null,
    error: payload?.error ?? null,
    requestId,
  };
}

// Public Catalog
export async function fetchServiceCatalog(params?: { q?: string; category?: string }) {
  const sp = new URLSearchParams();
  if (params?.q?.trim()) sp.set("q", params.q.trim());
  if (params?.category && params.category !== "ALL") sp.set("category", params.category);
  const qs = sp.toString();
  const res = await apiJson<ServiceDefinitionRecord[]>(`/api/v1/services${qs ? `?${qs}` : ""}`);
  return res.data || [];
}

// Requests
export async function createServiceRequest(payload: {
  serviceSlug: string;
  status: "DRAFT" | "SUBMITTED";
  currentStep: number;
  companyId?: number | null;
  contactName?: string;
  contactEmail?: string;
  contactPhone?: string;
  location?: string;
  summary?: string;
  formData?: Record<string, unknown>;
  dynamicFormValidated?: boolean;
  consent?: boolean;
}) {
  const res = await apiJson<ServiceRequestRecord>("/api/v1/requests", {
    method: "POST",
    body: payload,
  });
  if (res.data) {
    saveServiceDraftRef({
      id: res.data.id,
      referenceCode: res.data.referenceCode,
      resumeToken: res.data.resumeToken,
      serviceSlug: res.data.serviceSlug,
      serviceTitle: res.data.serviceTitle,
      status: res.data.status,
      updatedAt: res.data.updatedAt,
    });
  }
  return res.data!;
}

export async function fetchServiceRequestDetail(idOrRef: string | number, resumeToken?: string) {
  const resolvedToken = resumeToken || findResumeTokenForRef(idOrRef);
  const res = await apiJson<ServiceRequestDetail>(
    `/api/v1/requests/${encodeURIComponent(String(idOrRef))}`,
    { resumeToken: resolvedToken }
  );
  return res.data;
}

export async function updateServiceRequest(
  idOrRef: string | number,
  payload: Partial<{
    status: "DRAFT" | "SUBMITTED" | "CANCELLED";
    currentStep: number;
    contactName: string;
    contactEmail: string;
    contactPhone: string;
    location: string;
    summary: string;
    formData: Record<string, unknown>;
  }>,
  resumeToken?: string
) {
  const resolvedToken = resumeToken || findResumeTokenForRef(idOrRef);
  const res = await apiJson<ServiceRequestRecord>(
    `/api/v1/requests/${encodeURIComponent(String(idOrRef))}`,
    { method: "PATCH", body: payload, resumeToken: resolvedToken }
  );
  if (res.data) {
    saveServiceDraftRef({
      id: res.data.id,
      referenceCode: res.data.referenceCode,
      resumeToken: resolvedToken,
      serviceSlug: res.data.serviceSlug,
      serviceTitle: res.data.serviceTitle,
      status: res.data.status,
      updatedAt: res.data.updatedAt,
    });
  }
  return res.data;
}

// Estimates
export async function acceptServiceEstimate(estimateId: number, resumeToken?: string) {
  const res = await apiJson<ServiceEstimateVersionRecord>(
    `/api/v1/estimates/${estimateId}/accept`,
    { method: "POST", body: {}, resumeToken }
  );
  return res.data;
}

export async function createServiceEstimateAdmin(
  requestIdOrRef: string | number,
  payload: {
    currency?: string;
    priceKind?: EstimatePriceKind;
    taxRatePercent?: number;
    depositAmount?: number;
    validUntil?: string | null;
    exclusions?: string;
    corporatePoRequired?: boolean;
    corporatePoRule?: string;
    notes?: string;
    lineItems: Array<{
      chargeCategory?: EstimateChargeCategory;
      label: string;
      description?: string;
      quantity: number;
      unitPrice: number;
    }>;
  }
) {
  const res = await apiJson<ServiceEstimateVersionRecord>(
    `/api/v1/requests/${encodeURIComponent(String(requestIdOrRef))}/estimates`,
    { method: "POST", body: payload }
  );
  return res.data;
}

// Bookings
export async function createServiceBooking(
  payload: {
    requestId: number | string;
    preferredDate: string;
    timeWindow: string;
    serviceAddress: string;
    notes?: string;
  },
  resumeToken?: string,
  idempotencyKey?: string
) {
  const resolvedToken = resumeToken || findResumeTokenForRef(payload.requestId);
  const res = await apiJson<ServiceCentreBookingRecord>("/api/v1/bookings", {
    method: "POST",
    body: payload,
    resumeToken: resolvedToken,
    idempotencyKey,
  });
  return res.data;
}

export async function rescheduleServiceBooking(
  bookingId: number | string,
  payload: { preferredDate: string; timeWindow: string; notes?: string },
  resumeToken?: string
) {
  const res = await apiJson<ServiceCentreBookingRecord>(
    `/api/v1/bookings/${encodeURIComponent(String(bookingId))}/reschedule`,
    { method: "POST", body: payload, resumeToken }
  );
  return res.data;
}

export async function cancelServiceBooking(
  bookingId: number | string,
  reason: string,
  resumeToken?: string
) {
  const res = await apiJson<ServiceCentreBookingRecord>(
    `/api/v1/bookings/${encodeURIComponent(String(bookingId))}/cancel`,
    { method: "POST", body: { reason }, resumeToken }
  );
  return res.data;
}

// Payments
export async function createServicePaymentIntent(
  payload: {
    requestId: number | string;
    estimateVersionId?: number | null;
    bookingId?: number | null;
    method: ServicePaymentMethod;
    receiptFileName?: string;
    receiptMimeType?: string;
    receiptSizeBytes?: number;
    markReceiptSubmitted?: boolean;
  },
  resumeToken?: string,
  idempotencyKey?: string
) {
  const resolvedToken = resumeToken || findResumeTokenForRef(payload.requestId);
  const res = await apiJson<ServicePaymentRecord>("/api/v1/payments/intents", {
    method: "POST",
    body: payload,
    resumeToken: resolvedToken,
    idempotencyKey,
  });
  return res.data;
}

export async function fetchServicePayment(paymentIdOrRef: string | number, resumeToken?: string) {
  const res = await apiJson<ServicePaymentRecord>(
    `/api/v1/payments/${encodeURIComponent(String(paymentIdOrRef))}`,
    { resumeToken }
  );
  return res.data;
}

// Claims
export async function createServiceClaim(
  payload: {
    requestId?: number | string | null;
    bookingId?: number | null;
    claimType: ServiceClaimType;
    subject: string;
    description: string;
  },
  resumeToken?: string
) {
  const resolvedToken =
    resumeToken || (payload.requestId ? findResumeTokenForRef(payload.requestId) : undefined);
  const res = await apiJson<ServiceClaimRecord>("/api/v1/claims", {
    method: "POST",
    body: payload,
    resumeToken: resolvedToken,
  });
  return res.data;
}

// Account
export async function fetchAccountServiceWorkspace() {
  const res = await apiJson<{
    requests: ServiceRequestRecord[];
    companyIds: number[];
    notificationPreferences: NotificationPreferenceSummary | null;
  }>("/api/v1/account/requests");
  return res.data;
}

export async function patchAccountNotificationPrefs(
  patch: Partial<NotificationPreferenceSummary>
) {
  const res = await apiJson<NotificationPreferenceSummary>(
    "/api/v1/account/notification-preferences",
    { method: "PATCH", body: patch }
  );
  return res.data;
}

// Admin
export interface ServiceCentreAdminOverview {
  counts: {
    totalRequests: number;
    openRequests: number;
    pendingReceipts: number;
    openClaims: number;
    companies: number;
    publishedSlots?: number;
  };
  requests: ServiceRequestRecord[];
  payments: ServicePaymentRecord[];
  claims: ServiceClaimRecord[];
  companies: Array<{
    id: number;
    accountCode: string;
    companyName: string;
    sector: string;
    primaryContactName: string;
    primaryContactEmail: string;
    status: string;
  }>;
  auditEvents: ServiceAuditEventRecord[];
  appointmentSlots?: ServiceAppointmentSlotRecord[];
  privateStorageStatus?: ServicePrivateStorageStatus;
}

export async function fetchServiceCentreAdminOverview() {
  const res = await apiJson<ServiceCentreAdminOverview>("/api/v1/admin/service-centre/overview");
  return res.data;
}

export async function adminUpdateServiceRequestStatus(
  idOrRef: string | number,
  status: ServiceRequestStatus,
  note = ""
) {
  const res = await apiJson<ServiceRequestRecord>(
    `/api/v1/admin/service-centre/requests/${encodeURIComponent(String(idOrRef))}/status`,
    { method: "PATCH", body: { status, note } }
  );
  return res.data;
}

export async function adminVerifyServicePaymentReceipt(
  paymentId: number | string,
  decision: "VERIFIED" | "REJECTED",
  note = ""
) {
  const res = await apiJson<ServicePaymentRecord>(
    `/api/v1/admin/service-centre/payments/${encodeURIComponent(String(paymentId))}/verify`,
    { method: "POST", body: { decision, note } }
  );
  return res.data;
}

export async function adminUpdateServiceClaim(
  claimId: number,
  status: ServiceClaimStatus,
  resolutionNote = ""
) {
  const res = await apiJson<ServiceClaimRecord>(
    `/api/v1/admin/service-centre/claims/${claimId}`,
    { method: "PATCH", body: { status, resolutionNote } }
  );
  return res.data;
}

export async function adminCreateCompany(payload: {
  companyName: string;
  sector?: string;
  primaryContactName: string;
  primaryContactEmail: string;
  primaryContactPhone?: string;
  billingAddress?: string;
}) {
  const res = await apiJson("/api/v1/admin/service-centre/companies", {
    method: "POST",
    body: payload,
  });
  return res.data;
}

export async function adminAddCompanyMember(
  companyId: number,
  payload: { name: string; email: string; role?: string }
) {
  const res = await apiJson(`/api/v1/admin/service-centre/companies/${companyId}/members`, {
    method: "POST",
    body: payload,
  });
  return res.data;
}

// Availability, Contacts/Consent, Work Orders & Delivery Events
export async function fetchServiceAvailability(params?: { date?: string; category?: string }) {
  const sp = new URLSearchParams();
  if (params?.date?.trim()) sp.set("date", params.date.trim());
  if (params?.category && params.category !== "ALL") sp.set("category", params.category);
  const qs = sp.toString();
  const res = await apiJson<{ slots: ServiceAppointmentSlotRecord[]; message: string | null }>(
    `/api/v1/availability${qs ? `?${qs}` : ""}`
  );
  return res.data || { slots: [], message: null };
}

export async function updateRequestContactsConsent(
  idOrRef: string | number,
  payload: {
    onSiteContactName?: string;
    onSiteContactPhone?: string;
    onSiteContactRelation?: string;
    corporatePoNumber?: string;
    consentGiven?: boolean;
    shareOnSiteContactWithCrew?: boolean;
    contactPreferences?: Partial<ServiceContactPreferences>;
  },
  resumeToken?: string
) {
  const resolvedToken = resumeToken || findResumeTokenForRef(idOrRef);
  const res = await apiJson<ServiceWorkOrderRecord>(
    `/api/v1/requests/${encodeURIComponent(String(idOrRef))}/contacts-consent`,
    { method: "PATCH", body: payload, resumeToken: resolvedToken }
  );
  return res.data;
}

export async function fetchDeliveryEvents(idOrRef: string | number, resumeToken?: string) {
  const resolvedToken = resumeToken || findResumeTokenForRef(idOrRef);
  const res = await apiJson<{ events: ServiceDeliveryEventRecord[]; latestUpdateAt: string | null }>(
    `/api/v1/requests/${encodeURIComponent(String(idOrRef))}/delivery-events`,
    { resumeToken: resolvedToken }
  );
  return res.data || { events: [], latestUpdateAt: null };
}

export async function adminCreateAppointmentSlot(payload: {
  slotDate: string;
  timeWindow: string;
  serviceCategory?: string;
  capacity?: number;
  assignedStaffName?: string;
}) {
  const res = await apiJson<ServiceAppointmentSlotRecord>(
    "/api/v1/admin/service-centre/availability",
    { method: "POST", body: payload }
  );
  return res.data;
}

export async function adminUpdateAppointmentSlot(
  slotId: number,
  patch: { isActive?: boolean; capacity?: number; assignedStaffName?: string }
) {
  const res = await apiJson<ServiceAppointmentSlotRecord>(
    `/api/v1/admin/service-centre/availability/${slotId}`,
    { method: "PATCH", body: patch }
  );
  return res.data;
}

export async function adminAssignWorkOrder(
  idOrRef: string | number,
  payload: {
    assignedStaffName: string;
    assignedStaffContact?: string;
    jobStatus?: JobCompletionStatus;
    visitNotes?: string;
  }
) {
  const res = await apiJson<ServiceWorkOrderRecord>(
    `/api/v1/admin/service-centre/requests/${encodeURIComponent(String(idOrRef))}/assign`,
    { method: "POST", body: payload }
  );
  return res.data;
}

export async function adminUpdateWorkOrder(
  idOrRef: string | number,
  payload: {
    jobStatus?: JobCompletionStatus;
    visitNotes?: string;
    checklist?: ServiceChecklistItem[];
    completionEvidence?: ServiceCompletionEvidenceItem[];
    completionSummary?: string;
  }
) {
  const res = await apiJson<{
    workOrder: ServiceWorkOrderRecord | null;
    privateStorageStatus: ServicePrivateStorageStatus;
  }>(
    `/api/v1/admin/service-centre/requests/${encodeURIComponent(String(idOrRef))}/work-order`,
    { method: "PATCH", body: payload }
  );
  return res.data;
}

export async function adminCreateDeliveryEvent(
  idOrRef: string | number,
  payload: {
    bookingId?: number | null;
    eventStatus: DeliveryEventStatus;
    summary: string;
    locationNote?: string;
  }
) {
  const res = await apiJson<ServiceDeliveryEventRecord>(
    `/api/v1/admin/service-centre/requests/${encodeURIComponent(String(idOrRef))}/delivery-events`,
    { method: "POST", body: payload }
  );
  return res.data;
}

export interface ServiceEmailStatusDto {
  configured: boolean;
  host: string;
  port: number;
  secure: boolean;
  fromAddress: string;
  companyRecipientConfigured: boolean;
  companyRecipientLabel: string;
  setupNote: string;
}

export interface ServiceEmailPreviewDto {
  smtpStatus: ServiceEmailStatusDto;
  requester: { subject: string; html: string; text: string };
  company: { subject: string; html: string; text: string };
}

export async function adminSaveServiceCardConfig(
  slug: string,
  payload: UpdateServiceCardConfigInput
) {
  const res = await apiJson<ServiceCardConfig>(
    `/api/v1/admin/service-centre/card-configs/${encodeURIComponent(slug)}`,
    { method: "PATCH", body: payload }
  );
  return res.data;
}

export async function adminResetServiceCardConfig(slug: string) {
  const res = await apiJson<ServiceCardConfig>(
    `/api/v1/admin/service-centre/card-configs/${encodeURIComponent(slug)}/reset`,
    { method: "POST", body: {} }
  );
  return res.data;
}

export async function adminUploadServiceCardImage(file: File): Promise<{ imageUrl: string }> {
  const form = new FormData();
  form.append("image", file);
  const res = await authFetch("/api/v1/admin/service-centre/card-configs/upload-image", {
    method: "POST",
    body: form,
  });
  let payload: ServiceApiResponse<{ imageUrl: string }> | null = null;
  try {
    payload = (await res.json()) as ServiceApiResponse<{ imageUrl: string }>;
  } catch {
    payload = null;
  }
  if (!res.ok || !payload?.data?.imageUrl) {
    throw new Error(payload?.error || "Could not upload image. Use PNG, JPEG, or WebP up to 5MB.");
  }
  return payload.data;
}

export async function adminFetchServiceEmailStatus() {
  const res = await apiJson<ServiceEmailStatusDto>("/api/v1/admin/service-centre/email-status");
  return res.data;
}

export async function adminFetchServiceEmailPreview(slug: string) {
  const res = await apiJson<ServiceEmailPreviewDto>(
    `/api/v1/admin/service-centre/email-preview/${encodeURIComponent(slug)}`
  );
  return res.data;
}

// ============================================================================
// TASK 4 — FORM BUILDER, LIFECYCLE MESSAGES & EMAIL QUEUE API HELPERS
// ============================================================================

export async function fetchLiveServiceForm(slug: string) {
  const res = await apiJson<{ service: ServiceDefinitionRecord; form: FormDefinition }>(
    `/api/v1/services/${encodeURIComponent(slug)}/form`
  );
  return res.data;
}

export async function adminFetchForms() {
  const res = await apiJson<AdminFormSummary[]>("/api/v1/admin/service-centre/forms");
  return res.data;
}

export async function adminFetchFormDetail(slug: string) {
  const res = await apiJson<AdminFormDetail>(
    `/api/v1/admin/service-centre/forms/${encodeURIComponent(slug)}`
  );
  return res.data;
}

export async function adminSaveFormDraft(slug: string, payload: SaveFormDraftInput) {
  const res = await apiJson<FormVersionSummary>(
    `/api/v1/admin/service-centre/forms/${encodeURIComponent(slug)}/draft`,
    { method: "PUT", body: payload }
  );
  return res.data;
}

export async function adminPublishForm(slug: string, payload?: SaveFormDraftInput) {
  const res = await apiJson<FormVersionSummary>(
    `/api/v1/admin/service-centre/forms/${encodeURIComponent(slug)}/publish`,
    { method: "POST", body: payload || {} }
  );
  return res.data;
}

export async function adminRestoreFormVersion(slug: string, versionId: number) {
  const res = await apiJson<FormVersionSummary>(
    `/api/v1/admin/service-centre/forms/${encodeURIComponent(slug)}/versions/${encodeURIComponent(String(versionId))}/restore`,
    { method: "POST", body: {} }
  );
  return res.data;
}

export async function fetchRequestMessages(idOrRef: string | number, resumeToken?: string) {
  const headers: Record<string, string> = {};
  if (resumeToken) headers["X-Resume-Token"] = resumeToken;
  const res = await apiJson<ServiceRequestMessageRecord[]>(
    `/api/v1/requests/${encodeURIComponent(String(idOrRef))}/messages`,
    { headers }
  );
  return res.data;
}

export async function postRequestMessage(
  idOrRef: string | number,
  payload: {
    body: string;
    visibility?: MessageVisibility;
    sendEmail?: boolean;
    emailEventKey?: string;
  },
  resumeToken?: string
) {
  const headers: Record<string, string> = {};
  if (resumeToken) headers["X-Resume-Token"] = resumeToken;
  const res = await apiJson<ServiceRequestMessageRecord>(
    `/api/v1/requests/${encodeURIComponent(String(idOrRef))}/messages`,
    { method: "POST", body: payload, headers }
  );
  return res.data;
}

export async function adminFetchMessageInbox() {
  const res = await apiJson<MessageInboxThread[]>("/api/v1/admin/service-centre/messages/inbox");
  return res.data;
}

export interface EmailTemplatePreviewDto {
  key: string;
  label: string;
  defaultSubject: string;
  recipientRole: string;
  previewSubject: string;
  previewHtml: string;
}

export interface EmailQueueJobDto {
  id: string;
  queueKey: string;
  eventKey: string;
  toEmail: string;
  subject: string;
  status: string;
  attempts: number;
  maxAttempts: number;
  nextAttemptAt: string;
  lastError: string | null;
  createdAt: string;
}

export interface EmailQueueSnapshotDto {
  smtpConfigured: boolean;
  smtpHost: string;
  smtpFrom: string;
  counts: { pending: number; sent: number; failed: number; suppressed: number };
  jobs: EmailQueueJobDto[];
  logs: Array<{ id: string; jobId: string; status: string; message: string; createdAt: string }>;
}

export async function adminFetchEmailTemplates() {
  const res = await apiJson<EmailTemplatePreviewDto[]>("/api/v1/admin/service-centre/email-templates");
  return res.data;
}

export async function adminFetchEmailQueue() {
  const res = await apiJson<EmailQueueSnapshotDto>("/api/v1/admin/service-centre/email-queue");
  return res.data;
}

export async function adminProcessEmailQueue() {
  const res = await apiJson<{ processed: number; sent: number; retried: number; failed: number }>(
    "/api/v1/admin/service-centre/email-queue/process",
    { method: "POST", body: {} }
  );
  return res.data;
}

export async function adminRetryEmailJob(jobId: string) {
  const res = await apiJson<EmailQueueJobDto>(
    `/api/v1/admin/service-centre/email-queue/${encodeURIComponent(jobId)}/retry`,
    { method: "POST", body: {} }
  );
  return res.data;
}

export async function adminVerifySmtp() {
  const res = await apiJson<{ ok: boolean; message: string }>(
    "/api/v1/admin/service-centre/email-verify",
    { method: "POST", body: {} }
  );
  return res.data;
}

export async function adminSendSmtpTest(to: string) {
  const res = await apiJson<{ ok: boolean; message: string }>(
    "/api/v1/admin/service-centre/email-test",
    { method: "POST", body: { to } }
  );
  return res.data;
}


