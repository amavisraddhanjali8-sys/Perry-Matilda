import { randomBytes } from "node:crypto";
import {
  DEFAULT_AD_APPROVAL_QUEUE,
  normalizeAdApprovalQueue,
  normalizeAdApprovalSubmission,
  type AdApprovalQueueDoc,
  type AdApprovalSubmission,
  type AdApprovalSubmissionType,
} from "../../shared/adApprovalHelpers.ts";
import {
  DEFAULT_TOP_RIBBON_CMS,
  normalizeTopRibbonCms,
  type TopRibbonCmsPayload,
} from "../../shared/topRibbonHelpers.ts";
import {
  DEFAULT_PAGE_ADS_CMS,
  isValidAdPageKey,
  normalizePageAdsCms,
  normalizeSinglePageAdsConfig,
  type PageAdsCmsPayload,
} from "../../shared/pageAdsHelpers.ts";
import {
  DEFAULT_BENTO_SECTION_CONFIG,
  normalizeBentoSectionConfig,
  type BentoSectionConfig,
} from "../../shared/bentoTilesHelpers.ts";
import type {
  AdRecord,
  CouponRecord,
  MarketingCampaignRecord,
  PopupRecord,
  PromotionRecord,
} from "../../shared/commercePlatformHelpers.ts";
import {
  DEFAULT_PROMO_CARDS_DOC,
  isOfferInTimeframe,
  normalizePromoCode,
  normalizePromoCardsDoc,
  normalizePromoOfferItem,
  type PromoCardsCmsDoc,
  type PromoOfferItem,
} from "../../shared/promoHelpers.ts";
import { isAdminPublisherRole } from "../../shared/roleHelpers.ts";
import type { AuthenticatedPrincipal } from "../middleware/auth.ts";
import { createAuditLog, createNotificationRecord, getCmsDoc, setCmsDoc } from "../db/repositories.ts";
import {
  createAd,
  createCampaign,
  createCoupon,
  createPopup,
  createPromotion,
  deleteAd,
  deletePopup,
  deletePromotion,
  updateAd,
  updateCampaign,
  updateCoupon,
  updatePopup,
  updatePromotion,
} from "../db/advancedCommerceRepositories.ts";

const PROMO_CARDS_DOC_KEY = "promo_cards_cms";

export async function listPromoCards(activeOnly = false): Promise<PromoOfferItem[]> {
  const raw = await getCmsDoc<PromoCardsCmsDoc>(PROMO_CARDS_DOC_KEY, DEFAULT_PROMO_CARDS_DOC);
  const doc = normalizePromoCardsDoc(raw);
  if (!activeOnly) return doc.items;
  const now = new Date();
  return doc.items.filter((item) => item.isActive !== false && isOfferInTimeframe(item, now));
}

export async function createPromoCard(
  input: Partial<PromoOfferItem>,
  actor?: { role?: string; email?: string }
): Promise<PromoOfferItem> {
  const existing = await listPromoCards(false);
  const candidate = normalizePromoOfferItem(
    {
      ...input,
      id: input.id || `promo-card-${Date.now().toString(36).toLowerCase()}`,
      createdByRole: actor?.role || input.createdByRole,
      createdByEmail: actor?.email || input.createdByEmail,
      updatedAt: new Date().toISOString(),
    },
    existing.length
  );

  const normalizedCode = normalizePromoCode(candidate.code);
  const duplicateIdx = existing.findIndex((item) => item.code.toUpperCase() === normalizedCode);
  let nextItems: PromoOfferItem[];
  if (duplicateIdx >= 0) {
    nextItems = existing.map((item, idx) =>
      idx === duplicateIdx ? { ...candidate, id: item.id } : item
    );
  } else {
    nextItems = [candidate, ...existing];
  }

  await setCmsDoc(PROMO_CARDS_DOC_KEY, { items: nextItems } as unknown as Record<string, unknown>);
  return candidate;
}

export async function updatePromoCard(
  idOrCode: string,
  patch: Partial<PromoOfferItem>,
  actor?: { role?: string; email?: string }
): Promise<PromoOfferItem | null> {
  const existing = await listPromoCards(false);
  const targetClean = idOrCode.trim().toLowerCase();
  const idx = existing.findIndex(
    (item) => item.id.toLowerCase() === targetClean || item.code.toLowerCase() === targetClean
  );
  if (idx === -1) return null;

  const updated = normalizePromoOfferItem(
    {
      ...existing[idx],
      ...patch,
      id: existing[idx].id,
      createdByRole: existing[idx].createdByRole || actor?.role,
      createdByEmail: existing[idx].createdByEmail || actor?.email,
      updatedAt: new Date().toISOString(),
    },
    idx
  );
  const nextItems = existing.map((item, i) => (i === idx ? updated : item));
  await setCmsDoc(PROMO_CARDS_DOC_KEY, { items: nextItems } as unknown as Record<string, unknown>);
  return updated;
}

