import test from "node:test";
import assert from "node:assert/strict";
import {
  approveAdApprovalSubmission,
  createPromoCard,
  deletePromoCard,
  listAdApprovalSubmissions,
  listPromoCards,
  queueAdApprovalSubmission,
  rejectAdApprovalSubmission,
  updatePromoCard,
  withdrawAdApprovalSubmission,
} from "./adApprovalService.ts";
import { getCmsDoc } from "../db/repositories.ts";
import { listAds, listCoupons, listPopups, listPromotions } from "../db/advancedCommerceRepositories.ts";
import { DEFAULT_TOP_RIBBON_CMS, type TopRibbonCmsPayload } from "../../shared/topRibbonHelpers.ts";
import { DEFAULT_PAGE_ADS_CMS, type PageAdsCmsPayload } from "../../shared/pageAdsHelpers.ts";
import { DEFAULT_BENTO_SECTION_CONFIG, type BentoSectionConfig } from "../../shared/bentoTilesHelpers.ts";
import { isAdminPublisherRole, isOperatorRole } from "../../shared/roleHelpers.ts";
import type { AuthenticatedPrincipal } from "../middleware/auth.ts";

const AD_MANAGER_ACTOR: AuthenticatedPrincipal = {
  userId: 101,
  uid: "ADV-001",
  email: "ads@innovistafabriconix.lk",
  name: "Advertising Manager",
  role: "advertising_manager",
  mfaVerified: true,
};

const PRODUCT_MANAGER_ACTOR: AuthenticatedPrincipal = {
  userId: 102,
  uid: "PM-001",
  email: "pm@innovistafabriconix.lk",
  name: "Product Manager",
  role: "product_manager",
  mfaVerified: true,
};

const ADMIN_ACTOR: AuthenticatedPrincipal = {
  userId: 1,
  uid: "EMP-001",
  email: "admin@innovistafabriconix.lk",
  name: "Root Administrator",
  role: "admin",
  mfaVerified: true,
};

test("role helpers enforce strict admin-only direct publishing while permitting operator access", () => {
  assert.equal(isAdminPublisherRole("admin"), true);
  assert.equal(isAdminPublisherRole("ADMIN"), true);
  assert.equal(isAdminPublisherRole("advertising_manager"), false);
  assert.equal(isAdminPublisherRole("product_manager"), false);
  assert.equal(isOperatorRole("advertising_manager"), true);
});

test("advertising manager top ribbon & speed updates queue for approval and go live only after admin approval", async () => {
  const beforeLive = await getCmsDoc<TopRibbonCmsPayload>("top_ribbon_cms", DEFAULT_TOP_RIBBON_CMS);
  const initialSpeed = beforeLive.speedSeconds;

  const submission = await queueAdApprovalSubmission({
    type: "TOP_RIBBON_UPDATE",
    title: "Top Ribbon Speed & Winter Sale Update",
    summary: "Speed 16s loop with 1 active item",
    payload: {
      ...beforeLive,
      enabled: true,
      speedSeconds: 16,
      items: [
        ...beforeLive.items,
        {
          id: "ribbon-test-winter",
          category: "PROMOTION",
          badge: "WINTER TEST",
          message: "15% Off Architectural Louvers",
          promoCode: "WINTER15",
          ctaLabel: "Explore",
          ctaUrl: "/products",
          isActive: true,
          sortOrder: beforeLive.items.length,
        },
      ],
    },
    actor: AD_MANAGER_ACTOR,
  });

  assert.equal(submission.status, "PENDING_APPROVAL");

  // Storefront live ribbon must NOT change before admin approval
  const stillLiveBeforeApproval = await getCmsDoc<TopRibbonCmsPayload>("top_ribbon_cms", DEFAULT_TOP_RIBBON_CMS);
  assert.equal(stillLiveBeforeApproval.speedSeconds, initialSpeed);
  assert.equal(
    stillLiveBeforeApproval.items.some((item) => item.id === "ribbon-test-winter"),
    false
  );

  // Advertising Manager cannot approve their own submission
  const forbiddenAttempt = await approveAdApprovalSubmission({
    id: submission.id,
    reviewer: AD_MANAGER_ACTOR,
  });
  assert.equal(forbiddenAttempt.ok, false);
  assert.equal(forbiddenAttempt.statusCode, 403);

  // Admin approves -> speed & item immediately become live
  const approved = await approveAdApprovalSubmission({
    id: submission.id,
    reviewer: ADMIN_ACTOR,
    comment: "Approved speed & seasonal banner",
  });
  assert.equal(approved.ok, true);
  assert.equal(approved.submission?.status, "APPROVED");

  const afterApprovalLive = await getCmsDoc<TopRibbonCmsPayload>("top_ribbon_cms", DEFAULT_TOP_RIBBON_CMS);
  assert.equal(afterApprovalLive.speedSeconds, 16);
  assert.equal(
    afterApprovalLive.items.some((item) => item.id === "ribbon-test-winter"),
    true
  );
});

