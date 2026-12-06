export type TopRibbonCategory =
  | "DELIVERY"
  | "PROMOTION"
  | "SERVICE"
  | "WARRANTY"
  | "ANNOUNCEMENT";

export interface TopRibbonItem {
  id: string;
  category: TopRibbonCategory;
  badge: string;
  message: string;
  ctaLabel?: string;
  ctaUrl?: string;
  promoCode?: string;
  isActive: boolean;
  sortOrder: number;
}

export interface TopRibbonCmsPayload {
  enabled: boolean;
  speedSeconds: number;
  pauseOnHover: boolean;
  dismissible: boolean;
  backgroundColor: string;
  textColor: string;
  accentColor: string;
  items: TopRibbonItem[];
  updatedAt?: string;
  updatedBy?: string;
}

export const TOP_RIBBON_CATEGORY_OPTIONS: Array<{
  value: TopRibbonCategory;
  label: string;
  defaultBadge: string;
}> = [
  { value: "DELIVERY", label: "Free Delivery & Logistics", defaultBadge: "FREE DELIVERY" },
  { value: "PROMOTION", label: "Seasonal Promotion / Discount", defaultBadge: "LIMITED OFFER" },
  { value: "SERVICE", label: "Design & Installation Service", defaultBadge: "COMPLIMENTARY SERVICE" },
  { value: "WARRANTY", label: "Warranty & Aftercare", defaultBadge: "WARRANTY" },
  { value: "ANNOUNCEMENT", label: "General Announcement / Trade", defaultBadge: "ANNOUNCEMENT" },
];

export const TOP_RIBBON_SPEED_PRESETS = [
  { label: "Ultra Fast (12s)", seconds: 12 },
  { label: "Brisk (22s)", seconds: 22 },
  { label: "Balanced (34s)", seconds: 34 },
  { label: "Smooth (46s)", seconds: 46 },
  { label: "Relaxed (62s)", seconds: 62 },
];

export const TOP_RIBBON_THEME_PRESETS = [
  {
    name: "Ocean Teal & Terracotta",
    backgroundColor: "#082a35",
    textColor: "#f8fafc",
    accentColor: "#f59e0b",
  },
  {
    name: "Deep Navy Studio",
    backgroundColor: "#14384e",
    textColor: "#ffffff",
    accentColor: "#38bdf8",
  },
  {
    name: "Terracotta Editorial",
    backgroundColor: "#9a3b1c",
    textColor: "#fffaf5",
    accentColor: "#fde68a",
  },
  {
    name: "Charcoal Minimal",
    backgroundColor: "#111827",
    textColor: "#f9fafb",
    accentColor: "#2dd4bf",
  },
];

export const DEFAULT_TOP_RIBBON_ITEMS: TopRibbonItem[] = [
  {
    id: "ribbon-delivery-free",
    category: "DELIVERY",
    badge: "FREE DELIVERY",
    message:
      "Complimentary islandwide delivery & room-of-choice setup on orders over LKR 150,000 ($450)",
    ctaLabel: "Shop Collection",
    ctaUrl: "/shop",
    isActive: true,
    sortOrder: 0,
  },
  {
    id: "ribbon-promo-season",
    category: "PROMOTION",
    badge: "UP TO 30% OFF",
    message: "Mid-Century Living & Architectural Joinery Event — Use code",
    promoCode: "FURNISH30",
    ctaLabel: "Explore Offers",
    ctaUrl: "/shop",
    isActive: true,
    sortOrder: 1,
  },
  {
    id: "ribbon-service-visit",
    category: "SERVICE",
    badge: "FREE SITE SERVICE",
    message:
      "Complimentary 3D spatial consultation & on-site laser measurement for custom doors and interiors",
    ctaLabel: "Book Free Visit",
    ctaUrl: "/request-quote",
    isActive: true,
    sortOrder: 2,
  },
  {
    id: "ribbon-warranty-care",
    category: "WARRANTY",
    badge: "10-YR WARRANTY",
    message:
      "Swiss-grade anodized aluminium hardware & precision joinery protected by 10-year craftsmanship cover",
    ctaLabel: "Our Craft",
    ctaUrl: "/about",
    isActive: true,
    sortOrder: 3,
  },
  {
    id: "ribbon-trade-program",
    category: "ANNOUNCEMENT",
    badge: "TRADE & B2B",
    message: "Registered architects, designers & contractors unlock up to 22% studio trade pricing",
    ctaLabel: "Contact Trade Desk",
    ctaUrl: "/contact",
    isActive: true,
    sortOrder: 4,
  },
];

export const DEFAULT_TOP_RIBBON_CMS: TopRibbonCmsPayload = {
  enabled: true,
  speedSeconds: 34,
  pauseOnHover: true,
  dismissible: false,
  backgroundColor: "#082a35",
  textColor: "#f8fafc",
  accentColor: "#f59e0b",
  items: DEFAULT_TOP_RIBBON_ITEMS,
};

