import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  FiSearch,
  FiHeart,
  FiHome,
  FiShoppingBag,
  FiStar,
  FiCheck,
  FiTruck,
  FiZap,
  FiTag,
  FiArrowRight,
  FiGrid,
  FiList,
  FiMapPin,
} from "react-icons/fi";
import { useFurniture } from "../../Context/useFurniture";
import type { FurnitureProduct } from "../../data/furnitureCatalog";

const MOBILE_CATEGORIES = [
  { id: "all", label: "All" },
  { id: "drawing", label: "Living Room" },
  { id: "dining", label: "Dining" },
  { id: "bedroom", label: "Bedroom" },
  { id: "chair", label: "Chairs" },
  { id: "table", label: "Tables" },
  { id: "lamp", label: "Lighting" },
];

export default function FurnishMobileShowroom() {
  const navigate = useNavigate();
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
    cartSubtotal,
    wishlist,
    setIsCartOpen,
    setIsWishlistOpen,
  } = useFurniture();

  const [activeBottomNav, setActiveBottomNav] = useState<"home" | "bag" | "star" | "deals" | "profile">("home");
  const [viewLayout, setViewLayout] = useState<"grid" | "list">("grid");
  const [justBoughtId, setJustBoughtId] = useState<string | null>(null);

  const displayList = products.filter((p) => {
    const matchCat =
      selectedCategory === "all" ||
      p.category === selectedCategory ||
      p.room === selectedCategory;
    const matchQuery =
      !searchQuery.trim() ||
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.designer.toLowerCase().includes(searchQuery.toLowerCase());
    return matchCat && matchQuery;
  });

  const handleBuyClick = (e: React.MouseEvent, product: FurnitureProduct) => {
    e.stopPropagation();
    addToCart(product, product.colors[0]?.name || "Natural");
    setJustBoughtId(product.id);
    setTimeout(() => setJustBoughtId(null), 1500);
  };

  return (
    <div className="bg-[#edf0f5] min-h-screen text-slate-900 pb-36 pt-4 px-4 font-sans select-none">
      <div className="max-w-md mx-auto space-y-4">
        {/* Top Location Strip (Matching Image 3 Zepto style) */}
        <div className="flex items-center justify-between text-xs bg-white/70 backdrop-blur-md rounded-2xl p-2.5 shadow-2xs border border-white">
          <div className="flex items-center gap-1.5 text-slate-700 truncate">
            <FiMapPin className="text-[#0e4b5d] shrink-0" />
            <span className="font-semibold truncate">Deliver: 12 Rue des Fleurs, Colombo 07</span>
          </div>
          <span className="text-[10px] font-black uppercase text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200 shrink-0">
            Free Delivery
          </span>
        </div>

        {/* Oakory & Zepto Header */}
        <div className="flex items-center justify-between pt-1">
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight leading-tight m-0">
              Oakory &amp; Furnish
            </h1>
            <p className="text-xs font-semibold text-slate-500 m-0 mt-0.5">
              Crafted Comfort. Timeless Style.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setViewLayout(viewLayout === "grid" ? "list" : "grid")}
              className="w-9 h-9 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-slate-600 shadow-2xs cursor-pointer"
              aria-label="Toggle Layout"
            >
              {viewLayout === "grid" ? <FiList /> : <FiGrid />}
            </button>
          </div>
        </div>

        {/* Search Bar */}
        <div className="flex items-center gap-2.5">
          <div className="flex-1 flex items-center gap-2 bg-white rounded-2xl px-3.5 py-2.5 shadow-2xs border border-white/80">
            <FiSearch className="text-slate-400 text-sm shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search furniture, decor..."
              className="w-full bg-transparent text-xs text-slate-800 placeholder-slate-400 focus:outline-none"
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
        </div>

        {/* Claimable Voucher Strip (Matching Image 3 Zepto ₹0 fees & ₹50-₹200 coupons) */}
        <div className="flex gap-2 overflow-x-auto no-scrollbar py-1">
          {[
            { code: "FURNISH30", label: "30% OFF", sub: "Above $100", color: "bg-[#0e4b5d] text-white" },
            { code: "ZEROFEES", label: "FREE SHIP", sub: "$0 Delivery", color: "bg-emerald-600 text-white" },
            { code: "FABRIC50", label: "$50 OFF", sub: "Custom Fabric", color: "bg-[#c85a32] text-white" },
            { code: "INNO20", label: "20% OFF", sub: "Trade Studio", color: "bg-slate-900 text-white" },
          ].map((v, idx) => (
            <div
              key={idx}
              className={`px-3 py-2 rounded-xl shrink-0 ${v.color} shadow-xs flex flex-col justify-between min-w-28`}
            >
              <div className="flex items-center justify-between text-[10px] font-black uppercase">
                <span>{v.label}</span>
                <FiTag />
              </div>
              <div className="text-[10px] opacity-85 mt-0.5">{v.sub}</div>
              <div className="font-mono text-[9px] font-bold bg-black/25 px-1 py-0.5 rounded mt-1.5 text-center">
                {v.code}
              </div>
            </div>
          ))}
        </div>

        {/* Category Filter Pills (Matching Image 4 Oakory) */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1">
          {MOBILE_CATEGORIES.map((cat) => {
            const isActive = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-4 py-2 rounded-full text-xs font-bold transition-all whitespace-nowrap cursor-pointer shadow-2xs ${
                  isActive
                    ? "bg-[#0e4b5d] text-white shadow-xs"
                    : "bg-white text-slate-600 hover:bg-slate-50 border border-slate-200/60"
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        {/* Product Cards Grid / List (Matching Image 4 Oakory & Image 7 TechNova) */}
        {viewLayout === "grid" ? (
          <div className="grid grid-cols-2 gap-3">
            {displayList.map((product) => {
              const isWish = isInWishlist(product.id);
              const isBought = justBoughtId === product.id;

              return (
                <div
                  key={product.id}
                  onClick={() => open360View(product)}
                  className="bg-white rounded-2xl p-3 shadow-2xs border border-white hover:shadow-md transition-all flex flex-col justify-between cursor-pointer space-y-2 relative group"
                >
                  <div className="relative aspect-square rounded-xl bg-[#f8fafc] overflow-hidden flex items-center justify-center p-2">
                    <img
                      src={product.image}
                      alt={product.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain group-hover:scale-105 transition-transform"
                    />
                    {/* Favorite Heart Badge */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleWishlist(product.id);
                      }}
                      className="absolute top-2 right-2 w-6 h-6 rounded-full bg-white/90 backdrop-blur-xs flex items-center justify-center text-red-500 shadow-2xs cursor-pointer"
                      aria-label="Wishlist"
                    >
                      <FiHeart className={`text-xs ${isWish ? "fill-current" : ""}`} />
                    </button>
                  </div>

                  <div>
                    <h3 className="text-xs font-extrabold text-slate-900 truncate m-0">
                      {product.name}
                    </h3>
                    <div className="flex items-center gap-1 text-[11px] text-amber-500 mt-0.5">
                      <FiStar className="fill-amber-400 text-amber-400 text-[10px]" />
                      <span className="font-bold text-slate-700">{product.rating}</span>
                      <span className="text-slate-400">({product.reviewsCount})</span>
                    </div>

                    {/* Color Swatch Dots (Matching Image 4 Oakory) */}
                    <div className="flex items-center gap-1 mt-1.5">
                      {product.colors.slice(0, 3).map((col, cIdx) => (
                        <span
                          key={cIdx}
                          style={{ backgroundColor: col.hex }}
                          className="w-2.5 h-2.5 rounded-full border border-black/10 inline-block"
                          title={col.name}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-xs font-black text-[#0e4b5d] tabular-nums">
                      ${product.price}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => handleBuyClick(e, product)}
                      className={`px-3 py-1 rounded-full text-[11px] font-bold transition-all cursor-pointer ${
                        isBought
                          ? "bg-emerald-600 text-white"
                          : "bg-[#0e4b5d] hover:bg-[#09323e] text-white"
                      }`}
                    >
                      {isBought ? <FiCheck /> : "Add"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="space-y-3">
            {displayList.map((product) => {
              const isWish = isInWishlist(product.id);
              const isBought = justBoughtId === product.id;

              return (
                <div
                  key={product.id}
                  onClick={() => open360View(product)}
                  className="bg-white rounded-2xl p-3 shadow-2xs border border-white flex items-center gap-3 cursor-pointer group"
                >
                  <div className="w-24 h-24 rounded-xl bg-[#f8fafc] overflow-hidden p-2 shrink-0 relative">
                    <img
                      src={product.image}
                      alt={product.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain"
                    />
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleWishlist(product.id);
                      }}
                      className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-white/90 flex items-center justify-center text-red-500 shadow-2xs"
                    >
                      <FiHeart className={`text-[10px] ${isWish ? "fill-current" : ""}`} />
                    </button>
                  </div>

                  <div className="flex-1 min-w-0">
                    <h3 className="text-xs font-extrabold text-slate-900 truncate m-0">
                      {product.name}
                    </h3>
                    <p className="text-[11px] text-slate-400 m-0 mt-0.5">{product.designer}</p>
                    <div className="flex items-center justify-between mt-2">
                      <span className="text-xs font-black text-[#0e4b5d] tabular-nums">
                        ${product.price}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => handleBuyClick(e, product)}
                        className={`px-3 py-1 rounded-full text-[11px] font-bold ${
                          isBought ? "bg-emerald-600 text-white" : "bg-[#0e4b5d] text-white"
                        }`}
                      >
                        {isBought ? "Added" : "Add to Cart"}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Sticky Floating Cart Prompt (Matching Image 3 Zepto & Image 4 Oakory) */}
        {cartCount > 0 && (
          <div className="fixed bottom-20 left-4 right-4 z-40 max-w-md mx-auto animate-fadeIn">
            <div className="bg-[#0e4b5d] text-white rounded-2xl p-3 shadow-xl flex items-center justify-between gap-3 border border-teal-500/30">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center text-amber-300 font-bold text-sm">
                  <FiShoppingBag />
                </div>
                <div>
                  <span className="text-xs font-extrabold block">
                    {cartCount} {cartCount === 1 ? "Item" : "Items"} in Bag · ${cartSubtotal}
                  </span>
                  <span className="text-[10px] text-teal-200">
                    Unlock extra 30% with code FURNISH30
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => navigate("/checkout")}
                className="px-4 py-2 rounded-xl bg-white text-[#0e4b5d] hover:bg-cyan-50 text-xs font-extrabold flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap shadow-xs"
              >
                <span>Checkout</span>
                <FiArrowRight className="text-xs" />
              </button>
            </div>
          </div>
        )}

        {/* Mobile Claymorphic Bottom Floating Navigation Dock (Matching Image 3 & 4) */}
        <div className="fixed bottom-3 left-4 right-4 z-40 max-w-md mx-auto">
          <div className="bg-white/95 backdrop-blur-xl rounded-full h-14 px-6 flex items-center justify-between shadow-[0_10px_30px_rgba(15,23,42,0.12)] border border-white">
            <button
              type="button"
              onClick={() => setActiveBottomNav("home")}
              className={`flex flex-col items-center justify-center cursor-pointer transition-colors ${
                activeBottomNav === "home" ? "text-[#0e4b5d] font-bold" : "text-slate-400"
              }`}
            >
              <FiHome className="text-lg" />
              <span className="text-[9px] mt-0.5">Home</span>
            </button>

            <button
              type="button"
              onClick={() => navigate("/deals")}
              className="flex flex-col items-center justify-center text-slate-400 hover:text-amber-600 cursor-pointer"
            >
              <FiZap className="text-lg text-amber-500" />
              <span className="text-[9px] mt-0.5 text-amber-600 font-bold">Deals</span>
            </button>

            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              className="relative flex flex-col items-center justify-center text-slate-400 hover:text-[#0e4b5d] cursor-pointer"
            >
              <FiShoppingBag className="text-lg" />
              {cartCount > 0 && (
                <span className="absolute -top-1 right-0 w-3.5 h-3.5 rounded-full bg-[#0e4b5d] text-white text-[8px] font-bold flex items-center justify-center">
                  {cartCount}
                </span>
              )}
              <span className="text-[9px] mt-0.5">Bag</span>
            </button>

            <button
              type="button"
              onClick={() => setIsWishlistOpen(true)}
              className="relative flex flex-col items-center justify-center text-slate-400 hover:text-red-500 cursor-pointer"
            >
              <FiHeart className="text-lg" />
              {wishlist.length > 0 && (
                <span className="absolute -top-1 right-0 w-3.5 h-3.5 rounded-full bg-red-500 text-white text-[8px] font-bold flex items-center justify-center">
                  {wishlist.length}
                </span>
              )}
              <span className="text-[9px] mt-0.5">Saved</span>
            </button>

            <button
              type="button"
              onClick={() => navigate("/track-order")}
              className="flex flex-col items-center justify-center text-slate-400 hover:text-[#0e4b5d] cursor-pointer"
            >
              <FiTruck className="text-lg" />
              <span className="text-[9px] mt-0.5">Track</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