test("advertising manager page banner slideshow, storefront banner, popup, and promotion requests go live only upon admin approval", async () => {
  const beforePages = await getCmsDoc<PageAdsCmsPayload>("page_ads_cms", DEFAULT_PAGE_ADS_CMS);
  const productsBefore = beforePages.pages.products;

  const pageAdSubmission = await queueAdApprovalSubmission({
    type: "PAGE_ADS_UPDATE",
    targetKey: "products",
    title: "Products Page Banner Slideshow",
    summary: "Updated Products banner slide",
    payload: {
      ...productsBefore,
      enabled: true,
      slideshowSpeedMs: 3500,
      ads: [
        ...productsBefore.ads,
        {
          id: "slide-test-approved",
          title: "Approved Architectural Louvers",
          image: "/assets/images/product_louvers_facade_1794551481931.jpg",
          linkUrl: "#/products",
          paused: false,
          buttons: [{ id: "btn-1", label: "Explore", url: "#/products" }],
        },
      ],
    },
    actor: AD_MANAGER_ACTOR,
  });

  const promoSubmission = await queueAdApprovalSubmission({
    type: "COMMERCE_PROMOTION_CREATE",
    title: "New Promotion: Spring Architectural Event",
    summary: "PERCENTAGE DISCOUNT · Value 12",
    payload: {
      title: "Spring Architectural Event",
      description: "12% off architectural contracts",
      promoType: "PERCENTAGE_DISCOUNT",
      discountValue: 12,
      priority: 5,
      allowStacking: true,
      isExclusive: false,
      startDate: new Date().toISOString(),
      endDate: new Date(Date.now() + 30 * 86400_000).toISOString(),
      isActive: true,
    },
    actor: AD_MANAGER_ACTOR,
  });

  const bannerSubmission = await queueAdApprovalSubmission({
    type: "COMMERCE_AD_CREATE",
    title: "New Storefront Banner: Bespoke Windows",
    summary: "Homepage banner",
    payload: {
      title: "Bespoke Windows",
      headline: "Bespoke Thermal Windows Live",
      subheadline: "Engineered in Sri Lanka",
      placement: "HOMEPAGE_BANNER",
      ctaText: "View Windows",
      ctaUrl: "/products",
      mediaUrl: "/assets/images/product_hero_showroom_1794551483943.jpg",
      mediaType: "IMAGE",
      isActive: true,
      priority: 9,
      startAt: new Date().toISOString(),
      endAt: new Date(Date.now() + 30 * 86400_000).toISOString(),
    },
    actor: AD_MANAGER_ACTOR,
  });

  const popupSubmission = await queueAdApprovalSubmission({
    type: "COMMERCE_POPUP_CREATE",
    title: "New Popup: Trade VIP",
    summary: "Homepage popup",
    payload: {
      title: "Trade VIP",
      headline: "Trade VIP Privilege",
      bodyText: "10% off custom orders",
      displayLocation: "HOMEPAGE_ONLY",
      triggerTiming: "DELAY_10S",
      customerSegment: "ALL",
      frequency: "ONCE_PER_SESSION",
      dismissalBehavior: "DISMISS_7D",
      actionButtonText: "Claim",
      actionUrl: "/shop",
      expiresAt: new Date(Date.now() + 30 * 86400_000).toISOString(),
      isActive: true,
    },
    actor: AD_MANAGER_ACTOR,
  });

  // Verify none of them are live before approval
  assert.equal(
    (await listPromotions(false)).some((p) => p.title === "Spring Architectural Event"),
    false
  );
  assert.equal(
    (await listAds()).some((a) => a.headline === "Bespoke Thermal Windows Live"),
    false
  );
  assert.equal(
    (await listPopups(false)).some((p) => p.headline === "Trade VIP Privilege"),
    false
  );

  // Admin approves all 4
  for (const sub of [pageAdSubmission, promoSubmission, bannerSubmission, popupSubmission]) {
    const res = await approveAdApprovalSubmission({ id: sub.id, reviewer: ADMIN_ACTOR });
    assert.equal(res.ok, true);
  }

  const afterPages = await getCmsDoc<PageAdsCmsPayload>("page_ads_cms", DEFAULT_PAGE_ADS_CMS);
  assert.equal(
    afterPages.pages.products.ads.some((s) => s.id === "slide-test-approved"),
    true
  );
  assert.equal(
    (await listPromotions(false)).some((p) => p.title === "Spring Architectural Event"),
    true
  );
  assert.equal(
    (await listAds()).some((a) => a.headline === "Bespoke Thermal Windows Live"),
    true
  );
  assert.equal(
    (await listPopups(false)).some((p) => p.headline === "Trade VIP Privilege"),
    true
  );
});