export async function deletePromoCard(idOrCode: string): Promise<boolean> {
  const existing = await listPromoCards(false);
  const targetClean = idOrCode.trim().toLowerCase();
  const nextItems = existing.filter(
    (item) => item.id.toLowerCase() !== targetClean && item.code.toLowerCase() !== targetClean
  );
  if (nextItems.length === existing.length) return false;
  await setCmsDoc(PROMO_CARDS_DOC_KEY, { items: nextItems } as unknown as Record<string, unknown>);
  return true;
}

const QUEUE_DOC_KEY = "ad_approval_queue";

async function readQueue(): Promise<AdApprovalQueueDoc> {
  const raw = await getCmsDoc<AdApprovalQueueDoc>(QUEUE_DOC_KEY, DEFAULT_AD_APPROVAL_QUEUE);
  return normalizeAdApprovalQueue(raw);
}

async function writeQueue(doc: AdApprovalQueueDoc): Promise<AdApprovalQueueDoc> {
  const normalized = normalizeAdApprovalQueue(doc);
  await setCmsDoc(QUEUE_DOC_KEY, normalized as unknown as Record<string, unknown>);
  return normalized;
}

export async function listAdApprovalSubmissions(filter?: {
  status?: string;
  submitterEmail?: string;
}): Promise<AdApprovalSubmission[]> {
  const queue = await readQueue();
  let list = queue.items;
  if (filter?.status) {
    const cleanStatus = filter.status.trim().toUpperCase();
    list = list.filter((item) => item.status.toUpperCase() === cleanStatus);
  }
  if (filter?.submitterEmail) {
    const cleanEmail = filter.submitterEmail.trim().toLowerCase();
    list = list.filter((item) => item.submittedByEmail.toLowerCase() === cleanEmail);
  }
  return list;
}

export async function queueAdApprovalSubmission(params: {
  type: AdApprovalSubmissionType;
  title: string;
  summary: string;
  targetKey?: string;
  targetId?: string;
  payload: Record<string, unknown>;
  actor?: AuthenticatedPrincipal;
}): Promise<AdApprovalSubmission> {
  const queue = await readQueue();
  const submissionNumber = `ADV-${new Date().getFullYear()}-${String(queue.items.length + 1).padStart(4, "0")}`;
  const id = `ADAPR-${Date.now().toString(36).toUpperCase()}-${randomBytes(2).toString("hex").toUpperCase()}`;

  const submission = normalizeAdApprovalSubmission({
    id,
    submissionNumber,
    type: params.type,
    title: params.title,
    summary: params.summary,
    targetKey: params.targetKey,
    targetId: params.targetId,
    payload: params.payload,
    status: "PENDING_APPROVAL",
    submittedByUserId: params.actor?.userId ?? null,
    submittedByEmail: params.actor?.email || "ads@innovistafabriconix.lk",
    submittedByName: params.actor?.name || params.actor?.email || "Advertising Manager",
    submittedByRole: params.actor?.role || "advertising_manager",
    submittedAt: new Date().toISOString(),
  });

  await writeQueue({
    items: [submission, ...queue.items].slice(0, 200),
  });

  await createAuditLog({
    eventId: `EVT-ADQ-${Date.now().toString(36).toUpperCase()}`,
    actorUserId: params.actor?.userId ?? null,
    actorEmail: submission.submittedByEmail,
    actorRole: submission.submittedByRole,
    action: "AD_PUBLISH_QUEUED_FOR_APPROVAL",
    category: "MARKETING",
    status: "PENDING",
    severity: "INFO",
    details: `${submission.submittedByName} submitted "${submission.title}" (${submission.type}) for Admin approval.`,
    metadata: {
      submissionId: submission.id,
      submissionNumber: submission.submissionNumber,
      type: submission.type,
    },
  }).catch(() => null);

  await createNotificationRecord({
    title: `Ad Approval Needed: ${submission.title}`,
    body: `${submission.submittedByName} (${submission.submittedByRole}) submitted ${submission.summary}`,
    category: "MARKETING",
    relatedEntityType: "AD_APPROVAL",
    relatedEntityId: submission.id,
  }).catch(() => null);

  return submission;
}

