import React, { useState, useMemo } from "react";
import {
  FiCheck,
  FiClock,
  FiHeart,
  FiLayers,
  FiMinus,
  FiPlus,
  FiShield,
  FiShoppingBag,
  FiSliders,
  FiStar,
  FiTag,
  FiTruck,
} from "react-icons/fi";
import { MdOutlineStraighten } from "react-icons/md";
import type {
  UnifiedProduct,
  UnifiedProductVariant,
  UnifiedProductAddOn,
  UnifiedProductVoucher,
} from "../../../../shared/unifiedProductTypes";
import { useFurniture } from "../../Context/useFurniture";

interface UnifiedPurchaseModuleProps {
  product: UnifiedProduct;
  selectedVariant: UnifiedProductVariant;
  onSelectVariant: (variant: UnifiedProductVariant) => void;
  onPrimaryAction: (payload: {
    variant: UnifiedProductVariant;
    quantity: number;
    selectedAddOns: UnifiedProductAddOn[];
    customDimensions?: { width: number; depth: number; height: number; unit: string; estimatedPrice: number };
  }) => void;
  onSecondaryAction?: () => void;
  onOpenQuoteModal: () => void;
  onClaimVoucher?: (voucher: UnifiedProductVoucher) => void;
  claimedVoucherCodes?: string[];
  isAdminOrStaff?: boolean;
  onOpenProductManager?: () => void;
}

