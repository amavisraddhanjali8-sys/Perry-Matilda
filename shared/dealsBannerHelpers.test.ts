import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_DEALS_BANNER_CMS,
  clampDealsBannerAutoRotateMs,
  clampDealsBannerOverlayOpacity,
  deleteDealsBanner,
  getActiveDealsBanners,
  isSafeDealsBannerHref,
  isSafeDealsBannerMediaUrl,
  normalizeDealsBannerCms,
  normalizeDealsBannerItem,
  reorderDealsBanners,
  resolveDealsBannerTicketStyle,
  upsertDealsBanner,
} from "./dealsBannerHelpers.ts";

test("DEFAULT_DEALS_BANNER_CMS ships with multiple active ticket banners including video animation", () => {
  const active = getActiveDealsBanners(DEFAULT_DEALS_BANNER_CMS);
  assert.ok(active.length >= 3);
  assert.equal(active[0].voucherCode, "FURNISH30");
  assert.equal(active[0].mediaType, "video");
  assert.ok(active[0].videoUrl.endsWith(".mp4"));
});

test("URL and media sanitizers reject javascript:, data:, and protocol-relative URLs", () => {
  assert.equal(isSafeDealsBannerHref("/deals"), true);
  assert.equal(isSafeDealsBannerHref("https://example.com/sale"), true);
  assert.equal(isSafeDealsBannerHref("javascript:alert(1)"), false);
  assert.equal(isSafeDealsBannerHref("//evil.example/x"), false);

  assert.equal(isSafeDealsBannerMediaUrl("/uploads/clip.mp4"), true);
  assert.equal(isSafeDealsBannerMediaUrl("https://cdn.example.com/a.webm"), true);
  assert.equal(isSafeDealsBannerMediaUrl("javascript:evil()"), false);
  assert.equal(isSafeDealsBannerMediaUrl("data:text/html,<script>1</script>"), false);

  const normalized = normalizeDealsBannerItem({
    id: "custom-safe",
    ctaHref: "javascript:alert(1)",
    videoUrl: "data:video/mp4;base64,AAA",
    posterUrl: "vbscript:evil",
    voucherCode: "sale 50!!",
  });
  assert.equal(normalized.ctaHref, "/deals");
  assert.equal(normalized.videoUrl, "/assets/homeslider/showcase-architectural.mp4");
  assert.equal(normalized.posterUrl, "/assets/furnish/hero_furnish_teal_sofa_1796498688500.jpg");
  assert.equal(normalized.voucherCode, "SALE50");
});

test("CMS normalization clamps rotation interval, overlay opacity, and transition style", () => {
  assert.equal(clampDealsBannerAutoRotateMs(500), 3000);
  assert.equal(clampDealsBannerAutoRotateMs(999999), 20000);
  assert.equal(clampDealsBannerOverlayOpacity(0.05), 0.28);
  assert.equal(clampDealsBannerOverlayOpacity(1.8), 0.92);

  const cms = normalizeDealsBannerCms({
    autoRotateMs: 1200,
    transitionStyle: "invalid-transition" as never,
    banners: DEFAULT_DEALS_BANNER_CMS.banners,
  });
  assert.equal(cms.autoRotateMs, 3000);
  assert.equal(cms.transitionStyle, "curtain-wipe");
});

test("upsertDealsBanner, reorderDealsBanners, and deleteDealsBanner manage multiple admin banners cleanly", () => {
  const added = upsertDealsBanner(DEFAULT_DEALS_BANNER_CMS, {
    id: "banner-weekend-flash",
    stubLabel: "FLASH",
    discountDisplay: "45% OFF",
    headline: "Weekend Showroom Flash Pass",
    voucherCode: "WEEKEND45",
    palettePresetId: "lavender-sky",
    mediaType: "gradient",
  });
  assert.equal(added.banners.length, DEFAULT_DEALS_BANNER_CMS.banners.length + 1);
  assert.equal(added.banners[added.banners.length - 1].voucherCode, "WEEKEND45");

  const reordered = reorderDealsBanners(added, added.banners.length - 1, 0);
  assert.equal(reordered.banners[0].id, "banner-weekend-flash");

  const updated = upsertDealsBanner(reordered, {
    id: "banner-weekend-flash",
    discountDisplay: "50% OFF",
  });
  assert.equal(updated.banners[0].discountDisplay, "50% OFF");

  const ticketStyle = resolveDealsBannerTicketStyle(updated.banners[0]);
  assert.ok(ticketStyle.bodyBackground.includes("linear-gradient"));
  assert.ok(ticketStyle.stubBackground.includes("linear-gradient"));

  const afterDelete = deleteDealsBanner(updated, "banner-weekend-flash");
  assert.equal(afterDelete.banners.some((b) => b.id === "banner-weekend-flash"), false);
});