async function applySubmissionPayload(
  submission: AdApprovalSubmission,
  reviewerEmail: string
): Promise<Record<string, unknown>> {
  if (submission.type === "TOP_RIBBON_UPDATE") {
    const currentRaw = await getCmsDoc<TopRibbonCmsPayload>(
      "top_ribbon_cms",
      DEFAULT_TOP_RIBBON_CMS
    );
    const current = normalizeTopRibbonCms(currentRaw, DEFAULT_TOP_RIBBON_CMS);
    const next = normalizeTopRibbonCms(
      {
        ...(submission.payload as Partial<TopRibbonCmsPayload>),
        updatedAt: new Date().toISOString(),
        updatedBy: reviewerEmail,
      },
      current
    );
    await setCmsDoc("top_ribbon_cms", next as unknown as Record<string, unknown>);
    return { topRibbon: next };
  }

  if (submission.type === "PAGE_ADS_UPDATE") {
    const current = await getCmsDoc<PageAdsCmsPayload>(
      "page_ads_cms",
      DEFAULT_PAGE_ADS_CMS
    );
    if (submission.targetKey && isValidAdPageKey(submission.targetKey)) {
      const nextPage = normalizeSinglePageAdsConfig(
        { ...(submission.payload || {}), pageKey: submission.targetKey },
        submission.targetKey,
        current.pages[submission.targetKey]
      );
      const nextCms: PageAdsCmsPayload = {
        pages: {
          ...current.pages,
          [submission.targetKey]: nextPage,
        },
      };
      await setCmsDoc("page_ads_cms", nextCms as unknown as Record<string, unknown>);
      return { page: nextPage, pages: nextCms.pages };
    }
    const nextCms = normalizePageAdsCms(
      submission.payload as Partial<PageAdsCmsPayload>,
      current
    );
    await setCmsDoc("page_ads_cms", nextCms as unknown as Record<string, unknown>);
    return { pages: nextCms.pages };
  }

  if (submission.type === "BENTO_TILES_UPDATE") {
    const current = await getCmsDoc<BentoSectionConfig>(
      "bento_tiles_cms",
      DEFAULT_BENTO_SECTION_CONFIG
    );
    const next = normalizeBentoSectionConfig(
      {
        ...(submission.payload as Partial<BentoSectionConfig>),
        updatedAt: new Date().toISOString(),
        updatedBy: reviewerEmail,
      },
      current
    );
    await setCmsDoc("bento_tiles_cms", next as unknown as Record<string, unknown>);
    return { bentoSection: next };
  }

  if (submission.type === "COMMERCE_AD_CREATE") {
    const created = await createAd(
      submission.payload as Omit<AdRecord, "id" | "impressions" | "clicks" | "conversions">
    );
    return { ad: created };
  }

  if (submission.type === "COMMERCE_AD_UPDATE") {
    const adId = submission.targetId || String(submission.payload.id || "");
    const updated = await updateAd(adId, submission.payload as Partial<AdRecord>);
    if (!updated) {
      throw new Error("Target advertisement no longer exists.");
    }
    return { ad: updated };
  }

  if (submission.type === "COMMERCE_AD_DELETE") {
    const adId = submission.targetId || String(submission.payload.id || "");
    const deleted = await deleteAd(adId);
    if (!deleted) {
      throw new Error("Target advertisement was already removed.");
    }
    return { deletedId: adId };
  }

  if (submission.type === "COMMERCE_POPUP_CREATE") {
    const created = await createPopup(
      submission.payload as Omit<
        PopupRecord,
        "id" | "impressionsCount" | "dismissalsCount" | "clicksCount" | "isCheckoutSuppressed"
      >
    );
    return { popup: created };
  }

  if (submission.type === "COMMERCE_POPUP_UPDATE") {
    const popupId = submission.targetId || String(submission.payload.id || "");
    const updated = await updatePopup(popupId, submission.payload as Partial<PopupRecord>);
    if (!updated) {
      throw new Error("Target popup no longer exists.");
    }
    return { popup: updated };
  }

  if (submission.type === "COMMERCE_POPUP_DELETE") {
    const popupId = submission.targetId || String(submission.payload.id || "");
    const deleted = await deletePopup(popupId);
    if (!deleted) {
      throw new Error("Target popup was already removed.");
    }
    return { deletedId: popupId };
  }

  if (submission.type === "COMMERCE_PROMOTION_CREATE") {
    const created = await createPromotion(
      submission.payload as Omit<PromotionRecord, "id">
    );
    return { promotion: created };
  }

  if (submission.type === "COMMERCE_PROMOTION_UPDATE") {
    const promoId = submission.targetId || String(submission.payload.id || "");
    const updated = await updatePromotion(promoId, submission.payload as Partial<PromotionRecord>);
    if (!updated) {
      throw new Error("Target promotional rule no longer exists.");
    }
    return { promotion: updated };
  }

  if (submission.type === "COMMERCE_PROMOTION_DELETE") {
    const promoId = submission.targetId || String(submission.payload.id || "");
    const deleted = await deletePromotion(promoId);
    if (!deleted) {
      throw new Error("Target promotional rule was already removed.");
    }
    return { deletedId: promoId };
  }

  if (submission.type === "COMMERCE_CAMPAIGN_CREATE") {
    const created = await createCampaign(
      submission.payload as Omit<MarketingCampaignRecord, "id" | "inquiriesCount" | "ordersCount" | "totalRevenue">
    );
    return { campaign: created };
  }

  if (submission.type === "COMMERCE_CAMPAIGN_UPDATE") {
    const campaignId = submission.targetId || String(submission.payload.id || "");
    const updated = await updateCampaign(
      campaignId,
      submission.payload as Partial<MarketingCampaignRecord>
    );
    if (!updated) {
      throw new Error("Target campaign no longer exists.");
    }
    return { campaign: updated };
  }

  if (submission.type === "PROMO_CARD_CREATE") {
    const created = await createPromoCard(submission.payload as Partial<PromoOfferItem>, {
      role: submission.submittedByRole,
      email: submission.submittedByEmail,
    });
    return { promoCard: created };
  }

  if (submission.type === "PROMO_CARD_UPDATE") {
    const cardId = submission.targetId || String(submission.payload.id || submission.payload.code || "");
    const updated = await updatePromoCard(cardId, submission.payload as Partial<PromoOfferItem>, {
      role: submission.submittedByRole,
      email: submission.submittedByEmail,
    });
    if (!updated) {
      throw new Error("Target promo card no longer exists.");
    }
    return { promoCard: updated };
  }

  if (submission.type === "PROMO_CARD_DELETE") {
    const cardId = submission.targetId || String(submission.payload.id || "");
    const deleted = await deletePromoCard(cardId);
    if (!deleted) {
      throw new Error("Target promo card was already removed.");
    }
    return { deletedPromoCardId: cardId };
  }

  if (submission.type === "COMMERCE_COUPON_CREATE") {
    const created = await createCoupon(
      submission.payload as Omit<CouponRecord, "id" | "currentRedemptions" | "usageHistory">
    );
    return { coupon: created };
  }

  if (submission.type === "COMMERCE_COUPON_UPDATE") {
    const code = submission.targetKey || submission.targetId || String(submission.payload.code || "");
    const updated = await updateCoupon(code, submission.payload as Partial<CouponRecord>);
    if (!updated) {
      throw new Error("Target coupon no longer exists.");
    }
    return { coupon: updated };
  }

  throw new Error("Unsupported approval submission type.");
}

