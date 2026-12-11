import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { FiCheck, FiGift, FiPackage, FiPlus, FiShoppingBag } from "react-icons/fi";
import type { UnifiedProduct } from "../../../../shared/unifiedProductTypes";
import { resolveRelatedUnifiedProducts } from "../../../../shared/unifiedProductTypes";
import { useFurniture } from "../../Context/useFurniture";
import { BlueGiftBoxBadge, GreenParcelBoxBadge } from "../ProductCardBadges";

interface UnifiedBundleCardProps {
  product: UnifiedProduct;
  allProducts?: UnifiedProduct[];
  onAddBundleToCart: (bundle: UnifiedProduct["bundleOffer"]) => void;
  onQuickAddProduct?: (product: UnifiedProduct) => void;
}

export default function UnifiedBundleCard({
  product,
  allProducts = [],
  onAddBundleToCart,
  onQuickAddProduct,
}: UnifiedBundleCardProps) {
  const { formatPrice, resolveProductPricing } = useFurniture();
  const bundle = product.bundleOffer;

  // Linked FBT visual items (+ layout)
  const fbtItems = useMemo(() => {
    const linked = resolveRelatedUnifiedProducts(product, allProducts, "fbt", 2);
    return [product, ...linked];
  }, [product, allProducts]);

  const [checkedFbtIds, setCheckedFbtIds] = useState<string[]>(() => fbtItems.map((i) => i.id));
  const [selectedItems, setSelectedItems] = useState<string[]>(bundle?.includedItems || []);

  useEffect(() => {
    setCheckedFbtIds(fbtItems.map((i) => i.id));
  }, [fbtItems]);

  useEffect(() => {
    setSelectedItems(bundle?.includedItems || []);
  }, [bundle]);

  const fbtTotalUsd = useMemo(() => {
    return fbtItems
      .filter((item) => checkedFbtIds.includes(item.id))
      .reduce(
        (sum, item) =>
          sum +
          resolveProductPricing({
            basePriceUsd: item.price,
            baseComparePriceUsd: item.comparePrice,
            defaultShippingUsd: item.shippingCostUsd ?? 12,
            defaultDays: item.deliveryDays,
            locationRules: item.locationPrices,
          }).priceUsd,
        0
      );
  }, [fbtItems, checkedFbtIds, resolveProductPricing]);

  const toggleFbtId = (id: string) => {
    setCheckedFbtIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleAddFbtSelected = () => {
    const chosen = fbtItems.filter((item) => checkedFbtIds.includes(item.id));
    if (chosen.length === 0) return;
    chosen.forEach((item) => {
      onQuickAddProduct?.(item);
    });
  };

  const toggleItem = (item: string) => {
    setSelectedItems((prev) =>
      prev.includes(item) ? prev.filter((i) => i !== item) : [...prev, item]
    );
  };

  const showFbtVisualRow = fbtItems.length > 1;
  const showBundlePackage = Boolean(bundle && bundle.enabled);

  if (!showFbtVisualRow && !showBundlePackage) return null;

  const bundleResolved = bundle
    ? resolveProductPricing({
        basePriceUsd: bundle.bundlePrice,
        baseComparePriceUsd: bundle.originalBundlePrice,
        defaultShippingUsd: 0,
        defaultDays: product.deliveryDays,
      })
    : null;

  const originalBundlePriceUsd = bundleResolved?.comparePriceUsd || bundle?.originalBundlePrice || 0;
  const bundlePriceUsd = bundleResolved?.priceUsd || bundle?.bundlePrice || 0;
  const savingsUsd = Math.max(0, originalBundlePriceUsd - bundlePriceUsd);
  const savingsPercent =
    originalBundlePriceUsd > 0 ? Math.round((savingsUsd / originalBundlePriceUsd) * 100) : 0;

  return (
    <div className="w-full space-y-6">
      {/* 1. Visual "Frequently bought together" + Row */}
      {showFbtVisualRow && (
        <div className="w-full py-5 border-t border-b border-slate-200">
          <div className="flex items-center justify-between gap-2 mb-4 flex-wrap">
            <h3 className="text-base sm:text-lg font-extrabold text-slate-900 m-0">
              Frequently bought together
            </h3>
            <span className="text-xs font-semibold text-[#0e4b5d]">
              Pick items to add together
            </span>
          </div>

          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            {/* + Items Strip */}
            <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
              {fbtItems.map((item, idx) => {
                const isChecked = checkedFbtIds.includes(item.id);
                const resolved = resolveProductPricing({
                  basePriceUsd: item.price,
                  baseComparePriceUsd: item.comparePrice,
                  defaultShippingUsd: item.shippingCostUsd ?? 12,
                  defaultDays: item.deliveryDays,
                  locationRules: item.locationPrices,
                });

                return (
                  <div key={item.id} className="flex items-center gap-2 sm:gap-3">
                    {idx > 0 && (
                      <span className="w-6 h-6 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center text-xs font-bold shrink-0">
                        <FiPlus />
                      </span>
                    )}
                    <div
                      className={`w-36 sm:w-44 flex flex-col gap-1.5 transition-opacity ${
                        isChecked ? "opacity-100" : "opacity-45"
                      }`}
                    >
                      <div className="relative aspect-square w-full overflow-hidden rounded-lg bg-slate-50 border border-slate-200/80">
                        <Link to={`/products/${item.slug || item.id}`} className="block w-full h-full">
                          <img
                            src={item.coverImage}
                            alt={item.title}
                            className="w-full h-full object-cover"
                            referrerPolicy="no-referrer"
                          />
                        </Link>
                        <button
                          type="button"
                          onClick={() => toggleFbtId(item.id)}
                          aria-label={`Select ${item.title}`}
                          className={`absolute top-2 left-2 w-5 h-5 rounded flex items-center justify-center text-[11px] cursor-pointer border ${
                            isChecked
                              ? "bg-[#0e4b5d] text-white border-[#0e4b5d]"
                              : "bg-white text-transparent border-slate-300"
                          }`}
                        >
                          <FiCheck />
                        </button>
                      </div>
                      <Link
                        to={`/products/${item.slug || item.id}`}
                        className="text-xs font-semibold text-[#0e4b5d] hover:underline no-underline line-clamp-2 leading-snug"
                      >
                        {idx === 0 ? `This item: ${item.title}` : item.title}
                      </Link>
                      <span className="text-xs font-extrabold text-slate-900">
                        {formatPrice(resolved.priceUsd)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Total Summary Action */}
            <div className="lg:w-64 shrink-0 p-4 rounded-xl bg-slate-50/90 border border-slate-200 flex flex-col gap-2.5">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-semibold text-slate-600">
                  Total price ({checkedFbtIds.length} items):
                </span>
                <span className="text-lg font-black text-[#0e4b5d]">
                  {formatPrice(fbtTotalUsd)}
                </span>
              </div>
              <button
                type="button"
                disabled={checkedFbtIds.length === 0}
                onClick={handleAddFbtSelected}
                className="w-full py-2.5 px-4 rounded-full bg-[#0e4b5d] hover:bg-[#093542] disabled:bg-slate-300 text-white text-xs font-bold cursor-pointer transition-colors flex items-center justify-center gap-1.5 border-0"
              >
                <FiShoppingBag />
                <span>Add selected to Cart</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2. Animated Bundle Package & Gift Card */}
      {showBundlePackage && bundle && (
        <div className="relative w-full p-5 sm:p-6 rounded-2xl bg-gradient-to-br from-teal-50/50 via-white to-emerald-50/40 border border-teal-200/90 shadow-xs flex flex-col gap-4 overflow-hidden">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-3">
              <GreenParcelBoxBadge color="#00A88F" title="Bundle Package Deal" />
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-extrabold text-[#0e4b5d] uppercase tracking-wider inline-flex items-center gap-1">
                    <FiPackage className="text-xs" />
                    <span>{bundle.badgeText || "Bundle Deal"}</span>
                  </span>
                  {savingsPercent > 0 && (
                    <span className="px-2 py-0.5 text-[10px] font-black bg-[#c85a32] text-white rounded-md animate-pulse">
                      SAVE {savingsPercent}%
                    </span>
                  )}
                </div>
                <h3 className="text-base sm:text-lg font-extrabold text-slate-900 m-0">
                  {bundle.title}
                </h3>
              </div>
            </div>

            {product.giftOffer?.enabled && (
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-blue-50 border border-blue-200 text-xs font-bold text-blue-900">
                <BlueGiftBoxBadge color="#2563eb" title="Free gift included with bundle" />
                <div className="flex flex-col leading-tight">
                  <span className="text-[10px] uppercase text-blue-600">Free Gift Included</span>
                  <span>{product.giftOffer.giftItemName}</span>
                </div>
              </div>
            )}
          </div>

          {bundle.conditionDescription && (
            <p className="text-xs text-slate-600 m-0 leading-relaxed">
              {bundle.conditionDescription}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {bundle.includedItems.map((item, idx) => {
              const isChecked = selectedItems.includes(item);
              return (
                <label
                  key={idx}
                  className={`flex items-center justify-between p-3 rounded-xl border transition-all cursor-pointer ${
                    isChecked
                      ? "bg-white border-teal-300 shadow-2xs"
                      : "bg-slate-100/60 border-slate-200 text-slate-400"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => toggleItem(item)}
                      className="w-4 h-4 accent-[#0e4b5d] cursor-pointer shrink-0"
                    />
                    <span className="text-xs font-bold text-slate-900 truncate">{item}</span>
                  </div>
                  {idx === 0 && (
                    <span className="text-[10px] font-bold text-teal-700 uppercase shrink-0 ml-1">
                      Main
                    </span>
                  )}
                </label>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-4 pt-3 border-t border-teal-200/70 flex-wrap">
            <div className="flex items-baseline gap-2.5">
              <span className="text-2xl font-black text-[#0e4b5d]">
                {formatPrice(bundlePriceUsd)}
              </span>
              {originalBundlePriceUsd > bundlePriceUsd && (
                <span className="text-sm font-bold text-slate-400 line-through">
                  {formatPrice(originalBundlePriceUsd)}
                </span>
              )}
              {savingsUsd > 0 && (
                <span className="text-xs font-bold text-emerald-700 inline-flex items-center gap-1">
                  <FiGift /> Save {formatPrice(savingsUsd)}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => onAddBundleToCart(bundle)}
              disabled={selectedItems.length < bundle.includedItems.length}
              className={`py-2.5 px-6 rounded-full text-xs sm:text-sm font-extrabold shadow-sm transition-all cursor-pointer flex items-center gap-2 border-0 ${
                selectedItems.length === bundle.includedItems.length
                  ? "bg-[#0e4b5d] hover:bg-[#093542] text-white"
                  : "bg-slate-200 text-slate-400 cursor-not-allowed"
              }`}
            >
              <FiShoppingBag className="text-sm" />
              <span>Add Complete Bundle</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
