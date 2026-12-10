export type AdApprovalSubmissionType =
  | "TOP_RIBBON_UPDATE"
  | "PAGE_ADS_UPDATE"
  | "COMMERCE_AD_CREATE"
  | "COMMERCE_AD_UPDATE"
  | "COMMERCE_AD_DELETE"
  | "COMMERCE_POPUP_CREATE"
  | "COMMERCE_POPUP_UPDATE"
  | "COMMERCE_POPUP_DELETE"
  | "COMMERCE_PROMOTION_CREATE"
  | "COMMERCE_PROMOTION_UPDATE"
  | "COMMERCE_PROMOTION_DELETE"
  | "COMMERCE_CAMPAIGN_CREATE"
  | "COMMERCE_CAMPAIGN_UPDATE"
  | "COMMERCE_CAMPAIGN_DELETE"
  | "PROMO_CARD_CREATE"
  | "PROMO_CARD_UPDATE"
  | "PROMO_CARD_DELETE"
  | "COMMERCE_COUPON_CREATE"
  | "COMMERCE_COUPON_UPDATE"
  | "COMMERCE_COUPON_DELETE"
  | "BENTO_TILES_UPDATE";

export type AdApprovalStatus =
  | "PENDING_APPROVAL"
  | "APPROVED"
  | "REJECTED"
  | "WITHDRAWN";

export interface AdApprovalSubmission {
  id: string;
  submissionNumber: string;
  type: AdApprovalSubmissionType;
  title: string;
  summary: string;
  targetKey?: string;
  targetId?: string;
  payload: Record<string, unknown>;
  status: AdApprovalStatus;
  submittedByUserId?: number | null;
  submittedByEmail: string;
  submittedByName: string;
  submittedByRole: string;
  submittedAt: string;
  reviewedByUserId?: number | null;
  reviewedByEmail?: string;
  reviewedByName?: string;
  reviewedAt?: string;
  reviewComment?: string;
}

export interface AdApprovalQueueDoc {
  items: AdApprovalSubmission[];
}

export const DEFAULT_AD_APPROVAL_QUEUE: AdApprovalQueueDoc = {
  items: [],
};

function normalizeSubmissionType(raw: unknown): AdApprovalSubmissionType {
  const clean = typeof raw === "string" ? raw.trim().toUpperCase() : "";
  if (
    clean === "TOP_RIBBON_UPDATE" ||
    clean === "PAGE_ADS_UPDATE" ||
    clean === "COMMERCE_AD_CREATE" ||
    clean === "COMMERCE_AD_UPDATE" ||
    clean === "COMMERCE_AD_DELETE" ||
    clean === "COMMERCE_POPUP_CREATE" ||
    clean === "COMMERCE_POPUP_UPDATE" ||
    clean === "COMMERCE_POPUP_DELETE" ||
    clean === "COMMERCE_PROMOTION_CREATE" ||
    clean === "COMMERCE_PROMOTION_UPDATE" ||
    clean === "COMMERCE_PROMOTION_DELETE" ||
    clean === "COMMERCE_CAMPAIGN_CREATE" ||
    clean === "COMMERCE_CAMPAIGN_UPDATE" ||
    clean === "COMMERCE_CAMPAIGN_DELETE" ||
    clean === "PROMO_CARD_CREATE" ||
    clean === "PROMO_CARD_UPDATE" ||
    clean === "PROMO_CARD_DELETE" ||
    clean === "COMMERCE_COUPON_CREATE" ||
    clean === "COMMERCE_COUPON_UPDATE" ||
    clean === "COMMERCE_COUPON_DELETE" ||
    clean === "BENTO_TILES_UPDATE"
  ) {
    return clean;
  }
  return "PAGE_ADS_UPDATE";
}

function normalizeStatus(raw: unknown): AdApprovalStatus {
  const clean = typeof raw === "string" ? raw.trim().toUpperCase() : "";
  if (
    clean === "PENDING_APPROVAL" ||
    clean === "APPROVED" ||
    clean === "REJECTED" ||
    clean === "WITHDRAWN"
  ) {
    return clean;
  }
  return "PENDING_APPROVAL";
}

