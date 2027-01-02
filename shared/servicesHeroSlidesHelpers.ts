export type ServicesHeroMediaType = "image" | "video";

export type ServicesHeroTransitionStyle = "crossfade" | "glide" | "zoom";

export interface ServicesHeroSlide {
  id: string;
  mediaType: ServicesHeroMediaType;
  src: string;
  poster?: string;
  title: string;
  caption?: string;
  isActive: boolean;
}

export interface ServicesHeroSlidesCmsPayload {
  autoRotateMs: number;
  transitionStyle: ServicesHeroTransitionStyle;
  overlayOpacity: number;
  slides: ServicesHeroSlide[];
  updatedAt?: string;
  updatedBy?: string;
}

export const SERVICES_HERO_SLIDES_UPDATED_EVENT = "innovista:services-hero-slides-updated";

export const SERVICES_HERO_MEDIA_PRESETS: Array<{
  label: string;
  mediaType: ServicesHeroMediaType;
  src: string;
  poster?: string;
  title: string;
  caption: string;
}> = [
  {
    label: "Architectural Showroom Film (Video)",
    mediaType: "video",
    src: "/assets/homeslider/showcase-architectural.mp4",
    poster: "/assets/furnish/furnish_interior_vignette_1796498690440.jpg",
    title: "Architectural Showroom & Installation",
    caption: "On-site laser measurement, custom fabrication, and white-glove commissioning.",
  },
  {
    label: "Signature Teal Lounge (Photo)",
    mediaType: "image",
    src: "/assets/furnish/hero_furnish_teal_sofa_1796498688500.jpg",
    title: "Bespoke Upholstery & Interior Care",
    caption: "Tailored fabrics, structural joinery restoration, and residential fit-outs.",
  },
  {
    label: "Interior Vignette Studio (Photo)",
    mediaType: "image",
    src: "/assets/furnish/furnish_interior_vignette_1796498690440.jpg",
    title: "Spatial Layout & 3D Consultation",
    caption: "End-to-end room planning for homes, hospitality, and commercial projects.",
  },
  {
    label: "Pedestal Dining Craft (Photo)",
    mediaType: "image",
    src: "/assets/furnish/furnish_pedestal_table_1796498689119.jpg",
    title: "Precision Joinery & Delivery",
    caption: "Made-to-measure timber and architectural metalwork installed on schedule.",
  },
  {
    label: "Irul Timber Chair (Photo)",
    mediaType: "image",
    src: "/assets/furnish/furnish_irul_chair_1796498690100.jpg",
    title: "Craftsmanship & Warranty Support",
    caption: "10-year structural care, spare parts, and scheduled maintenance visits.",
  },
];

export const DEFAULT_SERVICES_HERO_CMS: ServicesHeroSlidesCmsPayload = {
  autoRotateMs: 6500,
  transitionStyle: "crossfade",
  overlayOpacity: 0.62,
  slides: [
    {
      id: "srv-slide-showroom-lounge",
      mediaType: "image",
      src: "/assets/furnish/hero_furnish_teal_sofa_1796498688500.jpg",
      title: "Bespoke Interior & Joinery Services",
      caption: "Laser site measurement, 3D planning, custom fabrication, and white-glove setup.",
      isActive: true,
    },
    {
      id: "srv-slide-architectural-video",
      mediaType: "video",
      src: "/assets/homeslider/showcase-architectural.mp4",
      poster: "/assets/furnish/furnish_interior_vignette_1796498690440.jpg",
      title: "Architectural Showroom Motion",
      caption: "Live spatial choreography across custom doors, seating, lighting, and interiors.",
      isActive: true,
    },
    {
      id: "srv-slide-interior-vignette",
      mediaType: "image",
      src: "/assets/furnish/furnish_interior_vignette_1796498690440.jpg",
      title: "Residential & Commercial Fit-Outs",
      caption: "Dedicated project managers from specification drawings to final handover.",
      isActive: true,
    },
    {
      id: "srv-slide-pedestal-craft",
      mediaType: "image",
      src: "/assets/furnish/furnish_pedestal_table_1796498689119.jpg",
      title: "Restoration, Repair & Care Plans",
      caption: "Certified technicians for upholstery care, hardware servicing, and warranty claims.",
      isActive: true,
    },
  ],
};

export function isSafeServicesMediaSrc(raw: unknown): boolean {
  if (typeof raw !== "string") return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return true;
  if (/^https?:\/\//i.test(trimmed)) return true;
  return false;
}

export function clampServicesAutoRotateMs(value: unknown, fallback = 6500): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(20000, Math.max(2500, Math.round(n)));
}

export function clampServicesOverlayOpacity(value: unknown, fallback = 0.62): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.round(Math.min(0.88, Math.max(0.25, n)) * 100) / 100;
}

