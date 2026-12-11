import { asc, eq } from "drizzle-orm";
import { db, isMemoryFallbackActive, markDatabaseOffline } from "./index.ts";
import { locationPricingZones, unifiedProducts } from "./schema.ts";
import { getCmsDoc, setCmsDoc } from "./repositories.ts";
import {
  DEFAULT_LOCATION_ZONES,
  matchZoneForLocation,
  normalizeLocationZone,
  type DetectedLocation,
  type LocationZone,
} from "../../shared/locationPricingHelpers.ts";
import { isChairOrSofaProduct, type UnifiedProduct } from "../../shared/unifiedProductTypes.ts";

const LOCATION_ZONES_DOC_KEY = "location_pricing_zones_v1";
const UNIFIED_PRODUCTS_DOC_KEY = "unified_products_store_v1";

interface UnifiedProductsDoc {
  items: Record<string, Partial<UnifiedProduct> & { id: string }>;
  deletedIds: string[];
}

const DEFAULT_UNIFIED_DOC: UnifiedProductsDoc = {
  items: {},
  deletedIds: [],
};

function mapZoneRow(row: typeof locationPricingZones.$inferSelect, idx: number): LocationZone {
  return normalizeLocationZone(
    {
      id: row.zoneKey,
      zoneKey: row.zoneKey,
      name: row.name,
      country: row.country,
      region: row.region,
      cities: Array.isArray(row.cities) ? row.cities : [],
      postalPrefixes: Array.isArray(row.postalPrefixes) ? row.postalPrefixes : [],
      priceMultiplier: Number(row.priceMultiplier),
      fixedAdjustmentUsd: Number(row.fixedAdjustmentUsd),
      shippingFeeUsd: Number(row.shippingFeeUsd),
      estimatedDays: row.estimatedDays,
      currencyCode: row.currencyCode === "USD" ? "USD" : "LKR",
      isDefault: row.isDefault,
      isActive: row.isActive,
    },
    idx
  );
}

