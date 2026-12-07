import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_CURRENCY,
  normalizeCurrency,
  convertPrice,
  formatPrice,
  calculateDiscountPercent,
} from "./currencyHelpers.ts";

test("currencyHelpers - defaults to LKR and converts properly", () => {
  assert.equal(DEFAULT_CURRENCY, "LKR");
  assert.equal(normalizeCurrency(null), "LKR");
  assert.equal(normalizeCurrency("usd"), "USD");
  assert.equal(normalizeCurrency("unknown"), "LKR");

  // 100 USD at 308 LKR = 30,800 LKR
  const lkrPrice = convertPrice(100, "LKR", "USD");
  assert.equal(lkrPrice, 30800);

  // Formatting in LKR
  assert.equal(formatPrice(100, "LKR", "USD"), "LKR 30,800");

  // Formatting in USD
  assert.equal(formatPrice(100, "USD", "USD"), "$100.00");

  // Discount percentage calculation
  assert.equal(calculateDiscountPercent(102, 145), 30);
  assert.equal(calculateDiscountPercent(200, 200), 0);
  assert.equal(calculateDiscountPercent(150), 0);
});