export async function approveAdApprovalSubmission(params: {
  id: string;
  reviewer: AuthenticatedPrincipal;
  comment?: string;
}): Promise<{
  ok: boolean;
  statusCode?: number;
  message: string;
  submission?: AdApprovalSubmission;
  appliedData?: Record<string, unknown>;
}> {
  if (!isAdminPublisherRole(params.reviewer.role)) {
    return {
      ok: false,
      statusCode: 403,
      message: "Only an Administrator account can approve and publish advertisements or banners.",
    };
  }

  const queue = await readQueue();
  const idx = queue.items.findIndex(
    (item) => item.id === params.id || item.submissionNumber === params.id
  );
  if (idx === -1) {
    return { ok: false, statusCode: 404, message: "Approval request not found." };
  }

  const target = queue.items[idx];
  if (target.status !== "PENDING_APPROVAL") {
    return {
      ok: false,
      statusCode: 400,
      message: `Submission is already ${target.status.toLowerCase()}.`,
    };
  }

  const appliedData = await applySubmissionPayload(target, params.reviewer.email);

  const updated: AdApprovalSubmission = {
    ...target,
    status: "APPROVED",
    reviewedByUserId: params.reviewer.userId ?? null,
    reviewedByEmail: params.reviewer.email,
    reviewedByName: params.reviewer.name || params.reviewer.email,
    reviewedAt: new Date().toISOString(),
    reviewComment: params.comment?.trim() || "Approved and published live by Administrator.",
  };

  const nextItems = queue.items.map((item, i) => (i === idx ? updated : item));
  await writeQueue({ items: nextItems });

  await createAuditLog({
    eventId: `EVT-ADAPP-${Date.now().toString(36).toUpperCase()}`,
    actorUserId: params.reviewer.userId ?? null,
    actorEmail: params.reviewer.email,
    actorRole: params.reviewer.role,
    action: "AD_PUBLISH_APPROVED",
    category: "MARKETING",
    status: "SUCCESS",
    severity: "INFO",
    details: `Administrator approved and published "${updated.title}" (${updated.submissionNumber}) submitted by ${updated.submittedByEmail}.`,
    metadata: {
      submissionId: updated.id,
      type: updated.type,
      reviewComment: updated.reviewComment,
    },
  }).catch(() => null);

  return {
    ok: true,
    message: `"${updated.title}" approved and published live.`,
    submission: updated,
    appliedData,
  };
}

