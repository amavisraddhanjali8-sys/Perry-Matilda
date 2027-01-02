import test from "node:test";
import assert from "node:assert/strict";
import {
  CLIENT_PORTAL_FEATURES,
  SUPPLIER_PORTAL_FEATURES,
  buildPortalAuthUrl,
  canAccessAccountPortal,
  getPrimaryNavLinks,
  parsePortalKindFromSearch,
  resolveSelfRegistrationRole,
} from "./visitorAccessHelpers.ts";

test("visitors see Visitor Lounge and do not see separate Customers or Suppliers tabs", () => {
  const links = getPrimaryNavLinks(false, null);
  const labels = links.map((l) => l.label);
  assert.ok(labels.includes("Visitor Lounge"));
  assert.ok(!labels.includes("Customers"));
  assert.ok(!labels.includes("Suppliers"));
});

test("signed-in clients see Customers tab only (not Visitor Lounge or Suppliers)", () => {
  const links = getPrimaryNavLinks(true, "customer");
  const labels = links.map((l) => l.label);
  assert.ok(labels.includes("Customers"));
  assert.ok(!labels.includes("Suppliers"));
  assert.ok(!labels.includes("Visitor Lounge"));
});

test("signed-in suppliers see Suppliers tab only (not Visitor Lounge or Customers)", () => {
  const links = getPrimaryNavLinks(true, "vendor");
  const labels = links.map((l) => l.label);
  assert.ok(labels.includes("Suppliers"));
  assert.ok(!labels.includes("Customers"));
  assert.ok(!labels.includes("Visitor Lounge"));
});

test("admin and staff operators see both Customers and Suppliers tabs", () => {
  const adminLabels = getPrimaryNavLinks(true, "admin").map((l) => l.label);
  const staffLabels = getPrimaryNavLinks(true, "staff").map((l) => l.label);
  assert.ok(adminLabels.includes("Customers") && adminLabels.includes("Suppliers"));
  assert.ok(staffLabels.includes("Customers") && staffLabels.includes("Suppliers"));
});

test("canAccessAccountPortal enforces visitor blocking and role isolation while permitting operators", () => {
  assert.equal(canAccessAccountPortal("client", false, null), false);
  assert.equal(canAccessAccountPortal("supplier", false, null), false);

  assert.equal(canAccessAccountPortal("client", true, "customer"), true);
  assert.equal(canAccessAccountPortal("supplier", true, "customer"), false);

  assert.equal(canAccessAccountPortal("supplier", true, "vendor"), true);
  assert.equal(canAccessAccountPortal("client", true, "vendor"), false);

  assert.equal(canAccessAccountPortal("client", true, "admin"), true);
  assert.equal(canAccessAccountPortal("supplier", true, "admin"), true);
});

test("resolveSelfRegistrationRole strictly allowlists customer and vendor and blocks admin escalation", () => {
  assert.equal(resolveSelfRegistrationRole("client"), "customer");
  assert.equal(resolveSelfRegistrationRole("customer"), "customer");
  assert.equal(resolveSelfRegistrationRole("supplier"), "vendor");
  assert.equal(resolveSelfRegistrationRole("vendor"), "vendor");
  assert.equal(resolveSelfRegistrationRole("admin"), "customer");
  assert.equal(resolveSelfRegistrationRole("staff"), "customer");
  assert.equal(resolveSelfRegistrationRole(undefined), "customer");
});

test("portal auth URLs and search parser round-trip safely and reject open redirects", () => {
  const supplierSignup = buildPortalAuthUrl("supplier", "signup");
  assert.equal(supplierSignup, "/profile-login?portal=supplier&mode=signup&redirect=%2Fsuppliers");

  const clientLogin = buildPortalAuthUrl("client", "login", "//evil.example");
  assert.equal(clientLogin, "/profile-login?portal=client&mode=login&redirect=%2Fcustomers");

  assert.equal(parsePortalKindFromSearch("?portal=supplier&mode=login"), "supplier");
  assert.equal(parsePortalKindFromSearch("?choose=client"), "client");
  assert.equal(parsePortalKindFromSearch("?foo=bar"), null);
});

test("Visitor Lounge exposes concrete Client and Supplier feature lists with unique IDs", () => {
  assert.ok(CLIENT_PORTAL_FEATURES.length >= 6);
  assert.ok(SUPPLIER_PORTAL_FEATURES.length >= 6);
  const ids = [...CLIENT_PORTAL_FEATURES, ...SUPPLIER_PORTAL_FEATURES].map((f) => f.id);
  assert.equal(new Set(ids).size, ids.length);
});
