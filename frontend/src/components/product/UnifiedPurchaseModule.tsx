import { useEffect, useMemo, useState } from "react";
import {
  FiCheck,
  FiFileText,
  FiGift,
  FiHeart,
  FiLayers,
  FiLock,
  FiMapPin,
  FiShoppingCart,
  FiTag,
  FiTruck,
} from "react-icons/fi";
import { MdOutlineStraighten } from "react-icons/md";
import {
  canProductDirectCheckout,
  type UnifiedProduct,
  type UnifiedProductVariant,
  type UnifiedProductAddOn,
} from "../../../../shared/unifiedProductTypes";
import { buildDeliveryArrivalLabel } from "../../../../shared/locationPricingHelpers";
import {
  getContrastTextColor,
  hexToRgba,
  resolveProductPromoHighlight,
} from "../../../../shared/commercePlatformHelpers";
import { useFurniture } from "../../Context/useFurniture";
import { BlueGiftBoxBadge } from "../ProductCardBadges";

interface UnifiedPurchaseModuleProps {
  product: UnifiedProduct;
  selectedVariant: UnifiedProductVariant;
  onPrimaryAction: (payload: {
    variant: UnifiedProductVariant;
    quantity: number;
    selectedAddOns: UnifiedProductAddOn[];
    giftNote?: string;
    customDimensions?: {
      width: number;
      depth: number;
      height: number;
      unit: string;
      estimatedPrice: number;
    };
  }) => void;
  onBuyNowAction?: (payload: {
    variant: UnifiedProductVariant;
    quantity: number;
    selectedAddOns: UnifiedProductAddOn[];
    giftNote?: string;
  }) => void;
  onOpenQuoteModal: () => void;
}

