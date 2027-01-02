import test from "node:test";
import assert from "node:assert/strict";
import {
  ADMIN_ACCOUNT_SETTINGS_CARDS,
  CUSTOMER_HUB_CARDS,
  HUB_CARD_PALETTES,
  SUPPLIER_HUB_CARDS,
  filterHubCards,
  getHubPalette,
  searchHubCards,
} from "./hubCardConfig.ts";

test("Customer, Supplier, and Admin card lists have unique keys and concise labels", () => {
  for (const list of [
    CUSTOMER_HUB_CARDS,
    SUPPLIER_HUB_CARDS,
    ADMIN_ACCOUNT_SETTINGS_CARDS,
  ]) {
    assert.ok(list.length >= 8);
    const keys = new Set<string>();
    for (const card of list) {
      assert.ok(!keys.has(card.key), `Duplicate key: ${card.key}`);
      keys.add(card.key);
      assert.ok(card.line1.trim().length > 0 && card.line1.split(/\s+/).length <= 3);
      assert.ok(card.line2.trim().length > 0 && card.line2.split(/\s+/).length <= 3);
      assert.ok(card.cta.trim().length > 0 && card.cta.split(/\s+/).length <= 2);
      assert.ok(HUB_CARD_PALETTES[card.palette], `Unknown palette: ${card.palette}`);
    }
  }
});

test("filterHubCards filters accurately and returns all cards on 'all'", () => {
  assert.equal(filterHubCards(CUSTOMER_HUB_CARDS, "all").length, CUSTOMER_HUB_CARDS.length);
  const careCards = filterHubCards(CUSTOMER_HUB_CARDS, "care");
  assert.equal(careCards.length, 4);
  assert.ok(careCards.every((c) => c.category === "care"));

  const supplierCommercial = filterHubCards(SUPPLIER_HUB_CARDS, "commercial");
  assert.equal(supplierCommercial.length, 3);
  assert.ok(supplierCommercial.every((c) => c.category === "commercial"));

  const adminSecurity = filterHubCards(ADMIN_ACCOUNT_SETTINGS_CARDS, "security");
  assert.equal(adminSecurity.length, 3);
  assert.ok(adminSecurity.every((c) => c.category === "security"));
});

test("searchHubCards matches titles, keys, and keywords accurately", () => {
  const byKeyword = searchHubCards(CUSTOMER_HUB_CARDS, "all", "swatch");
  assert.equal(byKeyword.length, 1);
  assert.equal(byKeyword[0].key, "samples");

  const supplierRfq = searchHubCards(SUPPLIER_HUB_CARDS, "all", "boq");
  assert.equal(supplierRfq.length, 1);
  assert.equal(supplierRfq[0].key, "rfq");

  const combined = searchHubCards(SUPPLIER_HUB_CARDS, "procurement", "stock");
  assert.equal(combined.length, 1);
  assert.equal(combined[0].key, "stock-hold");

  const noMatch = searchHubCards(CUSTOMER_HUB_CARDS, "all", "xyznonexistent");
  assert.equal(noMatch.length, 0);
});

test("getHubPalette resolves valid dark/light contrast flags", () => {
  const light = getHubPalette("crisp-white");
  assert.equal(light.isDark, false);
  const dark = getHubPalette("coral-orange");
  assert.equal(dark.isDark, true);
});
