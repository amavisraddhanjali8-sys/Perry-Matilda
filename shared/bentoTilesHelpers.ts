export type BentoRadiusPreset = "none" | "sm" | "md" | "lg" | "xl" | "2xl" | "3xl";

export type BentoMotionEffect =
  | "none"
  | "float"
  | "shimmer"
  | "pulse"
  | "tilt"
  | "bounce_subtle";

export interface BentoTileButton {
  id: string;
  label: string;
  url: string;
  variant?: "primary" | "secondary" | "outline" | "white" | "dark";
  actionType?: "link" | "category" | "copy_coupon";
  couponCode?: string;
}

export interface BentoSlidingRibbon {
  enabled: boolean;
  text: string;
  speedSec?: number;
  bgColor?: string;
  textColor?: string;
  position?: "top" | "bottom";
}

export interface BentoTileItem {
  id: string;
  tileKey: string;
  title: string;
  subtitle?: string;
  badgeText?: string;
  badgeBgColor?: string;
  badgeTextColor?: string;
  bulletPoints: string[];
  imageUrl: string;
  imageAlt?: string;
  categorySlug?: string;
  gridColSpan: number; // 1 to 12
  isPromoAd: boolean;
  isPublished: boolean;

  // Custom Colors
  bgColor: string;
  bgGradientEnd?: string;
  isGradient: boolean;
  textColor: string;
  accentColor: string;

  // Buttons & Links
  buttons: BentoTileButton[];
  couponCode?: string;
  couponLabel?: string;

  // Motion & Dynamic Features
  motionEffect: BentoMotionEffect;
  slidingRibbon?: BentoSlidingRibbon;
}

export interface BentoSectionConfig {
  sectionTag: string;
  sectionTitle: string;
  sectionDescription?: string;
  cornerRadius: BentoRadiusPreset;
  showSectionRibbon?: boolean;
  sectionRibbonText?: string;
  tiles: BentoTileItem[];
  updatedAt?: string;
  updatedBy?: string;
}

export const DEFAULT_BENTO_RADIUS: BentoRadiusPreset = "lg";

export const RADIUS_CLASS_MAP: Record<
  BentoRadiusPreset,
  {
    container: string;
    image: string;
    badge: string;
    button: string;
  }
> = {
  none: {
    container: "rounded-none",
    image: "rounded-none",
    badge: "rounded-none",
    button: "rounded-none",
  },
  sm: {
    container: "rounded-md",
    image: "rounded-sm",
    badge: "rounded-sm",
    button: "rounded-sm",
  },
  md: {
    container: "rounded-lg",
    image: "rounded-md",
    badge: "rounded-md",
    button: "rounded-md",
  },
  lg: {
    // 14px sleek architectural reduced radius
    container: "rounded-xl",
    image: "rounded-lg",
    badge: "rounded-lg",
    button: "rounded-lg",
  },
  xl: {
    container: "rounded-2xl",
    image: "rounded-xl",
    badge: "rounded-xl",
    button: "rounded-xl",
  },
  "2xl": {
    container: "rounded-2xl",
    image: "rounded-xl",
    badge: "rounded-xl",
    button: "rounded-xl",
  },
  "3xl": {
    container: "rounded-3xl",
    image: "rounded-2xl",
    badge: "rounded-full",
    button: "rounded-2xl",
  },
};

export const MOTION_EFFECT_PRESETS: Array<{
  id: BentoMotionEffect;
  label: string;
  description: string;
}> = [
  { id: "none", label: "Clean / None", description: "Static refined appearance" },
  { id: "float", label: "3D Float & Hover Lift", description: "Soft floating elevation on hover" },
  { id: "shimmer", label: "Shimmer Gradient Sweep", description: "Periodic light shimmer across surface" },
  { id: "pulse", label: "Accent Glow Pulse", description: "Breathing aura along borders" },
  { id: "tilt", label: "Tactile Hover Tilt", description: "Subtle responsive 3D tilt perspective" },
  { id: "bounce_subtle", label: "Smooth Scale-Up", description: "Smooth micro scale-up response" },
];

