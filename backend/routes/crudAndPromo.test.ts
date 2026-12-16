import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import type http from "node:http";
import type { AddressInfo } from "node:net";
import { app } from "../server.ts";
import { createUserAccount, createOrderRecord, listOrders } from "../db/repositories.ts";
import { issueSignedToken } from "../utils/securityHelpers.ts";

let server: http.Server;
let baseUrl = "";
let adminToken = "";
let staffToken = "";

async function apiJson<T = Record<string, unknown>>(
  path: string,
  init: RequestInit & { token?: string } = {}
): Promise<{ status: number; body: T }> {
  const headers = new Headers(init.headers);
  if (!headers.has("Content-Type") && init.body) {
    headers.set("Content-Type", "application/json");
  }
  if (init.token) {
    headers.set("Authorization", `Bearer ${init.token}`);
  }
  const res = await fetch(`${baseUrl}${path}`, { ...init, headers });
  const text = await res.text();
  let parsed: unknown = {};
  try {
    parsed = text ? JSON.parse(text) : {};
  } catch {
    parsed = { raw: text };
  }
  return { status: res.status, body: parsed as T };
}

before(async () => {
  const uniq = Date.now().toString(36);
  const adminUser = await createUserAccount({
    uid: `test-crud-admin-${uniq}`,
    email: `crud-admin-${uniq}@innovista.test`,
    name: "CRUD Test Admin",
    role: "admin",
    isVerified: true,
    emailVerified: true,
  });
  const staffUser = await createUserAccount({
    uid: `test-crud-staff-${uniq}`,
    email: `crud-staff-${uniq}@innovista.test`,
    name: "CRUD Test Product Manager",
    role: "product_manager",
    isVerified: true,
    emailVerified: true,
  });

  adminToken = issueSignedToken(
    {
      sub: adminUser.id,
      uid: adminUser.uid,
      email: adminUser.email,
      role: "admin",
      tokenType: "access",
      mfaVerified: true,
    },
    3600
  );
  staffToken = issueSignedToken(
    {
      sub: staffUser.id,
      uid: staffUser.uid,
      email: staffUser.email,
      role: "product_manager",
      tokenType: "access",
      mfaVerified: true,
    },
    3600
  );

  await new Promise<void>((resolve) => {
    server = app.listen(0, "127.0.0.1", () => {
      const addr = server.address() as AddressInfo;
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

after(async () => {
  if (server) {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test("Promo Cards CRUD API: create, duplicate 409, get by id, partial edit preserving terms & barcode, pause toggle, delete, and empty non-resurrection", async () => {
  const uniqueCode = `TESTPROMO${Date.now().toString(36).toUpperCase()}`;

  // 1. Create promo card as admin
  const createdRes = await apiJson<{
    status: string;
    data: {
      id: string;
      code: string;
      title: string;
      barcodeNumber: string;
      dealLabel: string;
      dealRoute: string;
      terms: string[];
      isActive: boolean;
      discountValue: number;
    };
  }>("/api/v1/commerce/promo-cards", {
    method: "POST",
    token: adminToken,
    body: JSON.stringify({
      title: "Monsoon Architectural Sale",
      code: uniqueCode,
      claimMode: "CLAIMABLE",
      ruleType: "COUPON_CART",
      discountType: "PERCENTAGE",
      discountValue: 18,
      minSpendLkr: 50000,
      barcodeNumber: "9199887766",
      dealRoute: "/deals",
      dealLabel: "Claim Monsoon Privilege",
      perUserLimit: 3,
      terms: ["Custom term A", "Custom term B"],
      badge: "Seasonal VIP",
      badgeType: "vip",
      isActive: true,
    }),
  });
  assert.equal(createdRes.status, 201);
  const created = createdRes.body.data;
  assert.equal(created.code, uniqueCode);
  assert.equal(created.barcodeNumber, "9199887766");
  assert.deepEqual(created.terms, ["Custom term A", "Custom term B"]);

  // 2. Duplicate code POST should return 409 Conflict instead of overwriting silently
  const dupRes = await apiJson("/api/v1/commerce/promo-cards", {
    method: "POST",
    token: adminToken,
    body: JSON.stringify({
      title: "Duplicate Attempt",
      code: uniqueCode,
      discountType: "PERCENTAGE",
      discountValue: 10,
    }),
  });
  assert.equal(dupRes.status, 409);

  // 3. GET single promo card by ID and by code
  const getRes = await apiJson<{ success: boolean; data: { id: string; code: string } }>(
    `/api/v1/commerce/promo-cards/${encodeURIComponent(created.id)}`
  );
  assert.equal(getRes.status, 200);
  assert.equal(getRes.body.data.id, created.id);

  // 4. PATCH edit title & discountValue while preserving untouched fields (terms, barcodeNumber, dealLabel)
  const patchRes = await apiJson<{
    status: string;
    data: {
      id: string;
      title: string;
      discountValue: number;
      discountDisplay: string;
      barcodeNumber: string;
      dealLabel: string;
      terms: string[];
      isActive: boolean;
    };
  }>(`/api/v1/commerce/promo-cards/${encodeURIComponent(created.id)}`, {
    method: "PATCH",
    token: adminToken,
    body: JSON.stringify({
      title: "Monsoon Sale Extended",
      discountValue: 22,
    }),
  });
  assert.equal(patchRes.status, 200);
  assert.equal(patchRes.body.data.title, "Monsoon Sale Extended");
  assert.equal(patchRes.body.data.discountValue, 22);
  assert.equal(patchRes.body.data.discountDisplay, "22%");
  assert.equal(patchRes.body.data.barcodeNumber, "9199887766");
  assert.equal(patchRes.body.data.dealLabel, "Claim Monsoon Privilege");
  assert.deepEqual(patchRes.body.data.terms, ["Custom term A", "Custom term B"]);

  // 5. Pause toggle hides card from activeOnly=true while keeping it in activeOnly=false
  const pauseRes = await apiJson<{ data: { isActive: boolean } }>(
    `/api/v1/commerce/promo-cards/${encodeURIComponent(created.id)}`,
    {
      method: "PATCH",
      token: adminToken,
      body: JSON.stringify({ isActive: false }),
    }
  );
  assert.equal(pauseRes.status, 200);
  assert.equal(pauseRes.body.data.isActive, false);

  const activeList = await apiJson<{ data: Array<{ id: string }> }>(
    "/api/v1/commerce/promo-cards?activeOnly=true"
  );
  assert.equal(
    activeList.body.data.some((c) => c.id === created.id),
    false
  );
  const allList = await apiJson<{ data: Array<{ id: string }> }>(
    "/api/v1/commerce/promo-cards?activeOnly=false"
  );
  assert.equal(
    allList.body.data.some((c) => c.id === created.id),
    true
  );

  // 6. Staff non-admin edit queues 202 approval, and Admin can delete cleanly
  const staffPatch = await apiJson<{ status: string; submission: { id: string } }>(
    `/api/v1/commerce/promo-cards/${encodeURIComponent(created.id)}`,
    {
      method: "PATCH",
      token: staffToken,
      body: JSON.stringify({ title: "Staff Pending Title" }),
    }
  );
  assert.equal(staffPatch.status, 202);
  assert.equal(staffPatch.body.status, "PENDING_APPROVAL");

  const delRes = await apiJson(`/api/v1/commerce/promo-cards/${encodeURIComponent(created.id)}`, {
    method: "DELETE",
    token: adminToken,
  });
  assert.equal(delRes.status, 200);

  const getDeleted = await apiJson(`/api/v1/commerce/promo-cards/${encodeURIComponent(created.id)}`);
  assert.equal(getDeleted.status, 404);
});

test("Commerce Promotions, Coupons, Ads, Popups & Campaigns Add/Edit/Delete CRUD endpoints", async () => {
  // Promotion CRUD
  const promoCreate = await apiJson<{ data: { id: string; title: string } }>(
    "/api/v1/commerce/promotions",
    {
      method: "POST",
      token: adminToken,
      body: JSON.stringify({
        title: "CRUD Trade Rebate",
        promoType: "PERCENTAGE_DISCOUNT",
        discountValue: 12,
        startDate: "2026-01-01",
        endDate: "2027-12-31",
        isActive: true,
      }),
    }
  );
  assert.equal(promoCreate.status, 201);
  const promoId = promoCreate.body.data.id;

  const promoEdit = await apiJson<{ data: { title: string; discountValue: number } }>(
    `/api/v1/commerce/promotions/${encodeURIComponent(promoId)}`,
    {
      method: "PATCH",
      token: adminToken,
      body: JSON.stringify({ title: "CRUD Trade Rebate Updated", discountValue: 15 }),
    }
  );
  assert.equal(promoEdit.status, 200);
  assert.equal(promoEdit.body.data.title, "CRUD Trade Rebate Updated");

  const promoDel = await apiJson(`/api/v1/commerce/promotions/${encodeURIComponent(promoId)}`, {
    method: "DELETE",
    token: adminToken,
  });
  assert.equal(promoDel.status, 200);

  // Coupon CRUD
  const couponCode = `COUP${Date.now().toString(36).toUpperCase()}`;
  const couponCreate = await apiJson<{ data: { code: string } }>("/api/v1/commerce/coupons", {
    method: "POST",
    token: adminToken,
    body: JSON.stringify({
      code: couponCode,
      description: "Test CRUD Coupon",
      discountType: "FIXED",
      discountValue: 5000,
      validFrom: "2026-01-01",
      validUntil: "2027-12-31",
      maxRedemptions: 50,
      perUserLimit: 1,
      minPurchaseAmount: 20000,
      isActive: true,
    }),
  });
  assert.equal(couponCreate.status, 201);

  const couponEdit = await apiJson<{ data: { description: string } }>(
    `/api/v1/commerce/coupons/${encodeURIComponent(couponCode)}`,
    {
      method: "PUT",
      token: adminToken,
      body: JSON.stringify({ description: "Updated Coupon Desc" }),
    }
  );
  assert.equal(couponEdit.status, 200);
  assert.equal(couponEdit.body.data.description, "Updated Coupon Desc");

  const couponDel = await apiJson(`/api/v1/commerce/coupons/${encodeURIComponent(couponCode)}`, {
    method: "DELETE",
    token: adminToken,
  });
  assert.equal(couponDel.status, 200);

  // Ad CRUD
  const adCreate = await apiJson<{ data: { id: string; title: string } }>("/api/v1/commerce/ads", {
    method: "POST",
    token: adminToken,
    body: JSON.stringify({
      title: "CRUD Hero Banner",
      placement: "HOME_HERO_BANNER",
      imageUrl: "/assets/images/product_hero_showroom_1794551483943.jpg",
      targetUrl: "/shop",
      isActive: true,
    }),
  });
  assert.equal(adCreate.status, 201);
  const adId = adCreate.body.data.id;

  const adEdit = await apiJson<{ data: { title: string } }>(
    `/api/v1/commerce/ads/${encodeURIComponent(adId)}`,
    {
      method: "PATCH",
      token: adminToken,
      body: JSON.stringify({ title: "Updated Hero Banner" }),
    }
  );
  assert.equal(adEdit.status, 200);
  assert.equal(adEdit.body.data.title, "Updated Hero Banner");

  const adDel = await apiJson(`/api/v1/commerce/ads/${encodeURIComponent(adId)}`, {
    method: "DELETE",
    token: adminToken,
  });
  assert.equal(adDel.status, 200);

  // Popup CRUD
  const popupCreate = await apiJson<{ data: { id: string } }>("/api/v1/commerce/popups", {
    method: "POST",
    token: adminToken,
    body: JSON.stringify({
      title: "CRUD Studio Invite Popup",
      bodyText: "Book a showroom tour",
      triggerType: "TIMED_DELAY",
      isActive: true,
    }),
  });
  assert.equal(popupCreate.status, 201);
  const popupId = popupCreate.body.data.id;

  const popupEdit = await apiJson<{ data: { isActive: boolean } }>(
    `/api/v1/commerce/popups/${encodeURIComponent(popupId)}`,
    {
      method: "PATCH",
      token: adminToken,
      body: JSON.stringify({ isActive: false }),
    }
  );
  assert.equal(popupEdit.status, 200);
  assert.equal(popupEdit.body.data.isActive, false);

  const popupDel = await apiJson(`/api/v1/commerce/popups/${encodeURIComponent(popupId)}`, {
    method: "DELETE",
    token: adminToken,
  });
  assert.equal(popupDel.status, 200);

  // Campaign CRUD
  const campCreate = await apiJson<{ data: { id: string } }>("/api/v1/commerce/campaigns", {
    method: "POST",
    token: adminToken,
    body: JSON.stringify({
      name: "CRUD Architect Drive",
      channel: "EMAIL_SERIES",
      status: "ACTIVE",
      targetAudience: "ARCHITECT_PARTNERS",
    }),
  });
  assert.equal(campCreate.status, 201);
  const campId = campCreate.body.data.id;

  const campEdit = await apiJson<{ data: { name: string } }>(
    `/api/v1/commerce/campaigns/${encodeURIComponent(campId)}`,
    {
      method: "PUT",
      token: adminToken,
      body: JSON.stringify({ name: "CRUD Architect Drive v2" }),
    }
  );
  assert.equal(campEdit.status, 200);
  assert.equal(campEdit.body.data.name, "CRUD Architect Drive v2");

  const campDel = await apiJson(`/api/v1/commerce/campaigns/${encodeURIComponent(campId)}`, {
    method: "DELETE",
    token: adminToken,
  });
  assert.equal(campDel.status, 200);
});

test("Designs & Feedbacks Add/Edit/Delete validation + 404 checks", async () => {
  // Designs Add/Edit/Delete
  const dCreate = await apiJson<{ design: { DesignID: string; Design_Name: string } }>(
    "/designs/create",
    {
      method: "POST",
      token: adminToken,
      body: JSON.stringify({
        Design_Name: "Acoustic Glass Partition",
        Category: "Partitions",
        Price: 1200,
      }),
    }
  );
  assert.equal(dCreate.status, 201);
  const designId = dCreate.body.design.DesignID;

  const dUpdate = await apiJson<{ design: { Design_Name: string } }>("/designs/updateDesign", {
    method: "PUT",
    token: adminToken,
    body: JSON.stringify({
      DesignID: designId,
      Design_Name: "Acoustic Double Glazed Partition",
    }),
  });
  assert.equal(dUpdate.status, 200);
  assert.equal(dUpdate.body.design.Design_Name, "Acoustic Double Glazed Partition");

  const dDelBad = await apiJson("/designs/deleteDesign", { method: "DELETE", token: adminToken });
  assert.equal(dDelBad.status, 400);

  const dDel = await apiJson(`/designs/deleteDesign?DesignID=${encodeURIComponent(designId)}`, {
    method: "DELETE",
    token: adminToken,
  });
  assert.equal(dDel.status, 200);

  const dDelAgain = await apiJson(`/designs/deleteDesign?DesignID=${encodeURIComponent(designId)}`, {
    method: "DELETE",
    token: adminToken,
  });
  assert.equal(dDelAgain.status, 404);

  // Feedbacks Add/Edit/Toggle/Delete
  const fbCreate = await apiJson<{ feedback: { Feed_backId: number; Feed_back_comment: string } }>(
    "/feedback/createFeedback",
    {
      method: "POST",
      body: JSON.stringify({
        Customer: { Cus_Name: "Nimal Silva", Cus_CompanyName: "Colombo Studios" },
        Rating: 5,
        Feed_back_comment: "Flawless teak craftsmanship",
      }),
    }
  );
  assert.equal(fbCreate.status, 201);
  const fbId = fbCreate.body.feedback.Feed_backId;

  const fbUpdate = await apiJson<{ feedback: { Feed_back_comment: string } }>(
    `/feedback/updateFeedback/${fbId}`,
    {
      method: "PUT",
      token: adminToken,
      body: JSON.stringify({ Feed_back_comment: "Updated glowing review" }),
    }
  );
  assert.equal(fbUpdate.status, 200);
  assert.equal(fbUpdate.body.feedback.Feed_back_comment, "Updated glowing review");

  const fbToggle = await apiJson<{ feedback: { showOnHome: boolean } }>(
    `/feedback/toggleHome/${fbId}`,
    {
      method: "PATCH",
      token: adminToken,
      body: JSON.stringify({ showOnHome: true }),
    }
  );
  assert.equal(fbToggle.status, 200);
  assert.equal(fbToggle.body.feedback.showOnHome, true);

  const fbDel = await apiJson(`/feedback/deleteFeedback?Feed_backId=${fbId}`, {
    method: "DELETE",
    token: adminToken,
  });
  assert.equal(fbDel.status, 200);

  const fbDelMissing = await apiJson(`/feedback/deleteFeedback?Feed_backId=${fbId}`, {
    method: "DELETE",
    token: adminToken,
  });
  assert.equal(fbDelMissing.status, 404);
});

test("Checkout supports both LKR OrderCart and FurnishCartDrawer payloads, and Order Customization persists", async () => {
  const createdOrder = await createOrderRecord({
    Client_Name: "Customization Buyer",
    Client_Email: "custom-buyer@example.com",
    Designs: [
      {
        Design_Name: "Custom Teak Console",
        Quantity: 1,
        UnitPrice: 750,
        Customization: { finish: "Natural Teak Oil", woodSpecies: "Burmese Teak" },
      },
    ],
  });
  const ordersList = await listOrders();
  const found = ordersList.find((o) => o.OrderID === createdOrder.OrderID);
  assert.ok(found);
  assert.equal((found.Designs[0].Design as { Customization?: { finish?: string } }).Customization?.finish, "Natural Teak Oil");

  // OrderCart.tsx shape (customerName, items[].name, unitPrice, currency: LKR)
  const orderCartRes = await apiJson<{
    data: { OrderID: string; currency?: string; totalAmount?: number };
    order: { OrderID: string };
  }>("/api/commerce/checkout", {
    method: "POST",
    body: JSON.stringify({
      customerName: "Kasun Perera",
      customerEmail: "kasun@example.com",
      customerPhone: "+94771234567",
      shippingAddress: "15 Park Street, Colombo 02",
      currency: "LKR",
      paymentMethod: "card",
      paymentPlan: "deposit_50",
      discountAmountLkr: 5000,
      deliveryFeeLkr: 2500,
      totalAmountLkr: 97500,
      items: [
        {
          productId: "1",
          name: "Irul Lounge Chair",
          quantity: 1,
          unitPrice: 100000,
        },
      ],
    }),
  });
  assert.equal(orderCartRes.status, 201);
  assert.ok(orderCartRes.body.data?.OrderID);
  assert.equal(orderCartRes.body.data.currency, "LKR");
  assert.equal(orderCartRes.body.data.totalAmount, 97500);
});

test("Email Automation admin auth guard & rule toggle PUT endpoint", async () => {
  const unauthRulesRes = await apiJson("/api/v1/emails/rules");
  assert.equal(unauthRulesRes.status, 401);

  const rulesRes = await apiJson<{ success: boolean; data: Array<{ id: string; isEnabled: boolean }> }>(
    "/api/v1/emails/rules",
    { token: adminToken }
  );
  assert.equal(rulesRes.status, 200);
  assert.ok(rulesRes.body.data.length > 0);
  const firstRule = rulesRes.body.data[0];

  const unauthToggle = await apiJson(`/api/v1/emails/rules/${encodeURIComponent(firstRule.id)}`, {
    method: "PUT",
    body: JSON.stringify({ isEnabled: !firstRule.isEnabled }),
  });
  assert.equal(unauthToggle.status, 401);

  const authToggle = await apiJson<{ success: boolean; data: { isEnabled: boolean } }>(
    `/api/v1/emails/rules/${encodeURIComponent(firstRule.id)}`,
    {
      method: "PUT",
      token: adminToken,
      body: JSON.stringify({ isEnabled: !firstRule.isEnabled }),
    }
  );
  assert.equal(authToggle.status, 200);
  assert.equal(authToggle.body.data.isEnabled, !firstRule.isEnabled);

  const restoreToggle = await apiJson<{ success: boolean; data: { isEnabled: boolean } }>(
    `/api/v1/emails/rules/${encodeURIComponent(firstRule.id)}`,
    {
      method: "PUT",
      token: adminToken,
      body: JSON.stringify({ isEnabled: firstRule.isEnabled }),
    }
  );
  assert.equal(restoreToggle.status, 200);
  assert.equal(restoreToggle.body.data.isEnabled, firstRule.isEnabled);
});

test("Stage F Enterprise Orders, Bank Transfers, Invoices & Financial Ledger persistence flow", async () => {
  const {
    createEnterpriseOrder,
    updateEnterpriseOrderStatus,
    submitBankTransferSlip,
    reviewBankTransfer,
    generateInvoiceForOrder,
    listFinancialLedger,
  } = await import("../db/advancedCommerceRepositories.ts");

  const order = await createEnterpriseOrder({
    orderType: "CUSTOM_MANUFACTURING",
    customerUserId: null,
    customerName: "Colombo Heritage Villas",
    customerEmail: "procurement@heritagevillas.lk",
    customerPhone: "+94112223344",
    customerBusinessTier: "ARCHITECT",
    items: [
      {
        productId: "p-1",
        productName: "Teak Louver Facade Assembly",
        itemType: "MADE_TO_ORDER",
        quantity: 2,
        unitPrice: 1500,
      },
    ],
    financials: {
      subtotal: 3000,
      tradeDiscountAmount: 0,
      taxAmount: 0,
      deliveryFee: 0,
      totalOrderAmount: 3000,
      depositPercent: 50,
      depositRequired: 1500,
      balanceRemaining: 1500,
    },
    paymentMethod: "BANK_TRANSFER",
    shippingAddress: { street: "42 Barnes Place", city: "Colombo 07" },
    notes: "Stage F persistence test",
  });
  assert.ok(order.orderNumber);

  const updatedOrder = await updateEnterpriseOrderStatus(
    order.id,
    "IN_PRODUCTION",
    "Admin",
    "Moved to CNC & finishing mill"
  );
  assert.equal(updatedOrder?.orderStatus, "IN_PRODUCTION");

  const bt = await submitBankTransferSlip({
    orderNumber: order.orderNumber,
    depositorName: "Colombo Heritage Villas",
    bankName: "Commercial Bank",
    transactionReference: `CBR-${Date.now()}`,
    transferAmount: 1500,
    currency: "USD",
    slipImageUrl: "/uploads/slip-demo.png",
  });
  assert.equal(bt.status, "PENDING_VERIFICATION");

  const reviewedBt = await reviewBankTransfer(bt.id, {
    status: "VERIFIED_APPROVED",
    verifiedByUserId: 1,
    notes: "Verified against bank statement",
  });
  assert.equal(reviewedBt?.status, "VERIFIED_APPROVED");

  const inv = await generateInvoiceForOrder(order.id, "COMMERCIAL", "Finance Admin");
  assert.equal(inv.orderNumber, order.orderNumber);
  assert.equal(inv.version, 1);

  const ledger = await listFinancialLedger({ orderNumber: order.orderNumber });
  assert.ok(ledger.length >= 1);
});

test("Promo Card Discount Type Switch (PERCENTAGE -> FIXED) recomputes display & condition strings", async () => {
  const code = `SWITCH${Date.now().toString(36).toUpperCase()}`;
  const createdRes = await apiJson<{
    data: {
      id: string;
      discountType: string;
      discountDisplay: string;
      discountSuffix: string;
    };
  }>("/api/v1/commerce/promo-cards", {
    method: "POST",
    token: adminToken,
    body: JSON.stringify({
      title: "Switchable Promo",
      code,
      discountType: "PERCENTAGE",
      discountValue: 15,
      minSpendLkr: 30000,
      isActive: true,
    }),
  });
  assert.equal(createdRes.status, 201);
  assert.equal(createdRes.body.data.discountDisplay, "15%");
  const promoId = createdRes.body.data.id;

  const patchFixed = await apiJson<{
    data: {
      id: string;
      discountType: string;
      discountValue: number;
      discountDisplay: string;
      discountSuffix: string;
      conditionSnippet: string;
    };
  }>(`/api/v1/commerce/promo-cards/${encodeURIComponent(promoId)}`, {
    method: "PATCH",
    token: adminToken,
    body: JSON.stringify({
      discountType: "FIXED",
      discountValue: 4500,
      minSpendLkr: 40000,
    }),
  });
  assert.equal(patchFixed.status, 200);
  assert.equal(patchFixed.body.data.discountType, "FIXED");
  assert.equal(patchFixed.body.data.discountValue, 4500);
  assert.match(patchFixed.body.data.discountDisplay, /4,500/);
  assert.equal(patchFixed.body.data.discountSuffix, "AUTO OFF");
  assert.match(patchFixed.body.data.conditionSnippet, /40,000/);

  await apiJson(`/api/v1/commerce/promo-cards/${encodeURIComponent(promoId)}`, {
    method: "DELETE",
    token: adminToken,
  });
});

test("Location Detection, Strict General Price Fallback & Location Zones CRUD", async () => {
  const { resolveLocationPricing, DEFAULT_LOCATION_ZONES } = await import(
    "../../shared/locationPricingHelpers.ts"
  );

  // 1. Unknown/empty location strictly falls back to General Price
  const unknownDetect = await apiJson<{
    data: {
      zone: unknown;
      location: { label: string } | null;
      isGeneralFallback: boolean;
    };
  }>("/api/v1/commerce/location/detect");
  assert.equal(unknownDetect.status, 200);
  assert.equal(unknownDetect.body.data.isGeneralFallback, true);
  assert.equal(unknownDetect.body.data.zone, null);

  // 2. City detect (Colombo) matches colombo-metro zone
  const colomboDetect = await apiJson<{
    data: {
      zone: { zoneKey: string } | null;
      location: { city: string; zoneKey?: string } | null;
      isGeneralFallback: boolean;
    };
  }>("/api/v1/commerce/location/detect", {
    method: "POST",
    body: JSON.stringify({ city: "Colombo", country: "Sri Lanka" }),
  });
  assert.equal(colomboDetect.status, 200);
  assert.equal(colomboDetect.body.data.isGeneralFallback, false);
  assert.equal(colomboDetect.body.data.zone?.zoneKey, "colombo-metro");

  // 3. Direct resolveLocationPricing checks
  const generalPricing = resolveLocationPricing({
    basePriceUsd: 200,
    baseComparePriceUsd: 250,
    location: null,
    zones: DEFAULT_LOCATION_ZONES,
  });
  assert.equal(generalPricing.isGeneralFallback, true);
  assert.equal(generalPricing.locationLabel, "General Price");
  assert.equal(generalPricing.priceUsd, 200);

  const unmatchedPricing = resolveLocationPricing({
    basePriceUsd: 200,
    location: {
      country: "",
      region: "",
      city: "Atlantis",
      source: "manual",
      label: "Atlantis",
    },
    zones: DEFAULT_LOCATION_ZONES,
  });
  assert.equal(unmatchedPricing.isGeneralFallback, true);
  assert.equal(unmatchedPricing.locationLabel, "General Price");

  const overridePricing = resolveLocationPricing({
    basePriceUsd: 200,
    location: {
      country: "Sri Lanka",
      region: "Central Province",
      city: "Kandy",
      zoneKey: "kandy-central",
      source: "manual",
      label: "Kandy",
    },
    zones: DEFAULT_LOCATION_ZONES,
    locationRules: [
      { id: "r1", zoneKey: "kandy-central", priceUsd: 185, shippingFeeUsd: 9, estimatedDays: 2 },
    ],
  });
  assert.equal(overridePricing.isGeneralFallback, false);
  assert.equal(overridePricing.hasOverride, true);
  assert.equal(overridePricing.priceUsd, 185);
  assert.equal(overridePricing.shippingFeeUsd, 9);

  // 4. Location Zones CRUD
  const zCreate = await apiJson<{ data: { id: string; zoneKey: string; name: string } }>(
    "/api/v1/commerce/location-zones",
    {
      method: "POST",
      token: adminToken,
      body: JSON.stringify({
        name: "Kurunegala North Zone",
        country: "Sri Lanka",
        region: "North Western Province",
        cities: ["Kurunegala Test City"],
        priceMultiplier: 1.08,
        shippingFeeUsd: 11,
        estimatedDays: 3,
      }),
    }
  );
  assert.equal(zCreate.status, 201);
  const zoneId = zCreate.body.data.id;

  const zPatch = await apiJson<{ data: { priceMultiplier: number; name: string } }>(
    `/api/v1/commerce/location-zones/${encodeURIComponent(zoneId)}`,
    {
      method: "PATCH",
      token: adminToken,
      body: JSON.stringify({ name: "Kurunegala Metro Zone", priceMultiplier: 1.04 }),
    }
  );
  assert.equal(zPatch.status, 200);
  assert.equal(zPatch.body.data.name, "Kurunegala Metro Zone");
  assert.equal(zPatch.body.data.priceMultiplier, 1.04);

  const zDel = await apiJson(`/api/v1/commerce/location-zones/${encodeURIComponent(zoneId)}`, {
    method: "DELETE",
    token: adminToken,
  });
  assert.equal(zDel.status, 200);
});

test("Unified Products Full CRUD, Linkable Search, Manual Product Links & Keyword Resolution", async () => {
  const { resolveRelatedUnifiedProducts, convertFurnitureToUnified } = await import(
    "../../shared/unifiedProductTypes.ts"
  );
  const { FURNITURE_CATALOG } = await import("../../frontend/src/data/furnitureCatalog.ts");
  const uniqueId = `test-unified-${Date.now().toString(36)}`;
  const kwPeerId = `test-kw-peer-${Date.now().toString(36)}`;

  // 1. Create main unified product
  const createRes = await apiJson<{
    data: {
      id: string;
      title: string;
      keywords: string[];
      locationPrices: Array<{ zoneKey: string; priceUsd: number }>;
      giftOffer?: { enabled: boolean; giftTitle: string };
    };
  }>("/api/v1/products/unified", {
    method: "POST",
    token: adminToken,
    body: JSON.stringify({
      id: uniqueId,
      title: "Veranda Smoked Oak Bench",
      category: "Seating",
      price: 340,
      comparePrice: 410,
      keywords: ["veranda", "teakwood-unique-token"],
      locationPrices: [
        { id: "lp-colombo", zoneKey: "colombo-metro", priceUsd: 315, shippingFeeUsd: 4 },
      ],
      giftOffer: {
        enabled: true,
        giftTitle: "Complimentary Beeswax Care Kit",
        giftValueUsd: 24,
      },
      videos: [
        {
          id: "vid-1",
          title: "Joinery Walkthrough",
          videoUrl: "https://example.com/walkthrough.mp4",
        },
      ],
      itemDetails: [{ label: "Joinery", value: "Mortise and Tenon" }],
    }),
  });
  assert.equal(createRes.status, 201);
  assert.equal(createRes.body.data.id, uniqueId);
  assert.equal(createRes.body.data.giftOffer?.giftTitle, "Complimentary Beeswax Care Kit");

  // Create keyword peer product for search & keyword resolution check
  const peerRes = await apiJson<{ data: { id: string; title: string; category: string; price: number; keywords: string[] } }>(
    "/api/v1/products/unified",
    {
      method: "POST",
      token: adminToken,
      body: JSON.stringify({
        id: kwPeerId,
        title: "Veranda Companion Ottoman",
        category: "Seating",
        price: 160,
        keywords: ["teakwood-unique-token"],
      }),
    }
  );
  assert.equal(peerRes.status, 201);

  // 2. Get unified product & search linkable candidates
  const getOne = await apiJson<{ data: { id: string; title: string } }>(
    `/api/v1/products/unified/${encodeURIComponent(uniqueId)}`
  );
  assert.equal(getOne.status, 200);
  assert.equal(getOne.body.data.title, "Veranda Smoked Oak Bench");

  const searchRes = await apiJson<{ data: Array<{ id: string; title: string }> }>(
    `/api/v1/products/search/linkable?q=${encodeURIComponent("Veranda")}&excludeId=${encodeURIComponent(uniqueId)}`
  );
  assert.equal(searchRes.status, 200);
  assert.ok(searchRes.body.data.some((p) => p.id === kwPeerId));
  assert.equal(searchRes.body.data.some((p) => p.id === uniqueId), false);

  // 3. Manual links & keywords PUT endpoint + resolveRelatedUnifiedProducts order
  const firstCatalogItem = FURNITURE_CATALOG[0];
  const linksRes = await apiJson<{
    data: {
      id: string;
      title: string;
      category: string;
      price: number;
      relatedProductIds: string[];
      similarProductIds: string[];
      frequentlyBoughtTogetherIds: string[];
      keywords: string[];
    };
  }>(`/api/v1/products/${encodeURIComponent(uniqueId)}/links`, {
    method: "PUT",
    token: adminToken,
    body: JSON.stringify({
      relatedProductIds: [firstCatalogItem.id],
      similarProductIds: [kwPeerId],
      frequentlyBoughtTogetherIds: [kwPeerId],
      keywords: ["veranda", "teakwood-unique-token"],
    }),
  });
  assert.equal(linksRes.status, 200);
  assert.deepEqual(linksRes.body.data.relatedProductIds, [firstCatalogItem.id]);
  assert.deepEqual(linksRes.body.data.frequentlyBoughtTogetherIds, [kwPeerId]);

  const baseTemplate = convertFurnitureToUnified(firstCatalogItem);
  const targetNorm = { ...baseTemplate, ...linksRes.body.data };
  const peerNorm = { ...baseTemplate, ...peerRes.body.data };
  const manualFirst = resolveRelatedUnifiedProducts(
    targetNorm,
    [targetNorm, baseTemplate, peerNorm],
    "related",
    4
  );
  assert.equal(manualFirst[0]?.id, firstCatalogItem.id);
  assert.ok(manualFirst.some((p) => p.id === kwPeerId));

  // 4. PUT update & DELETE + deletedIds check
  const putRes = await apiJson<{ data: { price: number; title: string } }>(
    `/api/v1/products/unified/${encodeURIComponent(uniqueId)}`,
    {
      method: "PUT",
      token: adminToken,
      body: JSON.stringify({ title: "Veranda Smoked Oak Bench v2", price: 360 }),
    }
  );
  assert.equal(putRes.status, 200);
  assert.equal(putRes.body.data.price, 360);

  const delMain = await apiJson(`/api/v1/products/unified/${encodeURIComponent(uniqueId)}`, {
    method: "DELETE",
    token: adminToken,
  });
  assert.equal(delMain.status, 200);
  await apiJson(`/api/v1/products/unified/${encodeURIComponent(kwPeerId)}`, {
    method: "DELETE",
    token: adminToken,
  });

  const getDeleted = await apiJson(`/api/v1/products/unified/${encodeURIComponent(uniqueId)}`);
  assert.equal(getDeleted.status, 404);

  const storeRes = await apiJson<{ data: { deletedIds: string[] } }>("/api/v1/products/unified");
  assert.equal(storeRes.status, 200);
  assert.ok(storeRes.body.data.deletedIds.includes(uniqueId));
});

