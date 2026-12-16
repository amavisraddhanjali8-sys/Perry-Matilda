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
  palette: PromoTicketPalette;
}

export interface PromoTicketPalette {
  presetId?: string;
  stubStart: string;
  stubEnd: string;
  stubAngle?: number;
  bodyStart: string;
  bodyVia?: string;
  bodyEnd: string;
  angle: number;
  accentGlow: string;
  textColor: string;
  inkColor: string;
  actionColor: string;
  pillTone: string;
  /** Legacy Tailwind gradient strings retained for backward compatibility */
  stubGradient: string;
  bodyGradient: string;
}

export interface PromoGradientPreset {
  id: string;
  name: string;
  badgeType: PromoOfferItem["badgeType"];
  palette: PromoTicketPalette;
}

export interface ResolvedPromoTicketStyle {
  palette: PromoTicketPalette;
  bodyBackground: string;
  stubBackground: string;
  popupTopFill: string;
  popupBackground: string;
  boxShadow: string;
  pillTone: string;
  labelColor: string;
  inkColor: string;
  inkMutedColor: string;
  isDarkInk: boolean;
  headlineShadow: string;
  textShadow: string;
  actionColor: string;
  isLightAction: boolean;
  barcodeColor: string;
  barcodeLabelColor: string;
  stubDividerColor: string;
}

export const PROMO_CARDS_UPDATED_EVENT = "furnish-promo-cards-updated";

const HEX_6_RE = /^#[0-9A-F]{6}$/;
const HEX_3_RE = /^#[0-9A-F]{3}$/;
const TAILWIND_HEX_RE = /\[#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})\]/g;

export function sanitizeHexColor(raw: unknown, fallback: string): string {
  if (typeof raw !== "string") return fallback;
  const trimmed = raw.trim().toUpperCase();
  const prefixed = trimmed.startsWith("#") ? trimmed : `#${trimmed}`;
  if (HEX_6_RE.test(prefixed)) return prefixed;
  if (HEX_3_RE.test(prefixed)) {
    const [, r, g, b] = prefixed;
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  return fallback;
}

export function hexToRgba(hex: string, alpha: number): string {
  const safe = sanitizeHexColor(hex, "#64748B");
  const r = parseInt(safe.slice(1, 3), 16);
  const g = parseInt(safe.slice(3, 5), 16);
  const b = parseInt(safe.slice(5, 7), 16);
  const a = Math.max(0, Math.min(1, Number.isFinite(alpha) ? alpha : 0.4));
  return `rgba(${r}, ${g}, ${b}, ${Number(a.toFixed(3))})`;
}

export function clampGradientAngle(raw: unknown, fallback = 95): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(360, Math.round(n)));
}

