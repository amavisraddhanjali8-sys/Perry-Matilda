import React, { useState } from "react";
import { FiCheck, FiTruck } from "react-icons/fi";
import type { UnifiedProduct } from "../../../../shared/unifiedProductTypes";
import { useFurniture } from "../../Context/useFurniture";

interface UnifiedDeliveryEstimatorProps {
  product: UnifiedProduct;
}

const REGION_PRESETS = [
  { name: "Colombo 01–15 (Central)", days: 1, fee: 0, label: "Next-Day Delivery" },
  { name: "Greater Colombo & Gampaha", days: 2, fee: 0, label: "48-Hour Delivery" },
  { name: "Kandy & Central Province", days: 3, fee: 10, label: "3 Days Delivery" },
  { name: "Galle & Southern Coast", days: 3, fee: 10, label: "3 Days Delivery" },
  { name: "Kurunegala & North Western", days: 4, fee: 15, label: "4 Days Delivery" },
  { name: "Jaffna & Northern Province", days: 5, fee: 20, label: "5 Days Delivery" },
];

export default function UnifiedDeliveryEstimator({ product }: UnifiedDeliveryEstimatorProps) {
  const { formatPrice } = useFurniture();
  const [selectedRegionIdx, setSelectedRegionIdx] = useState(0);

  const activeRegion = REGION_PRESETS[selectedRegionIdx];

  // Estimated delivery date string
  const deliveryDate = new Date();
  deliveryDate.setDate(deliveryDate.getDate() + activeRegion.days + (product.handlingTimeDays || 1));
  const dateFormatted = deliveryDate.toLocaleDateString("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
  });

  return (
    <div className="w-full p-6 sm:p-7 rounded-3xl bg-white border border-slate-200/90 shadow-xs flex flex-col gap-5">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-2xl bg-teal-50 text-[#0e4b5d] flex items-center justify-center text-lg">
            <FiTruck />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
              Islandwide Delivery &amp; Fulfilment Estimator
            </h3>
            <p className="text-xs text-slate-500">
              Check delivery speed, white-glove setup, and doorway dimensions for your area.
            </p>
          </div>
        </div>

        {product.whiteGloveAvailable && (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-teal-50 text-teal-900 text-xs font-bold border border-teal-200">
            <FiCheck className="text-teal-700" />
            <span>White-Glove Placement Included</span>
          </span>
        )}
      </div>

      {/* Region Selector Pills */}
      <div className="flex flex-col gap-2">
        <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
          Select Delivery Region / Postal Zone:
        </label>
        <div className="flex items-center gap-2 flex-wrap">
          {REGION_PRESETS.map((region, idx) => {
            const isSelected = selectedRegionIdx === idx;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => setSelectedRegionIdx(idx)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                  isSelected
                    ? "bg-[#0e4b5d] text-white border-[#0e4b5d] shadow-xs"
                    : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                }`}
              >
                {region.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* Calculation Outcome Result */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs">
        <div className="flex flex-col">
          <span className="text-slate-400 font-bold uppercase text-[10px]">
            Estimated Arrival Date
          </span>
          <span className="text-sm font-extrabold text-slate-900 mt-1">
            {dateFormatted}
          </span>
          <span className="text-slate-500 mt-0.5">
            ({activeRegion.days + (product.handlingTimeDays || 1)} business days)
          </span>
        </div>

        <div className="flex flex-col">
          <span className="text-slate-400 font-bold uppercase text-[10px]">
            Logistics &amp; Delivery Fee
          </span>
          <span className="text-sm font-extrabold text-emerald-700 mt-1">
            {activeRegion.fee === 0 ? "FREE (Complimentary)" : formatPrice(activeRegion.fee)}
          </span>
          <span className="text-slate-500 mt-0.5">Includes transit insurance</span>
        </div>

        <div className="flex flex-col">
          <span className="text-slate-400 font-bold uppercase text-[10px]">
            Doorway Clearance
          </span>
          <span className="text-sm font-extrabold text-[#0e4b5d] mt-1">
            {product.packageSpecs?.doorwayAccessMin || "Standard Doorway Clears"}
          </span>
          <span className="text-slate-500 mt-0.5">Pre-delivery checklist available</span>
        </div>
      </div>
    </div>
  );
}
