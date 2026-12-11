import { LKR_RATE_PER_USD } from "./currencyHelpers";

export type PromoClaimMode = "AUTOMATIC" | "CLAIMABLE";
export type PromoRuleType =
  | "ITEM"
  | "TIMEFRAME"
  | "ACCOUNT_TYPE"
  | "SPEND_THRESHOLD"
  | "WALLET_VOUCHER";

export interface PromoOfferItem {
  id: string;
  code: string;
  claimMode: PromoClaimMode;
  ruleType: PromoRuleType;
  badge: string;
  badgeType: "featured" | "trade" | "shipping" | "bundle" | "welcome";
  title: string;
  discountDisplay: string;
  discountSuffix: string;
  discountType: "PERCENTAGE" | "FIXED" | "FREE_DELIVERY";
  /** For PERCENTAGE: 0-100. For FIXED / FREE_DELIVERY: value in LKR */
  discountValue: number;
  conditionSnippet: string;
  description: string;
  /** Minimum order spend in LKR */
  minSpendLkr: number;
  validFrom: string;
  validUntil: string;
  eligibleCategory: string;
  eligibleItemCategories?: string[];
  eligibleProductIds?: string[];
  eligibleAccountRoles?: string[];
  barcodeNumber: string;
  dealRoute: string;
  dealLabel: string;
  perUserLimit: number;
  tradeOnly?: boolean;
  isActive?: boolean;
  createdByRole?: string;
  createdByEmail?: string;
  updatedAt?: string;
  terms: string[];
  palette: {
    stubGradient: string;
    bodyGradient: string;
    accentGlow: string;
    textColor: string;
    pillTone: string;
  };
}

export const PROMO_CARDS_UPDATED_EVENT = "furnish-promo-cards-updated";

export const PROMO_BADGE_PALETTES: Record<
  PromoOfferItem["badgeType"],
  PromoOfferItem["palette"]
> = {
  featured: {
    stubGradient: "from-[#0E7490] to-[#155E75]",
    bodyGradient: "from-[#06B6D4] via-[#0D9488] to-[#0E7490]",
    accentGlow: "rgba(13, 148, 136, 0.35)",
    textColor: "text-white",
    pillTone: "#0D9488",
  },
  bundle: {
    stubGradient: "from-[#059669] to-[#047857]",
    bodyGradient: "from-[#34D399] via-[#10B981] to-[#059669]",
    accentGlow: "rgba(16, 185, 129, 0.35)",
    textColor: "text-white",
    pillTone: "#059669",
  },
  trade: {
    stubGradient: "from-[#EA580C] to-[#C2410C]",
    bodyGradient: "from-[#FB923C] via-[#F97316] to-[#EA580C]",
    accentGlow: "rgba(249, 115, 22, 0.35)",
    textColor: "text-white",
    pillTone: "#EA580C",
  },
  shipping: {
    stubGradient: "from-[#4F46E5] to-[#4338CA]",
    bodyGradient: "from-[#818CF8] via-[#6366F1] to-[#4F46E5]",
    accentGlow: "rgba(99, 102, 241, 0.35)",
    textColor: "text-white",
    pillTone: "#4F46E5",
  },
  welcome: {
    stubGradient: "from-[#D97706] to-[#B45309]",
    bodyGradient: "from-[#FBBF24] via-[#F59E0B] to-[#D97706]",
    accentGlow: "rgba(245, 158, 11, 0.4)",
    textColor: "text-white",
    pillTone: "#D97706",
  },
};

export const FREE_DELIVERY_THRESHOLD_LKR = 45000;
export const STANDARD_DELIVERY_FEE_LKR = 7500;
export const EXPRESS_DELIVERY_FEE_LKR = 12000;

