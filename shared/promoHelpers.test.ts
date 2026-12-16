import test from "node:test";
import assert from "node:assert/strict";
import {
  PROMO_GRADIENT_PRESETS,
  PROMO_OFFERS,
  evaluateCartPromotions,
  normalizePromoCode,
  normalizePromoOfferItem,
  normalizePromoPalette,
  resolvePromoTicketStyle,
  sanitizeHexColor,
} from "./promoHelpers.ts";

test("promoHelpers - separates automatic promotions and claimable vouchers in LKR", () => {
  const autoPromos = PROMO_OFFERS.filter((p) => p.claimMode === "AUTOMATIC");
  const claimablePromos = PROMO_OFFERS.filter((p) => p.claimMode === "CLAIMABLE");

  assert.ok(autoPromos.length >= 4, "Should include item, timeframe, account, and threshold automatic promos");
  assert.ok(claimablePromos.length >= 4, "Should include claimable wallet promo cards");
  assert.ok(PROMO_OFFERS.every((p) => !p.discountDisplay.includes("$")), "All promo displays should be in LKR, not dollars");
});

test("promoHelpers - evaluates automatic promotions (item, timeframe, account, threshold) without claiming", () => {
  const result = evaluateCartPromotions({
    cartItems: [
      { category: "chair", priceUsd: 220, quantity: 1 }, // 220 * 308 = 67,760 LKR
    ],
    claimedCodes: [],
    user: { id: 10, role: "architect", company: "Studio Arc" },
    now: new Date("2026-12-10T12:00:00Z"),
  });

  // 67,760 LKR triggers:
  // - AUTO-SEATING15 (15% on chair = 10,164 LKR)
  // - AUTO-FLASH12K (12,000 LKR on orders >= 60,000)
  // - AUTO-TRADE20 (20% for architect = 13,552 LKR)
  // - AUTO-FREESHIP (Free delivery on orders >= 45,000)
  assert.equal(result.subtotalLkr, 67760);
  assert.equal(result.freeDeliveryUnlocked, true);
  assert.equal(result.autoAppliedPromos.length, 4);
  assert.equal(result.autoDiscountLkr, 10164 + 12000 + 13552);
  assert.equal(result.activeClaimedPromo, null);
  assert.equal(result.claimedDiscountLkr, 0);
});

test("promoHelpers - applies claimable promo only after claimed into wallet", () => {
  const notClaimed = evaluateCartPromotions({
    cartItems: [{ category: "table", priceUsd: 200, quantity: 1 }], // 61,600 LKR
    claimedCodes: [],
    preferredCode: "FURNISH30",
    user: { id: 12, role: "customer" },
  });
  assert.equal(notClaimed.activeClaimedPromo, null);
  assert.equal(notClaimed.claimedDiscountLkr, 0);

  const claimed = evaluateCartPromotions({
    cartItems: [{ category: "table", priceUsd: 200, quantity: 1 }], // 61,600 LKR
    claimedCodes: ["FURNISH30"],
    preferredCode: "FURNISH30",
    user: { id: 12, role: "customer" },
  });
  // Auto timeframe (-12,000) brings remaining to 49,600; FURNISH30 is 30% of 49,600 = 14,880
  assert.equal(claimed.activeClaimedPromo?.offer.code, "FURNISH30");
  assert.equal(claimed.claimedDiscountLkr, 14880);
  assert.equal(claimed.totalPromoDiscountLkr, 12000 + 14880);
});

test("promoHelpers - normalizes legacy coupon aliases cleanly", () => {
  assert.equal(normalizePromoCode("fabric50"), "FABRIC15K");
  assert.equal(normalizePromoCode("suite120"), "SUITE36K");
});