export const COLOR_SWATCH_PRESETS = [
  { label: "Soft Studio Gray", bg: "#f6f7f9", text: "#0f172a", accent: "#0e4b5d" },
  { label: "Warm Biscuit Cream", bg: "#fff6ee", text: "#0f172a", accent: "#92400e" },
  { label: "Deep Architectural Teal", bg: "#0c3c4b", gradientEnd: "#082a35", text: "#ffffff", accent: "#2dd4bf" },
  { label: "Nordic Slate", bg: "#1e293b", gradientEnd: "#0f172a", text: "#ffffff", accent: "#38bdf8" },
  { label: "Terracotta Sand", bg: "#fff1eb", text: "#431407", accent: "#ea580c" },
  { label: "Forest Emerald", bg: "#064e3b", gradientEnd: "#022c22", text: "#ffffff", accent: "#34d399" },
  { label: "Velvet Obsidian", bg: "#18181b", gradientEnd: "#09090b", text: "#ffffff", accent: "#fbbf24" },
  { label: "Pure Clean Canvas", bg: "#ffffff", text: "#0f172a", accent: "#00a68d" },
];

export const DEFAULT_BENTO_TILES: BentoTileItem[] = [
  {
    id: "tile-sofas-1",
    tileKey: "sofas",
    title: "Sofas",
    subtitle: "Deep-Seat Linen & Modular Sofas",
    badgeText: "Signature Collection",
    badgeBgColor: "rgba(255, 255, 255, 0.85)",
    badgeTextColor: "#64748b",
    bulletPoints: [
      "White fabric 3-seater sofa",
      "Deep blue modular sofa set",
      "Aeroflex minimalist sofa",
      "Gray fabric lounge couch",
    ],
    imageUrl: "/assets/furnish/hero_furnish_teal_sofa_1796498688500.jpg",
    imageAlt: "Modern deep-seat living room sofa",
    categorySlug: "sofa",
    gridColSpan: 7,
    isPromoAd: false,
    isPublished: true,
    bgColor: "#f6f7f9",
    isGradient: false,
    textColor: "#0f172a",
    accentColor: "#0e4b5d",
    buttons: [
      {
        id: "btn-sofas-view",
        label: "View Sofas",
        url: "/shop?category=sofa",
        actionType: "category",
        variant: "primary",
      },
    ],
    motionEffect: "float",
    slidingRibbon: {
      enabled: false,
      text: "⚡ SIGNATURE SOFA COLLECTION • BESPOKE FABRICS & DIRECT CHECKOUT",
      speedSec: 18,
      bgColor: "#0e4b5d",
      textColor: "#ffffff",
      position: "top",
    },
  },
  {
    id: "tile-chairs-2",
    tileKey: "chairs",
    title: "Chairs",
    subtitle: "Sculptural Seating & Armchairs",
    badgeText: "Designer Seating",
    badgeBgColor: "rgba(255, 255, 255, 0.85)",
    badgeTextColor: "#64748b",
    bulletPoints: [
      "Irul leather swivel chair",
      "Malik wool bouclé chair",
      "Adirondack outdoor chair",
      "Seto & Comfort reading chairs",
    ],
    imageUrl: "/assets/furnish/furnish_cyan_lounge_chair_1796498689396.jpg",
    imageAlt: "Cyan fabric lounge armchair",
    categorySlug: "chair",
    gridColSpan: 5,
    isPromoAd: false,
    isPublished: true,
    bgColor: "#f6f7f9",
    isGradient: false,
    textColor: "#0f172a",
    accentColor: "#0e4b5d",
    buttons: [
      {
        id: "btn-chairs-view",
        label: "View Chairs",
        url: "/shop?category=chair",
        actionType: "category",
        variant: "primary",
      },
    ],
    motionEffect: "float",
    slidingRibbon: {
      enabled: false,
      text: "✨ NEW ARRIVALS: MID-CENTURY LOUNGE CHAIRS",
      speedSec: 16,
      bgColor: "#00a68d",
      textColor: "#ffffff",
      position: "top",
    },
  },
  {
    id: "tile-lounge-3",
    tileKey: "lounge",
    title: "Lounge Suites",
    subtitle: "Bespoke Sofas & Accent Chairs",
    badgeText: "Custom Quote Available",
    badgeBgColor: "rgba(255, 255, 255, 0.85)",
    badgeTextColor: "#92400e",
    bulletPoints: [
      "Curved velvet modular sofas",
      "Swivel executive armchairs",
      "Custom upholstery finishes",
      "Tailored living room pairings",
    ],
    imageUrl: "/assets/furnish/furnish_interior_vignette_1796498690440.jpg",
    imageAlt: "Curved velvet modular sofa lounge suite",
    categorySlug: "sofa",
    gridColSpan: 7,
    isPromoAd: false,
    isPublished: true,
    bgColor: "#fff6ee",
    isGradient: false,
    textColor: "#0f172a",
    accentColor: "#78350f",
    buttons: [
      {
        id: "btn-lounge-view",
        label: "Explore Lounge",
        url: "/shop?category=sofa",
        actionType: "category",
        variant: "primary",
      },
    ],
    motionEffect: "float",
    slidingRibbon: {
      enabled: false,
      text: "✨ BESPOKE SEATING • REQUEST A CUSTOM QUOTATION ON ANY CHAIR OR SOFA",
      speedSec: 20,
      bgColor: "#92400e",
      textColor: "#ffffff",
      position: "top",
    },
  },
  {
    id: "tile-offer-4",
    tileKey: "offer",
    title: "30% OFFER",
    subtitle: "Curated Architectural Seasonal Delivery",
    badgeText: "GET DISCOUNT",
    badgeBgColor: "rgba(251, 191, 36, 0.2)",
    badgeTextColor: "#fde047",
    bulletPoints: [
      "Unlock 30% off your first architectural showroom order with curated seasonal delivery.",
    ],
    imageUrl: "",
    imageAlt: "30% Promotional Offer Banner",
    categorySlug: "",
    gridColSpan: 5,
    isPromoAd: true,
    isPublished: true,
    bgColor: "#0c3c4b",
    bgGradientEnd: "#082a35",
    isGradient: true,
    textColor: "#ffffff",
    accentColor: "#2dd4bf",
    couponCode: "FURNISH30",
    couponLabel: "Copy Code",
    buttons: [
      {
        id: "btn-copy-code",
        label: "Copy Code",
        url: "",
        actionType: "copy_coupon",
        couponCode: "FURNISH30",
        variant: "white",
      },
    ],
    motionEffect: "shimmer",
    slidingRibbon: {
      enabled: true,
      text: "⚡ LIMITED PROMO • USE CODE FURNISH30 FOR 30% OFF • FREE NATIONWIDE WHITE-GLOVE DISPATCH",
      speedSec: 14,
      bgColor: "rgba(0, 166, 141, 0.35)",
      textColor: "#a7f3d0",
      position: "top",
    },
  },
];

