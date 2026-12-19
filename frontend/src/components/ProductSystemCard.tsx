import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { App as AntdApp } from "antd";
import {
  FiCheck,
  FiColumns,
  FiHeart,
  FiZap,
  FiFileText,
  FiStar,
} from "react-icons/fi";
import { useAuth } from "../Context/AuthContext";
import { useFurniture } from "../Context/useFurniture";
import { buildSignupRedirectUrl } from "../utils/authHelpers";
import RequestQuoteModal from "./RequestQuoteModal";
import { sanitizeDesignImages, type DesignItem } from "../../../shared/productCatalogHelpers";
import { useProductCardTheme } from "../utils/productCardTheme";
import { GreenParcelBoxBadge, VoucherShimmerChip } from "./ProductCardBadges";
import { buildDeliveryArrivalLabel } from "../../../shared/locationPricingHelpers";
import { getUnifiedProductById } from "../../../shared/unifiedProductTypes";

interface ProductSystemCardProps {
  design: DesignItem;
  showCompareToggle?: boolean;
  isDeal?: boolean;
  isSpecial?: boolean;
}

export default function ProductSystemCard({
  design,
  showCompareToggle = false,
  isDeal = false,
  isSpecial = false,
}: ProductSystemCardProps) {
  const { message } = AntdApp.useApp();
  const { isLoggedIn } = useAuth();
  const {
    products,
    designProducts,
    formatPrice,
    toggleWishlist,
    isInWishlist,
    compareIds,
    toggleCompare,
    resolveProductPricing,
  } = useFurniture();
  const location = useLocation();
  const navigate = useNavigate();
  const { theme } = useProductCardTheme();

  const [quoteModalOpen, setQuoteModalOpen] = useState(false);
  const [addedQuote] = useState(false);

  const images = sanitizeDesignImages(design.Design_Image);
  const detailPath = `/products/${encodeURIComponent(String(design.DesignID))}`;
  const isWish = isInWishlist(design.DesignID);
  const isCompared = compareIds.includes(String(design.DesignID));

  const unified = getUnifiedProductById(String(design.DesignID), products, designProducts);
  const basePrice = Number(design.price) || unified?.price || 850;
  const pricing = resolveProductPricing({
    basePriceUsd: basePrice,
    baseComparePriceUsd: Math.round(basePrice * 1.2),
    defaultShippingUsd: unified?.shippingCostUsd ?? 18,
    defaultDays: unified?.deliveryDays || 10,
    locationRules: unified?.locationPrices,
  });

  const discountPercent = pricing.discountPercent || 20;
  const isDealItem =
    isDeal ||
    isSpecial ||
    discountPercent >= 20 ||
    Boolean(design.Design_Name.toLowerCase().includes("premium") || design.Design_Name.toLowerCase().includes("signature"));

  const arrivalLabel = buildDeliveryArrivalLabel(pricing.estimatedDays);
  const hasVoucher = Boolean(unified?.vouchers && unified.vouchers.length > 0);

  const handleRequestQuoteClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isLoggedIn) {
      message.info("Please create a customer account to request a quotation.");
      navigate(
        buildSignupRedirectUrl(`${location.pathname}${location.search}`, "quote")
      );
      return;
    }
    setQuoteModalOpen(true);
  };

  const handleViewComplete = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigate(detailPath);
  };

  const isTransparent = theme.transparentSurface !== false;

  return (
    <>
      <article
        onClick={handleViewComplete}
        className={`group rounded-none transition-all duration-200 flex flex-col justify-between overflow-visible relative cursor-pointer ${
          isTransparent ? "bg-transparent border-0" : "border"
        }`}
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
            src={images[0]}
            alt={design.Design_Name}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
          />

          {/* Top-Right Wishlist, Compare & Animated Green Parcel Box */}
          <div className="absolute right-1.5 top-1.5 z-10 flex flex-col items-end gap-1 pointer-events-auto">
            <div className="flex items-center gap-1">
              {showCompareToggle && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleCompare(design.DesignID);
                  }}
                  title={isCompared ? "Remove comparison" : "Compare specs"}
                  className={`w-6 h-6 flex items-center justify-center transition-colors cursor-pointer border ${
                    isCompared
                      ? "bg-[#0e4b5d] text-white border-[#0e4b5d]"
                      : "bg-white/85 backdrop-blur-xs text-slate-600 hover:text-[#0e4b5d] hover:bg-white border-white/70 shadow-xs"
                  }`}
                >
                  <FiColumns className="text-xs" />
                </button>
              )}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleWishlist(design.DesignID);
                }}
                className={`w-6 h-6 flex items-center justify-center transition-colors cursor-pointer shadow-xs border ${
                  isWish
                    ? "bg-red-50 text-red-500 border-red-200"
                    : "bg-white/85 backdrop-blur-xs text-slate-600 hover:text-red-500 hover:bg-white border-white/70"
                }`}
                aria-label={isWish ? "Remove favorite" : "Save favorite"}
              >
                <FiHeart className={`text-xs ${isWish ? "fill-current" : ""}`} />
              </button>
            </div>

            <GreenParcelBoxBadge
              color={theme.parcelColor}
              onClick={handleViewComplete}
              title="Bundle package available! Click to view"
            />
          </div>
        </div>

        {/* 2. PRODUCT INFO & ACTION BUTTONS */}
        <div
          className={`flex-1 flex flex-col justify-between space-y-1.5 ${
            isTransparent ? "pt-2 pb-1 px-0" : "p-2.5"
          }`}
        >
          <div className="space-y-1">
            <h3 className="text-xs sm:text-[13px] font-semibold text-[#0e4b5d] group-hover:underline leading-snug line-clamp-2 m-0">
              {design.Design_Name}
            </h3>

            <div className="flex items-center gap-1 text-[11px] text-slate-600">
              <span className="font-bold text-slate-800">{(unified?.rating || 4.8).toFixed(1)}</span>
              <FiStar className="fill-current text-amber-500 text-[11px]" />
              <span className="text-[#0e4b5d] font-medium">({unified?.reviewsCount || 38})</span>
            </div>

            {isDealItem && (
              <div className="flex flex-wrap items-center gap-1">
                <span className="px-1.5 py-0.5 bg-rose-600 text-white text-[9px] font-bold inline-flex items-center gap-0.5">
                  <FiZap className="text-[9px]" />
                  <span>Special deal</span>
                </span>
              </div>
            )}

            <div className="pt-0.5 space-y-0.5">
              <div className="flex items-baseline gap-1.5 flex-wrap">
                <span className="text-xs font-bold text-rose-600">-{discountPercent}%</span>
                <span
                  className="text-sm sm:text-base font-black tabular-nums tracking-tight"
                  style={{ color: theme.priceColor }}
                >
                  From {formatPrice(pricing.priceUsd)}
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
                  Ready by <strong>{arrivalLabel}</strong>
                  <span className="block text-slate-500">
                    {formatPrice(pricing.shippingFeeUsd)} delivery to {pricing.locationLabel}
                  </span>
                </div>
              )}
            </div>

            {hasVoucher && unified?.vouchers?.[0] && (
              <div className="pt-0.5">
                <VoucherShimmerChip
                  label={unified.vouchers[0].title || "Save with voucher"}
                  onClick={handleViewComplete}
                />
              </div>
            )}
          </div>

          <div className="flex items-center gap-1.5 pt-1">
            <button
              type="button"
              onClick={handleRequestQuoteClick}
              className="flex-1 py-1.5 px-2 text-[11px] font-bold rounded-full flex items-center justify-center gap-1 cursor-pointer transition-all text-white hover:opacity-90"
              style={{ backgroundColor: theme.buttonBg, color: theme.buttonText }}
            >
              {addedQuote ? (
                <>
                  <FiCheck className="text-xs" />
                  <span>Queued</span>
                </>
              ) : (
                <>
                  <FiFileText className="text-xs" />
                  <span>Quote</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleViewComplete}
              className="px-2.5 py-1.5 text-[11px] font-semibold rounded-full border border-slate-300 bg-transparent hover:bg-slate-900/5 text-slate-800 cursor-pointer transition-colors shrink-0"
            >
              See options
            </button>
          </div>
        </div>
      </article>

      <RequestQuoteModal
        open={quoteModalOpen}
        onClose={() => setQuoteModalOpen(false)}
        productId={design.DesignID}
        productName={design.Design_Name}
        categoryName={design.Categories?.[0]}
      />
    </>
  );
}
