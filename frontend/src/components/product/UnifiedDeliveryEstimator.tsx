import { useEffect, useState } from "react";
import { FiCheck, FiMapPin, FiTruck } from "react-icons/fi";
import type { UnifiedProduct } from "../../../../shared/unifiedProductTypes";
import { buildDeliveryArrivalLabel } from "../../../../shared/locationPricingHelpers";
import { useFurniture } from "../../Context/useFurniture";

interface UnifiedDeliveryEstimatorProps {
  product: UnifiedProduct;
}

export default function UnifiedDeliveryEstimator({ product }: UnifiedDeliveryEstimatorProps) {
  const {
    formatPrice,
    locationZones,
    customerLocation,
    setManualLocation,
    clearLocationToGeneral,
    resolveProductPricing,
    setIsLocationModalOpen,
  } = useFurniture();

  const [selectedZoneKey, setSelectedZoneKey] = useState<string>(
    customerLocation?.zoneKey || locationZones[0]?.zoneKey || "general"
  );

  useEffect(() => {
    if (customerLocation?.zoneKey) {
      setSelectedZoneKey(customerLocation.zoneKey);
    }
  }, [customerLocation?.zoneKey]);

  const activeZone =
    locationZones.find((z) => z.zoneKey === selectedZoneKey) || locationZones[0];

  const zonePricing = resolveProductPricing({
    basePriceUsd: product.price,
    baseComparePriceUsd: product.comparePrice,
    defaultShippingUsd: product.shippingCostUsd ?? 12,
    defaultDays: product.deliveryDays,
    locationRules: product.locationPrices,
  });

  const displayDays =
    (activeZone?.estimatedDays || product.deliveryDays) + (product.handlingTimeDays || 1);
  const displayFeeUsd = activeZone?.shippingFeeUsd ?? zonePricing.shippingFeeUsd;
  const dateFormatted = buildDeliveryArrivalLabel(displayDays);

  return (
    <div className="w-full p-5 sm:p-6 rounded-2xl bg-slate-50/70 border border-slate-200/90 flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#0e4b5d]/10 text-[#0e4b5d] flex items-center justify-center text-base">
            <FiTruck />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-extrabold text-slate-900 m-0">
              Delivery &amp; Location Price Check
            </h3>
            <p className="text-xs text-slate-500 m-0">
              {customerLocation
                ? `Active delivery area: ${customerLocation.label}`
                : "No location selected — showing General Price"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {customerLocation && (
            <button
              type="button"
              onClick={clearLocationToGeneral}
              className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:border-slate-300 text-xs font-semibold text-slate-600 cursor-pointer"
            >
              Reset to General Price
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsLocationModalOpen(true)}
            className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-[#0e4b5d] text-white text-xs font-bold cursor-pointer border-0"
          >
            <FiMapPin />
            <span>Change Location</span>
          </button>
        </div>
      </div>

      {/* Zone Selector Pills */}
      <div className="flex flex-col gap-1.5">
        <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
          Preview delivery &amp; regional rate by area:
        </span>
        <div className="flex items-center gap-2 flex-wrap">
          {locationZones.map((zone) => {
            const isSelected = activeZone?.zoneKey === zone.zoneKey;
            return (
              <button
                key={zone.id}
                type="button"
                onClick={() => {
                  setSelectedZoneKey(zone.zoneKey);
                  void setManualLocation({
                    zoneKey: zone.zoneKey,
                    city: zone.cities[0] || zone.name,
                    region: zone.region,
                    country: zone.country,
                    label: zone.name,
                  });
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                  isSelected
                    ? "bg-[#0e4b5d] text-white border-[#0e4b5d]"
                    : "bg-white text-slate-700 border-slate-200 hover:border-[#00A88F]"
                }`}
              >
                {zone.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* Outcome Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-xl bg-white border border-slate-200 text-xs">
        <div className="flex flex-col">
          <span className="text-slate-400 font-bold uppercase text-[10px]">
            Estimated Arrival
          </span>
          <span className="text-sm font-extrabold text-slate-900 mt-0.5">
            {dateFormatted}
          </span>
          <span className="text-slate-500">
            ({displayDays} working days)
          </span>
        </div>

        <div className="flex flex-col">
          <span className="text-slate-400 font-bold uppercase text-[10px]">
            Shipping Fee
          </span>
          <span className="text-sm font-extrabold text-emerald-700 mt-0.5">
            {displayFeeUsd === 0 ? "FREE Delivery" : formatPrice(displayFeeUsd)}
          </span>
          <span className="text-slate-500">
            {zonePricing.isGeneralFallback ? "General Price Rate" : `Zone: ${zonePricing.locationLabel}`}
          </span>
        </div>

        <div className="flex flex-col">
          <span className="text-slate-400 font-bold uppercase text-[10px]">
            Room Access &amp; Setup
          </span>
          <span className="text-sm font-extrabold text-[#0e4b5d] mt-0.5 flex items-center gap-1">
            {product.whiteGloveAvailable && <FiCheck className="text-emerald-600 shrink-0" />}
            <span>{product.packageSpecs?.doorwayAccessMin || "Standard Entry Clears"}</span>
          </span>
          <span className="text-slate-500">
            {product.whiteGloveAvailable ? "White-glove room setup included" : "Standard courier delivery"}
          </span>
        </div>
      </div>
    </div>
  );
}
