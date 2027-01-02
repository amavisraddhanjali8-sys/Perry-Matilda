import { authFetch } from "../utils/adminPortalHelpers";
import type {
  AdviceSourcingAuditEventRecord,
  AdviceStatus,
  AdviceWorkflowType,
  BoqLineItem,
  BudgetPackageOption,
  CatalogSummaryItem,
  CommercialOfferRecord,
  CommercialOfferType,
  CompatibilityCheckInput,
  CompatibilityCheckRecord,
  CustomRequirementRfqItem,
  LinkedProductRfqItem,
  MaterialSampleReservationRecord,
  ProductAdviceRequestRecord,
  ProductComparisonRecord,
  ProductConfigurationRecord,
  RequestedServiceRfqItem,
  RoomPlanItemPlacement,
  RoomPlanVersionRecord,
  SkuSubstitutionReviewRecord,
  SourcingQuoteVersionRecord,
  SourcingRequestRecord,
  SourcingRequestType,
  SourcingStatus,
  StockHoldRecord,
  StudioVisitPurpose,
  StudioVisitRequestRecord,
  SupplierMilestoneCode,
  SupplierOrderMilestoneRecord,
} from "../../../shared/adviceSourcingHelpers";

interface ApiEnvelope<T> {
  data: T | null;
  error: string | null;
  requestId: string;
}

