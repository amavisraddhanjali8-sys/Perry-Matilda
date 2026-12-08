import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { App as AntdApp } from "antd";
import { FiCheck, FiHeart, FiShoppingBag } from "react-icons/fi";
import { useFurniture } from "../Context/useFurniture";
import { useAuth } from "../Context/AuthContext";
import { buildSignupRedirectUrl } from "../utils/authHelpers";
import RequestQuoteModal from "./RequestQuoteModal";
import type { UnifiedItem } from "../data/platformTaxonomy";

export type CardSizeOption = "compact" | "default" | "large";

interface UnifiedProductCardProps {
  item: UnifiedItem;
  size?: CardSizeOption;
}

export default function UnifiedProductCard({
  item,
  size = "default",
}: UnifiedProductCardProps) {
  const { message } = AntdApp.useApp();
  const navigate = useNavigate();
  const { isLoggedIn } = useAuth();
  const {
    formatPrice,
    addToCart,
    addDesignToQuoteCart,
    toggleWishlist,
    isInWishlist,
  } = useFurniture();

  const [selectedColorIdx, setSelectedColorIdx] = useState(0);
  const [quoteModalOpen, setQuoteModalOpen] = useState(false);
  const [isAdded, setIsAdded] = useState(false);

  // Determine wish status from id
  const wishId = item.department === "architectural"
    ? item.numericId ?? item.id
    : item.rawFurniture?.id || item.id;
  const isWish = isInWishlist(wishId);

  // Detail link
  const detailPath = item.department === "architectural"
    ? `/products/${item.numericId || encodeURIComponent(item.id)}`
    : `/product/${item.rawFurniture?.id || item.id}`;

  const activeColor = item.colors[selectedColorIdx] || item.colors[0];
  const displayImage = activeColor?.previewImage || item.image;

  const handlePrimaryAction = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (item.department === "architectural") {
      if (!isLoggedIn) {
        message.info("Please sign in to request an architectural quotation.");
        navigate(buildSignupRedirectUrl(window.location.hash.slice(1) || "/shop", "quote"));
        return;
      }
      setQuoteModalOpen(true);
    } else if (item.rawFurniture) {
      addToCart(item.rawFurniture, 1, activeColor?.name || "Default");
      setIsAdded(true);
      message.success(`${item.name} added to cart`);
      setTimeout(() => setIsAdded(false), 1600);
    }
  };

  const handleSecondaryAction = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (item.department === "architectural") {
      addDesignToQuoteCart(item.numericId || item.id);
      setIsAdded(true);
      message.success(`${item.name} added to quote cart`);
      setTimeout(() => setIsAdded(false), 1600);
    } else {
      navigate(detailPath);
    }
  };

  // Minimal radius classes: rounded-md for container, elements, buttons
  const aspectClass =
    size === "compact"
      ? "aspect-square"
      : size === "large"
      ? "aspect-[16/11]"
      : "aspect-[4/3]";

  return (
    <>
      <article
        className="group bg-white rounded-md border border-slate-200/90 hover:border-[#0e4b5d] hover:shadow-sm transition-all duration-150 flex flex-col justify-between overflow-hidden p-3"
      >
        <div>
          {/* Top Image Box */}
          <div className={`relative w-full ${aspectClass} rounded-md bg-slate-100 overflow-hidden cursor-pointer`}>
            <img
              src={displayImage}
              alt={item.name}
              referrerPolicy="no-referrer"
              onClick={() => navigate(detailPath)}
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
            />

            {/* Top-Left Category Badge (One / Two Words) */}
            <div className="absolute top-2 left-2 flex items-center gap-1 z-10 pointer-events-none">
              <span className="text-[10px] font-bold text-slate-800 uppercase tracking-wider bg-white/95 px-2 py-0.5 rounded-sm shadow-xs border border-slate-200/60">
                {item.category}
              </span>
            </div>

            {/* Top-Right Wishlist Button */}
            <div className="absolute top-2 right-2 z-10">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleWishlist(wishId);
                }}
                className={`w-7 h-7 rounded-md flex items-center justify-center transition-colors cursor-pointer shadow-xs border ${
                  isWish
                    ? "bg-red-50 text-red-500 border-red-200"
                    : "bg-white/90 text-slate-500 hover:text-red-500 hover:bg-white border-white/80"
                }`}
                aria-label={isWish ? "Remove favorite" : "Save favorite"}
              >
                <FiHeart className={`text-xs ${isWish ? "fill-current" : ""}`} />
              </button>
            </div>

            {/* Subcategory Label at bottom-left of image */}
            {item.subCategory && (
              <div className="absolute bottom-2 left-2 z-10 pointer-events-none">
                <span className="text-[9px] font-semibold text-white/95 bg-slate-900/75 px-1.5 py-0.5 rounded-sm backdrop-blur-xs">
                  {item.subCategory}
                </span>
              </div>
            )}
          </div>

          {/* Color variant dots (if multi-color) */}
          {item.colors.length > 1 && (
            <div className="flex items-center gap-1 mt-2.5 px-0.5">
              {item.colors.slice(0, 5).map((col, idx) => (
                <button
                  key={`${col.name}-${idx}`}
                  type="button"
                  title={col.name}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedColorIdx(idx);
                  }}
                  style={{ backgroundColor: col.hex }}
                  className={`w-3.5 h-3.5 rounded-sm border transition-transform cursor-pointer ${
                    selectedColorIdx === idx
                      ? "border-[#0e4b5d] scale-110 ring-1 ring-[#0e4b5d]/50"
                      : "border-slate-300 hover:scale-105"
                  }`}
                />
              ))}
            </div>
          )}

          {/* Product Title (Simple, Concise) */}
          <h3 className="mt-2 text-sm font-bold text-slate-900 leading-snug line-clamp-1 group-hover:text-[#0e4b5d] transition-colors">
            <Link to={detailPath} className="no-underline text-inherit hover:underline">
              {item.name}
            </Link>
          </h3>

          {/* Pricing Row */}
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-sm font-extrabold text-[#0e4b5d] tabular-nums">
              {formatPrice(item.price)}
            </span>
            {item.originalPrice && item.originalPrice > item.price && (
              <span className="text-xs text-slate-400 line-through tabular-nums">
                {formatPrice(item.originalPrice)}
              </span>
            )}
          </div>
        </div>

        {/* Action Buttons: Minimal Radius, Clean */}
        <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center gap-2">
          <button
            type="button"
            onClick={handlePrimaryAction}
            className={`flex-1 py-1.5 px-2.5 rounded-md text-xs font-bold text-white transition-colors cursor-pointer text-center ${
              isAdded
                ? "bg-teal-600 hover:bg-teal-700"
                : "bg-[#0e4b5d] hover:bg-[#09323e]"
            }`}
          >
            {isAdded
              ? "Added"
              : item.department === "architectural"
              ? "Request Quote"
              : "Add to Bag"}
          </button>

          <button
            type="button"
            onClick={handleSecondaryAction}
            title={item.department === "architectural" ? "Add to Quote Cart" : "View Details"}
            className="w-8 h-8 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            {isAdded ? (
              <FiCheck className="text-xs text-teal-600" />
            ) : item.department === "architectural" ? (
              <FiShoppingBag className="text-xs" />
            ) : (
              <span className="text-xs font-bold">→</span>
            )}
          </button>
        </div>
      </article>

      {item.department === "architectural" && (
        <RequestQuoteModal
          open={quoteModalOpen}
          onClose={() => setQuoteModalOpen(false)}
          productId={item.numericId || item.id}
          productName={item.name}
          categoryName={item.category}
        />
      )}
    </>
  );
}
