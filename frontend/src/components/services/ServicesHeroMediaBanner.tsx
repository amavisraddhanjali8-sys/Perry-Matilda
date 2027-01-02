import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type TouchEvent as ReactTouchEvent,
} from "react";
import { AnimatePresence, MotionConfig, motion, useReducedMotion, type Variants } from "framer-motion";
import { SlidersHorizontal } from "lucide-react";
import AxiosConfig from "../../Context/AxiosConfig";
import { useAuth } from "../../Context/AuthContext";
import { isOperatorRole } from "../../../../shared/roleHelpers";
import { detectHorizontalSwipe } from "../../utils/touchGestureHelpers";
import {
  DEFAULT_SERVICES_HERO_CMS,
  SERVICES_HERO_SLIDES_UPDATED_EVENT,
  getActiveServicesHeroSlides,
  normalizeServicesHeroCms,
  resolveSlideStepIndex,
  type ServicesHeroSlidesCmsPayload,
  type ServicesHeroTransitionStyle,
} from "../../../../shared/servicesHeroSlidesHelpers";
import ServicesHeroSlideshowModal from "./ServicesHeroSlideshowModal";

interface ServicesHeroMediaBannerProps {
  children: ReactNode;
}

function buildHeroVariants(
  style: ServicesHeroTransitionStyle,
  reducedMotion: boolean
): Variants {
  if (reducedMotion || style === "crossfade") {
    return {
      enter: { opacity: 0 },
      center: { opacity: 1, transition: { duration: 0.65, ease: [0.16, 1, 0.3, 1] } },
      exit: { opacity: 0, transition: { duration: 0.45, ease: [0.4, 0, 0.2, 1] } },
    };
  }
  if (style === "glide") {
    return {
      enter: (dir: number) => ({ opacity: 0, x: dir >= 0 ? 56 : -56 }),
      center: { opacity: 1, x: 0, transition: { duration: 0.55, ease: [0.16, 1, 0.3, 1] } },
      exit: (dir: number) => ({
        opacity: 0,
        x: dir >= 0 ? -48 : 48,
        transition: { duration: 0.4, ease: [0.4, 0, 0.2, 1] },
      }),
    };
  }
  return {
    enter: { opacity: 0, scale: 1.07 },
    center: {
      opacity: 1,
      scale: 1,
      transition: { duration: 0.72, ease: [0.16, 1, 0.3, 1] },
    },
    exit: {
      opacity: 0,
      scale: 0.98,
      transition: { duration: 0.42, ease: [0.4, 0, 0.2, 1] },
    },
  };
}

