import { and, asc, count, desc, eq, inArray, or } from "drizzle-orm";
import { randomBytes } from "node:crypto";
import { db, isMemoryFallbackActive, markDatabaseOffline } from "./index.ts";
import {
  brands,
  businessRules,
  deliverySlotReservations,
  feedbackHelpfulVotes,
  permissions,
  productViewEvents,
  promoCardClaims,
  rolePermissions,
  roles,
  seasonalEffectsRules,
  systemSettings,
  userRoles,
  userWishlists,
} from "./schema.ts";
import { ensureDatabaseSeeded } from "./seed.ts";
import { listProducts } from "./repositories.ts";
import { listUnifiedProductsStore } from "./locationAndUnifiedRepos.ts";
import { listAllUnifiedProducts, type UnifiedProduct } from "../../shared/unifiedProductTypes.ts";
import { FURNITURE_CATALOG } from "../../frontend/src/data/furnitureCatalog.ts";
import { DEFAULT_PARTNERS } from "../../shared/aboutContentHelpers.ts";
import type { SeasonalEffectRule } from "../../shared/seasonalEffectsHelpers.ts";

// ============================================================================
// IN-MEMORY FALLBACK STORES (used only when PostgreSQL is unavailable)
// ============================================================================
export interface PromoCardClaimRecord {
  id: number;
  claimKey: string;
  promoCardId: string;
  promoCode: string;
  userId: number | null;
  userEmail: string;
  status: string;
  redeemedOrderNumber: string | null;
  discountLkr: number;
  claimedAt: string;
  redeemedAt: string | null;
}

export interface WishlistItemRecord {
  id: number;
  userId: number;
  productId: string;
  productTitle: string;
  createdAt: string;
}

export interface DeliverySlotReservationRecord {
  id: number;
  reservationCode: string;
  userId: number;
  customerEmail: string;
  orderNumber: string;
  preferredDate: string;
  timeWindow: string;
  zone: string;
  notes: string;
  status: string;
  createdAt: string;
}

