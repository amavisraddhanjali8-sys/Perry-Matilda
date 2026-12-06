import {
  DEFAULT_HERO_THEME,
  normalizeHeroTheme,
  normalizeHexColor,
  parseColorInput,
  type HeroThemeConfig,
} from "./heroThemeHelpers.ts";

export type HomeSlideMediaType = "image" | "video";

export interface HomeHeroStat {
  id: string;
  number: number;
  suffix: string;
  label: string;
}

export interface HomeHeroHotspot {
  id: string;
  x: number; // 0..100 percentage from left
  y: number; // 0..100 percentage from top
  productId: string; // catalogue product or design id
  title: string;
  price: number;
  badgeLabel?: string;
  linkTo?: string;
}

export interface HomeHeroSlide {
  id: string;
  mediaType: HomeSlideMediaType;
  mediaUrl: string;
  posterUrl?: string;
  eyebrow?: string;
  headline: string;
  description: string;
  hotspots?: HomeHeroHotspot[];
  eyebrowColor?: string;
  headlineColor?: string;
  descriptionColor?: string;
  active: boolean;
}

export interface HomeSlideshowCmsPayload {
  slideshowSpeedMs: number;
  showStats: boolean;
  primaryButtonLabel: string;
  secondaryButtonLabel: string;
  secondaryButtonPath: string;
  stats: HomeHeroStat[];
  slides: HomeHeroSlide[];
  heroOverlayEnabled?: boolean;
  heroTheme?: HeroThemeConfig;
}

export const MIN_HOME_SLIDESHOW_SPEED_MS = 2000;
export const MAX_HOME_SLIDESHOW_SPEED_MS = 25000;
export const DEFAULT_HOME_SLIDESHOW_SPEED_MS = 8000;
export const MAX_HOTSPOTS_PER_SLIDE = 12;

export const DEFAULT_HOME_EYEBROW = "Spring 2026 Collection";
export const DEFAULT_HOME_HEADLINE = "Discover Your Perfect Space";
export const DEFAULT_HOME_DESCRIPTION =
  "Sculptural lounge seating, velvety textures, and timeless architectural silhouettes designed to elevate contemporary living.";

export const DEFAULT_HOME_HERO_STATS: HomeHeroStat[] = [
  { id: "stat-exp", number: 20, suffix: "+", label: "years experience" },
  { id: "stat-proj", number: 40, suffix: "+", label: "Successful Projects" },
  { id: "stat-clients", number: 32, suffix: "+", label: "active Clients" },
];

export const HOME_MEDIA_PRESETS: Array<{
  label: string;
  mediaType: HomeSlideMediaType;
  url: string;
  posterUrl?: string;
}> = [
  {
    label: "Living Room Cream Sofa & Teal Throw",
    mediaType: "image",
    url: "/assets/furnish/hero_furnish_teal_sofa_1796498688500.jpg",
  },
  {
    label: "Deep Blue Velvet Sofa Vignette",
    mediaType: "image",
    url: "/assets/furnish/furnish_interior_vignette_1796498690440.jpg",
  },
  {
    label: "Cerulean Lounge Chair Studio",
    mediaType: "image",
    url: "/assets/furnish/furnish_cyan_lounge_chair_1796498689396.jpg",
  },
  {
    label: "Irul Ergonomic Cognac Chair",
    mediaType: "image",
    url: "/assets/furnish/furnish_irul_chair_1796498690100.jpg",
  },
  {
    label: "Halo Pedestal Dining Table",
    mediaType: "image",
    url: "/assets/furnish/furnish_pedestal_table_1796498689119.jpg",
  },
  {
    label: "Luxury Brass Pendant Lamp",
    mediaType: "image",
    url: "/assets/furnish/furnish_pendant_lamp_1796498689956.jpg",
  },
  {
    label: "Slider Photo 1 (Living Glazing)",
    mediaType: "image",
    url: "/assets/homeslider/image1.jpg",
  },
  {
    label: "Slider Photo 2 (Architectural Doors)",
    mediaType: "image",
    url: "/assets/homeslider/image2.png",
  },
  {
    label: "Slider Photo 3 (Slim Windows)",
    mediaType: "image",
    url: "/assets/homeslider/image3.png",
  },
  {
    label: "Slider Photo 4 (Modern Glass Facade)",
    mediaType: "image",
    url: "/assets/homeslider/image4.png",
  },
  {
    label: "Slider Photo 5 (Commercial Entrance)",
    mediaType: "image",
    url: "/assets/homeslider/image5.png",
  },
  {
    label: "Hero Showroom Showcase",
    mediaType: "image",
    url: "/assets/products/hero-showroom.jpg",
  },
  {
    label: "Villa Sliding Terrace",
    mediaType: "image",
    url: "/assets/about/terrace.jpg",
  },
  {
    label: "Showcase Walkthrough Video (MP4)",
    mediaType: "video",
    url: "/assets/homeslider/showcase-architectural.mp4",
    posterUrl: "/assets/homeslider/image1.jpg",
  },
];