export function normalizeServicesHeroTransition(
  value: unknown,
  fallback: ServicesHeroTransitionStyle = "crossfade"
): ServicesHeroTransitionStyle {
  if (value === "crossfade" || value === "glide" || value === "zoom") {
    return value;
  }
  return fallback;
}

export function normalizeServicesHeroSlide(
  raw: unknown,
  index: number
): ServicesHeroSlide | null {
  if (!raw || typeof raw !== "object") return null;
  const rec = raw as Record<string, unknown>;
  const src = typeof rec.src === "string" ? rec.src.trim() : "";
  if (!isSafeServicesMediaSrc(src)) return null;

  const inferredVideo = /\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(src);
  const mediaType: ServicesHeroMediaType =
    rec.mediaType === "video" || (rec.mediaType !== "image" && inferredVideo)
      ? "video"
      : "image";

  const rawPoster = typeof rec.poster === "string" ? rec.poster.trim() : "";
  const poster = isSafeServicesMediaSrc(rawPoster) ? rawPoster : undefined;

  const rawId = typeof rec.id === "string" ? rec.id.trim() : "";
  const id = rawId || `srv-slide-${index + 1}`;
  const rawTitle = typeof rec.title === "string" ? rec.title.trim() : "";
  const title = rawTitle.slice(0, 120) || `Services Showcase ${index + 1}`;
  const rawCaption = typeof rec.caption === "string" ? rec.caption.trim() : "";
  const caption = rawCaption ? rawCaption.slice(0, 220) : undefined;

  return {
    id,
    mediaType,
    src,
    ...(poster ? { poster } : {}),
    title,
    ...(caption ? { caption } : {}),
    isActive: rec.isActive !== false,
  };
}

export function normalizeServicesHeroCms(
  raw: unknown,
  fallback: ServicesHeroSlidesCmsPayload = DEFAULT_SERVICES_HERO_CMS
): ServicesHeroSlidesCmsPayload {
  const rec = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const rawSlides = Array.isArray(rec.slides) ? rec.slides : null;

  let slides: ServicesHeroSlide[];
  if (rawSlides) {
    const seen = new Set<string>();
    slides = rawSlides
      .map((item, idx) => normalizeServicesHeroSlide(item, idx))
      .filter((item): item is ServicesHeroSlide => Boolean(item))
      .map((item, idx) => {
        let uniqueId = item.id;
        if (seen.has(uniqueId)) {
          uniqueId = `${item.id}-${idx + 1}`;
        }
        seen.add(uniqueId);
        return uniqueId === item.id ? item : { ...item, id: uniqueId };
      })
      .slice(0, 24);
  } else {
    slides = fallback.slides.map((s) => ({ ...s }));
  }

  return {
    autoRotateMs: clampServicesAutoRotateMs(rec.autoRotateMs, fallback.autoRotateMs),
    transitionStyle: normalizeServicesHeroTransition(
      rec.transitionStyle,
      fallback.transitionStyle
    ),
    overlayOpacity: clampServicesOverlayOpacity(rec.overlayOpacity, fallback.overlayOpacity),
    slides: slides.length > 0 ? slides : fallback.slides.map((s) => ({ ...s })),
    updatedAt: typeof rec.updatedAt === "string" ? rec.updatedAt : fallback.updatedAt,
    updatedBy: typeof rec.updatedBy === "string" ? rec.updatedBy : fallback.updatedBy,
  };
}

export function getActiveServicesHeroSlides(
  cms: ServicesHeroSlidesCmsPayload
): ServicesHeroSlide[] {
  return cms.slides.filter((slide) => slide.isActive !== false);
}

export function createBlankServicesHeroSlide(
  mediaType: ServicesHeroMediaType = "image"
): ServicesHeroSlide {
  const id = `srv-slide-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  if (mediaType === "video") {
    return {
      id,
      mediaType: "video",
      src: "/assets/homeslider/showcase-architectural.mp4",
      poster: "/assets/furnish/furnish_interior_vignette_1796498690440.jpg",
      title: "New Video Showcase",
      caption: "Upload an MP4/WebM clip or paste a hosted video URL.",
      isActive: true,
    };
  }
  return {
    id,
    mediaType: "image",
    src: "/assets/furnish/furnish_interior_vignette_1796498690440.jpg",
    title: "New Photo Showcase",
    caption: "Upload a showroom photo or paste an image URL.",
    isActive: true,
  };
}

export function reorderServicesHeroSlides(
  slides: ServicesHeroSlide[],
  fromIndex: number,
  toIndex: number
): ServicesHeroSlide[] {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= slides.length ||
    toIndex >= slides.length ||
    fromIndex === toIndex
  ) {
    return slides;
  }
  const next = [...slides];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

export function resolveSlideStepIndex(
  currentIndex: number,
  delta: number,
  total: number
): number {
  if (total <= 0) return 0;
  return (((currentIndex + delta) % total) + total) % total;
}