export const PROMO_OFFERS: PromoOfferItem[] = [
  // =========================================================================
  // AUTOMATIC PROMOTIONS (No claiming needed — evaluated & applied automatically)
  // =========================================================================
  {
    id: "auto-seating15",
    code: "AUTO-SEATING15",
    claimMode: "AUTOMATIC",
    ruleType: "ITEM",
    badge: "Specific Items",
    badgeType: "featured",
    title: "Lounge Chairs & Sofas",
    discountDisplay: "15%",
    discountSuffix: "AUTO OFF",
    discountType: "PERCENTAGE",
    discountValue: 15,
    conditionSnippet: "Auto-applies to seating items",
    description: "Automatic 15% discount on all lounge chairs, dining chairs, and curved sofas.",
    minSpendLkr: 15000,
    validFrom: "2026-01-01T00:00:00.000Z",
    validUntil: "Dec 31, 2027",
    eligibleCategory: "Chairs & Sofas",
    eligibleItemCategories: ["chair", "sofa", "seating"],
    barcodeNumber: "9102847501",
    dealRoute: "/shop",
    dealLabel: "Lounge Chairs & Sofas",
    perUserLimit: 99,
    palette: {
      stubGradient: "from-[#0E7490] to-[#155E75]",
      bodyGradient: "from-[#06B6D4] via-[#0D9488] to-[#0E7490]",
      accentGlow: "rgba(13, 148, 136, 0.35)",
      textColor: "text-white",
      pillTone: "#0D9488",
    },
    terms: [
      "Automatically applies to any chair, sofa, or seating product in your bag.",
      "No claiming or promo code entry required.",
      "Minimum eligible item value of LKR 15,000.",
    ],
  },
  {
    id: "auto-flash12k",
    code: "AUTO-FLASH12K",
    claimMode: "AUTOMATIC",
    ruleType: "TIMEFRAME",
    badge: "Seasonal Window",
    badgeType: "bundle",
    title: "Limited Timeframe Bonus",
    discountDisplay: "LKR 12,000",
    discountSuffix: "AUTO OFF",
    discountType: "FIXED",
    discountValue: 12000,
    conditionSnippet: "Active Dec 2026 promo window",
    description: "Instant LKR 12,000 automatic rebate on orders over LKR 60,000 during the seasonal showcase.",
    minSpendLkr: 60000,
    validFrom: "2026-01-01T00:00:00.000Z",
    validUntil: "2027-12-31T23:59:59.000Z",
    eligibleCategory: "Seasonal Promotional Period",
    barcodeNumber: "9102847502",
    dealRoute: "/Deals",
    dealLabel: "Limited-Time Flash Event",
    perUserLimit: 99,
    palette: {
      stubGradient: "from-[#059669] to-[#047857]",
      bodyGradient: "from-[#34D399] via-[#10B981] to-[#059669]",
      accentGlow: "rgba(16, 185, 129, 0.35)",
      textColor: "text-white",
      pillTone: "#059669",
    },
    terms: [
      "Automatically applied to every eligible bag over LKR 60,000 within the active campaign timeframe.",
      "Valid across all curated showroom and bespoke collections.",
      "Deducted directly inside Shopping Bag and Checkout.",
    ],
  },
  {
    id: "auto-trade20",
    code: "AUTO-TRADE20",
    claimMode: "AUTOMATIC",
    ruleType: "ACCOUNT_TYPE",
    badge: "Account Tier",
    badgeType: "trade",
    title: "Trade & Architect Tier",
    discountDisplay: "20%",
    discountSuffix: "AUTO OFF",
    discountType: "PERCENTAGE",
    discountValue: 20,
    conditionSnippet: "Auto for Trade & Studio accounts",
    description: "Automatic 20% trade rebate for signed-in architects, designers, corporate, and studio partners.",
    minSpendLkr: 50000,
    validFrom: "2026-01-01T00:00:00.000Z",
    validUntil: "2027-12-31T23:59:59.000Z",
    eligibleCategory: "Verified Trade & Corporate Accounts",
    eligibleAccountRoles: ["architect", "designer", "contractor", "corporate", "hotel", "wholesaler", "trade", "admin", "super_admin"],
    barcodeNumber: "9102847503",
    dealRoute: "/Products",
    dealLabel: "Architectural & Studio Systems",
    perUserLimit: 99,
    tradeOnly: true,
    palette: {
      stubGradient: "from-[#EA580C] to-[#C2410C]",
      bodyGradient: "from-[#FB923C] via-[#F97316] to-[#EA580C]",
      accentGlow: "rgba(249, 115, 22, 0.35)",
      textColor: "text-white",
      pillTone: "#EA580C",
    },
    terms: [
      "Automatically activated when signed in with a trade, corporate, or studio partner account.",
      "No manual claim required once your account role or company profile is verified.",
      "Applies automatically on qualifying orders above LKR 50,000.",
    ],
  },
  {
    id: "auto-freedelivery",
    code: "AUTO-FREESHIP",
    claimMode: "AUTOMATIC",
    ruleType: "SPEND_THRESHOLD",
    badge: "Free Freight",
    badgeType: "shipping",
    title: "Islandwide Delivery",
    discountDisplay: "FREE",
    discountSuffix: "DELIVERY",
    discountType: "FREE_DELIVERY",
    discountValue: STANDARD_DELIVERY_FEE_LKR,
    conditionSnippet: "Auto on orders ≥ LKR 45,000",
    description: "Automatic LKR 7,500 white-glove delivery waiver on any order totaling LKR 45,000 or more.",
    minSpendLkr: FREE_DELIVERY_THRESHOLD_LKR,
    validFrom: "2026-01-01T00:00:00.000Z",
    validUntil: "2027-12-31T23:59:59.000Z",
    eligibleCategory: "Islandwide Logistics",
    barcodeNumber: "9102847504",
    dealRoute: "/shop",
    dealLabel: "Free Delivery Eligible Pieces",
    perUserLimit: 99,
    palette: {
      stubGradient: "from-[#4F46E5] to-[#4338CA]",
      bodyGradient: "from-[#818CF8] via-[#6366F1] to-[#4F46E5]",
      accentGlow: "rgba(99, 102, 241, 0.35)",
      textColor: "text-white",
      pillTone: "#4F46E5",
    },
    terms: [
      "Waives LKR 7,500 islandwide white-glove delivery automatically once subtotal reaches LKR 45,000.",
      "No claiming required.",
    ],
  },

  // =========================================================================
  // CLAIMABLE PROMO CARDS (Must be claimed first; auto-apply once claimed!)
  // =========================================================================
  {
    id: "offer-furnish30",
    code: "FURNISH30",
    claimMode: "CLAIMABLE",
    ruleType: "WALLET_VOUCHER",
    badge: "Super Clearance",
    badgeType: "featured",
    title: "Seasonal Showroom Privilege",
    discountDisplay: "30%",
    discountSuffix: "OFF",
    discountType: "PERCENTAGE",
    discountValue: 30,
    conditionSnippet: "Min spend LKR 30,800 · Claim first",
    description: "30% off architectural furniture, lounge seating, and living collections once claimed to wallet.",
    minSpendLkr: 30800,
    validFrom: "2026-01-01T00:00:00.000Z",
    validUntil: "Dec 31, 2027",
    eligibleCategory: "All Furniture & Living Collections",
    barcodeNumber: "1234567890",
    dealRoute: "/Deals",
    dealLabel: "Limited-Time Super Clearance Deals",
    perUserLimit: 5,
    palette: {
      stubGradient: "from-[#7C3AED] to-[#6D28D9]",
      bodyGradient: "from-[#A78BFA] via-[#8B5CF6] to-[#6366F1]",
      accentGlow: "rgba(139, 92, 246, 0.4)",
      textColor: "text-white",
      pillTone: "#7C3AED",
    },
    terms: [
      "Must be claimed by a signed-in client before automatic cart application.",
      "Applies 30% discount on orders of LKR 30,800 or more.",
      "Once claimed, automatically links and deducts in Shopping Bag & Checkout.",
    ],
  },
  {
    id: "offer-fabric15k",
    code: "FABRIC15K",
    claimMode: "CLAIMABLE",
    ruleType: "WALLET_VOUCHER",
    badge: "Custom Swatches",
    badgeType: "bundle",
    title: "Custom Upholstery Credit",
    discountDisplay: "LKR 15,000",
    discountSuffix: "CREDIT",
    discountType: "FIXED",
    discountValue: 15000,
    conditionSnippet: "Min spend LKR 90,000 · Claim first",
    description: "Instant LKR 15,000 credit towards bespoke bouclé, leather, velvet, or powder coating.",
    minSpendLkr: 90000,
    validFrom: "2026-01-01T00:00:00.000Z",
    validUntil: "Dec 31, 2027",
    eligibleCategory: "Custom Material & Finish Upgrades",
    barcodeNumber: "9301928471",
    dealRoute: "/Shop",
    dealLabel: "Bespoke Modern Furniture & Finishes",
    perUserLimit: 1,
    palette: {
      stubGradient: "from-[#0284C7] to-[#0369A1]",
      bodyGradient: "from-[#38BDF8] via-[#0EA5E9] to-[#0284C7]",
      accentGlow: "rgba(14, 165, 233, 0.4)",
      textColor: "text-white",
      pillTone: "#0284C7",
    },
    terms: [
      "Sign in and claim to add LKR 15,000 upholstery credit to your account wallet.",
      "Applicable to showroom orders exceeding LKR 90,000.",
      "Automatically applied at checkout once claimed.",
    ],
  },
  {
    id: "offer-suite36k",
    code: "SUITE36K",
    claimMode: "CLAIMABLE",
    ruleType: "WALLET_VOUCHER",
    badge: "Room Ensemble",
    badgeType: "bundle",
    title: "Signature Suite Privilege",
    discountDisplay: "LKR 36,000",
    discountSuffix: "OFF",
    discountType: "FIXED",
    discountValue: 36000,
    conditionSnippet: "Min spend LKR 120,000 · Claim first",
    description: "Flat LKR 36,000 saving on signature dining tables paired with living or dining suites.",
    minSpendLkr: 120000,
    validFrom: "2026-01-01T00:00:00.000Z",
    validUntil: "Dec 31, 2027",
    eligibleCategory: "Complete Dining & Living Suites",
    barcodeNumber: "6381920473",
    dealRoute: "/Shop",
    dealLabel: "Signature Dining & Living Suites",
    perUserLimit: 2,
    palette: {
      stubGradient: "from-[#DB2777] to-[#BE185D]",
      bodyGradient: "from-[#F472B6] via-[#EC4899] to-[#DB2777]",
      accentGlow: "rgba(236, 72, 153, 0.4)",
      textColor: "text-white",
      pillTone: "#DB2777",
    },
    terms: [
      "Requires claiming into your verified wallet before application.",
      "Minimum order subtotal of LKR 120,000.",
      "Automatically applies to Shopping Bag and Checkout after claiming.",
    ],
  },
  {
    id: "offer-welcome10",
    code: "WELCOME10",
    claimMode: "CLAIMABLE",
    ruleType: "WALLET_VOUCHER",
    badge: "Welcome Gift",
    badgeType: "welcome",
    title: "Client Welcome Commission",
    discountDisplay: "10%",
    discountSuffix: "OFF",
    discountType: "PERCENTAGE",
    discountValue: 10,
    conditionSnippet: "Min spend LKR 15,400 · Claim first",
    description: "10% welcome privilege for signed-in clients on their first furniture commission.",
    minSpendLkr: 15400,
    validFrom: "2026-01-01T00:00:00.000Z",
    validUntil: "Dec 31, 2027",
    eligibleCategory: "Entire Store & Catalogue",
    barcodeNumber: "1928374650",
    dealRoute: "/Shop",
    dealLabel: "Modern Living Furniture Showcase",
    perUserLimit: 1,
    palette: {
      stubGradient: "from-[#D97706] to-[#B45309]",
      bodyGradient: "from-[#FBBF24] via-[#F59E0B] to-[#D97706]",
      accentGlow: "rgba(245, 158, 11, 0.4)",
      textColor: "text-white",
      pillTone: "#D97706",
    },
    terms: [
      "Sign in and claim WELCOME10 to unlock 10% savings.",
      "Minimum spend threshold of LKR 15,400.",
      "Automatically deducts in your shopping bag once claimed.",
    ],
  },
];

