import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  FiArrowRight,
  FiCheck,
  FiColumns,
  FiHeart,
  FiRotateCcw,
  FiRotateCw,
  FiSearch,
  FiShoppingBag,
  FiSliders,
  FiStar,
  FiTag,
  FiX,
} from "react-icons/fi";
import AxiosConfig from "../Context/AxiosConfig";
import { useFurniture } from "../Context/useFurniture";
import { useAuth } from "../Context/AuthContext";
import PageMetadata from "../components/PageMetadata";
import FurnishCustomizerModal from "../components/furnish/FurnishCustomizerModal";
import ProductSystemCard from "../components/ProductSystemCard";
import type { FurnitureProduct } from "../data/furnitureCatalog";
import {
  normalizeDesignItem,
  sanitizeDesignImages,
  type DesignItem,
} from "../../../shared/productCatalogHelpers";

const ROOM_FILTERS = [
  { id: "all", label: "All Spaces" },
  { id: "drawing", label: "Drawing Room" },
  { id: "dining", label: "Dining Room" },
  { id: "bedroom", label: "Bedroom" },
  { id: "outdoor", label: "Outdoor" },
];

const CATEGORY_FILTERS = [
  { id: "all", label: "All Pieces" },
  { id: "sofa", label: "Sofas" },
  { id: "chair", label: "Chairs" },
  { id: "table", label: "Tables" },
  { id: "lamp", label: "Lighting" },
];

