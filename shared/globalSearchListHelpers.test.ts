import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  buildGlobalSearchGroups,
  filterGlobalSearchGroups,
  isSearchGroupExpanded,
} from "./globalSearchListHelpers";

describe("globalSearchListHelpers", () => {
  const sampleGroups = buildGlobalSearchGroups({
    categories: [
      {
        CategoryID: 1,
        name: "Chairs",
        slug: "chair",
        subcategories: [
          { id: "sub-1", name: "Lounge Chairs", slug: "lounge-chairs" },
          { id: "sub-2", name: "Swivel Chairs", slug: "swivel-chairs" },
        ],
      },
      {
        CategoryID: 2,
        name: "Sofas",
        slug: "sofa",
        subcategories: [{ id: "sub-3", name: "Fabric Sofas", slug: "fabric-sofas" }],
      },
    ],
    products: [
      { id: "irul-chair", name: "Irul Chair", category: "chair" },
      { id: "white-fabric-sofa", name: "White Fabric Sofa", category: "sofa" },
      { id: "irul-chair-dup", name: "Irul Chair", category: "chair" },
    ],
    services: [
      { slug: "home-surveys", title: "Home Surveys & Measurements" },
      { slug: "assembly-install", title: "Assembly & Installation" },
      { slug: "inactive-svc", title: "Hidden Service", isActive: false },
    ],
    campaigns: [
      { id: 1, title: "Lounge Event · Up to 25% Off", isActive: true, status: "active" },
    ],
    promotions: [
      { id: 10, title: "Seasonal Showroom Privilege", code: "FURNISH30", isActive: true },
    ],
    isLoggedIn: false,
  });

  it("builds all 5 simple lists with compact labels and deduplication", () => {
    assert.deepEqual(
      sampleGroups.map((g) => g.key),
      ["categories", "products", "services", "deals", "pages"]
    );

    const products = sampleGroups.find((g) => g.key === "products")!;
    assert.equal(products.items.length, 2);
    assert.deepEqual(
      products.items.map((i) => i.label),
      ["Irul Chair", "White Fabric Sofa"]
    );

    const services = sampleGroups.find((g) => g.key === "services")!;
    assert.deepEqual(
      services.items.map((i) => i.label),
      ["Home Surveys", "Assembly"]
    );

    const deals = sampleGroups.find((g) => g.key === "deals")!;
    assert.ok(deals.items.some((i) => i.label === "Lounge Event"));
    assert.ok(deals.items.some((i) => i.label === "All Deals"));
  });

  it("filters across all lists by query and matches both labels and group names", () => {
    const sofaResults = filterGlobalSearchGroups(sampleGroups, "sofa", "all");
    assert.deepEqual(
      sofaResults.map((g) => g.key),
      ["categories", "products"]
    );
    assert.ok(sofaResults[1].items.some((i) => i.label === "White Fabric Sofa"));

    const serviceResults = filterGlobalSearchGroups(sampleGroups, "assembly", "all");
    assert.equal(serviceResults.length, 1);
    assert.equal(serviceResults[0].key, "services");
    assert.equal(serviceResults[0].items[0].to, "/services/assembly-install");

    const trackResults = filterGlobalSearchGroups(sampleGroups, "track", "all");
    assert.equal(trackResults.length, 1);
    assert.equal(trackResults[0].key, "pages");
    assert.equal(trackResults[0].items[0].label, "Track Order");
  });

  it("filters cleanly by group scope or category slug scope", () => {
    const onlyServices = filterGlobalSearchGroups(sampleGroups, "", "services");
    assert.deepEqual(
      onlyServices.map((g) => g.key),
      ["services"]
    );

    const onlyChairs = filterGlobalSearchGroups(sampleGroups, "", "chair");
    assert.deepEqual(
      onlyChairs.map((g) => g.key),
      ["categories", "products"]
    );
    assert.ok(onlyChairs[1].items.every((i) => i.categorySlug === "chair"));
  });

  it("auto-expands dropdowns when searching or scoped, respects manual toggle otherwise", () => {
    assert.equal(isSearchGroupExpanded("services", { categories: true }, "", "all"), false);
    assert.equal(isSearchGroupExpanded("categories", { categories: true }, "", "all"), true);
    assert.equal(isSearchGroupExpanded("services", {}, "repair", "all"), true);
    assert.equal(isSearchGroupExpanded("services", {}, "", "services"), true);
  });
});
