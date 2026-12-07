import React from "react";
import { FiHeart, FiShoppingBag, FiCheck, FiRotateCw } from "react-icons/fi";
import { useFurniture } from "../../Context/useFurniture";
import type { FurnitureProduct } from "../../data/furnitureCatalog";

const ROOM_TABS = [
  { id: "all", label: "All Spaces" },
  { id: "drawing", label: "Drawing Room" },
  { id: "dining", label: "Dining Room" },
  { id: "bedroom", label: "Bed Room" },
  { id: "kitchen", label: "Kitchen" },
  { id: "outdoor", label: "Outdoor" },
];

export default function FurnishProductGrid() {
  const {
    products,
    selectedRoom,
    setSelectedRoom,
    addToCart,
    toggleWishlist,
    isInWishlist,
    open360View,
  } = useFurniture();

  const [addedId, setAddedId] = React.useState<string | null>(null);

  const displayProducts =
    selectedRoom === "all"
      ? products
      : products.filter((p) => p.room === selectedRoom);

  const handleAddToCart = (e: React.MouseEvent, product: FurnitureProduct) => {
    e.stopPropagation();
    addToCart(product, 1);
    setAddedId(product.id);
    setTimeout(() => setAddedId(null), 1600);
  };

  return (
    <section className="w-full max-w-[1720px] mx-auto px-4 sm:px-6 md:px-8 lg:px-10 xl:px-12 py-8 sm:py-12">
      {/* Section Header with Room Tabs matching Image 1 */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
        <div>
          <span className="text-xs font-bold text-teal-800 uppercase tracking-widest">
            Curated Catalog
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mt-1">
            Featured Showroom Pieces
          </h2>
        </div>

        {/* Room Category Tabs matching Image 1 top right */}
        <div className="flex items-center gap-1 sm:gap-2 overflow-x-auto no-scrollbar pb-2 pt-1">
          {ROOM_TABS.map((tab) => {
            const isActive = selectedRoom === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSelectedRoom(tab.id)}
                className={`px-3.5 sm:px-4 py-1.5 sm:py-2 rounded-full text-xs sm:text-sm font-semibold transition-all whitespace-nowrap cursor-pointer ${
                  isActive
                    ? "bg-[#0e4b5d] text-white shadow-sm"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200/80 hover:text-slate-900"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Grid of Product Cards matching Image 1 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-3 gap-4 sm:gap-6">
        {displayProducts.slice(0, 6).map((product) => {
          const isWish = isInWishlist(product.id);
          const isJustAdded = addedId === product.id;

          return (
            <div
              key={product.id}
              onClick={() => open360View(product)}
              className="group bg-white rounded-2xl sm:rounded-3xl p-3.5 sm:p-5 border border-slate-100 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06)] hover:shadow-[0_12px_32px_-6px_rgba(14,75,93,0.14)] transition-all duration-300 flex flex-col justify-between cursor-pointer relative"
            >
              {/* Card Top: Tag + Wishlist heart */}
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-[10px] sm:text-[11px] font-bold text-teal-700 uppercase tracking-wider bg-teal-50 px-2 py-0.5 rounded-md">
                  {product.category}
                </span>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleWishlist(product.id);
                  }}
                  className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                    isWish
                      ? "bg-red-50 text-red-500"
                      : "bg-slate-50 text-slate-400 hover:text-red-500 hover:bg-red-50"
                  }`}
                  aria-label="Save to Wishlist"
                >
                  <FiHeart className={`text-sm ${isWish ? "fill-current" : ""}`} />
                </button>
              </div>

              {/* Product Thumbnail Container */}
              <div className="relative aspect-[4/3] rounded-xl sm:rounded-2xl overflow-hidden bg-slate-50 mb-3 flex items-center justify-center group-hover:scale-[1.02] transition-transform duration-300">
                <img
                  src={product.image}
                  alt={product.name}
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />

                {/* 360 View Indicator Overlay on Hover */}
                <div className="absolute inset-0 bg-slate-900/20 backdrop-blur-[2px] opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1.5 text-white text-xs font-semibold">
                  <FiRotateCw className="text-sm animate-spin-slow" />
                  <span>360° Studio View</span>
                </div>
              </div>

              {/* Product Info & Price Bar */}
              <div>
                <p className="text-[11px] text-slate-400 font-medium">
                  {product.designer}
                </p>
                <h3 className="text-xs sm:text-base font-bold text-slate-900 tracking-tight leading-snug line-clamp-1 mt-0.5">
                  {product.name}
                </h3>

                <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between">
                  <div>
                    <span className="text-sm sm:text-lg font-extrabold text-slate-900 tabular-nums">
                      ${product.price.toFixed(2)}
                    </span>
                    {product.originalPrice && (
                      <span className="ml-1.5 text-[11px] text-slate-400 line-through tabular-nums">
                        ${product.originalPrice.toFixed(2)}
                      </span>
                    )}
                  </div>

                  {/* Dark Circular Add to Cart Pill/Button matching Image 1 */}
                  <button
                    type="button"
                    onClick={(e) => handleAddToCart(e, product)}
                    aria-label={`Add ${product.name} to Cart`}
                    className={`w-8 h-8 sm:w-10 sm:h-10 rounded-full flex items-center justify-center transition-all cursor-pointer shadow-sm ${
                      isJustAdded
                        ? "bg-teal-600 text-white"
                        : "bg-[#0e4b5d] text-white hover:bg-[#09323e] hover:scale-105"
                    }`}
                  >
                    {isJustAdded ? (
                      <FiCheck className="text-sm" />
                    ) : (
                      <FiShoppingBag className="text-sm" />
                    )}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
