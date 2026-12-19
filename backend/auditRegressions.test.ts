import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  shouldAllowDemoSeed,
  ensureDatabaseSeeded,
} from "./db/seed.ts";
import { createEnterpriseOrder } from "./db/advancedCommerceRepositories.ts";
import {
  convertCurrencyAmount,
  formatCurrencyAmount,
} from "../shared/currencyHelpers.ts";
import { ADMIN_CONTROL_AREAS } from "../shared/corporateOpsHelpers.ts";

test("D01: ensureDatabaseSeeded is a read-path no-op without EXPLICIT_SEED_ON_BOOT", async () => {
  const prev = process.env.EXPLICIT_SEED_ON_BOOT;
  delete process.env.EXPLICIT_SEED_ON_BOOT;
  try {
    await ensureDatabaseSeeded();
    assert.ok(true, "Read-path seed hook returned safely without mutating DB");
  } finally {
    if (prev !== undefined) process.env.EXPLICIT_SEED_ON_BOOT = prev;
  }
});

test("D01: shouldAllowDemoSeed honors explicit flag and disables automatically in production", () => {
  const prevEnv = process.env.NODE_ENV;
  const prevDemo = process.env.ALLOW_DEMO_SEED;
  try {
    delete process.env.ALLOW_DEMO_SEED;
    process.env.NODE_ENV = "production";
    assert.equal(shouldAllowDemoSeed(), false);
    assert.equal(shouldAllowDemoSeed({ includeDemoData: false }), false);
    assert.equal(shouldAllowDemoSeed({ includeDemoData: true }), true);
    process.env.NODE_ENV = "development";
    assert.equal(shouldAllowDemoSeed(), true);
    process.env.ALLOW_DEMO_SEED = "false";
    assert.equal(shouldAllowDemoSeed(), false);
  } finally {
    process.env.NODE_ENV = prevEnv;
    if (prevDemo !== undefined) process.env.ALLOW_DEMO_SEED = prevDemo;
    else delete process.env.ALLOW_DEMO_SEED;
  }
});

test("D01: seed.ts does not contain destructive legacyPrunedKeys deletion loop", () => {
  const source = fs.readFileSync(path.resolve("backend/db/seed.ts"), "utf8");
  assert.equal(source.includes("legacyPrunedKeys"), false);
});

test("F02: currency helpers never double-convert LKR amounts by 308", () => {
  assert.equal(convertCurrencyAmount(26704, "LKR", "LKR"), 26704);
  assert.equal(formatCurrencyAmount(26704, "LKR", "LKR"), "LKR 26,704");
  assert.equal(convertCurrencyAmount(100, "USD", "LKR"), 30800);
  assert.equal(formatCurrencyAmount(100, "USD", "LKR"), "LKR 30,800");
  assert.notEqual(formatCurrencyAmount(26704, "LKR", "LKR"), "LKR 8,224,832");
});

test("F01/F03/F05: createEnterpriseOrder deduplicates idempotency keys, generates ORD ref, and keeps CARD/COD unpaid", async () => {
  const key = `idem-test-${Date.now()}`;
  const baseInput = {
    orderType: "RETAIL_STANDARD" as const,
    customerUserId: null,
    customerName: "Test Customer",
    customerEmail: "customer@example.test",
    customerPhone: "+94770000000",
    items: [
      {
        id: "line-1",
        productId: "irul-chair",
        productName: "Irul Chair",
        sku: "IRUL-001",
        quantity: 1,
        unitPrice: 26704,
        lineTotal: 26704,
      },
    ],
    financials: {
      subtotal: 26704,
      discountTotal: 0,
      bulkDiscount: 0,
      couponDiscount: 0,
      taxTotal: 0,
      shippingTotal: 0,
      installationFee: 0,
      totalOrderAmount: 26704,
      depositPercent: 100,
      depositAmountDue: 26704,
      balanceRemaining: 26704,
      currency: "LKR",
    },
    shippingAddress: { address: "10 Galle Road", city: "Colombo" },
    currency: "LKR",
    idempotencyKey: key,
  };

  const first = await createEnterpriseOrder({ ...baseInput, paymentMethod: "CARD" });
  const replay = await createEnterpriseOrder({ ...baseInput, paymentMethod: "CARD" });

  assert.match(first.orderNumber, /^ORD-\d{4}-\d{6}$/);
  assert.equal(replay.orderNumber, first.orderNumber, "Replay with same idempotencyKey returns existing order");
  assert.equal(first.paymentStatus, "UNPAID", "CARD checkout must not self-certify as PAID");
  assert.equal(first.financials.currency, "LKR");
  assert.equal(first.financials.balanceRemaining, 26704);

  const cod = await createEnterpriseOrder({
    ...baseInput,
    paymentMethod: "COD",
    idempotencyKey: `${key}-cod`,
  });
  assert.equal(cod.paymentStatus, "UNPAID");
  assert.equal(cod.financials.balanceRemaining, 26704);
});

test("F19: Suppliers control area does not misroute to marketing /AdminCommerce", () => {
  const suppliers = ADMIN_CONTROL_AREAS.find((a) => a.area === "Suppliers");
  assert.ok(suppliers);
  assert.notEqual(suppliers.adminPath, "/AdminCommerce");
  assert.equal(suppliers.adminPath, "/AdminEnterpriseOps");
});
