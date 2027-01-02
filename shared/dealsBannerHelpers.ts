import {
  PROMO_GRADIENT_PRESETS,
  getPromoGradientPreset,
  normalizePromoPalette,
  resolvePromoTicketStyle,
  type PromoOfferItem,
  type PromoTicketPalette,
  type ResolvedPromoTicketStyle,
} from "./promoHelpers.ts";

export type DealsBannerTransitionStyle =
  | "curtain-wipe"
  | "ticket-flip"
  | "glide-zoom"
  | "prism-fade";

export type DealsBannerMediaType = "gradient" | "video" | "image";

export interface DealsBannerItem {
  id: string;
  stubLabel: string;
  kicker: string;
  discountDisplay: string;
  headline: string;
  subtext: string;
  voucherCode: string;
  barcodeNumber: string;
  ctaLabel: string;
  ctaHref: string;
  palettePresetId: string;
  badgeType: PromoOfferItem["badgeType"];
  customPalette?: Partial<PromoTicketPalette>;
  mediaType: DealsBannerMediaType;
  videoUrl: string;
  posterUrl: string;
  overlayOpacity: number;
  gradientAnimation: boolean;
  isActive: boolean;
  sortOrder: number;
}

export interface DealsBannerCmsPayload {
  enabled: boolean;
  autoRotateMs: number;
  transitionStyle: DealsBannerTransitionStyle;
  pauseOnHover: boolean;
  banners: DealsBannerItem[];
  updatedAt?: string;
  updatedBy?: string;
}

export const DEALS_BANNERS_UPDATED_EVENT = "innovista:deals-banners-updated";

export const DEALS_BANNER_TRANSITION_OPTIONS: Array<{
  id: DealsBannerTransitionStyle;
  label: string;
  description: string;
}> = [
  {
    id: "curtain-wipe",
    label: "Editorial Curtain Wipe",
    description: "Silky directional clip-path reveal with subtle scale settling",
  },
  {
    id: "ticket-flip",
    label: "3D Ticket Flip",
    description: "Tactile perspective card rotation like flipping a voucher stub",
  },
  {
    id: "glide-zoom",
    label: "Cinematic Glide & Zoom",
    description: "Directional horizontal glide with smooth depth zoom",
  },
  {
    id: "prism-fade",
    label: "Prism Soft Dissolve",
    description: "Crossfade with subtle luminous blur transition",
  },
];

const VALID_TRANSITIONS = new Set<DealsBannerTransitionStyle>([
  "curtain-wipe",
  "ticket-flip",
  "glide-zoom",
  "prism-fade",
]);

const VALID_MEDIA_TYPES = new Set<DealsBannerMediaType>(["gradient", "video", "image"]);

const VALID_BADGE_TYPES = new Set<PromoOfferItem["badgeType"]>([
  "featured",
  "trade",
  "bundle",
  "shipping",
  "welcome",
]);

export function isSafeDealsBannerHref(raw: unknown): boolean {
  if (typeof raw !== "string") return false;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 500) return false;
  if (/^(javascript|data|vbscript|file):/i.test(trimmed)) return false;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return true;
  if (trimmed.startsWith("#")) return true;
  try {
    const u = new URL(trimmed);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

export function sanitizeDealsBannerHref(raw: unknown, fallback = "/deals"): string {
  if (typeof raw !== "string") return fallback;
  const trimmed = raw.trim();
  return isSafeDealsBannerHref(trimmed) ? trimmed : fallback;
}

export function isSafeDealsBannerMediaUrl(raw: unknown): boolean {
  if (typeof raw !== "string") return false;
  const trimmed = raw.trim();
  if (!trimmed) return true;
  if (trimmed.length > 1000) return false;
  if (/^(javascript|data|vbscript|file):/i.test(trimmed)) return false;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return true;
  try {
    const u = new URL(trimmed);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

export function sanitizeDealsBannerMediaUrl(raw: unknown, fallback = ""): string {
  if (typeof raw !== "string") return fallback;
  const trimmed = raw.trim();
  if (!trimmed) return "";
  return isSafeDealsBannerMediaUrl(trimmed) ? trimmed : fallback;
}

export function clampDealsBannerAutoRotateMs(raw: unknown, fallback = 6500): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(3000, Math.min(20000, Math.round(n)));
}

export function clampDealsBannerOverlayOpacity(raw: unknown, fallback = 0.68): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0.28, Math.min(0.92, Math.round(n * 100) / 100));
}

export function sanitizeBarcodeDigits(raw: unknown, fallback = "1234567890"): string {
  const digits = String(raw ?? "").replace(/\D/g, "").slice(0, 12);
  return digits.length >= 6 ? digits : fallback;
}

