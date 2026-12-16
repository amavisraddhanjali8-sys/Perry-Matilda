import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import type http from "node:http";
import type { AddressInfo } from "node:net";
import { app } from "../server.ts";
import { createNotificationRecord, createUserAccount } from "../db/repositories.ts";
import { createEnterpriseOrder } from "../db/advancedCommerceRepositories.ts";
import { issueSignedToken } from "../utils/securityHelpers.ts";

let server: http.Server;
let baseUrl = "";
let adminToken = "";
let customerAToken = "";
let customerBToken = "";
let customerAId = 0;
let customerBId = 0;
let customerAEmail = "";

async function apiJson<T = Record<string, unknown>>(
  path: string,
  init: RequestInit & { token?: string } = {}
): Promise<{ status: number; body: T; text: string }> {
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
  return { status: res.status, body: parsed as T, text };
}

before(async () => {
  const uniq = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const adminUser = await createUserAccount({
    uid: `audit-admin-${uniq}`,
    email: `audit-admin-${uniq}@innovista.test`,
    name: "Audit Admin",
    role: "admin",
    isVerified: true,
    emailVerified: true,
  });
  customerAEmail = `audit-cust-a-${uniq}@innovista.test`;
  const customerA = await createUserAccount({
    uid: `audit-cust-a-${uniq}`,
    email: customerAEmail,
    name: "Nimal Perera",
    role: "customer",
    isVerified: true,
    emailVerified: true,
  });
  const customerB = await createUserAccount({
    uid: `audit-cust-b-${uniq}`,
    email: `audit-cust-b-${uniq}@innovista.test`,
    name: "Kasun Silva",
    role: "customer",
    isVerified: true,
    emailVerified: true,
  });
  customerAId = customerA.id;
  customerBId = customerB.id;

  adminToken = issueSignedToken(
    { sub: adminUser.id, uid: adminUser.uid, email: adminUser.email, role: "admin", tokenType: "access", mfaVerified: true },
    3600
  );
  customerAToken = issueSignedToken(
    { sub: customerA.id, uid: customerA.uid, email: customerA.email, role: "customer", tokenType: "access" },
    3600
  );
  customerBToken = issueSignedToken(
    { sub: customerB.id, uid: customerB.uid, email: customerB.email, role: "customer", tokenType: "access" },
    3600
  );

  await new Promise<void>((resolve) => {
    server = app.listen(0, "127.0.0.1", () => resolve());
  });
  const addr = server.address() as AddressInfo;
  baseUrl = `http://127.0.0.1:${addr.port}`;
});

