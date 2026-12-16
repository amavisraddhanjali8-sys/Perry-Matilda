import { useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { App as AntdApp } from "antd";
import {
  FiArrowRight,
  FiEdit2,
  FiEyeOff,
  FiLayers,
  FiLink2,
  FiRotateCcw,
  FiSearch,
  FiShoppingBag,
  FiUpload,
  FiX,
} from "react-icons/fi";
import AxiosConfig from "../Context/AxiosConfig";
import { useAuth } from "../Context/AuthContext";
import { useFurniture } from "../Context/useFurniture";
import { isOperatorRole } from "../../../shared/roleHelpers";
import { buildSignupRedirectUrl } from "../utils/authHelpers";
import { uploadCategoryImageFile } from "../utils/productMediaUpload";
import ShowcaseHeroSlideshow from "../components/ShowcaseHeroSlideshow";
import PageAdBannerSlideshow from "../components/PageAdBannerSlideshow";
import RequestQuoteModal from "../components/RequestQuoteModal";
import PageMetadata from "../components/PageMetadata";
import CategoryCard from "../components/CategoryCard";
import CategoryEditorModal, { type CategoryEditorSection } from "../components/CategoryEditorModal";
import UnifiedProductCard, { type CardSizeOption } from "../components/UnifiedProductCard";
import {
  CATEGORIES_UPDATED_EVENT,
  DEFAULT_PRODUCT_CATEGORIES,
  createDefaultCategorySlides,
  findCategoryByParam,
  normalizeProductCategory,
  productMatchesCategorySub,
  productMatchesProductCategory,
  type ProductCategory,
} from "../../../shared/productCatalogHelpers";
import { buildLiveUnifiedItems, toCategoryMatchable } from "../data/platformTaxonomy";

type CategorySortOption = "featured" | "price-asc" | "price-desc" | "rating" | "name-asc";

export default function CategoryLanding() {
  const { message } = AntdApp.useApp();
  const { slug } = useParams<{ slug?: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, isLoggedIn } = useAuth();
  const isOperator = isOperatorRole(user?.role);

  const {
    categories,
    products,
    designProducts,
    formatPrice,
    unifiedVersion,
    refreshCategories,
  } = useFurniture();

  const coverUploadRef = useRef<HTMLInputElement | null>(null);
  const [quoteModalOpen, setQuoteModalOpen] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editorSection, setEditorSection] = useState<CategoryEditorSection>("details");

  const [innerQuery, setInnerQuery] = useState("");
  const [onSaleOnly, setOnSaleOnly] = useState(false);
  const [sortBy, setSortBy] = useState<CategorySortOption>("featured");
  const [cardSize, setCardSize] = useState<CardSizeOption>("default");

  const rawParam = slug || searchParams.get("category") || "";
  const selectedSub = searchParams.get("sub") || "all";

  const visibleCategories = useMemo(() => {
    const sorted = [...categories].sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
    return isOperator ? sorted : sorted.filter((c) => c.isActive !== false);
  }, [categories, isOperator]);

  const matchedCategory = useMemo(
    () => findCategoryByParam(isOperator ? categories : visibleCategories, rawParam),
    [isOperator, categories, visibleCategories, rawParam]
  );

  const activeCategory: ProductCategory = useMemo(() => {
    if (matchedCategory) return matchedCategory;
    if (rawParam) {
      const displayTitle = decodeURIComponent(rawParam)
        .replace(/-/g, " ")
        .replace(/\b\w/g, (c) => c.toUpperCase());
      return normalizeProductCategory({
        CategoryID: `custom-${rawParam}`,
        name: displayTitle,
        slug: rawParam,
        heroSlides: createDefaultCategorySlides(
          displayTitle,
          "Curated contemporary seating and handcrafted studio furnishings.",
          "/assets/furnish/furnish_irul_chair_1796498690100.jpg"
        ),
      });
    }
    return visibleCategories[0] || DEFAULT_PRODUCT_CATEGORIES[0];
  }, [matchedCategory, rawParam, visibleCategories]);

  const isSavedCategory = Boolean(matchedCategory);

  const categorySlides = useMemo(() => {
    if (activeCategory.heroSlides && activeCategory.heroSlides.length > 0) {
      return activeCategory.heroSlides;
    }
    return createDefaultCategorySlides(
      activeCategory.name,
      activeCategory.tagline,
      activeCategory.coverImage
    );
  }, [activeCategory]);

  const allLiveProducts = useMemo(() => {
    void unifiedVersion;
    return buildLiveUnifiedItems(products, designProducts);
  }, [products, designProducts, unifiedVersion]);

  const categoryProductsAll = useMemo(() => {
    return allLiveProducts.filter((item) =>
      productMatchesProductCategory(toCategoryMatchable(item), activeCategory)
    );
  }, [allLiveProducts, activeCategory]);

  const startingPriceLabel = useMemo(() => {
    const prices = categoryProductsAll.map((i) => i.price).filter((p) => p > 0);
    if (prices.length === 0) return undefined;
    return formatPrice(Math.min(...prices));
  }, [categoryProductsAll, formatPrice]);

  const subcategoryCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const sub of activeCategory.subcategories || []) {
      const count = categoryProductsAll.filter((item) =>
        productMatchesCategorySub(toCategoryMatchable(item), sub.slug)
      ).length;
      map.set(sub.slug, count);
    }
    return map;
  }, [activeCategory.subcategories, categoryProductsAll]);

  const filteredProducts = useMemo(() => {
    const q = innerQuery.trim().toLowerCase();
    const list = categoryProductsAll.filter((item) => {
      if (selectedSub !== "all" && !productMatchesCategorySub(toCategoryMatchable(item), selectedSub)) {
        return false;
      }
      if (onSaleOnly && !item.isOnSale) return false;
      if (q) {
        const match =
          item.name.toLowerCase().includes(q) ||
          (item.subCategory || "").toLowerCase().includes(q) ||
          (item.room || "").toLowerCase().includes(q) ||
          item.colors.some((c) => c.name.toLowerCase().includes(q));
        if (!match) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === "price-asc") return a.price - b.price;
      if (sortBy === "price-desc") return b.price - a.price;
      if (sortBy === "rating") return (b.rating || 0) - (a.rating || 0);
      if (sortBy === "name-asc") return a.name.localeCompare(b.name);
      return (b.isBestSeller ? 1 : 0) - (a.isBestSeller ? 1 : 0);
    });
  }, [categoryProductsAll, selectedSub, onSaleOnly, innerQuery, sortBy]);

  const siblingCategories = useMemo(
    () =>
      visibleCategories
        .filter((cat) => cat.CategoryID !== activeCategory.CategoryID)
        .slice(0, 6),
    [visibleCategories, activeCategory.CategoryID]
  );

  const hasActiveFilters =
    selectedSub !== "all" || onSaleOnly || innerQuery.trim().length > 0;

  const setSubParam = (subSlug: string) => {
    const next = new URLSearchParams(searchParams);
    if (subSlug === "all") {
      next.delete("sub");
    } else {
      next.set("sub", subSlug);
    }
    setSearchParams(next, { replace: true });
  };

  const handleClearFilters = () => {
    setInnerQuery("");
    setOnSaleOnly(false);
    setSubParam("all");
  };

  const handleRequestQuote = () => {
    if (!isLoggedIn) {
      message.info("Please create a customer account to request a quotation.");
      navigate(buildSignupRedirectUrl(`${location.pathname}${location.search}`, "quote"));
      return;
    }
    setQuoteModalOpen(true);
  };

  const openEditor = (section: CategoryEditorSection) => {
    setEditorSection(section);
    setEditorOpen(true);
  };

  const handleQuickCoverUpload = async (file: File) => {
    if (!isSavedCategory) return;
    setUploadingCover(true);
    try {
      const url = await uploadCategoryImageFile(file);
      await AxiosConfig.put(
        `/products/categories/${encodeURIComponent(activeCategory.CategoryID)}`,
        { coverImage: url }
      );
      window.dispatchEvent(new Event("innovista-api-cache-clear"));
      window.dispatchEvent(new Event(CATEGORIES_UPDATED_EVENT));
      await refreshCategories();
      message.success(`Updated cover photo for "${activeCategory.name}".`);
    } catch (err) {
      message.error((err as Error).message || "Could not upload cover photo.");
    } finally {
      setUploadingCover(false);
    }
  };

  const productGridClass =
    cardSize === "compact"
      ? "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 sm:gap-5"
      : cardSize === "large"
      ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 sm:gap-6"
      : "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 sm:gap-5 xl:gap-6";

  const subcategories = activeCategory.subcategories || [];

  return (
    <div className="w-full bg-white text-neutral-950 flex flex-col min-h-screen">
      <PageMetadata
        title={`${activeCategory.name} — Perry Matilda`}
        description={
          activeCategory.tagline ||
          `Explore ${activeCategory.name} handcrafted furniture and curated living pieces from Perry Matilda.`
        }
        canonicalPath={`/categories/${encodeURIComponent(activeCategory.slug)}`}
        ogImage={activeCategory.coverImage}
      />

      {/* 1. Category Hero Slideshow */}
      <ShowcaseHeroSlideshow
        slides={categorySlides}
        slideshowSpeedMs={activeCategory.slideshowSpeedMs}
        heroTheme={activeCategory.heroTheme}
        ariaLabel={`${activeCategory.name} Category Slideshow`}
        eyebrowText={activeCategory.badgeText || "Category Collection"}
        backLink={{ label: "All Categories", to: "/categories" }}
        adminManageTo={
          isSavedCategory
            ? `/ProductCategoriesAdmin?tab=categories&edit=${encodeURIComponent(
                activeCategory.CategoryID
              )}&section=colors`
            : "/ProductCategoriesAdmin?tab=categories"
        }
        adminManageLabel="Edit Slideshow"
      />

      {/* 2. Flush Editorial Summary Bar & Category Switcher */}
      <section className="w-full max-w-[1600px] mx-auto px-4 sm:px-8 lg:px-12 pt-7 pb-4 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 pb-5 border-b border-neutral-200">
          <div className="space-y-2 max-w-3xl min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-neutral-600 tabular-nums">
              <span className="font-bold text-neutral-900">
                {categoryProductsAll.length}{" "}
                {categoryProductsAll.length === 1 ? "Product" : "Products"}
              </span>
              {startingPriceLabel && (
                <>
                  <span aria-hidden="true" className="text-neutral-300">
                    ·
                  </span>
                  <span>From {startingPriceLabel}</span>
                </>
              )}
              {activeCategory.isActive === false && (
                <>
                  <span aria-hidden="true" className="text-neutral-300">
                    ·
                  </span>
                  <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                    <FiEyeOff className="text-xs" />
                    <span>Hidden from shoppers</span>
                  </span>
                </>
              )}
              {(activeCategory.specHighlights || []).map((spec, idx) => (
                <span key={`${spec}-${idx}`} className="inline-flex items-center gap-2">
                  <span aria-hidden="true" className="text-neutral-300">
                    ·
                  </span>
                  <span className="text-[#0e4b5d] font-medium">{spec}</span>
                </span>
              ))}
            </div>

            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold uppercase tracking-[0.04em] text-neutral-950 m-0 leading-tight">
              {activeCategory.name}
            </h1>

            {activeCategory.description && (
              <p className="text-xs sm:text-sm text-neutral-600 leading-relaxed m-0 max-w-2xl">
                {activeCategory.description}
              </p>
            )}
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Link
              to={`/shop?category=${encodeURIComponent(activeCategory.slug)}`}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-none border border-neutral-950 bg-white hover:bg-neutral-950 text-neutral-950 hover:text-white text-xs font-bold uppercase tracking-wider no-underline transition-colors whitespace-nowrap"
            >
              <FiShoppingBag className="text-xs" />
              <span>View in Shop</span>
            </Link>

            <button
              type="button"
              onClick={handleRequestQuote}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-none bg-neutral-950 hover:bg-[#0e4b5d] text-white text-xs font-bold uppercase tracking-wider border-0 cursor-pointer transition-colors whitespace-nowrap"
            >
              <FiLayers className="text-xs" />
              <span>Request Quote</span>
            </button>

            {isOperator && isSavedCategory && (
              <>
                <input
                  ref={coverUploadRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif,image/avif,image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleQuickCoverUpload(f);
                    e.target.value = "";
                  }}
                />
                <button
                  type="button"
                  disabled={uploadingCover}
                  onClick={() => coverUploadRef.current?.click()}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-none border border-neutral-300 bg-neutral-50 hover:border-neutral-950 text-neutral-900 text-xs font-bold cursor-pointer transition-colors whitespace-nowrap disabled:opacity-60"
                >
                  <FiUpload className="text-xs" />
                  <span>{uploadingCover ? "Uploading..." : "Upload Cover"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => openEditor("products")}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-none border border-neutral-300 bg-neutral-50 hover:border-neutral-950 text-neutral-900 text-xs font-bold cursor-pointer transition-colors whitespace-nowrap"
                >
                  <FiLink2 className="text-xs" />
                  <span>Link Products</span>
                </button>
                <button
                  type="button"
                  onClick={() => openEditor("details")}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-none border border-[#0e4b5d] bg-[#0e4b5d]/5 hover:bg-[#0e4b5d] text-[#0e4b5d] hover:text-white text-xs font-bold cursor-pointer transition-colors whitespace-nowrap"
                >
                  <FiEdit2 className="text-xs" />
                  <span>Edit Category</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Instant Category Switcher Strip */}
        <div
          className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1"
          role="navigation"
          aria-label="Switch category"
        >
          {visibleCategories.map((cat) => {
            const isCurrent = cat.CategoryID === activeCategory.CategoryID;
            return (
              <button
                key={cat.CategoryID}
                type="button"
                onClick={() => {
                  setInnerQuery("");
                  setOnSaleOnly(false);
                  navigate(`/categories/${encodeURIComponent(cat.slug)}`);
                }}
                aria-current={isCurrent ? "page" : undefined}
                className={`min-h-[40px] px-4 rounded-none text-xs font-bold uppercase tracking-wider border cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                  isCurrent
                    ? "bg-neutral-950 text-white border-neutral-950"
                    : "bg-white text-neutral-700 border-neutral-200 hover:border-neutral-950 hover:text-neutral-950"
                }`}
              >
                {cat.name}
                {cat.isActive === false ? " (Hidden)" : ""}
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. Working Product Toolbar & Grid */}
      <section className="w-full max-w-[1600px] mx-auto px-4 sm:px-8 lg:px-12 pb-16 space-y-5 flex-1">
        <PageAdBannerSlideshow pageKey="category" />

        {/* Subcategory & Filter Toolbar */}
        <div className="flex flex-col gap-3 py-3 border-y border-neutral-200">
          {subcategories.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSubParam("all")}
                className={`min-h-[36px] px-3.5 rounded-none text-xs font-bold border cursor-pointer transition-colors whitespace-nowrap ${
                  selectedSub === "all"
                    ? "bg-[#0e4b5d] text-white border-[#0e4b5d]"
                    : "bg-white text-neutral-700 border-neutral-200 hover:border-neutral-950"
                }`}
              >
                All ({categoryProductsAll.length})
              </button>
              {subcategories.map((sub) => {
                const isActive = selectedSub === sub.slug;
                const count = subcategoryCounts.get(sub.slug) ?? 0;
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => setSubParam(sub.slug)}
                    className={`min-h-[36px] px-3.5 rounded-none text-xs font-semibold border cursor-pointer transition-colors whitespace-nowrap tabular-nums ${
                      isActive
                        ? "bg-[#0e4b5d] text-white border-[#0e4b5d]"
                        : "bg-white text-neutral-700 border-neutral-200 hover:border-neutral-950"
                    }`}
                  >
                    {sub.name} ({count})
                  </button>
                );
              })}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[200px]">
              <div className="relative w-full sm:w-64">
                <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400 text-xs pointer-events-none" />
                <input
                  type="text"
                  value={innerQuery}
                  onChange={(e) => setInnerQuery(e.target.value)}
                  placeholder={`Search in ${activeCategory.name}...`}
                  aria-label={`Search in ${activeCategory.name}`}
                  className="w-full h-9 pl-8 pr-7 rounded-none border border-neutral-300 bg-white text-xs text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-950 focus:outline-none"
                />
                {innerQuery && (
                  <button
                    type="button"
                    onClick={() => setInnerQuery("")}
                    aria-label="Clear search"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-950 bg-transparent border-0 p-0 cursor-pointer"
                  >
                    <FiX className="text-xs" />
                  </button>
                )}
              </div>

              <button
                type="button"
                aria-pressed={onSaleOnly}
                onClick={() => setOnSaleOnly((v) => !v)}
                className={`h-9 px-3 rounded-none text-xs font-bold border cursor-pointer transition-colors whitespace-nowrap ${
                  onSaleOnly
                    ? "bg-neutral-950 text-white border-neutral-950"
                    : "bg-white text-neutral-700 border-neutral-300 hover:border-neutral-950"
                }`}
              >
                On Sale
              </button>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="inline-flex items-center gap-1 h-9 px-2.5 text-xs font-bold text-[#0e4b5d] hover:underline bg-transparent border-0 cursor-pointer whitespace-nowrap"
                >
                  <FiRotateCcw className="text-[11px]" />
                  <span>Clear Filters</span>
                </button>
              )}

              <span className="text-xs text-neutral-500 tabular-nums ml-1">
                Showing {filteredProducts.length} of {categoryProductsAll.length}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-600">
                <span className="uppercase text-[11px] tracking-wider">Sort</span>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as CategorySortOption)}
                  aria-label="Sort category products"
                  className="h-9 px-2.5 rounded-none border border-neutral-300 bg-white text-xs font-semibold text-neutral-900 focus:border-neutral-950 focus:outline-none cursor-pointer"
                >
                  <option value="featured">Featured</option>
                  <option value="price-asc">Price: Low to High</option>
                  <option value="price-desc">Price: High to Low</option>
                  <option value="rating">Top Rated</option>
                  <option value="name-asc">Name: A to Z</option>
                </select>
              </label>

              <div
                className="hidden sm:inline-flex items-center border border-neutral-300"
                role="group"
                aria-label="Product grid density"
              >
                {(["compact", "default", "large"] as const).map((sz, idx) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setCardSize(sz)}
                    className={`h-9 px-2.5 text-[11px] font-bold capitalize border-0 ${
                      idx > 0 ? "border-l border-neutral-300" : ""
                    } cursor-pointer transition-colors ${
                      cardSize === sz
                        ? "bg-neutral-950 text-white"
                        : "bg-white text-neutral-700 hover:bg-neutral-100"
                    }`}
                  >
                    {sz}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Product Grid or Empty State */}
        {filteredProducts.length === 0 ? (
          <div className="border border-neutral-200 bg-neutral-50/50 py-16 px-6 text-center space-y-3">
            <h2 className="text-base font-bold text-neutral-900 m-0">
              {hasActiveFilters
                ? `No ${activeCategory.name.toLowerCase()} match your filters`
                : `No products linked to ${activeCategory.name} yet`}
            </h2>
            <p className="text-xs sm:text-sm text-neutral-600 max-w-md mx-auto m-0">
              {hasActiveFilters
                ? "Reset your active filters to view every piece in this category."
                : "Products matching this category name or explicitly linked from the admin panel appear here automatically."}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="h-10 px-5 rounded-none bg-neutral-950 text-white text-xs font-bold uppercase tracking-wider border-0 cursor-pointer hover:bg-[#0e4b5d]"
                >
                  Clear Filters
                </button>
              )}
              {isOperator && isSavedCategory && (
                <button
                  type="button"
                  onClick={() => openEditor("products")}
                  className="inline-flex items-center gap-1.5 h-10 px-5 rounded-none bg-[#0e4b5d] text-white text-xs font-bold uppercase tracking-wider border-0 cursor-pointer hover:bg-neutral-950"
                >
                  <FiLink2 className="text-xs" />
                  <span>Link Products to This Category</span>
                </button>
              )}
              <Link
                to="/shop"
                className="inline-flex items-center gap-1.5 h-10 px-5 rounded-none border border-neutral-300 bg-white text-neutral-900 text-xs font-bold uppercase tracking-wider no-underline hover:border-neutral-950"
              >
                <span>Browse All Products</span>
                <FiArrowRight className="text-xs" />
              </Link>
            </div>
          </div>
        ) : (
          <div className={productGridClass}>
            {filteredProducts.map((item) => (
              <UnifiedProductCard key={item.id} item={item} size={cardSize} />
            ))}
          </div>
        )}
      </section>

      {/* 4. Explore Other Categories */}
      {siblingCategories.length > 0 && (
        <section className="w-full bg-white border-t border-neutral-200 py-12 sm:py-14">
          <div className="max-w-[1600px] mx-auto px-4 sm:px-8 lg:px-12 space-y-6">
            <div className="flex items-baseline justify-between gap-4">
              <h2 className="text-xl sm:text-2xl font-extrabold uppercase tracking-[0.04em] text-neutral-950 m-0">
                Explore Other Categories
              </h2>
              <Link
                to="/categories"
                className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-neutral-800 hover:text-neutral-950 hover:underline underline-offset-4 no-underline whitespace-nowrap"
              >
                <span>All Categories</span>
                <FiArrowRight className="text-xs" />
              </Link>
            </div>

            <div
              className={`grid grid-cols-1 sm:grid-cols-2 ${
                siblingCategories.length >= 3 ? "lg:grid-cols-3" : ""
              } gap-5 sm:gap-6`}
            >
              {siblingCategories.map((cat) => (
                <CategoryCard
                  key={cat.CategoryID}
                  category={cat}
                  variant="compact"
                  showDetails={false}
                  onPrimaryClick={(c) => navigate(`/categories/${encodeURIComponent(c.slug)}`)}
                />
              ))}
            </div>
          </div>
        </section>
      )}

      <RequestQuoteModal
        open={quoteModalOpen}
        onClose={() => setQuoteModalOpen(false)}
        categoryName={activeCategory.name}
      />

      {isOperator && isSavedCategory && (
        <CategoryEditorModal
          open={editorOpen}
          onClose={() => setEditorOpen(false)}
          category={activeCategory}
          allCategories={categories}
          initialSection={editorSection}
          onSaved={(saved) => {
            void refreshCategories();
            if (saved.slug !== activeCategory.slug) {
              navigate(`/categories/${encodeURIComponent(saved.slug)}`, { replace: true });
            }
          }}
        />
      )}
    </div>
  );
}