export const DEFAULT_DEALS_BANNER_ITEMS: DealsBannerItem[] = [
  {
    id: "banner-furnish30-clearance",
    stubLabel: "DISCOUNT",
    kicker: "Architectural & Living Room Clearance",
    discountDisplay: "30% OFF",
    headline: "Instant 30% savings across showroom clearance & joinery deals",
    subtext: "Copy code FURNISH30 at checkout or tap to browse 40+ active markdowns.",
    voucherCode: "FURNISH30",
    barcodeNumber: "1234567890",
    ctaLabel: "Explore All 40+ Deals",
    ctaHref: "/deals",
    palettePresetId: "studio-teal",
    badgeType: "shipping",
    mediaType: "video",
    videoUrl: "/assets/homeslider/showcase-architectural.mp4",
    posterUrl: "/assets/furnish/hero_furnish_teal_sofa_1796498688500.jpg",
    overlayOpacity: 0.72,
    gradientAnimation: true,
    isActive: true,
    sortOrder: 0,
  },
  {
    id: "banner-trade-privilege",
    stubLabel: "TRADE VIP",
    kicker: "Architect & Interior Studio Privilege",
    discountDisplay: "20% OFF",
    headline: "Exclusive trade tier pricing on bespoke sofas & lounge suites",
    subtext: "Verified architects, studios & bulk project buyers unlock instant savings.",
    voucherCode: "AUTO-TRADE20",
    barcodeNumber: "9102847503",
    ctaLabel: "Shop Signature Collection",
    ctaHref: "/shop",
    palettePresetId: "sunset-amber",
    badgeType: "trade",
    mediaType: "image",
    videoUrl: "",
    posterUrl: "/assets/furnish/furnish_interior_vignette_1796498690440.jpg",
    overlayOpacity: 0.74,
    gradientAnimation: true,
    isActive: true,
    sortOrder: 1,
  },
  {
    id: "banner-free-setup",
    stubLabel: "AUTO OFF",
    kicker: "Complimentary White-Glove Service",
    discountDisplay: "FREE",
    headline: "Islandwide delivery, room placement & 3D spatial setup included",
    subtext: "Automatically applied on eligible living room orders over LKR 45,000.",
    voucherCode: "AUTO-FREESHIP",
    barcodeNumber: "9102847504",
    ctaLabel: "Explore Services",
    ctaHref: "/services",
    palettePresetId: "ocean-mint",
    badgeType: "bundle",
    mediaType: "video",
    videoUrl: "/assets/homeslider/showcase-architectural.mp4",
    posterUrl: "/assets/furnish/furnish_cyan_lounge_chair_1796498689396.jpg",
    overlayOpacity: 0.7,
    gradientAnimation: true,
    isActive: true,
    sortOrder: 2,
  },
];

export const DEFAULT_DEALS_BANNER_CMS: DealsBannerCmsPayload = {
  enabled: true,
  autoRotateMs: 6500,
  transitionStyle: "curtain-wipe",
  pauseOnHover: true,
  banners: DEFAULT_DEALS_BANNER_ITEMS,
};

export function resolveDealsBannerTicketStyle(item: DealsBannerItem): ResolvedPromoTicketStyle {
  const preset = PROMO_GRADIENT_PRESETS.find((p) => p.id === item.palettePresetId);
  const basePalette = preset ? preset.palette : getPromoGradientPreset("studio-teal");
  const merged = item.customPalette
    ? normalizePromoPalette({ ...basePalette, ...item.customPalette }, item.badgeType)
    : basePalette;
  return resolvePromoTicketStyle(merged, item.badgeType);
}

export function normalizeDealsBannerItem(
  raw: Partial<DealsBannerItem> | null | undefined,
  fallbackIndex = 0
): DealsBannerItem {
  const fallback =
    DEFAULT_DEALS_BANNER_ITEMS[fallbackIndex % DEFAULT_DEALS_BANNER_ITEMS.length] ||
    DEFAULT_DEALS_BANNER_ITEMS[0];

  const src = raw && typeof raw === "object" ? raw : {};

  const idRaw = typeof src.id === "string" ? src.id.trim() : "";
  const id = /^[a-z0-9_-]{3,64}$/i.test(idRaw)
    ? idRaw
    : `banner-${Date.now().toString(36)}-${fallbackIndex}`;

  const presetIdRaw = typeof src.palettePresetId === "string" ? src.palettePresetId.trim().toLowerCase() : "";
  const validPreset = PROMO_GRADIENT_PRESETS.some((p) => p.id === presetIdRaw);
  const palettePresetId = validPreset ? presetIdRaw : fallback.palettePresetId;

  const badgeType: PromoOfferItem["badgeType"] =
    typeof src.badgeType === "string" && VALID_BADGE_TYPES.has(src.badgeType as PromoOfferItem["badgeType"])
      ? (src.badgeType as PromoOfferItem["badgeType"])
      : fallback.badgeType;

  const mediaType: DealsBannerMediaType =
    typeof src.mediaType === "string" && VALID_MEDIA_TYPES.has(src.mediaType as DealsBannerMediaType)
      ? (src.mediaType as DealsBannerMediaType)
      : fallback.mediaType;

  const videoUrl = sanitizeDealsBannerMediaUrl(src.videoUrl, fallback.videoUrl);
  const posterUrl = sanitizeDealsBannerMediaUrl(src.posterUrl, fallback.posterUrl);

  const voucherCode = String(src.voucherCode ?? fallback.voucherCode)
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, "")
    .slice(0, 24);

  return {
    id,
    stubLabel: String(src.stubLabel ?? fallback.stubLabel).trim().toUpperCase().slice(0, 14) || "DISCOUNT",
    kicker: String(src.kicker ?? fallback.kicker).trim().slice(0, 90) || fallback.kicker,
    discountDisplay:
      String(src.discountDisplay ?? fallback.discountDisplay).trim().slice(0, 18) || fallback.discountDisplay,
    headline: String(src.headline ?? fallback.headline).trim().slice(0, 140) || fallback.headline,
    subtext: String(src.subtext ?? fallback.subtext).trim().slice(0, 180),
    voucherCode,
    barcodeNumber: sanitizeBarcodeDigits(src.barcodeNumber, fallback.barcodeNumber),
    ctaLabel: String(src.ctaLabel ?? fallback.ctaLabel).trim().slice(0, 42) || "Explore Deals",
    ctaHref: sanitizeDealsBannerHref(src.ctaHref, fallback.ctaHref),
    palettePresetId,
    badgeType,
    ...(src.customPalette && typeof src.customPalette === "object"
      ? { customPalette: normalizePromoPalette(src.customPalette, badgeType) }
      : {}),
    mediaType,
    videoUrl,
    posterUrl,
    overlayOpacity: clampDealsBannerOverlayOpacity(src.overlayOpacity, fallback.overlayOpacity),
    gradientAnimation: src.gradientAnimation !== false,
    isActive: src.isActive !== false,
    sortOrder: Number.isFinite(Number(src.sortOrder)) ? Number(src.sortOrder) : fallbackIndex,
  };
}

