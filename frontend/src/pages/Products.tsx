import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { FiRotateCcw, FiSliders } from "react-icons/fi";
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
  ARCHITECTURAL_CATEGORIES,
  mapDesignToUnifiedItem,
  type UnifiedItem,
} from "../data/platformTaxonomy";

export default function Products() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const [landingCms, setLandingCms] = useState<ProductLandingCms>(
    DEFAULT_PRODUCT_LANDING_CMS
  );
  const [designs, setDesigns] = useState<DesignItem[]>(DEFAULT_DESIGNS_CATALOG);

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
    if (cat) setSelectedCatSlug(cat);
    if (sub) setSelectedSubSlug(sub);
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
        if (
          Array.isArray(cmsRes.data?.categories) &&
          cmsRes.data.categories.length > 0
        ) {
          setCategories(
            cmsRes.data.categories.map((cat: Partial<ProductCategory>, idx: number) =>
              normalizeProductCategory(cat, idx)
            )
          );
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

  // Map designs to unified items for identical product card settings
  const allUnifiedDesigns: UnifiedItem[] = useMemo(() => {
    return designs.map(mapDesignToUnifiedItem);
  }, [designs]);

  // Compute product count per category
  const categoryCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const cat of ARCHITECTURAL_CATEGORIES) {
      const count = allUnifiedDesigns.filter((d) => d.categorySlug === cat.slug).length;
      map.set(cat.slug, count);
    }
    return map;
  }, [allUnifiedDesigns]);

  // Active Category node
  const activeCategoryNode = useMemo(() => {
    return ARCHITECTURAL_CATEGORIES.find((c) => c.slug === selectedCatSlug) || null;
  }, [selectedCatSlug]);

  // Filtered designs linked to the selected category and subcategory
  const linkedProducts = useMemo(() => {
    return allUnifiedDesigns.filter((d) => {
      if (selectedCatSlug !== "all" && d.categorySlug !== selectedCatSlug) {
        return false;
      }
      if (selectedSubSlug !== "all") {
        const subLower = (d.subCategory || "").toLowerCase();
        const targetLower = selectedSubSlug.toLowerCase();
        if (!subLower.includes(targetLower) && !targetLower.includes(subLower)) {
          return false;
        }
      }
      return true;
    });
  }, [allUnifiedDesigns, selectedCatSlug, selectedSubSlug]);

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

  const handleResetFilters = () => {
    setSelectedCatSlug("all");
    setSelectedSubSlug("all");
    setSearchParams({}, { replace: true });
  };

  // Category card grid columns class based on chosen size
  const categoryGridClass =
    categoryCardSize === "compact"
      ? "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3"
      : categoryCardSize === "large"
      ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5"
      : "grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-4";

  // Product cards grid columns class (8 cards in a row on PC and desktop)
  const productGridClass =
    productCardSize === "compact"
      ? "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8 gap-2 sm:gap-2.5"
      : productCardSize === "large"
      ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5"
      : "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8 gap-2 sm:gap-2.5";

  return (
    <div className="w-full bg-[#fafbfc] text-slate-900 flex flex-col min-h-screen">
      <PageMetadata
        title="Architectural Systems & Aluminium Glazing Catalog"
        description="Engineered sliding doors, thermally broken windows, acoustic frameless glass partitions, commercial shopfronts, and louvers."
        canonicalPath="/products"
        ogImage="/assets/products/hero-showroom.jpg"
      />

      {/* 1. ARCHITECTURAL PRODUCT HERO SLIDESHOW */}
      <ShowcaseHeroSlideshow
        slides={landingCms.heroSlides}
        slideshowSpeedMs={landingCms.slideshowSpeedMs}
        heroTheme={landingCms.heroTheme}
        ariaLabel="Innovista Product Portfolio Slideshow"
        hideSubheadline
        adminManageTo="/ProductCategoriesAdmin?tab=slideshow"
        adminManageLabel="Edit Slideshow"
      />

      {/* 2. CATEGORY CARDS SECTION (Full Image, No Top Color Line, Size Controls, Minimal Radius) */}
      <section className="w-full max-w-[1720px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 pt-8 sm:pt-10 pb-6">
        <div className="bg-white rounded-md border border-slate-200/90 p-4 sm:p-6 shadow-xs space-y-5">
          {/* Section Header & Sizing Controls */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <span className="text-[10px] font-bold text-teal-800 uppercase tracking-widest">
                Engineered Categories
              </span>
              <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight mt-0.5 m-0">
                Architectural Categories
              </h2>
            </div>

            {/* Sizing Controls for Category Cards */}
            <div className="flex items-center gap-3 shrink-0">
              <div className="flex items-center gap-1">
                <span className="text-[11px] font-bold text-slate-400 uppercase">Card Size:</span>
                {(["compact", "default", "large"] as const).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setCategoryCardSize(sz)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-bold capitalize transition-colors cursor-pointer border ${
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
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 bg-slate-50 hover:bg-white text-xs font-semibold text-[#0e4b5d] no-underline"
                >
                  <FiSliders className="text-xs" />
                  <span>Admin</span>
                </Link>
              )}
            </div>
          </div>

          {/* Category Cards Grid with Full Image, No Top Color Line, Minimal Radius */}
          <div className={categoryGridClass}>
            {ARCHITECTURAL_CATEGORIES.map((cat) => {
              const count = categoryCounts.get(cat.slug) ?? 0;
              const isSelected = selectedCatSlug === cat.slug;

              return (
                <CategoryCard
                  key={cat.id}
                  category={cat}
                  itemCount={count}
                  size={categoryCardSize}
                  isActive={isSelected}
                  onSelect={handleSelectCategory}
                />
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. LINKED PRODUCTS SECTION (Linked with categories & subcategories, identical settings, minimal radius) */}
      <section className="w-full max-w-[1720px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 py-6">
        <div className="space-y-4">
          {/* Subcategories Filter & Product Count Bar */}
          <div className="bg-white rounded-md border border-slate-200/90 p-3 sm:p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mr-1">
                {selectedCatSlug === "all"
                  ? "All Architectural Systems"
                  : `${activeCategoryNode?.name || selectedCatSlug}:`}
              </span>

              {/* Category Pill Toggle */}
              <button
                type="button"
                onClick={() => handleSelectCategory("all")}
                className={`px-2.5 py-1 rounded-md text-xs font-bold transition-colors cursor-pointer border ${
                  selectedCatSlug === "all"
                    ? "bg-[#0e4b5d] text-white border-[#0e4b5d]"
                    : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                }`}
              >
                All ({allUnifiedDesigns.length})
              </button>

              {/* Subcategory Pills for Active Category */}
              {activeCategoryNode &&
                activeCategoryNode.subcategories.map((sub) => {
                  const isSubSelected = selectedSubSlug === sub.slug;
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => handleSelectSubCategory(sub.slug)}
                      className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer border ${
                        isSubSelected
                          ? "bg-[#0e4b5d] text-white border-[#0e4b5d]"
                          : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      {sub.name}
                    </button>
                  );
                })}
            </div>

            {/* Sorter & Product Card Size */}
            <div className="flex items-center gap-3 shrink-0">
              <div className="flex items-center gap-1">
                <span className="text-[11px] font-bold text-slate-400 uppercase">View:</span>
                {(["compact", "default", "large"] as const).map((sz) => (
                  <button
                    key={`prod-${sz}`}
                    type="button"
                    onClick={() => setProductCardSize(sz)}
                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold capitalize transition-colors cursor-pointer border ${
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
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-none border border-teal-300 bg-teal-50 hover:bg-teal-100 text-xs font-bold text-[#0e4b5d] cursor-pointer"
                  title="Customize product card and badge colors"
                >
                  <FiSliders className="text-xs" />
                  <span>Card Colors</span>
                </button>
              )}

              {(selectedCatSlug !== "all" || selectedSubSlug !== "all") && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="text-xs font-bold text-[#0e4b5d] hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <FiRotateCcw className="text-[10px]" />
                  <span>Show All</span>
                </button>
              )}
            </div>
          </div>

          <PageAdBannerSlideshow pageKey="products" />

          {/* Linked Product Cards Grid */}
          {linkedProducts.length === 0 ? (
            <div className="bg-white rounded-md border border-slate-200 p-10 text-center space-y-3">
              <h3 className="text-sm font-bold text-slate-800 m-0">
                No systems found in this subcategory
              </h3>
              <button
                type="button"
                onClick={handleResetFilters}
                className="px-4 py-2 rounded-md bg-[#0e4b5d] text-white text-xs font-bold cursor-pointer"
              >
                View All Systems
              </button>
            </div>
          ) : (
            <div className={productGridClass}>
              {linkedProducts.map((item) => (
                <UnifiedProductCard
                  key={item.id}
                  item={item}
                  size={productCardSize}
                />
              ))}
            </div>
          )}
        </div>
      </section>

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
