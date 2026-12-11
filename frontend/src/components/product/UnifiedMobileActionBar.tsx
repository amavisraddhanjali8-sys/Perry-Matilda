import { FiFileText, FiShoppingCart } from "react-icons/fi";
import {
  canProductDirectCheckout,
  type UnifiedProduct,
  type UnifiedProductVariant,
} from "../../../../shared/unifiedProductTypes";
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

  const canCheckout = canProductDirectCheckout(product);

  return (
    <div className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 px-4 py-3 shadow-lg flex items-center justify-between gap-2 max-h-[14vh]">
      <div className="flex flex-col min-w-0">
        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider truncate">
          {selectedVariant.colorName || selectedVariant.name}
        </span>
        <div className="flex items-baseline gap-1.5">
          <span className="text-lg font-black text-[#0e4b5d]">
            {formatPrice(totalPriceUsd)}
          </span>
          {!canCheckout ? (
            <span className="text-[10px] text-amber-700 font-bold">Quote Only</span>
          ) : selectedVariant.stock > 0 ? (
            <span className="text-[10px] text-emerald-700 font-bold">In Stock</span>
          ) : null}
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onOpenQuoteModal}
          className={`px-3.5 py-2.5 rounded-2xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer ${
            canCheckout
              ? "border border-[#0e4b5d]/35 bg-white text-[#0e4b5d]"
              : "bg-[#0e4b5d] text-white shadow-md border-0"
          }`}
        >
          <FiFileText className="text-sm" />
          <span>Quote</span>
        </button>

        {canCheckout && (
          <button
            type="button"
            onClick={onPrimaryAction}
            title="Add to Cart"
            aria-label="Add to Cart"
            className="w-10 h-10 rounded-2xl bg-[#00A88F] active:bg-[#0e4b5d] text-white text-base font-extrabold shadow-md flex items-center justify-center cursor-pointer border-0"
          >
            <FiShoppingCart />
          </button>
        )}
      </div>
    </div>
  );
}