export const DEFAULT_HOME_HERO_SLIDES: HomeHeroSlide[] = [
  {
    id: "home-slide-1",
    mediaType: "image",
    mediaUrl: "/assets/furnish/hero_furnish_teal_sofa_1796498688500.jpg",
    posterUrl: "/assets/furnish/hero_furnish_teal_sofa_1796498688500.jpg",
    eyebrow: "Spring 2026 Collection",
    headline: DEFAULT_HOME_HEADLINE,
    description: DEFAULT_HOME_DESCRIPTION,
    hotspots: [
      {
        id: "spot-sofa-cloud",
        x: 36,
        y: 57,
        productId: "white-fabric-sofa",
        title: "Cloud 3-Seater Sofa",
        price: 112.0,
        badgeLabel: "Signature Sofa",
        linkTo: "/product/white-fabric-sofa",
      },
      {
        id: "spot-velvet-throw",
        x: 52,
        y: 74,
        productId: "gray-fabric-sofa",
        title: "Velvet Throw & Lounge Cushion",
        price: 200.0,
        badgeLabel: "Textured Accent",
        linkTo: "/product/gray-fabric-sofa",
      },
      {
        id: "spot-aura-table",
        x: 80,
        y: 72,
        productId: "halo-pedestal-table",
        title: "Aura Brass Accent Table",
        price: 340.0,
        badgeLabel: "Curated Piece",
        linkTo: "/product/halo-pedestal-table",
      },
    ],
    active: true,
  },
  {
    id: "home-slide-2",
    mediaType: "image",
    mediaUrl: "/assets/furnish/furnish_interior_vignette_1796498690440.jpg",
    posterUrl: "/assets/furnish/furnish_interior_vignette_1796498690440.jpg",
    eyebrow: "Evening Lounge Vignette",
    headline: "Velvet Comfort Meets Brass Light",
    description:
      "Deep sapphire modular seating paired with hand-finished satin brass illumination for intimate contemporary spaces.",
    hotspots: [
      {
        id: "spot-vignette-sofa",
        x: 55,
        y: 66,
        productId: "deep-blue-sofa-set",
        title: "Deep Blue Sofa Set",
        price: 142.0,
        badgeLabel: "Modular Suite",
        linkTo: "/product/deep-blue-sofa-set",
      },
      {
        id: "spot-vignette-lamp",
        x: 34,
        y: 44,
        productId: "nordic-pendant-light",
        title: "Luxury Pendant Lamp",
        price: 180.0,
        badgeLabel: "Ambient Lighting",
        linkTo: "/product/nordic-pendant-light",
      },
    ],
    active: true,
  },
  {
    id: "home-slide-3",
    mediaType: "image",
    mediaUrl: "/assets/furnish/furnish_cyan_lounge_chair_1796498689396.jpg",
    posterUrl: "/assets/furnish/furnish_cyan_lounge_chair_1796498689396.jpg",
    eyebrow: "Sculptural Lounge",
    headline: "Cerulean Forms Built for Ease",
    description:
      "Curved wool bouclé silhouette engineered with high-density rebound support and clean solid ash joinery.",
    hotspots: [
      {
        id: "spot-malik-chair",
        x: 50,
        y: 58,
        productId: "malik-chair",
        title: "Malik Chair",
        price: 221.0,
        badgeLabel: "Top Rated",
        linkTo: "/product/malik-chair",
      },
    ],
    active: true,
  },
  {
    id: "home-slide-4",
    mediaType: "image",
    mediaUrl: "/assets/furnish/furnish_pedestal_table_1796498689119.jpg",
    posterUrl: "/assets/furnish/furnish_pedestal_table_1796498689119.jpg",
    eyebrow: "Architectural Dining",
    headline: "Monolithic Tables & Focal Lighting",
    description:
      "Weighted trumpet-base dining tables and bespoke glazing backdrops proportioned for modern dining suites.",
    hotspots: [
      {
        id: "spot-halo-table",
        x: 50,
        y: 60,
        productId: "halo-pedestal-table",
        title: "Halo Pedestal Table",
        price: 340.0,
        badgeLabel: "Iconic Design",
        linkTo: "/product/halo-pedestal-table",
      },
    ],
    active: true,
  },
  {
    id: "home-slide-5",
    mediaType: "image",
    mediaUrl: "/assets/furnish/furnish_irul_chair_1796498690100.jpg",
    posterUrl: "/assets/furnish/furnish_irul_chair_1796498690100.jpg",
    eyebrow: "Design Award 2026",
    headline: "Ergonomic Craft in Full Grain",
    description:
      "Contoured lumbar curvature finished in supple terracotta cognac leather over a brushed architectural swivel base.",
    hotspots: [
      {
        id: "spot-irul-chair",
        x: 50,
        y: 56,
        productId: "irul-chair",
        title: "Irul Chair",
        price: 102.0,
        badgeLabel: "Design Award",
        linkTo: "/product/irul-chair",
      },
    ],
    active: true,
  },
  {
    id: "home-slide-video-1",
    mediaType: "video",
    mediaUrl: "/assets/homeslider/showcase-architectural.mp4",
    posterUrl: "/assets/homeslider/image2.png",
    eyebrow: "Architectural Precision",
    headline: "Engineered Sliding & Curtain Wall Systems",
    description:
      "Ultra-slim anodized aluminium profiles, storm-rated corner glass, and acoustic seals fabricated to exact architectural drawings.",
    hotspots: [
      {
        id: "spot-sliding-door",
        x: 45,
        y: 58,
        productId: "1",
        title: "Minimalist Slimline Sliding Door System",
        price: 420.0,
        badgeLabel: "Architectural System",
        linkTo: "/product/1",
      },
    ],
    active: true,
  },
];

