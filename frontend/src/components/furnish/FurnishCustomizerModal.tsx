import { useState, useEffect } from "react";
import {
  FiX,
  FiSliders,
  FiCheck,
  FiShoppingBag,
  FiMaximize2,
  FiLayers,
  FiShield,
} from "react-icons/fi";
import { useFurniture } from "../../Context/useFurniture";
import type { FurnitureProduct } from "../../data/furnitureCatalog";
import type {
  CustomizationOptionGroup,
  ProductCustomizationPayload,
} from "../../../../shared/commercePlatformHelpers";
import { DEFAULT_CUSTOMIZATION_OPTION_GROUPS } from "../../../../shared/commercePlatformHelpers";

interface FurnishCustomizerModalProps {
  product: FurnitureProduct | null;
  onClose: () => void;
}

export default function FurnishCustomizerModal({
  product,
  onClose,
}: FurnishCustomizerModalProps) {
  const { addToCart, formatPrice } = useFurniture();

  const [optionGroups, setOptionGroups] = useState<CustomizationOptionGroup[]>(
    DEFAULT_CUSTOMIZATION_OPTION_GROUPS
  );

  // Selected customization state
  const [selectedFinish, setSelectedFinish] = useState(
    DEFAULT_CUSTOMIZATION_OPTION_GROUPS.find((g) => g.category === "WOOD_FINISH")?.options[0]
  );
  const [selectedFabric, setSelectedFabric] = useState(
    DEFAULT_CUSTOMIZATION_OPTION_GROUPS.find((g) => g.category === "FABRIC")?.options[0]
  );
  const [selectedHardware, setSelectedHardware] = useState(
    DEFAULT_CUSTOMIZATION_OPTION_GROUPS.find((g) => g.category === "HARDWARE")?.options[0]
  );
  const [selectedDimension, setSelectedDimension] = useState(
    DEFAULT_CUSTOMIZATION_OPTION_GROUPS.find((g) => g.category === "DIMENSIONS")?.options[0]
  );
  const [customNotes, setCustomNotes] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);

  // Fetch live options from backend if available
  useEffect(() => {
    let isMounted = true;
    async function fetchOptions() {
      try {
        const res = await fetch("/api/customization/options");
        if (res.ok) {
          const data = await res.json();
          if (isMounted && Array.isArray(data.groups) && data.groups.length > 0) {
            setOptionGroups(data.groups);
            const finishes = data.groups.find((g: CustomizationOptionGroup) => g.category === "WOOD_FINISH");
            if (finishes?.options[0]) setSelectedFinish(finishes.options[0]);
            const fabrics = data.groups.find((g: CustomizationOptionGroup) => g.category === "FABRIC");
            if (fabrics?.options[0]) setSelectedFabric(fabrics.options[0]);
            const hardwares = data.groups.find((g: CustomizationOptionGroup) => g.category === "HARDWARE");
            if (hardwares?.options[0]) setSelectedHardware(hardwares.options[0]);
            const dimensions = data.groups.find((g: CustomizationOptionGroup) => g.category === "DIMENSIONS");
            if (dimensions?.options[0]) setSelectedDimension(dimensions.options[0]);
          }
        }
      } catch {
        // Fallback already pre-set
      }
    }
    fetchOptions();
    return () => {
      isMounted = false;
    };
  }, []);

  if (!product) return null;

  const basePrice = product.price;
  const finishDelta = selectedFinish?.priceDelta || 0;
  const fabricDelta = selectedFabric?.priceDelta || 0;
  const hardwareDelta = selectedHardware?.priceDelta || 0;
  const dimensionDelta = selectedDimension?.priceDelta || 0;
  const totalDelta = finishDelta + fabricDelta + hardwareDelta + dimensionDelta;
  const unitPrice = basePrice + totalDelta;
  const totalPrice = unitPrice * quantity;

  // Advance deposit estimations
  const deposit50 = totalPrice * 0.5;
  const deposit30 = totalPrice * 0.3;

  const handleAddCustomToCart = () => {
    const payload: ProductCustomizationPayload = {
      finishId: selectedFinish?.id,
      finishName: selectedFinish?.name,
      finishPriceDelta: finishDelta,
      fabricId: selectedFabric?.id,
      fabricName: selectedFabric?.name,
      fabricPriceDelta: fabricDelta,
      hardwareId: selectedHardware?.id,
      hardwareName: selectedHardware?.name,
      hardwarePriceDelta: hardwareDelta,
      dimensionOptionId: selectedDimension?.id,
      dimensionLabel: selectedDimension?.name,
      dimensionPriceDelta: dimensionDelta,
      customNotes: customNotes.trim() || undefined,
      totalCustomizationDelta: totalDelta,
    };

    const colorName = `${selectedFinish?.name || "Bespoke"} / ${selectedFabric?.name || "Standard"}`;
    addToCart(product, quantity, colorName, payload);
    setAdded(true);
    setTimeout(() => {
      setAdded(false);
      onClose();
    }, 1200);
  };

  const woodGroup = optionGroups.find((g) => g.category === "WOOD_FINISH");
  const fabricGroup = optionGroups.find((g) => g.category === "FABRIC");
  const hardwareGroup = optionGroups.find((g) => g.category === "HARDWARE");
  const dimGroup = optionGroups.find((g) => g.category === "DIMENSIONS");

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl bg-white rounded-xl sm:rounded-2xl overflow-hidden shadow-2xl flex flex-col md:flex-row max-h-[92vh] border border-slate-100"
      >
        {/* Left Column: Product Visual Showcase & Spec Summary */}
        <div className="w-full md:w-5/12 bg-slate-900 text-white p-6 sm:p-8 flex flex-col justify-between relative overflow-hidden">
          {/* Subtle background glow */}
          <div className="absolute top-0 right-0 w-64 h-64 bg-[#0e4b5d]/30 rounded-full blur-3xl -z-0 pointer-events-none" />

          <div className="relative z-10">
            <div className="flex items-center justify-between mb-4">
              <span className="text-[11px] font-bold text-teal-400 uppercase tracking-widest bg-teal-950/80 px-2.5 py-1 rounded-md border border-teal-800/60">
                Bespoke Atelier Studio
              </span>
              <button
                type="button"
                onClick={onClose}
                className="md:hidden w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center"
                aria-label="Close"
              >
                <FiX />
              </button>
            </div>

            <h2 className="text-2xl font-black tracking-tight text-white">
              {product.name}
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Custom fabrication by {product.designer}
            </p>

            {/* Product Image Stage */}
            <div className="relative aspect-4/3 rounded-2xl bg-gradient-to-b from-slate-800 to-slate-950/80 p-4 mt-5 mb-5 flex items-center justify-center border border-slate-800 shadow-inner">
              <img
                src={product.image}
                alt={product.name}
                className="w-full h-full object-contain drop-shadow-2xl transition-transform hover:scale-105 duration-300"
              />
              <span className="absolute bottom-3 right-3 text-[10px] text-slate-400 bg-slate-900/80 px-2 py-0.5 rounded-md border border-slate-700">
                Studio Specimen
              </span>
            </div>

            {/* Selected Spec Matrix */}
            <div className="space-y-2 text-xs bg-slate-800/60 p-4 rounded-xl border border-slate-700/60">
              <div className="flex items-center justify-between text-slate-300">
                <span className="text-slate-400 flex items-center gap-1.5">
                  <FiLayers className="text-teal-400" /> Wood Finish:
                </span>
                <span className="font-semibold text-white">
                  {selectedFinish?.name}
                  {finishDelta > 0 && ` (+${formatPrice(finishDelta)})`}
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-300">
                <span className="text-slate-400 flex items-center gap-1.5">
                  <FiSliders className="text-teal-400" /> Fabric / Upholstery:
                </span>
                <span className="font-semibold text-white">
                  {selectedFabric?.name}
                  {fabricDelta > 0 && ` (+${formatPrice(fabricDelta)})`}
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-300">
                <span className="text-slate-400 flex items-center gap-1.5">
                  <FiShield className="text-teal-400" /> Hardware Trim:
                </span>
                <span className="font-semibold text-white">
                  {selectedHardware?.name}
                  {hardwareDelta > 0 && ` (+${formatPrice(hardwareDelta)})`}
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-300">
                <span className="text-slate-400 flex items-center gap-1.5">
                  <FiMaximize2 className="text-teal-400" /> Dimensions:
                </span>
                <span className="font-semibold text-white">
                  {selectedDimension?.name}
                  {dimensionDelta > 0 && ` (+${formatPrice(dimensionDelta)})`}
                </span>
              </div>
            </div>
          </div>

          {/* Pricing & Advance Deposit Note */}
          <div className="relative z-10 pt-4 mt-4 border-t border-slate-800">
            <div className="flex items-baseline justify-between mb-1">
              <span className="text-xs text-slate-400">Total Custom Price</span>
              <span className="text-2xl font-black text-teal-300 tabular-nums">
                {formatPrice(totalPrice)}
              </span>
            </div>
            <div className="text-[11px] text-slate-400 space-y-0.5">
              <p>• 50% Milestone Advance: <strong className="text-slate-200">{formatPrice(deposit50)}</strong></p>
              <p>• 30% Fabrication Deposit: <strong className="text-slate-200">{formatPrice(deposit30)}</strong></p>
            </div>
          </div>
        </div>

        {/* Right Column: Customization Controls & Option Selectors */}
        <div className="w-full md:w-7/12 p-6 sm:p-8 flex flex-col justify-between overflow-y-auto">
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900">
                  Select Specifications & Materials
                </h3>
                <p className="text-xs text-slate-500">
                  Choose your finishes, fabrics, and custom dimensional profile.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="hidden md:flex w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 items-center justify-center transition-colors cursor-pointer"
                aria-label="Close"
              >
                <FiX className="text-lg" />
              </button>
            </div>

            {/* 1. Wood Finish Options */}
            {woodGroup && (
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                    {woodGroup.name}
                  </label>
                  <span className="text-[11px] text-slate-500">
                    Selected: <strong className="text-slate-800">{selectedFinish?.name}</strong>
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-2 gap-2">
                  {woodGroup.options.map((opt) => {
                    const isSelected = selectedFinish?.id === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setSelectedFinish(opt)}
                        className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                          isSelected
                            ? "border-[#0e4b5d] bg-[#0e4b5d]/5 ring-1 ring-[#0e4b5d]"
                            : "border-slate-200 hover:border-slate-300 bg-white"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-slate-900">{opt.name}</span>
                          {isSelected && <FiCheck className="text-xs text-[#0e4b5d]" />}
                        </div>
                        <div className="mt-1 flex items-center justify-between text-[11px]">
                          <span className="text-slate-500 truncate max-w-[130px]">{opt.description}</span>
                          <span className="font-semibold text-slate-700">
                            {opt.priceDelta === 0 ? "Included" : `+${formatPrice(opt.priceDelta)}`}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 2. Fabric / Upholstery Options */}
            {fabricGroup && (
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                    {fabricGroup.name}
                  </label>
                  <span className="text-[11px] text-slate-500">
                    Selected: <strong className="text-slate-800">{selectedFabric?.name}</strong>
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-2 gap-2">
                  {fabricGroup.options.map((opt) => {
                    const isSelected = selectedFabric?.id === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setSelectedFabric(opt)}
                        className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                          isSelected
                            ? "border-[#0e4b5d] bg-[#0e4b5d]/5 ring-1 ring-[#0e4b5d]"
                            : "border-slate-200 hover:border-slate-300 bg-white"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-slate-900">{opt.name}</span>
                          {isSelected && <FiCheck className="text-xs text-[#0e4b5d]" />}
                        </div>
                        <div className="mt-1 flex items-center justify-between text-[11px]">
                          <span className="text-slate-500 truncate max-w-[130px]">{opt.description}</span>
                          <span className="font-semibold text-slate-700">
                            {opt.priceDelta === 0 ? "Included" : `+${formatPrice(opt.priceDelta)}`}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 3. Hardware & Trim */}
            {hardwareGroup && (
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                    {hardwareGroup.name}
                  </label>
                  <span className="text-[11px] text-slate-500">
                    Selected: <strong className="text-slate-800">{selectedHardware?.name}</strong>
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {hardwareGroup.options.map((opt) => {
                    const isSelected = selectedHardware?.id === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setSelectedHardware(opt)}
                        className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer ${
                          isSelected
                            ? "border-[#0e4b5d] bg-[#0e4b5d]/5 ring-1 ring-[#0e4b5d]"
                            : "border-slate-200 hover:border-slate-300 bg-white"
                        }`}
                      >
                        <span className="block text-xs font-bold text-slate-900">{opt.name}</span>
                        <span className="block text-[10px] text-slate-500 mt-0.5">
                          {opt.priceDelta === 0 ? "Included" : `+${formatPrice(opt.priceDelta)}`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 4. Dimensions & Scale */}
            {dimGroup && (
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                    Dimensions & Scale
                  </label>
                  <span className="text-[11px] text-slate-500">
                    Selected: <strong className="text-slate-800">{selectedDimension?.name}</strong>
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {dimGroup.options.map((opt) => {
                    const isSelected = selectedDimension?.id === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setSelectedDimension(opt)}
                        className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                          isSelected
                            ? "border-[#0e4b5d] bg-[#0e4b5d]/5 ring-1 ring-[#0e4b5d]"
                            : "border-slate-200 hover:border-slate-300 bg-white"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-slate-900">{opt.name}</span>
                          {isSelected && <FiCheck className="text-xs text-[#0e4b5d]" />}
                        </div>
                        <p className="text-[11px] text-slate-500 mt-1 line-clamp-1">{opt.description}</p>
                        <p className="text-[11px] font-semibold text-slate-800 mt-1">
                          {opt.priceDelta === 0 ? "Included" : `+${formatPrice(opt.priceDelta)}`}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Custom Notes */}
            <div>
              <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5">
                Special Architectural / Installation Notes (Optional)
              </label>
              <input
                type="text"
                value={customNotes}
                onChange={(e) => setCustomNotes(e.target.value)}
                placeholder="e.g. Inward recessed base, matching existing mahogany doors..."
                className="w-full text-xs p-3 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0e4b5d] focus:ring-1 focus:ring-[#0e4b5d]"
              />
            </div>
          </div>

          {/* Bottom Bar: Quantity & Action */}
          <div className="pt-6 mt-6 border-t border-slate-100 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-600">Qty:</span>
              <div className="flex items-center border border-slate-200 rounded-lg overflow-hidden">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="px-2.5 py-1 text-slate-600 hover:bg-slate-100 text-xs font-bold"
                >
                  -
                </button>
                <span className="px-3 text-xs font-bold text-slate-900 tabular-nums">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => q + 1)}
                  className="px-2.5 py-1 text-slate-600 hover:bg-slate-100 text-xs font-bold"
                >
                  +
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={handleAddCustomToCart}
              disabled={added}
              className="flex-1 max-w-sm py-3 px-5 rounded-xl bg-[#0e4b5d] hover:bg-[#09323e] text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all cursor-pointer shadow-md active:scale-98"
            >
              {added ? (
                <span className="flex items-center gap-1.5 text-emerald-300">
                  <FiCheck className="text-base" /> Added to Bag!
                </span>
              ) : (
                <>
                  <FiShoppingBag className="text-base" />
                  <span>Add Custom Piece ({formatPrice(totalPrice)})</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