export default function UnifiedPurchaseModule({
  product,
  selectedVariant,
  onPrimaryAction,
  onBuyNowAction,
  onOpenQuoteModal,
}: UnifiedPurchaseModuleProps) {
  const {
    campaigns,
    formatPrice,
    toggleWishlist,
    isInWishlist,
    customerLocation,
    setIsLocationModalOpen,
    resolveProductPricing,
  } = useFurniture();

  const [quantity, setQuantity] = useState(1);
  const [selectedAddOnIds, setSelectedAddOnIds] = useState<string[]>(() =>
    product.compatibleAddOns.filter((a) => a.defaultSelected).map((a) => a.id)
  );
  const [includeGiftBox, setIncludeGiftBox] = useState(Boolean(product.giftOffer?.enabled));
  const [giftMessage, setGiftMessage] = useState("");

  // Custom Dimensions state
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

  // Live dispatch cutoff countdown
  const [countdownText, setCountdownText] = useState("5 hrs 18 mins");
  useEffect(() => {
    const updateCountdown = () => {
      const now = new Date();
      const cutoff = new Date(now);
      cutoff.setHours(18, 0, 0, 0);
      if (now >= cutoff) cutoff.setDate(cutoff.getDate() + 1);
      const diffMs = cutoff.getTime() - now.getTime();
      const hrs = Math.floor(diffMs / 3600000);
      const mins = Math.floor((diffMs % 3600000) / 60000);
      setCountdownText(`${hrs} hrs ${mins} mins`);
    };
    updateCountdown();
    const t = setInterval(updateCountdown, 30000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    setSelectedAddOnIds(product.compatibleAddOns.filter((a) => a.defaultSelected).map((a) => a.id));
    setIncludeGiftBox(Boolean(product.giftOffer?.enabled));
    setQuantity(1);
    setIsCustomMode(false);
  }, [product]);

  const selectedAddOns = useMemo(
    () => product.compatibleAddOns.filter((a) => selectedAddOnIds.includes(a.id)),
    [product.compatibleAddOns, selectedAddOnIds]
  );

  const addOnsTotalUsd = useMemo(
    () => selectedAddOns.reduce((acc, a) => acc + a.price, 0),
    [selectedAddOns]
  );

  const calculatedCustomPriceUsd = useMemo(() => {
    if (!isCustomMode || !product.customDimensions) return null;
    const factor = customUnit === "cm" ? 0.01 : customUnit === "inches" ? 0.0254 : 0.001;
    const areaSqMeters = Math.max(0.5, customWidth * factor * (customHeight * factor));
    return Math.max(product.price, Math.round(areaSqMeters * product.customDimensions.basePricePerSqMeter));
  }, [isCustomMode, product.customDimensions, customWidth, customHeight, customUnit, product.price]);

  const locationResolved = resolveProductPricing({
    basePriceUsd: calculatedCustomPriceUsd !== null ? calculatedCustomPriceUsd : selectedVariant.price,
    baseComparePriceUsd: selectedVariant.comparePrice,
    defaultShippingUsd: product.shippingCostUsd ?? 12,
    defaultDays: selectedVariant.leadTimeDays || product.deliveryDays,
    locationRules: product.locationPrices,
  });

  const totalPriceUsd = (locationResolved.priceUsd + addOnsTotalUsd) * quantity;
  const arrivalDateLabel = buildDeliveryArrivalLabel(locationResolved.estimatedDays);
  const inWish = isInWishlist(product.id);
  const canCheckout = canProductDirectCheckout(product);
  const promoHighlight = resolveProductPromoHighlight(product.id, product, campaigns);
  const promoTextColor = promoHighlight ? getContrastTextColor(promoHighlight.color) : "#ffffff";

  const toggleAddOn = (id: string) => {
    setSelectedAddOnIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const buildPayload = () => ({
    variant: selectedVariant,
    quantity,
    selectedAddOns,
    giftNote: includeGiftBox ? giftMessage.trim() || "Complimentary Gift Box" : undefined,
    customDimensions:
      isCustomMode && calculatedCustomPriceUsd !== null
        ? {
            width: customWidth,
            depth: customDepth,
            height: customHeight,
            unit: customUnit,
            estimatedPrice: calculatedCustomPriceUsd,
          }
        : undefined,
  });

  return (
    <aside
      className="w-full rounded-none border border-neutral-200 bg-white p-4 space-y-3.5 sticky top-6"
      style={
        promoHighlight
          ? {
              borderColor: hexToRgba(promoHighlight.color, 0.72),
              borderWidth: 2,
              backgroundColor: hexToRgba(promoHighlight.color, 0.04),
            }
          : undefined
      }
    >
      {promoHighlight && (
        <div
          className="-mx-4 -mt-4 mb-2 px-3.5 py-2 rounded-none flex items-center justify-between gap-2 text-xs font-extrabold"
          style={{
            backgroundColor: promoHighlight.color,
            color: promoTextColor,
          }}
        >
          <span className="inline-flex items-center gap-1.5 truncate">
            <FiTag className="shrink-0" />
            <span className="truncate">{promoHighlight.label}</span>
          </span>
          <span className="text-[10px] uppercase tracking-wider opacity-90 shrink-0">
            {promoHighlight.source === "campaign" ? "Campaign" : "Featured"}
          </span>
        </div>
      )}

      {/* 1. Price & Location Indicator */}
      <div className="space-y-1">
        <div className="flex items-baseline justify-between gap-2 flex-wrap">
          <span className="text-2xl font-black text-slate-900 tracking-tight">
            {formatPrice(totalPriceUsd)}
          </span>
          <span
            className={`text-[10px] font-bold px-2 py-0.5 rounded ${
              locationResolved.isGeneralFallback
                ? "bg-slate-100 text-slate-700"
                : "bg-teal-50 text-[#0e4b5d]"
            }`}
          >
            {locationResolved.isGeneralFallback ? "General Price" : locationResolved.locationLabel}
          </span>
        </div>

        <p className="text-xs text-slate-600 m-0">
          {locationResolved.shippingFeeUsd === 0
            ? "FREE delivery available"
            : `${formatPrice(locationResolved.shippingFeeUsd)} shipping & handling`}
        </p>
      </div>

      {/* 2. Delivery ETA + Countdown */}
      <div className="text-xs text-slate-700 space-y-1">
        <div>
          Delivery <strong className="text-slate-900">{arrivalDateLabel}</strong>
        </div>
        <div className="text-slate-600">
          Or faster dispatch. Order within{" "}
          <span className="text-emerald-700 font-bold">{countdownText}</span>
        </div>
      </div>

      {/* 3. Clickable Deliver-to Location Trigger */}
      <button
        type="button"
        onClick={() => setIsLocationModalOpen(true)}
        className="w-full flex items-center gap-1.5 text-left text-xs text-[#0e4b5d] hover:text-[#c85a32] hover:underline font-semibold bg-transparent border-0 p-0 cursor-pointer"
      >
        <FiMapPin className="shrink-0 text-sm" />
        <span>
          {customerLocation
            ? `Deliver to ${customerLocation.label}`
            : "Deliver to — Set your location (using General Price)"}
        </span>
      </button>

      {/* 4. Stock Status */}
      <div>
        {selectedVariant.stock > 0 ? (
          <span className="text-sm font-bold text-emerald-700">
            In Stock ({selectedVariant.stock} ready)
          </span>
        ) : (
          <span className="text-sm font-bold text-[#c85a32]">
            Made to order ({selectedVariant.leadTimeDays} days)
          </span>
        )}
      </div>

      {/* 5. Quantity Selector */}
      <div className="flex items-center gap-2">
        <label htmlFor="buybox-qty" className="text-xs font-bold text-slate-700">
          Quantity:
        </label>
        <select
          id="buybox-qty"
          value={quantity}
          onChange={(e) => setQuantity(Number(e.target.value))}
          className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-slate-50 text-xs font-bold text-slate-900 cursor-pointer"
        >
          {Array.from({ length: Math.min(10, Math.max(1, selectedVariant.stock || 5)) }).map(
            (_, idx) => (
              <option key={idx + 1} value={idx + 1}>
                {idx + 1}
              </option>
            )
          )}
        </select>
      </div>

      {/* 6. Custom Size Calculator (when enabled) */}
      {product.customDimensions?.enabled && (
        <div className="p-2.5 rounded-lg bg-teal-50/70 border border-teal-200 space-y-2 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-[#0e4b5d] inline-flex items-center gap-1">
              <MdOutlineStraighten /> Custom Size
            </span>
            <button
              type="button"
              onClick={() => setIsCustomMode((p) => !p)}
              className="text-[11px] font-bold text-[#0e4b5d] underline bg-transparent border-0 cursor-pointer"
            >
              {isCustomMode ? "Standard" : "Customize"}
            </button>
          </div>
          {isCustomMode && (
            <div className="grid grid-cols-2 gap-1.5">
              <input
                type="number"
                value={customWidth}
                onChange={(e) => setCustomWidth(Number(e.target.value))}
                placeholder={`W (${customUnit})`}
                className="px-2 py-1 rounded border border-teal-300 bg-white text-[11px]"
              />
              <input
                type="number"
                value={customHeight}
                onChange={(e) => setCustomHeight(Number(e.target.value))}
                placeholder={`H (${customUnit})`}
                className="px-2 py-1 rounded border border-teal-300 bg-white text-[11px]"
              />
              <input
                type="number"
                value={customDepth}
                onChange={(e) => setCustomDepth(Number(e.target.value))}
                placeholder={`D (${customUnit})`}
                className="px-2 py-1 rounded border border-teal-300 bg-white text-[11px]"
              />
              <select
                value={customUnit}
                onChange={(e) => setCustomUnit(e.target.value as typeof customUnit)}
                className="px-2 py-1 rounded border border-teal-300 bg-white text-[11px]"
              >
                <option value="mm">mm</option>
                <option value="cm">cm</option>
                <option value="inches">in</option>
              </select>
            </div>
          )}
        </div>
      )}

      {/* 7. Compatible Add-Ons */}
      {product.compatibleAddOns.length > 0 && (
        <div className="space-y-1.5 pt-1 border-t border-slate-100">
          <span className="text-[11px] font-bold text-slate-700 block">Add extras:</span>
          {product.compatibleAddOns.map((addon) => {
            const checked = selectedAddOnIds.includes(addon.id);
            return (
              <label
                key={addon.id}
                className="flex items-start justify-between gap-2 text-[11px] text-slate-700 cursor-pointer"
              >
                <span className="flex items-start gap-1.5">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleAddOn(addon.id)}
                    className="mt-0.5 accent-[#0e4b5d] cursor-pointer"
                  />
                  <span>{addon.name}</span>
                </span>
                <span className="font-bold text-[#0e4b5d] shrink-0">
                  +{formatPrice(addon.price)}
                </span>
              </label>
            );
          })}
        </div>
      )}

      {/* 8. Primary Action Buttons: Direct Checkout (allowed items only) + Request for Quotation (all items) */}
      <div className="space-y-2 pt-1">
        {canCheckout ? (
          <>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onPrimaryAction(buildPayload())}
                title="Add to Cart"
                aria-label="Add to Cart"
                className="w-11 h-11 shrink-0 rounded-none bg-[#0e4b5d] hover:bg-neutral-950 text-white text-base font-bold cursor-pointer border-0 transition-colors flex items-center justify-center"
                style={
                  promoHighlight
                    ? { backgroundColor: promoHighlight.color, color: promoTextColor }
                    : undefined
                }
              >
                <FiShoppingCart />
              </button>
              <button
                type="button"
                onClick={() =>
                  onBuyNowAction
                    ? onBuyNowAction(buildPayload())
                    : onPrimaryAction(buildPayload())
                }
                className="flex-1 h-11 px-4 rounded-none bg-neutral-950 hover:bg-[#0e4b5d] text-white text-[11px] font-extrabold uppercase tracking-[0.16em] cursor-pointer border-0 transition-colors"
              >
                BUY NOW
              </button>
            </div>
            <button
              type="button"
              onClick={onOpenQuoteModal}
              className="w-full h-10 px-4 rounded-none bg-white hover:bg-neutral-950 text-neutral-950 hover:text-white border border-neutral-900 text-[11px] font-extrabold uppercase tracking-[0.14em] cursor-pointer transition-colors flex items-center justify-center gap-1.5"
            >
              <FiFileText />
              <span>REQUEST QUOTE</span>
            </button>
          </>
        ) : (
          <>
            <div className="px-3 py-2 rounded-none bg-amber-50 border border-amber-200 text-[11px] font-semibold text-amber-900">
              Quotation request only.
            </div>
            <button
              type="button"
              onClick={onOpenQuoteModal}
              className="w-full h-11 px-4 rounded-none bg-neutral-950 hover:bg-[#0e4b5d] text-white text-[11px] font-extrabold uppercase tracking-[0.16em] cursor-pointer border-0 transition-colors flex items-center justify-center gap-1.5"
              style={
                promoHighlight
                  ? { backgroundColor: promoHighlight.color, color: promoTextColor }
                  : undefined
              }
            >
              <FiFileText />
              <span>REQUEST QUOTE</span>
            </button>
          </>
        )}
      </div>

      {/* 9. Ships From / Sold By / Returns Mini Table */}
      <div className="text-[11px] text-slate-600 space-y-1 pt-2 border-t border-slate-100">
        <div className="grid grid-cols-3 gap-1">
          <span className="text-slate-400">Ships from</span>
          <span className="col-span-2 text-slate-800 font-medium">Perry Matilda</span>
        </div>
        <div className="grid grid-cols-3 gap-1">
          <span className="text-slate-400">Sold by</span>
          <span className="col-span-2 text-[#0e4b5d] font-medium truncate">{product.brand}</span>
        </div>
        <div className="grid grid-cols-3 gap-1">
          <span className="text-slate-400">Returns</span>
          <span className="col-span-2 text-slate-800">{product.returnPolicyDays}-day easy returns</span>
        </div>
        <div className="grid grid-cols-3 gap-1">
          <span className="text-slate-400">Payment</span>
          <span className="col-span-2 text-slate-800 inline-flex items-center gap-1">
            <FiLock className="text-[10px]" /> Secure transaction
          </span>
        </div>
      </div>

      {/* 10. Gift Box & Free Gift Perks */}
      <div className="pt-2 border-t border-slate-200 space-y-2">
        <label className="flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
          <input
            type="checkbox"
            checked={includeGiftBox}
            onChange={(e) => setIncludeGiftBox(e.target.checked)}
            className="accent-[#0e4b5d] cursor-pointer"
          />
          <FiGift className="text-blue-600 shrink-0" />
          <span>Add a gift box &amp; gift message</span>
        </label>

        {includeGiftBox && (
          <input
            type="text"
            value={giftMessage}
            onChange={(e) => setGiftMessage(e.target.value)}
            placeholder="Write a short gift note..."
            className="w-full px-2.5 py-1.5 rounded-lg border border-blue-200 bg-blue-50/40 text-xs text-slate-800 focus:outline-none focus:border-[#0e4b5d]"
          />
        )}

        {product.giftOffer?.enabled && (
          <div className="p-2.5 rounded-xl bg-gradient-to-r from-blue-50 to-teal-50 border border-blue-200 flex items-center gap-2.5 text-xs">
            <BlueGiftBoxBadge color="#2563eb" title="Free gift offer" />
            <div className="min-w-0">
              <div className="font-extrabold text-blue-950 truncate">
                {product.giftOffer.title || "Free Gift Included"}
              </div>
              <div className="text-[11px] text-blue-800 truncate">
                {product.giftOffer.giftItemName}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 11. Wholesale Summary Link */}
      {product.wholesale?.enabled && (
        <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-[11px] text-slate-700 space-y-1">
          <div className="font-bold text-[#0e4b5d] inline-flex items-center gap-1">
            <FiLayers /> Bulk Order Pricing (Min {product.wholesale.moq} pcs)
          </div>
          <div className="flex flex-wrap gap-x-3 gap-y-0.5">
            {product.wholesale.tiers.slice(0, 2).map((t, i) => (
              <span key={i}>
                {t.maxQty ? `${t.minQty}–${t.maxQty}` : `${t.minQty}+`}:{" "}
                <strong>{formatPrice(t.unitPrice)}</strong>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* 12. Free Delivery Check + Add to List */}
      <div className="pt-2 border-t border-slate-200 space-y-2">
        <div className="text-[11px] text-slate-600 flex items-center gap-1.5">
          <FiTruck className="text-[#0e4b5d] shrink-0" />
          <span>
            {totalPriceUsd >= (product.freeDeliveryThresholdUsd || 100) ? (
              <span className="text-emerald-700 font-bold inline-flex items-center gap-1">
                <FiCheck /> Qualifies for Free White-Glove Setup
              </span>
            ) : (
              <span>
                Add{" "}
                <strong>
                  {formatPrice((product.freeDeliveryThresholdUsd || 100) - totalPriceUsd)}
                </strong>{" "}
                more for Free Setup
              </span>
            )}
          </span>
        </div>

        <button
          type="button"
          onClick={() => toggleWishlist(product.id)}
          className={`w-full h-10 px-3 rounded-none border text-[11px] font-extrabold uppercase tracking-[0.14em] cursor-pointer transition-colors flex items-center justify-center gap-1.5 ${
            inWish
              ? "bg-rose-50 border-rose-400 text-rose-700"
              : "bg-white hover:bg-neutral-950 hover:text-white border-neutral-300 text-neutral-900"
          }`}
        >
          <FiHeart className={inWish ? "fill-rose-500 text-rose-500" : ""} />
          <span>{inWish ? "SAVED" : "SAVE TO LIST"}</span>
        </button>
      </div>
    </aside>
  );
}