export default function Shop() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { isLoggedIn } = useAuth();
  const {
    products,
    designProducts,
    promotions,
    selectedCategory,
    setSelectedCategory,
    selectedRoom,
    setSelectedRoom,
    searchQuery,
    setSearchQuery,
    addToCart,
    toggleWishlist,
    isInWishlist,
    open360View,
    openCustomizer,
    activeCustomizerProduct,
    closeCustomizer,
    compareIds,
    clearCompare,
  } = useFurniture();

  const [collectionScope, setCollectionScope] = useState<"all" | "showroom" | "architectural">("all");
  const [sortOrder, setSortOrder] = useState<"featured" | "price-asc" | "price-desc" | "rating">("featured");
  const [maxPrice, setMaxPrice] = useState<number>(600);
  const [addedId, setAddedId] = useState<string | null>(null);
  const [copiedPromo, setCopiedPromo] = useState(false);

  const [recommendations, setRecommendations] = useState<DesignItem[]>([]);
  const [comparisonResults, setComparisonResults] = useState<DesignItem[]>([]);
  const [compareModalOpen, setCompareModalOpen] = useState(false);
  const [loadingCompare, setLoadingCompare] = useState(false);

  // Sync URL query params -> filter context
  useEffect(() => {
    const qParam = searchParams.get("q");
    const catParam = searchParams.get("category");
    const roomParam = searchParams.get("room");
    if (qParam !== null) setSearchQuery(qParam);
    if (catParam) setSelectedCategory(catParam);
    if (roomParam) setSelectedRoom(roomParam);
    else if (!searchParams.get("room")) setSelectedRoom("all");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  // Fetch personalized recommendations from backend
  useEffect(() => {
    let active = true;
    AxiosConfig.get<{ data?: Partial<DesignItem>[] }>("/api/v1/recommendations")
      .then((res) => {
        if (!active || !Array.isArray(res.data?.data)) return;
        setRecommendations(
          res.data.data.map((d, i) => normalizeDesignItem(d, i)).slice(0, 4)
        );
      })
      .catch(() => {
        // Fallback smoothly to loaded designProducts
      });
    return () => {
      active = false;
    };
  }, []);

  // Backend search trigger when query changes cleanly
  const [apiSearchDesigns, setApiSearchDesigns] = useState<DesignItem[] | null>(null);
  useEffect(() => {
    const q = searchQuery.trim();
    if (!q) {
      setApiSearchDesigns(null);
      return;
    }
    let active = true;
    const timer = window.setTimeout(() => {
      AxiosConfig.get<{ data?: { products?: Partial<DesignItem>[] } }>(
        `/api/v1/search?q=${encodeURIComponent(q)}`
      )
        .then((res) => {
          if (!active) return;
          const rows = res.data?.data?.products;
          if (Array.isArray(rows)) {
            setApiSearchDesigns(rows.map((d, idx) => normalizeDesignItem(d, idx)));
          }
        })
        .catch(() => {
          // Retain local filter smoothly
        });
    }, 220);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [searchQuery]);

  const filteredShowroom = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((item) => {
      const catMatch = selectedCategory === "all" || item.category === selectedCategory;
      const roomMatch = selectedRoom === "all" || item.room === selectedRoom;
      const priceMatch = item.price <= maxPrice;
      const queryMatch =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.designer.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q);
      return catMatch && roomMatch && priceMatch && queryMatch;
    });

    return [...list].sort((a, b) => {
      if (sortOrder === "price-asc") return a.price - b.price;
      if (sortOrder === "price-desc") return b.price - a.price;
      if (sortOrder === "rating") return b.rating - a.rating;
      return (b.isBestSeller ? 1 : 0) - (a.isBestSeller ? 1 : 0);
    });
  }, [products, selectedCategory, selectedRoom, maxPrice, searchQuery, sortOrder]);

  const filteredDesigns = useMemo(() => {
    const base = apiSearchDesigns ?? designProducts;
    const q = searchQuery.trim().toLowerCase();
    if (!q || apiSearchDesigns) return base;
    return base.filter(
      (d) =>
        d.Design_Name.toLowerCase().includes(q) ||
        d.Design_Description.toLowerCase().includes(q) ||
        (d.Categories || []).some((c) => c.toLowerCase().includes(q))
    );
  }, [apiSearchDesigns, designProducts, searchQuery]);

  const handleQuickAdd = (e: React.MouseEvent, item: FurnitureProduct) => {
    e.stopPropagation();
    addToCart(item, 1);
    setAddedId(item.id);
    window.setTimeout(() => setAddedId(null), 1600);
  };

  const handleOpenCompare = async () => {
    if (compareIds.length === 0) return;
    setLoadingCompare(true);
    setCompareModalOpen(true);
    try {
      const res = await AxiosConfig.post<{ data?: Partial<DesignItem>[] }>("/api/v1/comparisons", {
        productIds: compareIds,
      });
      if (Array.isArray(res.data?.data)) {
        setComparisonResults(res.data.data.map((d, i) => normalizeDesignItem(d, i)));
      }
    } catch {
      setComparisonResults(
        designProducts.filter((d) => compareIds.includes(String(d.DesignID)))
      );
    } finally {
      setLoadingCompare(false);
    }
  };

  const handleResetFilters = () => {
    setSelectedCategory("all");
    setSelectedRoom("all");
    setSearchQuery("");
    setMaxPrice(600);
    setSortOrder("featured");
    setSearchParams({});
  };

  const promoLead = promotions[0];

  return (
    <div className="w-full bg-white text-slate-900 flex flex-col">
      <PageMetadata
        title="Shop Curated Furniture & Architectural Systems — Furnish"
        description="Shop designer sofas, chairs, dining tables, architectural lighting, and custom aluminium glazing systems with live trade offers."
        canonicalPath="/shop"
        ogImage="/assets/furnish/hero_furnish_teal_sofa_1796498688500.jpg"
      />

      {/* Storefront Hero Banner matching Home dark ocean-teal style */}
      <section className="w-full max-w-[1720px] mx-auto px-4 sm:px-6 md:px-8 lg:px-10 xl:px-12 pt-6 sm:pt-8">
        <div className="bg-gradient-to-br from-[#0c3c4b] to-[#082a35] text-white rounded-3xl p-6 sm:p-10 shadow-xl relative overflow-hidden">
          <div
            aria-hidden="true"
            className="absolute -right-12 -top-12 w-64 h-64 bg-teal-400/15 rounded-full blur-3xl pointer-events-none"
          />

          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-4">
              <span className="text-xs font-bold text-[#67E8F9] uppercase tracking-[0.2em]">
                Furnish &amp; Innovista Storefront
              </span>
              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-tight text-white">
                Shop Architectural Living &amp; Bespoke Pieces
              </h1>
              <p className="text-sm sm:text-base text-cyan-100/85 max-w-xl leading-relaxed">
                Pair sculptural residential furniture with precision-engineered doors, partitions, and glazing systems—customized finishes and direct delivery.
              </p>

              {/* Inline Storefront Search */}
              <div className="pt-2 flex flex-col sm:flex-row gap-2.5 max-w-xl">
                <div className="relative flex-1">
                  <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search chairs, sofas, pedestal tables, aluminium doors..."
                    className="w-full h-11 pl-10 pr-9 rounded-xl bg-white text-slate-900 placeholder-slate-400 text-sm focus:outline-none focus:ring-2 focus:ring-[#67E8F9]"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery("")}
                      aria-label="Clear search"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      <FiX />
                    </button>
                  )}
                </div>
                <Link
                  to="/OrderCart"
                  className="h-11 px-5 rounded-xl bg-white/15 hover:bg-white/25 backdrop-blur-md border border-white/25 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 no-underline transition-colors whitespace-nowrap"
                >
                  <FiShoppingBag />
                  <span>Quote &amp; Order Cart</span>
                </Link>
              </div>
            </div>

            {/* Active Promo Card matching Home Promo card */}
            <div className="lg:col-span-5">
              <div className="bg-white/10 backdrop-blur-md border border-white/15 rounded-2xl p-5 sm:p-6 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-300">
                    <FiTag />
                    <span>{promoLead ? promoLead.name : "Showroom Offer"}</span>
                  </span>
                  <span className="text-xs font-extrabold text-white tabular-nums">
                    {promoLead?.discountValue ? `${promoLead.discountValue}% OFF` : "30% OFF"}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-cyan-50/90 leading-relaxed m-0">
                  {promoLead?.description ||
                    "Apply privilege code FURNISH30 in your Shopping Bag for 30% off showroom orders over $100."}
                </p>
                <div className="pt-2 flex items-center justify-between gap-3 border-t border-white/10">
                  <span className="font-mono text-sm font-bold tracking-wider text-amber-300 bg-black/25 px-3 py-1.5 rounded-lg border border-white/10">
                    FURNISH30
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText("FURNISH30");
                      setCopiedPromo(true);
                      window.setTimeout(() => setCopiedPromo(false), 2000);
                    }}
                    className="px-4 py-2 rounded-xl bg-white text-slate-900 hover:bg-cyan-50 text-xs font-bold cursor-pointer transition-colors"
                  >
                    {copiedPromo ? "Copied!" : "Copy Code"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Filter & Collection Toolbar */}
      <section className="w-full max-w-[1720px] mx-auto px-4 sm:px-6 md:px-8 lg:px-10 xl:px-12 pt-8 pb-4">
        <div className="bg-[#f6f7f9] rounded-3xl p-4 sm:p-6 border border-slate-100 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            {/* Scope Switcher */}
            <div className="flex flex-wrap items-center gap-2">
              {[
                { id: "all" as const, label: "All Storefront" },
                { id: "showroom" as const, label: `Showroom Pieces (${filteredShowroom.length})` },
                { id: "architectural" as const, label: `Architectural Systems (${filteredDesigns.length})` },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCollectionScope(tab.id)}
                  className={`px-4 py-2 rounded-full text-xs sm:text-sm font-semibold transition-all cursor-pointer whitespace-nowrap ${
                    collectionScope === tab.id
                      ? "bg-[#0e4b5d] text-white shadow-sm"
                      : "bg-white text-slate-600 border border-slate-200 hover:text-slate-900"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Sort & Price Controls */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2 text-xs text-slate-600">
                <span className="font-semibold">Max Price:</span>
                <input
                  type="range"
                  min={100}
                  max={600}
                  step={20}
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(Number(e.target.value))}
                  className="accent-[#0e4b5d] w-24 sm:w-28 cursor-pointer"
                />
                <span className="font-extrabold text-[#0e4b5d] tabular-nums w-12">
                  ${maxPrice}
                </span>
              </div>

              <select
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value as typeof sortOrder)}
                aria-label="Sort showroom items"
                className="h-9 px-3 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 focus:border-[#0e4b5d] focus:outline-none"
              >
                <option value="featured">Featured First</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
                <option value="rating">Top Rated</option>
              </select>

              {(selectedCategory !== "all" || selectedRoom !== "all" || searchQuery || maxPrice < 600) && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="h-9 px-3 rounded-xl bg-white border border-slate-200 hover:border-[#0e4b5d] text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <FiRotateCcw className="text-xs" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>

          {/* Room & Furniture Category Filters */}
          {collectionScope !== "architectural" && (
            <div className="pt-3 border-t border-slate-200/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 sm:pb-0">
                {CATEGORY_FILTERS.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCategory(cat.id)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                      selectedCategory === cat.id
                        ? "bg-slate-900 text-white"
                        : "bg-white text-slate-600 hover:bg-slate-200/70"
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 sm:pb-0">
                {ROOM_FILTERS.map((room) => (
                  <button
                    key={room.id}
                    type="button"
                    onClick={() => setSelectedRoom(room.id)}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                      selectedRoom === room.id
                        ? "bg-[#c85a32] text-white"
                        : "bg-white text-slate-600 hover:bg-slate-200/70"
                    }`}
                  >
                    {room.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Section 1: Furnish Showroom Pieces */}
      {collectionScope !== "architectural" && (
        <section className="w-full max-w-[1720px] mx-auto px-4 sm:px-6 md:px-8 lg:px-10 xl:px-12 py-8">
          <div className="flex items-end justify-between gap-4 mb-6">
            <div>
              <span className="text-xs font-bold text-teal-800 uppercase tracking-widest">
                Ready-To-Ship Collection
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mt-1">
                Showroom Furniture &amp; Lighting
              </h2>
            </div>
            <span className="text-xs font-semibold text-slate-500 tabular-nums">
              {filteredShowroom.length} {filteredShowroom.length === 1 ? "piece" : "pieces"}
            </span>
          </div>

          {filteredShowroom.length === 0 ? (
            <div className="rounded-3xl bg-[#f6f7f9] border border-slate-100 p-10 text-center space-y-3">
              <p className="text-sm font-semibold text-slate-700">
                No showroom furniture matches the current filters.
              </p>
              <button
                type="button"
                onClick={handleResetFilters}
                className="px-5 py-2.5 rounded-full bg-[#0e4b5d] text-white text-xs font-bold cursor-pointer"
              >
                Show All Pieces
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredShowroom.map((product) => {
                const isWish = isInWishlist(product.id);
                const isJustAdded = addedId === product.id;

                return (
                  <article
                    key={product.id}
                    className="group bg-white rounded-3xl p-5 border border-slate-100 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06)] hover:shadow-[0_14px_34px_-6px_rgba(14,75,93,0.14)] transition-all duration-300 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <span className="text-[11px] font-bold text-teal-800 uppercase tracking-wider">
                          {product.category} · {product.room}
                        </span>
                        <button
                          type="button"
                          onClick={() => toggleWishlist(product.id)}
                          aria-label={`Save ${product.name} to wishlist`}
                          className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                            isWish
                              ? "bg-red-50 text-red-500"
                              : "bg-slate-50 text-slate-400 hover:text-red-500 hover:bg-red-50"
                          }`}
                        >
                          <FiHeart className={`text-sm ${isWish ? "fill-current" : ""}`} />
                        </button>
                      </div>

                      <div
                        onClick={() => navigate(`/product/${product.id}`)}
                        className="relative aspect-[4/3] rounded-2xl overflow-hidden bg-slate-50 mb-4 cursor-pointer"
                      >
                        <img
                          src={product.image}
                          alt={product.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                        <div className="absolute bottom-2.5 right-2.5 flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              open360View(product);
                            }}
                            title="360° Studio View"
                            className="px-2.5 py-1.5 rounded-xl bg-white/95 hover:bg-white text-slate-900 text-[11px] font-bold shadow-sm inline-flex items-center gap-1 cursor-pointer"
                          >
                            <FiRotateCw className="text-[#0e4b5d]" />
                            <span>360°</span>
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openCustomizer(product);
                            }}
                            title="Customize materials & dimensions"
                            className="px-2.5 py-1.5 rounded-xl bg-slate-900/90 hover:bg-[#0e4b5d] text-white text-[11px] font-bold shadow-sm inline-flex items-center gap-1 cursor-pointer"
                          >
                            <FiSliders />
                            <span>Bespoke</span>
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-xs text-slate-400">
                        <span>{product.designer}</span>
                        <span className="inline-flex items-center gap-1 font-bold text-amber-500">
                          <FiStar className="fill-current" />
                          <span className="text-slate-700 tabular-nums">{product.rating.toFixed(1)}</span>
                        </span>
                      </div>

                      <Link
                        to={`/product/${product.id}`}
                        className="block mt-1 text-base sm:text-lg font-bold text-slate-900 hover:text-[#0e4b5d] no-underline transition-colors"
                      >
                        {product.name}
                      </Link>
                      <p className="mt-1 text-xs text-slate-500 line-clamp-2 leading-relaxed">
                        {product.description}
                      </p>
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                      <div>
                        <span className="text-lg font-extrabold text-slate-900 tabular-nums">
                          ${product.price.toFixed(2)}
                        </span>
                        {product.originalPrice && (
                          <span className="ml-2 text-xs text-slate-400 line-through tabular-nums">
                            ${product.originalPrice.toFixed(2)}
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={(e) => handleQuickAdd(e, product)}
                        className={`px-4 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer shadow-xs ${
                          isJustAdded
                            ? "bg-teal-600 text-white"
                            : "bg-[#0e4b5d] hover:bg-[#09323e] text-white"
                        }`}
                      >
                        {isJustAdded ? <FiCheck /> : <FiShoppingBag />}
                        <span>{isJustAdded ? "Added" : "Add to Bag"}</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Section 2: Architectural Aluminium & Glazing Systems */}
      {collectionScope !== "showroom" && (
        <section className="bg-[#f6f7f9] border-t border-slate-100 py-12">
          <div className="w-full max-w-[1720px] mx-auto px-4 sm:px-6 md:px-8 lg:px-10 xl:px-12">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
              <div>
                <span className="text-xs font-bold text-teal-800 uppercase tracking-widest">
                  Architectural Engineering
                </span>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mt-1">
                  Custom Architectural Systems
                </h2>
              </div>
              <Link
                to="/products"
                className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#0e4b5d] hover:underline no-underline"
              >
                <span>Open Technical Portfolio</span>
                <FiArrowRight />
              </Link>
            </div>

            {filteredDesigns.length === 0 ? (
              <div className="rounded-3xl bg-white border border-slate-200 p-8 text-center text-sm text-slate-500">
                No architectural systems matched your search query.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 items-stretch">
                {filteredDesigns.map((design) => (
                  <ProductSystemCard key={design.DesignID} design={design} showCompareToggle />
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* Section 3: Recommended Systems from /api/v1/recommendations */}
      {recommendations.length > 0 && (
        <section className="w-full max-w-[1720px] mx-auto px-4 sm:px-6 md:px-8 lg:px-10 xl:px-12 py-12">
          <div className="flex items-end justify-between gap-4 mb-6">
            <div>
              <span className="text-xs font-bold text-teal-800 uppercase tracking-widest">
                Tailored Selection
              </span>
              <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight mt-1">
                Recommended For Your Project
              </h2>
            </div>
            <Link
              to={isLoggedIn ? "/OrderCart" : "/contact"}
              className="text-xs font-bold text-[#0e4b5d] hover:underline no-underline"
            >
              {isLoggedIn ? "Open Quote Cart →" : "Book Consultation →"}
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 items-stretch">
            {recommendations.map((rec) => (
              <ProductSystemCard key={`rec-${rec.DesignID}`} design={rec} />
            ))}
          </div>
        </section>
      )}

      {/* Sticky Compare Bar when items selected */}
      {compareIds.length > 0 && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 bg-slate-900 text-white px-5 py-3 rounded-full shadow-2xl border border-slate-700 flex items-center gap-4">
          <span className="text-xs font-bold tabular-nums">
            <FiColumns className="inline mr-1.5 text-teal-400" />
            {compareIds.length} Selected to Compare
          </span>
          <button
            type="button"
            onClick={handleOpenCompare}
            className="px-3.5 py-1.5 rounded-full bg-[#0e4b5d] hover:bg-teal-600 text-white text-xs font-bold cursor-pointer transition-colors"
          >
            Compare Specs
          </button>
          <button
            type="button"
            onClick={clearCompare}
            aria-label="Clear comparison selection"
            className="text-slate-400 hover:text-white cursor-pointer"
          >
            <FiX />
          </button>
        </div>
      )}

      {/* Side-by-Side Comparison Modal powered by POST /api/v1/comparisons */}
      {compareModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setCompareModalOpen(false)}
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-4xl bg-white rounded-3xl p-6 sm:p-8 shadow-2xl max-h-[88vh] overflow-y-auto space-y-5"
          >
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-teal-800 uppercase tracking-widest">
                  Technical Matrix
                </span>
                <h3 className="text-xl font-extrabold text-slate-900 mt-0.5">
                  Side-by-Side System Comparison
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCompareModalOpen(false)}
                className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 cursor-pointer"
              >
                <FiX />
              </button>
            </div>

            {loadingCompare ? (
              <div className="py-12 text-center text-sm text-slate-500">Loading comparison matrix...</div>
            ) : comparisonResults.length === 0 ? (
              <div className="py-8 text-center text-sm text-slate-500">Select architectural systems to compare specs.</div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {comparisonResults.map((item) => {
                  const imgs = sanitizeDesignImages(item.Design_Image);
                  return (
                    <div
                      key={item.DesignID}
                      className="rounded-2xl bg-[#f6f7f9] border border-slate-200 p-4 space-y-3 flex flex-col justify-between"
                    >
                      <div className="space-y-2.5">
                        <img
                          src={imgs[0]}
                          alt={item.Design_Name}
                          referrerPolicy="no-referrer"
                          className="w-full aspect-[4/3] object-cover rounded-xl bg-white"
                        />
                        <h4 className="text-sm font-bold text-slate-900">{item.Design_Name}</h4>
                        <div className="space-y-1.5 text-xs text-slate-600 pt-2 border-t border-slate-200">
                          <div>
                            <strong className="text-slate-800">Category:</strong>{" "}
                            {item.Categories?.[0] || "Custom"}
                          </div>
                          <div>
                            <strong className="text-slate-800">Thermal:</strong>{" "}
                            {item.performance?.thermalInsulation || "2.3 W/m²·K"}
                          </div>
                          <div>
                            <strong className="text-slate-800">Acoustic:</strong>{" "}
                            {item.performance?.soundInsulation || "38 dB"}
                          </div>
                          <div>
                            <strong className="text-slate-800">Wind Load:</strong>{" "}
                            {item.performance?.windResistance || "CW-PG50"}
                          </div>
                        </div>
                      </div>
                      <Link
                        to={`/product/${item.DesignID}`}
                        onClick={() => setCompareModalOpen(false)}
                        className="mt-2 py-2 px-3 rounded-xl bg-[#0e4b5d] text-white text-xs font-bold text-center no-underline block"
                      >
                        View Full Specs
                      </Link>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      <FurnishCustomizerModal
        product={activeCustomizerProduct}
        onClose={closeCustomizer}
      />
    </div>
  );
}