export const DEFAULT_HOME_SLIDESHOW_CMS: HomeSlideshowCmsPayload = {
  slideshowSpeedMs: DEFAULT_HOME_SLIDESHOW_SPEED_MS,
  showStats: true,
  primaryButtonLabel: "Contact Us",
  secondaryButtonLabel: "Explore Our Products",
  secondaryButtonPath: "/products",
  stats: DEFAULT_HOME_HERO_STATS,
  slides: DEFAULT_HOME_HERO_SLIDES,
  heroOverlayEnabled: true,
  heroTheme: {
    ...DEFAULT_HERO_THEME,
    startColor: "#0A3542",
    midColor: "#0E4B5D",
    endColor: "#082A35",
    eyebrowColor: "#67E8F9",
    headlineColor: "#FFFFFF",
    subheadlineColor: "#E0F2FE",
    accentColor: "#06B6D4",
    scrimOpacity: 38,
  },
};

const VIDEO_FILE_EXT_RE = /\.(mp4|webm|mov|m4v|ogg|ogv)(?:[?#].*)?$/i;

export function parseVideoEmbedUrl(url: string): string | null {
  const trimmed = (url || "").trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();

    if (host.includes("youtube.com")) {
      const v = parsed.searchParams.get("v");
      const embedMatch = parsed.pathname.match(/^\/(?:embed|shorts)\/([a-zA-Z0-9_-]{6,})/);
      const videoId = v || embedMatch?.[1];
      if (videoId) {
        return `https://www.youtube.com/embed/${videoId}?autoplay=1&mute=1&loop=1&playlist=${videoId}&controls=0&rel=0&modestbranding=1&playsinline=1`;
      }
    }

    if (host === "youtu.be") {
      const videoId = parsed.pathname.replace(/^\/+/, "").split("/")[0];
      if (videoId) {
        return `https://www.youtube.com/embed/${videoId}?autoplay=1&mute=1&loop=1&playlist=${videoId}&controls=0&rel=0&modestbranding=1&playsinline=1`;
      }
    }

    if (host.includes("vimeo.com")) {
      const match = parsed.pathname.match(/\/(?:video\/)?(\d+)/);
      if (match?.[1]) {
        return `https://player.vimeo.com/video/${match[1]}?autoplay=1&muted=1&loop=1&background=1`;
      }
    }
  } catch {
    return null;
  }

  return null;
}

export function inferMediaTypeFromUrl(
  url: string,
  explicitType?: string
): HomeSlideMediaType {
  if (explicitType === "video") return "video";
  if (explicitType === "image") {
    const trimmedCheck = (url || "").trim().toLowerCase();
    if (trimmedCheck.startsWith("data:video/")) return "video";
    if (VIDEO_FILE_EXT_RE.test(trimmedCheck)) return "video";
    return "image";
  }

  const trimmed = (url || "").trim();
  const lower = trimmed.toLowerCase();
  if (lower.startsWith("data:video/")) return "video";
  if (VIDEO_FILE_EXT_RE.test(lower)) return "video";
  if (parseVideoEmbedUrl(trimmed)) return "video";
  return "image";
}

export function clampHomeSlideshowSpeedMs(
  rawMs: unknown,
  fallback = DEFAULT_HOME_SLIDESHOW_SPEED_MS
): number {
  const num = typeof rawMs === "number" ? rawMs : Number(rawMs);
  if (!Number.isFinite(num) || num <= 0) return fallback;
  return Math.min(
    MAX_HOME_SLIDESHOW_SPEED_MS,
    Math.max(MIN_HOME_SLIDESHOW_SPEED_MS, Math.round(num))
  );
}

function clampCoordPercent(raw: unknown, fallback = 50): number {
  const num = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(96, Math.max(4, Math.round(num * 10) / 10));
}

function sanitizeOptionalHexColor(raw: unknown): string | undefined {
  if (typeof raw !== "string" || !raw.trim()) return undefined;
  return parseColorInput(raw) ? normalizeHexColor(raw, "#FFFFFF") : undefined;
}

function sanitizeSafeLink(raw: unknown, productId: string): string {
  const clean = typeof raw === "string" ? raw.trim() : "";
  if (clean && clean.startsWith("/") && !clean.startsWith("//")) {
    return clean;
  }
  return productId ? `/product/${encodeURIComponent(productId)}` : "/products";
}

export function normalizeHomeHeroHotspots(
  rawHotspots?: Partial<HomeHeroHotspot>[] | null
): HomeHeroHotspot[] {
  if (!Array.isArray(rawHotspots)) return [];
  return rawHotspots
    .slice(0, MAX_HOTSPOTS_PER_SLIDE)
    .map((spot, idx) => {
      const productId = String(spot?.productId ?? "").trim() || "white-fabric-sofa";
      const numericPrice = Number(spot?.price);
      const price =
        Number.isFinite(numericPrice) && numericPrice >= 0
          ? Math.round(numericPrice * 100) / 100
          : 0;
      return {
        id: String(spot?.id || "").trim() || `hotspot-${idx + 1}-${productId}`,
        x: clampCoordPercent(spot?.x, 50),
        y: clampCoordPercent(spot?.y, 58),
        productId,
        title: String(spot?.title || "").trim() || "Curated Catalogue Item",
        price,
        badgeLabel: String(spot?.badgeLabel || "").trim() || "Curated Piece",
        linkTo: sanitizeSafeLink(spot?.linkTo, productId),
      };
    });
}

export function normalizeHomeHeroStats(
  rawStats?: Partial<HomeHeroStat>[] | null
): HomeHeroStat[] {
  if (!Array.isArray(rawStats) || rawStats.length === 0) {
    return DEFAULT_HOME_HERO_STATS;
  }

  const normalized = rawStats
    .slice(0, 4)
    .map((item, idx) => {
      const def = DEFAULT_HOME_HERO_STATS[idx % DEFAULT_HOME_HERO_STATS.length];
      const numVal = Number(item?.number);
      return {
        id: item?.id?.trim() || def.id || `stat-${idx + 1}`,
        number: Number.isFinite(numVal) && numVal >= 0 ? Math.round(numVal) : def.number,
        suffix: typeof item?.suffix === "string" ? item.suffix.slice(0, 4) : def.suffix,
        label: item?.label?.trim() || def.label,
      };
    });

  return normalized.length > 0 ? normalized : DEFAULT_HOME_HERO_STATS;
}

export function normalizeHomeHeroSlides(
  rawSlides?: Partial<HomeHeroSlide>[] | null
): HomeHeroSlide[] {
  if (!Array.isArray(rawSlides) || rawSlides.length === 0) {
    return DEFAULT_HOME_HERO_SLIDES;
  }

  const normalized = rawSlides
    .map((slide, idx) => {
      const def =
        DEFAULT_HOME_HERO_SLIDES[idx % DEFAULT_HOME_HERO_SLIDES.length];
      const mediaUrl = (slide?.mediaUrl || "").trim() || def.mediaUrl;
      const mediaType = inferMediaTypeFromUrl(mediaUrl, slide?.mediaType);
      const posterUrl =
        (slide?.posterUrl || "").trim() ||
        (mediaType === "image"
          ? mediaUrl
          : def.posterUrl || "/assets/furnish/hero_furnish_teal_sofa_1796498688500.jpg");
      const eyebrow =
        typeof slide?.eyebrow === "string"
          ? slide.eyebrow.trim()
          : def.eyebrow || DEFAULT_HOME_EYEBROW;
      const hotspots = Array.isArray(slide?.hotspots)
        ? normalizeHomeHeroHotspots(slide.hotspots)
        : [];
      const eyebrowColor = sanitizeOptionalHexColor(slide?.eyebrowColor);
      const headlineColor = sanitizeOptionalHexColor(slide?.headlineColor);
      const descriptionColor = sanitizeOptionalHexColor(slide?.descriptionColor);
      return {
        id: slide?.id?.trim() || `home-slide-${idx + 1}`,
        mediaType,
        mediaUrl,
        posterUrl,
        eyebrow,
        headline: slide?.headline?.trim() || def.headline,
        description: slide?.description?.trim() || def.description,
        hotspots,
        ...(eyebrowColor ? { eyebrowColor } : {}),
        ...(headlineColor ? { headlineColor } : {}),
        ...(descriptionColor ? { descriptionColor } : {}),
        active: slide?.active !== false,
      };
    })
    .filter((slide) => Boolean(slide.mediaUrl));

  return normalized.length > 0 ? normalized : DEFAULT_HOME_HERO_SLIDES;
}

export function normalizeHomeSlideshowCms(
  raw?: Partial<HomeSlideshowCmsPayload> | null
): HomeSlideshowCmsPayload {
  return {
    slideshowSpeedMs: clampHomeSlideshowSpeedMs(
      raw?.slideshowSpeedMs,
      DEFAULT_HOME_SLIDESHOW_SPEED_MS
    ),
    showStats: raw?.showStats !== false,
    primaryButtonLabel:
      raw?.primaryButtonLabel?.trim() ||
      DEFAULT_HOME_SLIDESHOW_CMS.primaryButtonLabel,
    secondaryButtonLabel:
      raw?.secondaryButtonLabel?.trim() ||
      DEFAULT_HOME_SLIDESHOW_CMS.secondaryButtonLabel,
    secondaryButtonPath:
      raw?.secondaryButtonPath?.trim() ||
      DEFAULT_HOME_SLIDESHOW_CMS.secondaryButtonPath,
    stats: normalizeHomeHeroStats(raw?.stats),
    slides: normalizeHomeHeroSlides(raw?.slides),
    heroOverlayEnabled:
      raw?.heroOverlayEnabled !== undefined
        ? Boolean(raw.heroOverlayEnabled)
        : DEFAULT_HOME_SLIDESHOW_CMS.heroOverlayEnabled,
    heroTheme: normalizeHeroTheme(
      raw?.heroTheme,
      DEFAULT_HOME_SLIDESHOW_CMS.heroTheme
    ),
  };
}

export function upsertHomeSlide(
  slides: HomeHeroSlide[],
  draft: {
    mediaUrl: string;
    mediaType?: HomeSlideMediaType;
    posterUrl?: string;
    eyebrow?: string;
    headline?: string;
    description?: string;
    hotspots?: Partial<HomeHeroHotspot>[];
    eyebrowColor?: string;
    headlineColor?: string;
    descriptionColor?: string;
    active?: boolean;
  },
  editingId?: string | null
): HomeHeroSlide[] {
  const cleanUrl = (draft.mediaUrl || "").trim();
  if (!cleanUrl) return slides;

  const resolvedType = inferMediaTypeFromUrl(cleanUrl, draft.mediaType);
  const eyebrowColor = sanitizeOptionalHexColor(draft.eyebrowColor);
  const headlineColor = sanitizeOptionalHexColor(draft.headlineColor);
  const descriptionColor = sanitizeOptionalHexColor(draft.descriptionColor);
  const nextSlide: HomeHeroSlide = {
    id: editingId?.trim() || `home-slide-${Date.now()}`,
    mediaType: resolvedType,
    mediaUrl: cleanUrl,
    posterUrl:
      (draft.posterUrl || "").trim() ||
      (resolvedType === "image"
        ? cleanUrl
        : "/assets/furnish/hero_furnish_teal_sofa_1796498688500.jpg"),
    eyebrow:
      typeof draft.eyebrow === "string"
        ? draft.eyebrow.trim()
        : DEFAULT_HOME_EYEBROW,
    headline: (draft.headline || "").trim() || DEFAULT_HOME_HEADLINE,
    description: (draft.description || "").trim() || DEFAULT_HOME_DESCRIPTION,
    hotspots: normalizeHomeHeroHotspots(draft.hotspots || []),
    ...(eyebrowColor ? { eyebrowColor } : {}),
    ...(headlineColor ? { headlineColor } : {}),
    ...(descriptionColor ? { descriptionColor } : {}),
    active: draft.active !== false,
  };

  if (editingId && slides.some((s) => s.id === editingId)) {
    return slides.map((s) => (s.id === editingId ? nextSlide : s));
  }
  return [...slides, nextSlide];
}

export function deleteHomeSlide(
  slides: HomeHeroSlide[],
  slideId: string
): HomeHeroSlide[] {
  if (slides.length <= 1) {
    return slides;
  }
  const filtered = slides.filter((s) => s.id !== slideId);
  return filtered.length > 0 ? filtered : slides;
}

export function moveHomeSlide(
  slides: HomeHeroSlide[],
  index: number,
  direction: -1 | 1
): HomeHeroSlide[] {
  const target = index + direction;
  if (
    index < 0 ||
    index >= slides.length ||
    target < 0 ||
    target >= slides.length
  ) {
    return slides;
  }
  const copy = [...slides];
  const [picked] = copy.splice(index, 1);
  copy.splice(target, 0, picked);
  return copy;
}

export function toggleHomeSlideActive(
  slides: HomeHeroSlide[],
  slideId: string
): HomeHeroSlide[] {
  return slides.map((s) =>
    s.id === slideId ? { ...s, active: s.active === false } : s
  );
}
