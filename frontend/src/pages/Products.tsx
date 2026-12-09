import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { FiArrowLeft, FiGrid, FiRotateCcw, FiSliders } from "react-icons/fi";
import AxiosConfig from "../Context/AxiosConfig";
import { useAuth } from "../Context/AuthContext";
import { isOperatorRole } from "../../../shared/roleHelpers";
import ShowcaseHeroSlideshow from "../components/ShowcaseHeroSlideshow";
import WhyChooseUsInfographic from "../components/WhyChooseUsInfographic";
import PageAdBannerSlideshow from "../components/PageAdBannerSlideshow";
import PageMetadata from "../components/PageMetadata";
import CategoryCard, { type CategoryCardSize } from "../components/CategoryCard";
import UnifiedProductCard, { type CardSizeOption } from "../components/UnifiedProductCard";
import ProductCardColorModal from "../components/ProductCardColorModal";
import {
  DEFAULT_DESIGNS_CATALOG,
  DEFAULT_PRODUCT_LANDING_CMS,
  normalizeDesignItem,
  normalizeProductLandingCms,
  type DesignItem,
  type ProductLandingCms,
} from "../../../shared/productCatalogHelpers";
import {
  ALL_TAXONOMY_CATEGORIES,
  ARCHITECTURAL_CATEGORIES,
  FURNITURE_CATEGORIES,
  getAllUnifiedItems,
  type CategoryNode,
  type UnifiedItem,
} from "../data/platformTaxonomy";
import { FURNITURE_CATALOG } from "../data/furnitureCatalog";

