import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { App as AntdApp } from "antd";
import {
  FiCheck,
  FiHeart,
  FiShoppingCart,
  FiZap,
  FiFileText,
  FiStar,
  FiTag,
} from "react-icons/fi";
import { useFurniture } from "../Context/useFurniture";
import { useAuth } from "../Context/AuthContext";
import { buildSignupRedirectUrl } from "../utils/authHelpers";
import RequestQuoteModal from "./RequestQuoteModal";
import type { UnifiedItem } from "../data/platformTaxonomy";
import { useProductCardTheme } from "../utils/productCardTheme";
import {
  GreenParcelBoxBadge,
  BlueGiftBoxBadge,
  VoucherShimmerChip,
} from "./ProductCardBadges";
import { buildDeliveryArrivalLabel } from "../../../shared/locationPricingHelpers";
import {
  canProductDirectCheckout,
  getUnifiedProductById,
} from "../../../shared/unifiedProductTypes";
import {
  getContrastTextColor,
  hexToRgba,
  resolveProductPromoHighlight,
} from "../../../shared/commercePlatformHelpers";

export type CardSizeOption = "compact" | "default" | "large";

interface UnifiedProductCardProps {
  item: UnifiedItem;
  size?: CardSizeOption;
  layout?: "grid" | "horizontal";
  isDeal?: boolean;
  isSpecial?: boolean;
}

