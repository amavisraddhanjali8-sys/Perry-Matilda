import test from "node:test";
import assert from "node:assert/strict";
import {
  DEMO_1_FURNITURE_3D,
  getUnifiedProductById,
  resolveUnifiedProductById,
  listAllUnifiedProducts,
  convertFurnitureToUnified,
  convertDesignItemToUnified,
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

test("Unified Product Types - F14 catalog listing includes all active categories without seating-only filter", () => {
  const nonSeatingDesign = normalizeDesignItem({
    DesignID: 9901,
    Design_Name: "A50 Folding Door",
    Categories: ["Doors"],
    Design_Image: ["/assets/products/door.jpg"],
  });
  const all = listAllUnifiedProducts(FURNITURE_CATALOG, [...DEFAULT_DESIGNS_CATALOG, nonSeatingDesign]);
  assert.ok(all.length > 0);
  assert.equal(
    all.some((i) => i.id === "9901" || i.title === "A50 Folding Door"),
    true,
    "Non-seating design items must be included in unified product listing"
  );
});

test("Unified Product Types - Direct checkout vs Request for Quotation rules", () => {
  const irul = getUnifiedProductById("irul-chair", FURNITURE_CATALOG, DEFAULT_DESIGNS_CATALOG);
  assert.ok(irul);
  assert.equal(canProductDirectCheckout(irul), true);
  assert.equal(canProductRequestQuote(irul), true);

  const deepBlueSofa = getUnifiedProductById("deep-blue-sofa-set", FURNITURE_CATALOG, DEFAULT_DESIGNS_CATALOG);
  assert.ok(deepBlueSofa);
  assert.equal(deepBlueSofa.id, "deep-blue-sofa-set");
  assert.equal(canProductDirectCheckout(deepBlueSofa), false);
  assert.equal(canProductRequestQuote(deepBlueSofa), true);
  assert.equal(deepBlueSofa.primaryAction, "REQUEST_QUOTE");
});

test("Unified Product Types - Campaign & Manual Promotional Highlight Color Resolution", () => {
  const irul = getUnifiedProductById("irul-chair", FURNITURE_CATALOG, DEFAULT_DESIGNS_CATALOG);
  assert.ok(irul);
  const irulHighlight = resolveProductPromoHighlight(irul.id, irul, DEFAULT_CAMPAIGNS);
  assert.ok(irulHighlight, "Irul Chair should inherit active campaign highlight");
  assert.equal(irulHighlight.source, "campaign");
  assert.equal(irulHighlight.color, "#0d9488");

  const superSaleSofa = getUnifiedProductById("super-sale-sofa", FURNITURE_CATALOG, DEFAULT_DESIGNS_CATALOG);
  assert.ok(superSaleSofa);
  const sofaHighlight = resolveProductPromoHighlight(superSaleSofa.id, superSaleSofa, DEFAULT_CAMPAIGNS);
  assert.ok(sofaHighlight, "Super Sale Sofa should inherit active sofa campaign highlight");
  assert.equal(sofaHighlight.source, "campaign");
  assert.equal(sofaHighlight.color, "#e11d48");

  const seto = getUnifiedProductById("seto-chair", FURNITURE_CATALOG, DEFAULT_DESIGNS_CATALOG);
  assert.ok(seto);
  const manualHighlight = resolveProductPromoHighlight(seto.id, seto, DEFAULT_CAMPAIGNS);
  assert.ok(manualHighlight, "Seto Chair should show manual highlight");
  assert.equal(manualHighlight.source, "manual");
  assert.equal(manualHighlight.color, "#d97706");
});

test("Unified Product Types - F06 Strict ID Resolution with no Irul fallback", () => {
  const resolvedDemo1 = getUnifiedProductById("irul-chair", FURNITURE_CATALOG, DEFAULT_DESIGNS_CATALOG);
  assert.ok(resolvedDemo1);
  assert.equal(resolvedDemo1.id, "irul-chair");

  // Unknown or unmatched IDs MUST return null / missing — never fall back to Irul Chair
  const missingResult = resolveUnifiedProductById("definitely-missing-sku-404", FURNITURE_CATALOG, DEFAULT_DESIGNS_CATALOG);
  assert.equal(missingResult.status, "missing");
  assert.equal(missingResult.product, null);
  assert.equal(getUnifiedProductById("definitely-missing-sku-404", FURNITURE_CATALOG, DEFAULT_DESIGNS_CATALOG), null);

  const unmatchedDoor = getUnifiedProductById("a50-folding-door", FURNITURE_CATALOG, DEFAULT_DESIGNS_CATALOG);
  assert.equal(unmatchedDoor, null);

  // Resolves valid numeric design ID from design catalog
  const sampleDesign = normalizeDesignItem({
    DesignID: 4242,
    Design_Name: "Horizon Sliding Partition",
    Categories: ["Partitions"],
    Design_Image: ["/assets/products/partition.jpg"],
  });
  const resolvedDesign = resolveUnifiedProductById("4242", FURNITURE_CATALOG, [sampleDesign]);
  assert.equal(resolvedDesign.status, "found");
  assert.equal(resolvedDesign.product?.id, "4242");

  // Resolves any chair/sofa catalog item
  const malik = getUnifiedProductById("malik-chair", FURNITURE_CATALOG, DEFAULT_DESIGNS_CATALOG);
  assert.ok(malik);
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
