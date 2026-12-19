import { createHmac, timingSafeEqual } from "node:crypto";
import { and, asc, desc, eq, or } from "drizzle-orm";
import { db, isMemoryFallbackActive, markDatabaseOffline } from "./index.ts";
import {
  auctions,
  bankTransfers,
  contentGuides,
  coupons,
  enterpriseOrders,
  financialLedger,
  invoices,
  marketingCampaigns,
  negotiatedOffers,
  paymentWebhookEvents,
  promotions,
  refunds,
  savedCarts,
  storefrontAds,
  storefrontPopups,
} from "./schema.ts";
import { ensureDatabaseSeeded } from "./seed.ts";
import { getMemoryStore } from "./memoryStore.ts";
import {
  type CartItem,
  type BusinessTier,
  type SavedCartRecord,
  type PromotionRecord,
  type CouponRecord,
  type CouponUsageRecord,
  type NegotiatedOfferRecord,
  type AuctionItemRecord,
  type AuctionBidRecord,
  type AdPlacement,
  type AdRecord,
  type PopupRecord,
  type MarketingCampaignRecord,
  type ContentGuideItem,
  type EnterpriseOrderRecord,
  type OrderStatus,
  type OrderType,
  type BankTransferRecord,
  type InvoiceRecord,
  type InvoiceType,
  type RefundRequestRecord,
  type FinancialLedgerEntry,
  type FinancialReconciliationSummary,
  type PaymentInitiationRequest,
  type PaymentInitiationResponse,
  type PaymentVerificationResult,
  type PaymentGatewayProvider,
  evaluateProductOffer,
  placeAuctionBid,
  computeFinancialReconciliation,
} from "../../shared/commercePlatformHelpers.ts";
import { createAuditLog } from "./repositories.ts";

function normalizeCouponDiscountType(raw: unknown): "PERCENTAGE" | "FIXED" {
  const s = typeof raw === "string" ? raw.trim().toUpperCase() : "";
  if (s === "FIXED" || s === "FIXED_AMOUNT") return "FIXED";
  return "PERCENTAGE";
}

