import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  computeCustomerMetrics,
  computeFeedbackMetrics,
  computeOrderMetrics,
  formatCurrencyLkr,
  getActiveAdminNavKey,
  getAdminBreadcrumb,
  isAdminPortalPath,
} from "./adminPortalHelpers.ts";

describe("adminPortalHelpers", () => {
  it("recognizes admin routes and keeps public routes isolated", () => {
    assert.equal(isAdminPortalPath("/admin-home"), true);
    assert.equal(isAdminPortalPath("/OrdermanageAdmin"), true);
    assert.equal(isAdminPortalPath("/EditVisionMission?tab=partners"), true);
    assert.equal(isAdminPortalPath("/DesignAdded"), true);
    assert.equal(isAdminPortalPath("/"), false);
    assert.equal(isAdminPortalPath("/about"), false);
    assert.equal(isAdminPortalPath("/admin-login"), false);
    assert.equal(isAdminPortalPath("/profile-login"), false);
  });

  it("maps sub-routes to the right top-bar navigation tab key", () => {
    assert.equal(getActiveAdminNavKey("/admin-home"), "overview");
    assert.equal(getActiveAdminNavKey("/ManageAllAdmins"), "overview");
    assert.equal(getActiveAdminNavKey("/DesignAdded"), "add-design");
    assert.equal(getActiveAdminNavKey("/ViewAllDesigns"), "designs");
    assert.equal(getActiveAdminNavKey("/ProductCategoriesAdmin"), "categories");
    assert.equal(getActiveAdminNavKey("/CustomerManager"), "customers");
    assert.equal(getActiveAdminNavKey("/OrdermanageAdmin"), "orders");
    assert.equal(getActiveAdminNavKey("/AddProjects"), "projects");
    assert.equal(getActiveAdminNavKey("/AdminFeedback"), "feedback");
    assert.equal(getActiveAdminNavKey("/EditVisionMission"), "about-cms");
    assert.equal(getActiveAdminNavKey("/PageAdsAdmin"), "ads");
    assert.equal(getActiveAdminNavKey("/BlogsAdmin"), "blogs");
    assert.equal(getActiveAdminNavKey("/AdminSecurity"), "security");
    assert.equal(isAdminPortalPath("/AdminSecurity"), true);
  });

  it("returns accurate breadcrumb metadata for admin pages", () => {
    const ordersMeta = getAdminBreadcrumb("/OrdermanageAdmin");
    assert.equal(ordersMeta.parent, "Sales");
    assert.equal(ordersMeta.current, "Orders");

    const catMeta = getAdminBreadcrumb("/ProductCategoriesAdmin");
    assert.equal(catMeta.parent, "Catalog");
    assert.equal(catMeta.current, "Categories");

    const cmsMeta = getAdminBreadcrumb("/EditVisionMission?tab=clients");
    assert.equal(cmsMeta.parent, "Catalog");
    assert.equal(cmsMeta.current, "About");

    const adsMeta = getAdminBreadcrumb("/PageAdsAdmin");
    assert.equal(adsMeta.parent, "Marketing");
    assert.equal(adsMeta.current, "Ads");

    const blogsMeta = getAdminBreadcrumb("/BlogsAdmin");
    assert.equal(blogsMeta.parent, "Catalog");
    assert.equal(blogsMeta.current, "Blogs");

    const securityMeta = getAdminBreadcrumb("/AdminSecurity");
    assert.equal(securityMeta.parent, "System");
    assert.equal(securityMeta.current, "Security");
  });

  it("computes order metrics accurately including reported total", () => {
    const metrics = computeOrderMetrics(
      [
        { Order_Status: "PENDING" },
        { Order_Status: "COMPLETED" },
        { Order_Status: "SEND" },
        { Order_Status: "VIEWORDER" },
        { Order_Status: "PENDING" },
      ],
      12
    );
    assert.deepEqual(metrics, {
      total: 12,
      pending: 2,
      send: 1,
      viewOrder: 1,
      completed: 1,
    });
  });

  it("computes customer verification and feedback rating metrics cleanly", () => {
    const cus = computeCustomerMetrics([
      { Verify_State: true },
      { Verify_State: false },
      { Verify_State: true },
    ]);
    assert.deepEqual(cus, { total: 3, verified: 2, unverified: 1 });

    const fb = computeFeedbackMetrics([{ Rating: 5 }, { Rating: 4 }]);
    assert.deepEqual(fb, { total: 2, averageRating: 4.5, fiveStarCount: 1 });

    assert.equal(formatCurrencyLkr(8500000), "RS. 8,500,000");
  });
});
