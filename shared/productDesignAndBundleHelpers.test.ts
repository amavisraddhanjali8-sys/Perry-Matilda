import test from "node:test";
import assert from "node:assert/strict";
import {
  canAccountDesignProduct,
  canAccountApproveDesign,
  computeBundleSavings,
  DEFAULT_APPROVAL_SETTINGS,
  type ApprovalDelegationSettings,
} from "./productDesignAndBundleHelpers.ts";

test("canAccountDesignProduct validates authorized creator roles", () => {
  assert.equal(canAccountDesignProduct("admin"), true);
  assert.equal(canAccountDesignProduct("designer"), true);
  assert.equal(canAccountDesignProduct("product_manager"), true);
  assert.equal(canAccountDesignProduct("vendor"), true);
  assert.equal(canAccountDesignProduct("staff"), true);
  assert.equal(canAccountDesignProduct("customer"), false);
  assert.equal(canAccountDesignProduct(null), false);
});

test("canAccountApproveDesign validates against delegation settings", () => {
  // Admin can always approve
  assert.equal(canAccountApproveDesign("admin", "any@test.com"), true);

  // In default settings, product_manager can approve
  assert.equal(canAccountApproveDesign("product_manager", "pm@test.com"), true);

  // Customer cannot approve
  assert.equal(canAccountApproveDesign("customer", "pm@test.com"), false);

  // When admin-only mode is active
  const adminOnlySettings: ApprovalDelegationSettings = {
    ...DEFAULT_APPROVAL_SETTINGS,
    delegationMode: "ADMIN_ONLY",
  };
  assert.equal(canAccountApproveDesign("product_manager", "pm@test.com", adminOnlySettings), false);
  assert.equal(canAccountApproveDesign("admin", "admin@test.com", adminOnlySettings), true);

  // When assigned-accounts mode is active
  const assignedSettings: ApprovalDelegationSettings = {
    ...DEFAULT_APPROVAL_SETTINGS,
    delegationMode: "ASSIGNED_ACCOUNTS",
    assignedAccounts: ["curator@innovista.lk"],
  };
  assert.equal(canAccountApproveDesign("staff", "curator@innovista.lk", assignedSettings), true);
  assert.equal(canAccountApproveDesign("staff", "other@innovista.lk", assignedSettings), false);
});

test("computeBundleSavings calculates accurate percentages", () => {
  const savings = computeBundleSavings({
    id: "bundle-1",
    title: "Chair & Ottoman",
    includedItems: ["Irul Chair", "Leather Ottoman"],
    originalBundlePrice: 200,
    bundlePrice: 150,
    conditionDescription: "Save 25% when ordered as suite",
    enabled: true,
  });
  assert.equal(savings.savingsAmount, 50);
  assert.equal(savings.savingsPercent, 25);
});