export function clampSpeedSeconds(raw: unknown, fallback = 34): number {
  const num = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(120, Math.max(8, Math.round(num)));
}

function normalizeCategory(raw: unknown): TopRibbonCategory {
  const clean = typeof raw === "string" ? raw.trim().toUpperCase() : "";
  if (
    clean === "DELIVERY" ||
    clean === "PROMOTION" ||
    clean === "SERVICE" ||
    clean === "WARRANTY" ||
    clean === "ANNOUNCEMENT"
  ) {
    return clean;
  }
  return "PROMOTION";
}

function normalizeHexColor(raw: unknown, fallback: string): string {
  const str = typeof raw === "string" ? raw.trim() : "";
  if (/^#[0-9a-fA-F]{3,8}$/.test(str)) {
    return str;
  }
  return fallback;
}

export function sanitizeRibbonHref(raw?: string | null): string {
  const clean = (raw || "").trim();
  if (!clean) return "";
  if (clean.startsWith("/#/")) {
    return clean.slice(2);
  }
  if (clean.startsWith("#/")) {
    return clean.slice(1);
  }
  if (clean.startsWith("/")) {
    return clean;
  }
  if (/^https?:\/\//i.test(clean)) {
    return clean;
  }
  return `/${clean.replace(/^\/+/, "")}`;
}

export function normalizeTopRibbonItem(
  raw: Partial<TopRibbonItem> | null | undefined,
  index: number
): TopRibbonItem {
  const category = normalizeCategory(raw?.category);
  const defaultMeta =
    TOP_RIBBON_CATEGORY_OPTIONS.find((opt) => opt.value === category) ||
    TOP_RIBBON_CATEGORY_OPTIONS[0];
  const badge =
    typeof raw?.badge === "string" && raw.badge.trim()
      ? raw.badge.trim().slice(0, 32)
      : defaultMeta.defaultBadge;
  const message =
    typeof raw?.message === "string" && raw.message.trim()
      ? raw.message.trim().slice(0, 220)
      : "Complimentary delivery and architectural consultation available.";
  const ctaLabel =
    typeof raw?.ctaLabel === "string" ? raw.ctaLabel.trim().slice(0, 40) : "";
  const ctaUrl =
    typeof raw?.ctaUrl === "string" ? raw.ctaUrl.trim().slice(0, 200) : "";
  const promoCode =
    typeof raw?.promoCode === "string"
      ? raw.promoCode.trim().toUpperCase().slice(0, 24)
      : "";

  return {
    id:
      typeof raw?.id === "string" && raw.id.trim()
        ? raw.id.trim()
        : `ribbon-item-${index + 1}-${Date.now()}`,
    category,
    badge,
    message,
    ctaLabel: ctaLabel || undefined,
    ctaUrl: ctaUrl || undefined,
    promoCode: promoCode || undefined,
    isActive: typeof raw?.isActive === "boolean" ? raw.isActive : true,
    sortOrder:
      typeof raw?.sortOrder === "number" && Number.isFinite(raw.sortOrder)
        ? raw.sortOrder
        : index,
  };
}

export function normalizeTopRibbonCms(
  raw: Partial<TopRibbonCmsPayload> | null | undefined,
  fallback: TopRibbonCmsPayload = DEFAULT_TOP_RIBBON_CMS
): TopRibbonCmsPayload {
  const source = raw && typeof raw === "object" ? raw : {};
  const rawItems = Array.isArray(source.items) ? source.items : fallback.items;
  const normalizedItems = rawItems
    .map((item, idx) => normalizeTopRibbonItem(item, idx))
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((item, idx) => ({ ...item, sortOrder: idx }));

  return {
    enabled: typeof source.enabled === "boolean" ? source.enabled : fallback.enabled,
    speedSeconds: clampSpeedSeconds(source.speedSeconds, fallback.speedSeconds),
    pauseOnHover:
      typeof source.pauseOnHover === "boolean" ? source.pauseOnHover : fallback.pauseOnHover,
    dismissible:
      typeof source.dismissible === "boolean" ? source.dismissible : fallback.dismissible,
    backgroundColor: normalizeHexColor(source.backgroundColor, fallback.backgroundColor),
    textColor: normalizeHexColor(source.textColor, fallback.textColor),
    accentColor: normalizeHexColor(source.accentColor, fallback.accentColor),
    items: normalizedItems,
    updatedAt: typeof source.updatedAt === "string" ? source.updatedAt : fallback.updatedAt,
    updatedBy: typeof source.updatedBy === "string" ? source.updatedBy : fallback.updatedBy,
  };
}