after(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

test("Unified search, SEO audit, XML sitemap, and commerce sitemap succeed without crashing", async () => {
  const searchRes = await apiJson<{ query: string; products: unknown[]; data: { products: unknown[] } }>(
    "/api/v1/search?q=chair"
  );
  assert.equal(searchRes.status, 200);
  assert.equal(searchRes.body.query, "chair");
  assert.ok(Array.isArray(searchRes.body.products));
  assert.ok(searchRes.body.products.length > 0);
  assert.ok(Array.isArray(searchRes.body.data.products));

  const seoUnauth = await apiJson("/api/v1/seo/audit");
  assert.equal(seoUnauth.status, 401);

  const seoAdmin = await apiJson<{ indexedSummary: { chairAndSofaProducts: number } }>(
    "/api/v1/seo/audit",
    { token: adminToken }
  );
  assert.equal(seoAdmin.status, 200);
  assert.ok(seoAdmin.body.indexedSummary.chairAndSofaProducts > 0);

  const xmlRes = await apiJson("/sitemap.xml");
  assert.equal(xmlRes.status, 200);
  assert.ok(xmlRes.text.includes("<urlset"));
  assert.ok(xmlRes.text.includes("/product/"));

  const commerceMap = await apiJson<{ data: Array<{ loc: string }>; total: number }>(
    "/api/v1/commerce/sitemap"
  );
  assert.equal(commerceMap.status, 200);
  assert.ok(commerceMap.body.total > 8);
});

test("Protected admin inspection, governance, email analytics, and verification endpoints reject unauthorized callers", async () => {
  for (const endpoint of [
    "/api/v1/emails/analytics",
    "/api/v1/emails/templates",
    "/api/v1/emails/rules",
    "/api/v1/system/inspection",
    "/api/v1/governance/versions",
    "/api/v1/permissions/roles",
    "/api/v1/approvals/rules",
  ]) {
    const res = await apiJson(endpoint);
    assert.equal(res.status, 401, `${endpoint} should require authentication`);
  }

  const verifyFake = await apiJson("/api/v1/auth/verify", {
    method: "POST",
    body: JSON.stringify({ token: "definitely-not-a-real-token" }),
  });
  assert.equal(verifyFake.status, 400);

  const initUnauth = await apiJson("/api/v1/commerce/payments/initiate", {
    method: "POST",
    body: JSON.stringify({ amount: 5000, provider: "STRIPE" }),
  });
  assert.equal(initUnauth.status, 401);
});

test("Unsigned payment webhooks and unauthenticated payment callbacks are rejected with 401", async () => {
  const webhookRes = await apiJson("/api/v1/webhooks/payments/stripe", {
    method: "POST",
    body: JSON.stringify({
      eventId: `evt-${Date.now()}`,
      transactionReference: `txn-${Date.now()}`,
      orderNumber: "ORD-TEST-1",
      amount: 10000,
      status: "SUCCESS",
    }),
  });
  assert.equal(webhookRes.status, 401);

  const callbackRes = await apiJson("/api/v1/commerce/payments/callback", {
    method: "POST",
    body: JSON.stringify({
      provider: "STRIPE",
      eventId: `evt-cb-${Date.now()}`,
      transactionReference: `txn-cb-${Date.now()}`,
      orderNumber: "ORD-TEST-1",
      amount: 10000,
      signature: "unsigned_fake",
      status: "SUCCESS",
    }),
  });
  assert.equal(callbackRes.status, 401);
});

test("Brands CRUD validates URLs and persists entries", async () => {
  const listRes = await apiJson<{ data: unknown[] }>("/api/v1/brands");
  assert.equal(listRes.status, 200);
  assert.ok(Array.isArray(listRes.body.data));

  const badUrl = await apiJson("/api/v1/brands", {
    method: "POST",
    token: adminToken,
    body: JSON.stringify({ name: "Bad Brand", logoUrl: "javascript:alert(1)" }),
  });
  assert.ok(badUrl.status === 400 || badUrl.status === 403);

  const badScheme = await apiJson("/api/v1/brands", {
    method: "POST",
    token: adminToken,
    body: JSON.stringify({ name: "Bad Scheme", logoUrl: "ftp://example.com/logo.png" }),
  });
  assert.equal(badScheme.status, 400);

  const slug = `api-brand-${Date.now()}`;
  const created = await apiJson<{ data: { id: number; slug: string } }>("/api/v1/brands", {
    method: "POST",
    token: adminToken,
    body: JSON.stringify({ name: "Nordic Timber", slug, logoUrl: "/images/nordic.png" }),
  });
  assert.equal(created.status, 201);
  assert.equal(created.body.data.slug, slug);

  const deleted = await apiJson(`/api/v1/brands/${encodeURIComponent(slug)}`, {
    method: "DELETE",
    token: adminToken,
  });
  assert.equal(deleted.status, 200);
});

test("Wishlist, delivery slots, notification scoping, order tracking masking, and cart update work cleanly", async () => {
  const unauthWish = await apiJson("/api/v1/me/wishlist");
  assert.equal(unauthWish.status, 401);

  const addRes = await apiJson("/api/v1/me/wishlist", {
    method: "POST",
    token: customerAToken,
    body: JSON.stringify({ productId: "irul-chair", productTitle: "Irul Chair" }),
  });
  assert.equal(addRes.status, 201);

  const syncRes = await apiJson<{ productIds: string[] }>("/api/v1/me/wishlist", {
    method: "PUT",
    token: customerAToken,
    body: JSON.stringify({ productIds: ["irul-chair", "white-fabric-sofa"] }),
  });
  assert.equal(syncRes.status, 200);
  assert.equal(syncRes.body.productIds.length, 2);

  const delRes = await apiJson("/api/v1/me/wishlist/irul-chair", {
    method: "DELETE",
    token: customerAToken,
  });
  assert.equal(delRes.status, 200);

  const getWish = await apiJson<{ productIds: string[] }>("/api/v1/me/wishlist", {
    token: customerAToken,
  });
  assert.deepEqual(getWish.body.productIds, ["white-fabric-sofa"]);

  // Delivery slots persistence
  const slotRes = await apiJson<{ data: { reservationId: string } }>("/api/v1/delivery/slots", {
    method: "POST",
    token: customerAToken,
    body: JSON.stringify({ preferredDate: "2027-02-01", zone: "COLOMBO_METRO" }),
  });
  assert.equal(slotRes.status, 201);
  assert.ok(slotRes.body.data.reservationId);

  const mySlots = await apiJson<{ data: Array<{ reservationCode: string }> }>("/api/v1/me/delivery-slots", {
    token: customerAToken,
  });
  assert.equal(mySlots.status, 200);
  assert.ok(mySlots.body.data.some((s) => s.reservationCode === slotRes.body.data.reservationId));

  // Notification scoping
  await createNotificationRecord({
    title: "Private Alert A",
    body: "Only for customer A",
    category: "ORDER",
    userId: customerAId,
  });
  await createNotificationRecord({
    title: "Private Alert B",
    body: "Only for customer B",
    category: "ORDER",
    userId: customerBId,
  });
  const notifA = await apiJson<{ data: Array<{ Notifications_Title?: string; title?: string }> }>("/api/v1/me/notifications", {
    token: customerAToken,
  });
  assert.equal(notifA.status, 200);
  const titlesA = notifA.body.data.map((n) => n.Notifications_Title || n.title || "");
  assert.ok(titlesA.includes("Private Alert A"));
  assert.equal(titlesA.includes("Private Alert B"), false);

  const notifB = await apiJson<{ data: Array<{ Notifications_Title?: string; title?: string }> }>("/api/v1/me/notifications", {
    token: customerBToken,
  });
  assert.equal(notifB.status, 200);
  const titlesB = notifB.body.data.map((n) => n.Notifications_Title || n.title || "");
  assert.ok(titlesB.includes("Private Alert B"));
  assert.equal(titlesB.includes("Private Alert A"), false);

  // Order tracking masks PII for anonymous callers
  const order = await createEnterpriseOrder({
    orderType: "READY_STOCK",
    customerUserId: customerAId,
    customerName: "Nimal Perera",
    customerEmail: customerAEmail,
    customerPhone: "+94771234567",
    items: [{ productId: "irul-chair", productName: "Irul Chair", quantity: 1, unitPrice: 50000, subtotal: 50000 }],
    financials: {
      subtotal: 50000,
      discountTotal: 0,
      deliveryFee: 0,
      installationFee: 0,
      taxTotal: 0,
      totalOrderAmount: 50000,
      amountDueNow: 50000,
      balanceDueLater: 0,
    },
    paymentMethod: "CARD",
    shippingAddress: { address: "99 Secret Lane", city: "Kandy", country: "Sri Lanka" },
  });

  const anonTrack = await apiJson<{ data: { customerName: string; customerEmail?: string; shippingAddress: { address?: string; city?: string } } }>(
    `/api/v1/commerce/orders/track/${encodeURIComponent(order.orderNumber)}`
  );
  assert.equal(anonTrack.status, 200);
  assert.equal(anonTrack.body.data.customerName, "Nimal P.");
  assert.equal(anonTrack.body.data.customerEmail, undefined);
  assert.equal(anonTrack.body.data.shippingAddress.address, undefined);
  assert.equal(anonTrack.body.data.shippingAddress.city, "Kandy");

  const ownerTrack = await apiJson<{ data: { customerName: string; customerEmail?: string } }>(
    `/api/v1/commerce/orders/track/${encodeURIComponent(order.orderNumber)}`,
    { token: customerAToken }
  );
  assert.equal(ownerTrack.status, 200);
  assert.equal(ownerTrack.body.data.customerEmail, customerAEmail);

  // PATCH cart updates existing cart without duplicating
  const createCart = await apiJson<{ data: { id: string } }>("/api/v1/carts/items", {
    method: "POST",
    token: customerAToken,
    body: JSON.stringify({
      title: "Living Room Draft",
      items: [{ productId: "irul-chair", productName: "Irul Chair", quantity: 1, unitPrice: 50000 }],
    }),
  });
  assert.equal(createCart.status, 201);
  const cartId = createCart.body.data.id;

  const beforeCarts = await apiJson<{ data: unknown[] }>("/api/v1/carts", { token: customerAToken });
  const patchCart = await apiJson<{ data: { id: string; title: string } }>(`/api/v1/carts/items/${encodeURIComponent(cartId)}`, {
    method: "PATCH",
    token: customerAToken,
    body: JSON.stringify({ title: "Updated Living Room" }),
  });
  assert.equal(patchCart.status, 200);
  assert.equal(patchCart.body.data.id, cartId);
  assert.equal(patchCart.body.data.title, "Updated Living Room");

  const afterCarts = await apiJson<{ data: unknown[] }>("/api/v1/carts", { token: customerAToken });
  assert.equal(afterCarts.body.data.length, beforeCarts.body.data.length);
});