// Legacy code mapping so any previously saved coupon strings resolve seamlessly in LKR
const LEGACY_CODE_ALIASES: Record<string, string> = {
  FABRIC50: "FABRIC15K",
  SUITE120: "SUITE36K",
  FREESHIP: "AUTO-FREESHIP",
  ZEROFEES: "AUTO-FREESHIP",
  INNO20: "AUTO-TRADE20",
};

export function normalizePromoCode(rawCode: string): string {
  const clean = rawCode.trim().toUpperCase();
  return LEGACY_CODE_ALIASES[clean] || clean;
}

export function findPromoOfferByCode(
  code?: string | null,
  offers?: PromoOfferItem[]
): PromoOfferItem | undefined {
  if (!code) return undefined;
  const normalized = normalizePromoCode(code);
  const source = offers && offers.length > 0 ? offers : PROMO_OFFERS;
  return source.find(
    (o) => o.isActive !== false && o.code.toUpperCase() === normalized
  );
}

export function normalizePromoOfferItem(
  raw: Partial<PromoOfferItem> | null | undefined,
  index = 0
): PromoOfferItem {
  const claimMode: PromoClaimMode =
    raw?.claimMode === "CLAIMABLE" ? "CLAIMABLE" : "AUTOMATIC";
  const ruleType: PromoRuleType =
    raw?.ruleType === "ITEM" ||
    raw?.ruleType === "TIMEFRAME" ||
    raw?.ruleType === "ACCOUNT_TYPE" ||
    raw?.ruleType === "SPEND_THRESHOLD" ||
    raw?.ruleType === "WALLET_VOUCHER"
      ? raw.ruleType
      : claimMode === "AUTOMATIC"
      ? "TIMEFRAME"
      : "WALLET_VOUCHER";
  const discountType: PromoOfferItem["discountType"] =
    raw?.discountType === "PERCENTAGE" ||
    raw?.discountType === "FIXED" ||
    raw?.discountType === "FREE_DELIVERY"
      ? raw.discountType
      : "PERCENTAGE";
  const badgeType: PromoOfferItem["badgeType"] =
    raw?.badgeType === "featured" ||
    raw?.badgeType === "trade" ||
    raw?.badgeType === "shipping" ||
    raw?.badgeType === "bundle" ||
    raw?.badgeType === "welcome"
      ? raw.badgeType
      : ruleType === "ACCOUNT_TYPE"
      ? "trade"
      : discountType === "FREE_DELIVERY"
      ? "shipping"
      : claimMode === "AUTOMATIC"
      ? "featured"
      : "welcome";

  const rawDiscountVal = Number(raw?.discountValue ?? 10);
  const discountValue =
    discountType === "PERCENTAGE"
      ? Math.max(1, Math.min(95, Math.round(rawDiscountVal)))
      : discountType === "FREE_DELIVERY"
      ? Math.max(0, Math.round(rawDiscountVal || STANDARD_DELIVERY_FEE_LKR))
      : Math.max(100, Math.round(rawDiscountVal));
  const minSpendLkr = Math.max(0, Math.round(Number(raw?.minSpendLkr ?? 0)));

  const cleanCode = normalizePromoCode(
    typeof raw?.code === "string" && raw.code.trim()
      ? raw.code
      : `${claimMode === "AUTOMATIC" ? "AUTO" : "PROMO"}-${Date.now().toString(36).slice(-4).toUpperCase()}${index}`
  ).replace(/[^A-Z0-9_-]/g, "");

  const title =
    typeof raw?.title === "string" && raw.title.trim()
      ? raw.title.trim().slice(0, 90)
      : `Promotional Privilege ${index + 1}`;
  const discountDisplay =
    typeof raw?.discountDisplay === "string" && raw.discountDisplay.trim()
      ? raw.discountDisplay.trim()
      : discountType === "PERCENTAGE"
      ? `${discountValue}%`
      : discountType === "FREE_DELIVERY"
      ? "FREE"
      : `LKR ${discountValue.toLocaleString("en-US")}`;
  const discountSuffix =
    typeof raw?.discountSuffix === "string" && raw.discountSuffix.trim()
      ? raw.discountSuffix.trim()
      : discountType === "FREE_DELIVERY"
      ? "DELIVERY"
      : claimMode === "AUTOMATIC"
      ? "AUTO OFF"
      : "OFF";

  const rawItemCategories = Array.isArray(raw?.eligibleItemCategories)
    ? raw.eligibleItemCategories
    : Array.isArray((raw as { eligibleCategories?: unknown } | undefined)?.eligibleCategories)
    ? ((raw as { eligibleCategories: unknown[] }).eligibleCategories)
    : null;
  const eligibleItemCategories = rawItemCategories
    ? rawItemCategories.map((c) => String(c).trim().toLowerCase()).filter(Boolean)
    : undefined;
  const eligibleProductIds = Array.isArray(raw?.eligibleProductIds)
    ? raw.eligibleProductIds.map((p) => String(p).trim()).filter(Boolean)
    : undefined;
  const eligibleAccountRoles = Array.isArray(raw?.eligibleAccountRoles)
    ? raw.eligibleAccountRoles.map((r) => String(r).trim().toLowerCase()).filter(Boolean)
    : undefined;

  const conditionSnippet =
    typeof raw?.conditionSnippet === "string" && raw.conditionSnippet.trim()
      ? raw.conditionSnippet.trim()
      : `${claimMode === "AUTOMATIC" ? "Auto-applies" : "Claim first"} · Min LKR ${minSpendLkr.toLocaleString("en-US")}`;

  const palette =
    raw?.palette && raw.palette.bodyGradient && raw.palette.stubGradient
      ? raw.palette
      : PROMO_BADGE_PALETTES[badgeType];

  const safeDateIso = (val: unknown, fallback: string): string => {
    if (typeof val !== "string" || !val.trim()) return fallback;
    const ms = Date.parse(val.trim());
    return Number.isFinite(ms) ? val.trim() : fallback;
  };

  return {
    id:
      typeof raw?.id === "string" && raw.id.trim()
        ? raw.id.trim()
        : `promo-card-${cleanCode.toLowerCase()}-${index + 1}`,
    code: cleanCode,
    claimMode,
    ruleType,
    badge:
      typeof raw?.badge === "string" && raw.badge.trim()
        ? raw.badge.trim()
        : claimMode === "AUTOMATIC"
        ? "Auto Promo"
        : "Wallet Card",
    badgeType,
    title,
    discountDisplay,
    discountSuffix,
    discountType,
    discountValue,
    conditionSnippet,
    description:
      typeof raw?.description === "string" && raw.description.trim()
        ? raw.description.trim()
        : `${discountDisplay} ${discountSuffix} — ${conditionSnippet}.`,
    minSpendLkr,
    validFrom: safeDateIso(raw?.validFrom, "2026-01-01T00:00:00.000Z"),
    validUntil: safeDateIso(raw?.validUntil, "2027-12-31T23:59:59.000Z"),
    eligibleCategory:
      typeof raw?.eligibleCategory === "string" && raw.eligibleCategory.trim()
        ? raw.eligibleCategory.trim()
        : "Curated Showroom & Bespoke Items",
    eligibleItemCategories,
    eligibleProductIds,
    eligibleAccountRoles,
    barcodeNumber:
      typeof raw?.barcodeNumber === "string" && raw.barcodeNumber.trim()
        ? raw.barcodeNumber.trim()
        : String(9102847500 + index),
    dealRoute:
      typeof raw?.dealRoute === "string" && raw.dealRoute.trim()
        ? raw.dealRoute.trim()
        : "/shop",
    dealLabel:
      typeof raw?.dealLabel === "string" && raw.dealLabel.trim()
        ? raw.dealLabel.trim()
        : title,
    perUserLimit: Math.max(1, Math.round(Number(raw?.perUserLimit ?? (claimMode === "AUTOMATIC" ? 99 : 2)))),
    tradeOnly: Boolean(
      raw?.tradeOnly ?? (ruleType === "ACCOUNT_TYPE" && Boolean(eligibleAccountRoles?.length))
    ),
    isActive: raw?.isActive !== false,
    createdByRole: typeof raw?.createdByRole === "string" ? raw.createdByRole : undefined,
    createdByEmail: typeof raw?.createdByEmail === "string" ? raw.createdByEmail : undefined,
    updatedAt: typeof raw?.updatedAt === "string" ? raw.updatedAt : undefined,
    terms:
      Array.isArray(raw?.terms) && raw.terms.length > 0
        ? raw.terms.map((t) => String(t))
        : [
            claimMode === "AUTOMATIC"
              ? "Applies automatically inside your Shopping Bag & Checkout when eligible."
              : "Sign in and claim this voucher to automatically apply it at Checkout.",
            `Minimum qualifying spend: LKR ${minSpendLkr.toLocaleString("en-US")}.`,
          ],
    palette,
  };
}

