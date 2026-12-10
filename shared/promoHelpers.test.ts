import test from "node:test";
import assert from "node:assert/strict";
import {
  PROMO_OFFERS,
  evaluateCartPromotions,
  normalizePromoCode,
  normalizePromoOfferItem,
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

