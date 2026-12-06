import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_TOP_RIBBON_CMS,
  normalizeTopRibbonCms,
  normalizeTopRibbonItem,
  sanitizeRibbonHref,
} from "./topRibbonHelpers.ts";
import { formatRoleLabel, isOperatorRole, normalizeUserRole } from "./roleHelpers.ts";

test("Top Ribbon helpers normalize defaults, speed clamps, hex colors, and hrefs", () => {
  const normalized = normalizeTopRibbonCms(DEFAULT_TOP_RIBBON_CMS);
  assert.equal(normalized.enabled, true);
  assert.equal(normalized.speedSeconds, 34);
  assert.ok(normalized.items.some((item) => item.category === "DELIVERY"));

  const clamped = normalizeTopRibbonCms({
    speedSeconds: 3,
    backgroundColor: "not-a-color",
    items: [
      {
        id: "custom-1",
        category: "DELIVERY",
        badge: "FREE SHIPPING",
        message: "Free delivery above $350",
        ctaLabel: "Shop",
        ctaUrl: "/#/shop",
        isActive: true,
        sortOrder: 0,
      },
    ],
  });

  assert.equal(clamped.speedSeconds, 12);
  assert.equal(clamped.backgroundColor, DEFAULT_TOP_RIBBON_CMS.backgroundColor);
  assert.equal(sanitizeRibbonHref(clamped.items[0].ctaUrl), "/shop");
  assert.equal(sanitizeRibbonHref("#/request-quote"), "/request-quote");

  const item = normalizeTopRibbonItem({ promoCode: " save25 ", category: "PROMOTION" }, 0);
  assert.equal(item.promoCode, "SAVE25");
});

test("Advertising Manager role is recognized as an operator role with normalized aliases", () => {
  assert.equal(normalizeUserRole("advertising_manager"), "advertising_manager");
  assert.equal(normalizeUserRole("ad_manager"), "advertising_manager");
  assert.equal(normalizeUserRole("ads_manager"), "advertising_manager");
  assert.equal(isOperatorRole("advertising_manager"), true);
  assert.equal(formatRoleLabel("advertising_manager"), "Advertising Manager");
});