function normalizeKey(str: string): string {
  return (str || "")
    .toLowerCase()
    .replace(/[&/\\#,+()$~%.'":*?<>{}_-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function productMatchesCategory(item: UnifiedItem, categorySlug: string): boolean {
  if (!categorySlug || categorySlug === "all") return true;
  const targetNorm = normalizeKey(categorySlug);
  const itemCatNorm = normalizeKey(item.category);
  const itemCatSlugNorm = normalizeKey(item.categorySlug);

  if (itemCatSlugNorm === targetNorm || itemCatNorm === targetNorm) return true;
  if (itemCatNorm.includes(targetNorm) || targetNorm.includes(itemCatNorm)) return true;

  if (item.rawDesign?.Categories) {
    for (const cat of item.rawDesign.Categories) {
      const cNorm = normalizeKey(cat);
      if (cNorm === targetNorm || cNorm.includes(targetNorm) || targetNorm.includes(cNorm)) {
        return true;
      }
    }
  }

  if (item.rawFurniture?.category) {
    const fCatNorm = normalizeKey(item.rawFurniture.category);
    if (fCatNorm === targetNorm || targetNorm.includes(fCatNorm) || fCatNorm.includes(targetNorm)) {
      return true;
    }
  }

  return false;
}

function productMatchesSubcategory(item: UnifiedItem, subcategorySlug: string): boolean {
  if (!subcategorySlug || subcategorySlug === "all") return true;
  const targetNorm = normalizeKey(subcategorySlug);
  const itemSubNorm = normalizeKey(item.subCategory);

  if (itemSubNorm === targetNorm) return true;
  if (itemSubNorm.includes(targetNorm) || targetNorm.includes(itemSubNorm)) return true;

  const targetWords = targetNorm.split(" ").filter((w) => w.length > 2);
  const itemSubWords = itemSubNorm.split(" ").filter((w) => w.length > 2);
  if (targetWords.some((tw) => itemSubWords.some((iw) => iw.includes(tw) || tw.includes(iw)))) {
    return true;
  }

  if (item.rawDesign?.Categories) {
    for (const cat of item.rawDesign.Categories) {
      const cNorm = normalizeKey(cat);
      if (cNorm.includes(targetNorm) || targetNorm.includes(cNorm)) return true;
      const cWords = cNorm.split(" ").filter((w) => w.length > 2);
      if (targetWords.some((tw) => cWords.some((cw) => cw.includes(tw) || tw.includes(cw)))) {
        return true;
      }
    }
  }

  const itemNameNorm = normalizeKey(item.name);
  if (targetWords.some((tw) => itemNameNorm.includes(tw))) {
    return true;
  }

  return false;
}

export default function Products() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const [landingCms, setLandingCms] = useState<ProductLandingCms>(
    DEFAULT_PRODUCT_LANDING_CMS
  );
  const [designs, setDesigns] = useState<DesignItem[]>(DEFAULT_DESIGNS_CATALOG);

  // Department filter for category cards: "all" | "architectural" | "furniture"
  const [activeDepartment, setActiveDepartment] = useState<"all" | "architectural" | "furniture">("all");

  // Category card size control (Default, Large, Compact)
  const [categoryCardSize, setCategoryCardSize] = useState<CategoryCardSize>("default");
  // Product card size control
  const [productCardSize, setProductCardSize] = useState<CardSizeOption>("default");
  // Admin Card Color Customizer modal
  const [cardColorModalOpen, setCardColorModalOpen] = useState(false);

  // Selected Category filter (slug or "all")
  const [selectedCatSlug, setSelectedCatSlug] = useState<string>(
    searchParams.get("category") || "all"
  );
  // Selected Subcategory filter
  const [selectedSubSlug, setSelectedSubSlug] = useState<string>(
    searchParams.get("sub") || "all"
  );

  useEffect(() => {
    const cat = searchParams.get("category");
    const sub = searchParams.get("sub");
    setSelectedCatSlug(cat || "all");
    setSelectedSubSlug(sub || "all");
  }, [searchParams]);

  useEffect(() => {
    let active = true;
    const loadCms = async () => {
      try {
        const [cmsRes, designsRes] = await Promise.all([
          AxiosConfig.get("/products/cms"),
          AxiosConfig.get<{ data?: DesignItem[] }>("/designs/all", {
            params: { page: 1, limit: 100 },
          }),
        ]);
        if (!active) return;

        const rawLanding = cmsRes.data?.landing ?? cmsRes.data?.data;
        if (rawLanding) {
          setLandingCms(normalizeProductLandingCms(rawLanding));
        }
        if (Array.isArray(designsRes.data?.data) && designsRes.data.data.length > 0) {
          setDesigns(designsRes.data.data.map((d) => normalizeDesignItem(d)));
        }
      } catch {
        // Fallback safely to defaults
      }
    };

    loadCms();
    return () => {
      active = false;
    };
  }, []);

  // Map all designs + furniture into unified catalog
  const allUnifiedProducts: UnifiedItem[] = useMemo(() => {
    return getAllUnifiedItems(designs, FURNITURE_CATALOG);
  }, [designs]);

  // Compute product count per category
  const categoryCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const cat of ALL_TAXONOMY_CATEGORIES) {
      const count = allUnifiedProducts.filter((p) => productMatchesCategory(p, cat.slug)).length;
      map.set(cat.slug, count);
    }
    return map;
  }, [allUnifiedProducts]);

  // Active Category node
  const activeCategoryNode: CategoryNode | null = useMemo(() => {
    if (selectedCatSlug === "all") return null;
    return (
      ALL_TAXONOMY_CATEGORIES.find(
        (c) => c.slug === selectedCatSlug || normalizeKey(c.name) === normalizeKey(selectedCatSlug)
      ) || null
    );
  }, [selectedCatSlug]);

  // Filtered categories based on department selection
  const displayedCategories: CategoryNode[] = useMemo(() => {
    if (activeDepartment === "architectural") return ARCHITECTURAL_CATEGORIES;
    if (activeDepartment === "furniture") return FURNITURE_CATEGORIES;
    return ALL_TAXONOMY_CATEGORIES;
  }, [activeDepartment]);

  // Products belonging ONLY to the selected category (and subcategory if chosen)
  const categoryProducts = useMemo(() => {
    if (selectedCatSlug === "all") return [];
    return allUnifiedProducts.filter((p) => {
      if (!productMatchesCategory(p, selectedCatSlug)) return false;
      if (selectedSubSlug !== "all" && !productMatchesSubcategory(p, selectedSubSlug)) {
        return false;
      }
      return true;
    });
  }, [allUnifiedProducts, selectedCatSlug, selectedSubSlug]);

  // Total products in active category (regardless of subcategory filter)
  const totalInCategory = useMemo(() => {
    if (selectedCatSlug === "all") return 0;
    return allUnifiedProducts.filter((p) => productMatchesCategory(p, selectedCatSlug)).length;
  }, [allUnifiedProducts, selectedCatSlug]);

  const handleSelectCategory = (slug: string) => {
    const nextSlug = selectedCatSlug === slug ? "all" : slug;
    setSelectedCatSlug(nextSlug);
    setSelectedSubSlug("all");
    const nextParams = new URLSearchParams(searchParams);
    if (nextSlug === "all") {
      nextParams.delete("category");
    } else {
      nextParams.set("category", nextSlug);
    }
    nextParams.delete("sub");
    setSearchParams(nextParams, { replace: true });
  };

  const handleSelectSubCategory = (subSlug: string) => {
    setSelectedSubSlug(subSlug);
    const nextParams = new URLSearchParams(searchParams);
    if (subSlug === "all") {
      nextParams.delete("sub");
    } else {
      nextParams.set("sub", subSlug);
    }
    setSearchParams(nextParams, { replace: true });
  };

  const handleResetToCategoryOverview = () => {
    setSelectedCatSlug("all");
    setSelectedSubSlug("all");
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete("category");
    nextParams.delete("sub");
    setSearchParams(nextParams, { replace: true });
  };

  // Category card grid columns class based on chosen size
  const categoryGridClass =
    categoryCardSize === "compact"
      ? "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3 sm:gap-4"
      : categoryCardSize === "large"
      ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5"
      : "grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5";

  // Product cards grid columns class
  const productGridClass =
    productCardSize === "compact"
      ? "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8 gap-2.5"
      : productCardSize === "large"
      ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4"
      : "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-4";

  const isCategorySelected = selectedCatSlug !== "all";

  return (
    <div className="w-full bg-[#fafbfc] text-slate-900 flex flex-col min-h-screen">
      <PageMetadata
        title={
          isCategorySelected
            ? `${activeCategoryNode?.name || "Category"} — Product Categories`
            : "Categories — Architectural Systems & Design Catalog"
        }
        description="Engineered aluminium sliding doors, acoustic partitions, casement windows, sunshade louvers, and luxury living categories."
        canonicalPath={isCategorySelected ? `/categories?category=${selectedCatSlug}` : "/categories"}
        ogImage="/assets/products/hero-showroom.jpg"
      />

      {/* 1. HERO SLIDESHOW */}
      <ShowcaseHeroSlideshow
        slides={landingCms.heroSlides}
        slideshowSpeedMs={landingCms.slideshowSpeedMs}
        heroTheme={landingCms.heroTheme}
        ariaLabel="Innovista Category Portfolio Slideshow"
        hideSubheadline
        adminManageTo="/ProductCategoriesAdmin?tab=slideshow"
        adminManageLabel="Edit Slideshow"
      />

      {/* 2. CATEGORIES OVERVIEW MODE (When NO category is selected) */}
      {!isCategorySelected && (
        <section className="w-full max-w-[1720px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 pt-8 sm:pt-10 pb-12 space-y-6">
          <div className="bg-white rounded-xl border border-slate-200/90 p-5 sm:p-7 shadow-xs space-y-6">
            {/* Header & Controls */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-100">
              <div>
                <span className="text-[11px] font-extrabold text-teal-800 uppercase tracking-widest block">
                  Catalog Directory
                </span>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mt-1 m-0">
                  Categories
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 mt-1 max-w-xl">
                  Select a category below to explore engineered architectural systems, subcategories, specifications, and designer pieces.
                </p>
              </div>

              {/* Department Tabs & Card Size Controls */}
              <div className="flex flex-wrap items-center gap-3 shrink-0">
                {/* Department switcher */}
                <div className="flex items-center p-1 bg-slate-100/90 rounded-lg text-xs font-bold text-slate-700">
                  <button
                    type="button"
                    onClick={() => setActiveDepartment("all")}
                    className={`px-3 py-1.5 rounded-md transition-all cursor-pointer ${
                      activeDepartment === "all"
                        ? "bg-white text-[#0e4b5d] shadow-xs font-black"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    All ({ALL_TAXONOMY_CATEGORIES.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveDepartment("architectural")}
                    className={`px-3 py-1.5 rounded-md transition-all cursor-pointer ${
                      activeDepartment === "architectural"
                        ? "bg-white text-[#0e4b5d] shadow-xs font-black"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Architectural ({ARCHITECTURAL_CATEGORIES.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveDepartment("furniture")}
                    className={`px-3 py-1.5 rounded-md transition-all cursor-pointer ${
                      activeDepartment === "furniture"
                        ? "bg-white text-[#0e4b5d] shadow-xs font-black"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Furniture ({FURNITURE_CATEGORIES.length})
                  </button>
                </div>

                {/* Sizing Controls */}
                <div className="hidden sm:flex items-center gap-1 pl-2 border-l border-slate-200">
                  <span className="text-[11px] font-bold text-slate-400 uppercase mr-1">Size:</span>
                  {(["compact", "default", "large"] as const).map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setCategoryCardSize(sz)}
                      className={`px-2 py-1 rounded text-[11px] font-bold capitalize transition-colors cursor-pointer border ${
                        categoryCardSize === sz
                          ? "bg-[#0e4b5d] text-white border-[#0e4b5d]"
                          : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                      }`}
                    >
                      {sz}
                    </button>
                  ))}
                </div>

                {isOperatorRole(user?.role) && (
                  <Link
                    to="/ProductCategoriesAdmin?tab=categories"
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-white text-xs font-semibold text-[#0e4b5d] no-underline"
                  >
                    <FiSliders className="text-xs" />
                    <span>Admin</span>
                  </Link>
                )}
              </div>
            </div>

            {/* Category Cards Grid */}
            <div className={categoryGridClass}>
              {displayedCategories.map((cat) => {
                const count = categoryCounts.get(cat.slug) ?? 0;
                return (
                  <CategoryCard
                    key={cat.id}
                    category={cat}
                    itemCount={count}
                    size={categoryCardSize}
                    isActive={false}
                    onSelect={handleSelectCategory}
                    onSelectSub={(catSlug, subSlug) => {
                      setSelectedCatSlug(catSlug);
                      setSelectedSubSlug(subSlug);
                      const nextParams = new URLSearchParams(searchParams);
                      nextParams.set("category", catSlug);
                      nextParams.set("sub", subSlug);
                      setSearchParams(nextParams, { replace: true });
                    }}
                  />
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* 3. CATEGORY SPECIFIC VIEW (When a category IS selected) */}
      {isCategorySelected && (
        <section className="w-full max-w-[1720px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 py-6 sm:py-8 space-y-6">
          {/* Active Category Header & Subcategory Navigation */}
          <div className="bg-white rounded-xl border border-slate-200/90 p-4 sm:p-6 shadow-xs space-y-4">
            {/* Top row: Return to categories & title */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleResetToCategoryOverview}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition-colors cursor-pointer border border-slate-200"
                >
                  <FiArrowLeft className="text-sm" />
                  <span>All Categories</span>
                </button>

                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-extrabold uppercase tracking-widest text-teal-800 bg-teal-50 px-2 py-0.5 rounded">
                      {activeCategoryNode?.department === "furniture" ? "Luxury Furniture" : "Architectural System"}
                    </span>
                    <span className="text-xs text-slate-400">·</span>
                    <span className="text-xs font-semibold text-slate-500">
                      {totalInCategory} {totalInCategory === 1 ? "Product" : "Products"} Total
                    </span>
                  </div>
                  <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight m-0 mt-0.5">
                    {activeCategoryNode?.name || selectedCatSlug}
                  </h1>
                </div>
              </div>

              {/* View options & card color customizer */}
              <div className="flex items-center gap-3 shrink-0">
                <div className="flex items-center gap-1">
                  <span className="text-[11px] font-bold text-slate-400 uppercase">View:</span>
                  {(["compact", "default", "large"] as const).map((sz) => (
                    <button
                      key={`prod-${sz}`}
                      type="button"
                      onClick={() => setProductCardSize(sz)}
                      className={`px-2 py-0.5 rounded text-[10px] font-bold capitalize transition-colors cursor-pointer border ${
                        productCardSize === sz
                          ? "bg-slate-900 text-white border-slate-900"
                          : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      {sz}
                    </button>
                  ))}
                </div>

                {isOperatorRole(user?.role) && (
                  <button
                    type="button"
                    onClick={() => setCardColorModalOpen(true)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-teal-300 bg-teal-50 hover:bg-teal-100 text-xs font-bold text-[#0e4b5d] cursor-pointer"
                  >
                    <FiSliders className="text-xs" />
                    <span>Card Colors</span>
                  </button>
                )}
              </div>
            </div>

            {/* Subcategories Filter Tabs */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-xs font-bold text-slate-400 uppercase mr-1">
                Subcategories:
              </span>

              {/* All in Category */}
              <button
                type="button"
                onClick={() => handleSelectSubCategory("all")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer border ${
                  selectedSubSlug === "all"
                    ? "bg-[#0e4b5d] text-white border-[#0e4b5d] shadow-xs"
                    : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                }`}
              >
                All {activeCategoryNode?.name} ({totalInCategory})
              </button>

              {/* Subcategory buttons */}
              {activeCategoryNode?.subcategories.map((sub) => {
                const subItemCount = allUnifiedProducts.filter(
                  (p) =>
                    productMatchesCategory(p, selectedCatSlug) &&
                    productMatchesSubcategory(p, sub.slug)
                ).length;
                const isSubActive = selectedSubSlug === sub.slug;

                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => handleSelectSubCategory(sub.slug)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer border ${
                      isSubActive
                        ? "bg-[#0e4b5d] text-white border-[#0e4b5d] shadow-xs"
                        : "bg-white text-slate-700 border-slate-200 hover:border-[#0e4b5d] hover:bg-slate-50"
                    }`}
                  >
                    <span>{sub.name}</span>
                    {subItemCount > 0 && (
                      <span className={`ml-1.5 text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                        isSubActive ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600"
                      }`}>
                        {subItemCount}
                      </span>
                    )}
                  </button>
                );
              })}

              {selectedSubSlug !== "all" && (
                <button
                  type="button"
                  onClick={() => handleSelectSubCategory("all")}
                  className="text-xs font-bold text-[#0e4b5d] hover:underline inline-flex items-center gap-1 cursor-pointer ml-auto"
                >
                  <FiRotateCcw className="text-[10px]" />
                  <span>Clear Subcategory</span>
                </button>
              )}
            </div>
          </div>

          <PageAdBannerSlideshow pageKey="category" />

          {/* Products Grid for this category and subcategory */}
          {categoryProducts.length === 0 ? (
            <div className="bg-white rounded-xl border border-slate-200 p-12 text-center space-y-3">
              <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 mx-auto">
                <FiGrid className="text-xl" />
              </div>
              <h3 className="text-base font-bold text-slate-800 m-0">
                No products found in this subcategory
              </h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                We couldn&apos;t find any items matching the selected subcategory filter.
              </p>
              <button
                type="button"
                onClick={() => handleSelectSubCategory("all")}
                className="px-4 py-2 rounded-lg bg-[#0e4b5d] text-white text-xs font-bold cursor-pointer hover:bg-[#09323e] transition-colors"
              >
                View All {activeCategoryNode?.name} ({totalInCategory})
              </button>
            </div>
          ) : (
            <div className={productGridClass}>
              {categoryProducts.map((item) => (
                <UnifiedProductCard
                  key={item.id}
                  item={item}
                  size={productCardSize}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {/* 4. WHY CHOOSE US INFOGRAPHIC */}
      <WhyChooseUsInfographic
        heading={landingCms.whyChooseHeading}
        items={landingCms.whyChooseUs}
      />

      {/* Admin Card Color Customizer Modal */}
      {isOperatorRole(user?.role) && (
        <ProductCardColorModal
          open={cardColorModalOpen}
          onClose={() => setCardColorModalOpen(false)}
        />
      )}
    </div>
  );
}
