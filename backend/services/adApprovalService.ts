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
import type { AdRecord, PopupRecord } from "../../shared/commercePlatformHelpers.ts";
import { isAdminPublisherRole } from "../../shared/roleHelpers.ts";
import type { AuthenticatedPrincipal } from "../middleware/auth.ts";
import { createAuditLog, createNotificationRecord, getCmsDoc, setCmsDoc } from "../db/repositories.ts";
import {
  createAd,
  createPopup,
  deleteAd,
  deletePopup,
  updateAd,
  updatePopup,
} from "../db/advancedCommerceRepositories.ts";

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
