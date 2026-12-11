import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  DEFAULT_PRODUCT_CATEGORIES,
  normalizeDesignItem,
} from "../../../shared/productCatalogHelpers.ts";
import { DEFAULT_HOME_SERVICES_CMS } from "../../../shared/homeServicesHelpers.ts";
import { buildSearchSubmitRoute, searchHomeCatalog } from "./homeSearchHelpers.ts";

const SAMPLE_SEATING_DESIGNS = [
  normalizeDesignItem({
    DesignID: 1,
    Design_Name: "Irul Lounge Chair",
    Categories: ["Chairs"],
    Design_Image: ["/assets/furnish/furnish_irul_chair_1796498690100.jpg"],
    Description: "Sculpted leather lounge chair.",
  }),
  normalizeDesignItem({
    DesignID: 2,
    Design_Name: "White Fabric Sofa",
    Categories: ["Sofas"],
    Design_Image: ["/assets/furnish/hero_furnish_teal_sofa_1796498688500.jpg"],
    Description: "Tailored 3-seater fabric sofa.",
  }),
];

describe("homeSearchHelpers", () => {
  it("matches chair and sofa products and categories by name", () => {
    const res = searchHomeCatalog({
      query: "lounge chair",
      designs: SAMPLE_SEATING_DESIGNS,
      categories: DEFAULT_PRODUCT_CATEGORIES,
      services: DEFAULT_HOME_SERVICES_CMS.items,
    });

    assert.ok(res.products.length > 0);
    assert.ok(
      res.products.some((p) =>
        p.title.toLowerCase().includes("lounge chair")
      )
    );
    assert.equal(res.products[0].to, `/products/${res.products[0].id.replace("prod-", "")}`);
  });

  it("filters products accurately when a category slug is selected", () => {
    const res = searchHomeCatalog({
      query: "fabric",
      categorySlug: "sofa",
      designs: SAMPLE_SEATING_DESIGNS,
      categories: DEFAULT_PRODUCT_CATEGORIES,
    });

    assert.ok(res.products.length >= 1);
    assert.ok(
      res.products.every((p) =>
        p.meta.toLowerCase().includes("sofa")
      )
    );
  });

  it("surfaces matching categories and services when searching", () => {
    const res = searchHomeCatalog({
      query: "chair",
      designs: SAMPLE_SEATING_DESIGNS,
      categories: DEFAULT_PRODUCT_CATEGORIES,
      services: DEFAULT_HOME_SERVICES_CMS.items,
    });

    assert.ok(res.categories.some((c) => c.title.toLowerCase().includes("chair")));
  });

  it("includes services on empty query and returns only Chair and Sofa categories", () => {
    const emptyRes = searchHomeCatalog({
      query: "",
      categorySlug: "all",
      designs: SAMPLE_SEATING_DESIGNS,
      categories: DEFAULT_PRODUCT_CATEGORIES,
      services: DEFAULT_HOME_SERVICES_CMS.items,
      maxCategories: 4,
      maxProducts: 4,
      maxSolutions: 2,
    });
    assert.equal(emptyRes.solutions.length, 2);
    assert.equal(emptyRes.categories.length, 2);
  });

  it("builds clean search submit routes for global queries and scoped categories", () => {
    assert.equal(buildSearchSubmitRoute("velvet", "all"), "/products?q=velvet");
    assert.equal(
      buildSearchSubmitRoute("lounge", "chair"),
      "/products/category/chair?q=lounge"
    );
    assert.equal(
      buildSearchSubmitRoute("", "sofa"),
      "/products/category/sofa"
    );
    assert.equal(buildSearchSubmitRoute("   ", "all"), "/products");
  });
});
