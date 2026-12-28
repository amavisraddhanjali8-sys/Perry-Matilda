import { authFetch } from "../utils/adminPortalHelpers";
import type {
  CommercialItemStatus,
  CommercialItemType,
  CommercialReviewItemRecord,
  IntegrationReadinessItem,
  NonSecretPortalSettings,
  PartnerApplicationRecord,
  PartnerApplicationType,
  PartnerAssignmentRecord,
  PartnerAvailabilityRecord,
  PartnerSampleRequestRecord,
  PublicCommercialOfferRecord,
} from "../../../shared/partnerPortalHelpers";
import type { ServiceApiResponse, ServicePrivateStorageStatus } from "../../../shared/serviceCentreHelpers";

async function callApi<T>(url: string, init: RequestInit = {}): Promise<T> {
  const res = await authFetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init.headers || {}),
    },
  });
  const body = (await res.json().catch(() => null)) as ServiceApiResponse<T> | null;
  if (!res.ok || !body || body.error) {
    throw new Error(body?.error || `Request failed (${res.status})`);
  }
  return body.data as T;
}

function makeKey(prefix: string): string {
  const rand =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}:${rand}`;
}

export async function fetchMyPartnerApplications(): Promise<{
  applications: PartnerApplicationRecord[];
  privateStorage: ServicePrivateStorageStatus;
}> {
  return callApi("/api/v1/partners/applications/me");
}

export async function submitPartnerApplication(input: {
  applicationType: PartnerApplicationType;
  companyName: string;
  registrationNumber?: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  serviceAreas?: string[];
  capabilities?: string[];
  notes?: string;
  documents?: Array<{ label: string; fileName: string; mimeType: string; sizeBytes: number }>;
  submitNow?: boolean;
}): Promise<PartnerApplicationRecord> {
  return callApi("/api/v1/partners/applications", {
    method: "POST",
    headers: { "Idempotency-Key": makeKey("partner-app") },
    body: JSON.stringify(input),
  });
}

export async function fetchPartnerWorkspace(): Promise<{
  approved: boolean;
  message?: string;
  applications: PartnerApplicationRecord[];
  assignments: PartnerAssignmentRecord[];
  availability: PartnerAvailabilityRecord[];
  sampleRequests: PartnerSampleRequestRecord[];
  approvedTradeOffers: PublicCommercialOfferRecord[];
}> {
  return callApi("/api/v1/partners/workspace");
}

export async function updatePartnerAssignment(
  idOrRef: string | number,
  patch: {
    status?: "ACKNOWLEDGED" | "QUOTED" | "IN_PROGRESS" | "AWAITING_REVIEW";
    quoteAmountMinor?: number;
    quoteNotes?: string;
    customerSafeUpdate?: string;
    milestoneId?: string;
    milestoneStatus?: "PENDING" | "IN_PROGRESS" | "DONE";
    newMilestoneLabel?: string;
  }
): Promise<PartnerAssignmentRecord> {
  return callApi(`/api/v1/partners/assignments/${encodeURIComponent(String(idOrRef))}`, {
    method: "PATCH",
    body: JSON.stringify(patch),
  });
}

export async function savePartnerAvailability(input: {
  dateIso: string;
  timeWindow: string;
  region?: string;
  isAvailable: boolean;
  note?: string;
}): Promise<PartnerAvailabilityRecord> {
  return callApi("/api/v1/partners/availability", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function submitPartnerSampleRequest(input: {
  productRef: string;
  quantity: number;
  deliveryAddress: string;
  purpose: string;
}): Promise<PartnerSampleRequestRecord> {
  return callApi("/api/v1/partners/samples", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function fetchPublishedCommercialOffers(): Promise<PublicCommercialOfferRecord[]> {
  return callApi("/api/v1/commercial-offers/published");
}

// ============================================================================
// ADMIN API
// ============================================================================

export async function fetchAdminPartnersOverview(): Promise<{
  applications: PartnerApplicationRecord[];
  assignments: PartnerAssignmentRecord[];
}> {
  return callApi("/api/v1/admin/partners/overview");
}

export async function adminReviewPartnerApplication(
  idOrRef: string | number,
  decision: "APPROVED" | "CHANGES_REQUESTED" | "DECLINED",
  reviewReason: string
): Promise<PartnerApplicationRecord> {
  return callApi(`/api/v1/admin/partners/applications/${encodeURIComponent(String(idOrRef))}/review`, {
    method: "PATCH",
    headers: { "Idempotency-Key": makeKey(`ptr-rev-${idOrRef}-${decision}`) },
    body: JSON.stringify({ decision, reviewReason }),
  });
}

export async function adminCreatePartnerAssignment(input: {
  partnerUserId: number;
  partnerEmail: string;
  companyId?: number | null;
  assignmentKind: "SERVICE_JOB" | "SUPPLIER_ORDER" | "QUOTE_REQUEST";
  linkedRef?: string;
  poNumber?: string;
  title: string;
  scopeSummary: string;
  scheduledDate?: string;
  currency?: string;
}): Promise<PartnerAssignmentRecord> {
  return callApi("/api/v1/admin/partners/assignments", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function fetchAdminCommercialReview(): Promise<CommercialReviewItemRecord[]> {
  return callApi("/api/v1/admin/commercial-review");
}

export async function adminCreateCommercialItem(input: {
  itemType: CommercialItemType;
  supplierName: string;
  title: string;
  publicSummary: string;
  isSponsored?: boolean;
  sponsorshipDisclosure?: string;
  currency?: string;
  priceMinor?: number | null;
  moq?: number | null;
  effectiveFrom?: string;
  effectiveTo?: string;
  internalNotes?: string;
  submitNow?: boolean;
}): Promise<CommercialReviewItemRecord> {
  return callApi("/api/v1/admin/commercial-review", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function adminTransitionCommercialItem(
  idOrRef: string | number,
  input: {
    nextStatus: Exclude<CommercialItemStatus, "DRAFT">;
    reviewReason: string;
    effectiveFrom?: string;
    effectiveTo?: string;
    internalNotes?: string;
  }
): Promise<CommercialReviewItemRecord> {
  return callApi(`/api/v1/admin/commercial-review/${encodeURIComponent(String(idOrRef))}/transition`, {
    method: "PATCH",
    headers: { "Idempotency-Key": makeKey(`com-${idOrRef}-${input.nextStatus}`) },
    body: JSON.stringify(input),
  });
}

export async function fetchAdminOperationsSummary(from?: string, to?: string): Promise<{
  dateRange: { from: string | null; to: string | null };
  generatedAt: string;
  metrics: {
    openRequests: number;
    overdueNextActions: number;
    upcomingVisits: number;
    unreviewedClaims: number;
    pendingRefunds: number;
    verifiedPayments: number;
    activeProjects: number;
    pendingPartnerApps: number;
    pendingCommercialReviews: number;
    openSourcingQuotes: number;
    activeMilestones: number;
  };
  readiness: IntegrationReadinessItem[];
}> {
  const params = new URLSearchParams();
  if (from) params.set("from", from);
  if (to) params.set("to", to);
  const qs = params.toString();
  return callApi(`/api/v1/admin/operations/summary${qs ? `?${qs}` : ""}`);
}

export async function fetchAdminOperationsRecords(params: {
  dataset: "requests" | "cases" | "partners" | "commercial";
  q?: string;
  status?: string;
  page?: number;
  limit?: number;
}): Promise<{
  dataset: string;
  page: number;
  limit: number;
  total: number;
  items: Array<{
    ref: string;
    title: string;
    status: string;
    companyId: number | null;
    contact: string;
    updatedAt: string;
  }>;
}> {
  const sp = new URLSearchParams({ dataset: params.dataset });
  if (params.q) sp.set("q", params.q);
  if (params.status) sp.set("status", params.status);
  if (params.page) sp.set("page", String(params.page));
  if (params.limit) sp.set("limit", String(params.limit));
  return callApi(`/api/v1/admin/operations/records?${sp.toString()}`);
}

export async function downloadSafeOperationsCsv(dataset: "requests" | "cases" | "partners" | "commercial"): Promise<void> {
  const res = await authFetch(`/api/v1/admin/operations/export?dataset=${encodeURIComponent(dataset)}`);
  if (!res.ok) throw new Error(`Export failed (${res.status})`);
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `perry-matilda-${dataset}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export async function fetchNonSecretSettings(): Promise<NonSecretPortalSettings> {
  return callApi("/api/v1/admin/operations/settings");
}

export async function saveNonSecretSettingsApi(
  input: Omit<NonSecretPortalSettings, "updatedByEmail" | "updatedAt">
): Promise<NonSecretPortalSettings> {
  return callApi("/api/v1/admin/operations/settings", {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}
