import React, { useMemo, useState } from "react";
import {
  FiChevronDown,
  FiChevronRight,
  FiRotateCcw,
  FiGrid,
  FiLayers,
} from "react-icons/fi";
import {
  ARCHITECTURAL_CATEGORIES,
  toCategoryMatchable,
  type UnifiedItem,
} from "../data/platformTaxonomy";
import { useFurniture } from "../Context/useFurniture";
import {
  productMatchesCategorySub,
  productMatchesProductCategory,
  type ProductCategory,
} from "../../../shared/productCatalogHelpers";

export interface ShopFilters {
  department: "all" | "architectural" | "furniture";
  categorySlug: string;
  subCategorySlug: string;
  room: string;
  minPrice: number;
  maxPrice: number;
  colorFamily: string;
  brand?: string;
  onSaleOnly: boolean;
  bestSellerOnly: boolean;
  has3dOnly: boolean;
  bundleOnly?: boolean;
  giftOnly?: boolean;
  voucherOnly?: boolean;
}

interface ShopCategorySidebarProps {
  filters: ShopFilters;
  onChangeFilters: (filters: ShopFilters) => void;
  onResetFilters: () => void;
  allItems: UnifiedItem[];
  formatPrice: (amount: number) => string;
  maxCatalogPrice: number;
  currency?: string;
}

const ROOM_OPTIONS = [
  { id: "all", label: "All Spaces" },
  { id: "drawing", label: "Living / Drawing" },
  { id: "dining", label: "Dining Room" },
  { id: "bedroom", label: "Bedroom" },
  { id: "office", label: "Office & Commercial" },
  { id: "outdoor", label: "Outdoor & Terrace" },
];

const COLOR_SWATCHES = [
  { id: "all", label: "All Finishes", hex: "" },
  { id: "charcoal", label: "Charcoal", hex: "#1F2937" },
  { id: "silver", label: "Alloy Silver", hex: "#9CA3AF" },
  { id: "bronze", label: "Bronze", hex: "#926B46" },
  { id: "white", label: "Pure White", hex: "#F8FAFC" },
  { id: "cognac", label: "Cognac / Wood", hex: "#C85A32" },
  { id: "petrol", label: "Petrol Blue", hex: "#0E7490" },
];

