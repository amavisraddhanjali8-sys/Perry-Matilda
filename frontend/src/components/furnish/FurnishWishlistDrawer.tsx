import React from "react";
import { FiX, FiHeart, FiTrash2, FiShoppingBag } from "react-icons/fi";
import { useFurniture } from "../../Context/useFurniture";

export default function FurnishWishlistDrawer() {
  const {
    wishlist,
    products,
    toggleWishlist,
    addToCart,
    isWishlistOpen,
    setIsWishlistOpen,
  } = useFurniture();

  if (!isWishlistOpen) return null;

  const wishlistProducts = products.filter((p) => wishlist.includes(p.id));

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex justify-end"
      onClick={() => setIsWishlistOpen(false)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-white h-full shadow-2xl flex flex-col justify-between overflow-hidden animate-slideInRight"
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FiHeart className="text-xl text-red-500 fill-current" />
            <h3 className="text-lg font-bold text-slate-900">
              Saved Favorites ({wishlist.length})
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setIsWishlistOpen(false)}
            className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center transition-colors cursor-pointer"
            aria-label="Close wishlist"
          >
            <FiX className="text-lg" />
          </button>
        </div>

        {/* List of saved products */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {wishlistProducts.length === 0 ? (
            <div className="py-16 text-center text-slate-400 space-y-3">
              <FiHeart className="text-5xl mx-auto text-slate-300" />
              <p className="text-sm font-medium">No items saved to your favorites yet.</p>
            </div>
          ) : (
            wishlistProducts.map((prod) => (
              <div
                key={prod.id}
                className="flex items-center gap-4 p-3 bg-slate-50/80 rounded-2xl border border-slate-100"
              >
                <div className="w-16 h-16 rounded-xl bg-white p-1 border border-slate-200 shrink-0 overflow-hidden flex items-center justify-center">
                  <img
                    src={prod.image}
                    alt={prod.name}
                    className="w-full h-full object-contain"
                  />
                </div>

                <div className="flex-1 min-w-0">
                  <h4 className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                    {prod.name}
                  </h4>
                  <p className="text-[11px] text-slate-500 font-medium">
                    {prod.designer}
                  </p>
                  <p className="text-xs font-extrabold text-[#0e4b5d] tabular-nums mt-0.5">
                    ${prod.price.toFixed(2)}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      addToCart(prod, 1);
                      toggleWishlist(prod.id);
                    }}
                    className="p-2 rounded-lg bg-[#0e4b5d] text-white hover:bg-[#09323e] transition-colors cursor-pointer"
                    title="Move to Shopping Bag"
                  >
                    <FiShoppingBag className="text-sm" />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleWishlist(prod.id)}
                    className="p-2 rounded-lg text-slate-400 hover:text-red-500 transition-colors cursor-pointer"
                    title="Remove from favorites"
                  >
                    <FiTrash2 className="text-sm" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="p-4 border-t border-slate-100 bg-slate-50 text-center">
          <button
            type="button"
            onClick={() => setIsWishlistOpen(false)}
            className="text-xs font-bold text-[#0e4b5d] hover:underline"
          >
            Continue Browsing Showroom
          </button>
        </div>
      </div>
    </div>
  );
}