export default function ServicesHeroMediaBanner({
  children,
}: ServicesHeroMediaBannerProps) {
  const { user } = useAuth();
  const canManage = isOperatorRole(user?.role);
  const prefersReducedMotion = Boolean(useReducedMotion());

  const [cms, setCms] = useState<ServicesHeroSlidesCmsPayload>(DEFAULT_SERVICES_HERO_CMS);
  const [activeIndex, setActiveIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const [isHoverPaused, setIsHoverPaused] = useState(false);
  const [videoFailedIds, setVideoFailedIds] = useState<Record<string, boolean>>({});
  const [editorOpen, setEditorOpen] = useState(false);

  const touchStartRef = useRef<{ x: number; y: number; t: number } | null>(null);

  const fetchSlides = useCallback(async () => {
    try {
      const res = await AxiosConfig.get("/api/services-hero-slides");
      const payload = res.data?.data ?? res.data;
      setCms(normalizeServicesHeroCms(payload, DEFAULT_SERVICES_HERO_CMS));
    } catch {
      // Keep defaults seamlessly on network failure
    }
  }, []);

  useEffect(() => {
    void fetchSlides();
    const onUpdated = () => {
      void fetchSlides();
    };
    window.addEventListener(SERVICES_HERO_SLIDES_UPDATED_EVENT, onUpdated);
    return () => window.removeEventListener(SERVICES_HERO_SLIDES_UPDATED_EVENT, onUpdated);
  }, [fetchSlides]);

  const activeSlides = useMemo(() => {
    const visible = getActiveServicesHeroSlides(cms);
    return visible.length > 0 ? visible : DEFAULT_SERVICES_HERO_CMS.slides;
  }, [cms]);

  const total = activeSlides.length;
  const safeIndex = total > 0 ? activeIndex % total : 0;
  const currentSlide = activeSlides[safeIndex] || activeSlides[0];
  const isPaused = isHoverPaused || editorOpen || prefersReducedMotion;

  const goNext = useCallback(() => {
    if (total <= 1) return;
    setDirection(1);
    setActiveIndex((prev) => resolveSlideStepIndex(prev, 1, total));
  }, [total]);

  const goPrev = useCallback(() => {
    if (total <= 1) return;
    setDirection(-1);
    setActiveIndex((prev) => resolveSlideStepIndex(prev, -1, total));
  }, [total]);

  useEffect(() => {
    if (total <= 1 || isPaused) return;
    const timer = window.setInterval(() => {
      setDirection(1);
      setActiveIndex((prev) => resolveSlideStepIndex(prev, 1, total));
    }, cms.autoRotateMs);
    return () => window.clearInterval(timer);
  }, [total, isPaused, cms.autoRotateMs]);

  const variants = useMemo(
    () => buildHeroVariants(cms.transitionStyle, prefersReducedMotion),
    [cms.transitionStyle, prefersReducedMotion]
  );

  const handleTouchStart = (e: ReactTouchEvent<HTMLElement>) => {
    const t = e.changedTouches[0];
    if (!t) return;
    touchStartRef.current = { x: t.clientX, y: t.clientY, t: Date.now() };
  };

  const handleTouchEnd = (e: ReactTouchEvent<HTMLElement>) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    const t = e.changedTouches[0];
    if (!start || !t || total <= 1) return;
    const dir = detectHorizontalSwipe(
      start.x,
      start.y,
      t.clientX,
      t.clientY,
      Date.now() - start.t
    );
    if (dir === "left") goNext();
    else if (dir === "right") goPrev();
  };

  const isCurrentVideo =
    currentSlide?.mediaType === "video" &&
    !videoFailedIds[currentSlide.id] &&
    !prefersReducedMotion;
  const mediaOpacity = Math.max(0.12, Math.min(0.24, (1 - cms.overlayOpacity) * 0.45));

  return (
    <MotionConfig reducedMotion="user">
      <section
        aria-label="Services Centre Hero Slideshow"
        aria-roledescription="carousel"
        data-testid="services-hero-slideshow"
        onMouseEnter={() => setIsHoverPaused(true)}
        onMouseLeave={() => setIsHoverPaused(false)}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="relative w-full overflow-visible bg-neutral-950 text-white border-b border-neutral-800 min-h-[300px] sm:min-h-[340px] lg:min-h-[370px] flex flex-col justify-between z-20"
      >
        {/* Full-Bleed Reduced-Opacity Animated Background Media Stage (Images + Videos) */}
        <div
          className="absolute inset-0 z-0 overflow-hidden bg-neutral-950"
          data-media-opacity={mediaOpacity.toFixed(2)}
        >
          <div className="absolute inset-0" style={{ opacity: mediaOpacity }}>
            <AnimatePresence initial={false} custom={direction} mode="sync">
              {currentSlide && (
                <motion.div
                  key={currentSlide.id}
                  custom={direction}
                  variants={variants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  className="absolute inset-0"
                >
                  {isCurrentVideo ? (
                    <video
                      key={currentSlide.src}
                      src={currentSlide.src}
                      poster={currentSlide.poster}
                      autoPlay
                      muted
                      loop
                      playsInline
                      preload="auto"
                      onError={() =>
                        setVideoFailedIds((prev) => ({ ...prev, [currentSlide.id]: true }))
                      }
                      className="w-full h-full object-cover object-center"
                    />
                  ) : (
                    <motion.img
                      src={
                        currentSlide.mediaType === "video" && currentSlide.poster
                          ? currentSlide.poster
                          : currentSlide.src
                      }
                      alt={currentSlide.title}
                      referrerPolicy="no-referrer"
                      initial={prefersReducedMotion ? false : { scale: 1.06 }}
                      animate={prefersReducedMotion ? undefined : { scale: 1.0 }}
                      transition={{
                        duration: Math.max(4, cms.autoRotateMs / 1000),
                        ease: "easeOut",
                      }}
                      className="w-full h-full object-cover object-center select-none"
                    />
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Subtle Editorial Contrast Gradient */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-neutral-950/75 via-neutral-950/45 to-neutral-950/35"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-neutral-950/70 via-transparent to-neutral-950/25"
          />
        </div>

        {/* Foreground Content Layer */}
        <div className="relative z-10 w-full max-w-[1720px] mx-auto px-4 sm:px-6 md:px-8 lg:px-10 xl:px-12 py-10 sm:py-12 lg:py-14 flex-1 flex flex-col justify-center gap-6">
          {/* Top-right Admin Slideshow Studio Trigger */}
          {canManage && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setEditorOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-none bg-white/95 hover:bg-neutral-950 hover:text-white text-neutral-950 border border-white text-[11px] font-extrabold uppercase tracking-[0.14em] cursor-pointer transition-colors"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Manage Slides ({cms.slides.length})</span>
              </button>
            </div>
          )}

          {/* Foreground Services Controls */}
          <div className="max-w-3xl">{children}</div>
        </div>

        {canManage && (
          <ServicesHeroSlideshowModal
            open={editorOpen}
            initialCms={cms}
            onClose={() => setEditorOpen(false)}
            onSaved={(updated) => {
              setCms(updated);
              setActiveIndex(0);
              setVideoFailedIds({});
            }}
          />
        )}
      </section>
    </MotionConfig>
  );
}