export function normalizeDealsBannerCms(
  raw: Partial<DealsBannerCmsPayload> | null | undefined,
  fallback: DealsBannerCmsPayload = DEFAULT_DEALS_BANNER_CMS
): DealsBannerCmsPayload {
  const src = raw && typeof raw === "object" ? raw : {};

  const transitionStyle: DealsBannerTransitionStyle =
    typeof src.transitionStyle === "string" &&
    VALID_TRANSITIONS.has(src.transitionStyle as DealsBannerTransitionStyle)
      ? (src.transitionStyle as DealsBannerTransitionStyle)
      : fallback.transitionStyle;

  const rawList = Array.isArray(src.banners) ? src.banners : fallback.banners;
  const seenIds = new Set<string>();
  const normalizedList: DealsBannerItem[] = [];

  for (let i = 0; i < Math.min(rawList.length, 20); i++) {
    const item = normalizeDealsBannerItem(rawList[i], i);
    if (seenIds.has(item.id)) {
      item.id = `${item.id}-${i}`;
    }
    seenIds.add(item.id);
    normalizedList.push({ ...item, sortOrder: i });
  }

  return {
    enabled: src.enabled !== false,
    autoRotateMs: clampDealsBannerAutoRotateMs(src.autoRotateMs, fallback.autoRotateMs),
    transitionStyle,
    pauseOnHover: src.pauseOnHover !== false,
    banners: normalizedList.length > 0 ? normalizedList : [...DEFAULT_DEALS_BANNER_ITEMS],
    ...(typeof src.updatedAt === "string" ? { updatedAt: src.updatedAt } : {}),
    ...(typeof src.updatedBy === "string" ? { updatedBy: src.updatedBy } : {}),
  };
}

export function getActiveDealsBanners(cms: DealsBannerCmsPayload): DealsBannerItem[] {
  return [...cms.banners]
    .filter((b) => b.isActive)
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

export function upsertDealsBanner(
  cms: DealsBannerCmsPayload,
  incoming: Partial<DealsBannerItem>
): DealsBannerCmsPayload {
  const idx = incoming.id ? cms.banners.findIndex((b) => b.id === incoming.id) : -1;
  const next = [...cms.banners];
  if (idx >= 0) {
    next[idx] = normalizeDealsBannerItem({ ...next[idx], ...incoming }, idx);
  } else {
    next.push(normalizeDealsBannerItem(incoming, next.length));
  }
  return normalizeDealsBannerCms({ ...cms, banners: next }, cms);
}

export function deleteDealsBanner(
  cms: DealsBannerCmsPayload,
  bannerId: string
): DealsBannerCmsPayload {
  const remaining = cms.banners.filter((b) => b.id !== bannerId);
  return normalizeDealsBannerCms(
    { ...cms, banners: remaining.length > 0 ? remaining : DEFAULT_DEALS_BANNER_ITEMS },
    cms
  );
}

export function reorderDealsBanners(
  cms: DealsBannerCmsPayload,
  fromIndex: number,
  toIndex: number
): DealsBannerCmsPayload {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= cms.banners.length ||
    toIndex >= cms.banners.length ||
    fromIndex === toIndex
  ) {
    return cms;
  }
  const next = [...cms.banners];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return normalizeDealsBannerCms({ ...cms, banners: next }, cms);
}
