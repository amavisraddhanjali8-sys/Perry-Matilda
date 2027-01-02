import { and, desc, eq, inArray, or } from "drizzle-orm";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { db, isMemoryFallbackActive, markDatabaseOffline } from "./index.ts";
import {
  adviceSourcingAuditEvents,
  commercialOffers,
  compatibilityChecks,
  materialSampleReservations,
  productAdviceRequests,
  productComparisons,
  productConfigurations,
  roomPlanVersions,
  skuSubstitutionReviews,
  sourcingQuoteVersions,
  sourcingRequests,
  stockHolds,
  studioVisitRequests,
  supplierOrderMilestones,
} from "./schema.ts";
import { listMergedUnifiedProducts } from "./storefrontAndGovernanceRepos.ts";
import { listPurchaseOrders, listSuppliers } from "./repositories.ts";
import { sha256Hex } from "../utils/securityHelpers.ts";
import {
  AVAILABILITY_LABELS,
  buildThreeOptionBudgetPackage,
  evaluateBundleFit,
  evaluateFixtureCompatibility,
  extractSourcingRichPayload,
  mergeSourcingRichDetails,
  type AdviceSourcingAuditEventRecord,
  type AdviceStatus,
  type AdviceWorkflowType,
  type AvailabilityCode,
  type BoqLineItem,
  type BudgetPackageOption,
  type CatalogSummaryItem,
  type CommercialOfferRecord,
  type CommercialOfferType,
  type CommercialReviewStatus,
  type CompatibilityCheckInput,
  type CompatibilityCheckRecord,
  type CompatibilityResult,
  type CustomRequirementRfqItem,
  type LinkedProductRfqItem,
  type MaterialSampleReservationRecord,
  type ProductAdviceRequestRecord,
  type ProductComparisonItem,
  type ProductComparisonRecord,
  type ProductConfigurationRecord,
  type QuoteVersionStatus,
  type RequestedServiceRfqItem,
  type RoomPlanItemPlacement,
  type RoomPlanVersionRecord,
  type SampleReservationStatus,
  type SkuSubstitutionReviewRecord,
  type SourcingQuoteLineItem,
  type SourcingQuoteVersionRecord,
  type SourcingRequestRecord,
  type SourcingRequestType,
  type SourcingStatus,
  type StockHoldRecord,
  type StockHoldStatus,
  type StudioVisitPurpose,
  type StudioVisitRequestRecord,
  type StudioVisitStatus,
  type SubstitutionDecision,
  type SupplierMilestoneCode,
  type SupplierOrderMilestoneRecord,
} from "../../shared/adviceSourcingHelpers.ts";

// ============================================================================
// DEVELOPMENT IN-MEMORY FALLBACK STORE
// Used strictly when PostgreSQL is unconfigured or temporarily unreachable.
// ============================================================================

interface StoredAdviceInternal extends ProductAdviceRequestRecord {
  resumeTokenHash: string;
}

interface StoredSourcingInternal extends SourcingRequestRecord {
  resumeTokenHash: string;
}

interface AdviceSourcingMemoryState {
  nextId: number;
  adviceRequests: StoredAdviceInternal[];
  comparisons: ProductComparisonRecord[];
  configurations: ProductConfigurationRecord[];
  sampleReservations: MaterialSampleReservationRecord[];
  roomPlans: RoomPlanVersionRecord[];
  compatibilityChecks: CompatibilityCheckRecord[];
  studioVisits: StudioVisitRequestRecord[];
  sourcingRequests: StoredSourcingInternal[];
  quoteVersions: SourcingQuoteVersionRecord[];
  substitutions: SkuSubstitutionReviewRecord[];
  stockHolds: StockHoldRecord[];
  milestones: SupplierOrderMilestoneRecord[];
  commercialOffers: CommercialOfferRecord[];
  auditEvents: AdviceSourcingAuditEventRecord[];
}

declare global {
  var _perryAdviceSourcingMem: AdviceSourcingMemoryState | undefined;
}

function getMem(): AdviceSourcingMemoryState {
  if (!global._perryAdviceSourcingMem) {
    global._perryAdviceSourcingMem = {
      nextId: 1,
      adviceRequests: [],
      comparisons: [],
      configurations: [],
      sampleReservations: [],
      roomPlans: [],
      compatibilityChecks: [],
      studioVisits: [],
      sourcingRequests: [],
      quoteVersions: [],
      substitutions: [],
      stockHolds: [],
      milestones: [],
      commercialOffers: [],
      auditEvents: [],
    };
  }
  return global._perryAdviceSourcingMem;
}

function nextMemId(): number {
  const m = getMem();
  return m.nextId++;
}

function makeRef(prefix: string): string {
  return `${prefix}-${new Date().getFullYear()}-${randomBytes(3).toString("hex").toUpperCase()}`;
}

export function generateAccessResumeToken(): { token: string; hash: string } {
  const token = randomBytes(24).toString("base64url");
  return { token, hash: sha256Hex(token) };
}

export function verifyAccessResumeToken(expectedHash: string, candidate?: string): boolean {
  if (!expectedHash || !candidate) return false;
  const candidateHash = sha256Hex(candidate.trim());
  const a = Buffer.from(expectedHash, "hex");
  const b = Buffer.from(candidateHash, "hex");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

// ============================================================================
// REAL CATALOG & SUPPLIER READERS (Never invent stock, approval, or price)
// ============================================================================

function toNumberOrNull(val: unknown): number | null {
  if (val === null || val === undefined || val === "") return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
}

export async function listLiveCatalogSummaries(search?: string): Promise<CatalogSummaryItem[]> {
  const merged = await listMergedUnifiedProducts();
  const q = (search || "").trim().toLowerCase();

  const items: CatalogSummaryItem[] = merged.map((p) => {
    const primaryVariant = p.variants?.[0];
    const hasPrice = typeof p.price === "number" && p.price > 0;
    const rawStock =
      typeof primaryVariant?.stock === "number"
        ? primaryVariant.stock
        : typeof p.stock === "number"
        ? p.stock
        : null;
    const rawLead =
      typeof primaryVariant?.leadTimeDays === "number"
        ? primaryVariant.leadTimeDays
        : typeof p.deliveryDays === "number" && p.deliveryDays > 0
        ? p.deliveryDays
        : null;

    let availabilityCode: AvailabilityCode = "ON_REQUEST";
    if (rawStock !== null && rawStock > 5) availabilityCode = "IN_STOCK_VERIFIED";
    else if (rawStock !== null && rawStock > 0) availabilityCode = "LOW_STOCK_VERIFY";
    else if (p.wholesale?.enabled || rawLead) availabilityCode = "MADE_TO_ORDER";

    const materials = Array.from(
      new Set([
        ...(Array.isArray(p.materials) ? p.materials.map((m) => m.trim()) : []),
        ...(p.variants || []).map((v) => v.material?.trim() || ""),
      ].filter(Boolean))
    );
    const finishes = Array.from(
      new Set(
        (p.variants || [])
          .map((v) => v.finish?.trim() || v.colorName?.trim())
          .filter((x): x is string => Boolean(x))
      )
    );

    const certifications = (p.certifications || []).map((c) => ({
      title: c.standardLabel || c.badgeCode || "Certification",
      code: c.badgeCode || undefined,
      issuer: c.specSummary || undefined,
    }));

    const documents = (p.downloads || []).map((d) => ({
      title: d.title || "Specification Document",
      fileType: d.fileType || "PDF",
      url: d.url || "",
    }));

    const formattedDims =
      primaryVariant?.dimensions ||
      (p.dimensions && p.dimensions.width && p.dimensions.depth
        ? `${p.dimensions.width} × ${p.dimensions.depth} × ${p.dimensions.height} ${p.dimensions.unit || "cm"}`
        : undefined);

    return {
      id: p.id,
      sku: primaryVariant?.sku || p.sku || p.id.toUpperCase(),
      name: p.title || p.slug || p.id,
      category: p.category || "furniture",
      brand: p.brand || "Perry Matilda",
      image: p.coverImage || "",
      priceUsd: hasPrice ? p.price : null,
      priceDisplay: hasPrice ? `USD ${p.price.toLocaleString()}` : "Quote on request",
      stockQty: rawStock,
      availabilityCode,
      availabilityLabel: AVAILABILITY_LABELS[availabilityCode],
      sourceLabel: p.supplierInfo?.verified
        ? `Verified supplier catalog (${p.supplierInfo.name})`
        : "Unified Showroom Catalog",
      leadTimeDays: rawLead,
      timingLabel: rawLead
        ? `Est. ${rawLead} day${rawLead === 1 ? "" : "s"} lead time (confirm on quote)`
        : "Lead time confirmed on quote",
      materials: materials.length > 0 ? materials : ["Finish details on request"],
      finishes: finishes.length > 0 ? finishes : ["Standard showroom finish"],
      dimensions: formattedDims,
      certifications,
      documents,
    };
  });

  if (!q) return items;
  return items.filter(
    (item) =>
      item.name.toLowerCase().includes(q) ||
      item.sku.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q) ||
      item.brand.toLowerCase().includes(q) ||
      item.materials.some((m) => m.toLowerCase().includes(q)) ||
      item.finishes.some((f) => f.toLowerCase().includes(q))
  );
}

export async function generateLiveBudgetPackage(params: {
  budgetTargetUsd: number | null;
  currency: string;
  categoryFilter?: string;
}): Promise<BudgetPackageOption[]> {
  const catalog = await listLiveCatalogSummaries(params.categoryFilter);
  const filtered = catalog.length >= 3 ? catalog : await listLiveCatalogSummaries();
  return buildThreeOptionBudgetPackage(filtered, params.budgetTargetUsd, params.currency);
}

export async function listLiveSuppliersSafe() {
  const rows = await listSuppliers();
  return rows.map((s) => ({
    id: s.id,
    supplierCode: s.supplierCode,
    name: s.name,
    category: s.category,
    status: s.status,
    paymentTerms: s.paymentTerms,
    rating: toNumberOrNull(s.rating),
    approvalNote: s.status === "ACTIVE" ? "Active directory supplier" : "Inactive / under review",
  }));
}

export async function listLivePurchaseOrdersSafe() {
  const rows = await listPurchaseOrders();
  return rows.map((po) => ({
    id: po.id,
    poNumber: po.poNumber,
    supplierId: po.supplierId,
    status: po.status,
    totalAmount: Number(po.totalAmount || 0),
    currency: po.currency,
    expectedDeliveryDate: po.expectedDeliveryDate
      ? new Date(po.expectedDeliveryDate).toISOString().slice(0, 10)
      : "",
    items: Array.isArray(po.items) ? po.items : [],
  }));
}

// ============================================================================
// AUDIT EVENTS (Immutable trail for approvals, substitutes, commercial review)
// ============================================================================

