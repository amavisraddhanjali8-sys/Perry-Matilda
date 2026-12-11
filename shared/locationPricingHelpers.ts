import { LKR_RATE_PER_USD } from "./currencyHelpers";

export interface LocationZone {
  id: string;
  zoneKey: string;
  name: string;
  country: string;
  region: string;
  cities: string[];
  postalPrefixes: string[];
  priceMultiplier: number;
  fixedAdjustmentUsd: number;
  shippingFeeUsd: number;
  estimatedDays: number;
  currencyCode: "LKR" | "USD";
  isDefault?: boolean;
  isActive: boolean;
}

export interface DetectedLocation {
  country: string;
  region: string;
  city: string;
  postalCode?: string;
  zoneKey?: string;
  source: "auto" | "gps" | "manual";
  label: string;
}

export interface ProductLocationPriceRule {
  id: string;
  zoneKey: string;
  zoneName?: string;
  priceUsd: number;
  comparePriceUsd?: number;
  shippingFeeUsd?: number;
  estimatedDays?: number;
  notes?: string;
}

export interface ResolvedPriceResult {
  priceUsd: number;
  comparePriceUsd?: number;
  shippingFeeUsd: number;
  estimatedDays: number;
  locationLabel: string;
  zoneKey: string;
  isGeneralFallback: boolean;
  hasOverride: boolean;
  discountPercent: number;
}

export const LOCATION_STORAGE_KEY = "innovista_customer_location_v1";
export const LOCATION_UPDATED_EVENT = "innovista-location-updated";

export const DEFAULT_LOCATION_ZONES: LocationZone[] = [
  {
    id: "zone-colombo-metro",
    zoneKey: "colombo-metro",
    name: "Colombo & Greater Metro",
    country: "Sri Lanka",
    region: "Western Province",
    cities: [
      "Colombo",
      "Dehiwala",
      "Mount Lavinia",
      "Nawala",
      "Nugegoda",
      "Rajagiriya",
      "Sri Jayawardenepura Kotte",
      "Kotte",
      "Maharagama",
      "Battaramulla",
      "Malabe",
    ],
    postalPrefixes: ["00", "101", "102", "103"],
    priceMultiplier: 1.0,
    fixedAdjustmentUsd: 0,
    shippingFeeUsd: 4.5,
    estimatedDays: 2,
    currencyCode: "LKR",
    isDefault: false,
    isActive: true,
  },
  {
    id: "zone-western",
    zoneKey: "western-province",
    name: "Western Province (Gampaha / Kalutara)",
    country: "Sri Lanka",
    region: "Western Province",
    cities: ["Gampaha", "Negombo", "Kalutara", "Panadura", "Moratuwa", "Wattala", "Ja-Ela", "Kadawatha"],
    postalPrefixes: ["104", "11", "12"],
    priceMultiplier: 1.0,
    fixedAdjustmentUsd: 0,
    shippingFeeUsd: 8.5,
    estimatedDays: 3,
    currencyCode: "LKR",
    isActive: true,
  },
  {
    id: "zone-kandy-central",
    zoneKey: "kandy-central",
    name: "Kandy & Central Highlands",
    country: "Sri Lanka",
    region: "Central Province",
    cities: ["Kandy", "Peradeniya", "Matale", "Nuwara Eliya", "Gampola", "Dambulla"],
    postalPrefixes: ["20", "21", "22"],
    priceMultiplier: 1.02,
    fixedAdjustmentUsd: 0,
    shippingFeeUsd: 14.0,
    estimatedDays: 4,
    currencyCode: "LKR",
    isActive: true,
  },
  {
    id: "zone-galle-southern",
    zoneKey: "galle-southern",
    name: "Galle & Southern Coast",
    country: "Sri Lanka",
    region: "Southern Province",
    cities: ["Galle", "Matara", "Hambantota", "Unawatuna", "Weligama", "Tangalle", "Hikkaduwa"],
    postalPrefixes: ["80", "81", "82"],
    priceMultiplier: 1.03,
    fixedAdjustmentUsd: 0,
    shippingFeeUsd: 16.0,
    estimatedDays: 4,
    currencyCode: "LKR",
    isActive: true,
  },
  {
    id: "zone-outstation-lk",
    zoneKey: "outstation-lk",
    name: "Sri Lanka Islandwide (Outstation)",
    country: "Sri Lanka",
    region: "Islandwide",
    cities: ["Kurunegala", "Jaffna", "Anuradhapura", "Batticaloa", "Trincomalee", "Ratnapura", "Badulla", "Polonnaruwa"],
    postalPrefixes: ["3", "4", "5", "6", "7", "9"],
    priceMultiplier: 1.05,
    fixedAdjustmentUsd: 0,
    shippingFeeUsd: 22.0,
    estimatedDays: 5,
    currencyCode: "LKR",
    isActive: true,
  },
  {
    id: "zone-international",
    zoneKey: "international",
    name: "International Export",
    country: "International",
    region: "Global",
    cities: ["Dubai", "London", "Singapore", "Sydney", "Melbourne", "Male", "Chennai", "New York"],
    postalPrefixes: [],
    priceMultiplier: 1.15,
    fixedAdjustmentUsd: 0,
    shippingFeeUsd: 48.0,
    estimatedDays: 10,
    currencyCode: "LKR",
    isActive: true,
  },
];

