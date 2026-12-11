import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  FiHeart,
  FiShoppingBag,
  FiCheck,
  FiZap,
  FiStar,
} from "react-icons/fi";
import { useFurniture } from "../../Context/useFurniture";
import type { FurnitureProduct } from "../../data/furnitureCatalog";
import { useProductCardTheme } from "../../utils/productCardTheme";
import {
  GreenParcelBoxBadge,
  BlueGiftBoxBadge,
  VoucherShimmerChip,
} from "../ProductCardBadges";
import { buildDeliveryArrivalLabel } from "../../../../shared/locationPricingHelpers";
import { getUnifiedProductById } from "../../../../shared/unifiedProductTypes";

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
  const {
    products,
    designProducts,
    formatPrice,
    addToCart,
    toggleWishlist,
    isInWishlist,
    resolveProductPricing,
  } = useFurniture();
  const { theme } = useProductCardTheme();

  const [isJustAdded, setIsJustAdded] = useState(false);
  const [hoverIdx, setHoverIdx] = useState(0);

  const unified = getUnifiedProductById(product.id, products, designProducts);
  const pricing = resolveProductPricing({
    basePriceUsd: unified.price || product.price,
    baseComparePriceUsd: unified.comparePrice ?? product.originalPrice,
    defaultShippingUsd: unified.shippingCostUsd ?? 12,
    defaultDays: unified.deliveryDays || product.deliveryDays || 3,
    locationRules: unified.locationPrices,
  });

  const isWish = isInWishlist(product.id);
  const discountPercent =
    (product as { discountPercent?: number }).discountPercent ?? pricing.discountPercent;

  const isDealItem =
    isDeal ||
    isSpecial ||
    Boolean(product.isSuperSale) ||
    Boolean(unified.flashSale) ||
    discountPercent >= 20 ||
    Boolean(product.tag?.toLowerCase().includes("deal") || product.tag?.toLowerCase().includes("clearance"));

  const hasBundle = Boolean(unified.bundleOffer?.enabled ?? product.bundleOffer?.enabled ?? product.bundleOffer);
  const hasGift = Boolean(
    unified.giftOffer?.enabled ||
      product.tag?.toLowerCase().includes("gift") ||
      product.isBestSeller ||
      pricing.priceUsd >= 120
  );
  const hasVoucher = Boolean(unified.vouchers && unified.vouchers.length > 0);

  const previewImages = Array.from(
    new Set([
      product.image,
      ...(product.colors || []).map((c) => c.previewImage).filter(Boolean),
    ])
  ) as string[];

  const activeImage = previewImages[hoverIdx % previewImages.length] || product.image;
  const detailPath = `/product/${product.id}`;
  const arrivalLabel = buildDeliveryArrivalLabel(pricing.estimatedDays);
  const boughtCountText =
    unified.boughtCountLabel ||
    (product.reviewsCount >= 80 ? "100+ bought in past month" : product.reviewsCount >= 30 ? "50+ bought in past month" : "");

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.stopPropagation();
    const defaultColor = product.colors[0]?.name || "Standard";
    addToCart({ ...product, price: pricing.priceUsd }, 1, defaultColor);
    setIsJustAdded(true);
    setTimeout(() => setIsJustAdded(false), 1600);
  };

  const handleViewComplete = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigate(detailPath);
  };

  const isTransparent = theme.transparentSurface !== false;

  return (
    <article
      onClick={handleViewComplete}
      onMouseEnter={() => {
        if (previewImages.length > 1) setHoverIdx(1);
      }}
      onMouseLeave={() => setHoverIdx(0)}
      className={`group rounded-none transition-all duration-200 flex flex-col justify-between overflow-visible relative cursor-pointer ${
        isTransparent ? "bg-transparent border-0" : "border"
      } ${featuredMode ? "ring-1 ring-[#0e4b5d]/30" : ""}`}
      style={
        isTransparent
          ? undefined
          : {
              backgroundColor: isDealItem ? theme.dealBg : theme.cardBg,
              borderColor: isDealItem ? theme.dealBorder : theme.cardBorder,
            }
      }
    >
      {/* 1. FLUSH PRODUCT IMAGE (No white box behind card) */}
      <div className="relative w-full aspect-[4/3] overflow-hidden bg-slate-100/40">
        <img
          src={activeImage}
          alt={product.name}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
          referrerPolicy="no-referrer"
        />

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
              title={`Bundle deal: ${unified.bundleOffer?.title || product.bundleOffer?.title || "Save more together"}`}
            />
          )}

          {hasGift && !hasBundle && (
            <BlueGiftBoxBadge
              color={theme.giftColor}
              onClick={handleViewComplete}
              title={unified.giftOffer?.giftItemName || "Free gift included with order"}
            />
          )}
        </div>
      </div>

      {/* 2. PRODUCT INFO BELOW IMAGE (Simple plain text matching reference structure) */}
      <div
        className={`flex-1 flex flex-col justify-between ${
          isTransparent ? "pt-2 pb-1 px-0" : "p-2.5"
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
                style={{ color: theme.priceColor }}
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
          {hasVoucher && (
            <div className="pt-0.5">
              <VoucherShimmerChip
                label={unified.vouchers![0].title || `Code ${unified.vouchers![0].code}`}
                onClick={handleViewComplete}
              />
            </div>
          )}
        </div>

        {/* Clean Action Row */}
        <div className="pt-1.5 flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleQuickAdd}
            className={`flex-1 py-1.5 px-2 text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer transition-all rounded-full ${
              isJustAdded ? "bg-teal-600 text-white" : "hover:opacity-90"
            }`}
            style={{
              backgroundColor: isJustAdded ? undefined : theme.buttonBg,
              color: isJustAdded ? undefined : theme.buttonText,
            }}
          >
            {isJustAdded ? (
              <>
                <FiCheck className="text-xs" />
                <span>Added</span>
              </>
            ) : (
              <>
                <FiShoppingBag className="text-xs" />
                <span>Add to Cart</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleViewComplete}
            className="px-2.5 py-1.5 text-[11px] font-semibold border border-slate-300 bg-transparent hover:bg-slate-900/5 text-slate-800 cursor-pointer rounded-full transition-colors shrink-0"
          >
            See options
          </button>
        </div>
      </div>
    </article>
  );
}
