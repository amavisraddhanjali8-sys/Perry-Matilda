import React from "react";
import { Link } from "react-router-dom";
import { FiHeart, FiShoppingBag, FiStar } from "react-icons/fi";
import type { UnifiedProduct } from "../../../../shared/unifiedProductTypes";
import { useFurniture } from "../../Context/useFurniture";

interface UnifiedRelatedProductsProps {
  relatedProducts: UnifiedProduct[];
  onQuickAdd: (product: UnifiedProduct) => void;
}

export default function UnifiedRelatedProducts({
  relatedProducts,
  onQuickAdd,
}: UnifiedRelatedProductsProps) {
  const { formatPrice, toggleWishlist, isInWishlist } = useFurniture();

  if (!relatedProducts || relatedProducts.length === 0) return null;

  return (
    <div className="w-full flex flex-col gap-5 pt-4">
      <div className="flex items-center justify-between">
        <div>
          <span className="text-xs font-bold text-[#0e4b5d] uppercase tracking-wider">
            Curated Architectural Collections
          </span>
          <h3 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
            Related Pieces &amp; Complementary Designs
          </h3>
        </div>
        <Link
          to="/shop"
          className="text-xs font-bold text-[#0e4b5d] hover:underline no-underline"
        >
          View Full Catalog →
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {relatedProducts.map((item) => {
          const inWish = isInWishlist(item.id);
          const hasDiscount = item.comparePrice && item.comparePrice > item.price;
          const discountPct = hasDiscount
            ? Math.round(((item.comparePrice! - item.price) / item.comparePrice!) * 100)
            : 0;

          return (
            <div
              key={item.id}
              className="group flex flex-col bg-white rounded-3xl border border-slate-200/90 overflow-hidden shadow-xs hover:shadow-md transition-all duration-200 hover:-translate-y-1"
            >
              {/* Image & Wishlist overlay */}
              <div className="relative aspect-4/3 overflow-hidden bg-slate-50">
                <Link to={`/products/${item.slug || item.id}`} className="block w-full h-full">
                  <img
                    src={item.coverImage}
                    alt={item.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-104 transition-transform duration-300"
                    loading="lazy"
                  />
                </Link>

                {discountPct > 0 && (
                  <span className="absolute top-3 left-3 px-2 py-0.5 text-[10px] font-black bg-rose-600 text-white rounded-md shadow-xs">
                    {discountPct}% OFF
                  </span>
                )}

                <button
                  type="button"
                  onClick={() => toggleWishlist(item.id)}
                  className={`absolute top-3 right-3 p-2 rounded-xl backdrop-blur-xs shadow-xs transition-colors cursor-pointer ${
                    inWish
                      ? "bg-rose-50 text-rose-600"
                      : "bg-white/90 text-slate-600 hover:text-slate-900"
                  }`}
                  aria-label="Save to Wishlist"
                >
                  <FiHeart className={`text-sm ${inWish ? "fill-rose-500 text-rose-500" : ""}`} />
                </button>
              </div>

              {/* Content Body */}
              <div className="p-5 flex flex-col flex-1 justify-between gap-3">
                <div className="flex flex-col gap-1">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    {item.category}
                  </span>
                  <Link
                    to={`/products/${item.slug || item.id}`}
                    className="text-sm font-extrabold text-slate-900 group-hover:text-[#0e4b5d] transition-colors no-underline line-clamp-1"
                  >
                    {item.title}
                  </Link>

                  <div className="flex items-center gap-1 text-[11px] text-amber-500">
                    <FiStar className="fill-amber-400 text-amber-400 text-xs" />
                    <span className="font-bold text-slate-800">{item.rating.toFixed(1)}</span>
                    <span className="text-slate-400">({item.reviewsCount})</span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                  <div className="flex flex-col">
                    <span className="text-sm font-black text-[#0e4b5d]">
                      {formatPrice(item.price)}
                    </span>
                    {hasDiscount && (
                      <span className="text-[10px] font-bold text-slate-400 line-through">
                        {formatPrice(item.comparePrice!)}
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onQuickAdd(item)}
                    className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-[#0e4b5d] hover:text-white text-[#0e4b5d] text-xs font-bold transition-all cursor-pointer flex items-center gap-1"
                  >
                    <FiShoppingBag className="text-xs" />
                    <span>Quick Add</span>
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
