import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  FiHeart,
  FiShoppingBag,
  FiCheck,
  FiRotateCw,
  FiSliders,
  FiStar,
  FiArrowRight,
  FiPackage,
  FiInfo,
} from "react-icons/fi";
import { useFurniture } from "../../Context/useFurniture";
import type { FurnitureProduct } from "../../data/furnitureCatalog";
import {
  calculateDiscountPercent,
  SUPPORTED_CURRENCY_CODES,
} from "../../../../shared/currencyHelpers";
import { computeBundleSavings } from "../../../../shared/productDesignAndBundleHelpers";

interface ShowroomProductCardProps {
  product: FurnitureProduct;
  featuredMode?: boolean;
}

export default function ShowroomProductCard({
  product,
  featuredMode = false,
}: ShowroomProductCardProps) {
  const navigate = useNavigate();
  const {
    currency,
    setCurrency,
    formatPrice,
    addToCart,
    addBundleToCart,
    toggleWishlist,
    isInWishlist,
    open360View,
    openCustomizer,
  } = useFurniture();

  const [selectedColorIdx, setSelectedColorIdx] = useState(0);
  const [isJustAdded, setIsJustAdded] = useState(false);
  const [isBundleAdded, setIsBundleAdded] = useState(false);
  const [showBundleModal, setShowBundleModal] = useState(false);
  const [showCurrencyDropdown, setShowCurrencyDropdown] = useState(false);

  const isWish = isInWishlist(product.id);
  const discountPercent = calculateDiscountPercent(product.price, product.originalPrice);

  const activeColor = product.colors[selectedColorIdx] || product.colors[0] || {
    name: "Standard",
    hex: "#22577a",
  };

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.stopPropagation();
    addToCart(product, 1, activeColor.name);
    setIsJustAdded(true);
    setTimeout(() => setIsJustAdded(false), 1600);
  };

  const handleAddBundle = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!product.bundleOffer) return;
    addBundleToCart(product, product.bundleOffer);
    setIsBundleAdded(true);
    setTimeout(() => setIsBundleAdded(false), 1800);
  };

  const bundleSavings = product.bundleOffer
    ? computeBundleSavings(product.bundleOffer)
    : null;

  return (
    <>
      <article
        className={`group bg-white rounded-2xl sm:rounded-3xl border border-slate-100 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06)] hover:shadow-[0_16px_36px_-6px_rgba(14,75,93,0.16)] transition-all duration-300 flex flex-col justify-between overflow-hidden relative ${
          featuredMode ? "ring-1 ring-teal-900/10" : ""
        }`}
      >
        {/* TOP IMAGE SECTION - FITS FULL WIDTH/SIZE OF CARD */}
        <div className="relative w-full aspect-[4/3] sm:aspect-[4/3] bg-slate-100 overflow-hidden cursor-pointer">
          <img
            src={activeColor.previewImage || product.image}
            alt={product.name}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            referrerPolicy="no-referrer"
            onClick={() => navigate(`/product/${product.id}`)}
          />

          {/* Top Left Floating Badges: Discount pop-up circle + Category */}
          <div className="absolute top-2.5 left-2.5 sm:top-3 sm:left-3 flex items-center gap-1.5 z-10 pointer-events-auto">
            {discountPercent > 0 && (
              <div
                title={`${discountPercent}% Discount Applied`}
                className="w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-gradient-to-tr from-rose-600 to-amber-500 text-white font-black flex flex-col items-center justify-center shadow-lg ring-2 ring-white animate-pop-badge hover:scale-110 transition-transform cursor-pointer"
              >
                <span className="text-[10px] sm:text-[11px] font-extrabold leading-none">
                  -{discountPercent}%
                </span>
                <span className="text-[7px] sm:text-[8px] font-bold uppercase tracking-tighter opacity-95">
                  OFF
                </span>
              </div>
            )}

            <span className="text-[9px] sm:text-[10px] font-bold text-teal-900 uppercase tracking-wider bg-white/90 backdrop-blur-md px-2 py-0.5 rounded-full shadow-xs border border-white/50">
              {product.category}
            </span>
          </div>

          {/* Top Right: Wishlist Heart Button */}
          <div className="absolute top-2.5 right-2.5 sm:top-3 sm:right-3 z-10">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                toggleWishlist(product.id);
              }}
              className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center transition-all cursor-pointer shadow-md backdrop-blur-md ${
                isWish
                  ? "bg-red-50 text-red-500 scale-105"
                  : "bg-white/85 text-slate-500 hover:text-red-500 hover:bg-white"
              }`}
              aria-label={isWish ? "Remove from favorites" : "Save to favorites"}
            >
              <FiHeart className={`text-xs sm:text-sm ${isWish ? "fill-current" : ""}`} />
            </button>
          </div>

          {/* Hover / Tap Quick Action Floating Pill (Fullscreen 360 & Bespoke) */}
          <div className="absolute inset-x-2 bottom-2 sm:bottom-2.5 flex items-center justify-between gap-1.5 opacity-90 sm:opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-auto">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                open360View(product);
              }}
              className="flex-1 py-1 sm:py-1.5 px-2 rounded-xl bg-slate-900/85 hover:bg-slate-900 text-white text-[10px] sm:text-[11px] font-semibold flex items-center justify-center gap-1 backdrop-blur-sm cursor-pointer shadow-sm transition-colors"
              title="Fullscreen 360° Studio View"
            >
              <FiRotateCw className="text-xs animate-spin-slow" />
              <span className="truncate">360° View</span>
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                openCustomizer(product);
              }}
              className="py-1 sm:py-1.5 px-2.5 rounded-xl bg-white/90 hover:bg-white text-slate-800 text-[10px] sm:text-[11px] font-semibold flex items-center justify-center gap-1 backdrop-blur-sm cursor-pointer shadow-sm transition-colors"
              title="Bespoke Material Customizer"
            >
              <FiSliders className="text-xs text-[#0e4b5d]" />
              <span className="hidden sm:inline">Bespoke</span>
            </button>
          </div>
        </div>

        {/* BOTTOM SECTION - STAYS CLEAN CRISP WHITE */}
        <div className="bg-white p-3 sm:p-4.5 flex-1 flex flex-col justify-between rounded-b-2xl sm:rounded-b-3xl">
          <div>
            {/* Designer / Origin + Rating */}
            <div className="flex items-center justify-between gap-2 text-xs mb-1">
              <span className="text-[10px] sm:text-[11px] text-slate-400 font-medium truncate">
                {product.designer}
              </span>
              <span className="flex items-center gap-0.5 font-bold text-amber-500 text-[10px] sm:text-xs">
                <FiStar className="fill-current text-[10px] sm:text-xs" />
                <span className="text-slate-700 tabular-nums">{product.rating.toFixed(1)}</span>
              </span>
            </div>

            {/* Product Title - Click to View Product Page */}
            <h3 className="text-xs sm:text-base font-bold text-slate-900 tracking-tight leading-snug line-clamp-1 group-hover:text-[#0e4b5d] transition-colors">
              <Link to={`/product/${product.id}`} className="no-underline text-inherit hover:underline">
                {product.name}
              </Link>
            </h3>

            {/* COLOR RIBBON & SELECTED COLOR PREVIEW */}
            <div className="mt-2 pt-1.5 border-t border-slate-100 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
                {product.colors.map((c, idx) => {
                  const isSelected = selectedColorIdx === idx;
                  return (
                    <button
                      key={c.name}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedColorIdx(idx);
                      }}
                      title={`Color: ${c.name}`}
                      style={{ backgroundColor: c.hex }}
                      className={`w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full transition-transform cursor-pointer shrink-0 ${
                        isSelected
                          ? "ring-2 ring-[#0e4b5d] ring-offset-1 scale-110"
                          : "opacity-75 hover:opacity-100 hover:scale-105"
                      }`}
                    />
                  );
                })}
              </div>

              <span className="text-[9px] sm:text-[10px] font-semibold text-slate-500 truncate max-w-[110px] text-right">
                {activeColor.name}
              </span>
            </div>

            {/* BUNDLE OFFER SHOWCASE (IF AVAILABLE) */}
            {product.bundleOffer?.enabled && (
              <div className="mt-2 p-1.5 sm:p-2 rounded-xl bg-amber-50/80 border border-amber-200/70 text-slate-800 space-y-1">
                <div className="flex items-center justify-between gap-1">
                  <span className="inline-flex items-center gap-1 text-[9px] sm:text-[10px] font-extrabold text-amber-900 tracking-tight">
                    <FiPackage className="text-amber-700 shrink-0 text-xs" />
                    <span>Bundle Deal</span>
                  </span>
                  {bundleSavings && bundleSavings.savingsPercent > 0 && (
                    <span className="text-[8px] sm:text-[9px] font-bold bg-amber-200/90 text-amber-950 px-1.5 py-0.2 rounded-md">
                      Save {bundleSavings.savingsPercent}%
                    </span>
                  )}
                </div>

                <p className="text-[9px] sm:text-[10px] text-amber-950/85 line-clamp-1 leading-tight font-medium">
                  {product.bundleOffer.conditionDescription}
                </p>

                <div className="pt-1 flex items-center justify-between gap-1">
                  <span className="text-[10px] sm:text-xs font-black text-amber-950 tabular-nums">
                    {formatPrice(product.bundleOffer.bundlePrice)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowBundleModal(true)}
                    className="text-[9px] sm:text-[10px] font-bold text-teal-800 hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                  >
                    <span>View Bundle</span>
                    <FiInfo className="text-[10px]" />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* PRICE & ACTION BAR */}
          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
            {/* Price display with in-card currency picker (Default LKR) */}
            <div className="relative">
              <div className="flex items-baseline gap-1 flex-wrap">
                <span className="text-xs sm:text-base md:text-lg font-black text-slate-900 tabular-nums tracking-tight">
                  {formatPrice(product.price)}
                </span>
                {product.originalPrice && product.originalPrice > product.price && (
                  <span className="text-[9px] sm:text-xs text-slate-400 line-through tabular-nums">
                    {formatPrice(product.originalPrice)}
                  </span>
                )}
              </div>

              {/* Currency Badge / Switcher (Default LKR) */}
              <div className="relative inline-block mt-0.5">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowCurrencyDropdown((prev) => !prev);
                  }}
                  title="Switch Currency (Default LKR)"
                  className="text-[8px] sm:text-[9px] font-bold text-[#0e4b5d] hover:text-[#09323e] uppercase tracking-wider bg-teal-50 px-1.5 py-0.5 rounded cursor-pointer border border-teal-100 flex items-center gap-0.5"
                >
                  <span>{currency}</span>
                  <span className="text-[7px]">▾</span>
                </button>

                {showCurrencyDropdown && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="absolute left-0 bottom-full mb-1 bg-white border border-slate-200 rounded-xl shadow-xl p-1 z-30 min-w-[70px] animate-scaleUp"
                  >
                    <div className="text-[8px] font-bold text-slate-400 px-1.5 py-0.5">Currency</div>
                    {SUPPORTED_CURRENCY_CODES.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => {
                          setCurrency(c);
                          setShowCurrencyDropdown(false);
                        }}
                        className={`w-full text-left px-2 py-1 text-[10px] font-bold rounded-lg cursor-pointer transition-colors ${
                          currency === c
                            ? "bg-[#0e4b5d] text-white"
                            : "text-slate-700 hover:bg-slate-100"
                        }`}
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Action Buttons: View Product Page + Add to Cart / Bag */}
            <div className="flex items-center gap-1.5">
              <Link
                to={`/product/${product.id}`}
                aria-label={`View ${product.name} details`}
                title="View Full Product Page"
                className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center transition-colors no-underline cursor-pointer"
              >
                <FiArrowRight className="text-xs sm:text-sm" />
              </Link>

              <button
                type="button"
                onClick={handleQuickAdd}
                aria-label={`Add ${product.name} to Cart`}
                title="Add to Shopping Bag"
                className={`w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center transition-all cursor-pointer shadow-sm ${
                  isJustAdded
                    ? "bg-teal-600 text-white scale-105"
                    : "bg-[#0e4b5d] text-white hover:bg-[#09323e] hover:scale-105 active:scale-95"
                }`}
              >
                {isJustAdded ? (
                  <FiCheck className="text-xs sm:text-sm" />
                ) : (
                  <FiShoppingBag className="text-xs sm:text-sm" />
                )}
              </button>
            </div>
          </div>
        </div>
      </article>

      {/* BUNDLE MODAL PREVIEW & 1-CLICK PURCHASE */}
      {showBundleModal && product.bundleOffer && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setShowBundleModal(false)}
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-white rounded-3xl p-6 shadow-2xl border border-slate-100 space-y-4 animate-scaleUp max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-[10px] font-extrabold uppercase tracking-widest text-teal-800 bg-teal-50 px-2.5 py-1 rounded-full">
                  Architectural Bundle Deal
                </span>
                <h3 className="text-lg sm:text-xl font-extrabold text-slate-900 mt-1">
                  {product.bundleOffer.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowBundleModal(false)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="flex items-center gap-4 p-3 bg-slate-50 rounded-2xl border border-slate-100">
              <img
                src={product.image}
                alt={product.name}
                className="w-20 h-20 rounded-xl object-cover bg-white"
              />
              <div className="min-w-0 flex-1">
                <h4 className="text-sm font-bold text-slate-900">{product.name}</h4>
                <p className="text-xs text-slate-500 font-medium">{product.designer}</p>
                <p className="text-xs font-bold text-[#0e4b5d] mt-1">
                  Base Price: {formatPrice(product.price)}
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Included in this Bundle Offer:
              </h4>
              <ul className="space-y-1.5 text-xs text-slate-700 pl-1">
                {product.bundleOffer.includedItems.map((item) => (
                  <li key={item} className="flex items-center gap-2">
                    <FiCheck className="text-teal-600 shrink-0" />
                    <span className="font-medium">{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="p-3 rounded-2xl bg-amber-50/90 border border-amber-200 text-amber-950 text-xs space-y-1">
              <span className="font-bold flex items-center gap-1 text-amber-900">
                <FiInfo className="text-xs" />
                <span>Bundle Condition &amp; Eligibility:</span>
              </span>
              <p className="leading-relaxed m-0 font-medium">
                {product.bundleOffer.conditionDescription}
              </p>
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
              <div>
                <span className="text-xs text-slate-500 block">Bundle Package Price:</span>
                <span className="text-xl font-extrabold text-slate-900 tabular-nums">
                  {formatPrice(product.bundleOffer.bundlePrice)}
                </span>
                {product.bundleOffer.originalBundlePrice > product.bundleOffer.bundlePrice && (
                  <span className="ml-2 text-xs text-slate-400 line-through tabular-nums">
                    {formatPrice(product.bundleOffer.originalBundlePrice)}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleAddBundle}
                  className={`px-4 py-2.5 rounded-xl font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer shadow-sm transition-all ${
                    isBundleAdded
                      ? "bg-teal-600 text-white"
                      : "bg-[#0e4b5d] hover:bg-[#09323e] text-white"
                  }`}
                >
                  {isBundleAdded ? <FiCheck /> : <FiPackage />}
                  <span>{isBundleAdded ? "Bundle Added!" : "Add Bundle to Cart"}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
