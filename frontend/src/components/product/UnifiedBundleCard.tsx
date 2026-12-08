import React, { useState } from "react";
import { FiPackage, FiShoppingBag } from "react-icons/fi";
import type { UnifiedProduct } from "../../../../shared/unifiedProductTypes";
import { useFurniture } from "../../Context/useFurniture";

interface UnifiedBundleCardProps {
  product: UnifiedProduct;
  onAddBundleToCart: (bundle: UnifiedProduct["bundleOffer"]) => void;
}

export default function UnifiedBundleCard({
  product,
  onAddBundleToCart,
}: UnifiedBundleCardProps) {
  const { formatPrice } = useFurniture();
  const bundle = product.bundleOffer;

  const [selectedItems, setSelectedItems] = useState<string[]>(
    bundle?.includedItems || []
  );

  if (!bundle || !bundle.enabled) return null;

  const toggleItem = (item: string) => {
    setSelectedItems((prev) =>
      prev.includes(item) ? prev.filter((i) => i !== item) : [...prev, item]
    );
  };

  const allSelected = selectedItems.length === bundle.includedItems.length;
  const savingsUsd = bundle.originalBundlePrice - bundle.bundlePrice;
  const savingsPercent = Math.round((savingsUsd / bundle.originalBundlePrice) * 100);

  return (
    <div className="w-full p-6 sm:p-7 rounded-3xl bg-gradient-to-br from-slate-50 via-teal-50/30 to-slate-50 border border-slate-200/90 shadow-xs flex flex-col gap-5">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-2xl bg-[#0e4b5d] text-white flex items-center justify-center text-lg shadow-xs">
            <FiPackage />
          </div>
          <div>
            <span className="text-[11px] font-bold text-[#0e4b5d] uppercase tracking-wider">
              {bundle.badgeText || "Frequently Bought Together"}
            </span>
            <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
              {bundle.title}
            </h3>
          </div>
        </div>

        {savingsPercent > 0 && (
          <span className="px-3 py-1 text-xs font-black bg-rose-600 text-white rounded-xl shadow-xs">
            SAVE {savingsPercent}% ON THE SUITE
          </span>
        )}
      </div>

      {bundle.conditionDescription && (
        <p className="text-xs text-slate-600 leading-relaxed">
          {bundle.conditionDescription}
        </p>
      )}

      {/* Checkbox list of items in the bundle */}
      <div className="flex flex-col gap-2.5">
        {bundle.includedItems.map((item, idx) => {
          const isChecked = selectedItems.includes(item);
          return (
            <label
              key={idx}
              className={`flex items-center justify-between p-3.5 rounded-2xl border transition-all cursor-pointer ${
                isChecked
                  ? "bg-white border-teal-300 shadow-2xs"
                  : "bg-slate-100/60 border-slate-200 text-slate-400"
              }`}
            >
              <div className="flex items-center gap-3">
                <input
                  type="checkbox"
                  checked={isChecked}
                  onChange={() => toggleItem(item)}
                  className="w-4 h-4 accent-[#0e4b5d] rounded-md cursor-pointer"
                />
                <span className="text-xs sm:text-sm font-bold text-slate-900">
                  {item}
                </span>
              </div>

              {idx === 0 && (
                <span className="text-[10px] font-bold text-slate-400 uppercase">
                  Main Item
                </span>
              )}
            </label>
          );
        })}
      </div>

      {/* Bundle Pricing and Purchase CTA */}
      <div className="flex items-center justify-between gap-4 pt-3 border-t border-slate-200 flex-wrap">
        <div className="flex items-baseline gap-2.5">
          <span className="text-2xl sm:text-3xl font-black text-[#0e4b5d]">
            {formatPrice(bundle.bundlePrice)}
          </span>
          <span className="text-base font-bold text-slate-400 line-through">
            {formatPrice(bundle.originalBundlePrice)}
          </span>
          <span className="text-xs font-bold text-emerald-700">
            (You save {formatPrice(savingsUsd)})
          </span>
        </div>

        <button
          type="button"
          onClick={() => onAddBundleToCart(bundle)}
          disabled={!allSelected}
          className={`py-3 px-6 rounded-2xl text-xs sm:text-sm font-extrabold shadow-md transition-all cursor-pointer flex items-center gap-2 ${
            allSelected
              ? "bg-[#0e4b5d] hover:bg-[#093542] text-white active:scale-98"
              : "bg-slate-200 text-slate-400 cursor-not-allowed"
          }`}
        >
          <FiShoppingBag className="text-base" />
          <span>Add Complete Suite to Bag</span>
        </button>
      </div>
    </div>
  );
}
