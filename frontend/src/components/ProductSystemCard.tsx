import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { App as AntdApp } from "antd";
import {
  FiCheck,
  FiColumns,
  FiHeart,
  FiArrowRight,
  FiZap,
  FiFileText,
} from "react-icons/fi";
import { useAuth } from "../Context/AuthContext";
import { useFurniture } from "../Context/useFurniture";
import { buildSignupRedirectUrl } from "../utils/authHelpers";
import RequestQuoteModal from "./RequestQuoteModal";
import { sanitizeDesignImages, type DesignItem } from "../../../shared/productCatalogHelpers";
import { useProductCardTheme } from "../utils/productCardTheme";
import { GreenParcelBoxBadge } from "./ProductCardBadges";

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
    formatPrice,
    toggleWishlist,
    isInWishlist,
    compareIds,
    toggleCompare,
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

  const basePrice = Number(design.price) || 280000;
  const originalPrice = Math.round(basePrice * 1.25);
  const discountPercent = 20;

  const isDealItem =
    isDeal ||
    isSpecial ||
    discountPercent >= 20 ||
    Boolean(design.Design_Name.toLowerCase().includes("premium") || design.Design_Name.toLowerCase().includes("signature"));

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

  return (
    <>
      <article
        onClick={handleViewComplete}
        className="group rounded-none transition-all duration-200 flex flex-col justify-between overflow-hidden relative cursor-pointer border"
        style={{
          backgroundColor: isDealItem ? theme.dealBg : theme.cardBg,
          borderColor: isDealItem ? theme.dealBorder : theme.cardBorder,
          borderWidth: isDealItem ? "2px" : "1px",
        }}
      >
        {isDealItem && (
          <div
            className="absolute top-0 inset-x-0 text-white text-[8px] sm:text-[9px] font-black uppercase tracking-wider py-0.5 text-center flex items-center justify-center gap-1 z-20 shadow-xs"
            style={{
              background: `linear-gradient(90deg, ${theme.dealBorder} 0%, #dc2626 50%, ${theme.dealBorder} 100%)`,
            }}
          >
            <FiZap className="fill-current text-[8px] animate-pulse" />
            <span>Limited Architectural Offer</span>
          </div>
        )}

        {/* 1. PRODUCT IMAGE - FITS FULL TOP OF THE CARD WITH ZERO RADIUS */}
        <div className={`relative w-full aspect-[4/3] bg-slate-100 overflow-hidden rounded-none ${isDealItem ? "mt-3.5" : ""}`}>
          <img
            src={images[0]}
            alt={design.Design_Name}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105 rounded-none"
          />

          {/* Top-Left Badges */}
          <div className="absolute top-1.5 left-1.5 flex flex-col items-start gap-1 z-10 pointer-events-auto">
            <div className="px-1.5 py-0.5 rounded-none bg-rose-600 text-white font-black flex items-center justify-center shadow-xs">
              <span className="text-[9px] sm:text-[10px] font-black leading-none">
                {discountPercent}% OFF
              </span>
            </div>
            {isDealItem && (
              <span className="text-[8px] font-black tracking-wide uppercase bg-amber-400 text-amber-950 px-1 py-0.2 rounded-none shadow-xs flex items-center gap-0.5">
                <FiZap className="text-[8px] fill-current" />
                <span>Special</span>
              </span>
            )}
          </div>

          {/* Top-Right Wishlist, Compare & Animated Green Parcel Box */}
          <div className="absolute top-1.5 right-1.5 z-10 flex flex-col items-end gap-1 pointer-events-auto">
            <div className="flex items-center gap-1">
              {showCompareToggle && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleCompare(design.DesignID);
                  }}
                  title={isCompared ? "Remove comparison" : "Compare specs"}
                  className={`w-6 h-6 rounded-none flex items-center justify-center transition-colors cursor-pointer border ${
                    isCompared
                      ? "bg-[#0e4b5d] text-white border-[#0e4b5d]"
                      : "bg-white/90 text-slate-500 hover:text-[#0e4b5d] hover:bg-white border-white/80 shadow-xs"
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
                className={`w-6 h-6 rounded-none flex items-center justify-center transition-colors cursor-pointer shadow-xs border ${
                  isWish
                    ? "bg-red-50 text-red-500 border-red-200"
                    : "bg-white/90 text-slate-500 hover:text-red-500 hover:bg-white border-white/80"
                }`}
                aria-label={isWish ? "Remove favorite" : "Save favorite"}
              >
                <FiHeart className={`text-xs ${isWish ? "fill-current" : ""}`} />
              </button>
            </div>

            {/* GREEN COLOR PARCEL BOX (Animated turning and hopping box for architectural bundles) */}
            <GreenParcelBoxBadge
              color={theme.parcelColor}
              onClick={handleViewComplete}
              title="Architectural Bundle Package Available! Click to view complete system"
            />
          </div>
        </div>

        {/* 2. PRICE BELOW IMAGE & BUTTONS TO ADD TO CART OR BUY */}
        <div className="p-2 sm:p-2.5 flex-1 flex flex-col justify-between space-y-1.5 sm:space-y-2">
          {/* Price Row */}
          <div className="flex items-baseline justify-between gap-1 flex-wrap">
            <div className="flex items-baseline gap-1.5">
              <span
                className="text-xs sm:text-sm md:text-base font-black tabular-nums tracking-tight"
                style={{ color: theme.priceColor }}
              >
                From {formatPrice(basePrice)}
              </span>
              <span className="text-[10px] sm:text-xs text-slate-400 line-through tabular-nums">
                {formatPrice(originalPrice)}
              </span>
            </div>

            {/* View Completely Indicator */}
            <span className="text-[9px] font-bold text-[#0e4b5d] hover:underline flex items-center gap-0.5">
              <span>View</span>
              <FiArrowRight className="text-[8px]" />
            </span>
          </div>

          {/* Action Buttons: Request Quote & Buy / View */}
          <div className="grid grid-cols-2 gap-1 pt-1 border-t border-slate-100">
            <button
              type="button"
              onClick={handleRequestQuoteClick}
              className="w-full py-1.5 px-1 text-[10px] sm:text-[11px] font-bold rounded-none flex items-center justify-center gap-1 cursor-pointer transition-all shadow-xs text-white hover:opacity-90"
              style={{ backgroundColor: theme.buttonBg, color: theme.buttonText }}
            >
              {addedQuote ? (
                <>
                  <FiCheck className="text-[11px]" />
                  <span className="truncate">Queued</span>
                </>
              ) : (
                <>
                  <FiFileText className="text-[11px]" />
                  <span className="truncate">Quote</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleViewComplete}
              className="w-full py-1.5 px-1 text-[10px] sm:text-[11px] font-bold rounded-none flex items-center justify-center gap-0.5 border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 cursor-pointer transition-colors"
              title="Click to view complete architectural blueprints, glass options, specifications and profile drawings"
            >
              <span>Buy / View</span>
              <FiArrowRight className="text-[10px]" />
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