export interface PromoCardsCmsDoc {
  seeded?: boolean;
  items: PromoOfferItem[];
}

export const DEFAULT_PROMO_CARDS_DOC: PromoCardsCmsDoc = {
  seeded: false,
  items: PROMO_OFFERS.map((o, idx) => normalizePromoOfferItem(o, idx)),
};

export function normalizePromoCardsDoc(
  raw: Partial<PromoCardsCmsDoc> | null | undefined
): PromoCardsCmsDoc {
  const list = Array.isArray(raw?.items) ? raw.items : [];
  if (list.length === 0) {
    if (raw?.seeded === true) {
      return { seeded: true, items: [] };
    }
    return {
      seeded: true,
      items: PROMO_OFFERS.map((o, idx) => normalizePromoOfferItem(o, idx)),
    };
  }
  return {
    seeded: true,
    items: list.map((item, idx) => normalizePromoOfferItem(item, idx)),
  };
}

export interface CartEvalItem {
  productId?: string | number;
  category?: string;
  priceUsd: number;
  customizationDeltaUsd?: number;
  quantity: number;
}

export interface PromoUserContext {
  id?: string | number | null;
  email?: string | null;
  role?: string | null;
  company?: string | null;
  businessTier?: string | null;
}

export interface AppliedPromoBreakdown {
  offer: PromoOfferItem;
  discountLkr: number;
  reason: string;
}