export const DEFAULT_BENTO_SECTION_CONFIG: BentoSectionConfig = {
  sectionTag: "CATEGORIES & COLLECTIONS",
  sectionTitle: "Shop by Specialty Craft",
  sectionDescription: "Explore bespoke collections crafted for residential and commercial architectural spaces.",
  cornerRadius: DEFAULT_BENTO_RADIUS,
  showSectionRibbon: false,
  sectionRibbonText: "✨ SPECIAL ARCHITECTURAL JOINERY SALE — FREE 3D CONSULTATION INCLUDED",
  tiles: DEFAULT_BENTO_TILES,
};

export function sanitizeHexColor(color?: string, fallback = "#000000"): string {
  if (typeof color !== "string") return fallback;
  const trimmed = color.trim();
  if (/^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(trimmed)) {
    return trimmed;
  }
  if (/^rgba?\([^)]+\)$/i.test(trimmed)) {
    return trimmed;
  }
  return fallback;
}

export function normalizeBentoRadius(raw?: unknown): BentoRadiusPreset {
  if (
    raw === "none" ||
    raw === "sm" ||
    raw === "md" ||
    raw === "lg" ||
    raw === "xl" ||
    raw === "2xl" ||
    raw === "3xl"
  ) {
    return raw;
  }
  return DEFAULT_BENTO_RADIUS;
}

