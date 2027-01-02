import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { App as AntdApp } from "antd";
import {
  FiHeart,
  FiShoppingCart,
  FiCheck,
  FiZap,
  FiStar,
  FiFileText,
  FiTag,
} from "react-icons/fi";
import { useFurniture } from "../../Context/useFurniture";
import { useAuth } from "../../Context/AuthContext";
import { buildSignupRedirectUrl } from "../../utils/authHelpers";
import type { FurnitureProduct } from "../../data/furnitureCatalog";
import { useProductCardTheme } from "../../utils/productCardTheme";
import {
  GreenParcelBoxBadge,
  BlueGiftBoxBadge,
  VoucherShimmerChip,
} from "../ProductCardBadges";
import RequestQuoteModal from "../RequestQuoteModal";
import { buildDeliveryArrivalLabel } from "../../../../shared/locationPricingHelpers";
import {
  canProductDirectCheckout,
  getUnifiedProductById,
} from "../../../../shared/unifiedProductTypes";
import {
  getContrastTextColor,
  hexToRgba,
  resolveProductPromoHighlight,
} from "../../../../shared/commercePlatformHelpers";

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

  const [isJustAdded, setIsJustAdded] = useState(false);
  const [quoteModalOpen, setQuoteModalOpen] = useState(false);
  const [hoverIdx, setHoverIdx] = useState(0);

  const unified = getUnifiedProductById(product.id, products, designProducts);
  const canCheckout = unified ? canProductDirectCheckout(unified) : false;
  const promoHighlight = unified ? resolveProductPromoHighlight(product.id, unified, campaigns) : null;

  const pricing = resolveProductPricing({
    basePriceUsd: unified?.price || product.price,
    baseComparePriceUsd: unified?.comparePrice ?? product.originalPrice,
    defaultShippingUsd: unified?.shippingCostUsd ?? 12,
    defaultDays: unified?.deliveryDays || product.deliveryDays || 3,
    locationRules: unified?.locationPrices,
  });

  const isWish = isInWishlist(product.id);
  const discountPercent =
    (product as { discountPercent?: number }).discountPercent ?? pricing.discountPercent;

  const isDealItem =
    isDeal ||
    isSpecial ||
    Boolean(product.isSuperSale) ||
    Boolean(unified?.flashSale) ||
    discountPercent >= 20 ||
    Boolean(product.tag?.toLowerCase().includes("deal") || product.tag?.toLowerCase().includes("clearance"));

  const hasBundle = Boolean(unified?.bundleOffer?.enabled ?? product.bundleOffer?.enabled ?? product.bundleOffer);
  const hasGift = Boolean(
    unified?.giftOffer?.enabled ||
      product.tag?.toLowerCase().includes("gift") ||
      product.isBestSeller ||
      pricing.priceUsd >= 120
  );
  const hasVoucher = Boolean(unified?.vouchers && unified.vouchers.length > 0);

  const previewImages = Array.from(
    new Set([
      product.image,
      ...(product.colors || []).map((c) => c.previewImage).filter(Boolean),
    ])
  ) as string[];

  const activeImage = previewImages[hoverIdx % previewImages.length] || product.image;
  const detailPath = `/products/${encodeURIComponent(product.id)}`;
  const arrivalLabel = buildDeliveryArrivalLabel(pricing.estimatedDays);
  const boughtCountText =
    unified?.boughtCountLabel ||
    (product.reviewsCount >= 80 ? "100+ bought in past month" : product.reviewsCount >= 30 ? "50+ bought in past month" : "");

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!canCheckout) {
      handleOpenQuote(e);
      return;
    }
    const defaultColor = product.colors[0]?.name || "Standard";
    const ok = addToCart({ ...product, price: pricing.priceUsd }, 1, defaultColor);
    if (ok) {
      setIsJustAdded(true);
      setTimeout(() => setIsJustAdded(false), 1600);
    } else {
      message.info("This item is available for Quotation Request only.");
    }
  };

  const handleOpenQuote = (e: React.MouseEvent) => {
    e.stopPropagation();
    addDesignToQuoteCart(product.id);
    if (!isLoggedIn) {
      message.info("Added to Quotation list — sign in to submit your formal quote request.");
      navigate(buildSignupRedirectUrl(window.location.hash.slice(1) || "/shop", "quote"));
      return;
    }
    setQuoteModalOpen(true);
  };

  const handleViewComplete = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigate(detailPath);
  };

  const isTransparent = theme.transparentSurface !== false;
  const highlightTextColor = promoHighlight ? getContrastTextColor(promoHighlight.color) : "#ffffff";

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
        } ${featuredMode ? "ring-1 ring-[#0e4b5d]/30" : ""}`}
        style={cardSurfaceStyle}
      >
        {/* Top campaign / manual promotional color strip */}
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
            src={activeImage}
            alt={product.name}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
            referrerPolicy="no-referrer"
          />

          {/* Top-Left: Quote-Only pill when direct checkout is disabled */}
          {!canCheckout && (
            <span className="absolute left-1.5 top-1.5 z-10 px-2 py-0.5 rounded bg-slate-900/85 text-amber-300 text-[9px] font-bold uppercase tracking-wider">
              Quote Only
            </span>
          )}

          {/* Subtle multi-angle hover preview dots */}
          {previewImages.length > 1 && (
            <div className="absolute bottom-1.5 left-1/2 -translate-x-1/2 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity z-10 bg-black/35 px-1.5 py-0.5 rounded-full">
              {previewImages.slice(0, 4).map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setHoverIdx(idx);
                  }}
                  aria-label={`Preview angle ${idx + 1}`}
                  className={`w-1.5 h-1.5 rounded-full border-0 cursor-pointer ${
                    idx === hoverIdx % previewImages.length ? "bg-white" : "bg-white/50"
                  }`}
                />
              ))}
            </div>
          )}

          {/* Top-Right: Wishlist Heart + Animated Bundle Parcel / Gift Box */}
          <div className="absolute right-1.5 top-1.5 z-10 flex flex-col items-end gap-1 pointer-events-auto">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                toggleWishlist(product.id);
              }}
              className={`w-6 h-6 sm:w-7 sm:h-7 flex items-center justify-center transition-all cursor-pointer shadow-xs border ${
                isWish
                  ? "bg-red-50 text-red-500 border-red-200"
                  : "bg-white/85 backdrop-blur-xs text-slate-600 hover:text-red-500 hover:bg-white border-white/70"
              }`}
              aria-label={isWish ? "Remove from favorites" : "Save to favorites"}
            >
              <FiHeart className={`text-xs ${isWish ? "fill-current" : ""}`} />
            </button>

            {hasBundle && (
              <GreenParcelBoxBadge
                color={theme.parcelColor}
                onClick={handleViewComplete}
                title={`Bundle deal: ${unified?.bundleOffer?.title || product.bundleOffer?.title || "Save more together"}`}
              />
            )}

            {hasGift && !hasBundle && (
              <BlueGiftBoxBadge
                color={theme.giftColor}
                onClick={handleViewComplete}
                title={unified?.giftOffer?.giftItemName || "Free gift included with order"}
              />
            )}
          </div>
        </div>

        {/* 2. PRODUCT INFO BELOW IMAGE */}
        <div
          className={`flex-1 flex flex-col justify-between ${
            promoHighlight ? "p-2.5" : isTransparent ? "pt-2 pb-1 px-0" : "p-2.5"
          } ${size === "compact" ? "space-y-1" : "space-y-1.5"}`}
        >
          <div className="space-y-1">
            {/* Title */}
            <h3 className="text-xs sm:text-[13px] font-semibold text-[#0e4b5d] group-hover:text-teal-700 group-hover:underline leading-snug line-clamp-2 m-0">
              {product.name}
            </h3>

            {/* Rating + Review Count */}
            <div className="flex items-center gap-1 text-[11px] text-slate-600">
              <span className="font-bold text-slate-800">{product.rating.toFixed(1)}</span>
              <div className="flex items-center text-amber-500">
                <FiStar className="fill-current text-[11px]" />
              </div>
              <span className="text-[#0e4b5d] font-medium">({product.reviewsCount})</span>
            </div>

            {boughtCountText && (
              <div className="text-[10px] text-slate-500">{boughtCountText}</div>
            )}

            {/* Badges Row: #1 Best Seller / Limited time deal */}
            {(product.isBestSeller || isDealItem) && (
              <div className="flex flex-wrap items-center gap-1 pt-0.5">
                {product.isBestSeller && (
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

              {/* Delivery / Location or General Price Note */}
              {pricing.isGeneralFallback ? (
                <div className="text-[10px] font-semibold text-slate-500">
                  General Price · Set location for shipping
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

            {/* Animated Voucher / Gift chip */}
            {hasVoucher && unified?.vouchers?.[0] && (
              <div className="pt-0.5">
                <VoucherShimmerChip
                  label={unified.vouchers[0].title || `Code ${unified.vouchers[0].code}`}
                  onClick={handleViewComplete}
                />
              </div>
            )}
          </div>

          {/* Clean Action Row: Direct Checkout (only when allowed) + Request Quote (always available) */}
          <div className="pt-1.5 flex items-center gap-1.5">
            {canCheckout ? (
              <>
                <button
                  type="button"
                  onClick={handleQuickAdd}
                  title={isJustAdded ? "Added to Cart" : "Add to Cart"}
                  aria-label={isJustAdded ? "Added to Cart" : "Add to Cart"}
                  className={`w-9 h-9 shrink-0 flex items-center justify-center cursor-pointer transition-colors rounded-none border ${
                    isJustAdded
                      ? "bg-[#0e4b5d] border-[#0e4b5d] text-white"
                      : "hover:opacity-90 border-transparent"
                  }`}
                  style={{
                    backgroundColor: isJustAdded
                      ? undefined
                      : promoHighlight
                      ? promoHighlight.color
                      : "#0a0a0a",
                    color: isJustAdded
                      ? undefined
                      : promoHighlight
                      ? highlightTextColor
                      : "#ffffff",
                  }}
                >
                  {isJustAdded ? (
                    <FiCheck className="text-sm" />
                  ) : (
                    <FiShoppingCart className="text-sm" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleOpenQuote}
                  title="Add to Request for Quotation"
                  className="flex-1 h-9 px-2.5 text-[10px] font-extrabold uppercase tracking-[0.12em] border border-neutral-900 bg-white hover:bg-neutral-950 hover:text-white text-neutral-950 cursor-pointer rounded-none transition-colors inline-flex items-center justify-center gap-1 whitespace-nowrap"
                >
                  <FiFileText className="text-[11px]" />
                  <span>Quote</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleOpenQuote}
                  className="flex-1 h-9 px-2.5 text-[10px] font-extrabold uppercase tracking-[0.12em] flex items-center justify-center gap-1 cursor-pointer transition-colors rounded-none border-0 hover:opacity-90 whitespace-nowrap"
                  style={{
                    backgroundColor: promoHighlight ? promoHighlight.color : "#0a0a0a",
                    color: promoHighlight ? highlightTextColor : "#ffffff",
                  }}
                >
                  <FiFileText className="text-xs" />
                  <span>Quote</span>
                </button>

                <button
                  type="button"
                  onClick={handleViewComplete}
                  className="h-9 px-3 text-[10px] font-extrabold uppercase tracking-[0.12em] border border-neutral-900 bg-white hover:bg-neutral-950 hover:text-white text-neutral-950 cursor-pointer rounded-none transition-colors shrink-0 whitespace-nowrap"
                >
                  View
                </button>
              </>
            )}
          </div>
        </div>
      </article>

      <RequestQuoteModal
        open={quoteModalOpen}
        onClose={() => setQuoteModalOpen(false)}
        productId={product.id}
        productName={product.name}
        categoryName={product.category === "sofa" ? "Sofas" : "Chairs"}
      />
    </>
  );
}