export interface EvaluatedPromotionsResult {
  subtotalLkr: number;
  autoAppliedPromos: AppliedPromoBreakdown[];
  claimedWalletPromos: Array<{
    offer: PromoOfferItem;
    eligible: boolean;
    discountLkr: number;
    ineligibleReason?: string;
  }>;
  activeClaimedPromo: AppliedPromoBreakdown | null;
  autoDiscountLkr: number;
  claimedDiscountLkr: number;
  totalPromoDiscountLkr: number;
  freeDeliveryUnlocked: boolean;
}

export function isOfferInTimeframe(offer: PromoOfferItem, now: Date = new Date()): boolean {
  const fromMs = Date.parse(offer.validFrom);
  const untilMs = Date.parse(offer.validUntil);
  if (Number.isFinite(fromMs) && now.getTime() < fromMs) return false;
  if (Number.isFinite(untilMs) && now.getTime() > untilMs) return false;
  return true;
}

export function isUserEligibleForAccountPromo(
  offer: PromoOfferItem,
  user?: PromoUserContext | null
): boolean {
  if (!offer.eligibleAccountRoles || offer.eligibleAccountRoles.length === 0) return true;
  if (!user) return false;
  const roleStr = String(user.role || "").toLowerCase().trim();
  const tierStr = String(user.businessTier || "").toLowerCase().trim();
  if (user.company && user.company.trim().length > 0) return true;
  return offer.eligibleAccountRoles.some((r) => roleStr === r || tierStr === r);
}

