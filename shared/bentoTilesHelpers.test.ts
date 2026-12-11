import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_BENTO_RADIUS,
  DEFAULT_BENTO_SECTION_CONFIG,
  getRadiusClasses,
  normalizeBentoMotionEffect,
  normalizeBentoRadius,
  normalizeBentoSectionConfig,
  normalizeBentoSlidingRibbon,
  normalizeBentoTileButton,
  sanitizeHexColor,
} from "./bentoTilesHelpers.ts";

describe("bentoTilesHelpers", () => {
  it("provides valid default bento section config and 4 default tiles", () => {
    const config = DEFAULT_BENTO_SECTION_CONFIG;
    assert.strictEqual(config.sectionTag, "CATEGORIES & COLLECTIONS");
    assert.strictEqual(config.sectionTitle, "Shop by Specialty Craft");
    assert.strictEqual(config.cornerRadius, DEFAULT_BENTO_RADIUS);
    assert.strictEqual(config.tiles.length, 4);

    const [sofas, chairs, loungeSuites, offer] = config.tiles;
    assert.strictEqual(sofas.title, "Sofas");
    assert.strictEqual(sofas.gridColSpan, 7);
    assert.strictEqual(chairs.title, "Chairs");
    assert.strictEqual(chairs.gridColSpan, 5);
    assert.strictEqual(loungeSuites.title, "Lounge Suites");
    assert.strictEqual(loungeSuites.gridColSpan, 7);
    assert.strictEqual(offer.title, "30% OFFER");
    assert.strictEqual(offer.isPromoAd, true);
    assert.strictEqual(offer.couponCode, "FURNISH30");
  });

  it("normalizes corner radius presets and returns corresponding Tailwind classes", () => {
    assert.strictEqual(normalizeBentoRadius("lg"), "lg");
    assert.strictEqual(normalizeBentoRadius("sm"), "sm");
    assert.strictEqual(normalizeBentoRadius("invalid"), "lg");

    const lgClasses = getRadiusClasses("lg");
    assert.strictEqual(lgClasses.container, "rounded-xl");
    assert.strictEqual(lgClasses.image, "rounded-lg");

    const smClasses = getRadiusClasses("sm");
    assert.strictEqual(smClasses.container, "rounded-md");
  });

  it("normalizes motion effect presets", () => {
    assert.strictEqual(normalizeBentoMotionEffect("float"), "float");
    assert.strictEqual(normalizeBentoMotionEffect("shimmer"), "shimmer");
    assert.strictEqual(normalizeBentoMotionEffect("pulse"), "pulse");
    assert.strictEqual(normalizeBentoMotionEffect("tilt"), "tilt");
    assert.strictEqual(normalizeBentoMotionEffect("unknown"), "none");
  });

  it("sanitizes hex and rgba colors", () => {
    assert.strictEqual(sanitizeHexColor("#f6f7f9"), "#f6f7f9");
    assert.strictEqual(sanitizeHexColor("rgba(0,0,0,0.5)"), "rgba(0,0,0,0.5)");
    assert.strictEqual(sanitizeHexColor("javascript:alert(1)", "#ffffff"), "#ffffff");
  });

  it("normalizes tile buttons and sliding ribbon configs safely", () => {
    const btn = normalizeBentoTileButton(
      { label: "Shop Now", url: "/shop?cat=chair", variant: "primary" },
      0
    );
    assert.ok(btn);
    assert.strictEqual(btn.label, "Shop Now");
    assert.strictEqual(btn.actionType, "link");

    const ribbon = normalizeBentoSlidingRibbon({
      enabled: true,
      text: "Flash Sale 20% Off",
      speedSec: 12,
      bgColor: "#00a68d",
    });
    assert.ok(ribbon);
    assert.strictEqual(ribbon.enabled, true);
    assert.strictEqual(ribbon.speedSec, 12);
  });

  it("normalizes full bento section config and keeps custom changes intact", () => {
    const custom = normalizeBentoSectionConfig({
      sectionTitle: "Customized Craft Collections",
      cornerRadius: "md",
      tiles: [
        {
          id: "tile-custom-1",
          tileKey: "special_ad",
          title: "Flash Architecture Event",
          isPromoAd: true,
          bgColor: "#1e293b",
          bgGradientEnd: "#0f172a",
          isGradient: true,
          textColor: "#ffffff",
          motionEffect: "shimmer",
          gridColSpan: 12,
          buttons: [
            {
              id: "btn-1",
              label: "Claim Voucher",
              url: "/request-quote",
              variant: "primary",
            },
          ],
        },
      ],
    });

    assert.strictEqual(custom.sectionTitle, "Customized Craft Collections");
    assert.strictEqual(custom.cornerRadius, "md");
    assert.strictEqual(custom.tiles.length, 1);
    assert.strictEqual(custom.tiles[0].title, "Flash Architecture Event");
    assert.strictEqual(custom.tiles[0].isPromoAd, true);
    assert.strictEqual(custom.tiles[0].motionEffect, "shimmer");
  });
});
