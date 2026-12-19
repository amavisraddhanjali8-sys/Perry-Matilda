import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  FiFilter,
  FiGrid,
  FiList,
  FiRotateCcw,
  FiSearch,
  FiShoppingBag,
  FiSliders,
  FiTag,
  FiX,
} from "react-icons/fi";
import { useAuth } from "../Context/AuthContext";
import { isOperatorRole } from "../../../shared/roleHelpers";
import { useFurniture } from "../Context/useFurniture";
import PageMetadata from "../components/PageMetadata";
import FurnishCustomizerModal from "../components/furnish/FurnishCustomizerModal";
import ShopCategorySidebar, { type ShopFilters } from "../components/ShopCategorySidebar";
import UnifiedProductCard, { type CardSizeOption } from "../components/UnifiedProductCard";
import ProductCardColorModal from "../components/ProductCardColorModal";
import {
  buildLiveUnifiedItems,
  normalizeDesignerStudio,
  resolveUnifiedItemBrand,
  toCategoryMatchable,
  type UnifiedItem,
} from "../data/platformTaxonomy";
import { listAllUnifiedProducts } from "../../../shared/unifiedProductTypes";
import { SUPPORTED_CURRENCY_CODES } from "../../../shared/currencyHelpers";
import {
  findCategoryByParam,
  productMatchesCategorySub,
  productMatchesProductCategory,
} from "../../../shared/productCatalogHelpers";

