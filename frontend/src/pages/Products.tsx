import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { App as AntdApp } from "antd";
import {
  FiArrowLeft,
  FiArrowRight,
  FiColumns,
  FiGrid,
  FiPlus,
  FiRotateCcw,
  FiSearch,
  FiSliders,
  FiX,
} from "react-icons/fi";
import AxiosConfig from "../Context/AxiosConfig";
import { useAuth } from "../Context/AuthContext";
import { useFurniture } from "../Context/useFurniture";
import { isOperatorRole } from "../../../shared/roleHelpers";
import { uploadCategoryImageFile } from "../utils/productMediaUpload";
import ShowcaseHeroSlideshow from "../components/ShowcaseHeroSlideshow";
import WhyChooseUsInfographic from "../components/WhyChooseUsInfographic";
import PageAdBannerSlideshow from "../components/PageAdBannerSlideshow";
import PageMetadata from "../components/PageMetadata";
import CategoryCard from "../components/CategoryCard";
import CategoryEditorModal from "../components/CategoryEditorModal";
import UnifiedProductCard, { type CardSizeOption } from "../components/UnifiedProductCard";
import ProductCardColorModal from "../components/ProductCardColorModal";
import {
  CATEGORIES_UPDATED_EVENT,
  DEFAULT_PRODUCT_LANDING_CMS,
  findCategoryByParam,
  normalizeProductLandingCms,
  productMatchesCategorySub,
  productMatchesProductCategory,
  sanitizeCategoryUrl,
  type ProductCategory,
  type ProductLandingCms,
} from "../../../shared/productCatalogHelpers";
import { buildLiveUnifiedItems, toCategoryMatchable } from "../data/platformTaxonomy";