export default function ShopCategorySidebar({
  filters,
  onChangeFilters,
  onResetFilters,
  allItems,
  formatPrice,
  maxCatalogPrice,
}: ShopCategorySidebarProps) {
  const { categories } = useFurniture();
  const liveCategories = useMemo(
    () =>
      [...categories]
        .filter((c) => c.isActive !== false)
        .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0)),
    [categories]
  );

  // Accordion state for departments
  const [archOpen, setArchOpen] = useState(true);
  const [furnOpen, setFurnOpen] = useState(true);

  // Expanded subcategory accordions by category slug
  const [expandedCatSlugs, setExpandedCatSlugs] = useState<Record<string, boolean>>({
    doors: true,
    windows: false,
    chair: true,
    sofa: false,
  });

  const toggleCatExpand = (slug: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setExpandedCatSlugs((prev) => ({ ...prev, [slug]: !prev[slug] }));
  };

  // Compute live counts
  const totalCount = allItems.length;
  const archCount = allItems.filter((i) => i.department === "architectural").length;
  const furnCount = allItems.filter((i) => i.department === "furniture").length;

  const getCategoryCount = (catOrSlug: ProductCategory | string) => {
    return allItems.filter((i) =>
      productMatchesProductCategory(toCategoryMatchable(i), catOrSlug)
    ).length;
  };

  const getSubcategoryCount = (catOrSlug: ProductCategory | string, subSlugOrName: string) => {
    return allItems.filter(
      (i) =>
        productMatchesProductCategory(toCategoryMatchable(i), catOrSlug) &&
        productMatchesCategorySub(toCategoryMatchable(i), subSlugOrName)
    ).length;
  };

  const handleSelectDepartment = (dept: "all" | "architectural" | "furniture") => {
    onChangeFilters({
      ...filters,
      department: dept,
      categorySlug: "all",
      subCategorySlug: "all",
    });
  };

  const handleSelectCategory = (catSlug: string, dept: "all" | "architectural" | "furniture") => {
    onChangeFilters({
      ...filters,
      department: dept,
      categorySlug: catSlug,
      subCategorySlug: "all",
    });
  };

  const handleSelectSubCategory = (
    catSlug: string,
    subSlug: string,
    dept: "all" | "architectural" | "furniture"
  ) => {
    onChangeFilters({
      ...filters,
      department: dept,
      categorySlug: catSlug,
      subCategorySlug: subSlug,
    });
  };

  const hasActiveFilters =
    filters.department !== "all" ||
    filters.categorySlug !== "all" ||
    filters.subCategorySlug !== "all" ||
    filters.room !== "all" ||
    filters.colorFamily !== "all" ||
    (filters.brand && filters.brand !== "all") ||
    filters.maxPrice < maxCatalogPrice ||
    filters.onSaleOnly ||
    filters.bestSellerOnly ||
    filters.has3dOnly ||
    Boolean(filters.bundleOnly) ||
    Boolean(filters.giftOnly) ||
    Boolean(filters.voucherOnly);

  const brandNames = Array.from(
    new Set(
      allItems
        .map((i) => (i as { brand?: string }).brand || (i.department === "architectural" ? "Innovista Fabriconix" : "Perry Matilda Atelier"))
        .filter(Boolean)
    )
  );

  return (
    <aside className="w-full bg-transparent pr-2 space-y-5 text-slate-800">
      {/* Sidebar Header */}
      <div className="flex items-center justify-between pb-2.5 border-b border-slate-200">
        <div className="flex items-center gap-2">
          <FiLayers className="text-[#0e4b5d] text-base" />
          <h2 className="text-sm font-bold text-slate-900 m-0">
            Refine Results
          </h2>
        </div>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={onResetFilters}
            className="text-[11px] font-bold text-[#0e4b5d] hover:text-red-600 inline-flex items-center gap-1 cursor-pointer transition-colors"
          >
            <FiRotateCcw className="text-[10px]" />
            <span>Reset</span>
          </button>
        )}
      </div>

      {/* 1. ALL ITEMS & DEPARTMENT ROOT TOGGLES */}
      <div className="space-y-1">
        <button
          type="button"
          onClick={() => handleSelectDepartment("all")}
          className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs font-bold transition-colors cursor-pointer text-left ${
            filters.department === "all" && filters.categorySlug === "all"
              ? "bg-[#0e4b5d] text-white"
              : "text-slate-700 hover:bg-slate-100"
          }`}
        >
          <span className="flex items-center gap-1.5">
            <FiGrid className="text-xs" />
            <span>All System Items</span>
          </span>
          <span className="text-[10px] tabular-nums font-semibold px-1.5 py-0.2 rounded-sm bg-black/10">
            {totalCount}
          </span>
        </button>
      </div>

      {/* 2. ADVANCED CATEGORIES & SUB-CATEGORIES ACCORDION TREE */}
      <div className="space-y-3 pt-1">
        {/* DEPARTMENT 1: ARCHITECTURAL SYSTEMS (hidden when empty) */}
        {ARCHITECTURAL_CATEGORIES.length > 0 && (
          <div className="border border-slate-200/80 rounded-md overflow-hidden">
            <div
              onClick={() => setArchOpen(!archOpen)}
              className="flex items-center justify-between px-3 py-2 bg-slate-50 hover:bg-slate-100 cursor-pointer text-xs font-bold text-slate-900 transition-colors select-none"
            >
              <div className="flex items-center gap-1.5">
                {archOpen ? <FiChevronDown className="text-xs text-slate-500" /> : <FiChevronRight className="text-xs text-slate-500" />}
                <span>Architectural Systems</span>
              </div>
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-sm bg-teal-100 text-[#0e4b5d] tabular-nums">
                {archCount}
              </span>
            </div>

            {archOpen && (
              <div className="p-2 space-y-1 bg-white">
                {ARCHITECTURAL_CATEGORIES.map((cat) => {
                  const isCatSelected =
                    filters.department === "architectural" && filters.categorySlug === cat.slug;
                  const isExpanded = Boolean(expandedCatSlugs[cat.slug]);
                  const cCount = getCategoryCount(cat.slug);

                  return (
                    <div key={cat.id} className="space-y-0.5">
                      <div
                        onClick={() => handleSelectCategory(cat.slug, "architectural")}
                        className={`flex items-center justify-between px-2 py-1.5 rounded-md text-xs cursor-pointer transition-colors ${
                          isCatSelected && filters.subCategorySlug === "all"
                            ? "bg-teal-50 text-[#0e4b5d] font-bold"
                            : "text-slate-700 hover:bg-slate-50 font-medium"
                        }`}
                      >
                        <div className="flex items-center gap-1.5 truncate">
                          {cat.subcategories.length > 0 && (
                            <button
                              type="button"
                              onClick={(e) => toggleCatExpand(cat.slug, e)}
                              className="w-4 h-4 flex items-center justify-center text-slate-400 hover:text-slate-700"
                              aria-label={`Toggle ${cat.name} subcategories`}
                            >
                              {isExpanded ? <FiChevronDown className="text-[10px]" /> : <FiChevronRight className="text-[10px]" />}
                            </button>
                          )}
                          <span className="truncate">{cat.name}</span>
                        </div>
                        <span className="text-[10px] font-semibold text-slate-400 tabular-nums">
                          {cCount}
                        </span>
                      </div>

                      {isExpanded && cat.subcategories.length > 0 && (
                        <div className="pl-6 pr-1 py-0.5 space-y-0.5 border-l border-slate-100 ml-3">
                          {cat.subcategories.map((sub) => {
                            const isSubSelected =
                              filters.categorySlug === cat.slug &&
                              filters.subCategorySlug === sub.slug;
                            const sCount = getSubcategoryCount(cat.slug, sub.name);

                            return (
                              <button
                                key={sub.id}
                                type="button"
                                onClick={() => handleSelectSubCategory(cat.slug, sub.slug, "architectural")}
                                className={`w-full flex items-center justify-between py-1 px-1.5 rounded-sm text-[11px] text-left cursor-pointer transition-colors ${
                                  isSubSelected
                                    ? "bg-[#0e4b5d] text-white font-bold"
                                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                                }`}
                              >
                                <span className="truncate">{sub.name}</span>
                                <span className="text-[9px] tabular-nums opacity-80">{sCount}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* DEPARTMENT 2: LIVE CATEGORIES */}
        <div className="border border-slate-200/80 rounded-md overflow-hidden">
          <div
            onClick={() => setFurnOpen(!furnOpen)}
            className="flex items-center justify-between px-3 py-2 bg-slate-50 hover:bg-slate-100 cursor-pointer text-xs font-bold text-slate-900 transition-colors select-none"
          >
            <div className="flex items-center gap-1.5">
              {furnOpen ? <FiChevronDown className="text-xs text-slate-500" /> : <FiChevronRight className="text-xs text-slate-500" />}
              <span>Categories</span>
            </div>
            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-sm bg-amber-100 text-amber-900 tabular-nums">
              {furnCount}
            </span>
          </div>

          {furnOpen && (
            <div className="p-2 space-y-1 bg-white">
              {liveCategories.map((cat) => {
                const isCatSelected = filters.categorySlug === cat.slug;
                const isExpanded = Boolean(expandedCatSlugs[cat.slug]);
                const cCount = getCategoryCount(cat);
                const subs = cat.subcategories || [];

                return (
                  <div key={cat.CategoryID} className="space-y-0.5">
                    {/* Category Item */}
                    <div
                      onClick={() => handleSelectCategory(cat.slug, "all")}
                      className={`flex items-center justify-between px-2 py-1.5 rounded-md text-xs cursor-pointer transition-colors ${
                        isCatSelected && filters.subCategorySlug === "all"
                          ? "bg-amber-50 text-amber-900 font-bold"
                          : "text-slate-700 hover:bg-slate-50 font-medium"
                      }`}
                    >
                      <div className="flex items-center gap-1.5 truncate">
                        {subs.length > 0 && (
                          <button
                            type="button"
                            onClick={(e) => toggleCatExpand(cat.slug, e)}
                            className="w-4 h-4 flex items-center justify-center text-slate-400 hover:text-slate-700"
                            aria-label={`Toggle ${cat.name} subcategories`}
                          >
                            {isExpanded ? <FiChevronDown className="text-[10px]" /> : <FiChevronRight className="text-[10px]" />}
                          </button>
                        )}
                        <span className="truncate">{cat.name}</span>
                      </div>
                      <span className="text-[10px] font-semibold text-slate-400 tabular-nums">
                        {cCount}
                      </span>
                    </div>

                    {/* Subcategories Dropdown list */}
                    {isExpanded && subs.length > 0 && (
                      <div className="pl-6 pr-1 py-0.5 space-y-0.5 border-l border-slate-100 ml-3">
                        {subs.map((sub) => {
                          const isSubSelected =
                            filters.categorySlug === cat.slug &&
                            filters.subCategorySlug === sub.slug;
                          const sCount = getSubcategoryCount(cat, sub.slug);

                          return (
                            <button
                              key={sub.id}
                              type="button"
                              onClick={() => handleSelectSubCategory(cat.slug, sub.slug, "all")}
                              className={`w-full flex items-center justify-between py-1 px-1.5 rounded-sm text-[11px] text-left cursor-pointer transition-colors ${
                                isSubSelected
                                  ? "bg-[#0e4b5d] text-white font-bold"
                                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                              }`}
                            >
                              <span className="truncate">{sub.name}</span>
                              <span className="text-[9px] tabular-nums opacity-80">{sCount}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* 3. PRICE CEILING SLIDER */}
      <div className="pt-2 border-t border-slate-100 space-y-2">
        <div className="flex items-center justify-between text-xs font-bold text-slate-900">
          <span>Price Limit</span>
          <span className="text-[#0e4b5d] tabular-nums">
            {formatPrice(filters.maxPrice)}
          </span>
        </div>
        <input
          type="range"
          min={50}
          max={maxCatalogPrice}
          step={100}
          value={filters.maxPrice}
          onChange={(e) =>
            onChangeFilters({ ...filters, maxPrice: Number(e.target.value) })
          }
          className="w-full accent-[#0e4b5d] cursor-pointer"
        />
        <div className="flex items-center justify-between text-[10px] text-slate-400 tabular-nums">
          <span>{formatPrice(50)}</span>
          <span>{formatPrice(maxCatalogPrice)}</span>
        </div>
      </div>

      {/* 4. SPACE / ROOM FILTER */}
      <div className="pt-2 border-t border-slate-100 space-y-2">
        <div className="text-xs font-bold text-slate-900">Space &amp; Application</div>
        <div className="grid grid-cols-2 gap-1.5">
          {ROOM_OPTIONS.map((room) => {
            const isSelected = filters.room === room.id;
            return (
              <button
                key={room.id}
                type="button"
                onClick={() => onChangeFilters({ ...filters, room: room.id })}
                className={`py-1.5 px-2 rounded-md text-[11px] font-semibold text-center truncate transition-colors cursor-pointer border ${
                  isSelected
                    ? "bg-[#0e4b5d] text-white border-[#0e4b5d]"
                    : "bg-white text-slate-700 border-slate-200/80 hover:bg-slate-50"
                }`}
              >
                {room.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 5. FINISH & MATERIAL SWATCHES */}
      <div className="pt-2 border-t border-slate-100 space-y-2">
        <div className="text-xs font-bold text-slate-900">Finish &amp; Alloy</div>
        <div className="flex flex-wrap items-center gap-1.5">
          {COLOR_SWATCHES.map((swatch) => {
            const isSelected = filters.colorFamily === swatch.id;
            return (
              <button
                key={swatch.id}
                type="button"
                onClick={() => onChangeFilters({ ...filters, colorFamily: swatch.id })}
                className={`py-1 px-2 rounded-md text-[10px] font-semibold inline-flex items-center gap-1.5 border transition-colors cursor-pointer ${
                  isSelected
                    ? "bg-slate-900 text-white border-slate-900"
                    : "bg-white text-slate-700 border-slate-200 hover:border-slate-400"
                }`}
              >
                {swatch.hex && (
                  <span
                    style={{ backgroundColor: swatch.hex }}
                    className="w-2.5 h-2.5 rounded-sm border border-slate-300"
                  />
                )}
                <span>{swatch.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 6. BRANDS FACET CHECKBOXES */}
      {brandNames.length > 0 && (
        <div className="pt-2 border-t border-slate-200 space-y-1.5 text-xs">
          <div className="text-xs font-bold text-slate-900">Brands</div>
          {brandNames.map((bName) => {
            const checked = filters.brand === bName;
            return (
              <label key={bName} className="flex items-center gap-2 py-0.5 cursor-pointer hover:text-[#0e4b5d]">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() =>
                    onChangeFilters({
                      ...filters,
                      brand: checked ? "all" : bName,
                    })
                  }
                  className="rounded-sm accent-[#0e4b5d] w-3.5 h-3.5 cursor-pointer"
                />
                <span className={checked ? "font-bold text-[#0e4b5d]" : "text-slate-700"}>{bName}</span>
              </label>
            );
          })}
        </div>
      )}

      {/* 7. DEALS, BUNDLES, GIFTS & VOUCHERS */}
      <div className="pt-2 border-t border-slate-200 space-y-1.5 text-xs font-medium">
        <div className="text-xs font-bold text-slate-900">Deals &amp; Perks</div>

        <label className="flex items-center gap-2 py-0.5 cursor-pointer">
          <input
            type="checkbox"
            checked={filters.onSaleOnly}
            onChange={(e) => onChangeFilters({ ...filters, onSaleOnly: e.target.checked })}
            className="rounded-sm accent-[#0e4b5d] w-3.5 h-3.5 cursor-pointer"
          />
          <span className="text-slate-700">Special Deals</span>
        </label>

        <label className="flex items-center gap-2 py-0.5 cursor-pointer">
          <input
            type="checkbox"
            checked={filters.bestSellerOnly}
            onChange={(e) => onChangeFilters({ ...filters, bestSellerOnly: e.target.checked })}
            className="rounded-sm accent-[#0e4b5d] w-3.5 h-3.5 cursor-pointer"
          />
          <span className="text-slate-700">Best Sellers</span>
        </label>

        <label className="flex items-center gap-2 py-0.5 cursor-pointer">
          <input
            type="checkbox"
            checked={Boolean(filters.bundleOnly)}
            onChange={(e) => onChangeFilters({ ...filters, bundleOnly: e.target.checked })}
            className="rounded-sm accent-[#0e4b5d] w-3.5 h-3.5 cursor-pointer"
          />
          <span className="text-slate-700">Bundle Deals</span>
        </label>

        <label className="flex items-center gap-2 py-0.5 cursor-pointer">
          <input
            type="checkbox"
            checked={Boolean(filters.giftOnly)}
            onChange={(e) => onChangeFilters({ ...filters, giftOnly: e.target.checked })}
            className="rounded-sm accent-[#0e4b5d] w-3.5 h-3.5 cursor-pointer"
          />
          <span className="text-slate-700">Includes Free Gift</span>
        </label>

        <label className="flex items-center gap-2 py-0.5 cursor-pointer">
          <input
            type="checkbox"
            checked={Boolean(filters.voucherOnly)}
            onChange={(e) => onChangeFilters({ ...filters, voucherOnly: e.target.checked })}
            className="rounded-sm accent-[#0e4b5d] w-3.5 h-3.5 cursor-pointer"
          />
          <span className="text-slate-700">Has Voucher</span>
        </label>

        <label className="flex items-center gap-2 py-0.5 cursor-pointer">
          <input
            type="checkbox"
            checked={filters.has3dOnly}
            onChange={(e) => onChangeFilters({ ...filters, has3dOnly: e.target.checked })}
            className="rounded-sm accent-[#0e4b5d] w-3.5 h-3.5 cursor-pointer"
          />
          <span className="text-slate-700">3D View Available</span>
        </label>
      </div>
    </aside>
  );
}