export async function rejectAdApprovalSubmission(params: {
  id: string;
  reviewer: AuthenticatedPrincipal;
  comment?: string;
}): Promise<{
  ok: boolean;
  statusCode?: number;
  message: string;
  submission?: AdApprovalSubmission;
}> {
  if (!isAdminPublisherRole(params.reviewer.role)) {
    return {
      ok: false,
      statusCode: 403,
      message: "Only an Administrator account can reject advertisement submissions.",
    };
  }

  const queue = await readQueue();
  const idx = queue.items.findIndex(
    (item) => item.id === params.id || item.submissionNumber === params.id
  );
  if (idx === -1) {
    return { ok: false, statusCode: 404, message: "Approval request not found." };
  }

  const target = queue.items[idx];
  if (target.status !== "PENDING_APPROVAL") {
    return {
      ok: false,
      statusCode: 400,
      message: `Submission is already ${target.status.toLowerCase()}.`,
    };
  }

  const updated: AdApprovalSubmission = {
    ...target,
    status: "REJECTED",
    reviewedByUserId: params.reviewer.userId ?? null,
    reviewedByEmail: params.reviewer.email,
    reviewedByName: params.reviewer.name || params.reviewer.email,
    reviewedAt: new Date().toISOString(),
    reviewComment: params.comment?.trim() || "Rejected by Administrator review.",
  };

  const nextItems = queue.items.map((item, i) => (i === idx ? updated : item));
  await writeQueue({ items: nextItems });

  await createAuditLog({
    eventId: `EVT-ADREJ-${Date.now().toString(36).toUpperCase()}`,
    actorUserId: params.reviewer.userId ?? null,
    actorEmail: params.reviewer.email,
    actorRole: params.reviewer.role,
    action: "AD_PUBLISH_REJECTED",
    category: "MARKETING",
    status: "BLOCKED",
    severity: "INFO",
    details: `Administrator rejected "${updated.title}" (${updated.submissionNumber}): ${updated.reviewComment}`,
  }).catch(() => null);

  return {
    ok: true,
    message: `Submission "${updated.title}" rejected.`,
    submission: updated,
  };
}

export async function withdrawAdApprovalSubmission(params: {
  id: string;
  actor: AuthenticatedPrincipal;
}): Promise<{
  ok: boolean;
  statusCode?: number;
  message: string;
  submission?: AdApprovalSubmission;
}> {
  const queue = await readQueue();
  const idx = queue.items.findIndex(
    (item) => item.id === params.id || item.submissionNumber === params.id
  );
  if (idx === -1) {
    return { ok: false, statusCode: 404, message: "Submission not found." };
  }
  const target = queue.items[idx];
  const isOwner = target.submittedByEmail.toLowerCase() === params.actor.email.toLowerCase();
  if (!isOwner && !isAdminPublisherRole(params.actor.role)) {
    return {
      ok: false,
      statusCode: 403,
      message: "You can only withdraw your own pending submission.",
    };
  }
  if (target.status !== "PENDING_APPROVAL") {
    return {
      ok: false,
      statusCode: 400,
      message: "Only pending submissions can be withdrawn.",
    };
  }

  const updated: AdApprovalSubmission = {
    ...target,
    status: "WITHDRAWN",
    reviewedAt: new Date().toISOString(),
    reviewComment: "Withdrawn by submitter.",
  };
  await writeQueue({
    items: queue.items.map((item, i) => (i === idx ? updated : item)),
  });

  return {
    ok: true,
    message: "Pending submission withdrawn.",
    submission: updated,
  };
}
