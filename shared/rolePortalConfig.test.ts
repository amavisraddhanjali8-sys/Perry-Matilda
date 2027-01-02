import test from "node:test";
import assert from "node:assert/strict";
import {
  getAuthorizedNavItemsForRole,
  getHeaderNavStructureForRole,
  getRolePortalMeta,
  isHomeModeAuthorizedForRole,
  isRouteAuthorizedForRole,
} from "./rolePortalConfig";

test("admin portal uses compact grouped navigation with zero overflow risk", () => {
  const { directItems, groups } = getHeaderNavStructureForRole("admin");
  assert.equal(directItems.length, 5);
  assert.equal(groups.length, 5);
  const allAuthorized = getAuthorizedNavItemsForRole("admin");
  assert.ok(allAuthorized.length >= 30);
  assert.equal(isRouteAuthorizedForRole("/AdminSecurity", "admin"), true);
  assert.equal(isRouteAuthorizedForRole("/AdminVault", "admin"), true);
  assert.equal(isRouteAuthorizedForRole("/PageAdsAdmin", "admin"), true);
  assert.equal(isHomeModeAuthorizedForRole("team", "admin"), true);
  assert.equal(isHomeModeAuthorizedForRole("register", "admin"), true);
});

test("product_manager portal restricts access to product, design, category, commerce, and approvals", () => {
  const meta = getRolePortalMeta("product_manager");
  assert.equal(meta.badgeLabel, "Product Manager");
  const { directItems, groups } = getHeaderNavStructureForRole("product_manager");
  assert.equal(groups.length, 0);
  assert.ok(directItems.some((i) => i.key === "designs"));
  assert.ok(directItems.some((i) => i.key === "add-design"));
  assert.ok(directItems.some((i) => i.key === "categories"));
  assert.ok(directItems.some((i) => i.key === "commerce"));
  assert.ok(directItems.some((i) => i.key === "approvals"));
  assert.equal(isRouteAuthorizedForRole("/ViewAllDesigns", "product_manager"), true);
  assert.equal(isRouteAuthorizedForRole("/DesignAdded", "product_manager"), true);
  assert.equal(isRouteAuthorizedForRole("/AdminCommerce", "product_manager"), true);
  assert.equal(isRouteAuthorizedForRole("/AdminSecurity", "product_manager"), false);
  assert.equal(isRouteAuthorizedForRole("/AdminVault", "product_manager"), false);
  assert.equal(isRouteAuthorizedForRole("/PageAdsAdmin", "product_manager"), false);
  assert.equal(isRouteAuthorizedForRole("/ManageAllAdmins", "product_manager"), false);
  assert.equal(isHomeModeAuthorizedForRole("team", "product_manager"), false);
  assert.equal(isHomeModeAuthorizedForRole("top-picks", "product_manager"), true);
});

test("catalogue_manager portal restricts access to categories, designs, projects, about, blogs, portals", () => {
  const meta = getRolePortalMeta("catalogue_manager");
  assert.equal(meta.badgeLabel, "Catalogue Manager");
  assert.equal(isRouteAuthorizedForRole("/ProductCategoriesAdmin", "catalogue_manager"), true);
  assert.equal(isRouteAuthorizedForRole("/ViewAllDesigns", "catalogue_manager"), true);
  assert.equal(isRouteAuthorizedForRole("/AddProjects", "catalogue_manager"), true);
  assert.equal(isRouteAuthorizedForRole("/EditVisionMission", "catalogue_manager"), true);
  assert.equal(isRouteAuthorizedForRole("/BlogsAdmin", "catalogue_manager"), true);
  assert.equal(isRouteAuthorizedForRole("/PortalsAdmin", "catalogue_manager"), true);
  assert.equal(isRouteAuthorizedForRole("/AdminFinance", "catalogue_manager"), false);
  assert.equal(isRouteAuthorizedForRole("/PageAdsAdmin", "catalogue_manager"), false);
  assert.equal(isRouteAuthorizedForRole("/AdminSecurity", "catalogue_manager"), false);
  assert.equal(isHomeModeAuthorizedForRole("slideshow", "catalogue_manager"), true);
  assert.equal(isHomeModeAuthorizedForRole("team", "catalogue_manager"), false);
});

test("advertising_manager portal restricts access to ads, seasonal, blogs, chatbot", () => {
  const meta = getRolePortalMeta("advertising_manager");
  assert.equal(meta.badgeLabel, "Advertising Manager");
  assert.equal(isRouteAuthorizedForRole("/PageAdsAdmin", "advertising_manager"), true);
  assert.equal(isRouteAuthorizedForRole("/AdminSeasonalEffects", "advertising_manager"), true);
  assert.equal(isRouteAuthorizedForRole("/BlogsAdmin", "advertising_manager"), true);
  assert.equal(isRouteAuthorizedForRole("/ChatbotAdmin", "advertising_manager"), true);
  assert.equal(isRouteAuthorizedForRole("/AdminCommerce", "advertising_manager"), false);
  assert.equal(isRouteAuthorizedForRole("/AdminFinance", "advertising_manager"), false);
  assert.equal(isRouteAuthorizedForRole("/ViewAllDesigns", "advertising_manager"), false);
  assert.equal(isRouteAuthorizedForRole("/AdminSecurity", "advertising_manager"), false);
  assert.equal(isHomeModeAuthorizedForRole("slideshow", "advertising_manager"), true);
  assert.equal(isHomeModeAuthorizedForRole("register", "advertising_manager"), false);
});

test("staff portal restricts access to orders, customers, service centre, feedback", () => {
  assert.equal(isRouteAuthorizedForRole("/OrdermanageAdmin", "staff"), true);
  assert.equal(isRouteAuthorizedForRole("/CustomerManager", "staff"), true);
  assert.equal(isRouteAuthorizedForRole("/AdminServiceCentre", "staff"), true);
  assert.equal(isRouteAuthorizedForRole("/AdminFeedback", "staff"), true);
  assert.equal(isRouteAuthorizedForRole("/AdminSecurity", "staff"), false);
  assert.equal(isRouteAuthorizedForRole("/PageAdsAdmin", "staff"), false);
});