export function evaluateCartPromotions(params: {
  cartItems: CartEvalItem[];
  claimedCodes: string[];
  preferredCode?: string | null;
  user?: PromoUserContext | null;
  now?: Date;
  offers?: PromoOfferItem[];
}): EvaluatedPromotionsResult {
  const { cartItems, claimedCodes, preferredCode, user, now = new Date(), offers } = params;
  const catalog = (offers && offers.length > 0 ? offers : PROMO_OFFERS).filter(
    (o) => o.isActive !== false
  );

  const subtotalLkr = cartItems.reduce((sum, item) => {
    const unitUsd = (item.priceUsd || 0) + (item.customizationDeltaUsd || 0);
    return sum + Math.round(unitUsd * LKR_RATE_PER_USD) * Math.max(1, item.quantity || 1);
  }, 0);

  if (subtotalLkr <= 0) {
    return {
      subtotalLkr: 0,
      autoAppliedPromos: [],
      claimedWalletPromos: [],
      activeClaimedPromo: null,
      autoDiscountLkr: 0,
      claimedDiscountLkr: 0,
      totalPromoDiscountLkr: 0,
      freeDeliveryUnlocked: false,
    };
  }

  // 1. Evaluate AUTOMATIC promotions (do NOT require claiming)
  const autoAppliedPromos: AppliedPromoBreakdown[] = [];
  let freeDeliveryUnlocked = false;

  for (const offer of catalog) {
    if (offer.claimMode !== "AUTOMATIC") continue;
    if (!isOfferInTimeframe(offer, now)) continue;
    if (
      offer.eligibleAccountRoles &&
      offer.eligibleAccountRoles.length > 0 &&
      !isUserEligibleForAccountPromo(offer, user)
    ) {
      continue;
    }

    if (offer.ruleType === "ITEM") {
      const hasCats = Boolean(offer.eligibleItemCategories && offer.eligibleItemCategories.length > 0);
      const hasIds = Boolean(offer.eligibleProductIds && offer.eligibleProductIds.length > 0);
      const matchingSubtotalLkr = cartItems.reduce((sum, item) => {
        const cat = String(item.category || "").toLowerCase();
        const pid = item.productId !== undefined ? String(item.productId).toLowerCase() : "";
        const catMatch =
          hasCats &&
          (offer.eligibleItemCategories || []).some((c) => cat.includes(c.toLowerCase()));
        const idMatch =
          hasIds &&
          Boolean(pid) &&
          (offer.eligibleProductIds || []).some((id) => pid === id.toLowerCase());
        const matches = !hasCats && !hasIds ? true : catMatch || idMatch;
        if (!matches) return sum;
        const unitUsd = (item.priceUsd || 0) + (item.customizationDeltaUsd || 0);
        return sum + Math.round(unitUsd * LKR_RATE_PER_USD) * Math.max(1, item.quantity || 1);
      }, 0);

      if (matchingSubtotalLkr >= offer.minSpendLkr && matchingSubtotalLkr > 0) {
        const disc =
          offer.discountType === "PERCENTAGE"
            ? Math.round((matchingSubtotalLkr * offer.discountValue) / 100)
            : Math.min(matchingSubtotalLkr, offer.discountValue);
        if (disc > 0) {
          autoAppliedPromos.push({
            offer,
            discountLkr: disc,
            reason: `Auto-applied on ${offer.eligibleCategory}`,
          });
        }
      }
      continue;
    }

    if (offer.ruleType === "TIMEFRAME") {
      if (subtotalLkr >= offer.minSpendLkr) {
        const disc =
          offer.discountType === "PERCENTAGE"
            ? Math.round((subtotalLkr * offer.discountValue) / 100)
            : Math.min(subtotalLkr, offer.discountValue);
        autoAppliedPromos.push({
          offer,
          discountLkr: disc,
          reason: `Auto-applied for ${offer.badge}`,
        });
      }
      continue;
    }

    if (offer.ruleType === "ACCOUNT_TYPE") {
      if (isUserEligibleForAccountPromo(offer, user) && subtotalLkr >= offer.minSpendLkr) {
        const disc =
          offer.discountType === "PERCENTAGE"
            ? Math.round((subtotalLkr * offer.discountValue) / 100)
            : Math.min(subtotalLkr, offer.discountValue);
        autoAppliedPromos.push({
          offer,
          discountLkr: disc,
          reason: "Auto-applied for verified Trade/Studio account",
        });
      }
      continue;
    }

    if (offer.ruleType === "SPEND_THRESHOLD" && offer.discountType === "FREE_DELIVERY") {
      if (subtotalLkr >= offer.minSpendLkr) {
        freeDeliveryUnlocked = true;
        autoAppliedPromos.push({
          offer,
          discountLkr: 0, // Waives delivery fee separately
          reason: `Free delivery unlocked (Orders ≥ LKR ${offer.minSpendLkr.toLocaleString("en-US")})`,
        });
      }
      continue;
    }

    if (offer.ruleType === "SPEND_THRESHOLD" && subtotalLkr >= offer.minSpendLkr) {
      const disc =
        offer.discountType === "PERCENTAGE"
          ? Math.round((subtotalLkr * offer.discountValue) / 100)
          : Math.min(subtotalLkr, offer.discountValue);
      autoAppliedPromos.push({
        offer,
        discountLkr: disc,
        reason: `Auto-applied for orders ≥ LKR ${offer.minSpendLkr.toLocaleString("en-US")}`,
      });
    }
  }

  const autoDiscountLkr = Math.min(
    subtotalLkr,
    autoAppliedPromos.reduce((acc, p) => acc + p.discountLkr, 0)
  );
  const remainingSubtotalAfterAuto = Math.max(0, subtotalLkr - autoDiscountLkr);

  // 2. Evaluate CLAIMABLE promo cards ONLY if claimed by user
  const normalizedClaimedSet = new Set(claimedCodes.map((c) => normalizePromoCode(c)));
  const claimedWalletPromos: EvaluatedPromotionsResult["claimedWalletPromos"] = [];

  for (const offer of catalog) {
    if (offer.claimMode !== "CLAIMABLE") continue;
    if (!normalizedClaimedSet.has(offer.code.toUpperCase())) continue;

    if (!isOfferInTimeframe(offer, now)) {
      claimedWalletPromos.push({
        offer,
        eligible: false,
        discountLkr: 0,
        ineligibleReason: "Offer period expired",
      });
      continue;
    }

    if (
      offer.eligibleAccountRoles &&
      offer.eligibleAccountRoles.length > 0 &&
      !isUserEligibleForAccountPromo(offer, user)
    ) {
      claimedWalletPromos.push({
        offer,
        eligible: false,
        discountLkr: 0,
        ineligibleReason: "Restricted to eligible account tier",
      });
      continue;
    }

    const hasCats = Boolean(offer.eligibleItemCategories && offer.eligibleItemCategories.length > 0);
    const hasIds = Boolean(offer.eligibleProductIds && offer.eligibleProductIds.length > 0);
    const qualifyingBaseLkr =
      hasCats || hasIds
        ? cartItems.reduce((sum, item) => {
            const cat = String(item.category || "").toLowerCase();
            const pid = item.productId !== undefined ? String(item.productId).toLowerCase() : "";
            const catMatch =
              hasCats &&
              (offer.eligibleItemCategories || []).some((c) => cat.includes(c.toLowerCase()));
            const idMatch =
              hasIds &&
              Boolean(pid) &&
              (offer.eligibleProductIds || []).some((id) => pid === id.toLowerCase());
            if (!catMatch && !idMatch) return sum;
            const unitUsd = (item.priceUsd || 0) + (item.customizationDeltaUsd || 0);
            return sum + Math.round(unitUsd * LKR_RATE_PER_USD) * Math.max(1, item.quantity || 1);
          }, 0)
        : subtotalLkr;

    if (qualifyingBaseLkr <= 0 && (hasCats || hasIds)) {
      claimedWalletPromos.push({
        offer,
        eligible: false,
        discountLkr: 0,
        ineligibleReason: `Applies to ${offer.eligibleCategory}`,
      });
      continue;
    }

    if (subtotalLkr < offer.minSpendLkr) {
      claimedWalletPromos.push({
        offer,
        eligible: false,
        discountLkr: 0,
        ineligibleReason: `Add LKR ${(offer.minSpendLkr - subtotalLkr).toLocaleString("en-US")} more to qualify`,
      });
      continue;
    }

    const discountableBaseLkr =
      hasCats || hasIds ? Math.min(remainingSubtotalAfterAuto, qualifyingBaseLkr) : remainingSubtotalAfterAuto;

    const disc =
      offer.discountType === "PERCENTAGE"
        ? Math.round((discountableBaseLkr * offer.discountValue) / 100)
        : Math.min(discountableBaseLkr, offer.discountValue);

    claimedWalletPromos.push({
      offer,
      eligible: true,
      discountLkr: disc,
    });
  }

  // Pick preferred claimed code if eligible, otherwise best eligible claimed promo
  const normalizedPreferred = preferredCode ? normalizePromoCode(preferredCode) : null;
  let chosen = normalizedPreferred
    ? claimedWalletPromos.find(
        (c) => c.eligible && c.offer.code.toUpperCase() === normalizedPreferred
      )
    : undefined;

  if (!chosen) {
    const eligibles = claimedWalletPromos
      .filter((c) => c.eligible)
      .sort((a, b) => b.discountLkr - a.discountLkr);
    chosen = eligibles[0];
  }

  const activeClaimedPromo: AppliedPromoBreakdown | null = chosen
    ? {
        offer: chosen.offer,
        discountLkr: chosen.discountLkr,
        reason: `Claimed voucher (${chosen.offer.code}) auto-applied`,
      }
    : null;

  const claimedDiscountLkr = activeClaimedPromo ? activeClaimedPromo.discountLkr : 0;
  const totalPromoDiscountLkr = Math.min(subtotalLkr, autoDiscountLkr + claimedDiscountLkr);

  return {
    subtotalLkr,
    autoAppliedPromos,
    claimedWalletPromos,
    activeClaimedPromo,
    autoDiscountLkr,
    claimedDiscountLkr,
    totalPromoDiscountLkr,
    freeDeliveryUnlocked,
  };
}