function mapSavedCartRow(r: typeof savedCarts.$inferSelect): SavedCartRecord {
  return {
    id: r.cartKey,
    userId: r.userId ?? null,
    sessionId: r.sessionId || undefined,
    title: r.title,
    items: (Array.isArray(r.items) ? r.items : []) as unknown as CartItem[],
    subtotal: Number(r.subtotal || 0),
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}

function mapPromotionRow(r: typeof promotions.$inferSelect): PromotionRecord {
  return {
    id: r.promoKey,
    title: r.title,
    code: r.code || undefined,
    description: r.description,
    promoType: r.promoType as PromotionRecord["promoType"],
    discountValue: Number(r.discountValue || 0),
    minPurchaseAmount: r.minPurchaseAmount != null ? Number(r.minPurchaseAmount) : undefined,
    minQuantity: r.minQuantity ?? undefined,
    eligibleCategoryIds: Array.isArray(r.eligibleCategoryIds) ? r.eligibleCategoryIds : [],
    eligibleProductIds: Array.isArray(r.eligibleProductIds) ? r.eligibleProductIds : [],
    eligibleTiers: Array.isArray(r.eligibleTiers) ? (r.eligibleTiers as BusinessTier[]) : [],
    bundleProductIds: Array.isArray(r.bundleProductIds) ? r.bundleProductIds : [],
    priority: r.priority,
    allowStacking: r.allowStacking,
    isExclusive: r.isExclusive,
    startDate: r.startDate,
    endDate: r.endDate,
    isActive: r.isActive,
  };
}

function mapCouponRow(r: typeof coupons.$inferSelect): CouponRecord {
  return {
    id: r.couponKey,
    code: r.code,
    description: r.description,
    discountType: normalizeCouponDiscountType(r.discountType),
    discountValue: Number(r.discountValue || 0),
    validFrom: r.validFrom,
    validUntil: r.validUntil,
    maxRedemptions: r.maxRedemptions,
    currentRedemptions: r.currentRedemptions,
    perUserLimit: r.perUserLimit,
    minPurchaseAmount: Number(r.minPurchaseAmount || 0),
    eligibleCustomerTiers: Array.isArray(r.eligibleCustomerTiers)
      ? (r.eligibleCustomerTiers as BusinessTier[])
      : undefined,
    restrictedProductIds: Array.isArray(r.restrictedProductIds)
      ? r.restrictedProductIds
      : undefined,
    isActive: r.isActive,
    usageHistory: (Array.isArray(r.usageHistory)
      ? r.usageHistory
      : []) as unknown as CouponUsageRecord[],
  };
}

function mapOfferRow(r: typeof negotiatedOffers.$inferSelect): NegotiatedOfferRecord {
  return {
    id: r.offerKey,
    offerNumber: r.offerNumber,
    productId: r.productId,
    productName: r.productName,
    catalogPrice: Number(r.catalogPrice || 0),
    customerOfferedPrice: Number(r.customerOfferedPrice || 0),
    quantity: r.quantity,
    customerUserId: r.customerUserId ?? null,
    customerName: r.customerName,
    customerEmail: r.customerEmail,
    customerPhone: r.customerPhone || undefined,
    minimumMarginFloor: Number(r.minimumMarginFloor || 0),
    counterOfferedPrice: r.counterOfferedPrice != null ? Number(r.counterOfferedPrice) : null,
    status: r.status as NegotiatedOfferRecord["status"],
    adminNotes: r.adminNotes || undefined,
    requiresSeniorApproval: r.requiresSeniorApproval,
    expiresAt: r.expiresAt,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}

function mapAuctionRow(r: typeof auctions.$inferSelect): AuctionItemRecord {
  return {
    id: r.auctionKey,
    auctionCode: r.auctionCode,
    productId: r.productId,
    productName: r.productName,
    productImage: r.productImage,
    conditionDescription: r.conditionDescription,
    startingBid: Number(r.startingBid || 0),
    reservePrice: Number(r.reservePrice || 0),
    currentLeadingBid: Number(r.currentLeadingBid || 0),
    minimumBidIncrement: Number(r.minimumBidIncrement || 0),
    totalBidsCount: r.totalBidsCount,
    leadingBidderId: r.leadingBidderId ?? null,
    leadingBidderName: r.leadingBidderName ?? null,
    openingTime: r.openingTime,
    closingTime: r.closingTime,
    status: r.status as AuctionItemRecord["status"],
    publishedConditions: (r.publishedConditions || {
      buyersPremiumPercent: 5,
      inspectionPeriodDays: 3,
      asIsClause: "",
      depositRequiredOnWinPercent: 50,
    }) as AuctionItemRecord["publishedConditions"],
    reviewNotes: r.reviewNotes || undefined,
    bidHistory: (Array.isArray(r.bidHistory) ? r.bidHistory : []) as unknown as AuctionBidRecord[],
  };
}

function mapAdRow(r: typeof storefrontAds.$inferSelect): AdRecord {
  return {
    id: r.adKey,
    title: r.title,
    campaignId: r.campaignId || undefined,
    placement: r.placement as AdPlacement,
    headline: r.headline,
    subheadline: r.subheadline || undefined,
    ctaText: r.ctaText,
    ctaUrl: r.ctaUrl,
    mediaUrl: r.mediaUrl,
    mediaType: (r.mediaType === "VIDEO" ? "VIDEO" : "IMAGE"),
    backgroundColor: r.backgroundColor || undefined,
    textColor: r.textColor || undefined,
    isActive: r.isActive,
    startAt: r.startAt,
    endAt: r.endAt,
    impressions: r.impressions,
    clicks: r.clicks,
    conversions: r.conversions,
    priority: r.priority,
  };
}

function mapPopupRow(r: typeof storefrontPopups.$inferSelect): PopupRecord {
  return {
    id: r.popupKey,
    title: r.title,
    headline: r.headline,
    bodyText: r.bodyText,
    imageUrl: r.imageUrl || undefined,
    displayLocation: r.displayLocation as PopupRecord["displayLocation"],
    triggerTiming: r.triggerTiming as PopupRecord["triggerTiming"],
    customerSegment: r.customerSegment as PopupRecord["customerSegment"],
    frequency: r.frequency as PopupRecord["frequency"],
    dismissalBehavior: r.dismissalBehavior as PopupRecord["dismissalBehavior"],
    promotionCode: r.promotionCode || undefined,
    actionUrl: r.actionUrl || undefined,
    actionButtonText: r.actionButtonText,
    expiresAt: r.expiresAt,
    isActive: r.isActive,
    isCheckoutSuppressed: true,
    impressionsCount: r.impressionsCount,
    dismissalsCount: r.dismissalsCount,
    clicksCount: r.clicksCount,
  };
}

function mapCampaignRow(r: typeof marketingCampaigns.$inferSelect): MarketingCampaignRecord {
  const tp = (r.trackingParameters || {}) as Record<string, string>;
  return {
    id: r.campaignKey,
    slug: r.slug,
    name: r.name,
    tagline: r.tagline,
    heroBannerUrl: r.heroBannerUrl,
    description: r.description,
    targetSegment: r.targetSegment,
    promotionalProductIds: Array.isArray(r.promotionalProductIds) ? r.promotionalProductIds : [],
    discountBadgeText: r.discountBadgeText || undefined,
    highlightColor: r.highlightColor || "#0d9488",
    trackingParameters: {
      utmSource: tp.utmSource || "innovista",
      utmMedium: tp.utmMedium || "showcase",
      utmCampaign: tp.utmCampaign || r.slug,
    },
    inquiriesCount: r.inquiriesCount,
    ordersCount: r.ordersCount,
    conversions: r.conversions,
    totalRevenue: Number(r.totalRevenue || 0),
    budget: Number(r.budget || 0),
    startDate: r.startDate,
    endDate: r.endDate,
    status: r.status as MarketingCampaignRecord["status"],
  };
}

function mapGuideRow(r: typeof contentGuides.$inferSelect): ContentGuideItem {
  return {
    id: r.guideKey,
    slug: r.slug,
    guideType: r.guideType as ContentGuideItem["guideType"],
    title: r.title,
    subtitle: r.subtitle,
    heroImage: r.heroImage,
    author: r.author,
    readTimeMinutes: r.readTimeMinutes,
    tags: Array.isArray(r.tags) ? r.tags : [],
    canonicalUrl: r.canonicalUrl,
    metaDescription: r.metaDescription,
    sections: (Array.isArray(r.sections) ? r.sections : []) as ContentGuideItem["sections"],
    linkedProductIds: Array.isArray(r.linkedProductIds) ? r.linkedProductIds : undefined,
    updatedAt: r.updatedAt.toISOString(),
  };
}

// ============================================================================
// PHASE 041: SHOPPING CART & SAVED CARTS
// ============================================================================
export async function listSavedCarts(userId?: number | null): Promise<SavedCartRecord[]> {
  if (!isMemoryFallbackActive()) {
    try {
      const rows = userId
        ? await db.select().from(savedCarts).where(eq(savedCarts.userId, userId)).orderBy(desc(savedCarts.createdAt))
        : await db.select().from(savedCarts).orderBy(desc(savedCarts.createdAt));
      return rows.map(mapSavedCartRow);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  const store = getMemoryStore();
  return store.savedCarts.filter((c) => (userId ? c.userId === userId : true));
}

export async function saveCartRecord(input: {
  userId?: number | null;
  sessionId?: string;
  title: string;
  items: CartItem[];
}): Promise<SavedCartRecord> {
  const id = `cart-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;
  const subtotal = Math.round(
    input.items.reduce((acc, it) => acc + (it.unitPrice || 0) * it.quantity, 0) * 100
  ) / 100;
  const nowIso = new Date().toISOString();
  const title = input.title || `Saved Architectural Cart (${nowIso.slice(0, 10)})`;

  if (!isMemoryFallbackActive()) {
    try {
      const [inserted] = await db
        .insert(savedCarts)
        .values({
          cartKey: id,
          userId: input.userId ?? null,
          sessionId: input.sessionId || "",
          title,
          items: input.items as unknown as Array<Record<string, unknown>>,
          subtotal: String(subtotal),
        })
        .returning();
      if (inserted) return mapSavedCartRow(inserted);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  const store = getMemoryStore();
  const record: SavedCartRecord = {
    id,
    userId: input.userId ?? null,
    sessionId: input.sessionId,
    title,
    items: input.items,
    subtotal,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  store.savedCarts.unshift(record);
  return record;
}

export async function updateCartRecord(
  cartKey: string,
  userId: number | null | undefined,
  patch: { title?: string; items?: CartItem[] }
): Promise<SavedCartRecord | null> {
  const now = new Date();
  if (!isMemoryFallbackActive()) {
    try {
      const [existing] = await db
        .select()
        .from(savedCarts)
        .where(
          userId
            ? and(eq(savedCarts.cartKey, cartKey), eq(savedCarts.userId, userId))
            : eq(savedCarts.cartKey, cartKey)
        )
        .limit(1);
      if (existing) {
        const nextItems =
          Array.isArray(patch.items)
            ? patch.items
            : ((Array.isArray(existing.items) ? existing.items : []) as unknown as CartItem[]);
        const nextSubtotal =
          Math.round(nextItems.reduce((acc, it) => acc + (Number(it.unitPrice) || 0) * (Number(it.quantity) || 1), 0) * 100) /
          100;
        const [updated] = await db
          .update(savedCarts)
          .set({
            title: patch.title !== undefined ? patch.title : existing.title,
            items: nextItems as unknown as Array<Record<string, unknown>>,
            subtotal: String(nextSubtotal),
            updatedAt: now,
          })
          .where(eq(savedCarts.id, existing.id))
          .returning();
        if (updated) return mapSavedCartRow(updated);
      }
      return null;
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  const store = getMemoryStore();
  const found = store.savedCarts.find(
    (c) => c.id === cartKey && (userId ? c.userId === userId : true)
  );
  if (!found) return null;
  if (patch.title !== undefined) found.title = patch.title;
  if (Array.isArray(patch.items)) {
    found.items = patch.items;
    found.subtotal =
      Math.round(
        patch.items.reduce((acc, it) => acc + (Number(it.unitPrice) || 0) * (Number(it.quantity) || 1), 0) * 100
      ) / 100;
  }
  found.updatedAt = now.toISOString();
  return found;
}

export async function deleteSavedCart(id: string): Promise<boolean> {
  if (!isMemoryFallbackActive()) {
    try {
      const deleted = await db
        .delete(savedCarts)
        .where(eq(savedCarts.cartKey, id))
        .returning({ cartKey: savedCarts.cartKey });
      if (deleted.length > 0) return true;
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  const store = getMemoryStore();
  const idx = store.savedCarts.findIndex((c) => c.id === id);
  if (idx >= 0) {
    store.savedCarts.splice(idx, 1);
    return true;
  }
  return false;
}

// ============================================================================
// PHASE 043: PROMOTIONS ENGINE
// ============================================================================
export async function listPromotions(activeOnly = false): Promise<PromotionRecord[]> {
  const now = new Date();
  const filterFn = (p: PromotionRecord) => {
    if (!activeOnly) return true;
    return p.isActive && new Date(p.startDate) <= now && new Date(p.endDate) >= now;
  };

  if (!isMemoryFallbackActive()) {
    try {
      const rows = await db.select().from(promotions).orderBy(desc(promotions.priority), desc(promotions.createdAt));
      return rows.map(mapPromotionRow).filter(filterFn);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  const store = getMemoryStore();
  return store.promotions.filter(filterFn);
}

export async function createPromotion(promo: Omit<PromotionRecord, "id">): Promise<PromotionRecord> {
  const id = `PROMO-${Date.now().toString(36).toUpperCase()}`;
  const nowIso = new Date().toISOString();
  const endDefault = new Date(Date.now() + 90 * 86400_000).toISOString();
  const normalized: PromotionRecord = {
    ...promo,
    id,
    title: String(promo.title || "Promotional Rule").trim(),
    description: String(promo.description || "").trim(),
    promoType: promo.promoType || "PERCENTAGE_DISCOUNT",
    discountValue: Number(promo.discountValue ?? 10),
    minPurchaseAmount: promo.minPurchaseAmount !== undefined ? Number(promo.minPurchaseAmount) : 0,
    minQuantity: promo.minQuantity !== undefined ? Number(promo.minQuantity) : 1,
    priority: Number(promo.priority ?? 5),
    allowStacking: promo.allowStacking !== false,
    isExclusive: Boolean(promo.isExclusive),
    startDate: promo.startDate || nowIso,
    endDate: promo.endDate || endDefault,
    isActive: promo.isActive !== false,
  };

  if (!isMemoryFallbackActive()) {
    try {
      const [inserted] = await db
        .insert(promotions)
        .values({
          promoKey: normalized.id,
          code: normalized.code || "",
          title: normalized.title,
          description: normalized.description,
          promoType: normalized.promoType,
          discountValue: String(normalized.discountValue),
          minPurchaseAmount: String(normalized.minPurchaseAmount ?? 0),
          minQuantity: normalized.minQuantity ?? 1,
          eligibleCategoryIds: normalized.eligibleCategoryIds || [],
          eligibleProductIds: normalized.eligibleProductIds || [],
          eligibleTiers: (normalized.eligibleTiers || []) as string[],
          bundleProductIds: normalized.bundleProductIds || [],
          priority: normalized.priority,
          allowStacking: normalized.allowStacking,
          isExclusive: normalized.isExclusive,
          startDate: normalized.startDate,
          endDate: normalized.endDate,
          isActive: normalized.isActive,
        })
        .returning();
      if (inserted) return mapPromotionRow(inserted);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  const store = getMemoryStore();
  store.promotions.unshift(normalized);
  return normalized;
}

export async function updatePromotion(
  id: string,
  patch: Partial<PromotionRecord>
): Promise<PromotionRecord | null> {
  if (!isMemoryFallbackActive()) {
    try {
      const [existing] = await db.select().from(promotions).where(eq(promotions.promoKey, id)).limit(1);
      if (existing) {
        const updateSet: Partial<typeof promotions.$inferInsert> = { updatedAt: new Date() };
        if (patch.title !== undefined) updateSet.title = String(patch.title).trim();
        if (patch.code !== undefined) updateSet.code = String(patch.code).trim();
        if (patch.description !== undefined) updateSet.description = String(patch.description);
        if (patch.promoType !== undefined) updateSet.promoType = patch.promoType;
        if (patch.discountValue !== undefined) updateSet.discountValue = String(Number(patch.discountValue));
        if (patch.minPurchaseAmount !== undefined) {
          updateSet.minPurchaseAmount = String(Number(patch.minPurchaseAmount));
        }
        if (patch.minQuantity !== undefined) updateSet.minQuantity = Number(patch.minQuantity);
        if (patch.eligibleCategoryIds !== undefined) {
          updateSet.eligibleCategoryIds = patch.eligibleCategoryIds;
        }
        if (patch.eligibleProductIds !== undefined) {
          updateSet.eligibleProductIds = patch.eligibleProductIds;
        }
        if (patch.eligibleTiers !== undefined) updateSet.eligibleTiers = patch.eligibleTiers as string[];
        if (patch.bundleProductIds !== undefined) updateSet.bundleProductIds = patch.bundleProductIds;
        if (patch.priority !== undefined) updateSet.priority = Number(patch.priority);
        if (patch.allowStacking !== undefined) updateSet.allowStacking = Boolean(patch.allowStacking);
        if (patch.isExclusive !== undefined) updateSet.isExclusive = Boolean(patch.isExclusive);
        if (patch.startDate !== undefined) updateSet.startDate = patch.startDate;
        if (patch.endDate !== undefined) updateSet.endDate = patch.endDate;
        if (patch.isActive !== undefined) updateSet.isActive = Boolean(patch.isActive);

        const [updated] = await db
          .update(promotions)
          .set(updateSet)
          .where(eq(promotions.promoKey, id))
          .returning();
        if (updated) return mapPromotionRow(updated);
      } else {
        return null;
      }
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  const store = getMemoryStore();
  const promo = store.promotions.find((p) => p.id === id);
  if (!promo) return null;
  Object.assign(promo, patch, { id: promo.id });
  return promo;
}

export async function deletePromotion(id: string): Promise<boolean> {
  if (!isMemoryFallbackActive()) {
    try {
      const deleted = await db
        .delete(promotions)
        .where(eq(promotions.promoKey, id))
        .returning({ promoKey: promotions.promoKey });
      if (deleted.length > 0) return true;
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  const store = getMemoryStore();
  const idx = store.promotions.findIndex((p) => p.id === id);
  if (idx >= 0) {
    store.promotions.splice(idx, 1);
    return true;
  }
  return false;
}

// ============================================================================
// PHASE 044: COUPON MANAGEMENT
// ============================================================================
export async function listCoupons(): Promise<CouponRecord[]> {
  if (!isMemoryFallbackActive()) {
    try {
      const rows = await db.select().from(coupons).orderBy(desc(coupons.createdAt));
      return rows.map(mapCouponRow);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  const store = getMemoryStore();
  return store.coupons;
}

export async function createCoupon(
  coupon: Omit<CouponRecord, "id" | "currentRedemptions" | "usageHistory"> & {
    discountType?: string;
    discountValueLkr?: number;
    minOrderLkr?: number;
    maxUses?: number;
  }
): Promise<CouponRecord> {
  const cleanCode = String(coupon.code || "").trim().toUpperCase();
  const id = `COUPON-${cleanCode || Date.now().toString(36).toUpperCase()}`;
  const discountType = normalizeCouponDiscountType(coupon.discountType);
  const nowIso = new Date().toISOString();
  const defaultUntil = new Date(Date.now() + 180 * 86400_000).toISOString();
  const record: CouponRecord = {
    id,
    code: cleanCode,
    description: String(coupon.description || `Promotional voucher ${cleanCode}`).trim(),
    discountType,
    discountValue: Number(coupon.discountValue ?? coupon.discountValueLkr ?? 10),
    validFrom: coupon.validFrom || nowIso,
    validUntil: coupon.validUntil || defaultUntil,
    maxRedemptions: Math.max(1, Number(coupon.maxRedemptions ?? coupon.maxUses ?? 100)),
    currentRedemptions: 0,
    perUserLimit: Math.max(1, Number(coupon.perUserLimit ?? 2)),
    minPurchaseAmount: Math.max(0, Number(coupon.minPurchaseAmount ?? coupon.minOrderLkr ?? 0)),
    eligibleCustomerTiers: coupon.eligibleCustomerTiers,
    restrictedProductIds: coupon.restrictedProductIds,
    isActive: coupon.isActive !== false,
    usageHistory: [],
  };

  if (!isMemoryFallbackActive()) {
    try {
      const [inserted] = await db
        .insert(coupons)
        .values({
          couponKey: record.id,
          code: record.code,
          description: record.description,
          discountType: record.discountType,
          discountValue: String(record.discountValue),
          validFrom: record.validFrom,
          validUntil: record.validUntil,
          maxRedemptions: record.maxRedemptions,
          currentRedemptions: 0,
          perUserLimit: record.perUserLimit,
          minPurchaseAmount: String(record.minPurchaseAmount),
          eligibleCustomerTiers: (record.eligibleCustomerTiers || []) as string[],
          restrictedProductIds: record.restrictedProductIds || [],
          isActive: record.isActive,
          usageHistory: [],
        })
        .onConflictDoUpdate({
          target: coupons.code,
          set: {
            description: record.description,
            discountType: record.discountType,
            discountValue: String(record.discountValue),
            validFrom: record.validFrom,
            validUntil: record.validUntil,
            maxRedemptions: record.maxRedemptions,
            perUserLimit: record.perUserLimit,
            minPurchaseAmount: String(record.minPurchaseAmount),
            isActive: record.isActive,
            updatedAt: new Date(),
          },
        })
        .returning();
      if (inserted) return mapCouponRow(inserted);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  const store = getMemoryStore();
  const existingIdx = store.coupons.findIndex((c) => c.code.toUpperCase() === record.code);
  if (existingIdx >= 0) {
    store.coupons[existingIdx] = {
      ...record,
      id: store.coupons[existingIdx].id,
      currentRedemptions: store.coupons[existingIdx].currentRedemptions,
      usageHistory: store.coupons[existingIdx].usageHistory,
    };
    return store.coupons[existingIdx];
  }
  store.coupons.unshift(record);
  return record;
}

export async function updateCoupon(
  codeOrId: string,
  patch: Partial<CouponRecord> & { discountType?: string }
): Promise<CouponRecord | null> {
  const cleanTarget = codeOrId.trim().toUpperCase();
  if (!isMemoryFallbackActive()) {
    try {
      const [existing] = await db
        .select()
        .from(coupons)
        .where(or(eq(coupons.code, cleanTarget), eq(coupons.couponKey, codeOrId.trim())))
        .limit(1);
      if (!existing) return null;

      const nextCode =
        patch.code !== undefined && patch.code.trim()
          ? patch.code.trim().toUpperCase()
          : existing.code;

      const updateSet: Partial<typeof coupons.$inferInsert> = { updatedAt: new Date() };
      if (nextCode !== existing.code) updateSet.code = nextCode;
      if (patch.description !== undefined) updateSet.description = String(patch.description);
      if (patch.discountType !== undefined) {
        updateSet.discountType = normalizeCouponDiscountType(patch.discountType);
      }
      if (patch.discountValue !== undefined) updateSet.discountValue = String(Number(patch.discountValue));
      if (patch.validFrom !== undefined) updateSet.validFrom = patch.validFrom;
      if (patch.validUntil !== undefined) updateSet.validUntil = patch.validUntil;
      if (patch.maxRedemptions !== undefined) {
        updateSet.maxRedemptions = Math.max(1, Number(patch.maxRedemptions));
      }
      if (patch.perUserLimit !== undefined) updateSet.perUserLimit = Math.max(1, Number(patch.perUserLimit));
      if (patch.minPurchaseAmount !== undefined) {
        updateSet.minPurchaseAmount = String(Math.max(0, Number(patch.minPurchaseAmount)));
      }
      if (patch.eligibleCustomerTiers !== undefined) {
        updateSet.eligibleCustomerTiers = patch.eligibleCustomerTiers as string[];
      }
      if (patch.restrictedProductIds !== undefined) {
        updateSet.restrictedProductIds = patch.restrictedProductIds;
      }
      if (patch.isActive !== undefined) updateSet.isActive = Boolean(patch.isActive);

      const [updated] = await db
        .update(coupons)
        .set(updateSet)
        .where(eq(coupons.id, existing.id))
        .returning();
      if (updated) return mapCouponRow(updated);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  const store = getMemoryStore();
  const coupon = store.coupons.find(
    (c) => c.code.toUpperCase() === cleanTarget || c.id.toUpperCase() === cleanTarget
  );
  if (!coupon) return null;
  const normalizedPatch: Partial<CouponRecord> = { ...patch };
  if (patch.discountType !== undefined) {
    normalizedPatch.discountType = normalizeCouponDiscountType(patch.discountType);
  }
  if (patch.code !== undefined && patch.code.trim()) {
    normalizedPatch.code = patch.code.trim().toUpperCase();
  }
  Object.assign(coupon, normalizedPatch, { id: coupon.id });
  return coupon;
}

export async function deleteCoupon(codeOrId: string): Promise<boolean> {
  const cleanTarget = codeOrId.trim().toUpperCase();
  if (!isMemoryFallbackActive()) {
    try {
      const deleted = await db
        .delete(coupons)
        .where(or(eq(coupons.code, cleanTarget), eq(coupons.couponKey, codeOrId.trim())))
        .returning({ code: coupons.code });
      if (deleted.length > 0) return true;
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  const store = getMemoryStore();
  const idx = store.coupons.findIndex(
    (c) => c.code.toUpperCase() === cleanTarget || c.id.toUpperCase() === cleanTarget
  );
  if (idx >= 0) {
    store.coupons.splice(idx, 1);
    return true;
  }
  return false;
}

export async function recordCouponRedemption(
  code: string,
  redemption: { userId: number | null; orderNumber: string; discountAmount: number }
): Promise<boolean> {
  const cleanCode = code.trim().toUpperCase();
  if (!isMemoryFallbackActive()) {
    try {
      const [coupon] = await db.select().from(coupons).where(eq(coupons.code, cleanCode)).limit(1);
      if (!coupon || !coupon.isActive || coupon.currentRedemptions >= coupon.maxRedemptions) {
        return false;
      }
      const history = Array.isArray(coupon.usageHistory) ? coupon.usageHistory : [];
      const nextHistory = [
        {
          userId: redemption.userId,
          orderNumber: redemption.orderNumber,
          discountAmount: redemption.discountAmount,
          usedAt: new Date().toISOString(),
        },
        ...history,
      ];
      await db
        .update(coupons)
        .set({
          currentRedemptions: coupon.currentRedemptions + 1,
          usageHistory: nextHistory,
          updatedAt: new Date(),
        })
        .where(eq(coupons.id, coupon.id));
      return true;
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  const store = getMemoryStore();
  const coupon = store.coupons.find((c) => c.code.toUpperCase() === cleanCode);
  if (!coupon || !coupon.isActive || coupon.currentRedemptions >= coupon.maxRedemptions) {
    return false;
  }
  coupon.currentRedemptions += 1;
  coupon.usageHistory.unshift({
    userId: redemption.userId,
    orderNumber: redemption.orderNumber,
    discountAmount: redemption.discountAmount,
    usedAt: new Date().toISOString(),
  });
  return true;
}

// ============================================================================
// PHASE 045: NEGOTIATED PRODUCT OFFERS
// ============================================================================
export async function listNegotiatedOffers(customerUserId?: number): Promise<NegotiatedOfferRecord[]> {
  if (!isMemoryFallbackActive()) {
    try {
      const rows = customerUserId
        ? await db
            .select()
            .from(negotiatedOffers)
            .where(eq(negotiatedOffers.customerUserId, customerUserId))
            .orderBy(desc(negotiatedOffers.createdAt))
        : await db.select().from(negotiatedOffers).orderBy(desc(negotiatedOffers.createdAt));
      return rows.map(mapOfferRow);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  const store = getMemoryStore();
  return store.negotiatedOffers.filter((o) =>
    customerUserId ? o.customerUserId === customerUserId : true
  );
}

export async function createNegotiatedOffer(input: {
  productId: string;
  productName: string;
  catalogPrice: number;
  customerOfferedPrice: number;
  quantity: number;
  customerUserId?: number | null;
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  minimumMarginFloor?: number;
}): Promise<NegotiatedOfferRecord> {
  const now = new Date();
  const offerNumber = `OFF-${now.getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
  const floor = input.minimumMarginFloor || Math.round(input.catalogPrice * 0.75 * 100) / 100;
  const evaluation = evaluateProductOffer(input.catalogPrice, input.customerOfferedPrice, floor);

  let status: NegotiatedOfferRecord["status"] = "PENDING_REVIEW";
  let counterOfferedPrice: number | null = null;
  if (evaluation.autoAccept) {
    status = "ACCEPTED";
  } else if (evaluation.counterPrice) {
    status = "COUNTER_OFFERED";
    counterOfferedPrice = evaluation.counterPrice;
  } else if (evaluation.autoReject) {
    status = "REJECTED";
  }

  let record: NegotiatedOfferRecord = {
    id: offerNumber,
    offerNumber,
    productId: input.productId,
    productName: input.productName,
    catalogPrice: input.catalogPrice,
    customerOfferedPrice: input.customerOfferedPrice,
    quantity: input.quantity || 1,
    customerUserId: input.customerUserId,
    customerName: input.customerName,
    customerEmail: input.customerEmail,
    customerPhone: input.customerPhone,
    minimumMarginFloor: floor,
    counterOfferedPrice,
    status,
    adminNotes: evaluation.reason,
    requiresSeniorApproval: evaluation.requiresSeniorApproval,
    expiresAt: new Date(now.getTime() + 48 * 3600_000).toISOString(),
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
  };

  let persisted = false;
  if (!isMemoryFallbackActive()) {
    try {
      const [inserted] = await db
        .insert(negotiatedOffers)
        .values({
          offerKey: record.id,
          offerNumber: record.offerNumber,
          productId: record.productId,
          productName: record.productName,
          catalogPrice: String(record.catalogPrice),
          customerOfferedPrice: String(record.customerOfferedPrice),
          quantity: record.quantity,
          customerUserId: record.customerUserId ?? null,
          customerName: record.customerName,
          customerEmail: record.customerEmail,
          customerPhone: record.customerPhone || "",
          minimumMarginFloor: String(record.minimumMarginFloor),
          counterOfferedPrice:
            record.counterOfferedPrice != null ? String(record.counterOfferedPrice) : null,
          status: record.status,
          adminNotes: record.adminNotes || "",
          requiresSeniorApproval: record.requiresSeniorApproval,
          expiresAt: record.expiresAt,
        })
        .returning();
      if (inserted) {
        record = mapOfferRow(inserted);
        persisted = true;
      }
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  if (!persisted) {
    const store = getMemoryStore();
    store.negotiatedOffers.unshift(record);
  }

  await createAuditLog({
    eventId: `EVT-OFFER-${Date.now()}`,
    actorEmail: input.customerEmail,
    actorRole: "customer",
    action: "NEGOTIATED_OFFER_SUBMITTED",
    category: "COMMERCE",
    status: status === "REJECTED" ? "FAILURE" : "SUCCESS",
    severity: evaluation.requiresSeniorApproval ? "WARNING" : "INFO",
    details: `Offer ${offerNumber} submitted for ${input.productName}: ${input.customerOfferedPrice} (Catalog: ${input.catalogPrice})`,
    metadata: { offerNumber, status, evaluation },
  }).catch(() => null);

  return record;
}

export async function decideNegotiatedOffer(
  id: string,
  decision: {
    status: "ACCEPTED" | "COUNTER_OFFERED" | "REJECTED" | "CONVERTED_TO_ORDER";
    counterOfferedPrice?: number;
    adminNotes?: string;
    adminUserId?: number;
  }
): Promise<NegotiatedOfferRecord | null> {
  if (!isMemoryFallbackActive()) {
    try {
      const [existing] = await db
        .select()
        .from(negotiatedOffers)
        .where(or(eq(negotiatedOffers.offerKey, id), eq(negotiatedOffers.offerNumber, id)))
        .limit(1);
      if (!existing) return null;
      const updateSet: Partial<typeof negotiatedOffers.$inferInsert> = {
        status: decision.status,
        updatedAt: new Date(),
      };
      if (decision.counterOfferedPrice !== undefined) {
        updateSet.counterOfferedPrice = String(decision.counterOfferedPrice);
      }
      if (decision.adminNotes !== undefined) {
        updateSet.adminNotes = decision.adminNotes;
      }
      const [updated] = await db
        .update(negotiatedOffers)
        .set(updateSet)
        .where(eq(negotiatedOffers.id, existing.id))
        .returning();
      if (updated) return mapOfferRow(updated);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  const store = getMemoryStore();
  const offer = store.negotiatedOffers.find((o) => o.id === id || o.offerNumber === id);
  if (!offer) return null;
  offer.status = decision.status;
  if (decision.counterOfferedPrice !== undefined) {
    offer.counterOfferedPrice = decision.counterOfferedPrice;
  }
  if (decision.adminNotes) {
    offer.adminNotes = decision.adminNotes;
  }
  offer.updatedAt = new Date().toISOString();
  return offer;
}

// ============================================================================
// PHASE 046: CONTROLLED BIDDING & AUCTION ENGINE
// ============================================================================
export async function listAuctions(status?: string): Promise<AuctionItemRecord[]> {
  if (!isMemoryFallbackActive()) {
    try {
      const rows = status
        ? await db.select().from(auctions).where(eq(auctions.status, status)).orderBy(desc(auctions.createdAt))
        : await db.select().from(auctions).orderBy(desc(auctions.createdAt));
      return rows.map(mapAuctionRow);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  const store = getMemoryStore();
  return store.auctions.filter((a) => (status ? a.status === status : true));
}

export async function getAuctionById(id: string): Promise<AuctionItemRecord | null> {
  if (!isMemoryFallbackActive()) {
    try {
      const [row] = await db
        .select()
        .from(auctions)
        .where(or(eq(auctions.auctionKey, id), eq(auctions.auctionCode, id)))
        .limit(1);
      return row ? mapAuctionRow(row) : null;
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  const store = getMemoryStore();
  return store.auctions.find((a) => a.id === id || a.auctionCode === id) || null;
}

export async function placeAuctionBidAction(
  auctionId: string,
  userId: number,
  bidderName: string,
  bidAmount: number
): Promise<{ success: boolean; error?: string; auction?: AuctionItemRecord }> {
  const auction = await getAuctionById(auctionId);
  if (!auction) return { success: false, error: "Auction not found" };

  const res = placeAuctionBid(auction, userId, bidderName, bidAmount);
  if (!res.success || !res.updatedAuction) {
    return { success: false, error: res.error };
  }

  let savedAuction = res.updatedAuction;
  let persisted = false;
  if (!isMemoryFallbackActive()) {
    try {
      const [updated] = await db
        .update(auctions)
        .set({
          currentLeadingBid: String(savedAuction.currentLeadingBid),
          leadingBidderId: savedAuction.leadingBidderId ?? null,
          leadingBidderName: savedAuction.leadingBidderName ?? null,
          totalBidsCount: savedAuction.totalBidsCount,
          bidHistory: savedAuction.bidHistory as unknown as Array<Record<string, unknown>>,
          updatedAt: new Date(),
        })
        .where(eq(auctions.auctionKey, auction.id))
        .returning();
      if (updated) {
        savedAuction = mapAuctionRow(updated);
        persisted = true;
      }
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  if (!persisted) {
    const store = getMemoryStore();
    const idx = store.auctions.findIndex((a) => a.id === auction.id);
    if (idx >= 0) {
      store.auctions[idx] = savedAuction;
    }
  }

  await createAuditLog({
    eventId: `EVT-BID-${Date.now()}`,
    actorUserId: userId,
    actorEmail: bidderName,
    actorRole: "customer",
    action: "AUCTION_BID_PLACED",
    category: "COMMERCE",
    status: "SUCCESS",
    severity: "INFO",
    details: `Bid of ${bidAmount} placed on ${auction.productName} (${auction.auctionCode})`,
    metadata: { auctionId: auction.id, bidAmount },
  }).catch(() => null);

  return { success: true, auction: savedAuction };
}

export async function reviewAuctionWinnerAction(
  auctionId: string,
  approved: boolean,
  notes?: string
): Promise<AuctionItemRecord | null> {
  const nextStatus = approved ? "WINNER_APPROVED" : "CLOSED";
  if (!isMemoryFallbackActive()) {
    try {
      const [updated] = await db
        .update(auctions)
        .set({
          status: nextStatus,
          ...(notes ? { reviewNotes: notes } : {}),
          updatedAt: new Date(),
        })
        .where(or(eq(auctions.auctionKey, auctionId), eq(auctions.auctionCode, auctionId)))
        .returning();
      if (updated) return mapAuctionRow(updated);
      return null;
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  const store = getMemoryStore();
  const auction = store.auctions.find((a) => a.id === auctionId || a.auctionCode === auctionId);
  if (!auction) return null;
  auction.status = nextStatus;
  if (notes) {
    auction.reviewNotes = notes;
  }
  return auction;
}

// ============================================================================
// PHASE 047: ADVERTISEMENT MANAGEMENT
// ============================================================================
export async function listAds(placement?: string, activeOnly = false): Promise<AdRecord[]> {
  const now = new Date();
  const filterFn = (a: AdRecord) => {
    if (placement && a.placement !== placement) return false;
    if (activeOnly) {
      return a.isActive && new Date(a.startAt) <= now && new Date(a.endAt) >= now;
    }
    return true;
  };

  if (!isMemoryFallbackActive()) {
    try {
      const rows = await db
        .select()
        .from(storefrontAds)
        .orderBy(desc(storefrontAds.priority), desc(storefrontAds.createdAt));
      return rows.map(mapAdRow).filter(filterFn);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  const store = getMemoryStore();
  return store.ads.filter(filterFn);
}

export async function createAd(
  ad: Omit<AdRecord, "id" | "impressions" | "clicks" | "conversions">
): Promise<AdRecord> {
  const id = `AD-${Date.now().toString(36).toUpperCase()}`;
  const nowIso = new Date().toISOString();
  const defaultEnd = new Date(Date.now() + 180 * 86400_000).toISOString();
  const record: AdRecord = {
    ...ad,
    id,
    title: String(ad.title || ad.headline || "Storefront Banner").trim(),
    headline: String(ad.headline || ad.title || "Architectural Offer").trim(),
    placement: ad.placement || "HOMEPAGE_BANNER",
    ctaText: ad.ctaText || "Explore Offer",
    ctaUrl: ad.ctaUrl || "/shop",
    mediaUrl: ad.mediaUrl || "",
    mediaType: ad.mediaType === "VIDEO" ? "VIDEO" : "IMAGE",
    isActive: ad.isActive !== false,
    startAt: ad.startAt || nowIso,
    endAt: ad.endAt || defaultEnd,
    priority: Number(ad.priority ?? 5),
    impressions: 0,
    clicks: 0,
    conversions: 0,
  };

  if (!isMemoryFallbackActive()) {
    try {
      const [inserted] = await db
        .insert(storefrontAds)
        .values({
          adKey: record.id,
          title: record.title,
          campaignId: record.campaignId || "",
          placement: record.placement,
          headline: record.headline,
          subheadline: record.subheadline || "",
          ctaText: record.ctaText,
          ctaUrl: record.ctaUrl,
          mediaUrl: record.mediaUrl,
          mediaType: record.mediaType,
          backgroundColor: record.backgroundColor || "#22577a",
          textColor: record.textColor || "#ffffff",
          isActive: record.isActive,
          startAt: record.startAt,
          endAt: record.endAt,
          impressions: 0,
          clicks: 0,
          conversions: 0,
          priority: record.priority,
        })
        .returning();
      if (inserted) return mapAdRow(inserted);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  const store = getMemoryStore();
  store.ads.unshift(record);
  return record;
}

export async function updateAd(id: string, patch: Partial<AdRecord>): Promise<AdRecord | null> {
  if (!isMemoryFallbackActive()) {
    try {
      const [existing] = await db
        .select()
        .from(storefrontAds)
        .where(eq(storefrontAds.adKey, id))
        .limit(1);
      if (!existing) return null;
      const updateSet: Partial<typeof storefrontAds.$inferInsert> = { updatedAt: new Date() };
      if (patch.title !== undefined) updateSet.title = String(patch.title);
      if (patch.campaignId !== undefined) updateSet.campaignId = patch.campaignId;
      if (patch.placement !== undefined) updateSet.placement = patch.placement;
      if (patch.headline !== undefined) updateSet.headline = String(patch.headline);
      if (patch.subheadline !== undefined) updateSet.subheadline = String(patch.subheadline);
      if (patch.ctaText !== undefined) updateSet.ctaText = String(patch.ctaText);
      if (patch.ctaUrl !== undefined) updateSet.ctaUrl = String(patch.ctaUrl);
      if (patch.mediaUrl !== undefined) updateSet.mediaUrl = String(patch.mediaUrl);
      if (patch.mediaType !== undefined) updateSet.mediaType = patch.mediaType;
      if (patch.backgroundColor !== undefined) updateSet.backgroundColor = patch.backgroundColor;
      if (patch.textColor !== undefined) updateSet.textColor = patch.textColor;
      if (patch.isActive !== undefined) updateSet.isActive = Boolean(patch.isActive);
      if (patch.startAt !== undefined) updateSet.startAt = patch.startAt;
      if (patch.endAt !== undefined) updateSet.endAt = patch.endAt;
      if (patch.priority !== undefined) updateSet.priority = Number(patch.priority);

      const [updated] = await db
        .update(storefrontAds)
        .set(updateSet)
        .where(eq(storefrontAds.id, existing.id))
        .returning();
      if (updated) return mapAdRow(updated);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  const store = getMemoryStore();
  const ad = store.ads.find((a) => a.id === id);
  if (!ad) return null;
  Object.assign(ad, patch, { id: ad.id });
  return ad;
}

export async function deleteAd(id: string): Promise<boolean> {
  if (!isMemoryFallbackActive()) {
    try {
      const deleted = await db
        .delete(storefrontAds)
        .where(eq(storefrontAds.adKey, id))
        .returning({ adKey: storefrontAds.adKey });
      if (deleted.length > 0) return true;
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  const store = getMemoryStore();
  const idx = store.ads.findIndex((a) => a.id === id);
  if (idx >= 0) {
    store.ads.splice(idx, 1);
    return true;
  }
  return false;
}

export async function recordAdInteraction(
  id: string,
  eventType: "impression" | "click" | "conversion"
): Promise<boolean> {
  if (!isMemoryFallbackActive()) {
    try {
      const [ad] = await db.select().from(storefrontAds).where(eq(storefrontAds.adKey, id)).limit(1);
      if (!ad) return false;
      const updateSet: Partial<typeof storefrontAds.$inferInsert> = {};
      if (eventType === "impression") updateSet.impressions = ad.impressions + 1;
      else if (eventType === "click") updateSet.clicks = ad.clicks + 1;
      else if (eventType === "conversion") updateSet.conversions = ad.conversions + 1;
      await db.update(storefrontAds).set(updateSet).where(eq(storefrontAds.id, ad.id));
      return true;
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  const store = getMemoryStore();
  const ad = store.ads.find((a) => a.id === id);
  if (!ad) return false;
  if (eventType === "impression") ad.impressions++;
  else if (eventType === "click") ad.clicks++;
  else if (eventType === "conversion") ad.conversions++;
  return true;
}

// ============================================================================
// PHASE 048: INTERACTIVE POPUP MANAGEMENT (CHECKOUT SUPPRESSION RULE)
// ============================================================================
export async function listPopups(activeOnly = false): Promise<PopupRecord[]> {
  const now = new Date();
  const filterFn = (p: PopupRecord) => {
    if (activeOnly) {
      return p.isActive && new Date(p.expiresAt) >= now;
    }
    return true;
  };
  if (!isMemoryFallbackActive()) {
    try {
      const rows = await db.select().from(storefrontPopups).orderBy(desc(storefrontPopups.createdAt));
      return rows.map(mapPopupRow).filter(filterFn);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  const store = getMemoryStore();
  return store.popups.filter(filterFn);
}

export async function createPopup(
  popup: Omit<PopupRecord, "id" | "impressionsCount" | "dismissalsCount" | "clicksCount" | "isCheckoutSuppressed">
): Promise<PopupRecord> {
  const id = `POPUP-${Date.now().toString(36).toUpperCase()}`;
  const defaultExpiry = new Date(Date.now() + 90 * 86400_000).toISOString();
  const record: PopupRecord = {
    ...popup,
    id,
    title: String(popup.title || popup.headline || "Interactive Popup").trim(),
    headline: String(popup.headline || popup.title || "Special Showcase Offer").trim(),
    bodyText: String(popup.bodyText || "").trim(),
    displayLocation: popup.displayLocation || "HOMEPAGE_ONLY",
    triggerTiming: popup.triggerTiming || "DELAY_10S",
    customerSegment: popup.customerSegment || "ALL",
    frequency: popup.frequency || "ONCE_PER_SESSION",
    dismissalBehavior: popup.dismissalBehavior || "DISMISS_7D",
    actionButtonText: popup.actionButtonText || "Claim Offer",
    expiresAt: popup.expiresAt || defaultExpiry,
    isActive: popup.isActive !== false,
    isCheckoutSuppressed: true,
    impressionsCount: 0,
    dismissalsCount: 0,
    clicksCount: 0,
  };

  if (!isMemoryFallbackActive()) {
    try {
      const [inserted] = await db
        .insert(storefrontPopups)
        .values({
          popupKey: record.id,
          title: record.title,
          headline: record.headline,
          bodyText: record.bodyText,
          imageUrl: record.imageUrl || "",
          displayLocation: record.displayLocation,
          triggerTiming: record.triggerTiming,
          customerSegment: record.customerSegment,
          frequency: record.frequency,
          dismissalBehavior: record.dismissalBehavior,
          promotionCode: record.promotionCode || "",
          actionUrl: record.actionUrl || "/shop",
          actionButtonText: record.actionButtonText,
          expiresAt: record.expiresAt,
          isActive: record.isActive,
          isCheckoutSuppressed: true,
          impressionsCount: 0,
          dismissalsCount: 0,
          clicksCount: 0,
        })
        .returning();
      if (inserted) return mapPopupRow(inserted);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  const store = getMemoryStore();
  store.popups.unshift(record);
  return record;
}

export async function updatePopup(id: string, patch: Partial<PopupRecord>): Promise<PopupRecord | null> {
  if (!isMemoryFallbackActive()) {
    try {
      const [existing] = await db
        .select()
        .from(storefrontPopups)
        .where(eq(storefrontPopups.popupKey, id))
        .limit(1);
      if (!existing) return null;
      const updateSet: Partial<typeof storefrontPopups.$inferInsert> = {
        isCheckoutSuppressed: true,
        updatedAt: new Date(),
      };
      if (patch.title !== undefined) updateSet.title = String(patch.title);
      if (patch.headline !== undefined) updateSet.headline = String(patch.headline);
      if (patch.bodyText !== undefined) updateSet.bodyText = String(patch.bodyText);
      if (patch.imageUrl !== undefined) updateSet.imageUrl = String(patch.imageUrl);
      if (patch.displayLocation !== undefined) updateSet.displayLocation = patch.displayLocation;
      if (patch.triggerTiming !== undefined) updateSet.triggerTiming = patch.triggerTiming;
      if (patch.customerSegment !== undefined) updateSet.customerSegment = patch.customerSegment;
      if (patch.frequency !== undefined) updateSet.frequency = patch.frequency;
      if (patch.dismissalBehavior !== undefined) updateSet.dismissalBehavior = patch.dismissalBehavior;
      if (patch.promotionCode !== undefined) updateSet.promotionCode = patch.promotionCode;
      if (patch.actionUrl !== undefined) updateSet.actionUrl = patch.actionUrl;
      if (patch.actionButtonText !== undefined) updateSet.actionButtonText = patch.actionButtonText;
      if (patch.expiresAt !== undefined) updateSet.expiresAt = patch.expiresAt;
      if (patch.isActive !== undefined) updateSet.isActive = Boolean(patch.isActive);

      const [updated] = await db
        .update(storefrontPopups)
        .set(updateSet)
        .where(eq(storefrontPopups.id, existing.id))
        .returning();
      if (updated) return mapPopupRow(updated);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  const store = getMemoryStore();
  const popup = store.popups.find((p) => p.id === id);
  if (!popup) return null;
  Object.assign(popup, patch, { id: popup.id, isCheckoutSuppressed: true });
  return popup;
}

export async function deletePopup(id: string): Promise<boolean> {
  if (!isMemoryFallbackActive()) {
    try {
      const deleted = await db
        .delete(storefrontPopups)
        .where(eq(storefrontPopups.popupKey, id))
        .returning({ popupKey: storefrontPopups.popupKey });
      if (deleted.length > 0) return true;
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  const store = getMemoryStore();
  const idx = store.popups.findIndex((p) => p.id === id);
  if (idx >= 0) {
    store.popups.splice(idx, 1);
    return true;
  }
  return false;
}

export async function recordPopupInteraction(
  id: string,
  eventType: "impression" | "dismiss" | "click"
): Promise<boolean> {
  if (!isMemoryFallbackActive()) {
    try {
      const [popup] = await db
        .select()
        .from(storefrontPopups)
        .where(eq(storefrontPopups.popupKey, id))
        .limit(1);
      if (!popup) return false;
      const updateSet: Partial<typeof storefrontPopups.$inferInsert> = {};
      if (eventType === "impression") updateSet.impressionsCount = popup.impressionsCount + 1;
      else if (eventType === "dismiss") updateSet.dismissalsCount = popup.dismissalsCount + 1;
      else if (eventType === "click") updateSet.clicksCount = popup.clicksCount + 1;
      await db.update(storefrontPopups).set(updateSet).where(eq(storefrontPopups.id, popup.id));
      return true;
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  const store = getMemoryStore();
  const popup = store.popups.find((p) => p.id === id);
  if (!popup) return false;
  if (eventType === "impression") popup.impressionsCount++;
  else if (eventType === "dismiss") popup.dismissalsCount++;
  else if (eventType === "click") popup.clicksCount++;
  return true;
}

// ============================================================================
// PHASE 049: MARKETING CAMPAIGN MANAGEMENT
// ============================================================================
export async function listCampaigns(): Promise<MarketingCampaignRecord[]> {
  if (!isMemoryFallbackActive()) {
    try {
      const rows = await db
        .select()
        .from(marketingCampaigns)
        .orderBy(desc(marketingCampaigns.createdAt));
      return rows.map(mapCampaignRow);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  const store = getMemoryStore();
  return store.campaigns;
}

export async function getCampaignBySlug(slug: string): Promise<MarketingCampaignRecord | null> {
  if (!isMemoryFallbackActive()) {
    try {
      const [row] = await db
        .select()
        .from(marketingCampaigns)
        .where(or(eq(marketingCampaigns.slug, slug), eq(marketingCampaigns.campaignKey, slug)))
        .limit(1);
      return row ? mapCampaignRow(row) : null;
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  const store = getMemoryStore();
  return store.campaigns.find((c) => c.slug === slug || c.id === slug) || null;
}

export async function createCampaign(
  camp: Omit<MarketingCampaignRecord, "id" | "inquiriesCount" | "ordersCount" | "totalRevenue">
): Promise<MarketingCampaignRecord> {
  const id = `CAMP-${Date.now().toString(36).toUpperCase()}`;
  const slugBase = String(camp.slug || camp.name || id)
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-|-$/g, "");
  const slug = slugBase || id.toLowerCase();
  const nowIso = new Date().toISOString();
  const endDefault = new Date(Date.now() + 90 * 86400_000).toISOString();
  const record: MarketingCampaignRecord = {
    ...camp,
    id,
    slug,
    name: String(camp.name || "Marketing Campaign").trim(),
    tagline: String(camp.tagline || "").trim(),
    heroBannerUrl: String(camp.heroBannerUrl || "/assets/products/hero-showroom.jpg"),
    description: String(camp.description || "").trim(),
    targetSegment: String(camp.targetSegment || "All Customers"),
    promotionalProductIds: Array.isArray(camp.promotionalProductIds) ? camp.promotionalProductIds : [],
    highlightColor: String(camp.highlightColor || "#0d9488"),
    trackingParameters: camp.trackingParameters || {
      utmSource: "innovista",
      utmMedium: "showcase",
      utmCampaign: slug,
    },
    budget: Number(camp.budget ?? 0),
    startDate: camp.startDate || nowIso,
    endDate: camp.endDate || endDefault,
    status: camp.status || "ACTIVE",
    inquiriesCount: 0,
    ordersCount: 0,
    totalRevenue: 0,
  };

  if (!isMemoryFallbackActive()) {
    try {
      const [inserted] = await db
        .insert(marketingCampaigns)
        .values({
          campaignKey: record.id,
          slug: record.slug,
          name: record.name,
          tagline: record.tagline,
          heroBannerUrl: record.heroBannerUrl,
          description: record.description,
          targetSegment: record.targetSegment,
          promotionalProductIds: record.promotionalProductIds,
          discountBadgeText: record.discountBadgeText || "",
          highlightColor: record.highlightColor || "#0d9488",
          trackingParameters: record.trackingParameters,
          inquiriesCount: 0,
          ordersCount: 0,
          conversions: 0,
          totalRevenue: "0.00",
          budget: String(record.budget),
          startDate: record.startDate,
          endDate: record.endDate,
          status: record.status,
        })
        .returning();
      if (inserted) return mapCampaignRow(inserted);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  const store = getMemoryStore();
  store.campaigns.unshift(record);
  return record;
}

export async function updateCampaign(
  id: string,
  patch: Partial<MarketingCampaignRecord>
): Promise<MarketingCampaignRecord | null> {
  if (!isMemoryFallbackActive()) {
    try {
      const [existing] = await db
        .select()
        .from(marketingCampaigns)
        .where(or(eq(marketingCampaigns.campaignKey, id), eq(marketingCampaigns.slug, id)))
        .limit(1);
      if (!existing) return null;
      const updateSet: Partial<typeof marketingCampaigns.$inferInsert> = { updatedAt: new Date() };
      if (patch.name !== undefined) updateSet.name = String(patch.name);
      if (patch.slug !== undefined && patch.slug.trim()) updateSet.slug = patch.slug.trim();
      if (patch.tagline !== undefined) updateSet.tagline = String(patch.tagline);
      if (patch.heroBannerUrl !== undefined) updateSet.heroBannerUrl = String(patch.heroBannerUrl);
      if (patch.description !== undefined) updateSet.description = String(patch.description);
      if (patch.targetSegment !== undefined) updateSet.targetSegment = String(patch.targetSegment);
      if (patch.promotionalProductIds !== undefined) {
        updateSet.promotionalProductIds = patch.promotionalProductIds;
      }
      if (patch.discountBadgeText !== undefined) {
        updateSet.discountBadgeText = patch.discountBadgeText;
      }
      if (patch.highlightColor !== undefined) {
        updateSet.highlightColor = String(patch.highlightColor);
      }
      if (patch.trackingParameters !== undefined) {
        updateSet.trackingParameters = patch.trackingParameters;
      }
      if (patch.budget !== undefined) updateSet.budget = String(Number(patch.budget));
      if (patch.startDate !== undefined) updateSet.startDate = patch.startDate;
      if (patch.endDate !== undefined) updateSet.endDate = patch.endDate;
      if (patch.status !== undefined) updateSet.status = patch.status;

      const [updated] = await db
        .update(marketingCampaigns)
        .set(updateSet)
        .where(eq(marketingCampaigns.id, existing.id))
        .returning();
      if (updated) return mapCampaignRow(updated);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  const store = getMemoryStore();
  const camp = store.campaigns.find((c) => c.id === id || c.slug === id);
  if (!camp) return null;
  Object.assign(camp, patch, { id: camp.id });
  return camp;
}

export async function deleteCampaign(id: string): Promise<boolean> {
  if (!isMemoryFallbackActive()) {
    try {
      const deleted = await db
        .delete(marketingCampaigns)
        .where(or(eq(marketingCampaigns.campaignKey, id), eq(marketingCampaigns.slug, id)))
        .returning({ campaignKey: marketingCampaigns.campaignKey });
      if (deleted.length > 0) return true;
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  const store = getMemoryStore();
  const idx = store.campaigns.findIndex((c) => c.id === id || c.slug === id);
  if (idx >= 0) {
    store.campaigns.splice(idx, 1);
    return true;
  }
  return false;
}

// ============================================================================
// PHASE 050: CONTENT GUIDES & SEO CMS
// ============================================================================
export async function listContentGuides(type?: string): Promise<ContentGuideItem[]> {
  if (!isMemoryFallbackActive()) {
    try {
      const rows = type
        ? await db
            .select()
            .from(contentGuides)
            .where(eq(contentGuides.guideType, type))
            .orderBy(asc(contentGuides.id))
        : await db.select().from(contentGuides).orderBy(asc(contentGuides.id));
      return rows.map(mapGuideRow);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  const store = getMemoryStore();
  return store.contentGuides.filter((g) => (type ? g.guideType === type : true));
}

export async function getContentGuideBySlug(slug: string): Promise<ContentGuideItem | null> {
  if (!isMemoryFallbackActive()) {
    try {
      const [row] = await db
        .select()
        .from(contentGuides)
        .where(or(eq(contentGuides.slug, slug), eq(contentGuides.guideKey, slug)))
        .limit(1);
      return row ? mapGuideRow(row) : null;
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  const store = getMemoryStore();
  return store.contentGuides.find((g) => g.slug === slug || g.id === slug) || null;
}

export async function upsertContentGuide(guide: ContentGuideItem): Promise<ContentGuideItem> {
  const now = new Date();
  const guideId = guide.id || `GUIDE-${Date.now().toString(36).toUpperCase()}`;
  const slug =
    guide.slug ||
    String(guide.title || guideId)
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/^-|-$/g, "");

  if (!isMemoryFallbackActive()) {
    try {
      const [saved] = await db
        .insert(contentGuides)
        .values({
          guideKey: guideId,
          slug,
          guideType: guide.guideType || "STYLE_GUIDE",
          title: guide.title,
          subtitle: guide.subtitle || "",
          heroImage: guide.heroImage || "",
          author: guide.author || "Innovista Studio",
          readTimeMinutes: guide.readTimeMinutes || 5,
          tags: guide.tags || [],
          canonicalUrl: guide.canonicalUrl || "",
          metaDescription: guide.metaDescription || "",
          sections: (guide.sections || []) as unknown as Array<Record<string, unknown>>,
          linkedProductIds: guide.linkedProductIds || [],
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: contentGuides.guideKey,
          set: {
            slug,
            guideType: guide.guideType || "STYLE_GUIDE",
            title: guide.title,
            subtitle: guide.subtitle || "",
            heroImage: guide.heroImage || "",
            author: guide.author || "Innovista Studio",
            readTimeMinutes: guide.readTimeMinutes || 5,
            tags: guide.tags || [],
            canonicalUrl: guide.canonicalUrl || "",
            metaDescription: guide.metaDescription || "",
            sections: (guide.sections || []) as unknown as Array<Record<string, unknown>>,
            linkedProductIds: guide.linkedProductIds || [],
            updatedAt: now,
          },
        })
        .returning();
      if (saved) return mapGuideRow(saved);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  const store = getMemoryStore();
  const idx = store.contentGuides.findIndex((g) => g.id === guideId || g.slug === slug);
  const nextItem: ContentGuideItem = { ...guide, id: guideId, slug, updatedAt: now.toISOString() };
  if (idx >= 0) {
    store.contentGuides[idx] = nextItem;
    return store.contentGuides[idx];
  } else {
    store.contentGuides.unshift(nextItem);
    return nextItem;
  }
}

export async function deleteContentGuide(idOrSlug: string): Promise<boolean> {
  if (!isMemoryFallbackActive()) {
    try {
      const deleted = await db
        .delete(contentGuides)
        .where(or(eq(contentGuides.guideKey, idOrSlug), eq(contentGuides.slug, idOrSlug)))
        .returning({ guideKey: contentGuides.guideKey });
      if (deleted.length > 0) return true;
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  const store = getMemoryStore();
  const idx = store.contentGuides.findIndex((g) => g.id === idOrSlug || g.slug === idOrSlug);
  if (idx >= 0) {
    store.contentGuides.splice(idx, 1);
    return true;
  }
  return false;
}

// ============================================================================
// PHASE 051: ENTERPRISE ORDER MANAGEMENT ENGINE
// ============================================================================
function mapEnterpriseOrderRow(r: typeof enterpriseOrders.$inferSelect): EnterpriseOrderRecord {
  return {
    id: r.id,
    orderNumber: r.orderNumber,
    orderType: r.orderType as OrderType,
    customerUserId: r.customerUserId ?? null,
    customerName: r.customerName,
    customerEmail: r.customerEmail,
    customerPhone: r.customerPhone || "",
    customerBusinessTier: (r.customerBusinessTier as BusinessTier) || "REGULAR",
    items: (Array.isArray(r.items) ? r.items : []) as unknown as EnterpriseOrderRecord["items"],
    financials: (r.financials || {}) as unknown as EnterpriseOrderRecord["financials"],
    orderStatus: r.orderStatus as OrderStatus,
    paymentStatus: r.paymentStatus as EnterpriseOrderRecord["paymentStatus"],
    paymentMethod: r.paymentMethod,
    shippingAddress: (r.shippingAddress || {}) as Record<string, string>,
    documents: (Array.isArray(r.documents) ? r.documents : []) as unknown as EnterpriseOrderRecord["documents"],
    notes: (Array.isArray(r.notes) ? r.notes : []) as unknown as EnterpriseOrderRecord["notes"],
    events: (Array.isArray(r.events) ? r.events : []) as unknown as EnterpriseOrderRecord["events"],
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}

function mapBankTransferRow(r: typeof bankTransfers.$inferSelect): BankTransferRecord {
  return {
    id: r.transferNumber,
    transferNumber: r.transferNumber,
    orderId: 0,
    orderNumber: r.orderNumber,
    depositorName: r.depositorName,
    bankName: r.bankName,
    transactionReference: r.transactionReference,
    transferAmount: Number(r.transferAmount || 0),
    depositDate: r.createdAt.toISOString().slice(0, 10),
    paymentSlipUrl: r.slipImageUrl || "",
    status: r.status as BankTransferRecord["status"],
    verifiedByUserId: r.verifiedByUserId ?? undefined,
    verificationNotes: r.verificationNotes || undefined,
    reviewedAt: r.reviewedAt ? r.reviewedAt.toISOString() : undefined,
    createdAt: r.createdAt.toISOString(),
  };
}

function mapInvoiceRow(r: typeof invoices.$inferSelect): InvoiceRecord {
  return {
    id: r.invoiceNumber,
    invoiceNumber: r.invoiceNumber,
    orderId: r.orderId,
    orderNumber: r.orderNumber,
    invoiceType: r.invoiceType as InvoiceType,
    version: r.version,
    issueDate: r.issueDate,
    dueDate: r.dueDate,
    currency: r.currency,
    customerDetails: (r.customerDetails || {}) as unknown as InvoiceRecord["customerDetails"],
    companyDetails: (r.companyDetails || {}) as unknown as InvoiceRecord["companyDetails"],
    lineItems: (Array.isArray(r.lineItems) ? r.lineItems : []) as unknown as InvoiceRecord["lineItems"],
    subtotal: Number(r.subtotal || 0),
    taxAmount: Number(r.taxAmount || 0),
    discountAmount: Number(r.discountAmount || 0),
    totalAmount: Number(r.totalAmount || 0),
    paidAmount: Number(r.paidAmount || 0),
    balanceDue: Number(r.balanceDue || 0),
    status: r.status as InvoiceRecord["status"],
    previousVersions: (Array.isArray(r.previousVersions)
      ? r.previousVersions
      : []) as unknown as InvoiceRecord["previousVersions"],
  };
}

function mapFinancialLedgerRow(r: typeof financialLedger.$inferSelect): FinancialLedgerEntry {
  return {
    id: r.entryNumber,
    entryNumber: r.entryNumber,
    entryType: r.entryType as FinancialLedgerEntry["entryType"],
    orderId: r.orderId,
    orderNumber: r.orderNumber,
    amount: Number(r.amount || 0),
    currency: r.currency,
    referenceId: r.referenceId,
    notes: r.notes || "",
    authorizedBy: r.authorizedBy,
    createdAt: r.createdAt.toISOString(),
  };
}

export async function listEnterpriseOrders(filters?: {
  customerUserId?: number;
  status?: string;
  orderType?: string;
}): Promise<EnterpriseOrderRecord[]> {
  if (!isMemoryFallbackActive()) {
    try {
      const conditions = [];
      if (filters?.customerUserId) conditions.push(eq(enterpriseOrders.customerUserId, filters.customerUserId));
      if (filters?.status) conditions.push(eq(enterpriseOrders.orderStatus, filters.status));
      if (filters?.orderType) conditions.push(eq(enterpriseOrders.orderType, filters.orderType));
      const rows =
        conditions.length > 0
          ? await db
              .select()
              .from(enterpriseOrders)
              .where(and(...conditions))
              .orderBy(desc(enterpriseOrders.createdAt))
          : await db.select().from(enterpriseOrders).orderBy(desc(enterpriseOrders.createdAt));
      return rows.map(mapEnterpriseOrderRow);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  const store = getMemoryStore();
  return store.enterpriseOrders.filter((o) => {
    if (filters?.customerUserId && o.customerUserId !== filters.customerUserId) return false;
    if (filters?.status && o.orderStatus !== filters.status) return false;
    if (filters?.orderType && o.orderType !== filters.orderType) return false;
    return true;
  });
}

export async function getEnterpriseOrderById(idOrNumber: string | number): Promise<EnterpriseOrderRecord | null> {
  if (!isMemoryFallbackActive()) {
    try {
      const numId = Number(idOrNumber);
      const rows = Number.isFinite(numId)
        ? await db
            .select()
            .from(enterpriseOrders)
            .where(or(eq(enterpriseOrders.id, numId), eq(enterpriseOrders.orderNumber, String(idOrNumber))))
            .limit(1)
        : await db
            .select()
            .from(enterpriseOrders)
            .where(eq(enterpriseOrders.orderNumber, String(idOrNumber)))
            .limit(1);
      if (rows[0]) return mapEnterpriseOrderRow(rows[0]);
      return null;
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  const store = getMemoryStore();
  return (
    store.enterpriseOrders.find(
      (o) => o.id === Number(idOrNumber) || o.orderNumber === String(idOrNumber)
    ) || null
  );
}

export async function createEnterpriseOrder(input: {
  orderType: OrderType;
  customerUserId: number | null;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  customerBusinessTier?: BusinessTier;
  items: CartItem[];
  financials: EnterpriseOrderRecord["financials"];
  paymentMethod: string;
  shippingAddress: Record<string, string>;
  notes?: string;
  currency?: string;
  idempotencyKey?: string;
}): Promise<EnterpriseOrderRecord> {
  const store = getMemoryStore();
  const idempotencyKey = input.idempotencyKey?.trim() || undefined;

  // F01: Deduplicate repeated submissions using idempotency key
  if (idempotencyKey) {
    const existingMem = store.enterpriseOrders.find((o) => o.idempotencyKey === idempotencyKey);
    if (existingMem) {
      return existingMem;
    }
  }

  const now = new Date();
  const existingNumbers = new Set(store.enterpriseOrders.map((o) => o.orderNumber.toUpperCase()));
  let orderNumber = "";
  for (let attempt = 0; attempt < 25; attempt++) {
    const rand = Math.floor(100000 + Math.random() * 900000);
    const candidate = `ORD-${now.getFullYear()}-${rand}`;
    if (!existingNumbers.has(candidate)) {
      orderNumber = candidate;
      break;
    }
  }
  if (!orderNumber) {
    orderNumber = `ORD-${now.getFullYear()}-${Date.now().toString(36).toUpperCase()}`;
  }

  const orderCurrency = String(input.currency || input.financials.currency || "LKR").trim().toUpperCase();
  const isDepositPlan = input.financials.depositPercent < 100 && input.financials.depositPercent > 0;
  const normalizedMethod = String(input.paymentMethod || "BANK_TRANSFER").trim().toUpperCase();
  // F05: Never mark CARD, COD, or BANK_TRANSFER as paid during order creation.
  const initialPaymentStatus: EnterpriseOrderRecord["paymentStatus"] =
    normalizedMethod === "TRADE_CREDIT" ? "PARTIALLY_PAID" : "UNPAID";
  const initialStatus: OrderStatus =
    normalizedMethod === "TRADE_CREDIT" ? "ADVANCE_PAID" : "PENDING_PAYMENT";

  const amountPaid = initialPaymentStatus === "UNPAID" ? 0 : Number(input.financials.amountPaid || 0);
  const totalAmount = Number(input.financials.totalOrderAmount || 0);
  // F02: For an unpaid order, outstanding balance equals the full order total.
  const balanceRemaining =
    initialPaymentStatus === "UNPAID"
      ? totalAmount
      : Math.max(0, totalAmount - amountPaid);

  const normalizedFinancials: EnterpriseOrderRecord["financials"] = {
    ...input.financials,
    currency: orderCurrency,
    amountPaid,
    balanceRemaining,
  };

  const nextId =
    store.enterpriseOrders.reduce((max, o) => Math.max(max, Number(o.id) || 0), 100) + 1;

  const orderRecord: EnterpriseOrderRecord = {
    id: nextId,
    orderNumber,
    idempotencyKey,
    orderType: input.orderType || "READY_STOCK",
    customerUserId: input.customerUserId,
    customerName: input.customerName,
    customerEmail: input.customerEmail,
    customerPhone: input.customerPhone,
    customerBusinessTier: input.customerBusinessTier || "REGULAR",
    items: input.items.map((it, idx) => ({
      id: `item-${idx + 1}`,
      productId: it.productId,
      productName: it.productName,
      itemType: it.itemType || "REGULAR",
      quantity: it.quantity,
      unitPrice: it.unitPrice,
      subtotal: Math.round(it.unitPrice * it.quantity * 100) / 100,
      customization: it.customization,
      productionStatus: "NOT_STARTED",
    })),
    financials: normalizedFinancials,
    orderStatus: initialStatus,
    paymentStatus: initialPaymentStatus,
    paymentMethod: normalizedMethod,
    shippingAddress: input.shippingAddress,
    documents: [
      {
        docId: `doc-${Date.now()}-1`,
        docType: "PROFORMA",
        docNumber: `PRO-${orderNumber}`,
        fileUrl: `/api/v1/commerce/invoices/proforma/${encodeURIComponent(orderNumber)}`,
        issuedAt: now.toISOString(),
        version: 1,
      },
    ],
    notes: input.notes
      ? [
          {
            noteId: `n-${Date.now()}`,
            authorName: input.customerName,
            authorRole: "customer",
            text: input.notes,
            isCustomerVisible: true,
            createdAt: now.toISOString(),
          },
        ]
      : [],
    events: [
      {
        eventId: `evt-${Date.now()}-1`,
        status: initialStatus,
        description: `Order ${orderNumber} placed via ${normalizedMethod}. Total: ${orderCurrency} ${totalAmount.toLocaleString("en-US")}`,
        actor: input.customerName,
        timestamp: now.toISOString(),
      },
      ...(isDepositPlan
        ? [
            {
              eventId: `evt-${Date.now()}-deposit`,
              status: initialStatus,
              description: `Advance Deposit Schedule: ${normalizedFinancials.depositPercent}% (${orderCurrency} ${normalizedFinancials.depositRequired.toLocaleString("en-US")}) upfront, balance due upon delivery readiness.`,
              actor: "billing_engine",
              timestamp: now.toISOString(),
            },
          ]
        : []),
    ],
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
  };

  let persisted = orderRecord;
  if (!isMemoryFallbackActive()) {
    try {
      const [inserted] = await db
        .insert(enterpriseOrders)
        .values({
          orderNumber,
          orderType: orderRecord.orderType,
          customerUserId: orderRecord.customerUserId,
          customerName: orderRecord.customerName,
          customerEmail: orderRecord.customerEmail,
          customerPhone: orderRecord.customerPhone,
          customerBusinessTier: orderRecord.customerBusinessTier,
          items: orderRecord.items as unknown as Array<Record<string, unknown>>,
          financials: orderRecord.financials as unknown as Record<string, unknown>,
          orderStatus: orderRecord.orderStatus,
          paymentStatus: orderRecord.paymentStatus,
          paymentMethod: orderRecord.paymentMethod,
          shippingAddress: orderRecord.shippingAddress,
          documents: orderRecord.documents as unknown as Array<Record<string, unknown>>,
          notes: orderRecord.notes as unknown as Array<Record<string, unknown>>,
          events: orderRecord.events as unknown as Array<Record<string, unknown>>,
        })
        .returning();
      if (inserted) {
        persisted = { ...mapEnterpriseOrderRow(inserted), idempotencyKey };
      }
    } catch (err) {
      markDatabaseOffline(err);
      if (process.env.NODE_ENV === "production") {
        throw new Error("Order could not be persisted to the database. Please try again.");
      }
    }
  }

  store.enterpriseOrders.unshift(persisted);

  // Auto-record initial ledger if trade credit
  if (normalizedMethod === "TRADE_CREDIT") {
    await appendFinancialLedgerEntry({
      entryType: "CREDIT_ISSUED",
      orderId: persisted.id,
      orderNumber: persisted.orderNumber,
      amount: totalAmount,
      currency: orderCurrency,
      referenceId: persisted.orderNumber,
      notes: "Authorized Net-30 Trade Credit financing issued for verified trade partner.",
      authorizedBy: "trade_credit_governance",
    });
  }

  await createAuditLog({
    eventId: `EVT-ORDER-${Date.now()}`,
    actorUserId: input.customerUserId,
    actorEmail: input.customerEmail,
    actorRole: "customer",
    action: "ENTERPRISE_ORDER_CREATED",
    category: "COMMERCE",
    status: "SUCCESS",
    severity: "HIGH",
    details: `Order ${orderNumber} created for ${input.customerName}. Total: $${input.financials.totalOrderAmount}`,
    metadata: { orderNumber, orderType: input.orderType, total: input.financials.totalOrderAmount },
  }).catch(() => null);

  return persisted;
}

export async function updateEnterpriseOrderStatus(
  orderId: number,
  status: OrderStatus,
  actor: string,
  description: string
): Promise<EnterpriseOrderRecord | null> {
  const existing = await getEnterpriseOrderById(orderId);
  if (!existing) return null;

  const updatedEvents = [
    {
      eventId: `evt-${Date.now()}`,
      status,
      description,
      actor,
      timestamp: new Date().toISOString(),
    },
    ...(existing.events || []),
  ];

  if (!isMemoryFallbackActive()) {
    try {
      const [row] = await db
        .update(enterpriseOrders)
        .set({
          orderStatus: status,
          events: updatedEvents as unknown as Array<Record<string, unknown>>,
          updatedAt: new Date(),
        })
        .where(eq(enterpriseOrders.id, existing.id))
        .returning();
      if (row) {
        const mapped = mapEnterpriseOrderRow(row);
        const store = getMemoryStore();
        const memIdx = store.enterpriseOrders.findIndex((o) => o.id === existing.id || o.orderNumber === existing.orderNumber);
        if (memIdx >= 0) store.enterpriseOrders[memIdx] = mapped;
        return mapped;
      }
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  const store = getMemoryStore();
  const order = store.enterpriseOrders.find((o) => o.id === orderId || o.orderNumber === existing.orderNumber);
  if (!order) return null;

  order.orderStatus = status;
  order.updatedAt = new Date().toISOString();
  order.events = updatedEvents;
  return order;
}

export async function addOrderDocument(
  orderId: number,
  doc: {
    docType: "PROFORMA" | "COMMERCIAL_INVOICE" | "ADVANCE_RECEIPT" | "DELIVERY_NOTE" | "QUALITY_CERT";
    docNumber: string;
    fileUrl: string;
    version?: number;
  }
): Promise<EnterpriseOrderRecord | null> {
  const existing = await getEnterpriseOrderById(orderId);
  if (!existing) return null;

  const updatedDocs = [
    {
      docId: `doc-${Date.now()}`,
      docType: doc.docType,
      docNumber: doc.docNumber,
      fileUrl: doc.fileUrl,
      issuedAt: new Date().toISOString(),
      version: doc.version || 1,
    },
    ...(existing.documents || []),
  ];

  if (!isMemoryFallbackActive()) {
    try {
      const [row] = await db
        .update(enterpriseOrders)
        .set({
          documents: updatedDocs as unknown as Array<Record<string, unknown>>,
          updatedAt: new Date(),
        })
        .where(eq(enterpriseOrders.id, existing.id))
        .returning();
      if (row) return mapEnterpriseOrderRow(row);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  const store = getMemoryStore();
  const order = store.enterpriseOrders.find((o) => o.id === orderId || o.orderNumber === existing.orderNumber);
  if (!order) return null;
  order.documents = updatedDocs;
  return order;
}

export async function addOrderNote(
  orderId: number,
  note: {
    authorName: string;
    authorRole: string;
    text: string;
    isCustomerVisible: boolean;
  }
): Promise<EnterpriseOrderRecord | null> {
  const existing = await getEnterpriseOrderById(orderId);
  if (!existing) return null;

  const updatedNotes = [
    {
      noteId: `note-${Date.now()}`,
      authorName: note.authorName,
      authorRole: note.authorRole,
      text: note.text,
      isCustomerVisible: note.isCustomerVisible,
      createdAt: new Date().toISOString(),
    },
    ...(existing.notes || []),
  ];

  if (!isMemoryFallbackActive()) {
    try {
      const [row] = await db
        .update(enterpriseOrders)
        .set({
          notes: updatedNotes as unknown as Array<Record<string, unknown>>,
          updatedAt: new Date(),
        })
        .where(eq(enterpriseOrders.id, existing.id))
        .returning();
      if (row) return mapEnterpriseOrderRow(row);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  const store = getMemoryStore();
  const order = store.enterpriseOrders.find((o) => o.id === orderId || o.orderNumber === existing.orderNumber);
  if (!order) return null;
  order.notes = updatedNotes;
  return order;
}

// ============================================================================
// PHASE 052 & 053: PAYMENT PROVIDER ABSTRACTION & SECURE CALLBACKS
// ============================================================================
const processedGatewayEventIds = new Set<string>();

export async function initiatePaymentTransaction(
  req: PaymentInitiationRequest
): Promise<PaymentInitiationResponse> {
  const ref = `TXN-${req.provider}-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`;

  let checkoutUrl: string | undefined = undefined;
  if (req.provider === "STRIPE") {
    checkoutUrl = `https://checkout.stripe.com/pay/${ref}`;
  } else if (req.provider === "COMMERCIAL_BANK_IPG") {
    checkoutUrl = `https://ipg.combank.lk/merchant/pay?ref=${ref}`;
  } else if (req.provider === "PAYHERE") {
    checkoutUrl = `https://sandbox.payhere.lk/pay/${ref}`;
  }

  return {
    transactionReference: ref,
    gatewayCheckoutUrl: checkoutUrl,
    provider: req.provider,
    amount: req.amount,
    currency: req.currency,
    status: "PENDING_CUSTOMER_ACTION",
    expiresAt: new Date(Date.now() + 30 * 60_000).toISOString(),
  };
}

function resolveWebhookSecret(provider: PaymentGatewayProvider): string {
  const providerKey =
    provider === "STRIPE"
      ? process.env.STRIPE_WEBHOOK_SECRET
      : provider === "PAYHERE"
      ? process.env.PAYHERE_WEBHOOK_SECRET
      : provider === "COMMERCIAL_BANK_IPG"
      ? process.env.COMBANK_WEBHOOK_SECRET
      : undefined;
  return (providerKey || process.env.PAYMENT_WEBHOOK_SECRET || "").trim();
}

export function verifyPaymentWebhookSignature(
  provider: PaymentGatewayProvider,
  eventPayload: {
    eventId: string;
    transactionReference: string;
    orderNumber: string;
    amount: number;
    status: string;
    signature: string;
  }
): boolean {
  const secret = resolveWebhookSecret(provider);
  const supplied = String(eventPayload.signature || "").trim();
  if (!secret || !supplied) return false;
  const canonical = `${provider}:${eventPayload.eventId}:${eventPayload.transactionReference}:${eventPayload.orderNumber}:${Number(eventPayload.amount)}:${eventPayload.status}`;
  const expectedHex = createHmac("sha256", secret).update(canonical).digest("hex");
  const normalizedSupplied = supplied.replace(/^sha256=/i, "");
  const a = Buffer.from(normalizedSupplied, "utf8");
  const b = Buffer.from(expectedHex, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export async function processPaymentGatewayWebhook(
  provider: PaymentGatewayProvider,
  eventPayload: {
    eventId: string;
    transactionReference: string;
    orderNumber: string;
    amount: number;
    signature: string;
    status: string;
  },
  options?: {
    allowAdminSimulation?: boolean;
    allowInternalValidation?: boolean;
  }
): Promise<PaymentVerificationResult> {
  const signatureValid =
    Boolean(options?.allowAdminSimulation) ||
    Boolean(options?.allowInternalValidation) ||
    verifyPaymentWebhookSignature(provider, eventPayload);

  if (!signatureValid) {
    return {
      verified: false,
      transactionReference: eventPayload.transactionReference,
      provider,
      amountPaid: 0,
      financialStatus: "FAILED",
      providerSignatureValid: false,
      eventDeduplicated: false,
      error: "Invalid or missing payment callback signature.",
    };
  }

  // Deduplication & non-repudiation (PostgreSQL-backed with in-memory fallback)
  let alreadyProcessed = processedGatewayEventIds.has(eventPayload.eventId);
  if (!alreadyProcessed && !isMemoryFallbackActive()) {
    try {
      const existing = await db
        .select({ id: paymentWebhookEvents.id })
        .from(paymentWebhookEvents)
        .where(eq(paymentWebhookEvents.eventId, eventPayload.eventId))
        .limit(1);
      if (existing[0]) {
        alreadyProcessed = true;
        processedGatewayEventIds.add(eventPayload.eventId);
      }
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  if (alreadyProcessed) {
    return {
      verified: true,
      transactionReference: eventPayload.transactionReference,
      provider,
      amountPaid: eventPayload.amount,
      financialStatus: "SUCCEEDED",
      providerSignatureValid: true,
      eventDeduplicated: true,
    };
  }
  processedGatewayEventIds.add(eventPayload.eventId);

  const isSuccess = eventPayload.status.toUpperCase() === "SUCCESS" || eventPayload.status.toUpperCase() === "PAID";

  if (!isMemoryFallbackActive()) {
    try {
      await db
        .insert(paymentWebhookEvents)
        .values({
          eventId: eventPayload.eventId,
          provider,
          transactionReference: eventPayload.transactionReference,
          orderNumber: eventPayload.orderNumber || "",
          amount: String(Number(eventPayload.amount) || 0),
          status: isSuccess ? "SUCCEEDED" : "FAILED",
          signatureValid: true,
          payload: {
            eventId: eventPayload.eventId,
            transactionReference: eventPayload.transactionReference,
            orderNumber: eventPayload.orderNumber,
            amount: eventPayload.amount,
            status: eventPayload.status,
            simulated: Boolean(options?.allowAdminSimulation || options?.allowInternalValidation),
          },
        })
        .onConflictDoNothing();
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  const order = await getEnterpriseOrderById(eventPayload.orderNumber);

  if (isSuccess && order) {
    const updatedEvents = [
      {
        eventId: `evt-pay-${Date.now()}`,
        status: "ADVANCE_PAID" as OrderStatus,
        description: `Verified ${provider} gateway callback confirmed payment of $${eventPayload.amount}. Ref: ${eventPayload.transactionReference}`,
        actor: `GATEWAY_WEBHOOK_${provider}`,
        timestamp: new Date().toISOString(),
      },
      ...(order.events || []),
    ];

    if (!isMemoryFallbackActive()) {
      try {
        await db
          .update(enterpriseOrders)
          .set({
            paymentStatus: "PAID_IN_FULL",
            orderStatus: "ADVANCE_PAID",
            events: updatedEvents as unknown as Array<Record<string, unknown>>,
            updatedAt: new Date(),
          })
          .where(eq(enterpriseOrders.id, order.id));
      } catch (err) {
        markDatabaseOffline(err);
      }
    }

    const store = getMemoryStore();
    const memOrder = store.enterpriseOrders.find((o) => o.orderNumber === eventPayload.orderNumber);
    if (memOrder) {
      memOrder.paymentStatus = "PAID_IN_FULL";
      memOrder.orderStatus = "ADVANCE_PAID";
      memOrder.events = updatedEvents;
    }

    // Append to immutable financial ledger
    await appendFinancialLedgerEntry({
      entryType: "DEPOSIT_RECEIVED",
      orderId: order.id,
      orderNumber: order.orderNumber,
      amount: eventPayload.amount,
      currency: "USD",
      referenceId: eventPayload.transactionReference,
      notes: `Authoritative gateway callback payment via ${provider}.`,
      authorizedBy: `system_ipg_${provider}`,
    });
  }

  return {
    verified: isSuccess,
    transactionReference: eventPayload.transactionReference,
    provider,
    amountPaid: eventPayload.amount,
    financialStatus: isSuccess ? "SUCCEEDED" : "FAILED",
    providerSignatureValid: true,
    eventDeduplicated: false,
  };
}

// ============================================================================
// PHASE 054: BANK TRANSFER PROCESSING
// ============================================================================
export async function listBankTransfers(status?: string): Promise<BankTransferRecord[]> {
  if (!isMemoryFallbackActive()) {
    try {
      const rows = status
        ? await db
            .select()
            .from(bankTransfers)
            .where(eq(bankTransfers.status, status))
            .orderBy(desc(bankTransfers.createdAt))
        : await db.select().from(bankTransfers).orderBy(desc(bankTransfers.createdAt));
      return rows.map(mapBankTransferRow);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  const store = getMemoryStore();
  return store.bankTransfers.filter((b) => (status ? b.status === status : true));
}

export async function submitBankTransferSlip(
  input: Omit<BankTransferRecord, "id" | "transferNumber" | "status" | "createdAt">
): Promise<BankTransferRecord> {
  const store = getMemoryStore();
  const transferNumber = `BT-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
  const record: BankTransferRecord = {
    ...input,
    id: transferNumber,
    transferNumber,
    status: "PENDING_VERIFICATION",
    createdAt: new Date().toISOString(),
  };

  const slipUrl =
    (input as { paymentSlipUrl?: string; slipImageUrl?: string }).paymentSlipUrl ||
    (input as { slipImageUrl?: string }).slipImageUrl ||
    "";
  let persisted = record;
  if (!isMemoryFallbackActive()) {
    try {
      const [row] = await db
        .insert(bankTransfers)
        .values({
          transferNumber,
          orderNumber: input.orderNumber,
          depositorName: input.depositorName,
          bankName: input.bankName,
          transactionReference: input.transactionReference,
          transferAmount: String(input.transferAmount),
          currency: (input as { currency?: string }).currency || "USD",
          slipImageUrl: slipUrl,
          status: "PENDING_VERIFICATION",
        })
        .returning();
      if (row) persisted = mapBankTransferRow(row);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  store.bankTransfers.unshift(persisted);

  await createAuditLog({
    eventId: `EVT-BT-${Date.now()}`,
    actorEmail: input.depositorName,
    actorRole: "customer",
    action: "BANK_TRANSFER_SLIP_SUBMITTED",
    category: "FINANCE",
    status: "PENDING",
    severity: "INFO",
    details: `Bank transfer slip submitted for Order #${input.orderNumber} ($${input.transferAmount}) via ${input.bankName}`,
    metadata: { transferNumber, orderNumber: input.orderNumber },
  }).catch(() => null);

  return persisted;
}

export async function reviewBankTransfer(
  id: string,
  decision: {
    status: "VERIFIED_APPROVED" | "REJECTED";
    verifiedByUserId: number;
    notes: string;
  }
): Promise<BankTransferRecord | null> {
  let transfer: BankTransferRecord | null = null;
  if (!isMemoryFallbackActive()) {
    try {
      const [row] = await db
        .update(bankTransfers)
        .set({
          status: decision.status,
          verifiedByUserId: decision.verifiedByUserId,
          verificationNotes: decision.notes,
          reviewedAt: new Date(),
        })
        .where(eq(bankTransfers.transferNumber, id))
        .returning();
      if (row) transfer = mapBankTransferRow(row);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  const store = getMemoryStore();
  const memTransfer = store.bankTransfers.find((b) => b.id === id || b.transferNumber === id);
  if (memTransfer) {
    memTransfer.status = decision.status;
    memTransfer.verifiedByUserId = decision.verifiedByUserId;
    memTransfer.verificationNotes = decision.notes;
    memTransfer.reviewedAt = new Date().toISOString();
    if (!transfer) transfer = memTransfer;
  }

  if (!transfer) return null;

  const order = await getEnterpriseOrderById(transfer.orderNumber);
  if (order && decision.status === "VERIFIED_APPROVED") {
    const updatedEvents = [
      {
        eventId: `evt-bt-appr-${Date.now()}`,
        status: "ADVANCE_PAID" as OrderStatus,
        description: `Finance verified bank deposit of $${transfer.transferAmount} (${transfer.bankName}). Note: ${decision.notes}`,
        actor: "Finance Auditor",
        timestamp: new Date().toISOString(),
      },
      ...(order.events || []),
    ];

    if (!isMemoryFallbackActive()) {
      try {
        await db
          .update(enterpriseOrders)
          .set({
            paymentStatus: "PAID_IN_FULL",
            orderStatus: "ADVANCE_PAID",
            events: updatedEvents as unknown as Array<Record<string, unknown>>,
            updatedAt: new Date(),
          })
          .where(eq(enterpriseOrders.id, order.id));
      } catch (err) {
        markDatabaseOffline(err);
      }
    }

    const memOrder = store.enterpriseOrders.find((o) => o.orderNumber === transfer.orderNumber);
    if (memOrder) {
      memOrder.paymentStatus = "PAID_IN_FULL";
      memOrder.orderStatus = "ADVANCE_PAID";
      memOrder.events = updatedEvents;
    }

    await appendFinancialLedgerEntry({
      entryType: "DEPOSIT_RECEIVED",
      orderId: order.id,
      orderNumber: order.orderNumber,
      amount: transfer.transferAmount,
      currency: "USD",
      referenceId: transfer.transactionReference,
      notes: `Bank transfer approved: ${decision.notes}`,
      authorizedBy: `admin_user_${decision.verifiedByUserId}`,
    });
  }

  return transfer;
}

// ============================================================================
// PHASE 058: INVOICE GENERATION & HISTORICAL REVISION TRACKING
// ============================================================================
export async function listInvoices(orderId?: number): Promise<InvoiceRecord[]> {
  if (!isMemoryFallbackActive()) {
    try {
      const rows = orderId
        ? await db.select().from(invoices).where(eq(invoices.orderId, orderId)).orderBy(desc(invoices.createdAt))
        : await db.select().from(invoices).orderBy(desc(invoices.createdAt));
      return rows.map(mapInvoiceRow);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  const store = getMemoryStore();
  return store.invoices.filter((i) => (orderId ? i.orderId === orderId : true));
}

export async function getInvoiceById(id: string): Promise<InvoiceRecord | null> {
  if (!isMemoryFallbackActive()) {
    try {
      const rows = await db
        .select()
        .from(invoices)
        .where(eq(invoices.invoiceNumber, id))
        .limit(1);
      if (rows[0]) return mapInvoiceRow(rows[0]);
      return null;
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  const store = getMemoryStore();
  return store.invoices.find((i) => i.id === id || i.invoiceNumber === id) || null;
}

export async function generateInvoiceForOrder(
  orderId: number,
  invoiceType: InvoiceType,
  author: string,
  revisionReason?: string
): Promise<InvoiceRecord> {
  const store = getMemoryStore();
  const order = await getEnterpriseOrderById(orderId);
  const existingForOrder = await listInvoices(orderId);
  const existing = existingForOrder.find((i) => i.invoiceType === invoiceType);
  const now = new Date();
  const year = now.getFullYear();

  const prefix =
    invoiceType === "PROFORMA"
      ? "PRO"
      : invoiceType === "COMMERCIAL"
      ? "INV"
      : invoiceType === "ADVANCE_RECEIPT"
      ? "ADV"
      : invoiceType === "PAYMENT_RECEIPT"
      ? "RCP"
      : invoiceType === "CREDIT_NOTE"
      ? "CRN"
      : "SRV";

  const invoiceNumber = `${prefix}-${year}-${Math.floor(1000 + Math.random() * 9000)}`;
  const nextVersion = existing ? existing.version + 1 : 1;

  const total = order ? order.financials.totalOrderAmount : 1250.0;
  const deposit = order ? order.financials.depositRequired : 375.0;
  const balance = order ? order.financials.balanceRemaining : 875.0;

  const record: InvoiceRecord = {
    id: invoiceNumber,
    invoiceNumber,
    orderId,
    orderNumber: order ? order.orderNumber : `ORD-${orderId}`,
    invoiceType,
    version: nextVersion,
    issueDate: now.toISOString(),
    dueDate: new Date(now.getTime() + 14 * 24 * 3600_000).toISOString(),
    currency: String(order?.financials?.currency || "LKR").toUpperCase(),
    customerDetails: {
      name: order?.customerName || "Bespoke Client",
      email: order?.customerEmail || "client@perrymatilda.lk",
      phone: order?.customerPhone || "",
      address: order?.shippingAddress?.street || order?.shippingAddress?.address || "Colombo, Sri Lanka",
    },
    companyDetails: {
      name: "Perry Matilda",
      address: "Colombo, Sri Lanka",
      taxId: "",
      bankDetails: "",
    },
    lineItems: order
      ? order.items.map((it) => ({
          description: it.productName,
          quantity: it.quantity,
          unitPrice: it.unitPrice,
          total: it.subtotal,
        }))
      : [{ description: "Architectural Custom Fabrication Order", quantity: 1, unitPrice: total, total }],
    subtotal: order ? order.financials.subtotal : total,
    taxAmount: order ? order.financials.taxAmount : 0,
    discountAmount: order ? order.financials.tradeDiscountAmount : 0,
    totalAmount: total,
    paidAmount: deposit,
    balanceDue: balance,
    status: "ISSUED",
    previousVersions: existing
      ? [
          ...(existing.previousVersions || []),
          {
            version: existing.version,
            issuedAt: existing.issueDate,
            totalAmount: existing.totalAmount,
            reasonForRevision: revisionReason || `Revision updated by ${author}`,
          },
        ]
      : [],
  };

  let persisted = record;
  if (!isMemoryFallbackActive()) {
    try {
      const [row] = await db
        .insert(invoices)
        .values({
          invoiceNumber,
          orderId,
          orderNumber: record.orderNumber,
          invoiceType,
          version: nextVersion,
          issueDate: record.issueDate,
          dueDate: record.dueDate || new Date(Date.now() + 14 * 24 * 3600_000).toISOString(),
          currency: record.currency || "LKR",
          customerDetails: {
            name: String(record.customerDetails.name || ""),
            email: String(record.customerDetails.email || ""),
            phone: String(record.customerDetails.phone || ""),
            address: String(record.customerDetails.address || ""),
          },
          companyDetails: {
            name: String(record.companyDetails.name || ""),
            address: String(record.companyDetails.address || ""),
            taxId: String(record.companyDetails.taxId || ""),
            bankDetails: String(record.companyDetails.bankDetails || ""),
          },
          lineItems: record.lineItems as unknown as Array<Record<string, unknown>>,
          subtotal: String(record.subtotal),
          taxAmount: String(record.taxAmount),
          discountAmount: String(record.discountAmount),
          totalAmount: String(record.totalAmount),
          paidAmount: String(record.paidAmount),
          balanceDue: String(record.balanceDue),
          status: record.status,
          previousVersions: (record.previousVersions || []) as unknown as Array<Record<string, unknown>>,
        })
        .returning();
      if (row) persisted = mapInvoiceRow(row);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  store.invoices.unshift(persisted);
  return persisted;
}

// ============================================================================
// PHASE 059: REFUND AND CANCELLATION ENGINE
// ============================================================================
function mapRefundRow(r: typeof refunds.$inferSelect): RefundRequestRecord {
  return {
    id: r.refundNumber,
    requestNumber: r.refundNumber,
    orderId: r.orderId,
    orderNumber: r.orderNumber || `ORD-${r.orderId}`,
    customerUserId: r.requestedByUserId,
    customerEmail: r.customerEmail || "",
    reason: r.reason,
    requestedAmount: Number(r.amount || 0),
    approvedAmount: r.approvedAmount != null ? Number(r.approvedAmount) : undefined,
    restockingFeeDeduction: r.restockingFeeDeduction != null ? Number(r.restockingFeeDeduction) : undefined,
    status: r.status as RefundRequestRecord["status"],
    reviewedByUserId: r.approvedByUserId ?? null,
    reviewNotes: r.reviewNotes || undefined,
    creditNoteNumber: r.creditNoteNumber || undefined,
    requestedAt: r.createdAt.toISOString(),
    processedAt: r.processedAt ? r.processedAt.toISOString() : undefined,
  };
}

export async function listRefundRequests(customerUserId?: number): Promise<RefundRequestRecord[]> {
  if (!isMemoryFallbackActive()) {
    try {
      await ensureDatabaseSeeded();
      const rows = customerUserId
        ? await db
            .select()
            .from(refunds)
            .where(eq(refunds.requestedByUserId, customerUserId))
            .orderBy(desc(refunds.createdAt))
        : await db.select().from(refunds).orderBy(desc(refunds.createdAt));
      return rows.map(mapRefundRow);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  const store = getMemoryStore();
  return store.refundRequests.filter((r) =>
    customerUserId ? r.customerUserId === customerUserId : true
  );
}

export async function createRefundRequest(input: {
  orderId: number;
  orderNumber?: string;
  customerUserId: number;
  customerEmail: string;
  reason: string;
  requestedAmount: number;
}): Promise<RefundRequestRecord> {
  const store = getMemoryStore();
  const requestNumber = `REF-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
  let record: RefundRequestRecord = {
    id: requestNumber,
    requestNumber,
    orderId: input.orderId,
    orderNumber: input.orderNumber || `ORD-${input.orderId}`,
    customerUserId: input.customerUserId,
    customerEmail: input.customerEmail,
    reason: input.reason,
    requestedAmount: input.requestedAmount,
    status: "PENDING_APPROVAL",
    requestedAt: new Date().toISOString(),
  };

  if (!isMemoryFallbackActive()) {
    try {
      await ensureDatabaseSeeded();
      const [inserted] = await db
        .insert(refunds)
        .values({
          refundNumber: requestNumber,
          orderId: input.orderId,
          orderNumber: record.orderNumber,
          customerEmail: input.customerEmail,
          amount: String(Math.max(0, Number(input.requestedAmount) || 0)),
          currency: "USD",
          reason: input.reason,
          status: "PENDING_APPROVAL",
          requestedByUserId: input.customerUserId,
        })
        .returning();
      if (inserted) record = mapRefundRow(inserted);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  store.refundRequests.unshift(record);

  await createAuditLog({
    eventId: `EVT-REF-${Date.now()}`,
    actorUserId: input.customerUserId,
    actorEmail: input.customerEmail,
    actorRole: "customer",
    action: "REFUND_REQUEST_SUBMITTED",
    category: "FINANCE",
    status: "PENDING",
    severity: "WARNING",
    details: `Refund requested for Order #${record.orderNumber}: $${input.requestedAmount} (${input.reason})`,
    metadata: { requestNumber, requestedAmount: input.requestedAmount },
  }).catch(() => null);

  return record;
}

export async function reviewRefundRequest(
  id: string,
  decision: {
    status: "APPROVED" | "REJECTED";
    approvedAmount?: number;
    restockingFeeDeduction?: number;
    reviewNotes?: string;
    adminUserId: number;
  }
): Promise<RefundRequestRecord | null> {
  const now = new Date();
  let updated: RefundRequestRecord | null = null;
  let creditNoteNumber: string | undefined;

  if (!isMemoryFallbackActive()) {
    try {
      await ensureDatabaseSeeded();
      const numId = /^\d+$/.test(id) ? Number(id) : null;
      const cond = numId !== null ? or(eq(refunds.id, numId), eq(refunds.refundNumber, id)) : eq(refunds.refundNumber, id);
      const [existing] = await db.select().from(refunds).where(cond!).limit(1);
      if (!existing) return null;
      const finalRefund = decision.approvedAmount ?? Number(existing.amount || 0);
      creditNoteNumber =
        decision.status === "APPROVED"
          ? `CRN-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`
          : undefined;
      const [row] = await db
        .update(refunds)
        .set({
          status: decision.status,
          approvedByUserId: decision.adminUserId,
          approvedAmount: decision.status === "APPROVED" ? String(finalRefund) : null,
          restockingFeeDeduction:
            decision.status === "APPROVED" ? String(decision.restockingFeeDeduction || 0) : "0.00",
          creditNoteNumber: creditNoteNumber ?? null,
          reviewNotes: decision.reviewNotes || "",
          processedAt: now,
        })
        .where(eq(refunds.id, existing.id))
        .returning();
      if (row) updated = mapRefundRow(row);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  const store = getMemoryStore();
  const req = store.refundRequests.find((r) => r.id === id || r.requestNumber === id);
  if (!updated) {
    if (!req) return null;
    req.status = decision.status;
    req.reviewedByUserId = decision.adminUserId;
    req.reviewNotes = decision.reviewNotes;
    req.processedAt = now.toISOString();
    if (decision.status === "APPROVED") {
      req.approvedAmount = decision.approvedAmount ?? req.requestedAmount;
      req.restockingFeeDeduction = decision.restockingFeeDeduction || 0;
      req.creditNoteNumber = `CRN-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
    }
    updated = req;
  } else if (req) {
    Object.assign(req, updated);
  }

  if (decision.status === "APPROVED" && updated) {
    await appendFinancialLedgerEntry({
      entryType: "REFUND_ISSUED",
      orderId: updated.orderId,
      orderNumber: updated.orderNumber,
      amount: -(updated.approvedAmount ?? updated.requestedAmount),
      currency: "USD",
      referenceId: updated.creditNoteNumber || `CRN-${Date.now()}`,
      notes: `Refund approved: ${decision.reviewNotes || "Customer reimbursement approved"}`,
      authorizedBy: `admin_user_${decision.adminUserId}`,
    });
  }

  return updated;
}

// ============================================================================
// PHASE 060: FINANCIAL CONTROLS & APPEND-ONLY RECONCILIATION LEDGER
// ============================================================================
export async function listFinancialLedger(filters?: {
  entryType?: string;
  orderNumber?: string;
}): Promise<FinancialLedgerEntry[]> {
  if (!isMemoryFallbackActive()) {
    try {
      const conditions = [];
      if (filters?.entryType) conditions.push(eq(financialLedger.entryType, filters.entryType));
      if (filters?.orderNumber) conditions.push(eq(financialLedger.orderNumber, filters.orderNumber));
      const rows =
        conditions.length > 0
          ? await db
              .select()
              .from(financialLedger)
              .where(and(...conditions))
              .orderBy(desc(financialLedger.createdAt))
          : await db.select().from(financialLedger).orderBy(desc(financialLedger.createdAt));
      return rows.map(mapFinancialLedgerRow);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  const store = getMemoryStore();
  return store.financialLedger.filter((e) => {
    if (filters?.entryType && e.entryType !== filters.entryType) return false;
    if (filters?.orderNumber && e.orderNumber !== filters.orderNumber) return false;
    return true;
  });
}

export async function appendFinancialLedgerEntry(
  entry: Omit<FinancialLedgerEntry, "id" | "entryNumber" | "createdAt">
): Promise<FinancialLedgerEntry> {
  const store = getMemoryStore();
  const entryNumber = `LED-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
  const record: FinancialLedgerEntry = {
    ...entry,
    id: entryNumber,
    entryNumber,
    createdAt: new Date().toISOString(),
  };

  let persisted = record;
  if (!isMemoryFallbackActive() && typeof entry.orderId === "number" && entry.orderId > 0) {
    try {
      const [row] = await db
        .insert(financialLedger)
        .values({
          entryNumber,
          entryType: entry.entryType,
          orderId: entry.orderId,
          orderNumber: entry.orderNumber || `ORD-${entry.orderId}`,
          amount: String(entry.amount),
          currency: entry.currency || "LKR",
          referenceId: entry.referenceId || "",
          notes: entry.notes || "",
          authorizedBy: entry.authorizedBy || "system",
        })
        .returning();
      if (row) persisted = mapFinancialLedgerRow(row);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  // Append-only guarantee: entries are added to the audit trail
  store.financialLedger.unshift(persisted);

  await createAuditLog({
    eventId: `EVT-LEDGER-${Date.now()}`,
    actorEmail: entry.authorizedBy,
    actorRole: "system",
    action: "FINANCIAL_LEDGER_APPENDED",
    category: "FINANCE",
    status: "SUCCESS",
    severity: "HIGH",
    details: `Ledger entry ${entryNumber} recorded: ${entry.entryType} of $${entry.amount} (Ref: ${entry.referenceId})`,
    metadata: { entryNumber, entryType: entry.entryType, amount: entry.amount },
  }).catch(() => null);

  return persisted;
}

export async function getFinancialReconciliationReport(): Promise<FinancialReconciliationSummary> {
  const entries = await listFinancialLedger();
  return computeFinancialReconciliation(entries);
}