export interface BrandRecord {
  id: number;
  brandKey: string;
  name: string;
  slug: string;
  logoUrl: string;
  websiteUrl: string;
  description: string;
  country: string;
  displayOrder: number;
  isFeatured: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SystemSettingRecord {
  key: string;
  value: unknown;
  category: string;
  isPublic: boolean;
  description: string;
  updatedByUserId: number | null;
  updatedAt: string;
}

export interface BusinessRuleRecord {
  id: number;
  code: string;
  name: string;
  ruleType: string;
  parameters: Record<string, unknown>;
  isActive: boolean;
  priority: number;
  description: string;
  createdAt: string;
  updatedAt: string;
}

export interface UserRoleAssignmentRecord {
  id: number;
  userId: number;
  roleId: number;
  roleCode: string;
  roleName: string;
  assignedByUserId: number | null;
  assignedAt: string;
}

const memPromoClaims: PromoCardClaimRecord[] = [];
const memWishlists = new Map<number, WishlistItemRecord[]>();
const memDeliverySlots: DeliverySlotReservationRecord[] = [];
const memFeedbackVotes = new Map<number, Set<string>>();
const memSystemSettings = new Map<string, SystemSettingRecord>();
const memBusinessRules: BusinessRuleRecord[] = [];
const memUserRoles: UserRoleAssignmentRecord[] = [];
const memRolePerms = new Map<number, string[]>();
let memBrandsInitialized = false;
let memBrands: BrandRecord[] = [];
let memProductViewCount = 0;

function slugify(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || `brand-${Date.now()}`;
}

function ensureMemBrands(): BrandRecord[] {
  if (!memBrandsInitialized) {
    const now = new Date().toISOString();
    memBrands = DEFAULT_PARTNERS.map((p, idx) => ({
      id: idx + 1,
      brandKey: p.id || `brand-${idx + 1}`,
      name: p.name,
      slug: slugify(p.name),
      logoUrl: p.logo || "",
      websiteUrl: "",
      description: p.description || "",
      country: "",
      displayOrder: idx,
      isFeatured: true,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    }));
    memBrandsInitialized = true;
  }
  return memBrands;
}

// ============================================================================
// MERGED UNIFIED PRODUCTS HELPER (Fixes search, SEO audit, and sitemap crashes)
// ============================================================================
export async function listMergedUnifiedProducts(): Promise<UnifiedProduct[]> {
  const [store, dbDesigns] = await Promise.all([
    listUnifiedProductsStore().catch(() => ({ items: {} as Record<string, UnifiedProduct>, deletedIds: [] as string[] })),
    listProducts().catch(() => []),
  ]);
  const deletedSet = new Set((store.deletedIds || []).map((d) => String(d).toLowerCase()));
  const baseUnified = listAllUnifiedProducts(FURNITURE_CATALOG, dbDesigns).filter(
    (p) => !deletedSet.has(p.id.toLowerCase())
  );
  const merged = new Map<string, UnifiedProduct>();
  for (const p of baseUnified) {
    const override = store.items?.[p.id];
    merged.set(p.id.toLowerCase(), override ? ({ ...p, ...override } as UnifiedProduct) : p);
  }
  for (const [k, v] of Object.entries(store.items || {})) {
    if (!deletedSet.has(k.toLowerCase()) && v && v.title && !merged.has(k.toLowerCase())) {
      merged.set(k.toLowerCase(), v as UnifiedProduct);
    }
  }
  return Array.from(merged.values());
}

// ============================================================================
// PROMO CARD CLAIMS (promo_card_claims)
// ============================================================================
function mapPromoClaimRow(r: typeof promoCardClaims.$inferSelect): PromoCardClaimRecord {
  return {
    id: r.id,
    claimKey: r.claimKey,
    promoCardId: r.promoCardId,
    promoCode: r.promoCode,
    userId: r.userId ?? null,
    userEmail: r.userEmail,
    status: r.status,
    redeemedOrderNumber: r.redeemedOrderNumber ?? null,
    discountLkr: Number(r.discountLkr || 0),
    claimedAt: r.claimedAt.toISOString(),
    redeemedAt: r.redeemedAt ? r.redeemedAt.toISOString() : null,
  };
}

export async function listPromoCardClaims(userId?: number): Promise<PromoCardClaimRecord[]> {
  if (!isMemoryFallbackActive()) {
    try {
      await ensureDatabaseSeeded();
      const rows = userId
        ? await db
            .select()
            .from(promoCardClaims)
            .where(eq(promoCardClaims.userId, userId))
            .orderBy(desc(promoCardClaims.claimedAt))
        : await db.select().from(promoCardClaims).orderBy(desc(promoCardClaims.claimedAt));
      return rows.map(mapPromoClaimRow);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  return memPromoClaims
    .filter((c) => (userId ? c.userId === userId : true))
    .sort((a, b) => b.claimedAt.localeCompare(a.claimedAt));
}

export async function createPromoCardClaim(input: {
  promoCardId: string;
  promoCode: string;
  userId?: number | null;
  userEmail: string;
  discountLkr?: number;
}): Promise<PromoCardClaimRecord> {
  const claimKey = `CLM-${Date.now().toString(36).toUpperCase()}-${randomBytes(3).toString("hex").toUpperCase()}`;
  const nowIso = new Date().toISOString();
  const normalizedEmail = (input.userEmail || "").trim().toLowerCase();
  const discount = Number.isFinite(Number(input.discountLkr)) ? Math.max(0, Number(input.discountLkr)) : 0;

  if (!isMemoryFallbackActive()) {
    try {
      await ensureDatabaseSeeded();
      const [inserted] = await db
        .insert(promoCardClaims)
        .values({
          claimKey,
          promoCardId: input.promoCardId,
          promoCode: input.promoCode,
          userId: input.userId ?? null,
          userEmail: normalizedEmail,
          status: "CLAIMED",
          discountLkr: String(discount),
        })
        .returning();
      if (inserted) return mapPromoClaimRow(inserted);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  const record: PromoCardClaimRecord = {
    id: memPromoClaims.reduce((m, c) => Math.max(m, c.id), 0) + 1,
    claimKey,
    promoCardId: input.promoCardId,
    promoCode: input.promoCode,
    userId: input.userId ?? null,
    userEmail: normalizedEmail,
    status: "CLAIMED",
    redeemedOrderNumber: null,
    discountLkr: discount,
    claimedAt: nowIso,
    redeemedAt: null,
  };
  memPromoClaims.unshift(record);
  return record;
}

// ============================================================================
// USER WISHLISTS (user_wishlists)
// ============================================================================
export async function listUserWishlist(userId: number): Promise<WishlistItemRecord[]> {
  if (!isMemoryFallbackActive()) {
    try {
      await ensureDatabaseSeeded();
      const rows = await db
        .select()
        .from(userWishlists)
        .where(eq(userWishlists.userId, userId))
        .orderBy(desc(userWishlists.createdAt));
      return rows.map((r) => ({
        id: r.id,
        userId: r.userId,
        productId: r.productId,
        productTitle: r.productTitle || "",
        createdAt: r.createdAt.toISOString(),
      }));
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  return [...(memWishlists.get(userId) || [])];
}

export async function addWishlistItem(
  userId: number,
  productId: string,
  productTitle = ""
): Promise<WishlistItemRecord> {
  const cleanId = productId.trim();
  const cleanTitle = productTitle.trim().slice(0, 240);
  if (!isMemoryFallbackActive()) {
    try {
      await ensureDatabaseSeeded();
      await db
        .insert(userWishlists)
        .values({ userId, productId: cleanId, productTitle: cleanTitle })
        .onConflictDoNothing();
      const [row] = await db
        .select()
        .from(userWishlists)
        .where(and(eq(userWishlists.userId, userId), eq(userWishlists.productId, cleanId)))
        .limit(1);
      if (row) {
        return {
          id: row.id,
          userId: row.userId,
          productId: row.productId,
          productTitle: row.productTitle || "",
          createdAt: row.createdAt.toISOString(),
        };
      }
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  const list = memWishlists.get(userId) || [];
  const existing = list.find((i) => i.productId === cleanId);
  if (existing) return existing;
  const item: WishlistItemRecord = {
    id: Date.now(),
    userId,
    productId: cleanId,
    productTitle: cleanTitle,
    createdAt: new Date().toISOString(),
  };
  list.unshift(item);
  memWishlists.set(userId, list);
  return item;
}

export async function removeWishlistItem(userId: number, productId: string): Promise<boolean> {
  const cleanId = productId.trim();
  if (!isMemoryFallbackActive()) {
    try {
      await ensureDatabaseSeeded();
      const deleted = await db
        .delete(userWishlists)
        .where(and(eq(userWishlists.userId, userId), eq(userWishlists.productId, cleanId)))
        .returning({ id: userWishlists.id });
      return deleted.length > 0;
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  const list = memWishlists.get(userId) || [];
  const next = list.filter((i) => i.productId !== cleanId);
  memWishlists.set(userId, next);
  return next.length !== list.length;
}

export async function syncUserWishlist(
  userId: number,
  productIds: string[]
): Promise<WishlistItemRecord[]> {
  const uniqueIds = Array.from(
    new Set(
      (Array.isArray(productIds) ? productIds : [])
        .map((id) => String(id || "").trim())
        .filter((id) => id.length > 0 && id.length <= 160)
    )
  ).slice(0, 200);

  if (!isMemoryFallbackActive()) {
    try {
      await ensureDatabaseSeeded();
      if (uniqueIds.length > 0) {
        await db
          .insert(userWishlists)
          .values(uniqueIds.map((productId) => ({ userId, productId, productTitle: "" })))
          .onConflictDoNothing();
      }
      return await listUserWishlist(userId);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  for (const pid of uniqueIds) {
    await addWishlistItem(userId, pid);
  }
  return listUserWishlist(userId);
}

// ============================================================================
// DELIVERY SLOT RESERVATIONS (delivery_slot_reservations)
// ============================================================================
function mapDeliverySlotRow(
  r: typeof deliverySlotReservations.$inferSelect
): DeliverySlotReservationRecord {
  return {
    id: r.id,
    reservationCode: r.reservationCode,
    userId: r.userId,
    customerEmail: r.customerEmail,
    orderNumber: r.orderNumber || "",
    preferredDate: r.preferredDate,
    timeWindow: r.timeWindow,
    zone: r.zone,
    notes: r.notes || "",
    status: r.status,
    createdAt: r.createdAt.toISOString(),
  };
}

export async function listDeliverySlotReservations(
  userId?: number
): Promise<DeliverySlotReservationRecord[]> {
  if (!isMemoryFallbackActive()) {
    try {
      await ensureDatabaseSeeded();
      const rows = userId
        ? await db
            .select()
            .from(deliverySlotReservations)
            .where(eq(deliverySlotReservations.userId, userId))
            .orderBy(desc(deliverySlotReservations.createdAt))
        : await db
            .select()
            .from(deliverySlotReservations)
            .orderBy(desc(deliverySlotReservations.createdAt));
      return rows.map(mapDeliverySlotRow);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  return memDeliverySlots
    .filter((s) => (userId ? s.userId === userId : true))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function createDeliverySlotReservation(input: {
  userId: number;
  customerEmail: string;
  orderNumber?: string;
  preferredDate: string;
  timeWindow?: string;
  zone?: string;
  notes?: string;
}): Promise<DeliverySlotReservationRecord> {
  const reservationCode = `DLV-${Date.now().toString(36).toUpperCase()}-${randomBytes(2).toString("hex").toUpperCase()}`;
  const preferredDate = input.preferredDate.trim();
  const timeWindow = (input.timeWindow || "09:00 - 12:00").trim();
  const zone = (input.zone || "COLOMBO_METRO").trim();
  const notes = (input.notes || "").trim();
  const orderNumber = (input.orderNumber || "").trim();

  if (!isMemoryFallbackActive()) {
    try {
      await ensureDatabaseSeeded();
      const [inserted] = await db
        .insert(deliverySlotReservations)
        .values({
          reservationCode,
          userId: input.userId,
          customerEmail: input.customerEmail.trim().toLowerCase(),
          orderNumber,
          preferredDate,
          timeWindow,
          zone,
          notes,
          status: "RESERVED",
        })
        .returning();
      if (inserted) return mapDeliverySlotRow(inserted);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  const record: DeliverySlotReservationRecord = {
    id: memDeliverySlots.reduce((m, s) => Math.max(m, s.id), 0) + 1,
    reservationCode,
    userId: input.userId,
    customerEmail: input.customerEmail.trim().toLowerCase(),
    orderNumber,
    preferredDate,
    timeWindow,
    zone,
    notes,
    status: "RESERVED",
    createdAt: new Date().toISOString(),
  };
  memDeliverySlots.unshift(record);
  return record;
}

// ============================================================================
// FEEDBACK HELPFUL VOTES (feedback_helpful_votes)
// ============================================================================
export async function getFeedbackHelpfulCounts(
  feedbackIds: number[]
): Promise<Record<number, number>> {
  const ids = feedbackIds.filter((n) => Number.isInteger(n) && n > 0);
  const result: Record<number, number> = {};
  for (const id of ids) result[id] = 0;
  if (ids.length === 0) return result;

  if (!isMemoryFallbackActive()) {
    try {
      await ensureDatabaseSeeded();
      const rows = await db
        .select({
          feedbackId: feedbackHelpfulVotes.feedbackId,
          total: count(),
        })
        .from(feedbackHelpfulVotes)
        .where(inArray(feedbackHelpfulVotes.feedbackId, ids))
        .groupBy(feedbackHelpfulVotes.feedbackId);
      for (const r of rows) {
        result[r.feedbackId] = Number(r.total || 0);
      }
      return result;
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  for (const id of ids) {
    result[id] = memFeedbackVotes.get(id)?.size || 0;
  }
  return result;
}

export async function toggleFeedbackHelpfulVote(
  feedbackId: number,
  voterKey: string,
  userId?: number | null
): Promise<{ voted: boolean; helpfulCount: number }> {
  const cleanKey = voterKey.trim().slice(0, 180);
  if (!isMemoryFallbackActive()) {
    try {
      await ensureDatabaseSeeded();
      const existing = await db
        .select({ id: feedbackHelpfulVotes.id })
        .from(feedbackHelpfulVotes)
        .where(
          and(
            eq(feedbackHelpfulVotes.feedbackId, feedbackId),
            eq(feedbackHelpfulVotes.voterKey, cleanKey)
          )
        )
        .limit(1);
      let voted: boolean;
      if (existing[0]) {
        await db.delete(feedbackHelpfulVotes).where(eq(feedbackHelpfulVotes.id, existing[0].id));
        voted = false;
      } else {
        await db.insert(feedbackHelpfulVotes).values({
          feedbackId,
          voterKey: cleanKey,
          userId: userId ?? null,
        });
        voted = true;
      }
      const counts = await getFeedbackHelpfulCounts([feedbackId]);
      return { voted, helpfulCount: counts[feedbackId] || 0 };
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  let voters = memFeedbackVotes.get(feedbackId);
  if (!voters) {
    voters = new Set<string>();
    memFeedbackVotes.set(feedbackId, voters);
  }
  let voted: boolean;
  if (voters.has(cleanKey)) {
    voters.delete(cleanKey);
    voted = false;
  } else {
    voters.add(cleanKey);
    voted = true;
  }
  return { voted, helpfulCount: voters.size };
}

// ============================================================================
// BRANDS DIRECTORY (brands)
// ============================================================================
function mapBrandRow(r: typeof brands.$inferSelect): BrandRecord {
  return {
    id: r.id,
    brandKey: r.brandKey,
    name: r.name,
    slug: r.slug,
    logoUrl: r.logoUrl,
    websiteUrl: r.websiteUrl,
    description: r.description,
    country: r.country,
    displayOrder: r.displayOrder,
    isFeatured: r.isFeatured,
    isActive: r.isActive,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}

export async function listBrands(activeOnly = false): Promise<BrandRecord[]> {
  if (!isMemoryFallbackActive()) {
    try {
      await ensureDatabaseSeeded();
      const rows = activeOnly
        ? await db
            .select()
            .from(brands)
            .where(eq(brands.isActive, true))
            .orderBy(asc(brands.displayOrder), asc(brands.id))
        : await db.select().from(brands).orderBy(asc(brands.displayOrder), asc(brands.id));
      return rows.map(mapBrandRow);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  const all = ensureMemBrands();
  return [...all]
    .filter((b) => (activeOnly ? b.isActive : true))
    .sort((a, b) => a.displayOrder - b.displayOrder || a.id - b.id);
}

export async function upsertBrand(input: {
  id?: number;
  brandKey?: string;
  name: string;
  slug?: string;
  logoUrl?: string;
  websiteUrl?: string;
  description?: string;
  country?: string;
  displayOrder?: number;
  isFeatured?: boolean;
  isActive?: boolean;
}): Promise<BrandRecord> {
  const name = input.name.trim();
  const slug = slugify(input.slug || name);
  const brandKey = (input.brandKey || `brand-${slug}`).trim();
  const now = new Date();

  if (!isMemoryFallbackActive()) {
    try {
      await ensureDatabaseSeeded();
      if (input.id) {
        const [updated] = await db
          .update(brands)
          .set({
            name,
            slug,
            logoUrl: (input.logoUrl ?? "").trim(),
            websiteUrl: (input.websiteUrl ?? "").trim(),
            description: (input.description ?? "").trim(),
            country: (input.country ?? "").trim(),
            displayOrder: Number.isFinite(Number(input.displayOrder)) ? Number(input.displayOrder) : 0,
            isFeatured: input.isFeatured !== false,
            isActive: input.isActive !== false,
            updatedAt: now,
          })
          .where(eq(brands.id, input.id))
          .returning();
        if (updated) return mapBrandRow(updated);
      }
      const [inserted] = await db
        .insert(brands)
        .values({
          brandKey,
          name,
          slug,
          logoUrl: (input.logoUrl ?? "").trim(),
          websiteUrl: (input.websiteUrl ?? "").trim(),
          description: (input.description ?? "").trim(),
          country: (input.country ?? "").trim(),
          displayOrder: Number.isFinite(Number(input.displayOrder)) ? Number(input.displayOrder) : 0,
          isFeatured: input.isFeatured !== false,
          isActive: input.isActive !== false,
        })
        .onConflictDoUpdate({
          target: brands.slug,
          set: {
            name,
            logoUrl: (input.logoUrl ?? "").trim(),
            websiteUrl: (input.websiteUrl ?? "").trim(),
            description: (input.description ?? "").trim(),
            country: (input.country ?? "").trim(),
            displayOrder: Number.isFinite(Number(input.displayOrder)) ? Number(input.displayOrder) : 0,
            isFeatured: input.isFeatured !== false,
            isActive: input.isActive !== false,
            updatedAt: now,
          },
        })
        .returning();
      if (inserted) return mapBrandRow(inserted);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  const all = ensureMemBrands();
  const existing = all.find(
    (b) => (input.id && b.id === input.id) || b.slug === slug || b.brandKey === brandKey
  );
  if (existing) {
    existing.name = name;
    existing.slug = slug;
    if (input.logoUrl !== undefined) existing.logoUrl = input.logoUrl.trim();
    if (input.websiteUrl !== undefined) existing.websiteUrl = input.websiteUrl.trim();
    if (input.description !== undefined) existing.description = input.description.trim();
    if (input.country !== undefined) existing.country = input.country.trim();
    if (input.displayOrder !== undefined) existing.displayOrder = Number(input.displayOrder) || 0;
    if (input.isFeatured !== undefined) existing.isFeatured = Boolean(input.isFeatured);
    if (input.isActive !== undefined) existing.isActive = Boolean(input.isActive);
    existing.updatedAt = now.toISOString();
    return existing;
  }
  const created: BrandRecord = {
    id: all.reduce((m, b) => Math.max(m, b.id), 0) + 1,
    brandKey,
    name,
    slug,
    logoUrl: (input.logoUrl || "").trim(),
    websiteUrl: (input.websiteUrl || "").trim(),
    description: (input.description || "").trim(),
    country: (input.country || "").trim(),
    displayOrder: Number(input.displayOrder) || all.length,
    isFeatured: input.isFeatured !== false,
    isActive: input.isActive !== false,
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
  };
  all.push(created);
  return created;
}

export async function deleteBrand(idOrSlug: string): Promise<boolean> {
  const numId = /^\d+$/.test(idOrSlug) ? Number(idOrSlug) : null;
  if (!isMemoryFallbackActive()) {
    try {
      await ensureDatabaseSeeded();
      const cond = numId
        ? or(eq(brands.id, numId), eq(brands.slug, idOrSlug), eq(brands.brandKey, idOrSlug))
        : or(eq(brands.slug, idOrSlug), eq(brands.brandKey, idOrSlug));
      const deleted = await db.delete(brands).where(cond!).returning({ id: brands.id });
      return deleted.length > 0;
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  const all = ensureMemBrands();
  const idx = all.findIndex(
    (b) => (numId !== null && b.id === numId) || b.slug === idOrSlug || b.brandKey === idOrSlug
  );
  if (idx === -1) return false;
  all.splice(idx, 1);
  return true;
}

// ============================================================================
// SEASONAL EFFECTS RULES TABLE SYNC (seasonal_effects_rules)
// ============================================================================
export async function loadSeasonalEffectsRulesFromDb(): Promise<SeasonalEffectRule[] | null> {
  if (isMemoryFallbackActive()) return null;
  try {
    await ensureDatabaseSeeded();
    const rows = await db
      .select()
      .from(seasonalEffectsRules)
      .orderBy(desc(seasonalEffectsRules.priority), asc(seasonalEffectsRules.id));
    if (rows.length === 0) return null;
    return rows.map((r) => {
      const rawMotion = (r.motionConfig || {}) as Record<string, unknown>;
      const meta = (rawMotion._scheduleMeta || {}) as {
        calendarMotionId?: string;
        scheduledDates?: string[];
        repeatYearly?: boolean;
      };
      const cleanMotion = { ...rawMotion };
      delete cleanMotion._scheduleMeta;
      return {
        id: r.ruleKey,
        name: r.name,
        seasonType: r.seasonType as SeasonalEffectRule["seasonType"],
        calendarMotionId:
          typeof meta.calendarMotionId === "string" && meta.calendarMotionId.trim()
            ? meta.calendarMotionId.trim()
            : undefined,
        description: r.description,
        enabled: r.enabled,
        activationMode: r.activationMode as SeasonalEffectRule["activationMode"],
        startAt: r.startAt.toISOString(),
        endAt: r.endAt.toISOString(),
        scheduledDates: Array.isArray(meta.scheduledDates) ? meta.scheduledDates : [],
        repeatYearly: Boolean(meta.repeatYearly),
        dailyStartTime: r.dailyStartTime || undefined,
        dailyEndTime: r.dailyEndTime || undefined,
        priority: r.priority,
        motion: cleanMotion as unknown as SeasonalEffectRule["motion"],
        headerRibbon: r.headerRibbon as unknown as SeasonalEffectRule["headerRibbon"],
        footerRibbon: r.footerRibbon as unknown as SeasonalEffectRule["footerRibbon"],
        updatedAt: r.updatedAt.toISOString(),
      };
    });
  } catch (err) {
    markDatabaseOffline(err);
    return null;
  }
}

export async function syncSeasonalEffectsRulesToDb(
  rules: SeasonalEffectRule[],
  updatedByUserId?: number | null
): Promise<void> {
  if (isMemoryFallbackActive()) return;
  try {
    await ensureDatabaseSeeded();
    const keepKeys = rules.map((r) => r.id).filter(Boolean);
    for (const rule of rules) {
      const startAt = Number.isNaN(Date.parse(rule.startAt)) ? new Date() : new Date(rule.startAt);
      const endAt = Number.isNaN(Date.parse(rule.endAt)) ? new Date() : new Date(rule.endAt);
      const storedMotionConfig: Record<string, unknown> = {
        ...((rule.motion || {}) as unknown as Record<string, unknown>),
        _scheduleMeta: {
          calendarMotionId: rule.calendarMotionId || undefined,
          scheduledDates: Array.isArray(rule.scheduledDates) ? rule.scheduledDates : [],
          repeatYearly: Boolean(rule.repeatYearly),
        },
      };
      await db
        .insert(seasonalEffectsRules)
        .values({
          ruleKey: rule.id,
          name: rule.name,
          seasonType: rule.seasonType,
          description: rule.description || "",
          enabled: Boolean(rule.enabled),
          activationMode: rule.activationMode || "SCHEDULED",
          startAt,
          endAt,
          dailyStartTime: rule.dailyStartTime || "",
          dailyEndTime: rule.dailyEndTime || "",
          priority: Number(rule.priority) || 10,
          motionConfig: storedMotionConfig,
          headerRibbon: (rule.headerRibbon || {}) as unknown as Record<string, unknown>,
          footerRibbon: (rule.footerRibbon || {}) as unknown as Record<string, unknown>,
          updatedByUserId: updatedByUserId ?? null,
        })
        .onConflictDoUpdate({
          target: seasonalEffectsRules.ruleKey,
          set: {
            name: rule.name,
            seasonType: rule.seasonType,
            description: rule.description || "",
            enabled: Boolean(rule.enabled),
            activationMode: rule.activationMode || "SCHEDULED",
            startAt,
            endAt,
            dailyStartTime: rule.dailyStartTime || "",
            dailyEndTime: rule.dailyEndTime || "",
            priority: Number(rule.priority) || 10,
            motionConfig: storedMotionConfig,
            headerRibbon: (rule.headerRibbon || {}) as unknown as Record<string, unknown>,
            footerRibbon: (rule.footerRibbon || {}) as unknown as Record<string, unknown>,
            updatedByUserId: updatedByUserId ?? null,
            updatedAt: new Date(),
          },
        });
    }
    const existing = await db.select({ ruleKey: seasonalEffectsRules.ruleKey }).from(seasonalEffectsRules);
    const keepSet = new Set(keepKeys);
    for (const row of existing) {
      if (!keepSet.has(row.ruleKey)) {
        await db.delete(seasonalEffectsRules).where(eq(seasonalEffectsRules.ruleKey, row.ruleKey));
      }
    }
  } catch (err) {
    markDatabaseOffline(err);
  }
}

// ============================================================================
// SYSTEM SETTINGS & BUSINESS RULES (system_settings, business_rules)
// ============================================================================
export async function listSystemSettings(publicOnly = false): Promise<SystemSettingRecord[]> {
  if (!isMemoryFallbackActive()) {
    try {
      await ensureDatabaseSeeded();
      const rows = publicOnly
        ? await db
            .select()
            .from(systemSettings)
            .where(eq(systemSettings.isPublic, true))
            .orderBy(asc(systemSettings.key))
        : await db.select().from(systemSettings).orderBy(asc(systemSettings.key));
      return rows.map((r) => ({
        key: r.key,
        value: r.value,
        category: r.category,
        isPublic: r.isPublic,
        description: r.description,
        updatedByUserId: r.updatedByUserId ?? null,
        updatedAt: r.updatedAt.toISOString(),
      }));
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  return Array.from(memSystemSettings.values()).filter((s) => (publicOnly ? s.isPublic : true));
}

export async function getSystemSetting<T = unknown>(key: string): Promise<T | null> {
  if (!isMemoryFallbackActive()) {
    try {
      await ensureDatabaseSeeded();
      const [row] = await db
        .select()
        .from(systemSettings)
        .where(eq(systemSettings.key, key))
        .limit(1);
      if (row) return row.value as T;
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  const found = memSystemSettings.get(key);
  return found ? (found.value as T) : null;
}

export async function upsertSystemSetting(input: {
  key: string;
  value: unknown;
  category?: string;
  isPublic?: boolean;
  description?: string;
  updatedByUserId?: number | null;
}): Promise<SystemSettingRecord> {
  const key = input.key.trim().slice(0, 120);
  const category = (input.category || "GENERAL").trim().toUpperCase();
  const isPublic = Boolean(input.isPublic);
  const description = (input.description || "").trim();
  const now = new Date();

  if (!isMemoryFallbackActive()) {
    try {
      await ensureDatabaseSeeded();
      const [row] = await db
        .insert(systemSettings)
        .values({
          key,
          value: input.value as Record<string, unknown>,
          category,
          isPublic,
          description,
          updatedByUserId: input.updatedByUserId ?? null,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: systemSettings.key,
          set: {
            value: input.value as Record<string, unknown>,
            category,
            isPublic,
            description,
            updatedByUserId: input.updatedByUserId ?? null,
            updatedAt: now,
          },
        })
        .returning();
      if (row) {
        return {
          key: row.key,
          value: row.value,
          category: row.category,
          isPublic: row.isPublic,
          description: row.description,
          updatedByUserId: row.updatedByUserId ?? null,
          updatedAt: row.updatedAt.toISOString(),
        };
      }
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  const record: SystemSettingRecord = {
    key,
    value: input.value,
    category,
    isPublic,
    description,
    updatedByUserId: input.updatedByUserId ?? null,
    updatedAt: now.toISOString(),
  };
  memSystemSettings.set(key, record);
  return record;
}

function mapBusinessRuleRow(r: typeof businessRules.$inferSelect): BusinessRuleRecord {
  return {
    id: r.id,
    code: r.code,
    name: r.name,
    ruleType: r.ruleType,
    parameters: r.parameters || {},
    isActive: r.isActive,
    priority: r.priority,
    description: r.description,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}

export async function listBusinessRules(): Promise<BusinessRuleRecord[]> {
  if (!isMemoryFallbackActive()) {
    try {
      await ensureDatabaseSeeded();
      const rows = await db
        .select()
        .from(businessRules)
        .orderBy(desc(businessRules.priority), asc(businessRules.id));
      return rows.map(mapBusinessRuleRow);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  return [...memBusinessRules].sort((a, b) => b.priority - a.priority || a.id - b.id);
}

export async function upsertBusinessRule(input: {
  id?: number;
  code: string;
  name: string;
  ruleType: string;
  parameters?: Record<string, unknown>;
  isActive?: boolean;
  priority?: number;
  description?: string;
}): Promise<BusinessRuleRecord> {
  const code = input.code.trim().toUpperCase().slice(0, 120);
  const name = input.name.trim();
  const ruleType = input.ruleType.trim().toUpperCase();
  const parameters = input.parameters && typeof input.parameters === "object" ? input.parameters : {};
  const isActive = input.isActive !== false;
  const priority = Number(input.priority) || 0;
  const description = (input.description || "").trim();
  const now = new Date();

  if (!isMemoryFallbackActive()) {
    try {
      await ensureDatabaseSeeded();
      const [row] = await db
        .insert(businessRules)
        .values({ code, name, ruleType, parameters, isActive, priority, description })
        .onConflictDoUpdate({
          target: businessRules.code,
          set: { name, ruleType, parameters, isActive, priority, description, updatedAt: now },
        })
        .returning();
      if (row) return mapBusinessRuleRow(row);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  const existing = memBusinessRules.find((r) => (input.id && r.id === input.id) || r.code === code);
  if (existing) {
    Object.assign(existing, { code, name, ruleType, parameters, isActive, priority, description, updatedAt: now.toISOString() });
    return existing;
  }
  const created: BusinessRuleRecord = {
    id: memBusinessRules.reduce((m, r) => Math.max(m, r.id), 0) + 1,
    code,
    name,
    ruleType,
    parameters,
    isActive,
    priority,
    description,
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
  };
  memBusinessRules.unshift(created);
  return created;
}

export async function deleteBusinessRule(id: number): Promise<boolean> {
  if (!isMemoryFallbackActive()) {
    try {
      await ensureDatabaseSeeded();
      const deleted = await db
        .delete(businessRules)
        .where(eq(businessRules.id, id))
        .returning({ id: businessRules.id });
      return deleted.length > 0;
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  const idx = memBusinessRules.findIndex((r) => r.id === id);
  if (idx === -1) return false;
  memBusinessRules.splice(idx, 1);
  return true;
}

// ============================================================================
// USER ROLES & ROLE PERMISSIONS (user_roles, role_permissions, permissions)
// ============================================================================
export async function syncRolePermissionsTable(roleId: number, permCodes: string[]): Promise<void> {
  const uniqueCodes = Array.from(new Set(permCodes.map((c) => c.trim()).filter(Boolean)));
  memRolePerms.set(roleId, uniqueCodes);
  if (isMemoryFallbackActive()) return;
  try {
    await ensureDatabaseSeeded();
    await db.delete(rolePermissions).where(eq(rolePermissions.roleId, roleId));
    for (const code of uniqueCodes) {
      const [mod, verb] = code.includes(":") ? code.split(":") : [code, "MANAGE"];
      await db
        .insert(permissions)
        .values({ code, module: mod || "CORE", verb: verb || "MANAGE", name: code, description: "" })
        .onConflictDoNothing();
      const [permRow] = await db
        .select({ id: permissions.id })
        .from(permissions)
        .where(eq(permissions.code, code))
        .limit(1);
      if (permRow) {
        await db
          .insert(rolePermissions)
          .values({ roleId, permissionId: permRow.id })
          .onConflictDoNothing();
      }
    }
  } catch (err) {
    markDatabaseOffline(err);
  }
}

export async function listUserRoles(userId: number): Promise<UserRoleAssignmentRecord[]> {
  if (!isMemoryFallbackActive()) {
    try {
      await ensureDatabaseSeeded();
      const rows = await db
        .select({
          id: userRoles.id,
          userId: userRoles.userId,
          roleId: userRoles.roleId,
          roleCode: roles.code,
          roleName: roles.name,
          assignedByUserId: userRoles.assignedByUserId,
          assignedAt: userRoles.assignedAt,
        })
        .from(userRoles)
        .innerJoin(roles, eq(userRoles.roleId, roles.id))
        .where(eq(userRoles.userId, userId));
      return rows.map((r) => ({
        id: r.id,
        userId: r.userId,
        roleId: r.roleId,
        roleCode: r.roleCode,
        roleName: r.roleName,
        assignedByUserId: r.assignedByUserId ?? null,
        assignedAt: r.assignedAt.toISOString(),
      }));
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  return memUserRoles.filter((u) => u.userId === userId);
}

export async function assignUserRole(
  userId: number,
  roleCode: string,
  assignedByUserId?: number | null
): Promise<UserRoleAssignmentRecord | null> {
  const cleanCode = roleCode.trim().toLowerCase();
  if (!isMemoryFallbackActive()) {
    try {
      await ensureDatabaseSeeded();
      const [roleRow] = await db.select().from(roles).where(eq(roles.code, cleanCode)).limit(1);
      if (!roleRow) return null;
      await db
        .insert(userRoles)
        .values({ userId, roleId: roleRow.id, assignedByUserId: assignedByUserId ?? null })
        .onConflictDoNothing();
      const assigned = await listUserRoles(userId);
      return assigned.find((a) => a.roleId === roleRow.id) || null;
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  const existing = memUserRoles.find((u) => u.userId === userId && u.roleCode === cleanCode);
  if (existing) return existing;
  const created: UserRoleAssignmentRecord = {
    id: memUserRoles.reduce((m, r) => Math.max(m, r.id), 0) + 1,
    userId,
    roleId: memUserRoles.length + 1,
    roleCode: cleanCode,
    roleName: cleanCode.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
    assignedByUserId: assignedByUserId ?? null,
    assignedAt: new Date().toISOString(),
  };
  memUserRoles.push(created);
  return created;
}

export async function removeUserRole(userId: number, roleCode: string): Promise<boolean> {
  const cleanCode = roleCode.trim().toLowerCase();
  if (!isMemoryFallbackActive()) {
    try {
      await ensureDatabaseSeeded();
      const [roleRow] = await db.select().from(roles).where(eq(roles.code, cleanCode)).limit(1);
      if (!roleRow) return false;
      const deleted = await db
        .delete(userRoles)
        .where(and(eq(userRoles.userId, userId), eq(userRoles.roleId, roleRow.id)))
        .returning({ id: userRoles.id });
      return deleted.length > 0;
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  const idx = memUserRoles.findIndex((u) => u.userId === userId && u.roleCode === cleanCode);
  if (idx === -1) return false;
  memUserRoles.splice(idx, 1);
  return true;
}

// ============================================================================
// PRODUCT VIEW EVENTS (product_view_events)
// ============================================================================
export async function recordProductViewEvent(input: {
  productId: string;
  productName: string;
  userId?: number | null;
  sessionId?: string;
}): Promise<void> {
  memProductViewCount += 1;
  if (isMemoryFallbackActive()) return;
  try {
    await db.insert(productViewEvents).values({
      productId: input.productId.trim().slice(0, 160),
      productName: input.productName.trim().slice(0, 240),
      userId: input.userId ?? null,
      sessionId: (input.sessionId || "").trim().slice(0, 160),
    });
  } catch (err) {
    markDatabaseOffline(err);
  }
}

export async function countProductViewEvents(): Promise<number> {
  if (!isMemoryFallbackActive()) {
    try {
      const [row] = await db.select({ total: count() }).from(productViewEvents);
      if (row) return Number(row.total || 0);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  return memProductViewCount;
}