async function apiJson<T>(
  url: string,
  options: { method?: "GET" | "POST" | "PATCH"; body?: unknown; resumeToken?: string } = {}
): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  if (options.resumeToken) headers["X-Resume-Token"] = options.resumeToken;

  const res = await authFetch(url, {
    method: options.method || "GET",
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const payload = (await res.json().catch(() => null)) as ApiEnvelope<T> | null;
  if (!res.ok) {
    throw new Error(payload?.error || `Request failed (${res.status}). Please try again.`);
  }
  return payload?.data as T;
}

const SOURCING_TOKENS_KEY = "pm_sourcing_tokens_v1";

export function saveSourcingResumeToken(ref: string, token: string): void {
  try {
    const raw = localStorage.getItem(SOURCING_TOKENS_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, string>) : {};
    map[ref.toUpperCase()] = token;
    localStorage.setItem(SOURCING_TOKENS_KEY, JSON.stringify(map));
  } catch {
    // ignore storage limits
  }
}

export function getSourcingResumeToken(ref: string): string | undefined {
  try {
    const raw = localStorage.getItem(SOURCING_TOKENS_KEY);
    if (!raw) return undefined;
    const map = JSON.parse(raw) as Record<string, string>;
    return map[ref.toUpperCase()];
  } catch {
    return undefined;
  }
}

// Catalog, Docs, Budget, Stock
export const fetchLiveCatalog = (q?: string) =>
  apiJson<CatalogSummaryItem[]>(`/api/v1/advice/catalog${q ? `?q=${encodeURIComponent(q)}` : ""}`);

export interface CatalogDocumentEntry {
  productId: string;
  sku: string;
  productName: string;
  category: string;
  sourceLabel: string;
  documents: Array<{ title: string; fileType: string; url: string; updatedAt?: string }>;
  certifications: Array<{ title: string; code?: string; issuer?: string; validUntil?: string }>;
  statusLabel: string;
}

export const fetchCatalogDocuments = (q?: string) =>
  apiJson<CatalogDocumentEntry[]>(`/api/v1/advice/documents${q ? `?q=${encodeURIComponent(q)}` : ""}`);

export const fetchBudgetPackages = (params: { budget?: number; currency?: string; category?: string }) => {
  const sp = new URLSearchParams();
  if (params.budget) sp.set("budget", String(params.budget));
  if (params.currency) sp.set("currency", params.currency);
  if (params.category) sp.set("category", params.category);
  return apiJson<BudgetPackageOption[]>(`/api/v1/advice/budget-packages?${sp.toString()}`);
};

export interface StockCheckResponse {
  checkedAt: string;
  sourceNote: string;
  items: Array<{
    productId: string;
    sku: string;
    name: string;
    category: string;
    stockQty: number | null;
    availabilityCode: string;
    availabilityLabel: string;
    sourceLabel: string;
    timingLabel: string;
    priceDisplay: string;
  }>;
}

export const fetchStockCheck = (q?: string) =>
  apiJson<StockCheckResponse>(`/api/v1/advice/stock-check${q ? `?q=${encodeURIComponent(q)}` : ""}`);

// Real file upload helper (reuses /api/upload with signature verification)
export async function uploadAdviceRoomPhoto(file: File): Promise<string> {
  const fd = new FormData();
  fd.append("file", file);
  fd.append("entityScope", "product_advice_room_photo");
  const res = await authFetch("/api/upload", { method: "POST", body: fd });
  const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
  if (!res.ok || !data.url) {
    throw new Error(data.error || "Unable to upload image.");
  }
  return data.url;
}

export async function uploadSupplierRequirementImage(file: File): Promise<string> {
  const fd = new FormData();
  fd.append("file", file);
  fd.append("entityScope", "supplier_rfq_custom_requirement");
  const res = await authFetch("/api/upload", { method: "POST", body: fd });
  const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
  if (!res.ok || !data.url) {
    throw new Error(data.error || "Unable to upload requirement image.");
  }
  return data.url;
}

// Advice Requests
export const fetchMyAdviceRequests = () => apiJson<ProductAdviceRequestRecord[]>("/api/v1/advice/requests");

export const createAdviceRequest = (payload: {
  workflowType: AdviceWorkflowType;
  title: string;
  contactName?: string;
  contactEmail?: string;
  contactPhone?: string;
  budgetAmount?: number | null;
  currency?: string;
  preferredStyle?: string;
  roomType?: string;
  photoUrl?: string;
  notes?: string;
  status?: "DRAFT" | "SUBMITTED";
  payload?: Record<string, unknown>;
}) =>
  apiJson<ProductAdviceRequestRecord & { resumeToken?: string }>("/api/v1/advice/requests", {
    method: "POST",
    body: payload,
  });

// Comparisons & Configurations
export const fetchSavedComparisons = () => apiJson<ProductComparisonRecord[]>("/api/v1/advice/comparisons");
export const saveProductComparison = (payload: {
  title: string;
  comparisonType: "MATERIAL_FINISH" | "PRODUCT_SKU";
  productIds: string[];
  notes?: string;
}) => apiJson<ProductComparisonRecord>("/api/v1/advice/comparisons", { method: "POST", body: payload });

export const fetchSavedConfigurations = () => apiJson<ProductConfigurationRecord[]>("/api/v1/advice/configurations");
export const saveProductConfiguration = (payload: {
  productId: string;
  selectedFinish: string;
  selectedMaterial: string;
  selectedSize: string;
  hardwareOption: string;
  customWidthMm?: number | null;
  customDepthMm?: number | null;
  customHeightMm?: number | null;
  roomWidthMm?: number | null;
  roomDepthMm?: number | null;
  bundleItems: Array<{ productId: string; name: string; widthMm?: number; depthMm?: number }>;
}) => apiJson<ProductConfigurationRecord>("/api/v1/advice/configurations", { method: "POST", body: payload });

// Sample Reservations
export const fetchMySamples = () => apiJson<MaterialSampleReservationRecord[]>("/api/v1/advice/samples");
export const createSampleReservation = (payload: {
  contactName: string;
  contactEmail: string;
  contactPhone?: string;
  deliveryAddress: string;
  returnDate: string;
  items: Array<{ productId: string; sku?: string; label: string; finish?: string; quantity?: number }>;
  notes?: string;
}) => apiJson<MaterialSampleReservationRecord>("/api/v1/advice/samples", { method: "POST", body: payload });

// 3D Room Plans & Approval
export const fetchRoomPlans = (planRef?: string) =>
  apiJson<RoomPlanVersionRecord[]>(
    `/api/v1/advice/room-plans${planRef ? `?planRef=${encodeURIComponent(planRef)}` : ""}`
  );
export const saveRoomPlanVersion = (payload: {
  planRef?: string;
  title: string;
  roomType: string;
  lengthMm: number;
  widthMm: number;
  ceilingHeightMm?: number;
  placements: RoomPlanItemPlacement[];
}) => apiJson<RoomPlanVersionRecord>("/api/v1/advice/room-plans", { method: "POST", body: payload });

export const approveRoomPlanVersion = (id: number, approvalNote = "") =>
  apiJson<RoomPlanVersionRecord>(`/api/v1/advice/room-plans/${id}/approve`, {
    method: "POST",
    body: { approvalNote },
  });

// Compatibility Checks
export const fetchCompatibilityChecks = () =>
  apiJson<CompatibilityCheckRecord[]>("/api/v1/advice/compatibility-checks");
export const runCompatibilityCheck = (payload: CompatibilityCheckInput & { title?: string }) =>
  apiJson<CompatibilityCheckRecord>("/api/v1/advice/compatibility-checks", {
    method: "POST",
    body: payload,
  });

// Studio Visits
export const fetchMyStudioVisits = () => apiJson<StudioVisitRequestRecord[]>("/api/v1/advice/studio-visits");
export const createStudioVisit = (payload: {
  purpose: StudioVisitPurpose;
  locationName?: string;
  preferredDate: string;
  timeWindow: string;
  contactName: string;
  contactEmail: string;
  contactPhone?: string;
  requestedSamples?: string[];
  notes?: string;
}) => apiJson<StudioVisitRequestRecord>("/api/v1/advice/studio-visits", { method: "POST", body: payload });

// Sourcing & Trade
export interface LiveSupplierSummary {
  id: number;
  supplierCode: string;
  name: string;
  category: string;
  status: string;
  paymentTerms: string;
  rating: number | null;
  approvalNote: string;
}

export const fetchLiveSuppliers = () => apiJson<LiveSupplierSummary[]>("/api/v1/sourcing/suppliers");

export const fetchMySourcingRequests = () => apiJson<SourcingRequestRecord[]>("/api/v1/sourcing/requests");

export const fetchSourcingRequestDetail = (idOrRef: string | number, resumeToken?: string) =>
  apiJson<{
    request: SourcingRequestRecord;
    quotes: SourcingQuoteVersionRecord[];
    substitutions: SkuSubstitutionReviewRecord[];
  }>(`/api/v1/sourcing/requests/${encodeURIComponent(String(idOrRef))}`, {
    resumeToken: resumeToken || getSourcingResumeToken(String(idOrRef)),
  });

export const createSourcingRequest = async (payload: {
  requestType: SourcingRequestType;
  companyId?: number | null;
  supplierId?: number | null;
  title: string;
  contactName: string;
  contactEmail: string;
  contactPhone?: string;
  projectSite?: string;
  requiredByDate?: string;
  currency?: string;
  boqItems?: BoqLineItem[];
  linkedProducts?: LinkedProductRfqItem[];
  requestedServices?: RequestedServiceRfqItem[];
  customRequirements?: CustomRequirementRfqItem[];
  details?: Record<string, unknown>;
  status?: "DRAFT" | "SUBMITTED";
}) => {
  const res = await apiJson<SourcingRequestRecord & { resumeToken?: string }>("/api/v1/sourcing/requests", {
    method: "POST",
    body: payload,
  });
  if (res.referenceCode && res.resumeToken) {
    saveSourcingResumeToken(res.referenceCode, res.resumeToken);
  }
  return res;
};

export const updateSourcingRequest = (
  idOrRef: string | number,
  payload: {
    requestType?: SourcingRequestType;
    title?: string;
    contactName?: string;
    contactEmail?: string;
    contactPhone?: string;
    projectSite?: string;
    requiredByDate?: string;
    currency?: string;
    boqItems?: BoqLineItem[];
    linkedProducts?: LinkedProductRfqItem[];
    requestedServices?: RequestedServiceRfqItem[];
    customRequirements?: CustomRequirementRfqItem[];
    notes?: string;
    status?: "DRAFT" | "SUBMITTED";
  }
) =>
  apiJson<SourcingRequestRecord>(
    `/api/v1/sourcing/requests/${encodeURIComponent(String(idOrRef))}`,
    {
      method: "PATCH",
      body: payload,
    }
  );

export const acceptSourcingQuote = (quoteId: number) =>
  apiJson<SourcingQuoteVersionRecord>(`/api/v1/sourcing/quotes/${quoteId}/accept`, {
    method: "POST",
    body: {},
  });

export const decideSkuSubstitution = (
  subId: number,
  decision: "APPROVED" | "REJECTED",
  decisionNote = ""
) =>
  apiJson<SkuSubstitutionReviewRecord>(`/api/v1/sourcing/substitutions/${subId}/decide`, {
    method: "POST",
    body: { decision, decisionNote },
  });

export const fetchStockHolds = () => apiJson<StockHoldRecord[]>("/api/v1/sourcing/stock-holds");
export const createStockHold = (payload: {
  productId: string;
  requestedQty: number;
  holdHours?: number;
  notes?: string;
}) => apiJson<StockHoldRecord>("/api/v1/sourcing/stock-holds", { method: "POST", body: payload });

export const fetchMilestones = (poNumber?: string) =>
  apiJson<SupplierOrderMilestoneRecord[]>(
    `/api/v1/sourcing/milestones${poNumber ? `?poNumber=${encodeURIComponent(poNumber)}` : ""}`
  );

export const fetchCommercialOffers = (offerType?: CommercialOfferType) =>
  apiJson<CommercialOfferRecord[]>(
    `/api/v1/sourcing/commercial-offers${offerType ? `?offerType=${encodeURIComponent(offerType)}` : ""}`
  );

export const submitCommercialOffer = (payload: {
  offerType: CommercialOfferType;
  supplierName: string;
  title: string;
  summary: string;
  skuList?: string[];
  currency?: string;
  offerPrice?: number | null;
  moq?: number | null;
  availableQty?: number | null;
  sourceLabel: string;
  timingLabel?: string;
  expiresAt?: string;
  terms?: string;
}) => apiJson<CommercialOfferRecord>("/api/v1/sourcing/commercial-offers", { method: "POST", body: payload });

export interface B2bSummaryResponse {
  companies: Array<{
    id: number;
    accountCode: string;
    companyName: string;
    sector: string;
    status: string;
    paymentTerms: string;
    tradeDiscountPercent: number;
  }>;
  recentRequests: SourcingRequestRecord[];
  purchaseOrders: Array<{
    id: number;
    poNumber: string;
    status: string;
    totalAmount: number;
    currency: string;
    expectedDeliveryDate: string;
  }>;
}

export const fetchB2bSummary = () => apiJson<B2bSummaryResponse>("/api/v1/sourcing/b2b-summary");

// Admin Overview & Actions
export interface AdminAdviceSourcingOverview {
  counts: {
    adviceRequests: number;
    sourcingRequests: number;
    pendingSubstitutions: number;
    pendingCommercialReviews: number;
    activeStockHolds: number;
    sampleReservations: number;
    studioVisits: number;
  };
  adviceRequests: ProductAdviceRequestRecord[];
  sourcingRequests: SourcingRequestRecord[];
  substitutions: SkuSubstitutionReviewRecord[];
  stockHolds: StockHoldRecord[];
  milestones: SupplierOrderMilestoneRecord[];
  commercialOffers: CommercialOfferRecord[];
  sampleReservations: MaterialSampleReservationRecord[];
  studioVisits: StudioVisitRequestRecord[];
  roomPlans: RoomPlanVersionRecord[];
  auditEvents: AdviceSourcingAuditEventRecord[];
}

export const fetchAdminAdviceSourcingOverview = () =>
  apiJson<AdminAdviceSourcingOverview>("/api/v1/admin/advice-sourcing/overview");

export const adminUpdateAdviceStatus = (idOrRef: string | number, status: AdviceStatus, note = "") =>
  apiJson<ProductAdviceRequestRecord>(
    `/api/v1/admin/advice/requests/${encodeURIComponent(String(idOrRef))}/status`,
    { method: "PATCH", body: { status, note } }
  );

export const adminMarkSourcingRequestViewed = (idOrRef: string | number) =>
  apiJson<{
    request: SourcingRequestRecord;
    quotes: SourcingQuoteVersionRecord[];
    substitutions: SkuSubstitutionReviewRecord[];
    newlyLocked: boolean;
  }>(`/api/v1/admin/sourcing/requests/${encodeURIComponent(String(idOrRef))}/mark-viewed`, {
    method: "POST",
    body: {},
  });

export const adminUpdateSourcingStatus = (
  idOrRef: string | number,
  status: SourcingStatus,
  availabilityNote?: string,
  note = ""
) =>
  apiJson<SourcingRequestRecord>(
    `/api/v1/admin/sourcing/requests/${encodeURIComponent(String(idOrRef))}/status`,
    { method: "PATCH", body: { status, availabilityNote, note } }
  );

export const adminIssueSourcingQuote = (
  idOrRef: string | number,
  payload: {
    currency: string;
    taxRatePercent: number;
    sourceLabel: string;
    leadTimeSummary: string;
    expiresAt: string;
    notes?: string;
    lineItems: Array<{
      sku?: string;
      description: string;
      quantity: number;
      unit: string;
      unitPrice: number;
      sourceLabel?: string;
      leadTimeDays?: number | null;
    }>;
  }
) =>
  apiJson<SourcingQuoteVersionRecord>(
    `/api/v1/admin/sourcing/requests/${encodeURIComponent(String(idOrRef))}/quotes`,
    { method: "POST", body: payload }
  );

export const adminProposeSubstitution = (
  idOrRef: string | number,
  payload: {
    originalSku: string;
    originalName: string;
    originalPriceUsd?: number | null;
    originalLeadTimeDays?: number | null;
    originalAvailability: string;
    alternativeSku: string;
    alternativeName: string;
    alternativePriceUsd?: number | null;
    alternativeLeadTimeDays?: number | null;
    alternativeAvailability: string;
    sourceLabel: string;
    quoteExpiresAt: string;
    reason: string;
    specDeltaNotes?: string;
  }
) =>
  apiJson<SkuSubstitutionReviewRecord>(
    `/api/v1/admin/sourcing/requests/${encodeURIComponent(String(idOrRef))}/substitutions`,
    { method: "POST", body: payload }
  );

export const adminAddMilestone = (payload: {
  supplierName: string;
  poNumber: string;
  milestoneCode: SupplierMilestoneCode;
  status: "PENDING" | "IN_PROGRESS" | "COMPLETED" | "DELAYED";
  expectedDate?: string;
  actualDate?: string;
  sourceLabel?: string;
  notes?: string;
}) =>
  apiJson<SupplierOrderMilestoneRecord>("/api/v1/admin/sourcing/milestones", {
    method: "POST",
    body: payload,
  });

export const adminReviewCommercialOffer = (
  id: number,
  decision: "APPROVED_PUBLISHED" | "REJECTED" | "ARCHIVED",
  reviewNotes: string
) =>
  apiJson<CommercialOfferRecord>(`/api/v1/admin/commercial-offers/${id}/review`, {
    method: "POST",
    body: { decision, reviewNotes },
  });
