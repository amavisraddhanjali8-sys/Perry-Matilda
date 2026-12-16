import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  FiArrowRight,
  FiChevronLeft,
  FiChevronRight,
  FiEdit2,
  FiEyeOff,
  FiLink2,
} from "react-icons/fi";
import { useAuth } from "../../Context/AuthContext";
import { useFurniture } from "../../Context/useFurniture";
import { isOperatorRole } from "../../../../shared/roleHelpers";
import {
  productMatchesCategorySub,
  productMatchesProductCategory,
  sanitizeCategoryUrl,
  type CategoryImageFocalPoint,
  type ProductCategory,
} from "../../../../shared/productCatalogHelpers";
import {
  buildLiveUnifiedItems,
  toCategoryMatchable,
  type UnifiedItem,
} from "../../data/platformTaxonomy";
import UnifiedProductCard from "../UnifiedProductCard";
import CategoryEditorModal, {
  type CategoryEditorSection,
} from "../CategoryEditorModal";

const MAX_ITEMS_PER_ROW = 12;

interface CategorySectionData {
  category: ProductCategory;
  items: UnifiedItem[];
  startingPriceLabel?: string;
}

function getFocalPointClass(focal?: CategoryImageFocalPoint): string {
  switch (focal) {
    case "top":
      return "object-top";
    case "bottom":
      return "object-bottom";
    case "left":
      return "object-left";
    case "right":
      return "object-right";
    default:
      return "object-center";
  }
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches)
  );
}

interface CategoryShowcaseRowProps {
  section: CategorySectionData;
  index: number;
  isOperator: boolean;
  onEditCategory: (category: ProductCategory, initialSection: CategoryEditorSection) => void;
  onNavigateCategory: (category: ProductCategory, subSlug?: string) => void;
}

