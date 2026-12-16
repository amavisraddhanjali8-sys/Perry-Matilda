import { describe, it } from "node:test";
import assert from "node:assert/strict";
import * as XLSX from "xlsx";
import {
  DEFAULT_DESIGNS_CATALOG,
  DEFAULT_PRODUCT_CATEGORIES,
  DEFAULT_PRODUCT_LANDING_CMS,
  DEFAULT_WHY_CHOOSE_ITEMS,
  MAX_CERTIFICATION_IMAGES,
  buildAccessoryShuffleDeckOrder,
  classifyHexColorFamily,
  countActiveFilters,
  createEmptyDesignDraft,
  createInitialFilterState,
  designMatchesCategory,
  filterAndSortDesigns,
  findCategoryByParam,
  flattenAccessoryVariants,
  hasPerformanceSpec,
  normalizeAccessories,
  normalizeCertificationImages,
  normalizeDesignItem,
  normalizeProductCategory,
  normalizeProductLandingCms,
  normalizeWhyChooseItems,
  parseFeatureTableFromExcelArrayBuffer,
  productMatchesCategorySub,
  productMatchesProductCategory,
  resolveRelatedDesigns,
  sanitizeCategoryHex,
  sanitizeCategoryImage,
  sanitizeCategoryUrl,
  sanitizeDesignImages,
  slugifyCategoryName,
} from "./productCatalogHelpers.ts";