export function normalizeAdApprovalSubmission(
  raw: Partial<AdApprovalSubmission> | null | undefined,
  index = 0
): AdApprovalSubmission {
  const nowIso = new Date().toISOString();
  const id =
    typeof raw?.id === "string" && raw.id.trim()
      ? raw.id.trim()
      : `ADAPR-${Date.now()}-${index + 1}`;
  const submissionNumber =
    typeof raw?.submissionNumber === "string" && raw.submissionNumber.trim()
      ? raw.submissionNumber.trim()
      : `ADV-REQ-${String(index + 1).padStart(4, "0")}`;

  return {
    id,
    submissionNumber,
    type: normalizeSubmissionType(raw?.type),
    title:
      typeof raw?.title === "string" && raw.title.trim()
        ? raw.title.trim().slice(0, 140)
        : "Advertisement Publication Request",
    summary:
      typeof raw?.summary === "string" && raw.summary.trim()
        ? raw.summary.trim().slice(0, 320)
        : "Requested updates to storefront advertisements or top navbar ribbon.",
    targetKey: typeof raw?.targetKey === "string" ? raw.targetKey.trim() : undefined,
    targetId: typeof raw?.targetId === "string" ? raw.targetId.trim() : undefined,
    payload:
      raw?.payload && typeof raw.payload === "object"
        ? (raw.payload as Record<string, unknown>)
        : {},
    status: normalizeStatus(raw?.status),
    submittedByUserId:
      typeof raw?.submittedByUserId === "number" ? raw.submittedByUserId : null,
    submittedByEmail:
      typeof raw?.submittedByEmail === "string" && raw.submittedByEmail.trim()
        ? raw.submittedByEmail.trim()
        : "ads@innovistafabriconix.lk",
    submittedByName:
      typeof raw?.submittedByName === "string" && raw.submittedByName.trim()
        ? raw.submittedByName.trim()
        : "Advertising Manager",
    submittedByRole:
      typeof raw?.submittedByRole === "string" && raw.submittedByRole.trim()
        ? raw.submittedByRole.trim()
        : "advertising_manager",
    submittedAt:
      typeof raw?.submittedAt === "string" && raw.submittedAt.trim()
        ? raw.submittedAt
        : nowIso,
    reviewedByUserId:
      typeof raw?.reviewedByUserId === "number" ? raw.reviewedByUserId : null,
    reviewedByEmail:
      typeof raw?.reviewedByEmail === "string" ? raw.reviewedByEmail : undefined,
    reviewedByName:
      typeof raw?.reviewedByName === "string" ? raw.reviewedByName : undefined,
    reviewedAt: typeof raw?.reviewedAt === "string" ? raw.reviewedAt : undefined,
    reviewComment:
      typeof raw?.reviewComment === "string" ? raw.reviewComment : undefined,
  };
}

export function normalizeAdApprovalQueue(
  raw: Partial<AdApprovalQueueDoc> | null | undefined
): AdApprovalQueueDoc {
  const rawItems = Array.isArray(raw?.items) ? raw.items : [];
  return {
    items: rawItems
      .map((item, idx) => normalizeAdApprovalSubmission(item, idx))
      .sort(
        (a, b) =>
          new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime()
      ),
  };
}

export function formatSubmissionTypeLabel(type: AdApprovalSubmissionType): string {
  switch (type) {
    case "TOP_RIBBON_UPDATE":
      return "Top Navbar Ribbon";
    case "PAGE_ADS_UPDATE":
      return "Page Banner Slideshow";
    case "COMMERCE_AD_CREATE":
      return "New Storefront Banner";
    case "COMMERCE_AD_UPDATE":
      return "Update Storefront Banner";
    case "COMMERCE_AD_DELETE":
      return "Remove Storefront Banner";
    case "COMMERCE_POPUP_CREATE":
      return "New Interactive Popup";
    case "COMMERCE_POPUP_UPDATE":
      return "Update Interactive Popup";
    case "COMMERCE_POPUP_DELETE":
      return "Remove Interactive Popup";
    case "COMMERCE_PROMOTION_CREATE":
      return "New Promotional Rule";
    case "COMMERCE_PROMOTION_UPDATE":
      return "Update Promotional Rule";
    case "COMMERCE_PROMOTION_DELETE":
      return "Remove Promotional Rule";
    case "COMMERCE_CAMPAIGN_CREATE":
      return "New Marketing Campaign";
    case "COMMERCE_CAMPAIGN_UPDATE":
      return "Update Marketing Campaign";
    case "COMMERCE_CAMPAIGN_DELETE":
      return "Remove Marketing Campaign";
    case "PROMO_CARD_CREATE":
      return "New Storefront Promo Card";
    case "PROMO_CARD_UPDATE":
      return "Update Storefront Promo Card";
    case "PROMO_CARD_DELETE":
      return "Remove Storefront Promo Card";
    case "COMMERCE_COUPON_CREATE":
      return "New Coupon Voucher";
    case "COMMERCE_COUPON_UPDATE":
      return "Update Coupon Voucher";
    case "COMMERCE_COUPON_DELETE":
      return "Remove Coupon Voucher";
    case "BENTO_TILES_UPDATE":
      return "Bento Craft Tiles & Ads";
    default:
      return "Advertisement";
  }
}
