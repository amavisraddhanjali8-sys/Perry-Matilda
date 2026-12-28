import { authFetch } from "../utils/adminPortalHelpers";
import type {
  BenefitEligibilityResult,
  CallbackStatus,
  ChannelAvailabilityItem,
  ConfiguredPolicyRule,
  ContactChannel,
  CustomerCallbackRecord,
  CustomerCareCaseRecord,
  CustomerProjectChangeOrderRecord,
  CustomerProjectDetail,
  CustomerProjectMilestoneRecord,
  CustomerProjectRecord,
  CustomerProjectSnagRecord,
  CustomerProjectVersionRecord,
  EnrichedCustomerAssetRecord,
  InstallmentConfigStatus,
  PaymentDepositSummary,
  ProjectMilestoneKind,
  ProjectMilestoneStatus,
  ProjectParticipant,
  ProjectSnagStatus,
  RefundLifecycleStatus,
  SelfServiceCaseStatus,
  SelfServiceCaseType,
} from "../../../shared/customerCareProjectsHelpers";
import type {
  NotificationPreferenceSummary,
  ServiceApiResponse,
  ServicePrivateStorageStatus,
  ServiceRequestRecord,
} from "../../../shared/serviceCentreHelpers";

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

export function makeIdempotencyKey(prefix: string): string {
  const rand =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}:${rand}`;
}

export interface SelfServicePolicyPayload {
  policies: ConfiguredPolicyRule[];
  privateStorage: ServicePrivateStorageStatus;
  channelAvailability: ChannelAvailabilityItem[];
  installmentStatus: InstallmentConfigStatus;
  autoApproveEnabled: boolean;
}

export interface AccountSummaryPayload {
  companyIds: number[];
  serviceRequests: ServiceRequestRecord[];
  orders: Array<{
    id: number;
    orderCode: string;
    status: string;
    createdAt: string;
    currency: string;
    totalMinor: number;
    paidMinor: number;
    balanceDueMinor: number;
    paymentState: string;
    deliveryStatus: string;
    trackingCode: string;
    estimatedDeliveryDate: string;
  }>;
  paymentSummaries: PaymentDepositSummary[];
  careCases: CustomerCareCaseRecord[];
  legacyRefunds: Array<{
    id?: string | number;
    orderNumber?: string;
    status?: string;
    requestedAmount?: number;
    approvedAmount?: number;
    createdAt?: string;
  }>;
  callbacks: CustomerCallbackRecord[];
  projects: CustomerProjectRecord[];
  assets: EnrichedCustomerAssetRecord[];
  benefits: BenefitEligibilityResult[];
  installmentStatus: InstallmentConfigStatus;
  channelAvailability: ChannelAvailabilityItem[];
  privateStorage: ServicePrivateStorageStatus;
  notificationPreferences: NotificationPreferenceSummary | null;
}

export async function fetchSelfServicePolicy(): Promise<SelfServicePolicyPayload> {
  return callApi<SelfServicePolicyPayload>("/api/v1/self-service/policy");
}

export async function fetchAccountSummary(): Promise<AccountSummaryPayload> {
  return callApi<AccountSummaryPayload>("/api/v1/account/summary");
}

export async function fetchReceiptMetadata(paymentId: string): Promise<{
  paymentRef: string;
  currency: string;
  amountMinor: number;
  paymentStatus: string;
  receiptStatus: string;
  method: string;
  providerRef: string;
  recordedAt: string;
  updatedAt: string;
  privateStorage: ServicePrivateStorageStatus;
}> {
  return callApi(`/api/v1/account/receipts/${encodeURIComponent(paymentId)}`);
}

export async function fetchMySelfServiceCases(): Promise<CustomerCareCaseRecord[]> {
  return callApi<CustomerCareCaseRecord[]>("/api/v1/self-service/cases");
}

export async function submitSelfServiceCase(input: {
  caseType: SelfServiceCaseType;
  contactName: string;
  contactEmail: string;
  contactPhone?: string;
  linkedOrderRef?: string;
  linkedProductRef?: string;
  linkedServiceRequestRef?: string;
  linkedAssetId?: number | null;
  subject: string;
  description: string;
  requestRefund?: boolean;
  refundRequestedMinor?: number;
  currency?: string;
  evidenceMetadata?: Array<{ fileName: string; mimeType: string; sizeBytes: number; note: string }>;
}, idempotencyKey?: string): Promise<CustomerCareCaseRecord> {
  return callApi<CustomerCareCaseRecord>("/api/v1/self-service/cases", {
    method: "POST",
    headers: { "Idempotency-Key": idempotencyKey || makeIdempotencyKey("case") },
    body: JSON.stringify(input),
  });
}

export async function fetchMyCallbacks(): Promise<CustomerCallbackRecord[]> {
  return callApi<CustomerCallbackRecord[]>("/api/v1/self-service/callbacks");
}

export async function submitCallbackRequest(input: {
  linkedType: "NONE" | "ORDER" | "SERVICE_REQUEST" | "PROJECT" | "CASE";
  linkedRef?: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  preferredChannel: ContactChannel;
  preferredWindow: string;
  topic: string;
  consentGiven: true;
}, idempotencyKey?: string): Promise<{ callback: CustomerCallbackRecord; channelNotice: string | null }> {
  return callApi("/api/v1/self-service/callbacks", {
    method: "POST",
    headers: { "Idempotency-Key": idempotencyKey || makeIdempotencyKey("callback") },
    body: JSON.stringify(input),
  });
}

export async function fetchMyCustomerProjects(): Promise<CustomerProjectRecord[]> {
  return callApi<CustomerProjectRecord[]>("/api/v1/customer-projects");
}

export async function fetchCustomerProjectDetail(idOrCode: string | number): Promise<CustomerProjectDetail & { privateStorage: ServicePrivateStorageStatus }> {
  return callApi(`/api/v1/customer-projects/${encodeURIComponent(String(idOrCode))}`);
}

export async function approveProjectVersion(
  projectIdOrCode: string | number,
  versionId: number,
  idempotencyKey?: string
): Promise<{ version: CustomerProjectVersionRecord; alreadyApproved: boolean }> {
  return callApi(
    `/api/v1/customer-projects/${encodeURIComponent(String(projectIdOrCode))}/versions/${versionId}/approve`,
    {
      method: "POST",
      headers: { "Idempotency-Key": idempotencyKey || makeIdempotencyKey(`approve-${versionId}`) },
      body: JSON.stringify({}),
    }
  );
}

export async function submitProjectChangeOrder(
  projectIdOrCode: string | number,
  input: { baseVersionId?: number | null; title: string; reason: string; deltaMinor?: number; currency?: string }
): Promise<CustomerProjectChangeOrderRecord> {
  return callApi(`/api/v1/customer-projects/${encodeURIComponent(String(projectIdOrCode))}/change-orders`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function submitProjectSnag(
  projectIdOrCode: string | number,
  input: { title: string; description: string; ownerName?: string; dueDate?: string }
): Promise<CustomerProjectSnagRecord> {
  return callApi(`/api/v1/customer-projects/${encodeURIComponent(String(projectIdOrCode))}/snags`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

// ============================================================================
// STAFF / ADMIN API
// ============================================================================

export async function fetchAdminCareProjectsOverview(): Promise<{
  cases: CustomerCareCaseRecord[];
  callbacks: CustomerCallbackRecord[];
  projects: CustomerProjectRecord[];
  privateStorage: ServicePrivateStorageStatus;
  channelAvailability: ChannelAvailabilityItem[];
  installmentStatus: InstallmentConfigStatus;
}> {
  return callApi("/api/v1/admin/care-projects/overview");
}

export async function adminReviewCase(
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
  }
): Promise<CustomerCareCaseRecord> {
  return callApi(`/api/v1/admin/care-projects/cases/${encodeURIComponent(String(idOrRef))}/review`, {
    method: "PATCH",
    body: JSON.stringify(patch),
  });
}

export async function adminUpdateCallback(
  idOrRef: string | number,
  patch: { status: CallbackStatus; staffNote?: string; scheduledFor?: string | null }
): Promise<CustomerCallbackRecord> {
  return callApi(`/api/v1/admin/care-projects/callbacks/${encodeURIComponent(String(idOrRef))}`, {
    method: "PATCH",
    body: JSON.stringify(patch),
  });
}

export async function adminCreateProject(input: {
  title: string;
  summary: string;
  ownerEmail: string;
  currency?: string;
  participants?: ProjectParticipant[];
}): Promise<CustomerProjectRecord> {
  return callApi("/api/v1/admin/care-projects/projects", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function adminPublishProjectVersion(
  projectIdOrCode: string | number,
  input: {
    title: string;
    notes?: string;
    currency?: string;
    taxMinor?: number;
    drawingDocs?: Array<{ title: string; fileName: string; revisionLabel?: string; mimeType?: string; sizeBytes?: number }>;
    boqItems?: Array<{ category: string; itemCode?: string; description: string; quantity: number; unit?: string; unitPriceMinor: number; note?: string }>;
  }
): Promise<CustomerProjectVersionRecord> {
  return callApi(`/api/v1/admin/care-projects/projects/${encodeURIComponent(String(projectIdOrCode))}/versions`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function adminDecideChangeOrder(
  projectIdOrCode: string | number,
  coId: number,
  input: { status: "UNDER_REVIEW" | "APPROVED" | "DECLINED"; decisionNote?: string }
): Promise<CustomerProjectChangeOrderRecord> {
  return callApi(
    `/api/v1/admin/care-projects/projects/${encodeURIComponent(String(projectIdOrCode))}/change-orders/${coId}`,
    {
      method: "PATCH",
      body: JSON.stringify(input),
    }
  );
}

export async function adminCreateMilestone(
  projectIdOrCode: string | number,
  input: { kind: ProjectMilestoneKind; title: string; dueDate?: string; status?: ProjectMilestoneStatus; notes?: string }
): Promise<CustomerProjectMilestoneRecord> {
  return callApi(`/api/v1/admin/care-projects/projects/${encodeURIComponent(String(projectIdOrCode))}/milestones`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function adminUpdateSnag(
  projectIdOrCode: string | number,
  snagId: number,
  patch: { status?: ProjectSnagStatus; ownerName?: string; dueDate?: string; resolutionNote?: string }
): Promise<CustomerProjectSnagRecord> {
  return callApi(
    `/api/v1/admin/care-projects/projects/${encodeURIComponent(String(projectIdOrCode))}/snags/${snagId}`,
    {
      method: "PATCH",
      body: JSON.stringify(patch),
    }
  );
}