function CategoryShowcaseRow({
  section,
  index,
  isOperator,
  onEditCategory,
  onNavigateCategory,
}: CategoryShowcaseRowProps) {
  const { category, items, startingPriceLabel } = section;
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [activeSub, setActiveSub] = useState<string>("all");
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const [spotlightImgStep, setSpotlightImgStep] = useState<0 | 1 | 2>(0);

  // Prefer a secondary photo when available so each row contrasts with the tile directly above.
  const spotlightCandidates = useMemo(() => {
    const alternateSlide = category.heroSlides?.find(
      (slide) => slide.image && slide.image !== category.coverImage
    )?.image;
    const primary =
      (category.hoverImage && category.hoverImage !== category.coverImage
        ? category.hoverImage
        : "") ||
      alternateSlide ||
      category.coverImage ||
      "";
    const secondary =
      category.coverImage && category.coverImage !== primary ? category.coverImage : "";
    return [primary, secondary].filter(Boolean);
  }, [category.coverImage, category.heroSlides, category.hoverImage]);

  useEffect(() => {
    setSpotlightImgStep(0);
  }, [category.CategoryID, spotlightCandidates]);

  const activeSpotlightSrc = spotlightCandidates[spotlightImgStep] || "";

  const subcategoryTabs = useMemo(() => {
    const subs = category.subcategories || [];
    return subs
      .map((sub) => ({
        ...sub,
        count: items.filter((item) =>
          productMatchesCategorySub(toCategoryMatchable(item), sub.slug)
        ).length,
      }))
      .filter((sub) => isOperator || sub.count > 0);
  }, [category.subcategories, isOperator, items]);

  const effectiveSub = useMemo(() => {
    if (activeSub === "all") return "all";
    return subcategoryTabs.some((tab) => tab.slug === activeSub) ? activeSub : "all";
  }, [activeSub, subcategoryTabs]);

  const filteredItems = useMemo(() => {
    const base =
      effectiveSub === "all"
        ? items
        : items.filter((item) =>
            productMatchesCategorySub(toCategoryMatchable(item), effectiveSub)
          );
    return [...base].sort((a, b) => {
      const bestDiff = (b.isBestSeller ? 1 : 0) - (a.isBestSeller ? 1 : 0);
      if (bestDiff !== 0) return bestDiff;
      return (b.rating || 0) - (a.rating || 0);
    });
  }, [effectiveSub, items]);

  const displayedItems = useMemo(
    () => filteredItems.slice(0, MAX_ITEMS_PER_ROW),
    [filteredItems]
  );
  const hasMoreBeyondRow = filteredItems.length > MAX_ITEMS_PER_ROW;

  const updateScrollState = useCallback(() => {
    const el = trackRef.current;
    if (!el) {
      setCanScrollLeft(false);
      setCanScrollRight(false);
      return;
    }
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    el.scrollLeft = 0;
    const rafId = window.requestAnimationFrame(updateScrollState);
    const onScroll = () => updateScrollState();
    el.addEventListener("scroll", onScroll, { passive: true });

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(updateScrollState);
      observer.observe(el);
    } else {
      window.addEventListener("resize", updateScrollState);
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      el.removeEventListener("scroll", onScroll);
      if (observer) {
        observer.disconnect();
      } else {
        window.removeEventListener("resize", updateScrollState);
      }
    };
  }, [effectiveSub, displayedItems.length, updateScrollState]);

  const handleScrollRow = (direction: "prev" | "next") => {
    const el = trackRef.current;
    if (!el) return;
    const step = Math.max(260, Math.round(el.clientWidth * 0.78));
    el.scrollBy({
      left: direction === "next" ? step : -step,
      behavior: prefersReducedMotion() ? "auto" : "smooth",
    });
  };

  const isAltSurface = index % 2 === 1;
  const isHidden = category.isActive === false;
  const sectionNumber = String(index + 1).padStart(2, "0");
  const showScrollArrows = canScrollLeft || canScrollRight;
  const headingId = `home-category-heading-${category.CategoryID}`;
  const displayInitial = (category.name || "C").trim().slice(0, 2).toUpperCase();
  const activeSubObj = subcategoryTabs.find((t) => t.slug === effectiveSub);
  const categoryHref =
    effectiveSub !== "all"
      ? `/categories/${encodeURIComponent(category.slug)}?sub=${encodeURIComponent(effectiveSub)}`
      : `/categories/${encodeURIComponent(category.slug)}`;

  return (
    <section
      id={`home-category-${category.slug}`}
      aria-labelledby={headingId}
      className={`w-full border-t border-neutral-200 scroll-mt-24 ${
        isAltSurface ? "bg-[#f8f9fa]" : "bg-white"
      } ${isHidden ? "opacity-85" : ""}`}
    >
      <div className="w-full max-w-[1720px] mx-auto px-4 sm:px-6 md:px-8 lg:px-10 xl:px-12 py-10 sm:py-12 lg:py-14">
        {/* Category Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5">
          <div className="min-w-0 max-w-2xl space-y-1.5">
            {/* Quiet Unboxed Editorial Metadata */}
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-neutral-600 tabular-nums">
              <span className="font-semibold text-neutral-900">{sectionNumber}.</span>
              <span className="font-semibold text-neutral-900">
                {items.length} {items.length === 1 ? "Product" : "Products"}
              </span>
              {startingPriceLabel && (
                <>
                  <span aria-hidden="true" className="text-neutral-300">
                    ·
                  </span>
                  <span>From {startingPriceLabel}</span>
                </>
              )}
              {category.badgeText && (
                <>
                  <span aria-hidden="true" className="text-neutral-300">
                    ·
                  </span>
                  <span className="font-medium text-[#0e4b5d]">{category.badgeText}</span>
                </>
              )}
              {isHidden && (
                <>
                  <span aria-hidden="true" className="text-neutral-300">
                    ·
                  </span>
                  <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                    <FiEyeOff className="text-xs" aria-hidden="true" />
                    <span>Hidden from shoppers</span>
                  </span>
                </>
              )}
            </div>

            <h2
              id={headingId}
              className="text-xl sm:text-2xl lg:text-[28px] font-extrabold tracking-[0.04em] text-neutral-950 uppercase leading-tight m-0 text-balance"
            >
              <Link
                to={`/categories/${encodeURIComponent(category.slug)}`}
                onClick={(e) => {
                  const customUrl = sanitizeCategoryUrl(category.ctaUrl);
                  if (customUrl) {
                    e.preventDefault();
                    onNavigateCategory(category);
                  }
                }}
                className="text-inherit no-underline hover:underline underline-offset-4 decoration-neutral-400"
              >
                {category.name}
              </Link>
            </h2>

            {category.tagline && (
              <p className="text-xs sm:text-sm text-neutral-600 leading-relaxed line-clamp-1 m-0">
                {category.tagline}
              </p>
            )}
          </div>

          {/* Right Controls: Row Scroll Arrows, Shop All Link & Operator Actions */}
          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 shrink-0">
            {showScrollArrows && (
              <div className="inline-flex items-center gap-1.5 mr-1">
                <button
                  type="button"
                  onClick={() => handleScrollRow("prev")}
                  disabled={!canScrollLeft}
                  aria-label={`Scroll ${category.name} left`}
                  className="w-10 h-10 rounded-none border border-neutral-300 bg-white text-neutral-900 hover:border-neutral-950 hover:bg-neutral-950 hover:text-white disabled:opacity-35 disabled:pointer-events-none inline-flex items-center justify-center cursor-pointer transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 shrink-0"
                >
                  <FiChevronLeft className="text-base" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => handleScrollRow("next")}
                  disabled={!canScrollRight}
                  aria-label={`Scroll ${category.name} right`}
                  className="w-10 h-10 rounded-none border border-neutral-300 bg-white text-neutral-900 hover:border-neutral-950 hover:bg-neutral-950 hover:text-white disabled:opacity-35 disabled:pointer-events-none inline-flex items-center justify-center cursor-pointer transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 shrink-0"
                >
                  <FiChevronRight className="text-base" aria-hidden="true" />
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() =>
                onNavigateCategory(category, effectiveSub !== "all" ? effectiveSub : undefined)
              }
              className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-none border border-neutral-950 bg-transparent hover:bg-neutral-950 text-neutral-950 hover:text-white text-xs font-bold uppercase tracking-[0.12em] cursor-pointer transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950"
            >
              <span>{activeSubObj ? `View ${activeSubObj.name}` : `Shop ${category.name}`}</span>
              <FiArrowRight className="text-xs shrink-0" aria-hidden="true" />
            </button>

            {isOperator && (
              <>
                <button
                  type="button"
                  onClick={() => onEditCategory(category, "products")}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-none border border-neutral-300 bg-white hover:border-neutral-950 text-neutral-900 text-xs font-semibold cursor-pointer transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950"
                >
                  <FiLink2 className="text-xs shrink-0" aria-hidden="true" />
                  <span>Link Products</span>
                </button>
                <button
                  type="button"
                  onClick={() => onEditCategory(category, "details")}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-none border border-neutral-300 bg-white hover:border-[#0e4b5d] hover:text-[#0e4b5d] text-neutral-900 text-xs font-semibold cursor-pointer transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950"
                >
                  <FiEdit2 className="text-xs shrink-0" aria-hidden="true" />
                  <span>Edit</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Subcategory Underline Filter Rail */}
        {subcategoryTabs.length > 0 && items.length > 0 && (
          <div
            role="tablist"
            aria-label={`Filter ${category.name} by subcategory`}
            className="flex items-center gap-5 sm:gap-6 overflow-x-auto no-scrollbar border-b border-neutral-200 mb-6"
          >
            <button
              type="button"
              role="tab"
              aria-selected={effectiveSub === "all"}
              onClick={() => setActiveSub("all")}
              className={`min-h-[40px] pb-2.5 pt-1 text-xs tracking-wide border-0 border-b-2 bg-transparent cursor-pointer transition-colors duration-150 whitespace-nowrap shrink-0 tabular-nums focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 ${
                effectiveSub === "all"
                  ? "border-neutral-950 text-neutral-950 font-bold"
                  : "border-transparent text-neutral-600 hover:text-neutral-950 font-medium"
              }`}
            >
              All ({items.length})
            </button>
            {subcategoryTabs.map((sub) => {
              const isSelected = effectiveSub === sub.slug;
              return (
                <button
                  key={sub.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setActiveSub(sub.slug)}
                  className={`min-h-[40px] pb-2.5 pt-1 text-xs tracking-wide border-0 border-b-2 bg-transparent cursor-pointer transition-colors duration-150 whitespace-nowrap shrink-0 tabular-nums focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 ${
                    isSelected
                      ? "border-neutral-950 text-neutral-950 font-bold"
                      : "border-transparent text-neutral-600 hover:text-neutral-950 font-medium"
                  }`}
                >
                  {sub.name} ({sub.count})
                </button>
              );
            })}
          </div>
        )}

        {/* Row Content: Operator Empty State, Filter Empty State, or Spotlight + Product Row */}
        {items.length === 0 ? (
          <div className="border border-neutral-200 bg-white py-10 px-6 text-center space-y-3">
            <p className="text-sm text-neutral-600 m-0">
              No products are linked to {category.name} yet.
            </p>
            <button
              type="button"
              onClick={() => onEditCategory(category, "products")}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-5 rounded-none bg-[#0e4b5d] hover:bg-neutral-950 text-white text-xs font-bold uppercase tracking-wider border-0 cursor-pointer transition-colors duration-150 whitespace-nowrap"
            >
              <FiLink2 className="text-xs" aria-hidden="true" />
              <span>Link Products</span>
            </button>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="border border-neutral-200 bg-white py-10 px-6 text-center space-y-3">
            <p className="text-sm text-neutral-600 m-0">
              No products currently match {activeSubObj?.name || "this subcategory"}.
            </p>
            <button
              type="button"
              onClick={() => setActiveSub("all")}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-none border border-neutral-950 bg-white hover:bg-neutral-950 text-neutral-950 hover:text-white text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors duration-150 whitespace-nowrap"
            >
              <span>Show All {category.name}</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-[230px_minmax(0,1fr)] xl:grid-cols-[264px_minmax(0,1fr)] gap-5 xl:gap-6 items-stretch">
            {/* Desktop Editorial Spotlight Tile */}
            <div
              role="button"
              tabIndex={0}
              onClick={() => onNavigateCategory(category)}
              onKeyDown={(e) => {
                if ((e.key === "Enter" || e.key === " ") && e.target === e.currentTarget) {
                  e.preventDefault();
                  onNavigateCategory(category);
                }
              }}
              aria-label={`Explore ${category.name} collection`}
              className="hidden lg:flex relative group rounded-none overflow-hidden bg-neutral-900 min-h-[300px] h-full cursor-pointer select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950"
            >
              {activeSpotlightSrc ? (
                <img
                  src={activeSpotlightSrc}
                  alt={`${category.name} collection spotlight`}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  onError={() =>
                    setSpotlightImgStep((prev) =>
                      prev === 0 && spotlightCandidates.length > 1 ? 1 : 2
                    )
                  }
                  className={`absolute inset-0 w-full h-full object-cover ${getFocalPointClass(
                    category.imageFocalPoint
                  )} transition-transform duration-700 ease-out will-change-transform group-hover:scale-[1.04]`}
                />
              ) : (
                <div className="absolute inset-0 bg-gradient-to-br from-neutral-800 via-neutral-700 to-neutral-900 flex items-center justify-center">
                  <span className="text-4xl font-light tracking-[0.2em] text-white/25 uppercase">
                    {displayInitial}
                  </span>
                </div>
              )}

              {/* Measured Contrast Scrim */}
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-black/10 pointer-events-none"
              />

              <div className="relative z-10 mt-auto w-full p-5 flex flex-col gap-3 text-white">
                <div className="space-y-1">
                  <div className="text-xs text-white/80 tabular-nums">
                    {items.length} {items.length === 1 ? "piece" : "pieces"}
                    {startingPriceLabel ? ` · From ${startingPriceLabel}` : ""}
                  </div>
                  <h3 className="text-2xl font-normal uppercase tracking-[0.06em] leading-none text-white m-0 text-balance">
                    {category.name}
                  </h3>
                  {category.specHighlights?.[0] && (
                    <p className="text-xs text-white/80 leading-snug pt-1 line-clamp-2 m-0">
                      {category.specHighlights[0]}
                    </p>
                  )}
                </div>

                <span className="inline-flex items-center justify-between w-full min-h-[40px] px-4 rounded-none bg-white text-neutral-950 group-hover:bg-neutral-950 group-hover:text-white border border-white text-[11px] font-extrabold uppercase tracking-[0.14em] transition-colors duration-200 whitespace-nowrap">
                  <span>{category.ctaLabel?.trim() || "SHOP NOW"}</span>
                  <FiArrowRight className="text-xs shrink-0" aria-hidden="true" />
                </span>
              </div>
            </div>

            {/* Horizontal Scrollable Product Row */}
            <div className="min-w-0 flex flex-col">
              <div
                ref={trackRef}
                className="flex items-stretch gap-4 sm:gap-5 overflow-x-auto snap-x snap-mandatory no-scrollbar pb-1"
              >
                {displayedItems.map((item) => (
                  <div
                    key={`${category.CategoryID}-${item.id}`}
                    className="shrink-0 snap-start w-[calc((100%-1rem)/2)] sm:w-[calc((100%-2.5rem)/3)] md:w-[calc((100%-3.75rem)/4)] lg:w-[calc((100%-2.5rem)/3)] xl:w-[calc((100%-3.75rem)/4)] flex flex-col [&>article]:h-full"
                  >
                    <UnifiedProductCard item={item} size="default" />
                  </div>
                ))}

                {hasMoreBeyondRow && (
                  <Link
                    to={categoryHref}
                    className="shrink-0 snap-start w-[calc((100%-1rem)/2)] sm:w-[calc((100%-2.5rem)/3)] md:w-[calc((100%-3.75rem)/4)] lg:w-[calc((100%-2.5rem)/3)] xl:w-[calc((100%-3.75rem)/4)] border border-neutral-300 bg-white hover:border-neutral-950 hover:bg-neutral-950 text-neutral-950 hover:text-white rounded-none flex flex-col items-center justify-center text-center p-6 gap-2.5 no-underline transition-colors duration-200 min-h-[260px]"
                  >
                    <span className="text-2xl font-light tabular-nums">
                      +{filteredItems.length - MAX_ITEMS_PER_ROW}
                    </span>
                    <span className="text-xs font-bold uppercase tracking-[0.14em]">
                      View All {category.name}
                    </span>
                    <FiArrowRight className="text-base" aria-hidden="true" />
                  </Link>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

export default function FurnishCategorySections() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const isOperator = isOperatorRole(user?.role);
  const {
    categories,
    products,
    designProducts,
    unifiedVersion,
    formatPrice,
    refreshCategories,
  } = useFurniture();

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<ProductCategory | null>(null);
  const [editorSection, setEditorSection] = useState<CategoryEditorSection>("details");

  const allLiveProducts = useMemo(() => {
    void unifiedVersion;
    return buildLiveUnifiedItems(products, designProducts);
  }, [products, designProducts, unifiedVersion]);

  const sections = useMemo<CategorySectionData[]>(() => {
    const sorted = [...categories].sort(
      (a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0)
    );
    const eligible = isOperator ? sorted : sorted.filter((cat) => cat.isActive !== false);

    return eligible
      .map((category) => {
        const matched = allLiveProducts.filter((item) =>
          productMatchesProductCategory(toCategoryMatchable(item), category)
        );
        const prices = matched.map((item) => item.price).filter((price) => price > 0);
        const startingPriceLabel =
          prices.length > 0 ? formatPrice(Math.min(...prices)) : undefined;
        return { category, items: matched, startingPriceLabel };
      })
      .filter((entry) => isOperator || entry.items.length > 0);
  }, [allLiveProducts, categories, formatPrice, isOperator]);

  const handleNavigateCategory = useCallback(
    (category: ProductCategory, subSlug?: string) => {
      if (subSlug && subSlug !== "all") {
        navigate(
          `/categories/${encodeURIComponent(category.slug)}?sub=${encodeURIComponent(subSlug)}`
        );
        return;
      }
      const safe = sanitizeCategoryUrl(category.ctaUrl);
      if (!safe) {
        navigate(`/categories/${encodeURIComponent(category.slug)}`);
        return;
      }
      if (safe.startsWith("/") && !safe.startsWith("//")) {
        navigate(safe);
        return;
      }
      window.location.assign(safe);
    },
    [navigate]
  );

  const handleEditCategory = useCallback(
    (category: ProductCategory, initialSection: CategoryEditorSection) => {
      setEditingCategory(category);
      setEditorSection(initialSection);
      setEditorOpen(true);
    },
    []
  );

  const handleJumpToSection = (slug: string) => {
    const target = document.getElementById(`home-category-${slug}`);
    if (!target) return;
    target.scrollIntoView({
      behavior: prefersReducedMotion() ? "auto" : "smooth",
      block: "start",
    });
  };

  if (sections.length === 0) {
    return null;
  }

  return (
    <div
      aria-label="Browse products by category"
      className="w-full border-b border-neutral-200 bg-white"
    >
      {/* Slim Quick-Jump Bar when 3 or more category sections are present */}
      {sections.length >= 3 && (
        <nav
          aria-label="Jump to category section"
          className="w-full border-t border-neutral-200 bg-white"
        >
          <div className="w-full max-w-[1720px] mx-auto px-4 sm:px-6 md:px-8 lg:px-10 xl:px-12 py-3 flex items-center gap-5 overflow-x-auto no-scrollbar">
            <span className="text-xs font-medium text-neutral-500 whitespace-nowrap shrink-0">
              Jump to
            </span>
            <div className="flex items-center gap-3.5 sm:gap-5">
              {sections.map(({ category, items }, idx) => (
                <span key={category.CategoryID} className="inline-flex items-center gap-3.5 sm:gap-5 shrink-0">
                  {idx > 0 && (
                    <span aria-hidden="true" className="text-neutral-300 text-xs">
                      /
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => handleJumpToSection(category.slug)}
                    className="min-h-[36px] text-xs font-semibold text-neutral-800 hover:text-neutral-950 hover:underline underline-offset-4 bg-transparent border-0 p-0 cursor-pointer whitespace-nowrap shrink-0 tabular-nums focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950"
                  >
                    {category.name} ({items.length})
                  </button>
                </span>
              ))}
            </div>
          </div>
        </nav>
      )}

      {/* Individual Category-Wise Sections & Product Rows */}
      {sections.map((section, index) => (
        <CategoryShowcaseRow
          key={section.category.CategoryID}
          section={section}
          index={index}
          isOperator={isOperator}
          onEditCategory={handleEditCategory}
          onNavigateCategory={handleNavigateCategory}
        />
      ))}

      {/* Inline Operator Category & Product-Linking Editor */}
      {isOperator && (
        <CategoryEditorModal
          open={editorOpen}
          onClose={() => {
            setEditorOpen(false);
            setEditingCategory(null);
          }}
          category={editingCategory}
          allCategories={categories}
          initialSection={editorSection}
          onSaved={() => {
            void refreshCategories();
          }}
        />
      )}
    </div>
  );
}
