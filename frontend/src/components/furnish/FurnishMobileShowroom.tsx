import React, { useState } from "react";
import {
  FiSearch,
  FiSliders,
  FiHeart,
  FiHome,
  FiShoppingBag,
  FiStar,
  FiUser,
  FiCheck,
} from "react-icons/fi";
import { useFurniture } from "../../Context/useFurniture";
import type { FurnitureProduct } from "../../data/furnitureCatalog";

const MOBILE_CATEGORIES = [
  { id: "all", label: "All" },
  { id: "chair", label: "Chair" },
  { id: "table", label: "Table" },
  { id: "lamp", label: "Lamp" },
  { id: "sofa", label: "Floor" },
];

export default function FurnishMobileShowroom() {
  const {
    products,
    selectedCategory,
    setSelectedCategory,
    searchQuery,
    setSearchQuery,
    addToCart,
    toggleWishlist,
    isInWishlist,
    open360View,
    cartCount,
    wishlist,
    setIsCartOpen,
    setIsWishlistOpen,
  } = useFurniture();

  const [activeBottomNav, setActiveBottomNav] = useState<"home" | "bag" | "star" | "profile">("home");
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);
  const [justBoughtId, setJustBoughtId] = useState<string | null>(null);

  const displayList = products.filter((p) => {
    const matchCat =
      selectedCategory === "all" || p.category === selectedCategory;
    const matchQuery =
      !searchQuery.trim() ||
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.designer.toLowerCase().includes(searchQuery.toLowerCase());
    return matchCat && matchQuery;
  });

  const handleBuyClick = (e: React.MouseEvent, product: FurnitureProduct) => {
    e.stopPropagation();
    addToCart(product, 1, product.colors[0]?.name);
    setJustBoughtId(product.id);
    setTimeout(() => setJustBoughtId(null), 1500);
  };

  return (
    <div className="bg-[#edf0f5] min-h-screen text-slate-900 pb-28 pt-4 px-4 sm:px-6 font-sans">
      <div className="max-w-md mx-auto">
        {/* Mobile Header matching Image 2 Screen 1 */}
        <div className="pt-2 pb-4">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight leading-tight">
            Best Furniture
          </h1>
          <p className="text-sm font-medium text-slate-500 mt-0.5">
            Perfect Choice!
          </p>
        </div>

        {/* Mobile Soft Claymorphic Search Bar + Filter Button */}
        <div className="flex items-center gap-3 mb-5">
          <div className="flex-1 flex items-center gap-2.5 bg-white rounded-2xl px-4 py-3 shadow-[0_4px_16px_rgba(0,0,0,0.04)] border border-white/60">
            <FiSearch className="text-slate-400 text-lg shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search"
              className="w-full bg-transparent text-sm text-slate-800 placeholder-slate-400 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="text-xs text-slate-400 hover:text-slate-600"
              >
                ✕
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setFilterDrawerOpen(!filterDrawerOpen)}
            className="w-12 h-12 rounded-2xl bg-white flex items-center justify-center text-slate-700 shadow-[0_4px_16px_rgba(0,0,0,0.04)] border border-white/60 hover:bg-slate-50 transition-colors cursor-pointer shrink-0"
            aria-label="Filter Options"
          >
            <FiSliders className="text-lg" />
          </button>
        </div>

        {/* Filter Drawer Pills if toggled */}
        {filterDrawerOpen && (
          <div className="bg-white/80 backdrop-blur-md rounded-2xl p-3 mb-4 border border-white shadow-xs text-xs space-y-2 animate-fadeIn">
            <span className="font-bold text-slate-700">Quick Filters</span>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => setSelectedCategory("all")}
                className="px-2.5 py-1 bg-slate-100 rounded-lg text-slate-700"
              >
                Reset All
              </button>
              <button
                onClick={() => setSelectedCategory("chair")}
                className="px-2.5 py-1 bg-slate-100 rounded-lg text-slate-700"
              >
                Chairs Only
              </button>
              <button
                onClick={() => setSelectedCategory("table")}
                className="px-2.5 py-1 bg-slate-100 rounded-lg text-slate-700"
              >
                Tables Only
              </button>
            </div>
          </div>
        )}

        {/* Category Pills Row matching Image 2 Screen 1 */}
        <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar pb-3 mb-4">
          {MOBILE_CATEGORIES.map((cat) => {
            const isActive = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-5 py-2.5 rounded-full text-xs font-bold transition-all whitespace-nowrap cursor-pointer shadow-xs ${
                  isActive
                    ? "bg-[#252837] text-white shadow-md shadow-slate-900/10"
                    : "bg-white text-slate-600 hover:bg-slate-50 border border-white/70"
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        {/* Product Cards Feed matching Image 2 Screen 1 */}
        <div className="space-y-4">
          {displayList.map((product) => {
            const isWish = isInWishlist(product.id);
            const isBought = justBoughtId === product.id;

            return (
              <div
                key={product.id}
                onClick={() => open360View(product)}
                className="bg-white rounded-[26px] p-3.5 shadow-[0_8px_24px_rgba(15,23,42,0.05)] border border-white/80 hover:shadow-md transition-all duration-300 flex items-center gap-3.5 cursor-pointer relative group"
              >
                {/* Left Card Thumbnail with Heart Wishlist Badge */}
                <div className="relative w-28 h-28 sm:w-32 sm:h-32 rounded-2xl bg-[#f7f8fa] flex items-center justify-center p-2 shrink-0 overflow-hidden">
                  <img
                    src={product.image}
                    alt={product.name}
                    className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300"
                    referrerPolicy="no-referrer"
                  />

                  {/* Red/White Favorite Heart Badge */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleWishlist(product.id);
                    }}
                    className="absolute top-2 right-2 w-6 h-6 rounded-full bg-white/90 backdrop-blur-xs flex items-center justify-center text-red-500 shadow-xs cursor-pointer"
                    aria-label="Favorite item"
                  >
                    <FiHeart
                      className={`text-xs ${isWish ? "fill-current" : ""}`}
                    />
                  </button>
                </div>

                {/* Right Card Information */}
                <div className="flex-1 min-w-0 pr-1">
                  <h3 className="text-sm sm:text-base font-extrabold text-slate-900 leading-tight truncate">
                    {product.name}
                  </h3>
                  <p className="text-[11px] font-medium text-slate-400 mt-0.5">
                    {product.designer}
                  </p>

                  <p className="text-[11px] sm:text-xs text-slate-500 mt-1 line-clamp-2 leading-relaxed">
                    {product.description}
                  </p>

                  {/* Price & Buy Action Bar matching Image 2 */}
                  <div className="mt-3 flex items-center justify-between gap-2">
                    <span className="text-sm sm:text-base font-extrabold text-slate-900 tabular-nums">
                      ${product.price.toFixed(2)}
                    </span>

                    <button
                      type="button"
                      onClick={(e) => handleBuyClick(e, product)}
                      className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer shadow-xs ${
                        isBought
                          ? "bg-emerald-600 text-white"
                          : "bg-[#252837] text-white hover:bg-slate-900"
                      }`}
                    >
                      {isBought ? (
                        <span className="flex items-center gap-1">
                          <FiCheck className="text-xs" /> Done
                        </span>
                      ) : (
                        "Buy"
                      )}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Mobile Claymorphic Bottom Floating Navigation Dock matching Image 2 */}
        <div className="fixed bottom-4 left-4 right-4 z-40 max-w-md mx-auto">
          <div className="relative bg-white/95 backdrop-blur-xl rounded-full h-16 px-6 flex items-center justify-between shadow-[0_12px_36px_rgba(15,23,42,0.14)] border border-white">
            {/* Home Tab with Red Notched Circular Indicator */}
            <button
              type="button"
              onClick={() => setActiveBottomNav("home")}
              className="relative flex flex-col items-center justify-center cursor-pointer"
              aria-label="Home"
            >
              <div
                className={`w-11 h-11 rounded-full flex items-center justify-center transition-transform ${
                  activeBottomNav === "home"
                    ? "bg-[#ff5a36] text-white shadow-lg shadow-[#ff5a36]/30 -translate-y-2 scale-110"
                    : "text-slate-400 hover:text-slate-600"
                }`}
              >
                <FiHome className="text-lg" />
              </div>
              <span className="text-[10px] font-bold text-slate-800 -mt-1">
                Home
              </span>
            </button>

            {/* Shopping Bag Tab */}
            <button
              type="button"
              onClick={() => {
                setActiveBottomNav("bag");
                setIsCartOpen(true);
              }}
              className="relative p-2 text-slate-400 hover:text-slate-700 cursor-pointer"
              aria-label="Shopping Bag"
            >
              <FiShoppingBag className="text-xl" />
              {cartCount > 0 && (
                <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-[#ff5a36] text-white text-[9px] font-bold flex items-center justify-center shadow-xs">
                  {cartCount}
                </span>
              )}
            </button>

            {/* Favorites Star Tab */}
            <button
              type="button"
              onClick={() => {
                setActiveBottomNav("star");
                setIsWishlistOpen(true);
              }}
              className="relative p-2 text-slate-400 hover:text-slate-700 cursor-pointer"
              aria-label="Favorites"
            >
              <FiStar className="text-xl" />
              {wishlist.length > 0 && (
                <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-[#ff5a36] text-white text-[9px] font-bold flex items-center justify-center shadow-xs">
                  {wishlist.length}
                </span>
              )}
            </button>

            {/* Profile Tab */}
            <button
              type="button"
              onClick={() => setActiveBottomNav("profile")}
              className="p-2 text-slate-400 hover:text-slate-700 cursor-pointer"
              aria-label="Profile"
            >
              <FiUser className="text-xl" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