export default function Products() {
  const { message } = AntdApp.useApp();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const isOperator = isOperatorRole(user?.role);

  const {
    categories,
    products,
    designProducts,
    unifiedVersion,
    refreshCategories,
  } = useFurniture();

  const [landingCms, setLandingCms] = useState<ProductLandingCms>(DEFAULT_PRODUCT_LANDING_CMS);
  const [gridCols, setGridCols] = useState<2 | 3>(DEFAULT_PRODUCT_LANDING_CMS.gridColumns ?? 2);
  const [searchQuery, setSearchQuery] = useState<string>(searchParams.get("q") || "");
  const [productCardSize, setProductCardSize] = useState<CardSizeOption>("default");
  const [cardColorModalOpen, setCardColorModalOpen] = useState(false);

  // Operator quick upload & modal states
  const [uploadingCategoryId, setUploadingCategoryId] = useState<string | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<ProductCategory | null>(null);

  const selectedCatSlug = searchParams.get("category") || "all";
  const selectedSubSlug = searchParams.get("sub") || "all";
  const isCategorySelected = selectedCatSlug !== "all";

  useEffect(() => {
    const qParam = searchParams.get("q") || "";
    setSearchQuery(qParam);
  }, [searchParams]);

  const loadLandingCms = useCallback(async () => {
    try {
      const cmsRes = await AxiosConfig.get("/products/cms", {
        headers: { "x-no-cache": "true" },
      });
      const rawLanding = cmsRes.data?.landing ?? cmsRes.data?.data;
      if (rawLanding) {
        const normalized = normalizeProductLandingCms(rawLanding);
        setLandingCms(normalized);
        setGridCols(normalized.gridColumns === 3 ? 3 : 2);
      }
    } catch {
      // Keep default CMS values
    }
  }, []);

  useEffect(() => {
    void loadLandingCms();
    const onCategoriesUpdated = () => {
      void loadLandingCms();
    };
    window.addEventListener(CATEGORIES_UPDATED_EVENT, onCategoriesUpdated);
    return () => {
      window.removeEventListener(CATEGORIES_UPDATED_EVENT, onCategoriesUpdated);
    };
  }, [loadLandingCms]);

  const visibleCategories = useMemo(() => {
    const sorted = [...categories].sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
    if (isOperator) return sorted;
    return sorted.filter((cat) => cat.isActive !== false);
  }, [categories, isOperator]);

  const allLiveProducts = useMemo(() => {
    void unifiedVersion;
    return buildLiveUnifiedItems(products, designProducts);
  }, [products, designProducts, unifiedVersion]);

  const trimmedQuery = searchQuery.trim().toLowerCase();

  const filteredCategories = useMemo(() => {
    if (!trimmedQuery) return visibleCategories;
    return visibleCategories.filter((cat) => {
      if (cat.name.toLowerCase().includes(trimmedQuery)) return true;
      if (cat.slug.toLowerCase().includes(trimmedQuery)) return true;
      if (cat.tagline.toLowerCase().includes(trimmedQuery)) return true;
      if ((cat.badgeText || "").toLowerCase().includes(trimmedQuery)) return true;
      if ((cat.subcategories || []).some((sub) => sub.name.toLowerCase().includes(trimmedQuery))) {
        return true;
      }
      return false;
    });
  }, [visibleCategories, trimmedQuery]);

  const matchingSearchProducts = useMemo(() => {
    if (!trimmedQuery) return [];
    return allLiveProducts.filter((item) => {
      if (item.name.toLowerCase().includes(trimmedQuery)) return true;
      if (item.category.toLowerCase().includes(trimmedQuery)) return true;
      if ((item.subCategory || "").toLowerCase().includes(trimmedQuery)) return true;
      if ((item.room || "").toLowerCase().includes(trimmedQuery)) return true;
      return false;
    });
  }, [allLiveProducts, trimmedQuery]);

  // Backward-compatible ?category= selection
  const activeCategory: ProductCategory | undefined = useMemo(() => {
    if (!isCategorySelected) return undefined;
    return findCategoryByParam(visibleCategories, selectedCatSlug);
  }, [isCategorySelected, visibleCategories, selectedCatSlug]);

  const selectedCategoryAllProducts = useMemo(() => {
    if (!isCategorySelected) return [];
    const target = activeCategory || selectedCatSlug;
    return allLiveProducts.filter((item) =>
      productMatchesProductCategory(toCategoryMatchable(item), target)
    );
  }, [isCategorySelected, activeCategory, selectedCatSlug, allLiveProducts]);

  const selectedCategoryProducts = useMemo(() => {
    if (selectedSubSlug === "all") return selectedCategoryAllProducts;
    return selectedCategoryAllProducts.filter((item) =>
      productMatchesCategorySub(toCategoryMatchable(item), selectedSubSlug)
    );
  }, [selectedCategoryAllProducts, selectedSubSlug]);

  const navigateSafeUrl = (rawUrl: string | undefined, fallbackPath: string) => {
    const safe = sanitizeCategoryUrl(rawUrl);
    if (!safe) {
      navigate(fallbackPath);
      return;
    }
    if (safe.startsWith("/") && !safe.startsWith("//")) {
      navigate(safe);
      return;
    }
    window.location.assign(safe);
  };

  const handlePrimaryClick = (cat: ProductCategory) => {
    navigateSafeUrl(cat.ctaUrl, `/categories/${encodeURIComponent(cat.slug)}`);
  };

  const handleQuickUploadImage = async (cat: ProductCategory, file: File) => {
    setUploadingCategoryId(cat.CategoryID);
    try {
      const url = await uploadCategoryImageFile(file);
      await AxiosConfig.put(`/products/categories/${encodeURIComponent(cat.CategoryID)}`, {
        coverImage: url,
      });
      window.dispatchEvent(new Event("innovista-api-cache-clear"));
      window.dispatchEvent(new Event(CATEGORIES_UPDATED_EVENT));
      await refreshCategories();
      message.success(`Updated cover photo for "${cat.name}".`);
    } catch (err) {
      message.error((err as Error).message || "Could not update category image.");
    } finally {
      setUploadingCategoryId(null);
    }
  };

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    const next = new URLSearchParams(searchParams);
    if (value.trim()) {
      next.set("q", value.trim());
    } else {
      next.delete("q");
    }
    setSearchParams(next, { replace: true });
  };

  const handleSelectSubParam = (subSlug: string) => {
    const next = new URLSearchParams(searchParams);
    if (subSlug === "all") {
      next.delete("sub");
    } else {
      next.set("sub", subSlug);
    }
    setSearchParams(next, { replace: true });
  };

  const handleResetCategoryParam = () => {
    const next = new URLSearchParams(searchParams);
    next.delete("category");
    next.delete("sub");
    setSearchParams(next, { replace: true });
  };

  const headingText = landingCms.categoriesHeading?.trim() || "Shop by Category";

  const productGridClass =
    productCardSize === "compact"
      ? "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 sm:gap-5"
      : productCardSize === "large"
      ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5"
      : "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 sm:gap-5 xl:gap-6";

  const displayCategoryName =
    activeCategory?.name ||
    decodeURIComponent(selectedCatSlug)
      .replace(/-/g, " ")
      .replace(/\b\w/g, (c) => c.toUpperCase());

  return (
    <div className="w-full bg-white text-neutral-950 flex flex-col min-h-screen">
      <PageMetadata
        title={
          isCategorySelected
            ? `${displayCategoryName} — Perry Matilda`
            : `${headingText} — Perry Matilda`
        }
        description={
          landingCms.categoriesTagline ||
          "Explore curated furniture categories, handcrafted chairs, modular sofas, and custom studio collections from Perry Matilda."
        }
        canonicalPath={
          isCategorySelected
            ? `/categories?category=${encodeURIComponent(selectedCatSlug)}`
            : "/categories"
        }
        ogImage={visibleCategories[0]?.coverImage || "/assets/furnish/furnish_irul_chair_1796498690100.jpg"}
      />

      {/* Optional Top Hero Slideshow (off by default to open directly on SHOP BY CATEGORY) */}
      {landingCms.showHeroBanner === true && (
        <ShowcaseHeroSlideshow
          slides={landingCms.heroSlides}
          slideshowSpeedMs={landingCms.slideshowSpeedMs}
          heroTheme={landingCms.heroTheme}
          ariaLabel="Perry Matilda Category Showcase Slideshow"
          hideSubheadline
          adminManageTo="/ProductCategoriesAdmin?tab=slideshow"
          adminManageLabel="Edit Slideshow"
        />
      )}

      {/* 1. EDITORIAL CATEGORY OVERVIEW */}
      {!isCategorySelected && (
        <section className="w-full max-w-[1600px] mx-auto px-4 sm:px-8 lg:px-12 pt-8 sm:pt-10 pb-14 sm:pb-16">
          {/* Header Row */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 sm:pb-6">
            <div className="min-w-0">
              <h1 className="text-2xl sm:text-3xl lg:text-[34px] font-extrabold tracking-[0.04em] text-neutral-950 uppercase leading-tight m-0">
                {headingText}
              </h1>
              {landingCms.categoriesTagline && (
                <p className="text-xs sm:text-sm text-neutral-600 mt-1.5 mb-0 max-w-2xl">
                  {landingCms.categoriesTagline}
                </p>
              )}
            </div>

            {/* Compact Search, Grid Toggle & Operator Actions */}
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <div className="relative w-full sm:w-56 md:w-64">
                <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400 text-sm pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => handleSearchChange(e.target.value)}
                  placeholder="Search categories or items..."
                  aria-label="Search categories or products"
                  className="w-full h-10 pl-9 pr-8 rounded-none border border-neutral-300 bg-white text-xs sm:text-[13px] text-neutral-950 placeholder:text-neutral-400 focus:border-neutral-950 focus:outline-none transition-colors"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => handleSearchChange("")}
                    aria-label="Clear category search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-950 bg-transparent border-0 p-0 cursor-pointer"
                  >
                    <FiX className="text-sm" />
                  </button>
                )}
              </div>

              {/* 2 Col / 3 Col Toggle (Desktop) */}
              <div
                className="hidden md:inline-flex items-center border border-neutral-300 bg-white"
                role="group"
                aria-label="Category grid columns"
              >
                <button
                  type="button"
                  onClick={() => setGridCols(2)}
                  aria-pressed={gridCols === 2}
                  title="2-column layout"
                  className={`inline-flex items-center gap-1.5 h-10 px-3 text-xs font-bold border-0 rounded-none cursor-pointer transition-colors whitespace-nowrap ${
                    gridCols === 2
                      ? "bg-neutral-950 text-white"
                      : "bg-white text-neutral-700 hover:bg-neutral-100"
                  }`}
                >
                  <FiColumns className="text-xs" />
                  <span>2</span>
                </button>
                <button
                  type="button"
                  onClick={() => setGridCols(3)}
                  aria-pressed={gridCols === 3}
                  title="3-column layout"
                  className={`inline-flex items-center gap-1.5 h-10 px-3 text-xs font-bold border-0 border-l border-neutral-300 rounded-none cursor-pointer transition-colors whitespace-nowrap ${
                    gridCols === 3
                      ? "bg-neutral-950 text-white"
                      : "bg-white text-neutral-700 hover:bg-neutral-100"
                  }`}
                >
                  <FiGrid className="text-xs" />
                  <span>3</span>
                </button>
              </div>

              {/* Operator Controls */}
              {isOperator && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCategory(null);
                      setEditorOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-none bg-[#0e4b5d] hover:bg-neutral-950 text-white text-xs font-bold tracking-wide border-0 cursor-pointer transition-colors whitespace-nowrap"
                  >
                    <FiPlus className="text-sm" />
                    <span>Add Category</span>
                  </button>
                  <Link
                    to="/ProductCategoriesAdmin?tab=categories"
                    className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-none border border-neutral-300 bg-white hover:border-neutral-950 text-neutral-900 text-xs font-bold tracking-wide no-underline transition-colors whitespace-nowrap"
                  >
                    <FiSliders className="text-xs" />
                    <span>Admin</span>
                  </Link>
                </>
              )}
            </div>
          </div>

          {/* Categories Editorial Grid */}
          {filteredCategories.length > 0 && (
            <div
              className={`grid grid-cols-1 md:grid-cols-2 ${
                gridCols === 3 ? "lg:grid-cols-3" : ""
              } gap-5 sm:gap-6 lg:gap-7`}
            >
              {filteredCategories.map((cat) => (
                <CategoryCard
                  key={cat.CategoryID}
                  category={cat}
                  variant="editorial"
                  showDetails={false}
                  isOperator={isOperator}
                  uploading={uploadingCategoryId === cat.CategoryID}
                  onPrimaryClick={handlePrimaryClick}
                  onQuickUploadImage={(c, file) => void handleQuickUploadImage(c, file)}
                  onEdit={(c) => {
                    setEditingCategory(c);
                    setEditorOpen(true);
                  }}
                />
              ))}
            </div>
          )}

          {/* Matching Products When Searching */}
          {trimmedQuery && matchingSearchProducts.length > 0 && (
            <div className="mt-12 pt-8 border-t border-neutral-200 space-y-5">
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <h2 className="text-lg sm:text-xl font-extrabold uppercase tracking-[0.04em] text-neutral-950 m-0">
                  Matching Products ({matchingSearchProducts.length})
                </h2>
                <Link
                  to={`/shop?q=${encodeURIComponent(searchQuery.trim())}`}
                  className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-neutral-800 hover:text-neutral-950 hover:underline underline-offset-4 no-underline"
                >
                  <span>View all in Shop</span>
                  <FiArrowRight className="text-xs" />
                </Link>
              </div>
              <div className={productGridClass}>
                {matchingSearchProducts.map((item) => (
                  <UnifiedProductCard key={item.id} item={item} size="default" />
                ))}
              </div>
            </div>
          )}

          {/* Empty State When Nothing Matches */}
          {filteredCategories.length === 0 && matchingSearchProducts.length === 0 && (
            <div className="border border-neutral-200 bg-neutral-50/50 py-16 px-6 text-center space-y-3">
              <h2 className="text-base font-bold text-neutral-900 m-0">
                {trimmedQuery
                  ? `No categories or products found for "${searchQuery.trim()}"`
                  : "No categories available yet"}
              </h2>
              <p className="text-xs sm:text-sm text-neutral-600 max-w-md mx-auto m-0">
                {trimmedQuery
                  ? "Try clearing your search or browse the complete showroom catalog."
                  : "Add a category to showcase your linked furniture collections."}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                {trimmedQuery && (
                  <button
                    type="button"
                    onClick={() => handleSearchChange("")}
                    className="h-10 px-5 rounded-none bg-neutral-950 text-white text-xs font-bold uppercase tracking-wider border-0 cursor-pointer hover:bg-[#0e4b5d] transition-colors"
                  >
                    Clear Search
                  </button>
                )}
                <Link
                  to="/shop"
                  className="inline-flex items-center h-10 px-5 rounded-none border border-neutral-300 bg-white text-neutral-900 text-xs font-bold uppercase tracking-wider no-underline hover:border-neutral-950 transition-colors"
                >
                  Browse Shop
                </Link>
                {isOperator && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCategory(null);
                      setEditorOpen(true);
                    }}
                    className="h-10 px-5 rounded-none bg-[#0e4b5d] text-white text-xs font-bold uppercase tracking-wider border-0 cursor-pointer hover:bg-neutral-950 transition-colors"
                  >
                    Add Category
                  </button>
                )}
              </div>
            </div>
          )}
        </section>
      )}

      {/* 2. BACKWARD-COMPATIBLE ?category= VIEW */}
      {isCategorySelected && (
        <section className="w-full max-w-[1600px] mx-auto px-4 sm:px-8 lg:px-12 pt-7 pb-14 space-y-6">
          <div className="border-b border-neutral-200 pb-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleResetCategoryParam}
                  className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-none border border-neutral-300 bg-white hover:border-neutral-950 text-neutral-900 text-xs font-bold cursor-pointer transition-colors whitespace-nowrap"
                >
                  <FiArrowLeft className="text-sm" />
                  <span>All Categories</span>
                </button>
                <div>
                  <div className="text-xs text-neutral-600 tabular-nums">
                    {selectedCategoryAllProducts.length}{" "}
                    {selectedCategoryAllProducts.length === 1 ? "Product" : "Products"}
                  </div>
                  <h1 className="text-2xl sm:text-3xl font-extrabold uppercase tracking-[0.04em] text-neutral-950 m-0">
                    {displayCategoryName}
                  </h1>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <div className="hidden sm:inline-flex items-center border border-neutral-300">
                  {(["compact", "default", "large"] as const).map((sz, idx) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setProductCardSize(sz)}
                      className={`h-9 px-3 text-[11px] font-bold capitalize border-0 ${
                        idx > 0 ? "border-l border-neutral-300" : ""
                      } cursor-pointer transition-colors ${
                        productCardSize === sz
                          ? "bg-neutral-950 text-white"
                          : "bg-white text-neutral-700 hover:bg-neutral-100"
                      }`}
                    >
                      {sz}
                    </button>
                  ))}
                </div>
                {activeCategory && (
                  <Link
                    to={`/categories/${encodeURIComponent(activeCategory.slug)}`}
                    className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-none bg-neutral-950 hover:bg-[#0e4b5d] text-white text-xs font-bold no-underline transition-colors whitespace-nowrap"
                  >
                    <span>Open Category Page</span>
                    <FiArrowRight className="text-xs" />
                  </Link>
                )}
                {isOperator && (
                  <button
                    type="button"
                    onClick={() => setCardColorModalOpen(true)}
                    className="inline-flex items-center gap-1.5 h-9 px-3 rounded-none border border-neutral-300 bg-white hover:border-neutral-950 text-xs font-bold text-neutral-900 cursor-pointer whitespace-nowrap"
                  >
                    <FiSliders className="text-xs" />
                    <span>Card Colors</span>
                  </button>
                )}
              </div>
            </div>

            {activeCategory && (activeCategory.subcategories || []).length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleSelectSubParam("all")}
                  className={`h-9 px-3.5 rounded-none text-xs font-bold border cursor-pointer transition-colors whitespace-nowrap ${
                    selectedSubSlug === "all"
                      ? "bg-neutral-950 text-white border-neutral-950"
                      : "bg-white text-neutral-700 border-neutral-300 hover:border-neutral-950"
                  }`}
                >
                  All {activeCategory.name} ({selectedCategoryAllProducts.length})
                </button>
                {(activeCategory.subcategories || []).map((sub) => {
                  const subCount = selectedCategoryAllProducts.filter((item) =>
                    productMatchesCategorySub(toCategoryMatchable(item), sub.slug)
                  ).length;
                  const active = selectedSubSlug === sub.slug;
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => handleSelectSubParam(sub.slug)}
                      className={`h-9 px-3.5 rounded-none text-xs font-semibold border cursor-pointer transition-colors whitespace-nowrap ${
                        active
                          ? "bg-neutral-950 text-white border-neutral-950"
                          : "bg-white text-neutral-700 border-neutral-300 hover:border-neutral-950"
                      }`}
                    >
                      {sub.name} ({subCount})
                    </button>
                  );
                })}
                {selectedSubSlug !== "all" && (
                  <button
                    type="button"
                    onClick={() => handleSelectSubParam("all")}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#0e4b5d] hover:underline bg-transparent border-0 cursor-pointer ml-auto"
                  >
                    <FiRotateCcw className="text-[11px]" />
                    <span>Reset</span>
                  </button>
                )}
              </div>
            )}
          </div>

          <PageAdBannerSlideshow pageKey="category" />

          {selectedCategoryProducts.length === 0 ? (
            <div className="border border-neutral-200 bg-neutral-50/50 py-14 px-6 text-center space-y-3">
              <h2 className="text-base font-bold text-neutral-900 m-0">
                No products match this selection
              </h2>
              <p className="text-xs sm:text-sm text-neutral-600 max-w-sm mx-auto m-0">
                Try clearing the subcategory filter or exploring all categories.
              </p>
              <button
                type="button"
                onClick={() =>
                  selectedSubSlug !== "all"
                    ? handleSelectSubParam("all")
                    : handleResetCategoryParam()
                }
                className="h-10 px-5 rounded-none bg-neutral-950 text-white text-xs font-bold uppercase tracking-wider border-0 cursor-pointer hover:bg-[#0e4b5d]"
              >
                {selectedSubSlug !== "all" ? "Show All Products" : "Back to Categories"}
              </button>
            </div>
          ) : (
            <div className={productGridClass}>
              {selectedCategoryProducts.map((item) => (
                <UnifiedProductCard key={item.id} item={item} size={productCardSize} />
              ))}
            </div>
          )}
        </section>
      )}

      {/* 3. WHY CHOOSE US INFOGRAPHIC */}
      <div className="border-t border-neutral-200 bg-white mt-auto">
        <WhyChooseUsInfographic
          heading={landingCms.whyChooseHeading}
          items={landingCms.whyChooseUs}
        />
      </div>

      {/* Operator Category Editor Modal */}
      {isOperator && (
        <>
          <CategoryEditorModal
            open={editorOpen}
            onClose={() => {
              setEditorOpen(false);
              setEditingCategory(null);
            }}
            category={editingCategory}
            allCategories={categories}
            defaultHeroTheme={landingCms.heroTheme}
            onSaved={() => {
              void refreshCategories();
              void loadLandingCms();
            }}
          />
          <ProductCardColorModal
            open={cardColorModalOpen}
            onClose={() => setCardColorModalOpen(false)}
          />
        </>
      )}
    </div>
  );
}