export async function recordAdviceSourcingAudit(input: {
  domain: AdviceSourcingAuditEventRecord["domain"];
  entityType: string;
  entityId: string | number;
  companyId?: number | null;
  actorUserId?: number | null;
  actorEmail?: string;
  actorRole?: string;
  action: string;
  summary: string;
  metadata?: Record<string, unknown>;
}): Promise<AdviceSourcingAuditEventRecord> {
  const eventRef = makeRef("ASA");
  const now = new Date().toISOString();

  if (!isMemoryFallbackActive()) {
    try {
      const [row] = await db
        .insert(adviceSourcingAuditEvents)
        .values({
          eventRef,
          domain: input.domain,
          entityType: input.entityType,
          entityId: String(input.entityId),
          companyId: input.companyId ?? null,
          actorUserId: input.actorUserId ?? null,
          actorEmail: input.actorEmail || "",
          actorRole: input.actorRole || "guest",
          action: input.action,
          summary: input.summary,
          metadata: input.metadata || {},
        })
        .returning();
      if (row) {
        return {
          id: row.id,
          eventRef: row.eventRef,
          domain: row.domain as AdviceSourcingAuditEventRecord["domain"],
          entityType: row.entityType,
          entityId: row.entityId,
          companyId: row.companyId,
          actorUserId: row.actorUserId,
          actorEmail: row.actorEmail,
          actorRole: row.actorRole,
          action: row.action,
          summary: row.summary,
          metadata: row.metadata || {},
          createdAt: row.createdAt.toISOString(),
        };
      }
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  const record: AdviceSourcingAuditEventRecord = {
    id: nextMemId(),
    eventRef,
    domain: input.domain,
    entityType: input.entityType,
    entityId: String(input.entityId),
    companyId: input.companyId ?? null,
    actorUserId: input.actorUserId ?? null,
    actorEmail: input.actorEmail || "",
    actorRole: input.actorRole || "guest",
    action: input.action,
    summary: input.summary,
    metadata: input.metadata || {},
    createdAt: now,
  };
  getMem().auditEvents.unshift(record);
  return record;
}

export async function listAdviceSourcingAuditEvents(params?: {
  domain?: string;
  limit?: number;
}): Promise<AdviceSourcingAuditEventRecord[]> {
  const limit = Math.min(200, Math.max(1, params?.limit || 80));
  if (!isMemoryFallbackActive()) {
    try {
      const rows = params?.domain
        ? await db
            .select()
            .from(adviceSourcingAuditEvents)
            .where(eq(adviceSourcingAuditEvents.domain, params.domain))
            .orderBy(desc(adviceSourcingAuditEvents.createdAt))
            .limit(limit)
        : await db
            .select()
            .from(adviceSourcingAuditEvents)
            .orderBy(desc(adviceSourcingAuditEvents.createdAt))
            .limit(limit);
      return rows.map((row) => ({
        id: row.id,
        eventRef: row.eventRef,
        domain: row.domain as AdviceSourcingAuditEventRecord["domain"],
        entityType: row.entityType,
        entityId: row.entityId,
        companyId: row.companyId,
        actorUserId: row.actorUserId,
        actorEmail: row.actorEmail,
        actorRole: row.actorRole,
        action: row.action,
        summary: row.summary,
        metadata: row.metadata || {},
        createdAt: row.createdAt.toISOString(),
      }));
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  const list = getMem().auditEvents;
  return (params?.domain ? list.filter((e) => e.domain === params.domain) : list).slice(0, limit);
}

// ============================================================================
// PRODUCT ADVICE REQUESTS
// ============================================================================

function mapAdviceRow(r: typeof productAdviceRequests.$inferSelect): StoredAdviceInternal {
  return {
    id: r.id,
    referenceCode: r.referenceCode,
    workflowType: r.workflowType as AdviceWorkflowType,
    userId: r.userId,
    companyId: r.companyId,
    status: r.status as AdviceStatus,
    title: r.title,
    contactName: r.contactName,
    contactEmail: r.contactEmail,
    contactPhone: r.contactPhone,
    budgetAmount: toNumberOrNull(r.budgetAmount),
    currency: r.currency,
    preferredStyle: r.preferredStyle,
    roomType: r.roomType,
    photoUrl: r.photoUrl,
    notes: r.notes,
    payload: r.payload || {},
    nextAction: r.nextAction,
    resumeTokenHash: r.resumeTokenHash,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}

export function stripAdviceInternal(r: StoredAdviceInternal): ProductAdviceRequestRecord {
  const { resumeTokenHash: _h, ...clean } = r;
  void _h;
  return clean;
}

export async function createAdviceRequestRecord(input: {
  workflowType: AdviceWorkflowType;
  userId?: number | null;
  companyId?: number | null;
  status: "DRAFT" | "SUBMITTED";
  title: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  budgetAmount?: number | null;
  currency: string;
  preferredStyle: string;
  roomType: string;
  photoUrl: string;
  notes: string;
  payload: Record<string, unknown>;
}): Promise<{ record: ProductAdviceRequestRecord; resumeToken: string }> {
  const referenceCode = makeRef("ADV");
  const { token, hash } = generateAccessResumeToken();
  const nextAction =
    input.status === "DRAFT"
      ? "Finish details and submit for advisor review"
      : input.workflowType === "CAD_BIM_SPEC"
      ? "Technical team prepares CAD/BIM revision package"
      : "Product advisor reviewing your room brief";
  const now = new Date().toISOString();

  if (!isMemoryFallbackActive()) {
    try {
      const [row] = await db
        .insert(productAdviceRequests)
        .values({
          referenceCode,
          workflowType: input.workflowType,
          userId: input.userId ?? null,
          companyId: input.companyId ?? null,
          status: input.status,
          title: input.title,
          contactName: input.contactName,
          contactEmail: input.contactEmail,
          contactPhone: input.contactPhone,
          budgetAmount: input.budgetAmount != null ? String(input.budgetAmount) : null,
          currency: input.currency,
          preferredStyle: input.preferredStyle,
          roomType: input.roomType,
          photoUrl: input.photoUrl,
          notes: input.notes,
          payload: input.payload,
          nextAction,
          resumeTokenHash: hash,
        })
        .returning();
      if (row) return { record: stripAdviceInternal(mapAdviceRow(row)), resumeToken: token };
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  const stored: StoredAdviceInternal = {
    id: nextMemId(),
    referenceCode,
    workflowType: input.workflowType,
    userId: input.userId ?? null,
    companyId: input.companyId ?? null,
    status: input.status,
    title: input.title,
    contactName: input.contactName,
    contactEmail: input.contactEmail,
    contactPhone: input.contactPhone,
    budgetAmount: input.budgetAmount ?? null,
    currency: input.currency,
    preferredStyle: input.preferredStyle,
    roomType: input.roomType,
    photoUrl: input.photoUrl,
    notes: input.notes,
    payload: input.payload,
    nextAction,
    resumeTokenHash: hash,
    createdAt: now,
    updatedAt: now,
  };
  getMem().adviceRequests.unshift(stored);
  return { record: stripAdviceInternal(stored), resumeToken: token };
}

export async function listAdviceRequestsScoped(params: {
  userId?: number | null;
  companyIds?: number[];
  isAdmin?: boolean;
}): Promise<ProductAdviceRequestRecord[]> {
  if (!isMemoryFallbackActive()) {
    try {
      let rows: Array<typeof productAdviceRequests.$inferSelect> = [];
      if (params.isAdmin) {
        rows = await db
          .select()
          .from(productAdviceRequests)
          .orderBy(desc(productAdviceRequests.updatedAt))
          .limit(100);
      } else {
        const conds = [];
        if (params.userId) conds.push(eq(productAdviceRequests.userId, params.userId));
        if (params.companyIds && params.companyIds.length > 0) {
          conds.push(inArray(productAdviceRequests.companyId, params.companyIds));
        }
        if (conds.length === 0) return [];
        rows = await db
          .select()
          .from(productAdviceRequests)
          .where(conds.length === 1 ? conds[0] : or(...conds))
          .orderBy(desc(productAdviceRequests.updatedAt))
          .limit(100);
      }
      return rows.map((r) => stripAdviceInternal(mapAdviceRow(r)));
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  const all = getMem().adviceRequests;
  if (params.isAdmin) return all.map(stripAdviceInternal);
  return all
    .filter(
      (r) =>
        (params.userId && r.userId === params.userId) ||
        (r.companyId && params.companyIds?.includes(r.companyId))
    )
    .map(stripAdviceInternal);
}

export async function updateAdviceRequestStatusAdmin(
  idOrRef: string | number,
  status: AdviceStatus,
  note: string
): Promise<ProductAdviceRequestRecord | null> {
  const numId = Number(idOrRef);
  const nextActionMap: Record<AdviceStatus, string> = {
    DRAFT: "Complete details to submit",
    SUBMITTED: "Awaiting advisor review",
    IN_REVIEW: "Advisor preparing recommendation",
    PROPOSAL_READY: "Review advisor proposal & approve",
    APPROVED: "Ready for order or studio visit",
    COMPLETED: "Completed",
    CANCELLED: "Cancelled",
  };
  const nextAction = note.trim() || nextActionMap[status];

  if (!isMemoryFallbackActive()) {
    try {
      const cond =
        Number.isInteger(numId) && numId > 0
          ? eq(productAdviceRequests.id, numId)
          : eq(productAdviceRequests.referenceCode, String(idOrRef).toUpperCase());
      const [row] = await db
        .update(productAdviceRequests)
        .set({ status, nextAction, updatedAt: new Date() })
        .where(cond)
        .returning();
      return row ? stripAdviceInternal(mapAdviceRow(row)) : null;
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  const match = getMem().adviceRequests.find(
    (r) =>
      (Number.isInteger(numId) && numId > 0 && r.id === numId) ||
      r.referenceCode.toUpperCase() === String(idOrRef).toUpperCase()
  );
  if (!match) return null;
  match.status = status;
  match.nextAction = nextAction;
  match.updatedAt = new Date().toISOString();
  return stripAdviceInternal(match);
}

// ============================================================================
// PRODUCT COMPARISONS (Saved Material/Finish & SKU comparisons)
// ============================================================================

export async function createComparisonRecord(input: {
  userId?: number | null;
  companyId?: number | null;
  title: string;
  comparisonType: "MATERIAL_FINISH" | "PRODUCT_SKU";
  productIds: string[];
  notes: string;
}): Promise<ProductComparisonRecord> {
  const catalog = await listLiveCatalogSummaries();
  const matchedItems: ProductComparisonItem[] = input.productIds
    .map((pid) => catalog.find((c) => c.id === pid || c.sku === pid))
    .filter((x): x is CatalogSummaryItem => Boolean(x))
    .map((c) => ({
      productId: c.id,
      sku: c.sku,
      name: c.name,
      category: c.category,
      material: c.materials.join(", "),
      finish: c.finishes.join(", "),
      priceUsd: c.priceUsd,
      availabilityLabel: c.availabilityLabel,
      sourceLabel: c.sourceLabel,
      timingLabel: c.timingLabel,
      maintenanceNote: "Verify care guide with product spec sheet",
      waterResistance: c.category.toLowerCase().includes("bath")
        ? "Confirm wet-area rating in spec doc"
        : "Indoor dry-zone finish (verify spec)",
      dimensions: c.dimensions || "Confirm on drawing",
    }));

  if (matchedItems.length < 2) {
    throw new Error("Select at least two valid catalog items to compare.");
  }

  const referenceCode = makeRef("CMP");
  const now = new Date().toISOString();

  if (!isMemoryFallbackActive()) {
    try {
      const [row] = await db
        .insert(productComparisons)
        .values({
          referenceCode,
          userId: input.userId ?? null,
          companyId: input.companyId ?? null,
          title: input.title,
          comparisonType: input.comparisonType,
          items: matchedItems as unknown as Array<Record<string, unknown>>,
          notes: input.notes,
        })
        .returning();
      if (row) {
        return {
          id: row.id,
          referenceCode: row.referenceCode,
          userId: row.userId,
          companyId: row.companyId,
          title: row.title,
          comparisonType: row.comparisonType as ProductComparisonRecord["comparisonType"],
          items: row.items as unknown as ProductComparisonItem[],
          notes: row.notes,
          createdAt: row.createdAt.toISOString(),
          updatedAt: row.updatedAt.toISOString(),
        };
      }
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  const rec: ProductComparisonRecord = {
    id: nextMemId(),
    referenceCode,
    userId: input.userId ?? null,
    companyId: input.companyId ?? null,
    title: input.title,
    comparisonType: input.comparisonType,
    items: matchedItems,
    notes: input.notes,
    createdAt: now,
    updatedAt: now,
  };
  getMem().comparisons.unshift(rec);
  return rec;
}

export async function listComparisonsScoped(params: {
  userId?: number | null;
  companyIds?: number[];
  isAdmin?: boolean;
}): Promise<ProductComparisonRecord[]> {
  if (!isMemoryFallbackActive()) {
    try {
      let rows: Array<typeof productComparisons.$inferSelect> = [];
      if (params.isAdmin) {
        rows = await db
          .select()
          .from(productComparisons)
          .orderBy(desc(productComparisons.createdAt))
          .limit(50);
      } else {
        const conds = [];
        if (params.userId) conds.push(eq(productComparisons.userId, params.userId));
        if (params.companyIds?.length) {
          conds.push(inArray(productComparisons.companyId, params.companyIds));
        }
        if (conds.length === 0) return [];
        rows = await db
          .select()
          .from(productComparisons)
          .where(conds.length === 1 ? conds[0] : or(...conds))
          .orderBy(desc(productComparisons.createdAt))
          .limit(50);
      }
      return rows.map((row) => ({
        id: row.id,
        referenceCode: row.referenceCode,
        userId: row.userId,
        companyId: row.companyId,
        title: row.title,
        comparisonType: row.comparisonType as ProductComparisonRecord["comparisonType"],
        items: row.items as unknown as ProductComparisonItem[],
        notes: row.notes,
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
      }));
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  const all = getMem().comparisons;
  if (params.isAdmin) return all;
  return all.filter(
    (r) =>
      (params.userId && r.userId === params.userId) ||
      (r.companyId && params.companyIds?.includes(r.companyId))
  );
}

// ============================================================================
// PRODUCT CONFIGURATIONS & BUNDLE-FIT CHECKS
// ============================================================================

export async function createConfigurationRecord(input: {
  userId?: number | null;
  companyId?: number | null;
  productId: string;
  selectedFinish: string;
  selectedMaterial: string;
  selectedSize: string;
  hardwareOption: string;
  customWidthMm?: number | null;
  customDepthMm?: number | null;
  customHeightMm?: number | null;
  roomWidthMm?: number | null;
  roomDepthMm?: number | null;
  bundleItems: Array<{ productId: string; name: string; widthMm?: number; depthMm?: number }>;
}): Promise<ProductConfigurationRecord> {
  const catalog = await listLiveCatalogSummaries();
  const product = catalog.find((c) => c.id === input.productId || c.sku === input.productId);
  if (!product) {
    throw new Error("Selected catalog product was not found.");
  }

  const fit = evaluateBundleFit({
    customWidthMm: input.customWidthMm,
    customDepthMm: input.customDepthMm,
    roomWidthMm: input.roomWidthMm,
    roomDepthMm: input.roomDepthMm,
    bundleItems: input.bundleItems,
  });

  const referenceCode = makeRef("CFG");
  const now = new Date().toISOString();

  if (!isMemoryFallbackActive()) {
    try {
      const [row] = await db
        .insert(productConfigurations)
        .values({
          referenceCode,
          userId: input.userId ?? null,
          companyId: input.companyId ?? null,
          productId: product.id,
          sku: product.sku,
          productName: product.name,
          selectedFinish: input.selectedFinish,
          selectedMaterial: input.selectedMaterial,
          selectedSize: input.selectedSize,
          hardwareOption: input.hardwareOption,
          customWidthMm: input.customWidthMm ?? null,
          customDepthMm: input.customDepthMm ?? null,
          customHeightMm: input.customHeightMm ?? null,
          roomWidthMm: input.roomWidthMm ?? null,
          roomDepthMm: input.roomDepthMm ?? null,
          bundleItems: input.bundleItems as unknown as Array<Record<string, unknown>>,
          bundleFitResult: fit.result,
          bundleFitNotes: fit.notes,
          unitPriceUsd: product.priceUsd != null ? String(product.priceUsd) : null,
          priceSource: product.sourceLabel,
          availabilityLabel: product.availabilityLabel,
        })
        .returning();
      if (row) {
        return {
          id: row.id,
          referenceCode: row.referenceCode,
          userId: row.userId,
          companyId: row.companyId,
          productId: row.productId,
          sku: row.sku,
          productName: row.productName,
          selectedFinish: row.selectedFinish,
          selectedMaterial: row.selectedMaterial,
          selectedSize: row.selectedSize,
          hardwareOption: row.hardwareOption,
          customWidthMm: row.customWidthMm,
          customDepthMm: row.customDepthMm,
          customHeightMm: row.customHeightMm,
          roomWidthMm: row.roomWidthMm,
          roomDepthMm: row.roomDepthMm,
          bundleItems: row.bundleItems as unknown as ProductConfigurationRecord["bundleItems"],
          bundleFitResult: row.bundleFitResult as CompatibilityResult,
          bundleFitNotes: row.bundleFitNotes,
          unitPriceUsd: toNumberOrNull(row.unitPriceUsd),
          priceSource: row.priceSource,
          availabilityLabel: row.availabilityLabel,
          createdAt: row.createdAt.toISOString(),
        };
      }
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  const rec: ProductConfigurationRecord = {
    id: nextMemId(),
    referenceCode,
    userId: input.userId ?? null,
    companyId: input.companyId ?? null,
    productId: product.id,
    sku: product.sku,
    productName: product.name,
    selectedFinish: input.selectedFinish,
    selectedMaterial: input.selectedMaterial,
    selectedSize: input.selectedSize,
    hardwareOption: input.hardwareOption,
    customWidthMm: input.customWidthMm ?? null,
    customDepthMm: input.customDepthMm ?? null,
    customHeightMm: input.customHeightMm ?? null,
    roomWidthMm: input.roomWidthMm ?? null,
    roomDepthMm: input.roomDepthMm ?? null,
    bundleItems: input.bundleItems,
    bundleFitResult: fit.result,
    bundleFitNotes: fit.notes,
    unitPriceUsd: product.priceUsd,
    priceSource: product.sourceLabel,
    availabilityLabel: product.availabilityLabel,
    createdAt: now,
  };
  getMem().configurations.unshift(rec);
  return rec;
}

export async function listConfigurationsScoped(params: {
  userId?: number | null;
  companyIds?: number[];
  isAdmin?: boolean;
}): Promise<ProductConfigurationRecord[]> {
  if (!isMemoryFallbackActive()) {
    try {
      const rows = params.isAdmin
        ? await db.select().from(productConfigurations).orderBy(desc(productConfigurations.createdAt)).limit(50)
        : await (() => {
            const conds = [];
            if (params.userId) conds.push(eq(productConfigurations.userId, params.userId));
            if (params.companyIds?.length) {
              conds.push(inArray(productConfigurations.companyId, params.companyIds));
            }
            if (conds.length === 0) return Promise.resolve([]);
            return db
              .select()
              .from(productConfigurations)
              .where(conds.length === 1 ? conds[0] : or(...conds))
              .orderBy(desc(productConfigurations.createdAt))
              .limit(50);
          })();
      return rows.map((row) => ({
        id: row.id,
        referenceCode: row.referenceCode,
        userId: row.userId,
        companyId: row.companyId,
        productId: row.productId,
        sku: row.sku,
        productName: row.productName,
        selectedFinish: row.selectedFinish,
        selectedMaterial: row.selectedMaterial,
        selectedSize: row.selectedSize,
        hardwareOption: row.hardwareOption,
        customWidthMm: row.customWidthMm,
        customDepthMm: row.customDepthMm,
        customHeightMm: row.customHeightMm,
        roomWidthMm: row.roomWidthMm,
        roomDepthMm: row.roomDepthMm,
        bundleItems: row.bundleItems as unknown as ProductConfigurationRecord["bundleItems"],
        bundleFitResult: row.bundleFitResult as CompatibilityResult,
        bundleFitNotes: row.bundleFitNotes,
        unitPriceUsd: toNumberOrNull(row.unitPriceUsd),
        priceSource: row.priceSource,
        availabilityLabel: row.availabilityLabel,
        createdAt: row.createdAt.toISOString(),
      }));
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  const all = getMem().configurations;
  if (params.isAdmin) return all;
  return all.filter(
    (r) =>
      (params.userId && r.userId === params.userId) ||
      (r.companyId && params.companyIds?.includes(r.companyId))
  );
}

// ============================================================================
// MATERIAL SAMPLE RESERVATIONS
// ============================================================================

export async function createSampleReservationRecord(input: {
  userId?: number | null;
  companyId?: number | null;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  deliveryAddress: string;
  returnDate: string;
  items: MaterialSampleReservationRecord["items"];
  notes: string;
}): Promise<MaterialSampleReservationRecord> {
  const reservationRef = makeRef("SMP");
  const now = new Date().toISOString();

  if (!isMemoryFallbackActive()) {
    try {
      const [row] = await db
        .insert(materialSampleReservations)
        .values({
          reservationRef,
          userId: input.userId ?? null,
          companyId: input.companyId ?? null,
          contactName: input.contactName,
          contactEmail: input.contactEmail,
          contactPhone: input.contactPhone,
          deliveryAddress: input.deliveryAddress,
          returnDate: input.returnDate,
          items: input.items as unknown as Array<Record<string, unknown>>,
          status: "REQUESTED",
          sourceLabel: "Showroom Sample Library",
          notes: input.notes,
        })
        .returning();
      if (row) {
        return {
          id: row.id,
          reservationRef: row.reservationRef,
          userId: row.userId,
          companyId: row.companyId,
          contactName: row.contactName,
          contactEmail: row.contactEmail,
          contactPhone: row.contactPhone,
          deliveryAddress: row.deliveryAddress,
          returnDate: row.returnDate,
          items: row.items as unknown as MaterialSampleReservationRecord["items"],
          status: row.status as SampleReservationStatus,
          sourceLabel: row.sourceLabel,
          notes: row.notes,
          createdAt: row.createdAt.toISOString(),
          updatedAt: row.updatedAt.toISOString(),
        };
      }
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  const rec: MaterialSampleReservationRecord = {
    id: nextMemId(),
    reservationRef,
    userId: input.userId ?? null,
    companyId: input.companyId ?? null,
    contactName: input.contactName,
    contactEmail: input.contactEmail,
    contactPhone: input.contactPhone,
    deliveryAddress: input.deliveryAddress,
    returnDate: input.returnDate,
    items: input.items,
    status: "REQUESTED",
    sourceLabel: "Showroom Sample Library",
    notes: input.notes,
    createdAt: now,
    updatedAt: now,
  };
  getMem().sampleReservations.unshift(rec);
  return rec;
}

export async function listSampleReservationsScoped(params: {
  userId?: number | null;
  companyIds?: number[];
  isAdmin?: boolean;
}): Promise<MaterialSampleReservationRecord[]> {
  if (!isMemoryFallbackActive()) {
    try {
      const rows = params.isAdmin
        ? await db.select().from(materialSampleReservations).orderBy(desc(materialSampleReservations.createdAt)).limit(60)
        : await (() => {
            const conds = [];
            if (params.userId) conds.push(eq(materialSampleReservations.userId, params.userId));
            if (params.companyIds?.length) {
              conds.push(inArray(materialSampleReservations.companyId, params.companyIds));
            }
            if (conds.length === 0) return Promise.resolve([]);
            return db
              .select()
              .from(materialSampleReservations)
              .where(conds.length === 1 ? conds[0] : or(...conds))
              .orderBy(desc(materialSampleReservations.createdAt))
              .limit(60);
          })();
      return rows.map((row) => ({
        id: row.id,
        reservationRef: row.reservationRef,
        userId: row.userId,
        companyId: row.companyId,
        contactName: row.contactName,
        contactEmail: row.contactEmail,
        contactPhone: row.contactPhone,
        deliveryAddress: row.deliveryAddress,
        returnDate: row.returnDate,
        items: row.items as unknown as MaterialSampleReservationRecord["items"],
        status: row.status as SampleReservationStatus,
        sourceLabel: row.sourceLabel,
        notes: row.notes,
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
      }));
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  const all = getMem().sampleReservations;
  if (params.isAdmin) return all;
  return all.filter(
    (r) =>
      (params.userId && r.userId === params.userId) ||
      (r.companyId && params.companyIds?.includes(r.companyId))
  );
}

// ============================================================================
// 3D ROOM PLAN VERSIONS & VERSION APPROVAL
// ============================================================================

export async function createRoomPlanVersionRecord(input: {
  planRef?: string;
  userId?: number | null;
  companyId?: number | null;
  title: string;
  roomType: string;
  lengthMm: number;
  widthMm: number;
  ceilingHeightMm: number;
  placements: RoomPlanItemPlacement[];
}): Promise<RoomPlanVersionRecord> {
  const planRef = input.planRef?.trim() || makeRef("PLN");
  const existing = await listRoomPlanVersionsScoped({ isAdmin: true, planRef });
  const versionNumber = existing.reduce((max, p) => Math.max(max, p.versionNumber), 0) + 1;
  const now = new Date().toISOString();

  if (!isMemoryFallbackActive()) {
    try {
      const [row] = await db
        .insert(roomPlanVersions)
        .values({
          planRef,
          versionNumber,
          userId: input.userId ?? null,
          companyId: input.companyId ?? null,
          title: input.title,
          roomType: input.roomType,
          lengthMm: input.lengthMm,
          widthMm: input.widthMm,
          ceilingHeightMm: input.ceilingHeightMm,
          placements: input.placements as unknown as Array<Record<string, unknown>>,
          status: "READY_FOR_APPROVAL",
        })
        .returning();
      if (row) {
        return {
          id: row.id,
          planRef: row.planRef,
          versionNumber: row.versionNumber,
          userId: row.userId,
          companyId: row.companyId,
          title: row.title,
          roomType: row.roomType,
          lengthMm: row.lengthMm,
          widthMm: row.widthMm,
          ceilingHeightMm: row.ceilingHeightMm,
          placements: row.placements as unknown as RoomPlanItemPlacement[],
          status: row.status as RoomPlanVersionRecord["status"],
          approvedByUserId: row.approvedByUserId,
          approvedByEmail: row.approvedByEmail,
          approvalNote: row.approvalNote,
          approvedAt: row.approvedAt ? row.approvedAt.toISOString() : null,
          createdAt: row.createdAt.toISOString(),
        };
      }
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  const rec: RoomPlanVersionRecord = {
    id: nextMemId(),
    planRef,
    versionNumber,
    userId: input.userId ?? null,
    companyId: input.companyId ?? null,
    title: input.title,
    roomType: input.roomType,
    lengthMm: input.lengthMm,
    widthMm: input.widthMm,
    ceilingHeightMm: input.ceilingHeightMm,
    placements: input.placements,
    status: "READY_FOR_APPROVAL",
    approvedByUserId: null,
    approvedByEmail: "",
    approvalNote: "",
    approvedAt: null,
    createdAt: now,
  };
  getMem().roomPlans.unshift(rec);
  return rec;
}

export async function listRoomPlanVersionsScoped(params: {
  userId?: number | null;
  companyIds?: number[];
  isAdmin?: boolean;
  planRef?: string;
}): Promise<RoomPlanVersionRecord[]> {
  if (!isMemoryFallbackActive()) {
    try {
      const conds = [];
      if (params.planRef) conds.push(eq(roomPlanVersions.planRef, params.planRef));
      if (!params.isAdmin) {
        const own = [];
        if (params.userId) own.push(eq(roomPlanVersions.userId, params.userId));
        if (params.companyIds?.length) {
          own.push(inArray(roomPlanVersions.companyId, params.companyIds));
        }
        if (own.length === 0) return [];
        conds.push(own.length === 1 ? own[0] : or(...own));
      }
      const rows = conds.length
        ? await db
            .select()
            .from(roomPlanVersions)
            .where(conds.length === 1 ? conds[0] : and(...conds))
            .orderBy(desc(roomPlanVersions.createdAt))
            .limit(60)
        : await db.select().from(roomPlanVersions).orderBy(desc(roomPlanVersions.createdAt)).limit(60);
      return rows.map((row) => ({
        id: row.id,
        planRef: row.planRef,
        versionNumber: row.versionNumber,
        userId: row.userId,
        companyId: row.companyId,
        title: row.title,
        roomType: row.roomType,
        lengthMm: row.lengthMm,
        widthMm: row.widthMm,
        ceilingHeightMm: row.ceilingHeightMm,
        placements: row.placements as unknown as RoomPlanItemPlacement[],
        status: row.status as RoomPlanVersionRecord["status"],
        approvedByUserId: row.approvedByUserId,
        approvedByEmail: row.approvedByEmail,
        approvalNote: row.approvalNote,
        approvedAt: row.approvedAt ? row.approvedAt.toISOString() : null,
        createdAt: row.createdAt.toISOString(),
      }));
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  return getMem().roomPlans.filter((p) => {
    if (params.planRef && p.planRef !== params.planRef) return false;
    if (params.isAdmin) return true;
    return (
      (params.userId && p.userId === params.userId) ||
      (p.companyId && params.companyIds?.includes(p.companyId))
    );
  });
}

export async function getRoomPlanVersionById(id: number): Promise<RoomPlanVersionRecord | null> {
  if (!isMemoryFallbackActive()) {
    try {
      const [row] = await db.select().from(roomPlanVersions).where(eq(roomPlanVersions.id, id));
      if (!row) return null;
      return {
        id: row.id,
        planRef: row.planRef,
        versionNumber: row.versionNumber,
        userId: row.userId,
        companyId: row.companyId,
        title: row.title,
        roomType: row.roomType,
        lengthMm: row.lengthMm,
        widthMm: row.widthMm,
        ceilingHeightMm: row.ceilingHeightMm,
        placements: row.placements as unknown as RoomPlanItemPlacement[],
        status: row.status as RoomPlanVersionRecord["status"],
        approvedByUserId: row.approvedByUserId,
        approvedByEmail: row.approvedByEmail,
        approvalNote: row.approvalNote,
        approvedAt: row.approvedAt ? row.approvedAt.toISOString() : null,
        createdAt: row.createdAt.toISOString(),
      };
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  return getMem().roomPlans.find((p) => p.id === id) || null;
}

export async function approveRoomPlanVersionRecord(params: {
  id: number;
  planRef: string;
  approvedByUserId: number;
  approvedByEmail: string;
  approvalNote: string;
}): Promise<RoomPlanVersionRecord | null> {
  const nowDate = new Date();
  if (!isMemoryFallbackActive()) {
    try {
      await db
        .update(roomPlanVersions)
        .set({ status: "SUPERSEDED" })
        .where(and(eq(roomPlanVersions.planRef, params.planRef), eq(roomPlanVersions.status, "APPROVED")));
      const [row] = await db
        .update(roomPlanVersions)
        .set({
          status: "APPROVED",
          approvedByUserId: params.approvedByUserId,
          approvedByEmail: params.approvedByEmail,
          approvalNote: params.approvalNote,
          approvedAt: nowDate,
        })
        .where(eq(roomPlanVersions.id, params.id))
        .returning();
      if (!row) return null;
      return {
        id: row.id,
        planRef: row.planRef,
        versionNumber: row.versionNumber,
        userId: row.userId,
        companyId: row.companyId,
        title: row.title,
        roomType: row.roomType,
        lengthMm: row.lengthMm,
        widthMm: row.widthMm,
        ceilingHeightMm: row.ceilingHeightMm,
        placements: row.placements as unknown as RoomPlanItemPlacement[],
        status: row.status as RoomPlanVersionRecord["status"],
        approvedByUserId: row.approvedByUserId,
        approvedByEmail: row.approvedByEmail,
        approvalNote: row.approvalNote,
        approvedAt: row.approvedAt ? row.approvedAt.toISOString() : null,
        createdAt: row.createdAt.toISOString(),
      };
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  for (const p of getMem().roomPlans) {
    if (p.planRef === params.planRef && p.status === "APPROVED") p.status = "SUPERSEDED";
  }
  const target = getMem().roomPlans.find((p) => p.id === params.id);
  if (!target) return null;
  target.status = "APPROVED";
  target.approvedByUserId = params.approvedByUserId;
  target.approvedByEmail = params.approvedByEmail;
  target.approvalNote = params.approvalNote;
  target.approvedAt = nowDate.toISOString();
  return target;
}

// ============================================================================
// COMPATIBILITY CHECKS
// ============================================================================

export async function createCompatibilityCheckRecord(input: {
  userId?: number | null;
  companyId?: number | null;
  title: string;
  inputs: CompatibilityCheckInput;
}): Promise<CompatibilityCheckRecord> {
  const outcome = evaluateFixtureCompatibility(input.inputs);
  const checkRef = makeRef("FIT");
  const now = new Date().toISOString();

  if (!isMemoryFallbackActive()) {
    try {
      const [row] = await db
        .insert(compatibilityChecks)
        .values({
          checkRef,
          userId: input.userId ?? null,
          companyId: input.companyId ?? null,
          title: input.title,
          inputs: input.inputs as unknown as Record<string, unknown>,
          overallResult: outcome.overallResult,
          checks: outcome.checks as unknown as Array<Record<string, unknown>>,
        })
        .returning();
      if (row) {
        return {
          id: row.id,
          checkRef: row.checkRef,
          userId: row.userId,
          companyId: row.companyId,
          title: row.title,
          inputs: row.inputs as unknown as CompatibilityCheckInput,
          overallResult: row.overallResult as CompatibilityResult,
          checks: row.checks as unknown as CompatibilityCheckRecord["checks"],
          createdAt: row.createdAt.toISOString(),
        };
      }
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  const rec: CompatibilityCheckRecord = {
    id: nextMemId(),
    checkRef,
    userId: input.userId ?? null,
    companyId: input.companyId ?? null,
    title: input.title,
    inputs: input.inputs,
    overallResult: outcome.overallResult,
    checks: outcome.checks,
    createdAt: now,
  };
  getMem().compatibilityChecks.unshift(rec);
  return rec;
}

export async function listCompatibilityChecksScoped(params: {
  userId?: number | null;
  companyIds?: number[];
  isAdmin?: boolean;
}): Promise<CompatibilityCheckRecord[]> {
  if (!isMemoryFallbackActive()) {
    try {
      const rows = params.isAdmin
        ? await db.select().from(compatibilityChecks).orderBy(desc(compatibilityChecks.createdAt)).limit(40)
        : await (() => {
            const conds = [];
            if (params.userId) conds.push(eq(compatibilityChecks.userId, params.userId));
            if (params.companyIds?.length) {
              conds.push(inArray(compatibilityChecks.companyId, params.companyIds));
            }
            if (conds.length === 0) return Promise.resolve([]);
            return db
              .select()
              .from(compatibilityChecks)
              .where(conds.length === 1 ? conds[0] : or(...conds))
              .orderBy(desc(compatibilityChecks.createdAt))
              .limit(40);
          })();
      return rows.map((row) => ({
        id: row.id,
        checkRef: row.checkRef,
        userId: row.userId,
        companyId: row.companyId,
        title: row.title,
        inputs: row.inputs as unknown as CompatibilityCheckInput,
        overallResult: row.overallResult as CompatibilityResult,
        checks: row.checks as unknown as CompatibilityCheckRecord["checks"],
        createdAt: row.createdAt.toISOString(),
      }));
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  const all = getMem().compatibilityChecks;
  if (params.isAdmin) return all;
  return all.filter(
    (r) =>
      (params.userId && r.userId === params.userId) ||
      (r.companyId && params.companyIds?.includes(r.companyId))
  );
}

// ============================================================================
// STUDIO / SAMPLE-LIBRARY APPOINTMENTS
// ============================================================================

export async function createStudioVisitRecord(input: {
  userId?: number | null;
  companyId?: number | null;
  purpose: StudioVisitPurpose;
  locationName: string;
  preferredDate: string;
  timeWindow: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  requestedSamples: string[];
  notes: string;
}): Promise<StudioVisitRequestRecord> {
  const visitRef = makeRef("STD");
  const now = new Date().toISOString();

  if (!isMemoryFallbackActive()) {
    try {
      const [row] = await db
        .insert(studioVisitRequests)
        .values({
          visitRef,
          userId: input.userId ?? null,
          companyId: input.companyId ?? null,
          purpose: input.purpose,
          locationName: input.locationName,
          preferredDate: input.preferredDate,
          timeWindow: input.timeWindow,
          contactName: input.contactName,
          contactEmail: input.contactEmail,
          contactPhone: input.contactPhone,
          requestedSamples: input.requestedSamples,
          notes: input.notes,
          status: "REQUESTED",
        })
        .returning();
      if (row) {
        return {
          id: row.id,
          visitRef: row.visitRef,
          userId: row.userId,
          companyId: row.companyId,
          purpose: row.purpose as StudioVisitPurpose,
          locationName: row.locationName,
          preferredDate: row.preferredDate,
          timeWindow: row.timeWindow,
          contactName: row.contactName,
          contactEmail: row.contactEmail,
          contactPhone: row.contactPhone,
          requestedSamples: row.requestedSamples,
          notes: row.notes,
          status: row.status as StudioVisitStatus,
          createdAt: row.createdAt.toISOString(),
          updatedAt: row.updatedAt.toISOString(),
        };
      }
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  const rec: StudioVisitRequestRecord = {
    id: nextMemId(),
    visitRef,
    userId: input.userId ?? null,
    companyId: input.companyId ?? null,
    purpose: input.purpose,
    locationName: input.locationName,
    preferredDate: input.preferredDate,
    timeWindow: input.timeWindow,
    contactName: input.contactName,
    contactEmail: input.contactEmail,
    contactPhone: input.contactPhone,
    requestedSamples: input.requestedSamples,
    notes: input.notes,
    status: "REQUESTED",
    createdAt: now,
    updatedAt: now,
  };
  getMem().studioVisits.unshift(rec);
  return rec;
}

export async function listStudioVisitsScoped(params: {
  userId?: number | null;
  companyIds?: number[];
  isAdmin?: boolean;
}): Promise<StudioVisitRequestRecord[]> {
  if (!isMemoryFallbackActive()) {
    try {
      const rows = params.isAdmin
        ? await db.select().from(studioVisitRequests).orderBy(desc(studioVisitRequests.createdAt)).limit(50)
        : await (() => {
            const conds = [];
            if (params.userId) conds.push(eq(studioVisitRequests.userId, params.userId));
            if (params.companyIds?.length) {
              conds.push(inArray(studioVisitRequests.companyId, params.companyIds));
            }
            if (conds.length === 0) return Promise.resolve([]);
            return db
              .select()
              .from(studioVisitRequests)
              .where(conds.length === 1 ? conds[0] : or(...conds))
              .orderBy(desc(studioVisitRequests.createdAt))
              .limit(50);
          })();
      return rows.map((row) => ({
        id: row.id,
        visitRef: row.visitRef,
        userId: row.userId,
        companyId: row.companyId,
        purpose: row.purpose as StudioVisitPurpose,
        locationName: row.locationName,
        preferredDate: row.preferredDate,
        timeWindow: row.timeWindow,
        contactName: row.contactName,
        contactEmail: row.contactEmail,
        contactPhone: row.contactPhone,
        requestedSamples: row.requestedSamples,
        notes: row.notes,
        status: row.status as StudioVisitStatus,
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
      }));
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  const all = getMem().studioVisits;
  if (params.isAdmin) return all;
  return all.filter(
    (r) =>
      (params.userId && r.userId === params.userId) ||
      (r.companyId && params.companyIds?.includes(r.companyId))
  );
}

// ============================================================================
// SOURCING REQUESTS, QUOTE VERSIONS & SKU SUBSTITUTIONS
// ============================================================================

function mapSourcingRow(r: typeof sourcingRequests.$inferSelect): StoredSourcingInternal {
  const details = (r.details || {}) as Record<string, unknown>;
  const rich = extractSourcingRichPayload(details);
  return {
    id: r.id,
    referenceCode: r.referenceCode,
    requestType: r.requestType as SourcingRequestType,
    userId: r.userId,
    companyId: r.companyId,
    supplierId: r.supplierId,
    status: r.status as SourcingStatus,
    title: r.title,
    contactName: r.contactName,
    contactEmail: r.contactEmail,
    contactPhone: r.contactPhone,
    projectSite: r.projectSite,
    requiredByDate: r.requiredByDate,
    currency: r.currency,
    sourceLabel: r.sourceLabel,
    availabilityNote: r.availabilityNote,
    boqItems: (r.boqItems || []) as unknown as BoqLineItem[],
    linkedProducts: rich.linkedProducts,
    requestedServices: rich.requestedServices,
    customRequirements: rich.customRequirements,
    adminViewedAt: rich.adminViewedAt,
    adminViewedByEmail: rich.adminViewedByEmail,
    adminViewedByRole: rich.adminViewedByRole,
    editLocked: rich.editLocked,
    details,
    nextAction: r.nextAction,
    resumeTokenHash: r.resumeTokenHash,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}

export function stripSourcingInternal(r: StoredSourcingInternal): SourcingRequestRecord {
  const { resumeTokenHash: _h, ...clean } = r;
  void _h;
  return clean;
}

export async function createSourcingRequestRecord(input: {
  requestType: SourcingRequestType;
  userId?: number | null;
  companyId?: number | null;
  supplierId?: number | null;
  status: "DRAFT" | "SUBMITTED";
  title: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  projectSite: string;
  requiredByDate: string;
  currency: string;
  boqItems: BoqLineItem[];
  linkedProducts?: LinkedProductRfqItem[];
  requestedServices?: RequestedServiceRfqItem[];
  customRequirements?: CustomRequirementRfqItem[];
  details: Record<string, unknown>;
}): Promise<{ record: SourcingRequestRecord; resumeToken: string }> {
  const referenceCode = makeRef("SRC");
  const { token, hash } = generateAccessResumeToken();
  const normalizedBoq = input.boqItems.map((item, idx) => ({ ...item, lineNo: item.lineNo || idx + 1 }));
  const mergedDetails = mergeSourcingRichDetails(null, {
    linkedProducts: input.linkedProducts || [],
    requestedServices: input.requestedServices || [],
    customRequirements: input.customRequirements || [],
    extraDetails: input.details || {},
  });
  const rich = extractSourcingRichPayload(mergedDetails);
  const availabilityNote =
    "Stock, supplier approval, and unit prices are unconfirmed until our sourcing desk issues a verified quote.";
  const nextAction =
    input.status === "DRAFT"
      ? "Review items and submit sourcing request (editable until admin views)"
      : input.requestType === "SUPPLIER_QUALIFICATION"
      ? "Sourcing team checks supplier credentials (not auto-approved)"
      : "Submitted — editable until viewed by an authorized administrator";
  const now = new Date().toISOString();

  if (!isMemoryFallbackActive()) {
    try {
      const [row] = await db
        .insert(sourcingRequests)
        .values({
          referenceCode,
          requestType: input.requestType,
          userId: input.userId ?? null,
          companyId: input.companyId ?? null,
          supplierId: input.supplierId ?? null,
          status: input.status,
          title: input.title,
          contactName: input.contactName,
          contactEmail: input.contactEmail,
          contactPhone: input.contactPhone,
          projectSite: input.projectSite,
          requiredByDate: input.requiredByDate,
          currency: input.currency,
          sourceLabel: "Sourcing desk enquiry",
          availabilityNote,
          boqItems: normalizedBoq as unknown as Array<Record<string, unknown>>,
          details: mergedDetails,
          nextAction,
          resumeTokenHash: hash,
        })
        .returning();
      if (row) return { record: stripSourcingInternal(mapSourcingRow(row)), resumeToken: token };
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  const stored: StoredSourcingInternal = {
    id: nextMemId(),
    referenceCode,
    requestType: input.requestType,
    userId: input.userId ?? null,
    companyId: input.companyId ?? null,
    supplierId: input.supplierId ?? null,
    status: input.status,
    title: input.title,
    contactName: input.contactName,
    contactEmail: input.contactEmail,
    contactPhone: input.contactPhone,
    projectSite: input.projectSite,
    requiredByDate: input.requiredByDate,
    currency: input.currency,
    sourceLabel: "Sourcing desk enquiry",
    availabilityNote,
    boqItems: normalizedBoq,
    linkedProducts: rich.linkedProducts,
    requestedServices: rich.requestedServices,
    customRequirements: rich.customRequirements,
    adminViewedAt: null,
    adminViewedByEmail: "",
    adminViewedByRole: "",
    editLocked: false,
    details: mergedDetails,
    nextAction,
    resumeTokenHash: hash,
    createdAt: now,
    updatedAt: now,
  };
  getMem().sourcingRequests.unshift(stored);
  return { record: stripSourcingInternal(stored), resumeToken: token };
}

export async function getSourcingRequestInternal(idOrRef: string | number): Promise<StoredSourcingInternal | null> {
  const numId = Number(idOrRef);
  if (!isMemoryFallbackActive()) {
    try {
      const cond =
        Number.isInteger(numId) && numId > 0
          ? eq(sourcingRequests.id, numId)
          : eq(sourcingRequests.referenceCode, String(idOrRef).trim().toUpperCase());
      const [row] = await db.select().from(sourcingRequests).where(cond);
      return row ? mapSourcingRow(row) : null;
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  return (
    getMem().sourcingRequests.find(
      (r) =>
        (Number.isInteger(numId) && numId > 0 && r.id === numId) ||
        r.referenceCode.toUpperCase() === String(idOrRef).trim().toUpperCase()
    ) || null
  );
}

export async function listSourcingRequestsScoped(params: {
  userId?: number | null;
  companyIds?: number[];
  isAdmin?: boolean;
}): Promise<SourcingRequestRecord[]> {
  if (!isMemoryFallbackActive()) {
    try {
      const rows = params.isAdmin
        ? await db.select().from(sourcingRequests).orderBy(desc(sourcingRequests.updatedAt)).limit(100)
        : await (() => {
            const conds = [];
            if (params.userId) conds.push(eq(sourcingRequests.userId, params.userId));
            if (params.companyIds?.length) {
              conds.push(inArray(sourcingRequests.companyId, params.companyIds));
            }
            if (conds.length === 0) return Promise.resolve([]);
            return db
              .select()
              .from(sourcingRequests)
              .where(conds.length === 1 ? conds[0] : or(...conds))
              .orderBy(desc(sourcingRequests.updatedAt))
              .limit(100);
          })();
      return rows.map((r) => stripSourcingInternal(mapSourcingRow(r)));
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  const all = getMem().sourcingRequests;
  if (params.isAdmin) return all.map(stripSourcingInternal);
  return all
    .filter(
      (r) =>
        (params.userId && r.userId === params.userId) ||
        (r.companyId && params.companyIds?.includes(r.companyId))
    )
    .map(stripSourcingInternal);
}

export async function updateSourcingStatusAdmin(
  idOrRef: string | number,
  status: SourcingStatus,
  availabilityNote?: string,
  note?: string
): Promise<SourcingRequestRecord | null> {
  const existing = await getSourcingRequestInternal(idOrRef);
  if (!existing) return null;
  const nextAction = note?.trim() || `Status updated to ${status.replace(/_/g, " ").toLowerCase()}`;

  if (!isMemoryFallbackActive()) {
    try {
      const [row] = await db
        .update(sourcingRequests)
        .set({
          status,
          availabilityNote: availabilityNote?.trim() || existing.availabilityNote,
          nextAction,
          updatedAt: new Date(),
        })
        .where(eq(sourcingRequests.id, existing.id))
        .returning();
      return row ? stripSourcingInternal(mapSourcingRow(row)) : null;
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  existing.status = status;
  if (availabilityNote?.trim()) existing.availabilityNote = availabilityNote.trim();
  existing.nextAction = nextAction;
  existing.updatedAt = new Date().toISOString();
  return stripSourcingInternal(existing);
}

export async function updateSourcingRequestRecord(
  idOrRef: string | number,
  patch: {
    requestType?: SourcingRequestType;
    title?: string;
    contactName?: string;
    contactEmail?: string;
    contactPhone?: string;
    projectSite?: string;
    requiredByDate?: string;
    currency?: string;
    boqItems?: BoqLineItem[];
    linkedProducts?: LinkedProductRfqItem[];
    requestedServices?: RequestedServiceRfqItem[];
    customRequirements?: CustomRequirementRfqItem[];
    notes?: string;
    status?: "DRAFT" | "SUBMITTED";
  }
): Promise<SourcingRequestRecord | null> {
  const existing = await getSourcingRequestInternal(idOrRef);
  if (!existing) return null;

  const nextStatus: SourcingStatus = patch.status ?? existing.status;
  const normalizedBoq = patch.boqItems
    ? patch.boqItems.map((item, idx) => ({ ...item, lineNo: item.lineNo || idx + 1 }))
    : existing.boqItems;
  const mergedDetails = mergeSourcingRichDetails(existing.details, {
    linkedProducts: patch.linkedProducts,
    requestedServices: patch.requestedServices,
    customRequirements: patch.customRequirements,
    notes: patch.notes,
  });
  const rich = extractSourcingRichPayload(mergedDetails);
  const nextAction =
    nextStatus === "DRAFT"
      ? "Draft saved — edit and submit when ready"
      : "Submitted — editable until viewed by an authorized administrator";

  if (!isMemoryFallbackActive()) {
    try {
      const [row] = await db
        .update(sourcingRequests)
        .set({
          requestType: patch.requestType ?? existing.requestType,
          title: patch.title ?? existing.title,
          contactName: patch.contactName ?? existing.contactName,
          contactEmail: patch.contactEmail ?? existing.contactEmail,
          contactPhone: patch.contactPhone ?? existing.contactPhone,
          projectSite: patch.projectSite ?? existing.projectSite,
          requiredByDate: patch.requiredByDate ?? existing.requiredByDate,
          currency: patch.currency ?? existing.currency,
          status: nextStatus,
          boqItems: normalizedBoq as unknown as Array<Record<string, unknown>>,
          details: mergedDetails,
          nextAction,
          updatedAt: new Date(),
        })
        .where(eq(sourcingRequests.id, existing.id))
        .returning();
      return row ? stripSourcingInternal(mapSourcingRow(row)) : null;
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  existing.requestType = patch.requestType ?? existing.requestType;
  existing.title = patch.title ?? existing.title;
  existing.contactName = patch.contactName ?? existing.contactName;
  existing.contactEmail = patch.contactEmail ?? existing.contactEmail;
  existing.contactPhone = patch.contactPhone ?? existing.contactPhone;
  existing.projectSite = patch.projectSite ?? existing.projectSite;
  existing.requiredByDate = patch.requiredByDate ?? existing.requiredByDate;
  existing.currency = patch.currency ?? existing.currency;
  existing.status = nextStatus;
  existing.boqItems = normalizedBoq;
  existing.details = mergedDetails;
  existing.linkedProducts = rich.linkedProducts;
  existing.requestedServices = rich.requestedServices;
  existing.customRequirements = rich.customRequirements;
  existing.nextAction = nextAction;
  existing.updatedAt = new Date().toISOString();
  return stripSourcingInternal(existing);
}

/**
 * Stamps the first authorized admin/staff view onto a sourcing request and permanently
 * locks it against further supplier edits. Idempotent: preserves the original first-view timestamp.
 */
export async function markSourcingRequestViewedByAdmin(
  idOrRef: string | number,
  viewer: { email: string; role: string }
): Promise<{ record: SourcingRequestRecord | null; newlyLocked: boolean }> {
  const existing = await getSourcingRequestInternal(idOrRef);
  if (!existing) return { record: null, newlyLocked: false };

  if (existing.adminViewedAt && existing.editLocked) {
    return { record: stripSourcingInternal(existing), newlyLocked: false };
  }

  const viewedAt = new Date().toISOString();
  const viewerEmail = viewer.email.trim() || "authorized-admin";
  const viewerRole = viewer.role.trim() || "admin";
  const updatedDetails: Record<string, unknown> = {
    ...(existing.details || {}),
    adminViewedAt: viewedAt,
    adminViewedByEmail: viewerEmail,
    adminViewedByRole: viewerRole,
    editLocked: true,
  };
  const nextAction =
    existing.status === "DRAFT" || existing.status === "SUBMITTED"
      ? "Under authorized admin review (editing locked)"
      : existing.nextAction;

  if (!isMemoryFallbackActive()) {
    try {
      const [row] = await db
        .update(sourcingRequests)
        .set({
          details: updatedDetails,
          nextAction,
          updatedAt: new Date(),
        })
        .where(eq(sourcingRequests.id, existing.id))
        .returning();
      return {
        record: row ? stripSourcingInternal(mapSourcingRow(row)) : null,
        newlyLocked: true,
      };
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  existing.details = updatedDetails;
  existing.adminViewedAt = viewedAt;
  existing.adminViewedByEmail = viewerEmail;
  existing.adminViewedByRole = viewerRole;
  existing.editLocked = true;
  existing.nextAction = nextAction;
  existing.updatedAt = viewedAt;
  return { record: stripSourcingInternal(existing), newlyLocked: true };
}

// Quote Versions
export async function issueSourcingQuoteVersionRecord(input: {
  sourcingRequestId: number;
  currency: string;
  taxRatePercent: number;
  sourceLabel: string;
  leadTimeSummary: string;
  expiresAt: string;
  notes: string;
  issuedByEmail: string;
  lineItems: Array<{
    sku: string;
    description: string;
    quantity: number;
    unit: string;
    unitPrice: number;
    sourceLabel: string;
    leadTimeDays?: number | null;
  }>;
}): Promise<SourcingQuoteVersionRecord> {
  const existing = await listQuoteVersionsForRequest(input.sourcingRequestId);
  const versionNumber = existing.reduce((m, q) => Math.max(m, q.versionNumber), 0) + 1;

  const computedLines: SourcingQuoteLineItem[] = input.lineItems.map((l) => ({
    sku: l.sku,
    description: l.description,
    quantity: l.quantity,
    unit: l.unit,
    unitPrice: Number(l.unitPrice.toFixed(2)),
    lineTotal: Number((l.quantity * l.unitPrice).toFixed(2)),
    sourceLabel: l.sourceLabel,
    leadTimeDays: l.leadTimeDays ?? null,
  }));

  const subtotal = Number(computedLines.reduce((sum, l) => sum + l.lineTotal, 0).toFixed(2));
  const tax = Number(((subtotal * input.taxRatePercent) / 100).toFixed(2));
  const total = Number((subtotal + tax).toFixed(2));
  const now = new Date().toISOString();

  if (!isMemoryFallbackActive()) {
    try {
      await db
        .update(sourcingQuoteVersions)
        .set({ status: "SUPERSEDED" })
        .where(
          and(
            eq(sourcingQuoteVersions.sourcingRequestId, input.sourcingRequestId),
            eq(sourcingQuoteVersions.status, "ISSUED")
          )
        );
      const [row] = await db
        .insert(sourcingQuoteVersions)
        .values({
          sourcingRequestId: input.sourcingRequestId,
          versionNumber,
          status: "ISSUED",
          currency: input.currency,
          subtotalAmount: String(subtotal),
          taxAmount: String(tax),
          totalAmount: String(total),
          sourceLabel: input.sourceLabel,
          leadTimeSummary: input.leadTimeSummary,
          expiresAt: input.expiresAt,
          notes: input.notes,
          lineItems: computedLines as unknown as Array<Record<string, unknown>>,
          issuedByEmail: input.issuedByEmail,
        })
        .returning();
      await db
        .update(sourcingRequests)
        .set({
          status: "QUOTE_ISSUED",
          sourceLabel: input.sourceLabel,
          nextAction: `Review quote v${versionNumber} before ${input.expiresAt}`,
          updatedAt: new Date(),
        })
        .where(eq(sourcingRequests.id, input.sourcingRequestId));
      if (row) {
        return {
          id: row.id,
          sourcingRequestId: row.sourcingRequestId,
          versionNumber: row.versionNumber,
          status: row.status as QuoteVersionStatus,
          currency: row.currency,
          subtotalAmount: Number(row.subtotalAmount),
          taxAmount: Number(row.taxAmount),
          totalAmount: Number(row.totalAmount),
          sourceLabel: row.sourceLabel,
          leadTimeSummary: row.leadTimeSummary,
          expiresAt: row.expiresAt,
          notes: row.notes,
          lineItems: row.lineItems as unknown as SourcingQuoteLineItem[],
          issuedByEmail: row.issuedByEmail,
          acceptedByUserId: row.acceptedByUserId,
          acceptedByEmail: row.acceptedByEmail,
          acceptedAt: row.acceptedAt ? row.acceptedAt.toISOString() : null,
          createdAt: row.createdAt.toISOString(),
        };
      }
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  for (const q of getMem().quoteVersions) {
    if (q.sourcingRequestId === input.sourcingRequestId && q.status === "ISSUED") {
      q.status = "SUPERSEDED";
    }
  }
  const rec: SourcingQuoteVersionRecord = {
    id: nextMemId(),
    sourcingRequestId: input.sourcingRequestId,
    versionNumber,
    status: "ISSUED",
    currency: input.currency,
    subtotalAmount: subtotal,
    taxAmount: tax,
    totalAmount: total,
    sourceLabel: input.sourceLabel,
    leadTimeSummary: input.leadTimeSummary,
    expiresAt: input.expiresAt,
    notes: input.notes,
    lineItems: computedLines,
    issuedByEmail: input.issuedByEmail,
    acceptedByUserId: null,
    acceptedByEmail: "",
    acceptedAt: null,
    createdAt: now,
  };
  getMem().quoteVersions.unshift(rec);
  const reqRec = getMem().sourcingRequests.find((r) => r.id === input.sourcingRequestId);
  if (reqRec) {
    reqRec.status = "QUOTE_ISSUED";
    reqRec.sourceLabel = input.sourceLabel;
    reqRec.nextAction = `Review quote v${versionNumber} before ${input.expiresAt}`;
    reqRec.updatedAt = now;
  }
  return rec;
}

export async function listQuoteVersionsForRequest(sourcingRequestId: number): Promise<SourcingQuoteVersionRecord[]> {
  if (!isMemoryFallbackActive()) {
    try {
      const rows = await db
        .select()
        .from(sourcingQuoteVersions)
        .where(eq(sourcingQuoteVersions.sourcingRequestId, sourcingRequestId))
        .orderBy(desc(sourcingQuoteVersions.versionNumber));
      return rows.map((row) => ({
        id: row.id,
        sourcingRequestId: row.sourcingRequestId,
        versionNumber: row.versionNumber,
        status: row.status as QuoteVersionStatus,
        currency: row.currency,
        subtotalAmount: Number(row.subtotalAmount),
        taxAmount: Number(row.taxAmount),
        totalAmount: Number(row.totalAmount),
        sourceLabel: row.sourceLabel,
        leadTimeSummary: row.leadTimeSummary,
        expiresAt: row.expiresAt,
        notes: row.notes,
        lineItems: row.lineItems as unknown as SourcingQuoteLineItem[],
        issuedByEmail: row.issuedByEmail,
        acceptedByUserId: row.acceptedByUserId,
        acceptedByEmail: row.acceptedByEmail,
        acceptedAt: row.acceptedAt ? row.acceptedAt.toISOString() : null,
        createdAt: row.createdAt.toISOString(),
      }));
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  return getMem()
    .quoteVersions.filter((q) => q.sourcingRequestId === sourcingRequestId)
    .sort((a, b) => b.versionNumber - a.versionNumber);
}

export async function getQuoteVersionById(quoteId: number): Promise<SourcingQuoteVersionRecord | null> {
  if (!isMemoryFallbackActive()) {
    try {
      const [row] = await db
        .select()
        .from(sourcingQuoteVersions)
        .where(eq(sourcingQuoteVersions.id, quoteId));
      if (!row) return null;
      return {
        id: row.id,
        sourcingRequestId: row.sourcingRequestId,
        versionNumber: row.versionNumber,
        status: row.status as QuoteVersionStatus,
        currency: row.currency,
        subtotalAmount: Number(row.subtotalAmount),
        taxAmount: Number(row.taxAmount),
        totalAmount: Number(row.totalAmount),
        sourceLabel: row.sourceLabel,
        leadTimeSummary: row.leadTimeSummary,
        expiresAt: row.expiresAt,
        notes: row.notes,
        lineItems: row.lineItems as unknown as SourcingQuoteLineItem[],
        issuedByEmail: row.issuedByEmail,
        acceptedByUserId: row.acceptedByUserId,
        acceptedByEmail: row.acceptedByEmail,
        acceptedAt: row.acceptedAt ? row.acceptedAt.toISOString() : null,
        createdAt: row.createdAt.toISOString(),
      };
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  return getMem().quoteVersions.find((q) => q.id === quoteId) || null;
}

export async function acceptSourcingQuoteVersionRecord(params: {
  quoteId: number;
  sourcingRequestId: number;
  acceptedByUserId: number;
  acceptedByEmail: string;
}): Promise<SourcingQuoteVersionRecord | null> {
  const nowDate = new Date();
  if (!isMemoryFallbackActive()) {
    try {
      const [row] = await db
        .update(sourcingQuoteVersions)
        .set({
          status: "ACCEPTED",
          acceptedByUserId: params.acceptedByUserId,
          acceptedByEmail: params.acceptedByEmail,
          acceptedAt: nowDate,
        })
        .where(eq(sourcingQuoteVersions.id, params.quoteId))
        .returning();
      await db
        .update(sourcingRequests)
        .set({
          status: "CUSTOMER_APPROVED",
          nextAction: "Quote accepted — ready to convert to purchase order",
          updatedAt: nowDate,
        })
        .where(eq(sourcingRequests.id, params.sourcingRequestId));
      if (!row) return null;
      return {
        id: row.id,
        sourcingRequestId: row.sourcingRequestId,
        versionNumber: row.versionNumber,
        status: row.status as QuoteVersionStatus,
        currency: row.currency,
        subtotalAmount: Number(row.subtotalAmount),
        taxAmount: Number(row.taxAmount),
        totalAmount: Number(row.totalAmount),
        sourceLabel: row.sourceLabel,
        leadTimeSummary: row.leadTimeSummary,
        expiresAt: row.expiresAt,
        notes: row.notes,
        lineItems: row.lineItems as unknown as SourcingQuoteLineItem[],
        issuedByEmail: row.issuedByEmail,
        acceptedByUserId: row.acceptedByUserId,
        acceptedByEmail: row.acceptedByEmail,
        acceptedAt: row.acceptedAt ? row.acceptedAt.toISOString() : null,
        createdAt: row.createdAt.toISOString(),
      };
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  const q = getMem().quoteVersions.find((x) => x.id === params.quoteId);
  if (!q) return null;
  q.status = "ACCEPTED";
  q.acceptedByUserId = params.acceptedByUserId;
  q.acceptedByEmail = params.acceptedByEmail;
  q.acceptedAt = nowDate.toISOString();
  const r = getMem().sourcingRequests.find((x) => x.id === params.sourcingRequestId);
  if (r) {
    r.status = "CUSTOMER_APPROVED";
    r.nextAction = "Quote accepted — ready to convert to purchase order";
    r.updatedAt = nowDate.toISOString();
  }
  return q;
}

// SKU Substitution Reviews (requires authorized customer decision)
export async function proposeSkuSubstitutionRecord(input: {
  sourcingRequestId: number;
  companyId: number | null;
  originalSku: string;
  originalName: string;
  originalPriceUsd?: number | null;
  originalLeadTimeDays?: number | null;
  originalAvailability: string;
  alternativeSku: string;
  alternativeName: string;
  alternativePriceUsd?: number | null;
  alternativeLeadTimeDays?: number | null;
  alternativeAvailability: string;
  sourceLabel: string;
  quoteExpiresAt: string;
  reason: string;
  specDeltaNotes: string;
}): Promise<SkuSubstitutionReviewRecord> {
  const reviewRef = makeRef("SUB");
  const now = new Date().toISOString();

  if (!isMemoryFallbackActive()) {
    try {
      const [row] = await db
        .insert(skuSubstitutionReviews)
        .values({
          reviewRef,
          sourcingRequestId: input.sourcingRequestId,
          companyId: input.companyId,
          originalSku: input.originalSku,
          originalName: input.originalName,
          originalPriceUsd: input.originalPriceUsd != null ? String(input.originalPriceUsd) : null,
          originalLeadTimeDays: input.originalLeadTimeDays ?? null,
          originalAvailability: input.originalAvailability,
          alternativeSku: input.alternativeSku,
          alternativeName: input.alternativeName,
          alternativePriceUsd: input.alternativePriceUsd != null ? String(input.alternativePriceUsd) : null,
          alternativeLeadTimeDays: input.alternativeLeadTimeDays ?? null,
          alternativeAvailability: input.alternativeAvailability,
          sourceLabel: input.sourceLabel,
          quoteExpiresAt: input.quoteExpiresAt,
          reason: input.reason,
          specDeltaNotes: input.specDeltaNotes,
          decision: "PENDING_CUSTOMER_DECISION",
        })
        .returning();
      await db
        .update(sourcingRequests)
        .set({
          status: "SUBSTITUTE_PENDING",
          nextAction: `Authorized customer decision required on substitute ${input.alternativeSku}`,
          updatedAt: new Date(),
        })
        .where(eq(sourcingRequests.id, input.sourcingRequestId));
      if (row) {
        return {
          id: row.id,
          reviewRef: row.reviewRef,
          sourcingRequestId: row.sourcingRequestId,
          companyId: row.companyId,
          originalSku: row.originalSku,
          originalName: row.originalName,
          originalPriceUsd: toNumberOrNull(row.originalPriceUsd),
          originalLeadTimeDays: row.originalLeadTimeDays,
          originalAvailability: row.originalAvailability,
          alternativeSku: row.alternativeSku,
          alternativeName: row.alternativeName,
          alternativePriceUsd: toNumberOrNull(row.alternativePriceUsd),
          alternativeLeadTimeDays: row.alternativeLeadTimeDays,
          alternativeAvailability: row.alternativeAvailability,
          sourceLabel: row.sourceLabel,
          quoteExpiresAt: row.quoteExpiresAt,
          reason: row.reason,
          specDeltaNotes: row.specDeltaNotes,
          decision: row.decision as SubstitutionDecision,
          decidedByUserId: row.decidedByUserId,
          decidedByEmail: row.decidedByEmail,
          decisionNote: row.decisionNote,
          decidedAt: row.decidedAt ? row.decidedAt.toISOString() : null,
          createdAt: row.createdAt.toISOString(),
        };
      }
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  const rec: SkuSubstitutionReviewRecord = {
    id: nextMemId(),
    reviewRef,
    sourcingRequestId: input.sourcingRequestId,
    companyId: input.companyId,
    originalSku: input.originalSku,
    originalName: input.originalName,
    originalPriceUsd: input.originalPriceUsd ?? null,
    originalLeadTimeDays: input.originalLeadTimeDays ?? null,
    originalAvailability: input.originalAvailability,
    alternativeSku: input.alternativeSku,
    alternativeName: input.alternativeName,
    alternativePriceUsd: input.alternativePriceUsd ?? null,
    alternativeLeadTimeDays: input.alternativeLeadTimeDays ?? null,
    alternativeAvailability: input.alternativeAvailability,
    sourceLabel: input.sourceLabel,
    quoteExpiresAt: input.quoteExpiresAt,
    reason: input.reason,
    specDeltaNotes: input.specDeltaNotes,
    decision: "PENDING_CUSTOMER_DECISION",
    decidedByUserId: null,
    decidedByEmail: "",
    decisionNote: "",
    decidedAt: null,
    createdAt: now,
  };
  getMem().substitutions.unshift(rec);
  const reqRec = getMem().sourcingRequests.find((r) => r.id === input.sourcingRequestId);
  if (reqRec) {
    reqRec.status = "SUBSTITUTE_PENDING";
    reqRec.nextAction = `Authorized customer decision required on substitute ${input.alternativeSku}`;
    reqRec.updatedAt = now;
  }
  return rec;
}

export async function listSubstitutionsScoped(params: {
  sourcingRequestId?: number;
  companyIds?: number[];
  userId?: number | null;
  isAdmin?: boolean;
}): Promise<SkuSubstitutionReviewRecord[]> {
  if (!isMemoryFallbackActive()) {
    try {
      const conds = [];
      if (params.sourcingRequestId) {
        conds.push(eq(skuSubstitutionReviews.sourcingRequestId, params.sourcingRequestId));
      }
      const rows = conds.length
        ? await db
            .select()
            .from(skuSubstitutionReviews)
            .where(conds.length === 1 ? conds[0] : and(...conds))
            .orderBy(desc(skuSubstitutionReviews.createdAt))
        : await db.select().from(skuSubstitutionReviews).orderBy(desc(skuSubstitutionReviews.createdAt)).limit(80);
      return rows
        .map((row) => ({
          id: row.id,
          reviewRef: row.reviewRef,
          sourcingRequestId: row.sourcingRequestId,
          companyId: row.companyId,
          originalSku: row.originalSku,
          originalName: row.originalName,
          originalPriceUsd: toNumberOrNull(row.originalPriceUsd),
          originalLeadTimeDays: row.originalLeadTimeDays,
          originalAvailability: row.originalAvailability,
          alternativeSku: row.alternativeSku,
          alternativeName: row.alternativeName,
          alternativePriceUsd: toNumberOrNull(row.alternativePriceUsd),
          alternativeLeadTimeDays: row.alternativeLeadTimeDays,
          alternativeAvailability: row.alternativeAvailability,
          sourceLabel: row.sourceLabel,
          quoteExpiresAt: row.quoteExpiresAt,
          reason: row.reason,
          specDeltaNotes: row.specDeltaNotes,
          decision: row.decision as SubstitutionDecision,
          decidedByUserId: row.decidedByUserId,
          decidedByEmail: row.decidedByEmail,
          decisionNote: row.decisionNote,
          decidedAt: row.decidedAt ? row.decidedAt.toISOString() : null,
          createdAt: row.createdAt.toISOString(),
        }));
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  return getMem().substitutions.filter(
    (s) => !params.sourcingRequestId || s.sourcingRequestId === params.sourcingRequestId
  );
}

export async function getSubstitutionById(subId: number): Promise<SkuSubstitutionReviewRecord | null> {
  if (!isMemoryFallbackActive()) {
    try {
      const [row] = await db
        .select()
        .from(skuSubstitutionReviews)
        .where(eq(skuSubstitutionReviews.id, subId));
      if (!row) return null;
      return {
        id: row.id,
        reviewRef: row.reviewRef,
        sourcingRequestId: row.sourcingRequestId,
        companyId: row.companyId,
        originalSku: row.originalSku,
        originalName: row.originalName,
        originalPriceUsd: toNumberOrNull(row.originalPriceUsd),
        originalLeadTimeDays: row.originalLeadTimeDays,
        originalAvailability: row.originalAvailability,
        alternativeSku: row.alternativeSku,
        alternativeName: row.alternativeName,
        alternativePriceUsd: toNumberOrNull(row.alternativePriceUsd),
        alternativeLeadTimeDays: row.alternativeLeadTimeDays,
        alternativeAvailability: row.alternativeAvailability,
        sourceLabel: row.sourceLabel,
        quoteExpiresAt: row.quoteExpiresAt,
        reason: row.reason,
        specDeltaNotes: row.specDeltaNotes,
        decision: row.decision as SubstitutionDecision,
        decidedByUserId: row.decidedByUserId,
        decidedByEmail: row.decidedByEmail,
        decisionNote: row.decisionNote,
        decidedAt: row.decidedAt ? row.decidedAt.toISOString() : null,
        createdAt: row.createdAt.toISOString(),
      };
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  return getMem().substitutions.find((s) => s.id === subId) || null;
}

export async function decideSubstitutionRecord(params: {
  id: number;
  sourcingRequestId: number;
  decision: "APPROVED" | "REJECTED";
  decidedByUserId: number;
  decidedByEmail: string;
  decisionNote: string;
}): Promise<SkuSubstitutionReviewRecord | null> {
  const nowDate = new Date();
  const nextStatus: SourcingStatus =
    params.decision === "APPROVED" ? "CUSTOMER_APPROVED" : "SUPPLIER_REVIEW";
  const nextAction =
    params.decision === "APPROVED"
      ? "Substitute approved by authorized customer — ready to proceed"
      : "Substitute rejected — sourcing team to re-source original SKU";

  if (!isMemoryFallbackActive()) {
    try {
      const [row] = await db
        .update(skuSubstitutionReviews)
        .set({
          decision: params.decision,
          decidedByUserId: params.decidedByUserId,
          decidedByEmail: params.decidedByEmail,
          decisionNote: params.decisionNote,
          decidedAt: nowDate,
        })
        .where(eq(skuSubstitutionReviews.id, params.id))
        .returning();
      await db
        .update(sourcingRequests)
        .set({ status: nextStatus, nextAction, updatedAt: nowDate })
        .where(eq(sourcingRequests.id, params.sourcingRequestId));
      if (!row) return null;
      return {
        id: row.id,
        reviewRef: row.reviewRef,
        sourcingRequestId: row.sourcingRequestId,
        companyId: row.companyId,
        originalSku: row.originalSku,
        originalName: row.originalName,
        originalPriceUsd: toNumberOrNull(row.originalPriceUsd),
        originalLeadTimeDays: row.originalLeadTimeDays,
        originalAvailability: row.originalAvailability,
        alternativeSku: row.alternativeSku,
        alternativeName: row.alternativeName,
        alternativePriceUsd: toNumberOrNull(row.alternativePriceUsd),
        alternativeLeadTimeDays: row.alternativeLeadTimeDays,
        alternativeAvailability: row.alternativeAvailability,
        sourceLabel: row.sourceLabel,
        quoteExpiresAt: row.quoteExpiresAt,
        reason: row.reason,
        specDeltaNotes: row.specDeltaNotes,
        decision: row.decision as SubstitutionDecision,
        decidedByUserId: row.decidedByUserId,
        decidedByEmail: row.decidedByEmail,
        decisionNote: row.decisionNote,
        decidedAt: row.decidedAt ? row.decidedAt.toISOString() : null,
        createdAt: row.createdAt.toISOString(),
      };
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  const sub = getMem().substitutions.find((s) => s.id === params.id);
  if (!sub) return null;
  sub.decision = params.decision;
  sub.decidedByUserId = params.decidedByUserId;
  sub.decidedByEmail = params.decidedByEmail;
  sub.decisionNote = params.decisionNote;
  sub.decidedAt = nowDate.toISOString();
  const reqRec = getMem().sourcingRequests.find((r) => r.id === params.sourcingRequestId);
  if (reqRec) {
    reqRec.status = nextStatus;
    reqRec.nextAction = nextAction;
    reqRec.updatedAt = nowDate.toISOString();
  }
  return sub;
}

// ============================================================================
// STOCK HOLDS WITH EXPIRY (Never invent stock!)
// ============================================================================

export async function createStockHoldRecord(input: {
  userId?: number | null;
  companyId?: number | null;
  sourcingRequestId?: number | null;
  productId: string;
  requestedQty: number;
  holdHours: number;
  notes: string;
}): Promise<StockHoldRecord> {
  const catalog = await listLiveCatalogSummaries();
  const product = catalog.find((c) => c.id === input.productId || c.sku === input.productId);
  if (!product) throw new Error("Catalog product not found.");

  const hasConfirmedStock =
    typeof product.stockQty === "number" && product.stockQty >= input.requestedQty;
  const status: StockHoldStatus =
    product.stockQty === null
      ? "PENDING_CONFIRMATION"
      : hasConfirmedStock
      ? "ACTIVE_HOLD"
      : "UNAVAILABLE";

  const expiresAt = new Date(Date.now() + input.holdHours * 3600_000).toISOString();
  const holdRef = makeRef("HLD");
  const now = new Date().toISOString();

  if (!isMemoryFallbackActive()) {
    try {
      const [row] = await db
        .insert(stockHolds)
        .values({
          holdRef,
          userId: input.userId ?? null,
          companyId: input.companyId ?? null,
          sourcingRequestId: input.sourcingRequestId ?? null,
          productId: product.id,
          sku: product.sku,
          productName: product.name,
          requestedQty: input.requestedQty,
          confirmedAvailableQty: product.stockQty,
          sourceLabel: product.sourceLabel,
          timingLabel: product.timingLabel,
          unitPriceUsd: product.priceUsd != null ? String(product.priceUsd) : null,
          status,
          expiresAt,
          notes: input.notes,
        })
        .returning();
      if (row) {
        return {
          id: row.id,
          holdRef: row.holdRef,
          userId: row.userId,
          companyId: row.companyId,
          sourcingRequestId: row.sourcingRequestId,
          productId: row.productId,
          sku: row.sku,
          productName: row.productName,
          requestedQty: row.requestedQty,
          confirmedAvailableQty: row.confirmedAvailableQty,
          sourceLabel: row.sourceLabel,
          timingLabel: row.timingLabel,
          unitPriceUsd: toNumberOrNull(row.unitPriceUsd),
          status: row.status as StockHoldStatus,
          expiresAt: row.expiresAt,
          notes: row.notes,
          createdAt: row.createdAt.toISOString(),
          updatedAt: row.updatedAt.toISOString(),
        };
      }
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  const rec: StockHoldRecord = {
    id: nextMemId(),
    holdRef,
    userId: input.userId ?? null,
    companyId: input.companyId ?? null,
    sourcingRequestId: input.sourcingRequestId ?? null,
    productId: product.id,
    sku: product.sku,
    productName: product.name,
    requestedQty: input.requestedQty,
    confirmedAvailableQty: product.stockQty,
    sourceLabel: product.sourceLabel,
    timingLabel: product.timingLabel,
    unitPriceUsd: product.priceUsd,
    status,
    expiresAt,
    notes: input.notes,
    createdAt: now,
    updatedAt: now,
  };
  getMem().stockHolds.unshift(rec);
  return rec;
}

export async function listStockHoldsScoped(params: {
  userId?: number | null;
  companyIds?: number[];
  isAdmin?: boolean;
}): Promise<StockHoldRecord[]> {
  const autoExpire = (h: StockHoldRecord): StockHoldRecord => {
    if (h.status === "ACTIVE_HOLD" && new Date(h.expiresAt).getTime() < Date.now()) {
      return { ...h, status: "EXPIRED" };
    }
    return h;
  };
  if (!isMemoryFallbackActive()) {
    try {
      const rows = params.isAdmin
        ? await db.select().from(stockHolds).orderBy(desc(stockHolds.createdAt)).limit(60)
        : await (() => {
            const conds = [];
            if (params.userId) conds.push(eq(stockHolds.userId, params.userId));
            if (params.companyIds?.length) {
              conds.push(inArray(stockHolds.companyId, params.companyIds));
            }
            if (conds.length === 0) return Promise.resolve([]);
            return db
              .select()
              .from(stockHolds)
              .where(conds.length === 1 ? conds[0] : or(...conds))
              .orderBy(desc(stockHolds.createdAt))
              .limit(60);
          })();
      return rows.map((row) =>
        autoExpire({
          id: row.id,
          holdRef: row.holdRef,
          userId: row.userId,
          companyId: row.companyId,
          sourcingRequestId: row.sourcingRequestId,
          productId: row.productId,
          sku: row.sku,
          productName: row.productName,
          requestedQty: row.requestedQty,
          confirmedAvailableQty: row.confirmedAvailableQty,
          sourceLabel: row.sourceLabel,
          timingLabel: row.timingLabel,
          unitPriceUsd: toNumberOrNull(row.unitPriceUsd),
          status: row.status as StockHoldStatus,
          expiresAt: row.expiresAt,
          notes: row.notes,
          createdAt: row.createdAt.toISOString(),
          updatedAt: row.updatedAt.toISOString(),
        })
      );
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  const all = getMem().stockHolds;
  const scoped = params.isAdmin
    ? all
    : all.filter(
        (r) =>
          (params.userId && r.userId === params.userId) ||
          (r.companyId && params.companyIds?.includes(r.companyId))
      );
  return scoped.map(autoExpire);
}

// ============================================================================
// SUPPLIER PURCHASE / PRODUCTION MILESTONES
// ============================================================================

export async function createOrUpdateMilestoneRecord(input: {
  purchaseOrderId?: number | null;
  sourcingRequestId?: number | null;
  companyId?: number | null;
  supplierName: string;
  poNumber: string;
  milestoneCode: SupplierMilestoneCode;
  status: SupplierOrderMilestoneRecord["status"];
  expectedDate: string;
  actualDate: string;
  sourceLabel: string;
  notes: string;
  updatedByEmail: string;
}): Promise<SupplierOrderMilestoneRecord> {
  const trackingRef = makeRef("MLS");
  const now = new Date().toISOString();

  if (!isMemoryFallbackActive()) {
    try {
      const [row] = await db
        .insert(supplierOrderMilestones)
        .values({
          trackingRef,
          purchaseOrderId: input.purchaseOrderId ?? null,
          sourcingRequestId: input.sourcingRequestId ?? null,
          companyId: input.companyId ?? null,
          supplierName: input.supplierName,
          poNumber: input.poNumber,
          milestoneCode: input.milestoneCode,
          status: input.status,
          expectedDate: input.expectedDate,
          actualDate: input.actualDate,
          sourceLabel: input.sourceLabel,
          notes: input.notes,
          updatedByEmail: input.updatedByEmail,
        })
        .returning();
      if (row) {
        return {
          id: row.id,
          trackingRef: row.trackingRef,
          purchaseOrderId: row.purchaseOrderId,
          sourcingRequestId: row.sourcingRequestId,
          companyId: row.companyId,
          supplierName: row.supplierName,
          poNumber: row.poNumber,
          milestoneCode: row.milestoneCode as SupplierMilestoneCode,
          status: row.status as SupplierOrderMilestoneRecord["status"],
          expectedDate: row.expectedDate,
          actualDate: row.actualDate,
          sourceLabel: row.sourceLabel,
          notes: row.notes,
          updatedByEmail: row.updatedByEmail,
          updatedAt: row.updatedAt.toISOString(),
        };
      }
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  const rec: SupplierOrderMilestoneRecord = {
    id: nextMemId(),
    trackingRef,
    purchaseOrderId: input.purchaseOrderId ?? null,
    sourcingRequestId: input.sourcingRequestId ?? null,
    companyId: input.companyId ?? null,
    supplierName: input.supplierName,
    poNumber: input.poNumber,
    milestoneCode: input.milestoneCode,
    status: input.status,
    expectedDate: input.expectedDate,
    actualDate: input.actualDate,
    sourceLabel: input.sourceLabel,
    notes: input.notes,
    updatedByEmail: input.updatedByEmail,
    updatedAt: now,
  };
  getMem().milestones.unshift(rec);
  return rec;
}

export async function listMilestonesScoped(params: {
  companyIds?: number[];
  poNumber?: string;
  isAdmin?: boolean;
}): Promise<SupplierOrderMilestoneRecord[]> {
  if (!isMemoryFallbackActive()) {
    try {
      const conds = [];
      if (params.poNumber) conds.push(eq(supplierOrderMilestones.poNumber, params.poNumber));
      if (!params.isAdmin) {
        if (!params.companyIds?.length) return [];
        conds.push(inArray(supplierOrderMilestones.companyId, params.companyIds));
      }
      const rows = conds.length
        ? await db
            .select()
            .from(supplierOrderMilestones)
            .where(conds.length === 1 ? conds[0] : and(...conds))
            .orderBy(desc(supplierOrderMilestones.updatedAt))
            .limit(100)
        : await db.select().from(supplierOrderMilestones).orderBy(desc(supplierOrderMilestones.updatedAt)).limit(100);
      return rows.map((row) => ({
        id: row.id,
        trackingRef: row.trackingRef,
        purchaseOrderId: row.purchaseOrderId,
        sourcingRequestId: row.sourcingRequestId,
        companyId: row.companyId,
        supplierName: row.supplierName,
        poNumber: row.poNumber,
        milestoneCode: row.milestoneCode as SupplierMilestoneCode,
        status: row.status as SupplierOrderMilestoneRecord["status"],
        expectedDate: row.expectedDate,
        actualDate: row.actualDate,
        sourceLabel: row.sourceLabel,
        notes: row.notes,
        updatedByEmail: row.updatedByEmail,
        updatedAt: row.updatedAt.toISOString(),
      }));
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  return getMem().milestones.filter((m) => {
    if (params.poNumber && m.poNumber.toUpperCase() !== params.poNumber.toUpperCase()) return false;
    if (params.isAdmin) return true;
    return Boolean(m.companyId && params.companyIds?.includes(m.companyId));
  });
}

// ============================================================================
// COMMERCIAL OFFERS (Clearance, Sponsored Collections, Private Label)
// STRICT GATE: Must pass Commercial Review before appearing publicly
// ============================================================================

export async function createCommercialOfferRecord(input: {
  offerType: CommercialOfferType;
  companyId?: number | null;
  submittedByUserId?: number | null;
  submittedByEmail: string;
  supplierName: string;
  title: string;
  summary: string;
  skuList: string[];
  currency: string;
  offerPrice?: number | null;
  moq?: number | null;
  availableQty?: number | null;
  sourceLabel: string;
  timingLabel: string;
  expiresAt: string;
  terms: string;
}): Promise<CommercialOfferRecord> {
  const offerRef = makeRef("OFR");
  const now = new Date().toISOString();

  if (!isMemoryFallbackActive()) {
    try {
      const [row] = await db
        .insert(commercialOffers)
        .values({
          offerRef,
          offerType: input.offerType,
          companyId: input.companyId ?? null,
          submittedByUserId: input.submittedByUserId ?? null,
          submittedByEmail: input.submittedByEmail,
          supplierName: input.supplierName,
          title: input.title,
          summary: input.summary,
          skuList: input.skuList,
          currency: input.currency,
          offerPrice: input.offerPrice != null ? String(input.offerPrice) : null,
          moq: input.moq ?? null,
          availableQty: input.availableQty ?? null,
          sourceLabel: input.sourceLabel,
          timingLabel: input.timingLabel,
          expiresAt: input.expiresAt,
          terms: input.terms,
          reviewStatus: "PENDING_COMMERCIAL_REVIEW",
        })
        .returning();
      if (row) {
        return {
          id: row.id,
          offerRef: row.offerRef,
          offerType: row.offerType as CommercialOfferType,
          companyId: row.companyId,
          submittedByUserId: row.submittedByUserId,
          submittedByEmail: row.submittedByEmail,
          supplierName: row.supplierName,
          title: row.title,
          summary: row.summary,
          skuList: row.skuList,
          currency: row.currency,
          offerPrice: toNumberOrNull(row.offerPrice),
          moq: row.moq,
          availableQty: row.availableQty,
          sourceLabel: row.sourceLabel,
          timingLabel: row.timingLabel,
          expiresAt: row.expiresAt,
          terms: row.terms,
          reviewStatus: row.reviewStatus as CommercialReviewStatus,
          reviewedByUserId: row.reviewedByUserId,
          reviewedByEmail: row.reviewedByEmail,
          reviewNotes: row.reviewNotes,
          reviewedAt: row.reviewedAt ? row.reviewedAt.toISOString() : null,
          publishedAt: row.publishedAt ? row.publishedAt.toISOString() : null,
          createdAt: row.createdAt.toISOString(),
          updatedAt: row.updatedAt.toISOString(),
        };
      }
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  const rec: CommercialOfferRecord = {
    id: nextMemId(),
    offerRef,
    offerType: input.offerType,
    companyId: input.companyId ?? null,
    submittedByUserId: input.submittedByUserId ?? null,
    submittedByEmail: input.submittedByEmail,
    supplierName: input.supplierName,
    title: input.title,
    summary: input.summary,
    skuList: input.skuList,
    currency: input.currency,
    offerPrice: input.offerPrice ?? null,
    moq: input.moq ?? null,
    availableQty: input.availableQty ?? null,
    sourceLabel: input.sourceLabel,
    timingLabel: input.timingLabel,
    expiresAt: input.expiresAt,
    terms: input.terms,
    reviewStatus: "PENDING_COMMERCIAL_REVIEW",
    reviewedByUserId: null,
    reviewedByEmail: "",
    reviewNotes: "",
    reviewedAt: null,
    publishedAt: null,
    createdAt: now,
    updatedAt: now,
  };
  getMem().commercialOffers.unshift(rec);
  return rec;
}

export async function listCommercialOffers(params: {
  offerType?: CommercialOfferType;
  onlyPublished?: boolean;
  isAdmin?: boolean;
  userId?: number | null;
  companyIds?: number[];
}): Promise<CommercialOfferRecord[]> {
  if (!isMemoryFallbackActive()) {
    try {
      const conds = [];
      if (params.offerType) conds.push(eq(commercialOffers.offerType, params.offerType));
      if (params.onlyPublished) conds.push(eq(commercialOffers.reviewStatus, "APPROVED_PUBLISHED"));
      const rows = conds.length
        ? await db
            .select()
            .from(commercialOffers)
            .where(conds.length === 1 ? conds[0] : and(...conds))
            .orderBy(desc(commercialOffers.updatedAt))
            .limit(80)
        : await db.select().from(commercialOffers).orderBy(desc(commercialOffers.updatedAt)).limit(80);
      const mapped = rows.map((row) => ({
        id: row.id,
        offerRef: row.offerRef,
        offerType: row.offerType as CommercialOfferType,
        companyId: row.companyId,
        submittedByUserId: row.submittedByUserId,
        submittedByEmail: row.submittedByEmail,
        supplierName: row.supplierName,
        title: row.title,
        summary: row.summary,
        skuList: row.skuList,
        currency: row.currency,
        offerPrice: toNumberOrNull(row.offerPrice),
        moq: row.moq,
        availableQty: row.availableQty,
        sourceLabel: row.sourceLabel,
        timingLabel: row.timingLabel,
        expiresAt: row.expiresAt,
        terms: row.terms,
        reviewStatus: row.reviewStatus as CommercialReviewStatus,
        reviewedByUserId: row.reviewedByUserId,
        reviewedByEmail: row.reviewedByEmail,
        reviewNotes: row.reviewNotes,
        reviewedAt: row.reviewedAt ? row.reviewedAt.toISOString() : null,
        publishedAt: row.publishedAt ? row.publishedAt.toISOString() : null,
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
      }));
      if (params.isAdmin || params.onlyPublished) return mapped;
      return mapped.filter(
        (o) =>
          o.reviewStatus === "APPROVED_PUBLISHED" ||
          (params.userId && o.submittedByUserId === params.userId) ||
          (o.companyId && params.companyIds?.includes(o.companyId))
      );
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  return getMem().commercialOffers.filter((o) => {
    if (params.offerType && o.offerType !== params.offerType) return false;
    if (params.onlyPublished) return o.reviewStatus === "APPROVED_PUBLISHED";
    if (params.isAdmin) return true;
    return (
      o.reviewStatus === "APPROVED_PUBLISHED" ||
      (params.userId && o.submittedByUserId === params.userId) ||
      (o.companyId && params.companyIds?.includes(o.companyId))
    );
  });
}

export async function reviewCommercialOfferRecord(params: {
  id: number;
  decision: "APPROVED_PUBLISHED" | "REJECTED" | "ARCHIVED";
  reviewedByUserId: number;
  reviewedByEmail: string;
  reviewNotes: string;
}): Promise<CommercialOfferRecord | null> {
  const nowDate = new Date();
  if (!isMemoryFallbackActive()) {
    try {
      const [row] = await db
        .update(commercialOffers)
        .set({
          reviewStatus: params.decision,
          reviewedByUserId: params.reviewedByUserId,
          reviewedByEmail: params.reviewedByEmail,
          reviewNotes: params.reviewNotes,
          reviewedAt: nowDate,
          publishedAt: params.decision === "APPROVED_PUBLISHED" ? nowDate : null,
          updatedAt: nowDate,
        })
        .where(eq(commercialOffers.id, params.id))
        .returning();
      if (!row) return null;
      return {
        id: row.id,
        offerRef: row.offerRef,
        offerType: row.offerType as CommercialOfferType,
        companyId: row.companyId,
        submittedByUserId: row.submittedByUserId,
        submittedByEmail: row.submittedByEmail,
        supplierName: row.supplierName,
        title: row.title,
        summary: row.summary,
        skuList: row.skuList,
        currency: row.currency,
        offerPrice: toNumberOrNull(row.offerPrice),
        moq: row.moq,
        availableQty: row.availableQty,
        sourceLabel: row.sourceLabel,
        timingLabel: row.timingLabel,
        expiresAt: row.expiresAt,
        terms: row.terms,
        reviewStatus: row.reviewStatus as CommercialReviewStatus,
        reviewedByUserId: row.reviewedByUserId,
        reviewedByEmail: row.reviewedByEmail,
        reviewNotes: row.reviewNotes,
        reviewedAt: row.reviewedAt ? row.reviewedAt.toISOString() : null,
        publishedAt: row.publishedAt ? row.publishedAt.toISOString() : null,
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
      };
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  const offer = getMem().commercialOffers.find((o) => o.id === params.id);
  if (!offer) return null;
  offer.reviewStatus = params.decision;
  offer.reviewedByUserId = params.reviewedByUserId;
  offer.reviewedByEmail = params.reviewedByEmail;
  offer.reviewNotes = params.reviewNotes;
  offer.reviewedAt = nowDate.toISOString();
  offer.publishedAt = params.decision === "APPROVED_PUBLISHED" ? nowDate.toISOString() : null;
  offer.updatedAt = nowDate.toISOString();
  return offer;
}