function getRelativeLuminance(hex: string): number {
  const safe = sanitizeHexColor(hex, "#FFFFFF");
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  const r = toLinear(parseInt(safe.slice(1, 3), 16));
  const g = toLinear(parseInt(safe.slice(3, 5), 16));
  const b = toLinear(parseInt(safe.slice(5, 7), 16));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function darkenHexForWhiteBg(hex: string): string {
  const safe = sanitizeHexColor(hex, "#0E4B5D");
  if (getRelativeLuminance(safe) <= 0.36) return safe;
  const r = Math.round(parseInt(safe.slice(1, 3), 16) * 0.62);
  const g = Math.round(parseInt(safe.slice(3, 5), 16) * 0.62);
  const b = Math.round(parseInt(safe.slice(5, 7), 16) * 0.62);
  return `#${r.toString(16).padStart(2, "0")}${g.toString(16).padStart(2, "0")}${b.toString(16).padStart(2, "0")}`.toUpperCase();
}

export function buildPromoPalette(spec: {
  presetId?: string;
  stubStart: string;
  stubEnd: string;
  stubAngle?: number;
  bodyStart: string;
  bodyVia?: string;
  bodyEnd: string;
  angle?: number;
  pillTone: string;
  inkColor?: string;
  actionColor?: string;
}): PromoTicketPalette {
  const stubStart = sanitizeHexColor(spec.stubStart, "#C985E5");
  const stubEnd = sanitizeHexColor(spec.stubEnd, stubStart);
  const bodyStart = sanitizeHexColor(spec.bodyStart, "#A89BFA");
  const bodyEnd = sanitizeHexColor(spec.bodyEnd, "#68B4FA");
  const rawVia = typeof spec.bodyVia === "string" ? spec.bodyVia.trim() : "";
  const bodyVia = rawVia ? sanitizeHexColor(rawVia, "") : "";
  const hasVia = HEX_6_RE.test(bodyVia);
  const angle = clampGradientAngle(spec.angle, 95);
  const stubAngle = clampGradientAngle(spec.stubAngle, 180);
  const pillTone = sanitizeHexColor(spec.pillTone, bodyStart);
  const inkColor = sanitizeHexColor(spec.inkColor, "#FFFFFF");
  const actionColor = sanitizeHexColor(spec.actionColor, "#0F172A");
  const glowSeed = hasVia ? bodyVia : bodyEnd;

  return {
    ...(spec.presetId ? { presetId: spec.presetId } : {}),
    stubStart,
    stubEnd,
    stubAngle,
    bodyStart,
    ...(hasVia ? { bodyVia } : {}),
    bodyEnd,
    angle,
    accentGlow: hexToRgba(glowSeed, 0.46),
    textColor: getRelativeLuminance(inkColor) < 0.45 ? "text-slate-900" : "text-white",
    inkColor,
    actionColor,
    pillTone,
    stubGradient: `from-[${stubStart}] to-[${stubEnd}]`,
    bodyGradient: hasVia
      ? `from-[${bodyStart}] via-[${bodyVia}] to-[${bodyEnd}]`
      : `from-[${bodyStart}] to-[${bodyEnd}]`,
  };
}

export const PROMO_GRADIENT_PRESETS: PromoGradientPreset[] = [
  {
    id: "lavender-sky",
    name: "Lavender → Sky",
    badgeType: "featured",
    palette: buildPromoPalette({
      presetId: "lavender-sky",
      stubStart: "#C985E5",
      stubEnd: "#B56FD9",
      bodyStart: "#A89BFA",
      bodyVia: "#8EB5FC",
      bodyEnd: "#68B4FA",
      angle: 95,
      pillTone: "#8B5CF6",
      inkColor: "#FFFFFF",
      actionColor: "#0F172A",
    }),
  },
  {
    id: "peach-coral",
    name: "Peach → Coral",
    badgeType: "trade",
    palette: buildPromoPalette({
      presetId: "peach-coral",
      stubStart: "#FCC266",
      stubEnd: "#F5A84B",
      bodyStart: "#FF9F70",
      bodyVia: "#FF7E8F",
      bodyEnd: "#FF5C8D",
      angle: 95,
      pillTone: "#F43F5E",
      inkColor: "#FFFFFF",
      actionColor: "#0F172A",
    }),
  },
  {
    id: "ocean-mint",
    name: "Ocean → Mint",
    badgeType: "bundle",
    palette: buildPromoPalette({
      presetId: "ocean-mint",
      stubStart: "#7BB8F7",
      stubEnd: "#5CA0EE",
      bodyStart: "#2693FA",
      bodyVia: "#24C5D4",
      bodyEnd: "#24DFB3",
      angle: 95,
      pillTone: "#0284C7",
      inkColor: "#FFFFFF",
      actionColor: "#0F172A",
    }),
  },
  {
    id: "citrus-aqua",
    name: "Citrus → Aqua",
    badgeType: "shipping",
    palette: buildPromoPalette({
      presetId: "citrus-aqua",
      stubStart: "#A2D47B",
      stubEnd: "#84C05B",
      bodyStart: "#3ED288",
      bodyVia: "#3ECAB9",
      bodyEnd: "#44B8E6",
      angle: 95,
      pillTone: "#059669",
      inkColor: "#FFFFFF",
      actionColor: "#0F172A",
    }),
  },
  {
    id: "hot-pink-pop",
    name: "Hot Pink Pop",
    badgeType: "welcome",
    palette: buildPromoPalette({
      presetId: "hot-pink-pop",
      stubStart: "#E11D7E",
      stubEnd: "#C21368",
      bodyStart: "#FF1E8E",
      bodyVia: "#F6338A",
      bodyEnd: "#FF5C82",
      angle: 105,
      pillTone: "#E11D7E",
      inkColor: "#FFFFFF",
      actionColor: "#0F172A",
    }),
  },
  {
    id: "studio-teal",
    name: "Studio Teal → Emerald",
    badgeType: "shipping",
    palette: buildPromoPalette({
      presetId: "studio-teal",
      stubStart: "#0E4B5D",
      stubEnd: "#08303C",
      bodyStart: "#0D7C8C",
      bodyVia: "#089E96",
      bodyEnd: "#10B981",
      angle: 110,
      pillTone: "#0E4B5D",
      inkColor: "#FFFFFF",
      actionColor: "#FFFFFF",
    }),
  },
  {
    id: "sunset-amber",
    name: "Sunset Amber → Rose",
    badgeType: "trade",
    palette: buildPromoPalette({
      presetId: "sunset-amber",
      stubStart: "#F59E0B",
      stubEnd: "#D97706",
      bodyStart: "#FB923C",
      bodyVia: "#F43F5E",
      bodyEnd: "#DB2777",
      angle: 110,
      pillTone: "#E11D48",
      inkColor: "#FFFFFF",
      actionColor: "#FFFFFF",
    }),
  },
  {
    id: "royal-indigo",
    name: "Royal Indigo → Cyan",
    badgeType: "bundle",
    palette: buildPromoPalette({
      presetId: "royal-indigo",
      stubStart: "#6D28D9",
      stubEnd: "#5B21B6",
      bodyStart: "#6366F1",
      bodyVia: "#3B82F6",
      bodyEnd: "#06B6D4",
      angle: 105,
      pillTone: "#4F46E5",
      inkColor: "#FFFFFF",
      actionColor: "#FFFFFF",
    }),
  },
  {
    id: "berry-orchid",
    name: "Berry → Violet",
    badgeType: "welcome",
    palette: buildPromoPalette({
      presetId: "berry-orchid",
      stubStart: "#A21CAF",
      stubEnd: "#86198F",
      bodyStart: "#C026D3",
      bodyVia: "#9333EA",
      bodyEnd: "#6366F1",
      angle: 105,
      pillTone: "#9333EA",
      inkColor: "#FFFFFF",
      actionColor: "#FFFFFF",
    }),
  },
  {
    id: "obsidian-bronze",
    name: "Obsidian → Bronze VIP",
    badgeType: "featured",
    palette: buildPromoPalette({
      presetId: "obsidian-bronze",
      stubStart: "#1E293B",
      stubEnd: "#0F172A",
      bodyStart: "#334155",
      bodyVia: "#475569",
      bodyEnd: "#B45309",
      angle: 115,
      pillTone: "#1E293B",
      inkColor: "#FFFFFF",
      actionColor: "#FFFFFF",
    }),
  },
];

const PRESET_BY_ID = new Map(PROMO_GRADIENT_PRESETS.map((p) => [p.id, p.palette]));

export function getPromoGradientPreset(presetId: string): PromoTicketPalette {
  const found = PRESET_BY_ID.get(presetId) || PROMO_GRADIENT_PRESETS[0].palette;
  return { ...found };
}

export const PROMO_BADGE_PALETTES: Record<
  PromoOfferItem["badgeType"],
  PromoTicketPalette
> = {
  featured: getPromoGradientPreset("lavender-sky"),
  bundle: getPromoGradientPreset("ocean-mint"),
  trade: getPromoGradientPreset("peach-coral"),
  shipping: getPromoGradientPreset("citrus-aqua"),
  welcome: getPromoGradientPreset("hot-pink-pop"),
};

/** Maps earlier un-scanned Tailwind seed strings onto the upgraded high-contrast presets */
const LEGACY_BODY_GRADIENT_TO_PRESET: Record<string, string> = {
  "from-[#C8B2FF] via-[#A9C6FF] to-[#87C8FF]": "lavender-sky",
  "from-[#44A8FF] via-[#45D0DC] to-[#5AECC3]": "ocean-mint",
  "from-[#FFB284] via-[#FF9498] to-[#FF7F9E]": "peach-coral",
  "from-[#72E8A7] via-[#76E4CA] to-[#7FD4F6]": "citrus-aqua",
  "from-[#FF2E93] via-[#F43F8E] to-[#FB7185]": "hot-pink-pop",
};

function extractHexesFromTailwindGradient(raw?: string): string[] {
  if (typeof raw !== "string" || !raw.trim()) return [];
  const matches: string[] = [];
  let m: RegExpExecArray | null;
  const re = new RegExp(TAILWIND_HEX_RE.source, "g");
  while ((m = re.exec(raw)) !== null) {
    matches.push(sanitizeHexColor(`#${m[1]}`, "#64748B"));
  }
  return matches;
}

export function normalizePromoPalette(
  raw: Partial<PromoTicketPalette> | null | undefined,
  badgeType: PromoOfferItem["badgeType"] = "featured"
): PromoTicketPalette {
  const base = PROMO_BADGE_PALETTES[badgeType] || PROMO_BADGE_PALETTES.featured;
  if (!raw || typeof raw !== "object") {
    return { ...base };
  }

  const hasStructuredBody =
    typeof raw.bodyStart === "string" && raw.bodyStart.trim().length > 0 &&
    typeof raw.bodyEnd === "string" && raw.bodyEnd.trim().length > 0;

  if (!hasStructuredBody) {
    const legacyBodyKey = typeof raw.bodyGradient === "string" ? raw.bodyGradient.trim() : "";
    if (legacyBodyKey && LEGACY_BODY_GRADIENT_TO_PRESET[legacyBodyKey]) {
      return getPromoGradientPreset(LEGACY_BODY_GRADIENT_TO_PRESET[legacyBodyKey]);
    }
    const bodyHexes = extractHexesFromTailwindGradient(raw.bodyGradient);
    const stubHexes = extractHexesFromTailwindGradient(raw.stubGradient);
    if (bodyHexes.length >= 2) {
      return buildPromoPalette({
        stubStart: stubHexes[0] || bodyHexes[0],
        stubEnd: stubHexes[1] || stubHexes[0] || bodyHexes[0],
        bodyStart: bodyHexes[0],
        bodyVia: bodyHexes.length >= 3 ? bodyHexes[1] : undefined,
        bodyEnd: bodyHexes[bodyHexes.length - 1],
        angle: clampGradientAngle(raw.angle, base.angle),
        pillTone: sanitizeHexColor(raw.pillTone, base.pillTone),
        inkColor: raw.inkColor || (raw.textColor === "text-slate-900" ? "#0F172A" : "#FFFFFF"),
        actionColor: raw.actionColor || base.actionColor,
      });
    }
    return { ...base };
  }

  const explicitVia =
    raw.bodyVia === "" || raw.bodyVia === null
      ? undefined
      : typeof raw.bodyVia === "string"
      ? raw.bodyVia
      : undefined;

  const safePresetId =
    typeof raw.presetId === "string" && /^[a-z0-9-]{2,40}$/i.test(raw.presetId.trim())
      ? raw.presetId.trim().toLowerCase()
      : undefined;

  return buildPromoPalette({
    presetId: safePresetId,
    stubStart: sanitizeHexColor(raw.stubStart, base.stubStart),
    stubEnd: sanitizeHexColor(raw.stubEnd, sanitizeHexColor(raw.stubStart, base.stubEnd)),
    stubAngle: clampGradientAngle(raw.stubAngle, 180),
    bodyStart: sanitizeHexColor(raw.bodyStart, base.bodyStart),
    bodyVia: explicitVia,
    bodyEnd: sanitizeHexColor(raw.bodyEnd, base.bodyEnd),
    angle: clampGradientAngle(raw.angle, base.angle),
    pillTone: sanitizeHexColor(raw.pillTone, sanitizeHexColor(raw.bodyStart, base.pillTone)),
    inkColor: sanitizeHexColor(raw.inkColor, base.inkColor),
    actionColor: sanitizeHexColor(raw.actionColor, base.actionColor),
  });
}

export function resolvePromoTicketStyle(
  rawPalette?: Partial<PromoTicketPalette> | null,
  badgeType: PromoOfferItem["badgeType"] = "featured"
): ResolvedPromoTicketStyle {
  const palette = normalizePromoPalette(rawPalette, badgeType);
  const bodyStops = palette.bodyVia
    ? `${palette.bodyStart} 0%, ${palette.bodyVia} 52%, ${palette.bodyEnd} 100%`
    : `${palette.bodyStart} 0%, ${palette.bodyEnd} 100%`;
  const popupStops = palette.bodyVia
    ? `${palette.bodyStart} 0%, ${palette.bodyVia} 56%, ${palette.bodyEnd} 100%`
    : `${palette.bodyStart} 0%, ${palette.bodyEnd} 100%`;

  const isDarkInk = getRelativeLuminance(palette.inkColor) < 0.45;
  const isLightAction = getRelativeLuminance(palette.actionColor) >= 0.5;

  return {
    palette,
    bodyBackground: `linear-gradient(${palette.angle}deg, ${bodyStops})`,
    stubBackground: `linear-gradient(${palette.stubAngle ?? 180}deg, ${palette.stubStart} 0%, ${palette.stubEnd} 100%)`,
    popupTopFill: palette.bodyStart,
    popupBackground: `linear-gradient(180deg, ${popupStops})`,
    boxShadow: `0 12px 26px -10px ${palette.accentGlow}, 0 4px 10px -4px rgba(15, 23, 42, 0.08)`,
    pillTone: palette.pillTone,
    labelColor: darkenHexForWhiteBg(palette.pillTone),
    inkColor: palette.inkColor,
    inkMutedColor: isDarkInk ? "rgba(15, 23, 42, 0.8)" : "rgba(255, 255, 255, 0.94)",
    isDarkInk,
    headlineShadow: isDarkInk
      ? "0 1px 2px rgba(255, 255, 255, 0.5)"
      : "0 2px 8px rgba(15, 23, 42, 0.28)",
    textShadow: isDarkInk ? "none" : "0 1px 2px rgba(15, 23, 42, 0.22)",
    actionColor: palette.actionColor,
    isLightAction,
    barcodeColor: isLightAction ? "rgba(255, 255, 255, 0.92)" : "#1E293B",
    barcodeLabelColor: isLightAction ? "rgba(255, 255, 255, 0.9)" : "rgba(15, 23, 42, 0.86)",
    stubDividerColor: isDarkInk ? "rgba(15, 23, 42, 0.14)" : "rgba(255, 255, 255, 0.35)",
  };
}

export function getPromoPaletteDisplayName(
  rawPalette?: Partial<PromoTicketPalette> | null,
  badgeType: PromoOfferItem["badgeType"] = "featured"
): string {
  const resolved = normalizePromoPalette(rawPalette, badgeType);
  if (resolved.presetId) {
    const byId = PROMO_GRADIENT_PRESETS.find((p) => p.id === resolved.presetId);
    if (byId) return byId.name;
  }
  const byStops = PROMO_GRADIENT_PRESETS.find(
    (p) =>
      p.palette.bodyStart === resolved.bodyStart &&
      (p.palette.bodyVia || "") === (resolved.bodyVia || "") &&
      p.palette.bodyEnd === resolved.bodyEnd &&
      p.palette.stubStart === resolved.stubStart
  );
  return byStops ? byStops.name : "Custom Gradient";
}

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
    palette: PROMO_BADGE_PALETTES.featured,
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
    palette: getPromoGradientPreset("peach-coral"),
    terms: [
      "Automatically applied to every eligible bag over LKR 60,000 within the active campaign timeframe.",
      "Valid across all curated chairs and sofas.",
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
    palette: getPromoGradientPreset("ocean-mint"),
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
    palette: PROMO_BADGE_PALETTES.shipping,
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
    palette: PROMO_BADGE_PALETTES.welcome,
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
    description: "Instant LKR 15,000 credit towards bespoke bouclé, leather, or velvet sofa & chair finishes.",
    minSpendLkr: 90000,
    validFrom: "2026-01-01T00:00:00.000Z",
    validUntil: "Dec 31, 2027",
    eligibleCategory: "Custom Chair & Sofa Upholstery",
    barcodeNumber: "9301928471",
    dealRoute: "/shop",
    dealLabel: "Bespoke Chairs & Sofas",
    perUserLimit: 1,
    palette: PROMO_BADGE_PALETTES.bundle,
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
    badge: "Lounge Ensemble",
    badgeType: "trade",
    title: "Signature Sofa & Chair Suite",
    discountDisplay: "25%",
    discountSuffix: "OFF",
    discountType: "PERCENTAGE",
    discountValue: 25,
    conditionSnippet: "Min spend LKR 120,000 · Claim first",
    description: "25% privilege on paired curved sofas and accent lounge chairs for complete living suites.",
    minSpendLkr: 120000,
    validFrom: "2026-01-01T00:00:00.000Z",
    validUntil: "Dec 31, 2027",
    eligibleCategory: "Complete Sofa & Lounge Suites",
    barcodeNumber: "6381920473",
    dealRoute: "/shop",
    dealLabel: "Signature Sofa & Chair Suites",
    perUserLimit: 2,
    palette: PROMO_BADGE_PALETTES.trade,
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
    badgeType: "featured",
    title: "Client Welcome Commission",
    discountDisplay: "12%",
    discountSuffix: "OFF",
    discountType: "PERCENTAGE",
    discountValue: 12,
    conditionSnippet: "Min spend LKR 15,400 · Claim first",
    description: "12% welcome privilege for signed-in clients on their first chair or sofa commission.",
    minSpendLkr: 15400,
    validFrom: "2026-01-01T00:00:00.000Z",
    validUntil: "Dec 31, 2027",
    eligibleCategory: "All Chairs & Sofas",
    barcodeNumber: "1928374650",
    dealRoute: "/shop",
    dealLabel: "Modern Chairs & Sofas Showcase",
    perUserLimit: 1,
    palette: PROMO_BADGE_PALETTES.featured,
    terms: [
      "Sign in and claim WELCOME10 to unlock 12% savings.",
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

export type PromoOfferInput = Omit<Partial<PromoOfferItem>, "palette"> & {
  palette?: Partial<PromoTicketPalette> | null;
};

export function normalizePromoOfferItem(
  raw: PromoOfferInput | null | undefined,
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

  const palette = normalizePromoPalette(raw?.palette, badgeType);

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