export default function Shop() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();
  const [cardColorModalOpen, setCardColorModalOpen] = useState(false);
  const {
    categories,
    products,
    designProducts,
    promotions,
    currency,
    setCurrency,
    formatPrice,
    unifiedVersion,
    activeCustomizerProduct,
    closeCustomizer,
  } = useFurniture();

  const activeCategories = useMemo(
    () =>
      [...categories]
        .filter((c) => c.isActive !== false)
        .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0)),
    [categories]
  );

  // Combine EVERY product in the system (furniture catalog, overrides, admin-created unified & design items), respecting deletes
  const allPlatformItems: UnifiedItem[] = useMemo(() => {
    void unifiedVersion;
    return buildLiveUnifiedItems(products, designProducts);
  }, [designProducts, products, unifiedVersion]);

  // Compute maximum catalog price in USD
  const maxCatalogPrice = useMemo(() => {
    const prices = allPlatformItems.map((i) => i.price).filter((p) => p > 0);
    return prices.length > 0 ? Math.max(...prices) : 500000;
  }, [allPlatformItems]);

  // Comprehensive filter state
  const [filters, setFilters] = useState<ShopFilters>(() => ({
    department: (searchParams.get("dept") as ShopFilters["department"]) || "all",
    categorySlug: searchParams.get("category") || "all",
    subCategorySlug: searchParams.get("sub") || "all",
    room: searchParams.get("room") || "all",
    minPrice: 0,
    maxPrice: maxCatalogPrice,
    colorFamily: "all",
    brand: searchParams.get("brand") || "all",
    onSaleOnly: searchParams.get("sale") === "true",
    bestSellerOnly: false,
    has3dOnly: false,
    bundleOnly: false,
    giftOnly: false,
    voucherOnly: false,
  }));

  const [searchQuery, setSearchQuery] = useState<string>(searchParams.get("q") || "");
  const [sortOrder, setSortOrder] = useState<"featured" | "price-asc" | "price-desc" | "rating" | "name-asc">("featured");
  const [cardSize, setCardSize] = useState<CardSizeOption>("default");
  const [viewLayout, setViewLayout] = useState<"grid" | "horizontal">(() =>
    searchParams.get("q") ? "horizontal" : "grid"
  );
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [showDesktopSidebar, setShowDesktopSidebar] = useState(false);

  // Sync URL query params with filter state
  useEffect(() => {
    const qParam = searchParams.get("q");
    const catParam = searchParams.get("category") || "all";
    const subParam = searchParams.get("sub") || "all";
    const deptParam = (searchParams.get("dept") as ShopFilters["department"]) || "all";
    const roomParam = searchParams.get("room") || "all";
    const brandParam = searchParams.get("brand") || "all";
    const saleParam = searchParams.get("sale") === "true";

    setSearchQuery(qParam || "");
    setFilters((prev) => ({
      ...prev,
      categorySlug: catParam,
      subCategorySlug: subParam,
      department: deptParam,
      room: roomParam,
      brand: brandParam,
      onSaleOnly: saleParam,
    }));
  }, [searchParams]);

  // Sync state back to URL shallowly
  const updateQueryParam = (key: string, value: string | null) => {
    const next = new URLSearchParams(searchParams);
    if (!value || value === "all" || value === "false") {
      next.delete(key);
    } else {
      next.set(key, value);
    }
    setSearchParams(next, { replace: true });
  };

  const handleFilterChange = (newFilters: ShopFilters) => {
    setFilters(newFilters);
    const next = new URLSearchParams(searchParams);
    const pairs: Array<[string, string | null]> = [
      ["dept", newFilters.department],
      ["category", newFilters.categorySlug],
      ["sub", newFilters.subCategorySlug],
      ["room", newFilters.room],
      ["brand", newFilters.brand || null],
      ["sale", newFilters.onSaleOnly ? "true" : null],
    ];
    for (const [k, v] of pairs) {
      if (!v || v === "all" || v === "false") {
        next.delete(k);
      } else {
        next.set(k, v);
      }
    }
    setSearchParams(next, { replace: true });
  };

  const handleResetAllFilters = () => {
    const resetState: ShopFilters = {
      department: "all",
      categorySlug: "all",
      subCategorySlug: "all",
      room: "all",
      minPrice: 0,
      maxPrice: maxCatalogPrice,
      colorFamily: "all",
      brand: "all",
      onSaleOnly: false,
      bestSellerOnly: false,
      has3dOnly: false,
      bundleOnly: false,
      giftOnly: false,
      voucherOnly: false,
    };
    setFilters(resetState);
    setSearchQuery("");
    setSortOrder("featured");
    setSearchParams({}, { replace: true });
  };

  const activeFilterCategory = useMemo(
    () =>
      filters.categorySlug === "all"
        ? undefined
        : findCategoryByParam(categories, filters.categorySlug),
    [categories, filters.categorySlug]
  );

  // Filtered and sorted items across the entire platform
  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const unifiedAll = listAllUnifiedProducts(products, designProducts);
    const unifiedMap = new Map(unifiedAll.map((u) => [u.id.toLowerCase(), u]));

    const result = allPlatformItems.filter((item) => {
      const lookupId =
        item.department === "architectural"
          ? String(item.numericId || item.id.replace(/^arch-/, ""))
          : String(item.rawFurniture?.id || item.id.replace(/^furn-/, ""));
      const uRecord = unifiedMap.get(lookupId.toLowerCase()) || unifiedMap.get(item.id.toLowerCase());

      if (filters.department !== "all" && item.department !== filters.department) {
        return false;
      }
      if (filters.categorySlug !== "all") {
        const matchTarget = activeFilterCategory || filters.categorySlug;
        if (!productMatchesProductCategory(toCategoryMatchable(item), matchTarget)) {
          return false;
        }
      }
      if (filters.subCategorySlug !== "all") {
        if (!productMatchesCategorySub(toCategoryMatchable(item), filters.subCategorySlug)) {
          return false;
        }
      }
      if (filters.room !== "all") {
        if (item.department === "furniture" && item.room !== filters.room) {
          return false;
        }
      }
      if (item.price > filters.maxPrice) {
        return false;
      }
      if (filters.colorFamily !== "all") {
        const hasColor = item.colors.some((c) =>
          c.name.toLowerCase().includes(filters.colorFamily.toLowerCase())
        );
        if (!hasColor) return false;
      }
      const itemBrand = resolveUnifiedItemBrand(item, uRecord?.brand);
      const studioName = normalizeDesignerStudio(item.rawFurniture?.designer);

      if (filters.brand && filters.brand !== "all") {
        const targetBrand = filters.brand.trim().toLowerCase();
        const matchesBrand = itemBrand.toLowerCase() === targetBrand;
        const matchesStudio = studioName.length > 0 && studioName.toLowerCase() === targetBrand;
        if (!matchesBrand && !matchesStudio) return false;
      }
      if (filters.onSaleOnly && !item.isOnSale) {
        return false;
      }
      if (filters.bestSellerOnly && !item.isBestSeller) {
        return false;
      }
      if (filters.has3dOnly && !item.has3dModel) {
        return false;
      }
      if (filters.bundleOnly) {
        const hasB = Boolean(uRecord?.bundleOffer?.enabled ?? item.rawFurniture?.bundleOffer?.enabled);
        if (!hasB) return false;
      }
      if (filters.giftOnly) {
        const hasG = Boolean(uRecord?.giftOffer?.enabled || item.isBestSeller || item.price >= 120);
        if (!hasG) return false;
      }
      if (filters.voucherOnly) {
        const hasV = Boolean(uRecord?.vouchers && uRecord.vouchers.length > 0);
        if (!hasV) return false;
      }
      if (q) {
        const nameMatch = item.name.toLowerCase().includes(q);
        const catMatch = item.category.toLowerCase().includes(q);
        const subMatch = (item.subCategory || "").toLowerCase().includes(q);
        const brandMatch = itemBrand.toLowerCase().includes(q);
        const studioMatch = studioName.toLowerCase().includes(q);
        const colorMatch = item.colors.some((c) => c.name.toLowerCase().includes(q));
        const kwMatch = (uRecord?.keywords || []).some((kw) => kw.toLowerCase().includes(q));
        if (!nameMatch && !catMatch && !subMatch && !brandMatch && !studioMatch && !colorMatch && !kwMatch) {
          return false;
        }
      }

      return true;
    });

    return [...result].sort((a, b) => {
      if (sortOrder === "price-asc") return a.price - b.price;
      if (sortOrder === "price-desc") return b.price - a.price;
      if (sortOrder === "rating") return (b.rating || 0) - (a.rating || 0);
      if (sortOrder === "name-asc") return a.name.localeCompare(b.name);
      return (b.isBestSeller ? 1 : 0) - (a.isBestSeller ? 1 : 0);
    });
  }, [activeFilterCategory, allPlatformItems, designProducts, filters, products, searchQuery, sortOrder]);

  const activeFiltersCount =
    (filters.department !== "all" ? 1 : 0) +
    (filters.categorySlug !== "all" ? 1 : 0) +
    (filters.subCategorySlug !== "all" ? 1 : 0) +
    (filters.room !== "all" ? 1 : 0) +
    (filters.colorFamily !== "all" ? 1 : 0) +
    (filters.brand && filters.brand !== "all" ? 1 : 0) +
    (filters.maxPrice < maxCatalogPrice ? 1 : 0) +
    (filters.onSaleOnly ? 1 : 0) +
    (filters.bestSellerOnly ? 1 : 0) +
    (filters.has3dOnly ? 1 : 0) +
    (filters.bundleOnly ? 1 : 0) +
    (filters.giftOnly ? 1 : 0) +
    (filters.voucherOnly ? 1 : 0) +
    (searchQuery.trim() ? 1 : 0);

  // Responsive grid class based on card size and sidebar mode: 6 product cards in a row on PC and desktop!
  const gridClass = !showDesktopSidebar
    ? "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 sm:gap-5 xl:gap-6"
    : cardSize === "compact"
    ? "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-3.5 sm:gap-4 xl:gap-5"
    : cardSize === "large"
    ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5"
    : "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-4 sm:gap-5";

  const promoLead = promotions[0];

  return (
    <div className="w-full bg-[#fafbfc] text-slate-900 min-h-screen flex flex-col">
      <PageMetadata
        title="Shop Chairs & Sofas — Curated Seating Showroom"
        description="Browse our curated collection of signature chairs and modular sofas available for direct checkout or bespoke quotation requests."
        canonicalPath="/shop"
        ogImage="/assets/products/hero-showroom.jpg"
      />

      {/* TOP HEADER & PROMO STRIP (Minimal, Clean) */}
      <section className="w-full px-4 sm:px-6 lg:px-10 xl:px-12 pt-4 sm:pt-6">
        <div className="bg-[#0e4b5d] text-white rounded-md p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 border border-[#0e4b5d]">
          <div>
            <span className="text-[10px] font-bold text-teal-300 uppercase tracking-widest">
              Showroom Seating Catalog
            </span>
            <h1 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight mt-0.5 m-0">
              Shop Chairs &amp; Sofas
            </h1>
            <p className="text-xs text-teal-100/80 mt-1 mb-0">
              Curated lounge chairs, accent seating &amp; bespoke sofas — request a quotation on any piece or check out eligible items directly.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {promoLead && (
              <div className="flex items-center gap-2 bg-white/10 px-3 py-1.5 rounded-md border border-white/15 text-xs text-amber-300">
                <FiTag className="text-xs" />
                <span className="font-bold">{promoLead.name}</span>
                <span className="bg-amber-400 text-slate-900 font-extrabold px-1.5 py-0.2 rounded-sm text-[10px]">
                  FURNISH30
                </span>
              </div>
            )}
            <Link
              to="/OrderCart"
              className="px-3.5 py-2 rounded-md bg-white text-slate-900 hover:bg-teal-50 text-xs font-bold inline-flex items-center gap-1.5 no-underline transition-colors shrink-0"
            >
              <FiShoppingBag className="text-xs" />
              <span>Quote Cart</span>
            </Link>
          </div>
        </div>
      </section>

      {/* COUPON PARAM BANNER (EM-104 / EM-118 — F17) */}
      {searchParams.get("coupon") && (
        <section className="w-full px-4 sm:px-6 lg:px-10 xl:px-12 pt-3">
          <div className="bg-teal-50 border border-teal-200 rounded-md px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs sm:text-sm text-teal-900">
              <FiTag className="text-teal-700 shrink-0" />
              <span>
                Promo code{" "}
                <strong className="font-mono bg-white px-2 py-0.5 rounded border border-teal-200 text-teal-900">
                  {searchParams.get("coupon")?.trim().toUpperCase()}
                </strong>{" "}
                is ready to apply at checkout.
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Link
                to={`/checkout?coupon=${encodeURIComponent(searchParams.get("coupon")?.trim().toUpperCase() || "")}`}
                className="px-3 py-1.5 rounded-md bg-[#0e4b5d] text-white text-xs font-bold no-underline hover:bg-[#0b3c4b] transition-colors"
              >
                Apply at Checkout
              </Link>
              <Link
                to="/deals"
                className="px-3 py-1.5 rounded-md bg-white text-teal-900 border border-teal-200 text-xs font-bold no-underline hover:bg-teal-100 transition-colors"
              >
                View Deals
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* TOP SEARCH & ENHANCED FILTER BAR */}
      <section className="w-full px-4 sm:px-6 lg:px-10 xl:px-12 pt-4 pb-2">
        <div className="bg-white rounded-md border border-slate-200/90 p-3 sm:p-4 space-y-3 shadow-xs">
          {/* Top Search Input */}
          <div className="flex flex-col sm:flex-row items-stretch gap-2.5">
            <div className="relative flex-1">
              <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-sm" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  updateQueryParam("q", e.target.value.trim() || null);
                }}
                placeholder="Search chairs and sofas by title, style, upholstery, or room..."
                aria-label="Search chairs and sofas"
                className="w-full h-10 pl-9 pr-8 rounded-md bg-slate-50 border border-slate-200 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-[#0e4b5d] focus:outline-none transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    updateQueryParam("q", null);
                  }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  aria-label="Clear search"
                >
                  <FiX className="text-sm" />
                </button>
              )}
            </div>

            {/* Quick Category Buttons (Live categories) */}
            <div className="flex items-center gap-1.5 shrink-0 overflow-x-auto no-scrollbar">
              {[
                { id: "all", label: `All (${allPlatformItems.length})` },
                ...activeCategories.map((cat) => ({
                  id: cat.slug,
                  label: `${cat.name} (${
                    allPlatformItems.filter((i) =>
                      productMatchesProductCategory(toCategoryMatchable(i), cat)
                    ).length
                  })`,
                })),
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() =>
                    handleFilterChange({
                      ...filters,
                      department: "all",
                      categorySlug: tab.id,
                      subCategorySlug: "all",
                    })
                  }
                  className={`px-3 py-2 rounded-md text-xs font-bold cursor-pointer transition-colors whitespace-nowrap border ${
                    filters.categorySlug === tab.id
                      ? "bg-[#0e4b5d] text-white border-[#0e4b5d]"
                      : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Mobile Filter Button */}
            <button
              type="button"
              onClick={() => setMobileFiltersOpen(true)}
              className="lg:hidden h-10 px-3 rounded-md bg-slate-100 border border-slate-200 text-xs font-bold text-slate-700 flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
            >
              <FiFilter className="text-xs" />
              <span>Filters {activeFiltersCount > 0 ? `(${activeFiltersCount})` : ""}</span>
            </button>
          </div>

          {/* Secondary Controls Bar: Amazon-style Result Count, View Toggle, Filters, Sorter */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 text-xs text-slate-700">
            <div className="flex items-center gap-2">
              <span className="font-bold text-slate-900 tabular-nums">
                {filteredItems.length === 0 ? "0" : `1–${filteredItems.length}`} of {allPlatformItems.length} results
              </span>
              {searchQuery.trim() && (
                <span>
                  for <strong className="text-[#c85a32]">&ldquo;{searchQuery.trim()}&rdquo;</strong>
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Grid vs List View Toggle (Screenshots 17-19) */}
              <div className="inline-flex rounded-md border border-slate-200 overflow-hidden bg-slate-50">
                <button
                  type="button"
                  onClick={() => setViewLayout("grid")}
                  className={`px-2.5 py-1 text-xs font-semibold flex items-center gap-1 cursor-pointer border-0 ${
                    viewLayout === "grid"
                      ? "bg-[#0e4b5d] text-white"
                      : "bg-transparent text-slate-600 hover:bg-white"
                  }`}
                  title="6-per-row grid view"
                >
                  <FiGrid className="text-xs" />
                  <span>Grid</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewLayout("horizontal")}
                  className={`px-2.5 py-1 text-xs font-semibold flex items-center gap-1 cursor-pointer border-0 ${
                    viewLayout === "horizontal"
                      ? "bg-[#0e4b5d] text-white"
                      : "bg-transparent text-slate-600 hover:bg-white"
                  }`}
                  title="Detailed list view"
                >
                  <FiList className="text-xs" />
                  <span>List</span>
                </button>
              </div>

              {/* Desktop Filter Sidebar Toggle */}
              <button
                type="button"
                onClick={() => setShowDesktopSidebar((prev) => !prev)}
                className={`hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold transition-colors cursor-pointer border ${
                  showDesktopSidebar
                    ? "bg-[#0e4b5d] text-white border-[#0e4b5d]"
                    : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"
                }`}
                title={showDesktopSidebar ? "Hide filter sidebar for full 6-column width" : "Open filter sidebar"}
              >
                <FiFilter className="text-xs" />
                <span>{showDesktopSidebar ? "Hide Filters" : "Filters"}</span>
              </button>

              {/* Admin Card Colors Customizer Button */}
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

              {/* Card Size Selector */}
              <div className="hidden sm:flex items-center gap-1">
                <span className="text-[11px] font-bold text-slate-400 uppercase">Size:</span>
                {(["compact", "default", "large"] as const).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setCardSize(sz)}
                    className={`px-2 py-1 rounded-md text-[11px] font-bold capitalize transition-colors cursor-pointer border ${
                      cardSize === sz
                        ? "bg-slate-900 text-white border-slate-900"
                        : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    {sz}
                  </button>
                ))}
              </div>

              {/* Currency Selector */}
              <div className="flex items-center gap-1">
                <span className="text-[11px] font-bold text-slate-400 uppercase">Curr:</span>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value as typeof currency)}
                  aria-label="Currency selection"
                  className="h-8 px-2 rounded-md bg-white border border-slate-200 text-xs font-bold text-[#0e4b5d] cursor-pointer focus:outline-none"
                >
                  {SUPPORTED_CURRENCY_CODES.map((c) => (
                    <option key={c} value={c}>
                      {c} {c === "LKR" ? "(Default)" : ""}
                    </option>
                  ))}
                </select>
              </div>

              {/* Sorter */}
              <div className="flex items-center gap-1">
                <span className="text-[11px] font-bold text-slate-400 uppercase">Sort:</span>
                <select
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value as typeof sortOrder)}
                  aria-label="Sort products"
                  className="h-8 px-2 rounded-md bg-white border border-slate-200 text-xs font-bold text-slate-800 cursor-pointer focus:outline-none"
                >
                  <option value="featured">Featured</option>
                  <option value="price-asc">Price: Low to High</option>
                  <option value="price-desc">Price: High to Low</option>
                  <option value="rating">Top Rated</option>
                  <option value="name-asc">Name: A to Z</option>
                </select>
              </div>

              {activeFiltersCount > 0 && (
                <button
                  type="button"
                  onClick={handleResetAllFilters}
                  className="h-8 px-2.5 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <FiRotateCcw className="text-[10px]" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>

          {/* Active Filter Chips */}
          {activeFiltersCount > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              {filters.department !== "all" && (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md bg-teal-50 text-[#0e4b5d] border border-teal-200">
                  <span>Dept: {filters.department}</span>
                  <button
                    type="button"
                    onClick={() => handleFilterChange({ ...filters, department: "all" })}
                    className="hover:text-red-500 cursor-pointer"
                  >
                    ×
                  </button>
                </span>
              )}
              {filters.categorySlug !== "all" && (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md bg-teal-50 text-[#0e4b5d] border border-teal-200">
                  <span>Category: {activeFilterCategory?.name || filters.categorySlug}</span>
                  <button
                    type="button"
                    onClick={() =>
                      handleFilterChange({
                        ...filters,
                        categorySlug: "all",
                        subCategorySlug: "all",
                      })
                    }
                    className="hover:text-red-500 cursor-pointer"
                  >
                    ×
                  </button>
                </span>
              )}
              {filters.subCategorySlug !== "all" && (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md bg-teal-50 text-[#0e4b5d] border border-teal-200">
                  <span>Sub: {filters.subCategorySlug}</span>
                  <button
                    type="button"
                    onClick={() => handleFilterChange({ ...filters, subCategorySlug: "all" })}
                    className="hover:text-red-500 cursor-pointer"
                  >
                    ×
                  </button>
                </span>
              )}
              {filters.room !== "all" && (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 border border-slate-200">
                  <span>Room: {filters.room}</span>
                  <button
                    type="button"
                    onClick={() => handleFilterChange({ ...filters, room: "all" })}
                    className="hover:text-red-500 cursor-pointer"
                  >
                    ×
                  </button>
                </span>
              )}
              {filters.brand && filters.brand !== "all" && (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md bg-teal-50 text-[#0e4b5d] border border-teal-200">
                  <span>Brand: {filters.brand}</span>
                  <button
                    type="button"
                    onClick={() => handleFilterChange({ ...filters, brand: "all" })}
                    className="hover:text-red-500 cursor-pointer"
                  >
                    ×
                  </button>
                </span>
              )}
              {filters.onSaleOnly && (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md bg-rose-50 text-rose-700 border border-rose-200">
                  <span>On Sale</span>
                  <button
                    type="button"
                    onClick={() => handleFilterChange({ ...filters, onSaleOnly: false })}
                    className="hover:text-red-500 cursor-pointer"
                  >
                    ×
                  </button>
                </span>
              )}
              {searchQuery && (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200">
                  <span>Search: &ldquo;{searchQuery}&rdquo;</span>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery("");
                      updateQueryParam("q", null);
                    }}
                    className="hover:text-red-500 cursor-pointer"
                  >
                    ×
                  </button>
                </span>
              )}
            </div>
          )}
        </div>
      </section>

      {/* MAIN BODY: OPTIONAL SIDEBAR + 6-CARD GRID */}
      <section className="w-full px-4 sm:px-6 lg:px-10 xl:px-12 py-6 flex-1">
        <div className="grid grid-cols-12 gap-5 items-start">
          {/* LEFT SIDEBAR (Desktop, Collapsible for 6-card grid) */}
          {showDesktopSidebar && (
            <div className="hidden lg:block lg:col-span-3 sticky top-6 animate-fadeIn">
              <ShopCategorySidebar
                filters={filters}
                onChangeFilters={handleFilterChange}
                onResetFilters={handleResetAllFilters}
                allItems={allPlatformItems}
                formatPrice={formatPrice}
                maxCatalogPrice={maxCatalogPrice}
                currency={currency}
              />
            </div>
          )}

          {/* MAIN PRODUCT GRID (Right or Full 8-column width) */}
          <div className={`col-span-12 ${showDesktopSidebar ? "lg:col-span-9" : "lg:col-span-12"} space-y-4`}>
            {filteredItems.length === 0 ? (
              <div className="bg-white rounded-md border border-slate-200 p-12 text-center space-y-3">
                <h3 className="text-base font-bold text-slate-800 m-0">
                  No products matched your criteria
                </h3>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  Try clearing the search query or adjusting category filters.
                </p>
                <button
                  type="button"
                  onClick={handleResetAllFilters}
                  className="px-4 py-2 rounded-md bg-[#0e4b5d] text-white text-xs font-bold cursor-pointer"
                >
                  Reset All Filters
                </button>
              </div>
            ) : viewLayout === "horizontal" ? (
              <div className="space-y-1">
                {filteredItems.map((item) => (
                  <UnifiedProductCard
                    key={item.id}
                    item={item}
                    size={cardSize}
                    layout="horizontal"
                  />
                ))}
              </div>
            ) : (
              <div className={gridClass}>
                {filteredItems.map((item) => (
                  <UnifiedProductCard
                    key={item.id}
                    item={item}
                    size={cardSize}
                    layout="grid"
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* MOBILE FILTER MODAL DRAWER */}
      {mobileFiltersOpen && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setMobileFiltersOpen(false)}
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex justify-end"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs sm:max-w-sm bg-white h-full overflow-y-auto p-4 space-y-4 flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <span className="font-bold text-sm text-slate-900">Filters</span>
                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen(false)}
                  className="w-7 h-7 rounded-md bg-slate-100 flex items-center justify-center text-slate-600"
                >
                  ✕
                </button>
              </div>
              <div className="pt-3">
                <ShopCategorySidebar
                  filters={filters}
                  onChangeFilters={handleFilterChange}
                  onResetFilters={handleResetAllFilters}
                  allItems={allPlatformItems}
                  formatPrice={formatPrice}
                  maxCatalogPrice={maxCatalogPrice}
                  currency={currency}
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => setMobileFiltersOpen(false)}
              className="w-full py-2.5 rounded-md bg-[#0e4b5d] text-white text-xs font-bold"
            >
              Show {filteredItems.length} Products
            </button>
          </div>
        </div>
      )}

      <FurnishCustomizerModal
        product={activeCustomizerProduct}
        onClose={closeCustomizer}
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