describe("productCatalogHelpers", () => {
  it("slugifies category names cleanly including ampersands and spaces", () => {
    assert.equal(slugifyCategoryName("Doors"), "doors");
    assert.equal(slugifyCategoryName("Shop Front"), "shop-front");
    assert.equal(slugifyCategoryName("Louvers & Sunshades"), "louvers-and-sunshades");
    assert.equal(slugifyCategoryName("   "), "category");
  });

  it("classifies finish hex codes accurately into color families", () => {
    assert.equal(classifyHexColorFamily("#1F2937"), "charcoal");
    assert.equal(classifyHexColorFamily("#000000"), "charcoal");
    assert.equal(classifyHexColorFamily("#9CA3AF"), "silver");
    assert.equal(classifyHexColorFamily("#926B46"), "bronze");
    assert.equal(classifyHexColorFamily("#F8FAFC"), "white");
    assert.equal(classifyHexColorFamily("#1E3A8A"), "navy");
  });

  it("matches designs across singular/plural category naming variations", () => {
    const chairDesign = normalizeDesignItem({
      DesignID: 1,
      Design_Name: "Irul Lounge Chair",
      Categories: ["Chairs"],
      Design_Image: ["/assets/furnish/furnish_irul_chair_1796498690100.jpg"],
    });
    assert.equal(designMatchesCategory(chairDesign, "Chair"), true);
    assert.equal(designMatchesCategory(chairDesign, "Chairs"), true);
    assert.equal(designMatchesCategory(chairDesign, DEFAULT_PRODUCT_CATEGORIES[0]), true);
    assert.equal(designMatchesCategory(chairDesign, "Sofas"), false);

    const foundCat = findCategoryByParam(DEFAULT_PRODUCT_CATEGORIES, "Sofas");
    assert.equal(foundCat?.slug, "sofa");
  });

  it("keeps only Chairs and Sofas as default seeded product categories", () => {
    assert.deepEqual(
      DEFAULT_PRODUCT_CATEGORIES.map((c) => c.slug),
      ["chair", "sofa"]
    );
    assert.equal(DEFAULT_DESIGNS_CATALOG.length, 0);
    for (const category of DEFAULT_PRODUCT_CATEGORIES) {
      assert.ok(category.heroSlides.length >= 2, `${category.name} has >=2 hero slides`);
    }
  });

  it("filters by search, category, finish color, price ceiling, and sorts accurately", () => {
    const sampleDesigns = [
      normalizeDesignItem({
        DesignID: 1,
        Design_Name: "Irul Bronze Lounge Chair",
        Categories: ["Chairs"],
        price: 120000,
        Design_Colors: ["#926B46"],
      }),
      normalizeDesignItem({
        DesignID: 2,
        Design_Name: "Malik Bronze Accent Chair",
        Categories: ["Chairs"],
        price: 240000,
        Design_Colors: ["#926B46"],
      }),
      normalizeDesignItem({
        DesignID: 8,
        Design_Name: "Velvet Modular Sofa Suite",
        Categories: ["Sofas"],
        price: 380000,
        Design_Colors: ["#1E3A8A"],
      }),
    ];

    const filter = {
      ...createInitialFilterState("chair"),
      colorFamily: "bronze" as const,
      maxPrice: 600000,
      sortBy: "price-desc" as const,
    };

    const result = filterAndSortDesigns(
      sampleDesigns,
      DEFAULT_PRODUCT_CATEGORIES,
      filter
    );

    assert.equal(result.length, 2);
    assert.ok((result[0].price || 0) >= (result[1].price || 0));
    assert.equal(countActiveFilters(filter), 4);
    assert.equal(countActiveFilters(filter, true), 3);

    const byName = filterAndSortDesigns(
      sampleDesigns,
      DEFAULT_PRODUCT_CATEGORIES,
      { ...createInitialFilterState("all"), searchQuery: "velvet" }
    );
    assert.equal(byName.length, 1);
    assert.equal(byName[0].DesignID, 8);

    const byPluralChair = filterAndSortDesigns(
      sampleDesigns,
      DEFAULT_PRODUCT_CATEGORIES,
      { ...createInitialFilterState("all"), searchQuery: "lounge chairs" }
    );
    assert.ok(byPluralChair.some((d) => d.DesignID === 1));
  });

  it("normalizes categories, product landing CMS, and sanitizes blocked external URLs", () => {
    const normalizedCat = normalizeProductCategory({
      name: "Acoustic Facades",
      coverImage: "https://images.unsplash.com/photo-123",
      slideshowSpeedMs: 500,
    });
    assert.equal(normalizedCat.slug, "acoustic-facades");
    assert.equal(normalizedCat.slideshowSpeedMs, 1500);
    assert.ok(!normalizedCat.coverImage.includes("unsplash.com"));
    assert.ok(normalizedCat.heroSlides.length >= 1);

    const normalizedLanding = normalizeProductLandingCms({
      slideshowSpeedMs: 99999,
      whyChooseHeading: "Why Choose Innovista",
      whyChooseUs: [
        { id: "w1", metric: "12 Yrs", title: "Finish Life", percent: 150, icon: "shield", accent: "red" },
      ],
      heroSlides: [
        { id: "s1", headline: "Test Slide", subheadline: "Sub", image: "https://picsum.photos/200" },
      ],
    });
    assert.equal(normalizedLanding.slideshowSpeedMs, 20000);
    assert.equal(normalizedLanding.whyChooseHeading, "Why Choose Innovista");
    assert.equal(normalizedLanding.whyChooseUs.length, 1);
    assert.equal(normalizedLanding.whyChooseUs[0].percent, 100);
    assert.equal(
      normalizedLanding.heroSlides[0].image,
      DEFAULT_PRODUCT_LANDING_CMS.heroSlides[0].image
    );

    const fallbackWhy = normalizeWhyChooseItems([]);
    assert.equal(fallbackWhy.length, DEFAULT_WHY_CHOOSE_ITEMS.length);

    const sanitized = sanitizeDesignImages(["https://images.unsplash.com/abc"]);
    assert.equal(sanitized[0], "/assets/products/door.jpg");
  });

  it("normalizes full product detail fields and strips self-references from relatedProductIds", () => {
    const normalized = normalizeDesignItem({
      DesignID: 42,
      Design_Name: "Custom Pivot Entrance",
      Categories: ["Doors"],
      Design_Image: ["https://images.unsplash.com/bad-link"],
      relatedProductIds: [42, "1", "1", 9, ""],
      configurations: ["3-3-0", "4-1-3"],
      faqs: [{ id: "f1", question: "Wind load rated?", answer: "Yes, up to 2400 Pa." }],
    });

    assert.equal(normalized.DesignID, 42);
    assert.equal(normalized.Design_Image[0], "/assets/products/door.jpg");
    assert.deepEqual(normalized.relatedProductIds, ["1", 9]);
    assert.deepEqual(normalized.configurations, ["3-3-0", "4-1-3"]);
    assert.equal(normalized.faqs?.length, 1);
    assert.ok((normalized.features?.length ?? 0) >= 3);
    assert.ok((normalized.certifications?.length ?? 0) >= 4);
    assert.ok((normalized.customizations?.length ?? 0) === 6);
    assert.ok((normalized.partnerServices?.length ?? 0) === 3);
    assert.ok((normalized.downloads?.length ?? 0) >= 2);
  });

  it("preserves empty/unconfigured sections on blank drafts or cleared products so UI hides them cleanly", () => {
    const draft = createEmptyDesignDraft();
    const normalized = normalizeDesignItem({
      ...draft,
      DesignID: 99,
      Design_Name: "Minimal Louver Fin",
    });

    assert.equal(normalized.clientShowcases?.length, 0);
    assert.equal(normalized.certifications?.length, 0);
    assert.equal(normalized.certificationImages?.length, 0);
    assert.equal(normalized.faqs?.length, 0);
    assert.equal(normalized.advantages?.length, 0);
    assert.equal(normalized.customizations?.length, 0);
    assert.equal(normalized.partnerServices?.length, 0);
    assert.equal(normalized.accessories?.length, 0);
    assert.equal(normalized.features?.length, 0);
    assert.equal(normalized.configurations?.length, 0);
    assert.equal(normalized.downloads?.length, 0);
    assert.equal(hasPerformanceSpec(normalized.performance), false);
  });

  it("caps certification images cleanly at MAX_CERTIFICATION_IMAGES (8)", () => {
    const twelveItems = Array.from({ length: 12 }, (_, i) => ({
      id: `c-${i + 1}`,
      title: `Certificate ${i + 1}`,
      image: "/assets/about/facade.jpg",
    }));

    const capped = normalizeCertificationImages(twelveItems);
    assert.equal(capped.length, MAX_CERTIFICATION_IMAGES);
    assert.equal(capped.length, 8);
    assert.equal(capped[7].title, "Certificate 8");
  });

  it("parses custom product feature table from Excel (.xlsx) workbook buffer", () => {
    const ws = XLSX.utils.aoa_to_sheet([
      ["Profile Series", "Glass Thickness", "Sound Insulation", ""],
      ["IS-20 Standard", "24 mm Double", "38 dB"],
      ["", "", ""],
      ["IS-20 Acoustic", "32 mm Laminated", "42 dB", "Extra Flag"],
    ]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Spec Matrix");
    const uint8 = XLSX.write(wb, { type: "array", bookType: "xlsx" }) as ArrayBuffer;

    const parsed = parseFeatureTableFromExcelArrayBuffer(uint8);
    assert.equal(parsed.title, "Spec Matrix");
    assert.deepEqual(parsed.headers, [
      "Profile Series",
      "Glass Thickness",
      "Sound Insulation",
      "Column 4",
    ]);
    assert.equal(parsed.rows.length, 2);
    assert.deepEqual(parsed.rows[0], ["IS-20 Standard", "24 mm Double", "38 dB", ""]);
    assert.deepEqual(parsed.rows[1], ["IS-20 Acoustic", "32 mm Laminated", "42 dB", "Extra Flag"]);
  });

  it("normalizes product accessories with brand logos & multiple variants and flattens them for ribbon playback", () => {
    const normalized = normalizeAccessories([
      {
        id: "a1",
        name: "Multi-Point Handles",
        subtitle: "Architectural lever pulls",
        brandName: "NordicLock",
        brandLogo: "/assets/logos/partner-nordiclock.svg",
        image: "/assets/products/door.jpg",
        variants: [
          {
            id: "v1",
            name: "Matte Black Lever",
            code: "INV-01",
            finish: "Charcoal",
            spec: "SS316",
            image: "/assets/products/door.jpg",
          },
          {
            id: "v2",
            name: "Champagne Long Pull",
            code: "INV-02",
            finish: "Bronze",
            spec: "450mm",
            image: "/assets/products/hero-showroom.jpg",
          },
        ],
      },
      {
        id: "a2",
        name: "Unbranded Track",
        subtitle: "",
        brandName: "",
        brandLogo: "https://images.unsplash.com/blocked",
        image: "/assets/about/facade.jpg",
        variants: [],
      },
    ]);

    assert.equal(normalized.length, 2);
    assert.equal(normalized[0].brandName, "NordicLock");
    assert.equal(normalized[0].brandLogo, "/assets/logos/partner-nordiclock.svg");
    assert.equal(normalized[0].variants.length, 2);
    assert.equal(normalized[1].brandLogo, "");

    const deckOrder = buildAccessoryShuffleDeckOrder(normalized, 1, 3);
    assert.equal(deckOrder.length, 2);
    assert.equal(deckOrder[0].item.id, "a2");
    assert.equal(deckOrder[0].slotIndex, 0);
    assert.equal(deckOrder[1].item.id, "a1");
    assert.equal(deckOrder[1].slotIndex, 1);

    const cycled = buildAccessoryShuffleDeckOrder(["A", "B", "C", "D"], 3, 3);
    assert.deepEqual(
      cycled.map((c) => c.item),
      ["D", "A", "B"]
    );

    const flat = flattenAccessoryVariants(normalized);
    assert.equal(flat.length, 3);
    assert.equal(flat[1].variant.code, "INV-02");
    assert.equal(flat[1].accessoryIndex, 0);
    assert.equal(flat[1].variantIndex, 1);
  });

  it("resolves admin-linked related products in link order and excludes self or invalid IDs", () => {
    const sampleCatalog = [
      normalizeDesignItem({ DesignID: 1, Design_Name: "Irul Chair", Categories: ["Chairs"] }),
      normalizeDesignItem({ DesignID: 5, Design_Name: "Comfort Chair", Categories: ["Chairs"] }),
      normalizeDesignItem({ DesignID: 8, Design_Name: "White Fabric Sofa", Categories: ["Sofas"] }),
      normalizeDesignItem({ DesignID: 9, Design_Name: "Malik Chair", Categories: ["Chairs"] }),
      normalizeDesignItem({ DesignID: 10, Design_Name: "Seto Chair", Categories: ["Chairs"] }),
    ];
    const base = {
      ...sampleCatalog[0],
      relatedProductIds: [8, 99999, 1, 5],
    };

    const resolved = resolveRelatedDesigns(
      base,
      sampleCatalog,
      DEFAULT_PRODUCT_CATEGORIES,
      4
    );

    assert.equal(resolved.length, 4);
    assert.equal(resolved[0].DesignID, 8);
    assert.equal(resolved[1].DesignID, 5);
    assert.ok(!resolved.some((d) => d.DesignID === 1), "Must exclude self DesignID");
    assert.equal(resolved[2].DesignID, 9, "Fills remaining slot with same-category Chair item");
  });

  it("sanitizes category URLs, images, and hex colors safely", () => {
    assert.equal(sanitizeCategoryUrl("/categories/chair"), "/categories/chair");
    assert.equal(sanitizeCategoryUrl("https://example.com/lookbook"), "https://example.com/lookbook");
    assert.equal(sanitizeCategoryUrl("//evil.example.com"), "");
    assert.equal(sanitizeCategoryUrl("javascript:alert(1)"), "");
    assert.equal(sanitizeCategoryUrl("vbscript:msgbox(1)"), "");

    assert.equal(sanitizeCategoryImage("/uploads/cat.jpg", "/fallback.jpg"), "/uploads/cat.jpg");
    assert.equal(sanitizeCategoryImage("blob:http://localhost/123", "/fallback.jpg"), "/fallback.jpg");
    assert.equal(sanitizeCategoryImage("javascript:alert(1)", "/fallback.jpg"), "/fallback.jpg");
    assert.equal(sanitizeCategoryImage("data:text/html,<script>", "/fallback.jpg"), "/fallback.jpg");
    assert.equal(
      sanitizeCategoryImage("data:image/png;base64,iVBORw0KGgo=", "/fallback.jpg"),
      "data:image/png;base64,iVBORw0KGgo="
    );

    assert.equal(sanitizeCategoryHex("#abc"), "#AABBCC");
    assert.equal(sanitizeCategoryHex("0e4b5d"), "#0E4B5D");
    assert.equal(sanitizeCategoryHex("#12"), undefined);
    assert.equal(sanitizeCategoryHex(""), undefined);
  });

  it("matches products to categories by auto-match or explicit linkedProductIds and matches subcategories", () => {
    const chairItem = {
      id: "furn-101",
      name: "Irul Swivel Armchair",
      category: "Chairs",
      categorySlug: "chair",
      subCategory: "Lounge Chairs",
      room: "drawing",
      description: "Organic linen weave upholstery with swivel base.",
    };
    const patioItem = {
      id: "furn-202",
      name: "Veranda Teak Seat",
      category: "Outdoor",
      categorySlug: "outdoor",
      subCategory: "Patio Seating",
      description: "Weatherproof exterior frame.",
    };
    const sofaItem = {
      id: "furn-303",
      name: "Sora Modular Couch",
      category: "Sofas",
      categorySlug: "sofa",
      subCategory: "Living Room Sofas",
      description: "Soft bouclé fabric finish.",
    };

    const chairsCat = DEFAULT_PRODUCT_CATEGORIES[0];
    const customCat = normalizeProductCategory({
      name: "Editor Picks",
      slug: "editor-picks",
      linkedProductIds: ["101", "furn-303", "101"],
    });

    assert.equal(productMatchesProductCategory(chairItem, chairsCat), true);
    assert.equal(productMatchesProductCategory(sofaItem, chairsCat), false);
    assert.equal(productMatchesProductCategory(chairItem, customCat), true);
    assert.equal(productMatchesProductCategory(sofaItem, customCat), true);
    assert.equal(productMatchesProductCategory(patioItem, customCat), false);
    assert.deepEqual(customCat.linkedProductIds, ["101", "furn-303"]);

    assert.equal(productMatchesCategorySub(chairItem, "all"), true);
    assert.equal(productMatchesCategorySub(chairItem, "swivel-chairs"), true);
    assert.equal(productMatchesCategorySub(chairItem, "lounge-chairs"), true);
    assert.equal(productMatchesCategorySub(chairItem, "outdoor-chairs"), false);
    assert.equal(productMatchesCategorySub(patioItem, "outdoor-chairs"), true);
    assert.equal(productMatchesCategorySub(sofaItem, "curved-sofas"), true);
    assert.equal(productMatchesCategorySub(sofaItem, "fabric-sofas"), true);
  });

  it("normalizes editorial category showcase fields and landing CMS defaults", () => {
    const cat = normalizeProductCategory({
      name: "Dining Tables",
      ctaLabel: "EXPLORE",
      ctaUrl: "javascript:void(0)",
      buttonStyle: "outline",
      buttonBgColor: "#fff",
      overlayStrength: 5,
      imageFocalPoint: "top",
      isActive: false,
      subcategories: [
        { id: "s1", name: "Oak Tables", slug: "oak-tables" },
        { id: "s2", name: "Oak Tables", slug: "oak-tables" },
        { id: "s3", name: "Marble Tables", slug: "marble-tables" },
      ],
    });
    assert.equal(cat.ctaLabel, "EXPLORE");
    assert.equal(cat.ctaUrl, "");
    assert.equal(cat.buttonStyle, "outline");
    assert.equal(cat.buttonBgColor, "#FFFFFF");
    assert.equal(cat.overlayStrength, 20);
    assert.equal(cat.imageFocalPoint, "top");
    assert.equal(cat.isActive, false);
    assert.equal(cat.subcategories?.length, 2);

    const upgradedLanding = normalizeProductLandingCms({
      categoriesHeading: "Product Categories",
    });
    assert.equal(upgradedLanding.categoriesHeading, "Shop by Category");
    assert.equal(upgradedLanding.showHeroBanner, false);
    assert.equal(upgradedLanding.gridColumns, 2);

    const customLanding = normalizeProductLandingCms({
      categoriesHeading: "Curated Rooms",
      showHeroBanner: true,
      gridColumns: 3,
    });
    assert.equal(customLanding.categoriesHeading, "Curated Rooms");
    assert.equal(customLanding.showHeroBanner, true);
    assert.equal(customLanding.gridColumns, 3);
  });
});