export function normalizeLocationZone(
  raw: Partial<LocationZone>,
  index = 0
): LocationZone {
  const name = String(raw.name || `Zone ${index + 1}`).trim();
  const zoneKey = String(
    raw.zoneKey || name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
  ).trim();
  return {
    id: String(raw.id || `zone-${zoneKey || index + 1}`),
    zoneKey: zoneKey || `zone-${index + 1}`,
    name,
    country: String(raw.country || "Sri Lanka").trim(),
    region: String(raw.region || "Western Province").trim(),
    cities: Array.isArray(raw.cities)
      ? raw.cities.map((c) => String(c).trim()).filter(Boolean)
      : [],
    postalPrefixes: Array.isArray(raw.postalPrefixes)
      ? raw.postalPrefixes.map((p) => String(p).trim()).filter(Boolean)
      : [],
    priceMultiplier: Math.max(0.5, Number(raw.priceMultiplier ?? 1) || 1),
    fixedAdjustmentUsd: Number(raw.fixedAdjustmentUsd ?? 0) || 0,
    shippingFeeUsd: Math.max(0, Number(raw.shippingFeeUsd ?? 0) || 0),
    estimatedDays: Math.max(1, Math.round(Number(raw.estimatedDays ?? 3) || 3)),
    currencyCode: raw.currencyCode === "USD" ? "USD" : "LKR",
    isDefault: Boolean(raw.isDefault),
    isActive: raw.isActive !== false,
  };
}

export function matchZoneForLocation(
  location: DetectedLocation | null | undefined,
  zones: LocationZone[] = DEFAULT_LOCATION_ZONES
): LocationZone | null {
  if (!location) return null;
  const activeZones = zones.filter((z) => z.isActive !== false);
  if (activeZones.length === 0) return null;

  if (location.zoneKey) {
    const byKey = activeZones.find(
      (z) => z.zoneKey.toLowerCase() === location.zoneKey!.toLowerCase()
    );
    if (byKey) return byKey;
  }

  const cleanCity = (location.city || "").trim().toLowerCase();
  const cleanRegion = (location.region || "").trim().toLowerCase();
  const cleanCountry = (location.country || "").trim().toLowerCase();
  const cleanPostal = (location.postalCode || "").trim().toLowerCase();

  if (cleanCity) {
    const cityMatch = activeZones.find((z) =>
      z.cities.some((c) => c.toLowerCase() === cleanCity || cleanCity.includes(c.toLowerCase()))
    );
    if (cityMatch) return cityMatch;
  }

  if (cleanPostal) {
    const postalMatch = activeZones.find((z) =>
      z.postalPrefixes.some((p) => cleanPostal.startsWith(p.toLowerCase()))
    );
    if (postalMatch) return postalMatch;
  }

  if (cleanRegion) {
    const regionMatch = activeZones.find(
      (z) => z.region.toLowerCase() === cleanRegion
    );
    if (regionMatch) return regionMatch;
  }

  if (cleanCountry) {
    const exactCountry = activeZones.find(
      (z) => z.country.toLowerCase() === cleanCountry
    );
    if (exactCountry) return exactCountry;
    if (cleanCountry !== "sri lanka" && cleanCountry !== "lk") {
      const intl = activeZones.find((z) => z.zoneKey === "international");
      if (intl) return intl;
    }
  }

  return null;
}