test("rejected and withdrawn submissions stay inactive and cannot be approved afterwards", async () => {
  const rejectedReq = await queueAdApprovalSubmission({
    type: "COMMERCE_AD_CREATE",
    title: "Unapproved Draft Ad",
    summary: "Should be rejected",
    payload: {
      title: "Unapproved Draft",
      headline: "Should Never Go Live",
      placement: "HOMEPAGE_BANNER",
      ctaText: "View",
      ctaUrl: "/shop",
      mediaUrl: "/assets/images/product_hero_showroom_1794551483943.jpg",
      mediaType: "IMAGE",
      isActive: true,
      priority: 1,
      startAt: new Date().toISOString(),
      endAt: new Date(Date.now() + 86400_000).toISOString(),
    },
    actor: AD_MANAGER_ACTOR,
  });

  const rej = await rejectAdApprovalSubmission({
    id: rejectedReq.id,
    reviewer: ADMIN_ACTOR,
    comment: "Off-brand headline",
  });
  assert.equal(rej.ok, true);
  assert.equal(rej.submission?.status, "REJECTED");
  assert.equal(
    (await listAds()).some((a) => a.headline === "Should Never Go Live"),
    false
  );

  const withdrawReq = await queueAdApprovalSubmission({
    type: "TOP_RIBBON_UPDATE",
    title: "Temporary Draft Ribbon",
    summary: "To be withdrawn",
    payload: { speedSeconds: 45 },
    actor: AD_MANAGER_ACTOR,
  });

  const withdrawn = await withdrawAdApprovalSubmission({
    id: withdrawReq.id,
    actor: AD_MANAGER_ACTOR,
  });
  assert.equal(withdrawn.ok, true);
  assert.equal(withdrawn.submission?.status, "WITHDRAWN");

  const queue = await listAdApprovalSubmissions({ status: "REJECTED" });
  assert.ok(queue.some((item) => item.id === rejectedReq.id));
});

test("bento craft tiles updates queue and go live upon admin approval", async () => {
  const currentBento = await getCmsDoc<BentoSectionConfig>(
    "bento_tiles_cms",
    DEFAULT_BENTO_SECTION_CONFIG
  );

  const submission = await queueAdApprovalSubmission({
    type: "BENTO_TILES_UPDATE",
    title: "Bento Craft Tiles & Showcase Ads Update",
    summary: "Updated corner radius to sm (6px) and added promotional ribbon",
    payload: {
      ...currentBento,
      cornerRadius: "sm",
      tiles: currentBento.tiles.map((t, idx) =>
        idx === 0
          ? {
              ...t,
              title: "Modern Architectural Tables",
              slidingRibbon: {
                enabled: true,
                text: "FLASH DEAL 20% OFF",
                speedSec: 15,
                bgColor: "#0e4b5d",
                textColor: "#ffffff",
                position: "top" as const,
              },
            }
          : t
      ),
    },
    actor: AD_MANAGER_ACTOR,
  });

  assert.equal(submission.status, "PENDING_APPROVAL");

  const res = await approveAdApprovalSubmission({
    id: submission.id,
    reviewer: ADMIN_ACTOR,
    comment: "Approved reduced corner radius and table ribbon",
  });
  assert.equal(res.ok, true);
  assert.equal(res.submission?.status, "APPROVED");

  const afterLive = await getCmsDoc<BentoSectionConfig>(
    "bento_tiles_cms",
    DEFAULT_BENTO_SECTION_CONFIG
  );
  assert.equal(afterLive.cornerRadius, "sm");
  assert.equal(afterLive.tiles[0].title, "Modern Architectural Tables");
  assert.equal(afterLive.tiles[0].slidingRibbon?.enabled, true);
});

