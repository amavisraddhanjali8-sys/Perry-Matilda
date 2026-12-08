import test from "node:test";
import assert from "node:assert/strict";
import {
  DEMO_1_FURNITURE_3D,
  DEMO_2_ACCESSORY_VOUCHER,
  DEMO_3_CUSTOM_QUOTE_DOOR,
  getUnifiedProductById,
  convertFurnitureToUnified,
  convertDesignItemToUnified,
  DEFAULT_SECTION_ORDER,
} from "./unifiedProductTypes.ts";
import { FURNITURE_CATALOG } from "../frontend/src/data/furnitureCatalog.ts";
import { DEFAULT_DESIGNS_CATALOG } from "./productCatalogHelpers.ts";

test("Unified Product Types - Canonical Demo 1 (Furniture with finishes & 3D media)", () => {
  const p = DEMO_1_FURNITURE_3D;
  assert.equal(p.id, "irul-chair");
  assert.ok(p.title.includes("Irul"));
  assert.equal(p.primaryAction, "ADD_TO_BAG");
  assert.ok(p.variants.length >= 3, "Irul chair has multiple finish variants");
  assert.ok(p.model3dUrl, "Irul chair includes 3D model engine path");
  assert.ok(p.bundleOffer, "Irul chair includes coordinated lounge bundle offer");
  assert.ok(p.warrantyYears >= 10, "Has 10-year warranty");
});

test("Unified Product Types - Canonical Demo 2 (Small accessory with voucher)", () => {
  const p = DEMO_2_ACCESSORY_VOUCHER;
  assert.equal(p.id, "brass-pendant-lamp");
  assert.ok(p.title.includes("Pendant Lamp"));
  assert.equal(p.primaryAction, "ADD_TO_BAG");
  assert.ok(p.vouchers && p.vouchers.length > 0, "Includes claimable instant voucher");
  assert.equal(p.vouchers[0].code, "LIGHTING15");
  assert.ok(p.stock > 10, "In stock for immediate dispatch");
});

test("Unified Product Types - Canonical Demo 3 (Made-to-order custom dimensions & quote)", () => {
  const p = DEMO_3_CUSTOM_QUOTE_DOOR;
  assert.equal(p.id, "a50-folding-door");
  assert.ok(p.title.includes("A50"));
  assert.equal(p.primaryAction, "REQUEST_QUOTE");
  assert.ok(p.customDimensions?.enabled, "Custom dimensions calculator enabled");
  assert.ok(p.wholesale?.enabled, "Wholesale pricing tiers enabled");
  assert.ok(p.featureTable, "Includes engineering specification table");
  assert.ok(p.performance, "Includes performance ratings");
});

test("Unified Product Types - Fallback & ID Resolution", () => {
  const resolvedDemo1 = getUnifiedProductById("irul-chair", FURNITURE_CATALOG, DEFAULT_DESIGNS_CATALOG);
  assert.equal(resolvedDemo1.id, "irul-chair");

  const resolvedDemo2 = getUnifiedProductById("brass-pendant-lamp", FURNITURE_CATALOG, DEFAULT_DESIGNS_CATALOG);
  assert.equal(resolvedDemo2.id, "brass-pendant-lamp");

  const resolvedDemo3 = getUnifiedProductById("a50-folding-door", FURNITURE_CATALOG, DEFAULT_DESIGNS_CATALOG);
  assert.equal(resolvedDemo3.id, "a50-folding-door");

  // Should gracefully resolve any catalog item from existing furniture list
  const malik = getUnifiedProductById("malik-chair", FURNITURE_CATALOG, DEFAULT_DESIGNS_CATALOG);
  assert.equal(malik.id, "malik-chair");
  assert.ok(malik.title.includes("Malik"));

  // Default section order contains all 10 standard sections
  assert.equal(DEFAULT_SECTION_ORDER.length, 10);
});

test("Unified Product Types - Converters preserve catalog integrity", () => {
  const furn = FURNITURE_CATALOG[0];
  const unifiedFurn = convertFurnitureToUnified(furn);
  assert.equal(unifiedFurn.id, furn.id);
  assert.equal(unifiedFurn.title, furn.name);
  assert.equal(unifiedFurn.price, furn.price);
  assert.ok(unifiedFurn.variants.length > 0);

  const des = DEFAULT_DESIGNS_CATALOG[0];
  const unifiedDes = convertDesignItemToUnified(des);
  assert.equal(unifiedDes.id, String(des.DesignID));
  assert.equal(unifiedDes.title, des.Design_Name);
});