export async function listLocationZones(): Promise<LocationZone[]> {
  if (!isMemoryFallbackActive()) {
    try {
      const rows = await db
        .select()
        .from(locationPricingZones)
        .orderBy(asc(locationPricingZones.id));
      if (rows.length > 0) {
        return rows.map((r, idx) => mapZoneRow(r, idx));
      }
      const cmsDoc = await getCmsDoc<{ seeded?: boolean; items?: LocationZone[] }>(
        LOCATION_ZONES_DOC_KEY,
        { items: DEFAULT_LOCATION_ZONES }
      );
      if (cmsDoc?.seeded && Array.isArray(cmsDoc.items) && cmsDoc.items.length === 0) {
        return [];
      }
      const initial = Array.isArray(cmsDoc?.items) && cmsDoc.items.length > 0
        ? cmsDoc.items.map((z, i) => normalizeLocationZone(z, i))
        : DEFAULT_LOCATION_ZONES;
      for (const z of initial) {
        await db
          .insert(locationPricingZones)
          .values({
            zoneKey: z.zoneKey,
            name: z.name,
            country: z.country,
            region: z.region,
            cities: z.cities,
            postalPrefixes: z.postalPrefixes,
            priceMultiplier: String(z.priceMultiplier),
            fixedAdjustmentUsd: String(z.fixedAdjustmentUsd),
            shippingFeeUsd: String(z.shippingFeeUsd),
            estimatedDays: z.estimatedDays,
            currencyCode: z.currencyCode,
            isDefault: Boolean(z.isDefault),
            isActive: z.isActive !== false,
          })
          .onConflictDoNothing();
      }
      return initial;
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  const doc = await getCmsDoc<{ seeded?: boolean; items?: LocationZone[] }>(
    LOCATION_ZONES_DOC_KEY,
    { items: DEFAULT_LOCATION_ZONES }
  );
  if (doc?.seeded && Array.isArray(doc.items)) {
    return doc.items.map((z, idx) => normalizeLocationZone(z, idx));
  }
  return DEFAULT_LOCATION_ZONES;
}

async function syncZonesToDoc(items: LocationZone[]): Promise<void> {
  await setCmsDoc(LOCATION_ZONES_DOC_KEY, {
    seeded: true,
    items,
  } as unknown as Record<string, unknown>);
}

export async function createLocationZone(input: Partial<LocationZone>): Promise<LocationZone> {
  const existing = await listLocationZones();
  const normalized = normalizeLocationZone(
    {
      ...input,
      id: input.zoneKey || `zone-${Date.now().toString(36)}`,
      zoneKey:
        input.zoneKey ||
        String(input.name || `zone-${Date.now().toString(36)}`)
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, ""),
    },
    existing.length
  );

  if (!isMemoryFallbackActive()) {
    try {
      const [inserted] = await db
        .insert(locationPricingZones)
        .values({
          zoneKey: normalized.zoneKey,
          name: normalized.name,
          country: normalized.country,
          region: normalized.region,
          cities: normalized.cities,
          postalPrefixes: normalized.postalPrefixes,
          priceMultiplier: String(normalized.priceMultiplier),
          fixedAdjustmentUsd: String(normalized.fixedAdjustmentUsd),
          shippingFeeUsd: String(normalized.shippingFeeUsd),
          estimatedDays: normalized.estimatedDays,
          currencyCode: normalized.currencyCode,
          isDefault: Boolean(normalized.isDefault),
          isActive: normalized.isActive !== false,
        })
        .onConflictDoUpdate({
          target: locationPricingZones.zoneKey,
          set: {
            name: normalized.name,
            country: normalized.country,
            region: normalized.region,
            cities: normalized.cities,
            postalPrefixes: normalized.postalPrefixes,
            priceMultiplier: String(normalized.priceMultiplier),
            fixedAdjustmentUsd: String(normalized.fixedAdjustmentUsd),
            shippingFeeUsd: String(normalized.shippingFeeUsd),
            estimatedDays: normalized.estimatedDays,
            currencyCode: normalized.currencyCode,
            isDefault: Boolean(normalized.isDefault),
            isActive: normalized.isActive !== false,
            updatedAt: new Date(),
          },
        })
        .returning();
      if (inserted) {
        const mapped = mapZoneRow(inserted, existing.length);
        const updatedList = existing.some((z) => z.zoneKey === mapped.zoneKey)
          ? existing.map((z) => (z.zoneKey === mapped.zoneKey ? mapped : z))
          : [...existing, mapped];
        await syncZonesToDoc(updatedList);
        return mapped;
      }
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  const nextList = existing.some((z) => z.zoneKey === normalized.zoneKey)
    ? existing.map((z) => (z.zoneKey === normalized.zoneKey ? normalized : z))
    : [...existing, normalized];
  await syncZonesToDoc(nextList);
  return normalized;
}

export async function updateLocationZone(
  idOrKey: string,
  patch: Partial<LocationZone>
): Promise<LocationZone | null> {
  const existing = await listLocationZones();
  const cleanTarget = idOrKey.trim().toLowerCase();
  const idx = existing.findIndex(
    (z) => z.id.toLowerCase() === cleanTarget || z.zoneKey.toLowerCase() === cleanTarget
  );
  if (idx === -1) return null;

  const updated = normalizeLocationZone(
    {
      ...existing[idx],
      ...patch,
      id: existing[idx].id,
      zoneKey: existing[idx].zoneKey,
    },
    idx
  );

  if (!isMemoryFallbackActive()) {
    try {
      const [row] = await db
        .update(locationPricingZones)
        .set({
          name: updated.name,
          country: updated.country,
          region: updated.region,
          cities: updated.cities,
          postalPrefixes: updated.postalPrefixes,
          priceMultiplier: String(updated.priceMultiplier),
          fixedAdjustmentUsd: String(updated.fixedAdjustmentUsd),
          shippingFeeUsd: String(updated.shippingFeeUsd),
          estimatedDays: updated.estimatedDays,
          currencyCode: updated.currencyCode,
          isDefault: Boolean(updated.isDefault),
          isActive: updated.isActive !== false,
          updatedAt: new Date(),
        })
        .where(eq(locationPricingZones.zoneKey, updated.zoneKey))
        .returning();
      if (row) {
        const mapped = mapZoneRow(row, idx);
        await syncZonesToDoc(existing.map((z, i) => (i === idx ? mapped : z)));
        return mapped;
      }
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  await syncZonesToDoc(existing.map((z, i) => (i === idx ? updated : z)));
  return updated;
}

export async function deleteLocationZone(idOrKey: string): Promise<boolean> {
  const existing = await listLocationZones();
  const cleanTarget = idOrKey.trim().toLowerCase();
  const found = existing.find(
    (z) => z.id.toLowerCase() === cleanTarget || z.zoneKey.toLowerCase() === cleanTarget
  );
  if (!found) return false;

  if (!isMemoryFallbackActive()) {
    try {
      await db
        .delete(locationPricingZones)
        .where(eq(locationPricingZones.zoneKey, found.zoneKey));
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  await syncZonesToDoc(existing.filter((z) => z.zoneKey !== found.zoneKey));
  return true;
}

export function resolveDetectedLocationInput(params: {
  city?: string;
  region?: string;
  country?: string;
  postalCode?: string;
  lat?: number;
  lng?: number;
  headerCountry?: string;
  headerCity?: string;
  headerRegion?: string;
  zones: LocationZone[];
}): {
  location: DetectedLocation | null;
  zone: LocationZone | null;
  isGeneralFallback: boolean;
} {
  let city = (params.city || params.headerCity || "").trim();
  let region = (params.region || params.headerRegion || "").trim();
  let country = (params.country || params.headerCountry || "").trim();
  const postalCode = (params.postalCode || "").trim();

  // Bounding-box approximation when browser provides GPS coordinates
  if (!city && Number.isFinite(params.lat) && Number.isFinite(params.lng)) {
    const lat = Number(params.lat);
    const lng = Number(params.lng);
    if (lat >= 5.8 && lat <= 9.9 && lng >= 79.5 && lng <= 82.0) {
      country = "Sri Lanka";
      if (lat >= 6.8 && lat <= 7.05 && lng >= 79.8 && lng <= 80.02) {
        city = "Colombo";
        region = "Western Province";
      } else if (lat >= 7.15 && lat <= 7.42 && lng >= 80.5 && lng <= 80.75) {
        city = "Kandy";
        region = "Central Province";
      } else if (lat >= 5.95 && lat <= 6.15 && lng >= 80.15 && lng <= 80.35) {
        city = "Galle";
        region = "Southern Province";
      } else if (lat >= 6.55 && lat <= 7.35 && lng >= 79.8 && lng <= 80.2) {
        city = "Negombo";
        region = "Western Province";
      } else {
        city = "Sri Lanka Regional";
        region = "Islandwide";
      }
    } else if (lat !== 0 || lng !== 0) {
      country = "International";
      region = "Global";
      city = "International";
    }
  }

  if (!city && !region && !country && !postalCode) {
    return {
      location: null,
      zone: null,
      isGeneralFallback: true,
    };
  }

  const candidate: DetectedLocation = {
    country: country || "Sri Lanka",
    region: region || "",
    city: city || region || country || "Sri Lanka",
    postalCode: postalCode || undefined,
    source: Number.isFinite(params.lat) ? "gps" : params.city ? "manual" : "auto",
    label: city || region || country || "General Price",
  };

  const zone = matchZoneForLocation(candidate, params.zones);
  if (!zone) {
    return {
      location: null,
      zone: null,
      isGeneralFallback: true,
    };
  }

  return {
    location: {
      ...candidate,
      zoneKey: zone.zoneKey,
      label: candidate.city || zone.name,
    },
    zone,
    isGeneralFallback: false,
  };
}

// ============================================================================
// UNIFIED PRODUCTS FULL CRUD STORE (Postgres + Memory/CMS Fallback)
// ============================================================================

async function readUnifiedDoc(): Promise<UnifiedProductsDoc> {
  const raw = await getCmsDoc<UnifiedProductsDoc>(UNIFIED_PRODUCTS_DOC_KEY, DEFAULT_UNIFIED_DOC);
  return {
    items: raw?.items && typeof raw.items === "object" ? { ...raw.items } : {},
    deletedIds: Array.isArray(raw?.deletedIds) ? raw.deletedIds.map(String) : [],
  };
}

export async function listUnifiedProductsStore(): Promise<{
  items: Record<string, Partial<UnifiedProduct> & { id: string }>;
  deletedIds: string[];
}> {
  if (!isMemoryFallbackActive()) {
    try {
      const rows = await db.select().from(unifiedProducts).orderBy(asc(unifiedProducts.id));
      if (rows.length > 0) {
        const items: Record<string, Partial<UnifiedProduct> & { id: string }> = {};
        const deletedIds: string[] = [];
        for (const r of rows) {
          if (r.isDeleted) {
            deletedIds.push(r.productKey);
          } else if (
            isChairOrSofaProduct({
              id: r.productKey,
              category: r.category || undefined,
              title: r.title,
            })
          ) {
            items[r.productKey] = {
              ...(r.payload as Partial<UnifiedProduct>),
              id: r.productKey,
              slug: r.slug || r.productKey,
              sku: r.sku || undefined,
              title: r.title,
              category: r.category || undefined,
              brand: r.brand || undefined,
              price: Number(r.basePriceUsd) || undefined,
              comparePrice:
                r.comparePriceUsd !== null && r.comparePriceUsd !== undefined
                  ? Number(r.comparePriceUsd)
                  : undefined,
              keywords: Array.isArray(r.keywords) ? r.keywords : undefined,
              relatedProductIds: Array.isArray(r.relatedProductIds) ? r.relatedProductIds : undefined,
              similarProductIds: Array.isArray(r.similarProductIds) ? r.similarProductIds : undefined,
              frequentlyBoughtTogetherIds: Array.isArray(r.frequentlyBoughtTogetherIds)
                ? r.frequentlyBoughtTogetherIds
                : undefined,
              locationPrices: Array.isArray(r.locationPrices)
                ? (r.locationPrices as UnifiedProduct["locationPrices"])
                : undefined,
              giftOffer: (r.giftOffer as UnifiedProduct["giftOffer"]) || undefined,
              bundleOffer: (r.bundleOffer as UnifiedProduct["bundleOffer"]) || undefined,
              vouchers: Array.isArray(r.vouchers)
                ? (r.vouchers as UnifiedProduct["vouchers"])
                : undefined,
              videos: Array.isArray(r.videos)
                ? (r.videos as UnifiedProduct["videos"])
                : undefined,
              status: (r.status as UnifiedProduct["status"]) || "published",
            };
          }
        }
        return { items, deletedIds };
      }
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  const doc = await readUnifiedDoc();
  const filteredItems: Record<string, Partial<UnifiedProduct> & { id: string }> = {};
  for (const [k, v] of Object.entries(doc.items)) {
    if (isChairOrSofaProduct({ id: k, category: v?.category, title: v?.title })) {
      filteredItems[k] = v;
    }
  }
  return { items: filteredItems, deletedIds: doc.deletedIds };
}

export async function getUnifiedProductStore(
  productId: string
): Promise<(Partial<UnifiedProduct> & { id: string }) | null> {
  const { items, deletedIds } = await listUnifiedProductsStore();
  const clean = productId.trim();
  if (deletedIds.some((d) => d.toLowerCase() === clean.toLowerCase())) {
    return null;
  }
  const hit = Object.entries(items).find(([k]) => k.toLowerCase() === clean.toLowerCase());
  return hit ? hit[1] : null;
}

export async function upsertUnifiedProductStore(
  productId: string,
  payload: Partial<UnifiedProduct>
): Promise<Partial<UnifiedProduct> & { id: string }> {
  const doc = await readUnifiedDoc();
  const current = doc.items[productId] || {};
  const merged: Partial<UnifiedProduct> & { id: string } = {
    ...current,
    ...payload,
    id: productId,
  };

  if (!isMemoryFallbackActive()) {
    try {
      await db
        .insert(unifiedProducts)
        .values({
          productKey: productId,
          slug: String(merged.slug || productId),
          sku: String(merged.sku || ""),
          title: String(merged.title || productId),
          category: String(merged.category || "Furniture"),
          brand: String(merged.brand || "Perry Matilda"),
          basePriceUsd: String(Number(merged.price ?? 0) || 0),
          comparePriceUsd:
            merged.comparePrice !== undefined ? String(Number(merged.comparePrice) || 0) : null,
          keywords: Array.isArray(merged.keywords) ? merged.keywords : [],
          relatedProductIds: Array.isArray(merged.relatedProductIds) ? merged.relatedProductIds : [],
          similarProductIds: Array.isArray(merged.similarProductIds) ? merged.similarProductIds : [],
          frequentlyBoughtTogetherIds: Array.isArray(merged.frequentlyBoughtTogetherIds)
            ? merged.frequentlyBoughtTogetherIds
            : [],
          locationPrices: (merged.locationPrices as unknown as Array<Record<string, unknown>>) || [],
          giftOffer: (merged.giftOffer as unknown as Record<string, unknown>) || null,
          bundleOffer: (merged.bundleOffer as unknown as Record<string, unknown>) || null,
          vouchers: (merged.vouchers as unknown as Array<Record<string, unknown>>) || [],
          videos: (merged.videos as unknown as Array<Record<string, unknown>>) || [],
          payload: merged as unknown as Record<string, unknown>,
          status: String(merged.status || "published"),
          isDeleted: false,
        })
        .onConflictDoUpdate({
          target: unifiedProducts.productKey,
          set: {
            slug: String(merged.slug || productId),
            sku: String(merged.sku || ""),
            title: String(merged.title || productId),
            category: String(merged.category || "Furniture"),
            brand: String(merged.brand || "Perry Matilda"),
            basePriceUsd: String(Number(merged.price ?? 0) || 0),
            comparePriceUsd:
              merged.comparePrice !== undefined ? String(Number(merged.comparePrice) || 0) : null,
            keywords: Array.isArray(merged.keywords) ? merged.keywords : [],
            relatedProductIds: Array.isArray(merged.relatedProductIds) ? merged.relatedProductIds : [],
            similarProductIds: Array.isArray(merged.similarProductIds) ? merged.similarProductIds : [],
            frequentlyBoughtTogetherIds: Array.isArray(merged.frequentlyBoughtTogetherIds)
              ? merged.frequentlyBoughtTogetherIds
              : [],
            locationPrices: (merged.locationPrices as unknown as Array<Record<string, unknown>>) || [],
            giftOffer: (merged.giftOffer as unknown as Record<string, unknown>) || null,
            bundleOffer: (merged.bundleOffer as unknown as Record<string, unknown>) || null,
            vouchers: (merged.vouchers as unknown as Array<Record<string, unknown>>) || [],
            videos: (merged.videos as unknown as Array<Record<string, unknown>>) || [],
            payload: merged as unknown as Record<string, unknown>,
            status: String(merged.status || "published"),
            isDeleted: false,
            updatedAt: new Date(),
          },
        });
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  doc.items[productId] = merged;
  doc.deletedIds = doc.deletedIds.filter((d) => d.toLowerCase() !== productId.toLowerCase());
  await setCmsDoc(UNIFIED_PRODUCTS_DOC_KEY, doc as unknown as Record<string, unknown>);
  return merged;
}

export async function deleteUnifiedProductStore(productId: string): Promise<boolean> {
  const doc = await readUnifiedDoc();
  if (!isMemoryFallbackActive()) {
    try {
      await db
        .insert(unifiedProducts)
        .values({
          productKey: productId,
          slug: productId,
          title: productId,
          isDeleted: true,
        })
        .onConflictDoUpdate({
          target: unifiedProducts.productKey,
          set: { isDeleted: true, updatedAt: new Date() },
        });
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  delete doc.items[productId];
  if (!doc.deletedIds.includes(productId)) {
    doc.deletedIds.push(productId);
  }
  await setCmsDoc(UNIFIED_PRODUCTS_DOC_KEY, doc as unknown as Record<string, unknown>);
  return true;
}