export function normalizeBentoMotionEffect(raw?: unknown): BentoMotionEffect {
  if (
    raw === "none" ||
    raw === "float" ||
    raw === "shimmer" ||
    raw === "pulse" ||
    raw === "tilt" ||
    raw === "bounce_subtle"
  ) {
    return raw;
  }
  return "none";
}

export function normalizeBentoTileButton(
  raw: unknown,
  idx: number
): BentoTileButton | null {
  if (!raw || typeof raw !== "object") return null;
  const b = raw as Partial<BentoTileButton>;
  const label = typeof b.label === "string" ? b.label.trim() : "";
  if (!label) return null;
  const id = typeof b.id === "string" && b.id.trim() ? b.id.trim() : `btn-${Date.now()}-${idx}`;
  const url = typeof b.url === "string" ? b.url.trim() : "";
  const couponCode = typeof b.couponCode === "string" ? b.couponCode.trim() : undefined;
  const actionType =
    b.actionType === "copy_coupon" || b.actionType === "category" ? b.actionType : "link";
  const variant =
    b.variant === "secondary" ||
    b.variant === "outline" ||
    b.variant === "white" ||
    b.variant === "dark"
      ? b.variant
      : "primary";

  return {
    id,
    label,
    url,
    variant,
    actionType,
    couponCode,
  };
}

export function normalizeBentoSlidingRibbon(
  raw: unknown
): BentoSlidingRibbon | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const r = raw as Partial<BentoSlidingRibbon>;
  const text = typeof r.text === "string" ? r.text.trim() : "";
  const speedSec = typeof r.speedSec === "number" && r.speedSec >= 5 && r.speedSec <= 60 ? r.speedSec : 16;
  return {
    enabled: Boolean(r.enabled),
    text: text || "⚡ EXCLUSIVE SHOWROOM PROMOTION",
    speedSec,
    bgColor: sanitizeHexColor(r.bgColor, "rgba(0, 0, 0, 0.75)"),
    textColor: sanitizeHexColor(r.textColor, "#ffffff"),
    position: r.position === "bottom" ? "bottom" : "top",
  };
}