export default function UnifiedProductCard({
  item,
  size = "default",
  layout = "grid",
  isDeal = false,
  isSpecial = false,
}: UnifiedProductCardProps) {
  const { message } = AntdApp.useApp();
  const navigate = useNavigate();
  const { isLoggedIn } = useAuth();
  const {
    products,
    designProducts,
    campaigns,
    formatPrice,
    addToCart,
    addDesignToQuoteCart,
    toggleWishlist,
    isInWishlist,
    resolveProductPricing,
  } = useFurniture();
  const { theme } = useProductCardTheme();

  const [quoteModalOpen, setQuoteModalOpen] = useState(false);
  const [isAdded, setIsAdded] = useState(false);
  const [hoverIdx, setHoverIdx] = useState(0);

  const wishId = item.rawFurniture?.id || item.id;
  const isWish = isInWishlist(wishId);

  const lookupId = String(item.rawFurniture?.id || item.id.replace(/^furn-/, ""));
  const unified = getUnifiedProductById(lookupId, products, designProducts);
  const canCheckout = unified ? canProductDirectCheckout(unified) : false;
  const promoHighlight = unified ? resolveProductPromoHighlight(lookupId, unified, campaigns) : null;

  const pricing = resolveProductPricing({
    basePriceUsd: item.price || unified?.price || 0,
    baseComparePriceUsd: item.originalPrice ?? unified?.comparePrice,
    defaultShippingUsd: unified?.shippingCostUsd ?? 12,
    defaultDays: unified?.deliveryDays || 3,
    locationRules: unified?.locationPrices,
  });

  const detailPath = `/products/${encodeURIComponent(item.rawFurniture?.id || lookupId)}`;
  const discountPercent = pricing.discountPercent || (item.isOnSale ? 15 : 0);

  const isDealItem =
    isDeal ||
    isSpecial ||
    discountPercent >= 20 ||
    Boolean(unified?.flashSale) ||
    Boolean(item.rawFurniture?.isSuperSale) ||
    Boolean(item.rawFurniture?.tag?.toLowerCase().includes("deal"));

  const hasBundle = Boolean(
    unified?.bundleOffer?.enabled ??
      item.rawFurniture?.bundleOffer?.enabled ??
      item.rawFurniture?.bundleOffer
  );
  const hasGift = Boolean(
    unified?.giftOffer?.enabled ||
      item.rawFurniture?.tag?.toLowerCase().includes("gift") ||
      item.isBestSeller ||
      pricing.priceUsd >= 120
  );
  const hasVoucher = Boolean(unified?.vouchers && unified.vouchers.length > 0);

  const previewImages = Array.from(
    new Set([item.image, ...(item.images || [])].filter(Boolean))
  );
  const displayImage = previewImages[hoverIdx % previewImages.length] || item.image;
  const arrivalLabel = buildDeliveryArrivalLabel(pricing.estimatedDays);
  const boughtCountText =
    unified?.boughtCountLabel ||
    ((item.reviewsCount || 0) >= 50 ? "100+ bought in past month" : "");

  const handleOpenQuote = (e: React.MouseEvent) => {
    e.stopPropagation();
    addDesignToQuoteCart(lookupId);
    if (!isLoggedIn) {
      message.info("Added to Quotation list — sign in to submit your formal quote request.");
      navigate(buildSignupRedirectUrl(window.location.hash.slice(1) || "/shop", "quote"));
      return;
    }
    setQuoteModalOpen(true);
  };

  const handlePrimaryAction = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!canCheckout || !item.rawFurniture) {
      handleOpenQuote(e);
      return;
    }
    const defaultColor = item.rawFurniture.colors[0]?.name || "Default";
    const ok = addToCart({ ...item.rawFurniture, price: pricing.priceUsd }, 1, defaultColor);
    if (ok) {
      setIsAdded(true);
      message.success(`${item.name} added to cart`);
      setTimeout(() => setIsAdded(false), 1600);
    } else {
      message.info("This item is configured for Request for Quotation only.");
    }
  };

  const handleViewComplete = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigate(detailPath);
  };

  const isTransparent = theme.transparentSurface !== false;
  const highlightTextColor = promoHighlight ? getContrastTextColor(promoHighlight.color) : "#ffffff";

  // HORIZONTAL LIST CARD
  if (layout === "horizontal") {
    return (
      <>
        <article
          onClick={handleViewComplete}
          onMouseEnter={() => {
            if (previewImages.length > 1) setHoverIdx(1);
          }}
          onMouseLeave={() => setHoverIdx(0)}
          className={`group flex flex-col sm:flex-row gap-4 cursor-pointer transition-colors ${
            promoHighlight
              ? "p-4 rounded-xl my-2"
              : "py-4 border-b border-slate-200/80 bg-transparent"
          }`}
          style={
            promoHighlight
              ? {
                  backgroundColor: hexToRgba(promoHighlight.color, 0.08),
                  border: `2px solid ${hexToRgba(promoHighlight.color, 0.72)}`,
                }
              : undefined
          }
        >
          {/* Left Image */}
          <div className="relative w-full sm:w-56 md:w-64 aspect-[4/3] shrink-0 overflow-hidden bg-slate-100/40 rounded-lg">
            <img
              src={displayImage}
              alt={item.name}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
            {!canCheckout && (
              <span className="absolute left-1.5 top-1.5 z-10 px-2 py-0.5 rounded bg-slate-900/85 text-amber-300 text-[9px] font-bold uppercase tracking-wider">
                Quote Only
              </span>
            )}
            <div className="absolute right-1.5 top-1.5 flex flex-col items-end gap-1 z-10">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleWishlist(wishId);
                }}
                className={`w-7 h-7 flex items-center justify-center border cursor-pointer ${
                  isWish ? "bg-red-50 text-red-500 border-red-200" : "bg-white/85 text-slate-600 border-white/70"
                }`}
                aria-label={isWish ? "Remove favorite" : "Save favorite"}
              >
                <FiHeart className={`text-xs ${isWish ? "fill-current" : ""}`} />
              </button>
              {hasBundle && <GreenParcelBoxBadge color={theme.parcelColor} onClick={handleViewComplete} />}
              {hasGift && !hasBundle && <BlueGiftBoxBadge color={theme.giftColor} onClick={handleViewComplete} />}
            </div>
          </div>

          {/* Right Details */}
          <div className="flex-1 flex flex-col justify-between space-y-2">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-1.5">
                {promoHighlight && (
                  <span
                    className="px-2 py-0.5 rounded text-[10px] font-extrabold inline-flex items-center gap-1"
                    style={{ backgroundColor: promoHighlight.color, color: highlightTextColor }}
                  >
                    <FiTag className="text-[10px]" />
                    <span>{promoHighlight.label}</span>
                  </span>
                )}
                {item.isBestSeller && (
                  <span className="px-1.5 py-0.5 bg-[#c85a32] text-white text-[10px] font-bold">
                    #1 Best Seller
                  </span>
                )}
                {isDealItem && (
                  <span className="px-1.5 py-0.5 bg-rose-600 text-white text-[10px] font-bold">
                    Limited time deal
                  </span>
                )}
                <span className="text-[11px] font-semibold text-slate-500">
                  {item.category} · {item.subCategory}
                </span>
              </div>

              <h3 className="text-base sm:text-lg font-semibold text-[#0e4b5d] group-hover:underline m-0">
                {item.name}
              </h3>

              <p className="text-xs text-slate-600 line-clamp-2 m-0 max-w-2xl">
                {unified?.shortDescription || ""}
              </p>

              <div className="flex items-center gap-2 text-xs text-slate-600">
                <span className="font-bold text-slate-900 inline-flex items-center gap-1">
                  <span>{item.rating.toFixed(1)}</span>
                  <FiStar className="fill-current text-amber-500" />
                </span>
                <span className="text-[#0e4b5d]">({item.reviewsCount || 32})</span>
                {boughtCountText && <span className="text-slate-500">· {boughtCountText}</span>}
              </div>

              {/* Price & Location Delivery */}
              <div className="pt-1 flex flex-wrap items-baseline gap-2.5">
                {discountPercent > 0 && (
                  <span className="text-sm font-bold text-rose-600">-{discountPercent}%</span>
                )}
                <span
                  className="text-lg font-black tabular-nums"
                  style={{ color: promoHighlight ? promoHighlight.color : theme.priceColor }}
                >
                  {formatPrice(pricing.priceUsd)}
                </span>
                {pricing.comparePriceUsd && pricing.comparePriceUsd > pricing.priceUsd && (
                  <span className="text-xs text-slate-500 line-through">
                    Typical: {formatPrice(pricing.comparePriceUsd)}
                  </span>
                )}
              </div>

              {pricing.isGeneralFallback ? (
                <div className="text-[11px] font-semibold text-slate-500">
                  General Price · Select your location for delivery dates &amp; rates
                </div>
              ) : (
                <div className="text-xs text-slate-700">
                  Get it as soon as <strong>{arrivalLabel}</strong> ·{" "}
                  <span className="text-slate-500">
                    {formatPrice(pricing.shippingFeeUsd)} delivery to {pricing.locationLabel}
                  </span>
                </div>
              )}

              {hasVoucher && unified?.vouchers?.[0] && (
                <div className="pt-0.5">
                  <VoucherShimmerChip
                    label={unified.vouchers[0].title || `Save with ${unified.vouchers[0].code}`}
                    onClick={handleViewComplete}
                  />
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              {canCheckout && (
                <button
                  type="button"
                  onClick={handlePrimaryAction}
                  title={isAdded ? "Added to Cart" : "Add to Cart"}
                  aria-label={isAdded ? "Added to Cart" : "Add to Cart"}
                  className="w-9 h-9 rounded-none text-sm font-bold cursor-pointer hover:opacity-90 inline-flex items-center justify-center shrink-0 border-0 transition-colors"
                  style={{
                    backgroundColor: isAdded
                      ? "#0d9488"
                      : promoHighlight
                      ? promoHighlight.color
                      : "#0a0a0a",
                    color: isAdded
                      ? "#ffffff"
                      : promoHighlight
                      ? highlightTextColor
                      : "#ffffff",
                  }}
                >
                  {isAdded ? <FiCheck /> : <FiShoppingCart />}
                </button>
              )}
              <button
                type="button"
                onClick={handleOpenQuote}
                className={`h-9 px-5 rounded-none text-[10px] font-extrabold uppercase tracking-[0.14em] cursor-pointer inline-flex items-center gap-1.5 transition-colors ${
                  canCheckout
                    ? "border border-neutral-900 bg-white text-neutral-950 hover:bg-neutral-950 hover:text-white"
                    : "border-0 text-white hover:opacity-90"
                }`}
                style={
                  !canCheckout
                    ? {
                        backgroundColor: promoHighlight ? promoHighlight.color : "#0a0a0a",
                        color: promoHighlight ? highlightTextColor : "#ffffff",
                      }
                    : undefined
                }
              >
                <FiFileText />
                <span>REQUEST QUOTE</span>
              </button>
              <button
                type="button"
                onClick={handleViewComplete}
                className="h-9 px-4 rounded-none border border-neutral-300 bg-white hover:border-neutral-950 text-[10px] font-extrabold uppercase tracking-[0.14em] text-neutral-900 cursor-pointer transition-colors"
              >
                OPTIONS
              </button>
            </div>
          </div>
        </article>

        <RequestQuoteModal
          open={quoteModalOpen}
          onClose={() => setQuoteModalOpen(false)}
          productId={lookupId}
          productName={item.name}
          categoryName={item.category}
        />
      </>
    );
  }

  const cardSurfaceStyle: React.CSSProperties | undefined = promoHighlight
    ? {
        backgroundColor: hexToRgba(promoHighlight.color, 0.08),
        borderColor: hexToRgba(promoHighlight.color, 0.72),
        borderWidth: 2,
        borderStyle: "solid",
        boxShadow: `0 6px 20px -8px ${hexToRgba(promoHighlight.color, 0.35)}`,
      }
    : isTransparent
    ? undefined
    : {
        backgroundColor: isDealItem ? theme.dealBg : theme.cardBg,
        borderColor: isDealItem ? theme.dealBorder : theme.cardBorder,
      };

  return (
    <>
      <article
        onClick={handleViewComplete}
        onMouseEnter={() => {
          if (previewImages.length > 1) setHoverIdx(1);
        }}
        onMouseLeave={() => setHoverIdx(0)}
        className={`group transition-all duration-200 flex flex-col justify-between overflow-hidden relative cursor-pointer ${
          promoHighlight
            ? "rounded-xl"
            : isTransparent
            ? "rounded-none bg-transparent border-0"
            : "rounded-none border"
        } ${size === "compact" ? "text-xs" : ""}`}
        style={cardSurfaceStyle}
      >
        {/* Top promotional campaign / manual highlight bar */}
        {promoHighlight && (
          <div
            className="w-full px-2.5 py-1 flex items-center justify-between gap-1.5 text-[10px] font-extrabold tracking-wide"
            style={{
              backgroundColor: promoHighlight.color,
              color: highlightTextColor,
            }}
          >
            <span className="inline-flex items-center gap-1 truncate">
              <FiTag className="shrink-0 text-[10px]" />
              <span className="truncate">{promoHighlight.label}</span>
            </span>
            {promoHighlight.source === "campaign" && (
              <span className="text-[9px] uppercase opacity-90 shrink-0">Campaign</span>
            )}
          </div>
        )}

        {/* 1. FLUSH PRODUCT IMAGE */}
        <div className="relative w-full aspect-[4/3] overflow-hidden bg-slate-100/40">
          <img
            src={displayImage}
            alt={item.name}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
          />

          {!canCheckout && (
            <span className="absolute left-1.5 top-1.5 z-10 px-2 py-0.5 rounded bg-slate-900/85 text-amber-300 text-[9px] font-bold uppercase tracking-wider">
              Quote Only
            </span>
          )}

          {/* Top-Right: Wishlist Heart + Animated Bundle Parcel / Gift Box */}
          <div className="absolute right-1.5 top-1.5 z-10 flex flex-col items-end gap-1 pointer-events-auto">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                toggleWishlist(wishId);
              }}
              className={`w-6 h-6 sm:w-7 sm:h-7 flex items-center justify-center transition-colors cursor-pointer shadow-xs border ${
                isWish
                  ? "bg-red-50 text-red-500 border-red-200"
                  : "bg-white/85 backdrop-blur-xs text-slate-600 hover:text-red-500 hover:bg-white border-white/70"
              }`}
              aria-label={isWish ? "Remove favorite" : "Save favorite"}
            >
              <FiHeart className={`text-xs ${isWish ? "fill-current" : ""}`} />
            </button>

            {hasBundle && (
              <GreenParcelBoxBadge
                color={theme.parcelColor}
                onClick={handleViewComplete}
                title="Bundle Package Available! Click to view"
              />
            )}

            {hasGift && !hasBundle && (
              <BlueGiftBoxBadge
                color={theme.giftColor}
                onClick={handleViewComplete}
                title="Gift Included! Click to view"
              />
            )}
          </div>
        </div>

        {/* 2. PRODUCT INFO & ACTION BUTTONS */}
        <div
          className={`flex-1 flex flex-col justify-between ${
            promoHighlight ? "p-2.5" : isTransparent ? "pt-2 pb-1 px-0" : "p-2.5"
          } ${size === "compact" ? "space-y-1" : "space-y-1.5"}`}
        >
          <div className="space-y-1">
            <h3 className="text-xs sm:text-[13px] font-semibold text-[#0e4b5d] group-hover:underline leading-snug line-clamp-2 m-0">
              {item.name}
            </h3>

            <div className="flex items-center gap-1 text-[11px] text-slate-600">
              <span className="font-bold text-slate-800">{item.rating.toFixed(1)}</span>
              <FiStar className="fill-current text-amber-500 text-[11px]" />
              <span className="text-[#0e4b5d] font-medium">({item.reviewsCount || 24})</span>
            </div>

            {boughtCountText && (
              <div className="text-[10px] text-slate-500">{boughtCountText}</div>
            )}

            {(item.isBestSeller || isDealItem) && (
              <div className="flex flex-wrap items-center gap-1 pt-0.5">
                {item.isBestSeller && (
                  <span className="px-1.5 py-0.5 bg-[#c85a32] text-white text-[9px] font-bold">
                    #1 Best Seller
                  </span>
                )}
                {isDealItem && (
                  <span className="px-1.5 py-0.5 bg-rose-600 text-white text-[9px] font-bold inline-flex items-center gap-0.5">
                    <FiZap className="text-[9px]" />
                    <span>Limited time deal</span>
                  </span>
                )}
              </div>
            )}

            {/* Location-Resolved Price */}
            <div className="pt-0.5 space-y-0.5">
              <div className="flex items-baseline gap-1.5 flex-wrap">
                {discountPercent > 0 && (
                  <span className="text-xs font-bold text-rose-600 tabular-nums">
                    -{discountPercent}%
                  </span>
                )}
                <span
                  className="text-sm sm:text-base font-black tabular-nums tracking-tight"
                  style={{ color: promoHighlight ? promoHighlight.color : theme.priceColor }}
                >
                  {formatPrice(pricing.priceUsd)}
                </span>
              </div>

              {pricing.comparePriceUsd && pricing.comparePriceUsd > pricing.priceUsd && (
                <div className="text-[10px] text-slate-500 tabular-nums">
                  Typical: <span className="line-through">{formatPrice(pricing.comparePriceUsd)}</span>
                </div>
              )}

              {pricing.isGeneralFallback ? (
                <div className="text-[10px] font-semibold text-slate-500">
                  General Price · Set location for rates
                </div>
              ) : (
                <div className="text-[10px] text-slate-700 leading-tight">
                  Get it as soon as <strong>{arrivalLabel}</strong>
                  <span className="block text-slate-500">
                    {formatPrice(pricing.shippingFeeUsd)} delivery to {pricing.locationLabel}
                  </span>
                </div>
              )}
            </div>

            {hasVoucher && unified?.vouchers?.[0] && (
              <div className="pt-0.5">
                <VoucherShimmerChip
                  label={unified.vouchers[0].title || `Code ${unified.vouchers[0].code}`}
                  onClick={handleViewComplete}
                />
              </div>
            )}
          </div>

          <div className="pt-1.5 flex items-center gap-1.5">
            {canCheckout ? (
              <>
                <button
                  type="button"
                  onClick={handlePrimaryAction}
                  title={isAdded ? "Added to Cart" : "Add to Cart"}
                  aria-label={isAdded ? "Added to Cart" : "Add to Cart"}
                  className={`w-9 h-9 shrink-0 flex items-center justify-center cursor-pointer transition-colors rounded-none border-0 ${
                    isAdded ? "bg-teal-600 text-white" : "hover:opacity-90"
                  }`}
                  style={{
                    backgroundColor: isAdded
                      ? undefined
                      : promoHighlight
                      ? promoHighlight.color
                      : "#0a0a0a",
                    color: isAdded
                      ? undefined
                      : promoHighlight
                      ? highlightTextColor
                      : "#ffffff",
                  }}
                >
                  {isAdded ? (
                    <FiCheck className="text-sm" />
                  ) : (
                    <FiShoppingCart className="text-sm" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleOpenQuote}
                  title="Add to Request for Quotation"
                  className="flex-1 h-9 px-2.5 text-[10px] font-extrabold uppercase tracking-[0.14em] border border-neutral-900 bg-white hover:bg-neutral-950 hover:text-white text-neutral-950 cursor-pointer rounded-none transition-colors inline-flex items-center justify-center gap-1"
                >
                  <FiFileText className="text-[11px]" />
                  <span>QUOTE</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleOpenQuote}
                  className="flex-1 h-9 px-2 text-[10px] font-extrabold uppercase tracking-[0.12em] flex items-center justify-center gap-1 cursor-pointer transition-colors rounded-none border-0 hover:opacity-90"
                  style={{
                    backgroundColor: promoHighlight ? promoHighlight.color : "#0a0a0a",
                    color: promoHighlight ? highlightTextColor : "#ffffff",
                  }}
                >
                  <FiFileText className="text-xs" />
                  <span className="truncate">QUOTE</span>
                </button>

                <button
                  type="button"
                  onClick={handleViewComplete}
                  className="h-9 px-3 text-[10px] font-extrabold uppercase tracking-[0.12em] border border-neutral-900 bg-white hover:bg-neutral-950 hover:text-white text-neutral-950 cursor-pointer rounded-none transition-colors shrink-0"
                >
                  VIEW
                </button>
              </>
            )}
          </div>
        </div>
      </article>

      <RequestQuoteModal
        open={quoteModalOpen}
        onClose={() => setQuoteModalOpen(false)}
        productId={lookupId}
        productName={item.name}
        categoryName={item.category}
      />
    </>
  );
}