test("product manager and advertising manager promo card and LKR coupon requests stay queued until admin approves", async () => {
  const pmPromoCard = await queueAdApprovalSubmission({
    type: "PROMO_CARD_CREATE",
    title: "New Promo Card: Teak Door Launch (AUTO-TEAK15)",
    summary: "AUTOMATIC · 15% OFF · Product-scoped",
    payload: {
      id: "promo-pm-teak-test",
      code: "AUTO-TEAK15",
      title: "Teak Door Launch Auto",
      description: "Automatic 15% off architectural doors",
      discountDisplay: "15%",
      discountSuffix: "AUTO OFF",
      ruleType: "ITEM",
      claimMode: "AUTOMATIC",
      discountType: "PERCENTAGE",
      discountValue: 15,
      minSpendLkr: 0,
      eligibleCategories: ["door"],
      eligibleProductIds: ["88"],
      badge: "PRODUCT AUTO",
      badgeType: "featured",
      isActive: true,
    },
    actor: PRODUCT_MANAGER_ACTOR,
  });

  const adsCoupon = await queueAdApprovalSubmission({
    type: "COMMERCE_COUPON_CREATE",
    title: "New LKR Coupon: COLOMBO25K",
    summary: "FIXED LKR 25,000 OFF · Min spend LKR 120,000",
    payload: {
      code: "COLOMBO25K",
      discountType: "FIXED",
      discountValueLkr: 25000,
      minOrderLkr: 120000,
      maxUses: 200,
      isActive: true,
    },
    actor: AD_MANAGER_ACTOR,
  });

  assert.equal(pmPromoCard.status, "PENDING_APPROVAL");
  assert.equal(adsCoupon.status, "PENDING_APPROVAL");

  // Neither promo card nor coupon is live prior to Admin approval
  assert.equal(
    (await listPromoCards(true)).some((p) => p.code === "AUTO-TEAK15"),
    false
  );
  assert.equal(
    (await listCoupons()).some((c) => c.code === "COLOMBO25K"),
    false
  );

  // Non-admin (product_manager) cannot self-approve
  const forbidden = await approveAdApprovalSubmission({
    id: pmPromoCard.id,
    reviewer: PRODUCT_MANAGER_ACTOR,
  });
  assert.equal(forbidden.ok, false);
  assert.equal(forbidden.statusCode, 403);

  // Admin approves both -> immediately live in promoCards and coupons store
  const approvedCard = await approveAdApprovalSubmission({
    id: pmPromoCard.id,
    reviewer: ADMIN_ACTOR,
    comment: "Approved product-scoped automatic LKR offer",
  });
  assert.equal(approvedCard.ok, true);

  const approvedCoupon = await approveAdApprovalSubmission({
    id: adsCoupon.id,
    reviewer: ADMIN_ACTOR,
    comment: "Approved LKR voucher",
  });
  assert.equal(approvedCoupon.ok, true);

  const liveCards = await listPromoCards(true);
  const createdCard = liveCards.find((p) => p.code === "AUTO-TEAK15");
  assert.ok(createdCard, "Approved promo card should be returned by listPromoCards(true)");
  assert.deepEqual(createdCard?.eligibleProductIds, ["88"]);
  assert.equal(
    (await listCoupons()).some((c) => c.code === "COLOMBO25K"),
    true
  );
});

test("promo card custom gradient palette persists across create and partial update", async () => {
  const created = await createPromoCard(
    {
      code: "GRAD-TEST-01",
      title: "Custom Gradient Ticket",
      claimMode: "CLAIMABLE",
      discountType: "PERCENTAGE",
      discountValue: 18,
      badgeType: "featured",
      palette: {
        stubStart: "#0E4B5D",
        stubEnd: "#08303C",
        bodyStart: "#0D7C8C",
        bodyVia: "#089E96",
        bodyEnd: "#10B981",
        angle: 125,
        pillTone: "#0E4B5D",
        inkColor: "#FFFFFF",
        actionColor: "#FFFFFF",
      },
    } as Parameters<typeof createPromoCard>[0],
    { role: "admin", email: ADMIN_ACTOR.email },
    { allowOverwrite: true }
  );

  assert.equal(created.palette.bodyStart, "#0D7C8C");
  assert.equal(created.palette.bodyVia, "#089E96");
  assert.equal(created.palette.angle, 125);

  // Editing title with the same badgeType must NOT wipe out the custom gradient
  const updatedTitleOnly = await updatePromoCard(created.id, {
    title: "Custom Gradient Ticket v2",
    badgeType: "featured",
  });
  assert.ok(updatedTitleOnly);
  assert.equal(updatedTitleOnly.palette.bodyStart, "#0D7C8C");
  assert.equal(updatedTitleOnly.palette.angle, 125);

  // Explicitly updating palette to a 2-stop gradient clears bodyVia
  const updatedPalette = await updatePromoCard(created.id, {
    palette: {
      ...updatedTitleOnly.palette,
      bodyStart: "#FF1E8E",
      bodyVia: "",
      bodyEnd: "#FF9F70",
      angle: 90,
      actionColor: "#0F172A",
    },
  });
  assert.ok(updatedPalette);
  assert.equal(updatedPalette.palette.bodyStart, "#FF1E8E");
  assert.equal(updatedPalette.palette.bodyVia, undefined);
  assert.equal(updatedPalette.palette.bodyEnd, "#FF9F70");
  assert.equal(updatedPalette.palette.angle, 90);

  await deletePromoCard(created.id);
});