export function normalizeBentoTileItem(
  raw: unknown,
  idx: number,
  fallback?: BentoTileItem
): BentoTileItem {
  const item = (raw && typeof raw === "object" ? raw : {}) as Partial<BentoTileItem>;
  const fb = fallback || DEFAULT_BENTO_TILES[idx] || DEFAULT_BENTO_TILES[0];

  const id = typeof item.id === "string" && item.id.trim() ? item.id.trim() : fb.id;
  const tileKey = typeof item.tileKey === "string" && item.tileKey.trim() ? item.tileKey.trim() : fb.tileKey;
  const title = typeof item.title === "string" && item.title.trim() ? item.title.trim() : fb.title;
  const subtitle = typeof item.subtitle === "string" ? item.subtitle.trim() : fb.subtitle;
  const badgeText = typeof item.badgeText === "string" ? item.badgeText.trim() : fb.badgeText;
  const badgeBgColor = sanitizeHexColor(item.badgeBgColor, fb.badgeBgColor || "rgba(255,255,255,0.85)");
  const badgeTextColor = sanitizeHexColor(item.badgeTextColor, fb.badgeTextColor || "#64748b");

  let bulletPoints = fb.bulletPoints;
  if (Array.isArray(item.bulletPoints)) {
    bulletPoints = item.bulletPoints
      .filter((p): p is string => typeof p === "string" && p.trim().length > 0)
      .map((p) => p.trim());
  }

  const imageUrl = typeof item.imageUrl === "string" ? item.imageUrl.trim() : fb.imageUrl;
  const imageAlt = typeof item.imageAlt === "string" ? item.imageAlt.trim() : (fb.imageAlt || title);
  const categorySlug = typeof item.categorySlug === "string" ? item.categorySlug.trim() : fb.categorySlug;

  const rawSpan = typeof item.gridColSpan === "number" ? item.gridColSpan : fb.gridColSpan;
  const gridColSpan = Math.max(1, Math.min(12, rawSpan));

  const isPromoAd = item.isPromoAd !== undefined ? Boolean(item.isPromoAd) : fb.isPromoAd;
  const isPublished = item.isPublished !== undefined ? Boolean(item.isPublished) : fb.isPublished;

  const bgColor = sanitizeHexColor(item.bgColor, fb.bgColor);
  const bgGradientEnd = item.bgGradientEnd ? sanitizeHexColor(item.bgGradientEnd, "#000000") : fb.bgGradientEnd;
  const isGradient = item.isGradient !== undefined ? Boolean(item.isGradient) : fb.isGradient;
  const textColor = sanitizeHexColor(item.textColor, fb.textColor);
  const accentColor = sanitizeHexColor(item.accentColor, fb.accentColor);

  let buttons = fb.buttons;
  if (Array.isArray(item.buttons)) {
    buttons = item.buttons
      .map((b, bIdx) => normalizeBentoTileButton(b, bIdx))
      .filter((b): b is BentoTileButton => b !== null);
  }

  const couponCode = typeof item.couponCode === "string" ? item.couponCode.trim() : fb.couponCode;
  const couponLabel = typeof item.couponLabel === "string" ? item.couponLabel.trim() : fb.couponLabel;

  const motionEffect = normalizeBentoMotionEffect(item.motionEffect || fb.motionEffect);
  const slidingRibbon = normalizeBentoSlidingRibbon(item.slidingRibbon || fb.slidingRibbon);

  return {
    id,
    tileKey,
    title,
    subtitle,
    badgeText,
    badgeBgColor,
    badgeTextColor,
    bulletPoints,
    imageUrl,
    imageAlt,
    categorySlug,
    gridColSpan,
    isPromoAd,
    isPublished,
    bgColor,
    bgGradientEnd,
    isGradient,
    textColor,
    accentColor,
    buttons,
    couponCode,
    couponLabel,
    motionEffect,
    slidingRibbon,
  };
}

export function normalizeBentoSectionConfig(
  raw: unknown,
  fallback = DEFAULT_BENTO_SECTION_CONFIG
): BentoSectionConfig {
  if (!raw || typeof raw !== "object") return fallback;
  const s = raw as Partial<BentoSectionConfig>;

  const sectionTag =
    typeof s.sectionTag === "string" && s.sectionTag.trim()
      ? s.sectionTag.trim()
      : fallback.sectionTag;
  const sectionTitle =
    typeof s.sectionTitle === "string" && s.sectionTitle.trim()
      ? s.sectionTitle.trim()
      : fallback.sectionTitle;
  const sectionDescription =
    typeof s.sectionDescription === "string"
      ? s.sectionDescription.trim()
      : fallback.sectionDescription;

  const cornerRadius = normalizeBentoRadius(s.cornerRadius || fallback.cornerRadius);
  const showSectionRibbon =
    s.showSectionRibbon !== undefined
      ? Boolean(s.showSectionRibbon)
      : fallback.showSectionRibbon;
  const sectionRibbonText =
    typeof s.sectionRibbonText === "string"
      ? s.sectionRibbonText.trim()
      : fallback.sectionRibbonText;

  let tiles = fallback.tiles;
  if (Array.isArray(s.tiles) && s.tiles.length > 0) {
    tiles = s.tiles.map((t, idx) =>
      normalizeBentoTileItem(t, idx, fallback.tiles[idx])
    );
  }

  return {
    sectionTag,
    sectionTitle,
    sectionDescription,
    cornerRadius,
    showSectionRibbon,
    sectionRibbonText,
    tiles,
    updatedAt: typeof s.updatedAt === "string" ? s.updatedAt : undefined,
    updatedBy: typeof s.updatedBy === "string" ? s.updatedBy : undefined,
  };
}

export function getRadiusClasses(
  radius: BentoRadiusPreset = DEFAULT_BENTO_RADIUS
) {
  return RADIUS_CLASS_MAP[radius] || RADIUS_CLASS_MAP[DEFAULT_BENTO_RADIUS];
}