export function resolveLocationPricing(params: {
  basePriceUsd: number;
  baseComparePriceUsd?: number;
  defaultShippingUsd?: number;
  defaultDays?: number;
  locationRules?: ProductLocationPriceRule[];
  location?: DetectedLocation | null;
  zones?: LocationZone[];
}): ResolvedPriceResult {
  const basePriceUsd = Math.max(0, Number(params.basePriceUsd) || 0);
  const baseComparePriceUsd =
    params.baseComparePriceUsd && params.baseComparePriceUsd > basePriceUsd
      ? Number(params.baseComparePriceUsd)
      : undefined;
  const defaultShippingUsd = Math.max(0, Number(params.defaultShippingUsd ?? 12) || 0);
  const defaultDays = Math.max(1, Math.round(Number(params.defaultDays ?? 4) || 4));
  const zones = params.zones && params.zones.length > 0 ? params.zones : DEFAULT_LOCATION_ZONES;

  const computeDiscount = (price: number, compare?: number) =>
    compare && compare > price ? Math.round(((compare - price) / compare) * 100) : 0;

  // Strict General Price fallback when location cannot be determined or cleared
  const matchedZone = matchZoneForLocation(params.location, zones);
  if (!params.location || !matchedZone) {
    return {
      priceUsd: Number(basePriceUsd.toFixed(2)),
      comparePriceUsd: baseComparePriceUsd ? Number(baseComparePriceUsd.toFixed(2)) : undefined,
      shippingFeeUsd: Number(defaultShippingUsd.toFixed(2)),
      estimatedDays: defaultDays,
      locationLabel: "General Price",
      zoneKey: "general",
      isGeneralFallback: true,
      hasOverride: false,
      discountPercent: computeDiscount(basePriceUsd, baseComparePriceUsd),
    };
  }

  const rule = (params.locationRules || []).find(
    (r) => r.zoneKey.toLowerCase() === matchedZone.zoneKey.toLowerCase()
  );

  if (rule && Number(rule.priceUsd) > 0) {
    const finalPrice = Number(rule.priceUsd);
    const compare =
      rule.comparePriceUsd && rule.comparePriceUsd > finalPrice
        ? Number(rule.comparePriceUsd)
        : baseComparePriceUsd && baseComparePriceUsd > finalPrice
        ? baseComparePriceUsd
        : undefined;
    return {
      priceUsd: Number(finalPrice.toFixed(2)),
      comparePriceUsd: compare ? Number(compare.toFixed(2)) : undefined,
      shippingFeeUsd: Number((rule.shippingFeeUsd ?? matchedZone.shippingFeeUsd).toFixed(2)),
      estimatedDays: Math.max(1, Math.round(rule.estimatedDays ?? matchedZone.estimatedDays)),
      locationLabel: params.location.city || matchedZone.name,
      zoneKey: matchedZone.zoneKey,
      isGeneralFallback: false,
      hasOverride: true,
      discountPercent: computeDiscount(finalPrice, compare),
    };
  }

  const zonedPrice = Math.max(
    1,
    basePriceUsd * matchedZone.priceMultiplier + matchedZone.fixedAdjustmentUsd
  );
  const zonedCompare = baseComparePriceUsd
    ? Math.max(zonedPrice, baseComparePriceUsd * matchedZone.priceMultiplier)
    : undefined;

  return {
    priceUsd: Number(zonedPrice.toFixed(2)),
    comparePriceUsd: zonedCompare ? Number(zonedCompare.toFixed(2)) : undefined,
    shippingFeeUsd: Number(matchedZone.shippingFeeUsd.toFixed(2)),
    estimatedDays: matchedZone.estimatedDays,
    locationLabel: params.location.city || matchedZone.name,
    zoneKey: matchedZone.zoneKey,
    isGeneralFallback: false,
    hasOverride: false,
    discountPercent: computeDiscount(zonedPrice, zonedCompare),
  };
}

export function buildDeliveryArrivalLabel(days: number): string {
  const safeDays = Math.max(1, Math.min(30, Math.round(days || 3)));
  const target = new Date(Date.now() + safeDays * 86400_000);
  return target.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

export function usdToApproxLkr(usd: number): number {
  return Math.round((Number(usd) || 0) * LKR_RATE_PER_USD);
}
