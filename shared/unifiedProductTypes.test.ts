import test from "node:test";
import assert from "node:assert/strict";
import {
  DEMO_1_FURNITURE_3D,
  getUnifiedProductById,
  listAllUnifiedProducts,
  convertFurnitureToUnified,
  convertDesignItemToUnified,
  isChairOrSofaProduct,
  canProductDirectCheckout,
  canProductRequestQuote,
  DEFAULT_SECTION_ORDER,
} from "./unifiedProductTypes.ts";
import {
  DEFAULT_CAMPAIGNS,
  resolveProductPromoHighlight,
} from "./commercePlatformHelpers.ts";
import { FURNITURE_CATALOG } from "../frontend/src/data/furnitureCatalog.ts";
import { DEFAULT_DESIGNS_CATALOG, normalizeDesignItem } from "./productCatalogHelpers.ts";

test("Unified Product Types - Canonical Demo 1 (Chair with finishes & 3D media)", () => {
  const p = DEMO_1_FURNITURE_3D;
  assert.equal(p.id, "irul-chair");
  assert.ok(p.title.includes("Irul"));
  assert.equal(p.primaryAction, "ADD_TO_BAG");
  assert.equal(canProductDirectCheckout(p), true);
  assert.equal(canProductRequestQuote(p), true);
  assert.ok(p.variants.length >= 3, "Irul chair has multiple finish variants");
  assert.ok(p.model3dUrl, "Irul chair includes 3D model engine path");
  assert.ok(p.bundleOffer, "Irul chair includes coordinated lounge bundle offer");
  assert.ok(p.warrantyYears >= 10, "Has 10-year warranty");
});

test("Unified Product Types - Only Chairs and Sofas exist in catalog & listing", () => {
  const all = listAllUnifiedProducts(FURNITURE_CATALOG, DEFAULT_DESIGNS_CATALOG);
  assert.ok(all.length > 0);
  for (const item of all) {
    assert.equal(
      isChairOrSofaProduct(item),
      true,
      `Expected ${item.id} (${item.category}) to be a chair or sofa`
    );
  }
  assert.equal(
    all.some((i) => i.id === "brass-pendant-lamp" || i.id === "a50-folding-door" || i.id === "halo-pedestal-table"),
    false,
    "Removed architectural, table, and lighting items must not appear"
  );
});

test("Unified Product Types - Direct checkout vs Request for Quotation rules", () => {
  const irul = getUnifiedProductById("irul-chair", FURNITURE_CATALOG, DEFAULT_DESIGNS_CATALOG);
  assert.equal(canProductDirectCheckout(irul), true);
  assert.equal(canProductRequestQuote(irul), true);

  const deepBlueSofa = getUnifiedProductById("deep-blue-sofa-set", FURNITURE_CATALOG, DEFAULT_DESIGNS_CATALOG);
  assert.equal(deepBlueSofa.id, "deep-blue-sofa-set");
  assert.equal(canProductDirectCheckout(deepBlueSofa), false);
  assert.equal(canProductRequestQuote(deepBlueSofa), true);
  assert.equal(deepBlueSofa.primaryAction, "REQUEST_QUOTE");
});

test("Unified Product Types - Campaign & Manual Promotional Highlight Color Resolution", () => {
  const irul = getUnifiedProductById("irul-chair", FURNITURE_CATALOG, DEFAULT_DESIGNS_CATALOG);
  const irulHighlight = resolveProductPromoHighlight(irul.id, irul, DEFAULT_CAMPAIGNS);
  assert.ok(irulHighlight, "Irul Chair should inherit active campaign highlight");
  assert.equal(irulHighlight.source, "campaign");
  assert.equal(irulHighlight.color, "#0d9488");

  const superSaleSofa = getUnifiedProductById("super-sale-sofa", FURNITURE_CATALOG, DEFAULT_DESIGNS_CATALOG);
  const sofaHighlight = resolveProductPromoHighlight(superSaleSofa.id, superSaleSofa, DEFAULT_CAMPAIGNS);
  assert.ok(sofaHighlight, "Super Sale Sofa should inherit active sofa campaign highlight");
  assert.equal(sofaHighlight.source, "campaign");
  assert.equal(sofaHighlight.color, "#e11d48");

  const seto = getUnifiedProductById("seto-chair", FURNITURE_CATALOG, DEFAULT_DESIGNS_CATALOG);
  const manualHighlight = resolveProductPromoHighlight(seto.id, seto, DEFAULT_CAMPAIGNS);
  assert.ok(manualHighlight, "Seto Chair should show manual highlight");
  assert.equal(manualHighlight.source, "manual");
  assert.equal(manualHighlight.color, "#d97706");
});

test("Unified Product Types - Fallback & ID Resolution", () => {
  const resolvedDemo1 = getUnifiedProductById("irul-chair", FURNITURE_CATALOG, DEFAULT_DESIGNS_CATALOG);
  assert.equal(resolvedDemo1.id, "irul-chair");

  // Removed non-chair/sofa IDs fall back cleanly to Irul Chair
  const fallbackRemoved = getUnifiedProductById("a50-folding-door", FURNITURE_CATALOG, DEFAULT_DESIGNS_CATALOG);
  assert.equal(fallbackRemoved.id, "irul-chair");

  // Resolves any chair/sofa catalog item
  const malik = getUnifiedProductById("malik-chair", FURNITURE_CATALOG, DEFAULT_DESIGNS_CATALOG);
  assert.equal(malik.id, "malik-chair");
  assert.ok(malik.title.includes("Malik"));

  assert.equal(DEFAULT_SECTION_ORDER.length, 10);
});

test("Unified Product Types - Converters preserve catalog integrity", () => {
  const furn = FURNITURE_CATALOG[0];
  const unifiedFurn = convertFurnitureToUnified(furn);
  assert.equal(unifiedFurn.id, furn.id);
  assert.equal(unifiedFurn.title, furn.name);
  assert.equal(unifiedFurn.price, furn.price);
  assert.ok(unifiedFurn.variants.length > 0);

  const des = normalizeDesignItem({
    DesignID: 101,
    Design_Name: "Custom Lounge Chair",
    Categories: ["Chairs"],
    Design_Image: ["/assets/furnish/furnish_irul_chair_1796498690100.jpg"],
  });
  const unifiedDes = convertDesignItemToUnified(des);
  assert.equal(unifiedDes.id, String(des.DesignID));
  assert.equal(unifiedDes.title, des.Design_Name);
});