test("promoHelpers - evaluates custom live promo cards targeting specific productIds and respects isActive", () => {
  const customOffers = [
    ...PROMO_OFFERS,
    normalizePromoOfferItem({
      id: "auto-custom-door-01",
      code: "AUTO-DOOR15",
      title: "Teak Pivot Door Launch Auto",
      description: "Automatic 15% off on Teak Pivot Door #42",
      ruleType: "ITEM",
      claimMode: "AUTOMATIC",
      discountType: "PERCENTAGE",
      discountValue: 15,
      minSpendLkr: 0,
      eligibleProductIds: ["42"],
      badge: "PRODUCT AUTO",
      badgeType: "featured",
      isActive: true,
    }),
    normalizePromoOfferItem({
      id: "claim-paused-vip",
      code: "PAUSED5K",
      title: "Paused VIP Voucher",
      description: "Inactive test card",
      ruleType: "WALLET_VOUCHER",
      claimMode: "CLAIMABLE",
      discountType: "FIXED",
      discountValue: 5000,
      minSpendLkr: 0,
      badge: "PAUSED",
      badgeType: "welcome",
      isActive: false,
    }),
  ];

  const result = evaluateCartPromotions({
    cartItems: [
      { productId: 42, category: "door", priceUsd: 100, quantity: 1 }, // 30,800 LKR
    ],
    claimedCodes: ["PAUSED5K"],
    preferredCode: "PAUSED5K",
    user: { id: 9, role: "customer" },
    offers: customOffers,
  });

  assert.equal(result.subtotalLkr, 30800);
  assert.ok(result.autoAppliedPromos.some((a) => a.offer.code === "AUTO-DOOR15"));
  assert.equal(result.autoDiscountLkr, Math.round(30800 * 0.15));
  assert.equal(result.activeClaimedPromo, null, "Inactive promo cards must not apply even if claimed");
});

test("promoHelpers - sanitizeHexColor validates 3/6-digit hex and blocks unsafe CSS strings", () => {
  assert.equal(sanitizeHexColor("#abc", "#000000"), "#AABBCC");
  assert.equal(sanitizeHexColor("0e4b5d", "#000000"), "#0E4B5D");
  assert.equal(sanitizeHexColor(" #FF1e8e ", "#000000"), "#FF1E8E");
  assert.equal(sanitizeHexColor("red; background:url(javascript:alert(1))", "#112233"), "#112233");
  assert.equal(sanitizeHexColor("expression(1)", "#112233"), "#112233");
  assert.equal(sanitizeHexColor(null, "#112233"), "#112233");
});

test("promoHelpers - upgrades legacy Tailwind palette strings and preserves custom 2/3-stop gradients", () => {
  assert.ok(PROMO_GRADIENT_PRESETS.length >= 8, "Should expose curated gradient presets");

  // Legacy seeded Tailwind string upgrades cleanly to enhanced preset
  const upgraded = normalizePromoPalette(
    {
      stubGradient: "from-[#D586E8] to-[#C074E0]",
      bodyGradient: "from-[#C8B2FF] via-[#A9C6FF] to-[#87C8FF]",
      accentGlow: "rgba(169, 198, 255, 0.45)",
      textColor: "text-white",
      pillTone: "#8B5CF6",
    },
    "featured"
  );
  assert.equal(upgraded.presetId, "lavender-sky");
  assert.equal(upgraded.bodyStart, "#A89BFA");
  assert.equal(upgraded.bodyVia, "#8EB5FC");
  assert.equal(upgraded.bodyEnd, "#68B4FA");

  // Custom legacy Tailwind hex string extracts exact hexes
  const extracted = normalizePromoPalette(
    {
      stubGradient: "from-[#112233] to-[#445566]",
      bodyGradient: "from-[#123456] to-[#654321]",
    },
    "bundle"
  );
  assert.equal(extracted.stubStart, "#112233");
  assert.equal(extracted.stubEnd, "#445566");
  assert.equal(extracted.bodyStart, "#123456");
  assert.equal(extracted.bodyVia, undefined);
  assert.equal(extracted.bodyEnd, "#654321");

  // Structured custom 2-stop gradient (bodyVia explicitly cleared) + clamped angle + popup match
  const custom = normalizePromoPalette(
    {
      stubStart: "#0f172a",
      stubEnd: "#334155",
      bodyStart: "#1e293b",
      bodyVia: "",
      bodyEnd: "#b45309",
      angle: 540,
      inkColor: "#ffffff",
      actionColor: "#ffffff",
      pillTone: "#fef08a",
    },
    "featured"
  );
  assert.equal(custom.angle, 360);
  assert.equal(custom.bodyVia, undefined);
  assert.equal(custom.bodyGradient, "from-[#1E293B] to-[#B45309]");

  const style = resolvePromoTicketStyle(custom, "featured");
  assert.equal(style.bodyBackground, "linear-gradient(360deg, #1E293B 0%, #B45309 100%)");
  assert.equal(style.stubBackground, "linear-gradient(180deg, #0F172A 0%, #334155 100%)");
  assert.equal(style.popupTopFill, "#1E293B");
  assert.equal(style.popupBackground, "linear-gradient(180deg, #1E293B 0%, #B45309 100%)");
  assert.equal(style.isLightAction, true);
  assert.notEqual(style.labelColor, "#FEF08A", "Very bright accent label should darken on white background");
});