// ============================================================================
// BROWSER WALLET & SYNC HELPERS
// ============================================================================
export const PROMO_WALLET_EVENT = "furnish-promo-wallet-updated";
export const CLAIMED_COUPONS_KEY = "claimed_coupons";
export const APPLIED_COUPON_KEY = "applied_coupon";
export const PENDING_CLAIM_CODE_KEY = "pending_claim_code";
export const JUST_CLAIMED_PROMO_KEY = "furnish_just_claimed_promo";

export function getUserClaimedKey(user?: PromoUserContext | null): string | null {
  if (!user) return null;
  const idPart = user.id || user.email;
  return idPart ? `claimed_coupons_${String(idPart)}` : null;
}

export function readClaimedCouponCodes(user?: PromoUserContext | null): string[] {
  if (typeof window === "undefined" || !user) return [];
  try {
    const userKey = getUserClaimedKey(user);
    const raw = (userKey && localStorage.getItem(userKey)) || localStorage.getItem(CLAIMED_COUPONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map((c) => normalizePromoCode(String(c))) : [];
  } catch {
    return [];
  }
}

export function persistClaimedCouponCode(code: string, user?: PromoUserContext | null): string[] {
  const normalized = normalizePromoCode(code);
  if (typeof window === "undefined" || !user) return [];
  const existing = readClaimedCouponCodes(user);
  const next = existing.includes(normalized) ? existing : [...existing, normalized];
  try {
    localStorage.setItem(CLAIMED_COUPONS_KEY, JSON.stringify(next));
    localStorage.setItem(APPLIED_COUPON_KEY, normalized);
    const userKey = getUserClaimedKey(user);
    if (userKey) {
      localStorage.setItem(userKey, JSON.stringify(next));
    }
    window.dispatchEvent(new CustomEvent(PROMO_WALLET_EVENT, { detail: { claimedCodes: next, appliedCode: normalized } }));
  } catch {
    // ignore storage quota error
  }
  return next;
}
