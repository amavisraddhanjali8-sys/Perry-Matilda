import React from "react";
import { FiShoppingBag } from "react-icons/fi";
import type { UnifiedProduct, UnifiedProductVariant } from "../../../../shared/unifiedProductTypes";
import { useFurniture } from "../../Context/useFurniture";

interface UnifiedMobileActionBarProps {
  product: UnifiedProduct;
  selectedVariant: UnifiedProductVariant;
  totalPriceUsd: number;
  onPrimaryAction: () => void;
  onOpenQuoteModal: () => void;
}

export default function UnifiedMobileActionBar({
  product,
  selectedVariant,
  totalPriceUsd,
  onPrimaryAction,
  onOpenQuoteModal,
}: UnifiedMobileActionBarProps) {
  const { formatPrice } = useFurniture();

  const isQuoteOnly = product.primaryAction === "REQUEST_QUOTE";

  return (
    <div className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 px-4 py-3 shadow-lg flex items-center justify-between gap-3 max-h-[14vh]">
      <div className="flex flex-col min-w-0">
        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider truncate">
          {selectedVariant.colorName || selectedVariant.name}
        </span>
        <div className="flex items-baseline gap-1.5">
          <span className="text-lg font-black text-[#0e4b5d]">
            {isQuoteOnly ? "Custom Quote" : formatPrice(totalPriceUsd)}
          </span>
          {selectedVariant.stock > 0 && !isQuoteOnly && (
            <span className="text-[10px] text-emerald-700 font-bold">In Stock</span>
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={isQuoteOnly ? onOpenQuoteModal : onPrimaryAction}
        className="px-5 py-2.5 rounded-2xl bg-[#0e4b5d] active:bg-[#093542] text-white text-xs font-extrabold shadow-md flex items-center gap-2 shrink-0 cursor-pointer"
      >
        <FiShoppingBag className="text-sm" />
        <span>{isQuoteOnly ? "Get Quote" : "Add to Bag"}</span>
      </button>
    </div>
  );
}