export default function UnifiedPurchaseModule({
  product,
  selectedVariant,
  onSelectVariant,
  onPrimaryAction,
  onSecondaryAction,
  onOpenQuoteModal,
  onClaimVoucher,
  claimedVoucherCodes = [],
  isAdminOrStaff = false,
  onOpenProductManager,
}: UnifiedPurchaseModuleProps) {
  const { currency, setCurrency, formatPrice, toggleWishlist, isInWishlist } = useFurniture();

  const [quantity, setQuantity] = useState(1);
  const [selectedAddOnIds, setSelectedAddOnIds] = useState<string[]>(() =>
    product.compatibleAddOns.filter((a) => a.defaultSelected).map((a) => a.id)
  );

  // Custom Dimensions state (when product supports custom sizes)
  const [customWidth, setCustomWidth] = useState(
    product.customDimensions?.minWidth || product.dimensions.width
  );
  const [customDepth, setCustomDepth] = useState(
    product.customDimensions?.minDepth || product.dimensions.depth
  );
  const [customHeight, setCustomHeight] = useState(
    product.customDimensions?.minHeight || product.dimensions.height
  );
  const [customUnit, setCustomUnit] = useState<"mm" | "cm" | "inches">(
    product.customDimensions?.unit || "mm"
  );
  const [isCustomMode, setIsCustomMode] = useState(false);

  const selectedAddOns = useMemo(
    () => product.compatibleAddOns.filter((a) => selectedAddOnIds.includes(a.id)),
    [product.compatibleAddOns, selectedAddOnIds]
  );

  const addOnsTotalUsd = useMemo(
    () => selectedAddOns.reduce((acc, a) => acc + a.price, 0),
    [selectedAddOns]
  );

  // Calculate live custom dimension price if active
  const calculatedCustomPriceUsd = useMemo(() => {
    if (!isCustomMode || !product.customDimensions) return null;
    const factor = customUnit === "cm" ? 0.01 : customUnit === "inches" ? 0.0254 : 0.001;
    const widthMeters = customWidth * factor;
    const heightMeters = customHeight * factor;
    const areaSqMeters = Math.max(0.5, widthMeters * heightMeters);
    const calculated = areaSqMeters * product.customDimensions.basePricePerSqMeter;
    return Math.max(product.price, Math.round(calculated));
  }, [isCustomMode, product.customDimensions, customWidth, customHeight, customUnit, product.price]);

  // Active unit price based on variant or custom sizing
  const currentUnitBaseUsd = calculatedCustomPriceUsd !== null ? calculatedCustomPriceUsd : selectedVariant.price;
  const totalPriceUsd = (currentUnitBaseUsd + addOnsTotalUsd) * quantity;
  const compareTotalPriceUsd = selectedVariant.comparePrice
    ? (selectedVariant.comparePrice + addOnsTotalUsd) * quantity
    : undefined;

  const discountPercent = compareTotalPriceUsd && compareTotalPriceUsd > totalPriceUsd
    ? Math.round(((compareTotalPriceUsd - totalPriceUsd) / compareTotalPriceUsd) * 100)
    : 0;

  // Free delivery threshold progress (calculated in LKR or USD)
  const freeThresholdUsd = product.freeDeliveryThresholdUsd || 100;
  const deliveryProgressPct = Math.min(100, Math.round((totalPriceUsd / freeThresholdUsd) * 100));
  const amountToFreeDeliveryUsd = Math.max(0, freeThresholdUsd - totalPriceUsd);

  const inWish = isInWishlist(product.id);

  const toggleAddOn = (id: string) => {
    setSelectedAddOnIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  // Primary Action text
  const primaryActionLabel = useMemo(() => {
    switch (product.primaryAction) {
      case "ADD_TO_BAG":
        return "Add to Bag";
      case "BUY_NOW":
        return "Buy Now with 1-Click";
      case "REQUEST_QUOTE":
        return "Get Wholesale Quote";
      case "ADD_TO_QUOTE_CART":
        return "Add to Quote Cart";
      case "ORDER_SAMPLE":
        return "Order Material Sample";
      case "PREORDER":
        return "Pre-Order for Next Batch";
      case "NOTIFY_ME":
        return "Notify Me When In Stock";
      default:
        return "Add to Bag";
    }
  }, [product.primaryAction]);

  const handlePrimaryClick = () => {
    if (product.primaryAction === "REQUEST_QUOTE") {
      onOpenQuoteModal();
      return;
    }
    onPrimaryAction({
      variant: selectedVariant,
      quantity,
      selectedAddOns,
      customDimensions: isCustomMode && calculatedCustomPriceUsd !== null
        ? {
            width: customWidth,
            depth: customDepth,
            height: customHeight,
            unit: customUnit,
            estimatedPrice: calculatedCustomPriceUsd,
          }
        : undefined,
    });
  };

  return (
    <div className="w-full flex flex-col gap-6">
      {/* 1. Header & Title Block */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span className="font-semibold text-[#0e4b5d] uppercase tracking-wider">
              {product.brand}
            </span>
            {product.collection && (
              <>
                <span>·</span>
                <span>{product.collection}</span>
              </>
            )}
            <span>·</span>
            <span className="text-slate-400 font-mono text-[11px]">SKU: {selectedVariant.sku}</span>
          </div>

          {/* Admin Control Centre Trigger */}
          {isAdminOrStaff && (
            <button
              type="button"
              onClick={onOpenProductManager}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-teal-50 hover:bg-teal-100 border border-teal-200 text-[#0e4b5d] text-xs font-bold cursor-pointer transition-colors shadow-xs"
              title="Open Product Management Control Centre"
            >
              <FiSliders className="text-xs" />
              <span>Edit in Product Management</span>
            </button>
          )}
        </div>

        <h1 className="text-2xl sm:text-3xl lg:text-3.5xl font-extrabold text-slate-900 tracking-tight leading-tight">
          {product.title}
        </h1>

        {product.subtitle && (
          <p className="text-sm font-medium text-slate-600">
            {product.subtitle}
          </p>
        )}

        {/* Social Proof & Rating Strip */}
        <div className="flex items-center gap-3 pt-1 text-xs">
          <div className="flex items-center gap-1 text-amber-500">
            {[1, 2, 3, 4, 5].map((star) => (
              <FiStar
                key={star}
                className={`text-sm ${
                  star <= Math.round(product.rating)
                    ? "fill-amber-400 text-amber-400"
                    : "text-slate-200"
                }`}
              />
            ))}
            <span className="font-extrabold text-slate-900 ml-1">
              {product.rating.toFixed(1)}
            </span>
          </div>
          <span className="text-slate-300">|</span>
          <a
            href="#reviews-section"
            className="text-slate-600 hover:text-[#0e4b5d] font-semibold underline underline-offset-2"
          >
            {product.reviewsCount} Verified Reviews
          </a>
          <span className="text-slate-300">|</span>
          <span className="inline-flex items-center gap-1 text-emerald-700 font-bold bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200/60">
            <FiCheck className="text-xs" /> Verified Specification
          </span>
        </div>
      </div>

      {/* 2. Badges & Urgent Discovery Strip */}
      {product.badges && product.badges.length > 0 && (
        <div className="flex items-center gap-2 flex-wrap">
          {product.badges.map((badge, idx) => (
            <span
              key={idx}
              className={`px-2.5 py-1 text-xs font-bold rounded-lg border ${
                idx === 0
                  ? "bg-rose-50 text-rose-700 border-rose-200"
                  : "bg-slate-50 text-slate-700 border-slate-200"
              }`}
            >
              {badge}
            </span>
          ))}

          {product.flashSale && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold rounded-lg bg-amber-50 text-amber-800 border border-amber-200">
              <FiClock className="text-amber-600" />
              <span>Flash Deal · {product.flashSale.discountPercent}% OFF</span>
            </span>
          )}
        </div>
      )}

      {/* 3. Price Display & Currency Selector */}
      <div className="p-4 sm:p-5 rounded-3xl bg-slate-50/80 border border-slate-200/90 flex flex-col gap-3">
        <div className="flex items-baseline justify-between gap-3 flex-wrap">
          <div className="flex items-baseline gap-2.5">
            <span className="text-3xl sm:text-4xl font-black text-[#0e4b5d] tracking-tight">
              {formatPrice(totalPriceUsd)}
            </span>

            {compareTotalPriceUsd && compareTotalPriceUsd > totalPriceUsd && (
              <span className="text-lg sm:text-xl font-bold text-slate-400 line-through">
                {formatPrice(compareTotalPriceUsd)}
              </span>
            )}

            {discountPercent > 0 && (
              <span className="px-2 py-0.5 text-xs font-black bg-rose-600 text-white rounded-md tracking-wider">
                SAVE {discountPercent}%
              </span>
            )}
          </div>

          {/* Currency Selection Dropdown */}
          <div className="flex items-center gap-1.5 text-xs bg-white px-2.5 py-1 rounded-xl border border-slate-200 shadow-xs">
            <span className="text-[10px] font-bold text-slate-500 uppercase">Currency:</span>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value as typeof currency)}
              className="font-extrabold text-[#0e4b5d] bg-transparent focus:outline-none cursor-pointer"
              aria-label="Select currency"
            >
              <option value="LKR">LKR (Rs) Default</option>
              <option value="USD">USD ($)</option>
              <option value="EUR">EUR (€)</option>
              <option value="GBP">GBP (£)</option>
              <option value="AUD">AUD (A$)</option>
              <option value="AED">AED</option>
            </select>
          </div>
        </div>

        {/* Stock / Lead Time Urgency */}
        <div className="flex items-center justify-between text-xs text-slate-600 border-t border-slate-200/80 pt-2.5">
          <div className="flex items-center gap-2">
            <span
              className={`w-2 h-2 rounded-full ${
                selectedVariant.stock > 3 ? "bg-emerald-500" : "bg-amber-500"
              }`}
            />
            {selectedVariant.stock > 0 ? (
              <span className="font-semibold text-slate-800">
                In Stock ({selectedVariant.stock} available) · Dispatches in {selectedVariant.leadTimeDays} days
              </span>
            ) : (
              <span className="font-semibold text-rose-700">
                Made to order · {selectedVariant.leadTimeDays} days fabrication
              </span>
            )}
          </div>

          <span className="text-slate-500">VAT &amp; Islandwide Logistics Included</span>
        </div>
      </div>

      {/* 4. Temu-Style Claimable Vouchers Strip */}
      {product.vouchers && product.vouchers.length > 0 && (
        <div className="flex flex-col gap-2 p-3.5 rounded-2xl bg-gradient-to-r from-amber-50/70 via-orange-50/50 to-amber-50/70 border border-amber-200/80">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-amber-950 flex items-center gap-1.5">
              <FiTag className="text-amber-700 text-sm" />
              <span>Available Vouchers &amp; Instant Codes</span>
            </span>
            <span className="text-[11px] text-amber-800 font-medium">Claim &amp; apply automatically</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-1">
            {product.vouchers.map((voucher) => {
              const isClaimed = claimedVoucherCodes.includes(voucher.code);
              return (
                <div
                  key={voucher.id}
                  className="flex items-center justify-between gap-2 bg-white/95 px-3 py-2 rounded-xl border border-amber-200 shadow-xs"
                >
                  <div className="flex flex-col min-w-0">
                    <span className="text-xs font-black text-amber-900 truncate">
                      {voucher.title}
                    </span>
                    <span className="text-[10px] text-slate-500">
                      Code: <strong className="text-slate-800">{voucher.code}</strong> (Min: {formatPrice(voucher.minSpendAmount)})
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => onClaimVoucher?.(voucher)}
                    disabled={isClaimed}
                    className={`px-2.5 py-1 text-xs font-bold rounded-lg cursor-pointer transition-colors shrink-0 ${
                      isClaimed
                        ? "bg-emerald-100 text-emerald-800 border border-emerald-200"
                        : "bg-amber-600 hover:bg-amber-700 text-white"
                    }`}
                  >
                    {isClaimed ? "✓ Claimed" : "Claim Code"}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 5. Variant Swatches & Options */}
      {product.variants.length > 1 && (
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
              Finish / Color:{" "}
              <strong className="text-[#0e4b5d] font-black normal-case">
                {selectedVariant.colorName || selectedVariant.name}
              </strong>
            </span>
            <span className="text-xs text-slate-500 font-mono">
              {selectedVariant.size || selectedVariant.material}
            </span>
          </div>

          {/* Swatches Grid */}
          <div className="flex items-center gap-2.5 flex-wrap">
            {product.variants.map((v) => {
              const isSelected = v.id === selectedVariant.id;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => onSelectVariant(v)}
                  className={`group flex items-center gap-2 px-3 py-1.5 rounded-xl border-2 transition-all cursor-pointer ${
                    isSelected
                      ? "border-[#0e4b5d] bg-slate-50 shadow-xs"
                      : "border-slate-200 hover:border-slate-300 bg-white"
                  }`}
                  title={`${v.name} — ${formatPrice(v.price)}`}
                >
                  {v.colorHex && (
                    <span
                      className="w-4 h-4 rounded-full border border-slate-300 shadow-2xs shrink-0"
                      style={{ backgroundColor: v.colorHex }}
                    />
                  )}
                  <div className="flex flex-col text-left">
                    <span className="text-xs font-bold text-slate-900 group-hover:text-[#0e4b5d]">
                      {v.colorName || v.name}
                    </span>
                    <span className="text-[10px] text-slate-500 font-medium">
                      {formatPrice(v.price)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 6. Custom Dimension Inquiries (For Made-to-Order & Architectural Glazing) */}
      {product.customDimensions?.enabled && (
        <div className="p-4 rounded-2xl bg-teal-50/60 border border-teal-200/90 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-teal-950 flex items-center gap-1.5">
              <MdOutlineStraighten className="text-sm text-teal-800" />
              <span>Custom Made-to-Order Dimensions</span>
            </span>

            <button
              type="button"
              onClick={() => setIsCustomMode((prev) => !prev)}
              className="text-xs font-bold text-teal-800 hover:underline cursor-pointer"
            >
              {isCustomMode ? "Use Standard Size" : "Calculate Custom Dimensions →"}
            </button>
          </div>

          {isCustomMode && (
            <div className="flex flex-col gap-3 pt-2 border-t border-teal-200/80">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div>
                  <label className="text-[10px] font-bold text-teal-900 uppercase">Width ({customUnit})</label>
                  <input
                    type="number"
                    min={product.customDimensions.minWidth}
                    max={product.customDimensions.maxWidth}
                    value={customWidth}
                    onChange={(e) => setCustomWidth(Number(e.target.value))}
                    className="w-full mt-1 px-2.5 py-1.5 text-xs font-bold text-slate-900 bg-white border border-teal-300 rounded-lg focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-teal-900 uppercase">Depth ({customUnit})</label>
                  <input
                    type="number"
                    value={customDepth}
                    onChange={(e) => setCustomDepth(Number(e.target.value))}
                    className="w-full mt-1 px-2.5 py-1.5 text-xs font-bold text-slate-900 bg-white border border-teal-300 rounded-lg focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-teal-900 uppercase">Height ({customUnit})</label>
                  <input
                    type="number"
                    min={product.customDimensions.minHeight}
                    max={product.customDimensions.maxHeight}
                    value={customHeight}
                    onChange={(e) => setCustomHeight(Number(e.target.value))}
                    className="w-full mt-1 px-2.5 py-1.5 text-xs font-bold text-slate-900 bg-white border border-teal-300 rounded-lg focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-teal-900 uppercase">Unit</label>
                  <select
                    value={customUnit}
                    onChange={(e) => setCustomUnit(e.target.value as typeof customUnit)}
                    className="w-full mt-1 px-2.5 py-1.5 text-xs font-bold text-slate-900 bg-white border border-teal-300 rounded-lg focus:outline-none"
                  >
                    <option value="mm">Millimetres (mm)</option>
                    <option value="cm">Centimetres (cm)</option>
                    <option value="inches">Inches (in)</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs text-teal-900 pt-1">
                <span>
                  Estimated Custom Lead Time: <strong>{product.customDimensions.customLeadTimeDays} days</strong>
                </span>
                <span className="font-extrabold text-[#0e4b5d]">
                  Calculated: {formatPrice(calculatedCustomPriceUsd || product.price)}
                </span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 7. Alibaba-Inspired Wholesale & B2B Tier Pricing */}
      {product.wholesale?.enabled && (
        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col gap-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
              <FiLayers className="text-slate-600" />
              <span>Wholesale &amp; Studio Trade Pricing</span>
            </span>
            <span className="text-[11px] font-semibold text-slate-500">
              MOQ: {product.wholesale.moq} units
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center text-xs">
            {product.wholesale.tiers.map((tier, idx) => (
              <div
                key={idx}
                className="p-2 rounded-xl bg-white border border-slate-200 flex flex-col"
              >
                <span className="text-[11px] text-slate-500 font-bold">
                  {tier.maxQty ? `${tier.minQty}–${tier.maxQty} pcs` : `≥ ${tier.minQty} pcs`}
                </span>
                <span className="text-xs font-black text-[#0e4b5d] mt-0.5">
                  {formatPrice(tier.unitPrice)}
                </span>
                <span className="text-[9px] text-slate-400 font-medium">
                  {tier.leadTimeDays}d lead time
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 8. Compatible Add-Ons Selection */}
      {product.compatibleAddOns.length > 0 && (
        <div className="flex flex-col gap-2">
          <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
            Compatible Add-ons &amp; Protection:
          </span>

          <div className="flex flex-col gap-2">
            {product.compatibleAddOns.map((addon) => {
              const isChecked = selectedAddOnIds.includes(addon.id);
              return (
                <label
                  key={addon.id}
                  className={`flex items-center justify-between p-3 rounded-2xl border transition-all cursor-pointer ${
                    isChecked
                      ? "bg-teal-50/50 border-teal-300 shadow-2xs"
                      : "bg-white border-slate-200 hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => toggleAddOn(addon.id)}
                      className="w-4 h-4 accent-[#0e4b5d] rounded-md cursor-pointer"
                    />
                    <div className="flex flex-col min-w-0">
                      <span className="text-xs font-bold text-slate-900 truncate">
                        {addon.name}
                      </span>
                      {addon.description && (
                        <span className="text-[11px] text-slate-500 truncate">
                          {addon.description}
                        </span>
                      )}
                    </div>
                  </div>

                  <span className="text-xs font-black text-[#0e4b5d] shrink-0 ml-2">
                    +{formatPrice(addon.price)}
                  </span>
                </label>
              );
            })}
          </div>
        </div>
      )}

      {/* 9. Free Islandwide Delivery Progress */}
      <div className="flex flex-col gap-1.5 p-3 rounded-2xl bg-slate-50 border border-slate-200/80">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-slate-700 flex items-center gap-1.5">
            <FiTruck className="text-[#0e4b5d]" />
            {deliveryProgressPct >= 100 ? (
              <strong className="text-emerald-700 font-bold">
                ✓ Free Islandwide White-Glove Setup Unlocked!
              </strong>
            ) : (
              <span>
                Add <strong>{formatPrice(amountToFreeDeliveryUsd)}</strong> more for Free Delivery
              </span>
            )}
          </span>
          <span className="font-bold text-slate-500">{deliveryProgressPct}%</span>
        </div>

        <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-[#00A68D] to-[#0e4b5d] transition-all duration-300"
            style={{ width: `${deliveryProgressPct}%` }}
          />
        </div>
      </div>

      {/* 10. Quantity & Primary Action Buttons */}
      <div className="flex flex-col gap-3 pt-2">
        <div className="flex items-center gap-3">
          {/* Quantity Stepper */}
          <div className="flex items-center bg-slate-100 rounded-2xl p-1 border border-slate-200">
            <button
              type="button"
              onClick={() => setQuantity((prev) => Math.max(1, prev - 1))}
              className="w-9 h-9 rounded-xl flex items-center justify-center text-slate-600 hover:text-slate-900 hover:bg-white transition-colors cursor-pointer"
              aria-label="Decrease quantity"
            >
              <FiMinus className="text-xs" />
            </button>
            <span className="w-10 text-center text-sm font-black text-slate-900 select-none">
              {quantity}
            </span>
            <button
              type="button"
              onClick={() => setQuantity((prev) => Math.min(selectedVariant.stock || 99, prev + 1))}
              className="w-9 h-9 rounded-xl flex items-center justify-center text-slate-600 hover:text-slate-900 hover:bg-white transition-colors cursor-pointer"
              aria-label="Increase quantity"
            >
              <FiPlus className="text-xs" />
            </button>
          </div>

          {/* Primary Action Button */}
          <button
            type="button"
            onClick={handlePrimaryClick}
            className="flex-1 py-3.5 px-6 rounded-2xl bg-[#0e4b5d] hover:bg-[#093542] text-white text-sm font-extrabold shadow-md hover:shadow-lg transition-all cursor-pointer flex items-center justify-center gap-2 active:scale-98"
          >
            <FiShoppingBag className="text-base" />
            <span>{primaryActionLabel}</span>
          </button>

          {/* Wishlist Toggle Button */}
          <button
            type="button"
            onClick={() => toggleWishlist(product.id)}
            className={`p-3.5 rounded-2xl border-2 transition-all cursor-pointer flex items-center justify-center ${
              inWish
                ? "bg-rose-50 border-rose-300 text-rose-600"
                : "bg-white border-slate-200 text-slate-600 hover:border-slate-300"
            }`}
            aria-label="Save to Wishlist"
            title={inWish ? "In your Wishlist" : "Save to Wishlist"}
          >
            <FiHeart className={`text-lg ${inWish ? "fill-rose-500 text-rose-500" : ""}`} />
          </button>
        </div>

        {/* Secondary Action (Quote / Sample / Share) */}
        {product.secondaryAction && (
          <div className="flex items-center gap-2">
            {product.secondaryAction === "REQUEST_QUOTE" && (
              <button
                type="button"
                onClick={() => {
                  if (onSecondaryAction) {
                    onSecondaryAction();
                  } else {
                    onOpenQuoteModal();
                  }
                }}
                className="w-full py-2.5 px-4 rounded-xl border border-slate-300 hover:border-[#0e4b5d] text-[#0e4b5d] text-xs font-bold transition-colors cursor-pointer flex items-center justify-center gap-1.5"
              >
                <span>Request Custom Architectural Quote</span>
              </button>
            )}

            {product.secondaryAction === "DOWNLOAD_SPEC" && (
              <a
                href="#spec-pdf"
                onClick={() => onSecondaryAction?.()}
                className="w-full py-2.5 px-4 rounded-xl border border-slate-300 hover:border-[#0e4b5d] text-[#0e4b5d] text-xs font-bold transition-colors cursor-pointer flex items-center justify-center gap-1.5 no-underline"
              >
                <span>Download Engineering CAD/PDF Specification</span>
              </a>
            )}
          </div>
        )}
      </div>

      {/* 11. Trust Badges & Assurances */}
      <div className="grid grid-cols-3 gap-2 pt-3 border-t border-slate-200/80 text-center text-[11px] text-slate-600">
        <div className="flex flex-col items-center gap-1 p-2 bg-slate-50/70 rounded-xl">
          <FiShield className="text-[#0e4b5d] text-base" />
          <span className="font-bold text-slate-800">{product.warrantyYears}-Year Warranty</span>
          <span className="text-[10px] text-slate-400">Craftsmanship Guarantee</span>
        </div>

        <div className="flex flex-col items-center gap-1 p-2 bg-slate-50/70 rounded-xl">
          <FiTruck className="text-[#0e4b5d] text-base" />
          <span className="font-bold text-slate-800">White-Glove Setup</span>
          <span className="text-[10px] text-slate-400">Room-of-choice positioning</span>
        </div>

        <div className="flex flex-col items-center gap-1 p-2 bg-slate-50/70 rounded-xl">
          <FiCheck className="text-[#0e4b5d] text-base" />
          <span className="font-bold text-slate-800">{product.returnPolicyDays}-Day Returns</span>
          <span className="text-[10px] text-slate-400">Hassle-free collection</span>
        </div>
      </div>
    </div>
  );
}
