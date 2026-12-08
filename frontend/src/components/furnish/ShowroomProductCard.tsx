import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  FiHeart,
  FiShoppingBag,
  FiCheck,
  FiArrowRight,
  FiZap,
} from "react-icons/fi";
import { useFurniture } from "../../Context/useFurniture";
import type { FurnitureProduct } from "../../data/furnitureCatalog";
import { calculateDiscountPercent } from "../../../../shared/currencyHelpers";
import { useProductCardTheme } from "../../utils/productCardTheme";
import {
  GreenParcelBoxBadge,
  BlueGiftBoxBadge,
} from "../ProductCardBadges";

export interface ShowroomProductCardProps {
  product: FurnitureProduct;
  featuredMode?: boolean;
  isDeal?: boolean;
  isSpecial?: boolean;
  size?: "compact" | "default" | "large";
}

export default function ShowroomProductCard({
  product,
  featuredMode = false,
  isDeal = false,
  isSpecial = false,
  size = "default",
}: ShowroomProductCardProps) {
  const navigate = useNavigate();
  const { formatPrice, addToCart, toggleWishlist, isInWishlist } = useFurniture();
  const { theme } = useProductCardTheme();

  const [isJustAdded, setIsJustAdded] = useState(false);

  const isWish = isInWishlist(product.id);
  const discountPercent =
    (product as { discountPercent?: number }).discountPercent ??
    calculateDiscountPercent(product.price, product.originalPrice);

  const isDealItem =
    isDeal ||
    isSpecial ||
    Boolean(product.isSuperSale) ||
    discountPercent >= 25 ||
    Boolean(product.tag?.toLowerCase().includes("deal") || product.tag?.toLowerCase().includes("clearance"));

  // Check for bundle offer and gift eligibility
  const hasBundle = Boolean(product.bundleOffer?.enabled ?? product.bundleOffer);
  const hasGift = Boolean(
    product.tag?.toLowerCase().includes("gift") ||
    product.isBestSeller ||
    product.price >= 120
  );

  const detailPath = `/product/${product.id}`;

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.stopPropagation();
    const defaultColor = product.colors[0]?.name || "Standard";
    addToCart(product, 1, defaultColor);
    setIsJustAdded(true);
    setTimeout(() => setIsJustAdded(false), 1600);
  };

  const handleViewComplete = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigate(detailPath);
  };

  return (
    <article
      onClick={handleViewComplete}
      className={`group rounded-none transition-all duration-200 flex flex-col justify-between overflow-hidden relative cursor-pointer border ${
        featuredMode ? "ring-2 ring-teal-800/30" : ""
      }`}
      style={{
        backgroundColor: isDealItem ? theme.dealBg : theme.cardBg,
        borderColor: isDealItem ? theme.dealBorder : theme.cardBorder,
        borderWidth: isDealItem ? "2px" : "1px",
      }}
    >
      {/* Deal Accent Banner on deal/special items */}
      {isDealItem && (
        <div
          className="absolute top-0 inset-x-0 text-white text-[8px] sm:text-[9px] font-black uppercase tracking-wider py-0.5 text-center flex items-center justify-center gap-1 z-20 shadow-xs"
          style={{
            background: `linear-gradient(90deg, ${theme.dealBorder} 0%, #dc2626 50%, ${theme.dealBorder} 100%)`,
          }}
        >
          <FiZap className="fill-current text-[8px] animate-pulse" />
          <span>Flash Deal</span>
        </div>
      )}

      {/* 1. PRODUCT IMAGE - FITS FULL TOP OF THE CARD WITH ZERO RADIUS */}
      <div className={`relative w-full aspect-[4/3] bg-slate-100 overflow-hidden rounded-none ${isDealItem ? "mt-3.5" : ""}`}>
        <img
          src={product.image}
          alt={product.name}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105 rounded-none"
          referrerPolicy="no-referrer"
        />

        {/* Top-Left Badges: Discount % + Special Tag */}
        <div className="absolute top-1.5 left-1.5 flex flex-col items-start gap-1 z-10 pointer-events-auto">
          {discountPercent > 0 && (
            <div
              title={`${discountPercent}% Discount Applied`}
              className="px-1.5 py-0.5 rounded-none bg-rose-600 text-white font-black flex items-center justify-center shadow-xs"
            >
              <span className="text-[9px] sm:text-[10px] font-black leading-none">
                {discountPercent}% OFF
              </span>
            </div>
          )}

          {isDealItem && (
            <span className="text-[8px] font-black tracking-wide uppercase bg-amber-400 text-amber-950 px-1 py-0.2 rounded-none shadow-xs flex items-center gap-0.5">
              <FiZap className="text-[8px] fill-current" />
              <span>Special</span>
            </span>
          )}
        </div>

        {/* Top-Right Badges: Wishlist Heart + Animated Parcel Box / Gift Box */}
        <div className="absolute top-1.5 right-1.5 z-10 flex flex-col items-end gap-1 pointer-events-auto">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              toggleWishlist(product.id);
            }}
            className={`w-6 h-6 sm:w-7 sm:h-7 rounded-none flex items-center justify-center transition-all cursor-pointer shadow-xs border ${
              isWish
                ? "bg-red-50 text-red-500 border-red-200"
                : "bg-white/90 text-slate-500 hover:text-red-500 hover:bg-white border-white/80"
            }`}
            aria-label={isWish ? "Remove from favorites" : "Save to favorites"}
          >
            <FiHeart className={`text-xs ${isWish ? "fill-current" : ""}`} />
          </button>

          {/* GREEN COLOR PARCEL BOX (Animated turning and hopping box if bundled) */}
          {hasBundle && (
            <GreenParcelBoxBadge
              color={theme.parcelColor}
              onClick={handleViewComplete}
              title={`Bundle Available: ${product.bundleOffer?.title || "Special Bundle"} - Click to view completely`}
            />
          )}

          {/* BLUE COLOR GIFT BOX (If gift perk is eligible) */}
          {hasGift && !hasBundle && (
            <BlueGiftBoxBadge
              color={theme.giftColor}
              onClick={handleViewComplete}
              title="Complimentary Gift Included - Click to view completely"
            />
          )}
        </div>
      </div>

      {/* 2. PRICE BELOW IMAGE & ACTION BUTTONS TO ADD TO CART OR BUY */}
      <div className={`p-2 sm:p-2.5 flex-1 flex flex-col justify-between ${size === "compact" ? "space-y-1.5" : "space-y-2"}`}>
        {/* Price Row: Bold Discounted Price + Original Strikethrough */}
        <div className="flex items-baseline justify-between gap-1 flex-wrap">
          <div className="flex items-baseline gap-1.5">
            <span
              className="text-xs sm:text-sm md:text-base font-black tabular-nums tracking-tight"
              style={{ color: theme.priceColor }}
            >
              {formatPrice(product.price)}
            </span>
            {product.originalPrice && product.originalPrice > product.price && (
              <span className="text-[10px] sm:text-xs text-slate-400 line-through tabular-nums">
                {formatPrice(product.originalPrice)}
              </span>
            )}
          </div>

          {/* View Completely Indicator */}
          <span className="text-[9px] font-bold text-[#0e4b5d] hover:underline flex items-center gap-0.5">
            <span>View</span>
            <FiArrowRight className="text-[8px]" />
          </span>
        </div>

        {/* Action Buttons: Quick Add to Bag / Buy Completely */}
        <div className="grid grid-cols-2 gap-1 pt-1 border-t border-slate-100">
          <button
            type="button"
            onClick={handleQuickAdd}
            className={`w-full py-1.5 px-1 text-[10px] sm:text-[11px] font-bold rounded-none flex items-center justify-center gap-1 cursor-pointer transition-all shadow-xs ${
              isJustAdded
                ? "bg-teal-600 text-white"
                : "hover:opacity-90 text-white"
            }`}
            style={{
              backgroundColor: isJustAdded ? undefined : theme.buttonBg,
              color: isJustAdded ? undefined : theme.buttonText,
            }}
          >
            {isJustAdded ? (
              <>
                <FiCheck className="text-[11px]" />
                <span className="truncate">Added!</span>
              </>
            ) : (
              <>
                <FiShoppingBag className="text-[11px]" />
                <span className="truncate">Add to Cart</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleViewComplete}
            className="w-full py-1.5 px-1 text-[10px] sm:text-[11px] font-bold rounded-none flex items-center justify-center gap-0.5 border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 cursor-pointer transition-colors"
            title="Click to view full specifications, 360 viewer, variants and complete details"
          >
            <span>Buy / View</span>
            <FiArrowRight className="text-[10px]" />
          </button>
        </div>
      </div>
    </article>
  );
}
