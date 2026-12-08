import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { App as AntdApp } from "antd";
import {
  FiCheck,
  FiHeart,
  FiShoppingBag,
  FiArrowRight,
  FiZap,
  FiFileText,
} from "react-icons/fi";
import { useFurniture } from "../Context/useFurniture";
import { useAuth } from "../Context/AuthContext";
import { buildSignupRedirectUrl } from "../utils/authHelpers";
import RequestQuoteModal from "./RequestQuoteModal";
import type { UnifiedItem } from "../data/platformTaxonomy";
import { calculateDiscountPercent } from "../../../shared/currencyHelpers";
import { useProductCardTheme } from "../utils/productCardTheme";
import {
  GreenParcelBoxBadge,
  BlueGiftBoxBadge,
} from "./ProductCardBadges";

export type CardSizeOption = "compact" | "default" | "large";

interface UnifiedProductCardProps {
  item: UnifiedItem;
  size?: CardSizeOption;
  isDeal?: boolean;
  isSpecial?: boolean;
}

export default function UnifiedProductCard({
  item,
  size = "default",
  isDeal = false,
  isSpecial = false,
}: UnifiedProductCardProps) {
  const { message } = AntdApp.useApp();
  const navigate = useNavigate();
  const { isLoggedIn } = useAuth();
  const { formatPrice, addToCart, toggleWishlist, isInWishlist } = useFurniture();
  const { theme } = useProductCardTheme();

  const [quoteModalOpen, setQuoteModalOpen] = useState(false);
  const [isAdded, setIsAdded] = useState(false);

  // Determine wish status from id
  const wishId =
    item.department === "architectural"
      ? item.numericId ?? item.id
      : item.rawFurniture?.id || item.id;
  const isWish = isInWishlist(wishId);

  // Detail link to view completely
  const detailPath =
    item.department === "architectural"
      ? `/products/${item.numericId || encodeURIComponent(item.id)}`
      : `/product/${item.rawFurniture?.id || item.id}`;

  const discountPercent =
    item.originalPrice && item.originalPrice > item.price
      ? calculateDiscountPercent(item.price, item.originalPrice)
      : item.isOnSale
      ? 15
      : 0;

  const isDealItem =
    isDeal ||
    isSpecial ||
    discountPercent >= 20 ||
    Boolean(item.rawFurniture?.isSuperSale) ||
    Boolean(item.rawFurniture?.tag?.toLowerCase().includes("deal"));

  // Check bundle and gift status
  const hasBundle = Boolean(
    item.rawFurniture?.bundleOffer?.enabled ??
    item.rawFurniture?.bundleOffer ??
    item.department === "architectural"
  );
  const hasGift = Boolean(
    item.rawFurniture?.tag?.toLowerCase().includes("gift") ||
    item.isBestSeller ||
    item.price >= 120
  );

  const displayImage = item.image;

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
      const defaultColor = item.rawFurniture.colors[0]?.name || "Default";
      addToCart(item.rawFurniture, 1, defaultColor);
      setIsAdded(true);
      message.success(`${item.name} added to cart`);
      setTimeout(() => setIsAdded(false), 1600);
    }
  };

  const handleViewComplete = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigate(detailPath);
  };

  return (
    <>
      <article
        onClick={handleViewComplete}
        className={`group rounded-none transition-all duration-200 flex flex-col justify-between overflow-hidden relative cursor-pointer border ${
          size === "compact" ? "text-xs" : ""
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
            <span>Special Deal</span>
          </div>
        )}

        {/* 1. PRODUCT IMAGE - FITS FULL TOP OF THE CARD WITH ZERO RADIUS */}
        <div className={`relative w-full aspect-[4/3] bg-slate-100 overflow-hidden rounded-none ${isDealItem ? "mt-3.5" : ""}`}>
          <img
            src={displayImage}
            alt={item.name}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105 rounded-none"
          />

          {/* Top-Left Badges: Discount % + Deal badge */}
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
                toggleWishlist(wishId);
              }}
              className={`w-6 h-6 sm:w-7 sm:h-7 rounded-none flex items-center justify-center transition-colors cursor-pointer shadow-xs border ${
                isWish
                  ? "bg-red-50 text-red-500 border-red-200"
                  : "bg-white/90 text-slate-500 hover:text-red-500 hover:bg-white border-white/80"
              }`}
              aria-label={isWish ? "Remove favorite" : "Save favorite"}
            >
              <FiHeart className={`text-xs ${isWish ? "fill-current" : ""}`} />
            </button>

            {/* GREEN COLOR PARCEL BOX (Animated turning and hopping box if selected for bundle) */}
            {hasBundle && (
              <GreenParcelBoxBadge
                color={theme.parcelColor}
                onClick={handleViewComplete}
                title="Bundle Package Available! Click to view completely"
              />
            )}

            {/* BLUE COLOR GIFT BOX (If gift is eligible) */}
            {hasGift && !hasBundle && (
              <BlueGiftBoxBadge
                color={theme.giftColor}
                onClick={handleViewComplete}
                title="Gift Box Promotion! Click to view completely"
              />
            )}
          </div>
        </div>

        {/* 2. PRICE BELOW IMAGE & BUTTONS TO ADD TO CART OR BUY */}
        <div className={`p-2 sm:p-2.5 flex-1 flex flex-col justify-between ${size === "compact" ? "space-y-1.5" : "space-y-2"}`}>
          {/* Price Row */}
          <div className="flex items-baseline justify-between gap-1 flex-wrap">
            <div className="flex items-baseline gap-1.5">
              <span
                className="text-xs sm:text-sm md:text-base font-black tabular-nums tracking-tight"
                style={{ color: theme.priceColor }}
              >
                {item.department === "architectural" ? "From " : ""}
                {formatPrice(item.price)}
              </span>
              {item.originalPrice && item.originalPrice > item.price && (
                <span className="text-[10px] sm:text-xs text-slate-400 line-through tabular-nums">
                  {formatPrice(item.originalPrice)}
                </span>
              )}
            </div>

            {/* View Completely Indicator */}
            <span className="text-[9px] font-bold text-[#0e4b5d] hover:underline flex items-center gap-0.5">
              <span>View</span>
              <FiArrowRight className="text-[8px]" />
            </span>
          </div>

          {/* Action Buttons: Add to Cart / Request Quote & Buy / View */}
          <div className="grid grid-cols-2 gap-1 pt-1 border-t border-slate-100">
            <button
              type="button"
              onClick={handlePrimaryAction}
              className={`w-full py-1.5 px-1 text-[10px] sm:text-[11px] font-bold rounded-none flex items-center justify-center gap-1 cursor-pointer transition-all shadow-xs ${
                isAdded
                  ? "bg-teal-600 text-white"
                  : "hover:opacity-90 text-white"
              }`}
              style={{
                backgroundColor: isAdded ? undefined : theme.buttonBg,
                color: isAdded ? undefined : theme.buttonText,
              }}
            >
              {isAdded ? (
                <>
                  <FiCheck className="text-[11px]" />
                  <span className="truncate">Added!</span>
                </>
              ) : item.department === "architectural" ? (
                <>
                  <FiFileText className="text-[11px]" />
                  <span className="truncate">Quote</span>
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
              title="Click to view full product details, all specifications and options"
            >
              <span>Buy / View</span>
              <FiArrowRight className="text-[10px]" />
            </button>
          </div>
        </div>
      </article>

      {/* REQUEST QUOTE MODAL (For Architectural Systems) */}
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
