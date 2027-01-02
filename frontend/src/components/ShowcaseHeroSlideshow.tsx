import {
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
  type TouchEvent as ReactTouchEvent,
} from "react";
import { Link } from "react-router-dom";
import { LeftOutlined, RightOutlined } from "@ant-design/icons";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import AxiosConfig from "../Context/AxiosConfig";
import { useAuth } from "../Context/AuthContext";
import { isOperatorRole } from "../../../shared/roleHelpers";
import {
  DEFAULT_SLIDESHOW_SPEED_MS,
  clampSlideshowSpeedMs,
  getNextSlideIndex,
  getPrevSlideIndex,
  type HeroSlide,
} from "../../../shared/aboutContentHelpers";
import { detectHorizontalSwipe } from "../utils/touchGestureHelpers";
import {
  DEFAULT_HERO_THEME,
  buildHeroBackgroundCss,
  buildHeroImageMaskCss,
  getHeroBackdropBaseColor,
  normalizeHeroTheme,
  pickReadableTextColor,
  type HeroThemeConfig,
  type PageHeroThemeKey,
} from "../../../shared/heroThemeHelpers";

interface ShowcaseHeroSlideshowProps {
  slides: HeroSlide[];
  slideshowSpeedMs?: number;
  ariaLabel: string;
  eyebrowText?: string;
  hideSubheadline?: boolean;
  backLink?: { label: string; to: string };
  adminManageTo?: string;
  adminManageLabel?: string;
  heroTheme?: HeroThemeConfig;
  pageKey?: PageHeroThemeKey;
}

export default function ShowcaseHeroSlideshow({
  slides,
  slideshowSpeedMs,
  ariaLabel,
  hideSubheadline = true,
  backLink,
  adminManageTo,
  adminManageLabel = "Manage Slideshow",
  heroTheme,
  pageKey,
}: ShowcaseHeroSlideshowProps) {
  const { user } = useAuth();
  const activeSlides = slides && slides.length > 0 ? slides : [];
  const speedMs = clampSlideshowSpeedMs(
    slideshowSpeedMs ?? DEFAULT_SLIDESHOW_SPEED_MS
  );

  const [fetchedTheme, setFetchedTheme] = useState<HeroThemeConfig | undefined>(
    undefined
  );

  useEffect(() => {
    if (!pageKey || heroTheme) return;
    let active = true;
    AxiosConfig.get("/api/hero-themes")
      .then((res) => {
        if (!active) return;
        const candidate = res.data?.pageThemes?.[pageKey];
        if (candidate) {
          setFetchedTheme(normalizeHeroTheme(candidate, DEFAULT_HERO_THEME));
        }
      })
      .catch(() => {
        // Keep default Ocean theme on network error
      });
    return () => {
      active = false;
    };
  }, [pageKey, heroTheme]);

  const theme = useMemo(
    () => normalizeHeroTheme(heroTheme ?? fetchedTheme, DEFAULT_HERO_THEME),
    [heroTheme, fetchedTheme]
  );
  const backgroundCss = useMemo(() => buildHeroBackgroundCss(theme), [theme]);
  const maskCss = useMemo(() => buildHeroImageMaskCss(theme), [theme]);
  const isLightBackdrop = useMemo(
    () => pickReadableTextColor(getHeroBackdropBaseColor(theme)) === "#0F172A",
    [theme]
  );

  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const touchStartRef = useRef<{ x: number; y: number; t: number } | null>(null);

  const safeIndex =
    activeSlides.length === 0 || currentIndex >= activeSlides.length
      ? 0
      : currentIndex;
  const currentSlide = activeSlides[safeIndex];

  const firstSlideId = activeSlides[0]?.id;
  useEffect(() => {
    setCurrentIndex(0);
  }, [activeSlides.length, firstSlideId]);

  const handleNext = useCallback(() => {
    setCurrentIndex((prev) => getNextSlideIndex(prev, activeSlides.length));
  }, [activeSlides.length]);

  const handlePrev = useCallback(() => {
    setCurrentIndex((prev) => getPrevSlideIndex(prev, activeSlides.length));
  }, [activeSlides.length]);

  useEffect(() => {
    if (activeSlides.length <= 1 || isPaused) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    const timer = window.setInterval(() => {
      setCurrentIndex((prev) => getNextSlideIndex(prev, activeSlides.length));
    }, speedMs);

    return () => window.clearInterval(timer);
  }, [activeSlides.length, isPaused, speedMs]);

  if (!currentSlide) return null;

  const handleTouchStart = (e: ReactTouchEvent<HTMLElement>) => {
    const touch = e.changedTouches[0];
    if (!touch) return;
    touchStartRef.current = { x: touch.clientX, y: touch.clientY, t: Date.now() };
  };

  const handleTouchEnd = (e: ReactTouchEvent<HTMLElement>) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    const touch = e.changedTouches[0];
    if (!start || !touch || activeSlides.length <= 1) return;
    const dir = detectHorizontalSwipe(
      start.x,
      start.y,
      touch.clientX,
      touch.clientY,
      Date.now() - start.t
    );
    if (dir === "left") handleNext();
    else if (dir === "right") handlePrev();
  };

  return (
    <MotionConfig reducedMotion="user">
      <section
        aria-label={ariaLabel}
        aria-roledescription="carousel"
        data-speed-ms={speedMs}
        data-hero-mode={theme.mode}
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
        onFocusCapture={() => setIsPaused(true)}
        onBlurCapture={() => setIsPaused(false)}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        style={{ background: backgroundCss }}
        className="relative w-full overflow-hidden pt-8 sm:pt-11 pb-0 touch-pan-y transition-[background] duration-300"
      >
        {/* Top Utility Strip (Back link on Category pages / Admin Quick Edit) */}
        {(backLink || (isOperatorRole(user?.role) && adminManageTo)) && (
          <div className="relative z-30 w-full max-w-[1640px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 flex items-center justify-between gap-3 mb-2">
            <div>
              {backLink && (
                <Link
                  to={backLink.to}
                  className={`inline-flex items-center gap-1.5 rounded-none px-3.5 py-2 text-[11px] font-extrabold uppercase tracking-[0.12em] border transition-colors whitespace-nowrap no-underline ${
                    isLightBackdrop
                      ? "bg-white text-neutral-950 border-neutral-900 hover:bg-neutral-950 hover:text-white"
                      : "bg-white/95 text-neutral-950 border-white hover:bg-neutral-950 hover:text-white"
                  }`}
                >
                  <LeftOutlined className="text-[10px]" />
                  <span>{backLink.label}</span>
                </Link>
              )}
            </div>

            {isOperatorRole(user?.role) && adminManageTo && (
              <Link
                to={adminManageTo}
                className="inline-flex items-center gap-1.5 rounded-none bg-white hover:bg-neutral-950 hover:text-white text-neutral-950 px-3.5 py-2 text-[11px] font-extrabold uppercase tracking-[0.12em] border border-neutral-900 transition-colors whitespace-nowrap no-underline"
              >
                {adminManageLabel} ({(speedMs / 1000).toFixed(1)}s)
              </Link>
            )}
          </div>
        )}

        {/* Centered Dynamic Slide Headline */}
        <div
          className={`relative z-10 max-w-4xl mx-auto px-4 sm:px-6 text-center flex flex-col justify-center ${
            hideSubheadline
              ? "min-h-[76px] sm:min-h-[96px]"
              : "min-h-[110px] sm:min-h-[132px]"
          }`}
        >
          <AnimatePresence mode="wait">
            <motion.div
              key={currentSlide.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
            >
              <h1
                style={{
                  fontFamily: "'Plus Jakarta Sans', sans-serif",
                  textWrap: "balance",
                  color: theme.headlineColor,
                }}
                className="text-2xl sm:text-4xl lg:text-[44px] font-extrabold uppercase tracking-[0.04em] leading-[1.12]"
              >
                {currentSlide.headline}
              </h1>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Edge-to-Edge Crossfade + Subtle Zoom Motion Stage */}
        <div className="relative z-0 -mt-2 sm:-mt-4 w-full h-[260px] sm:h-[360px] lg:h-[440px]">
          {activeSlides.map((slide, idx) => {
            const isCurrent = idx === safeIndex;
            return (
              <motion.img
                key={slide.id}
                src={slide.image}
                alt={slide.headline}
                referrerPolicy="no-referrer"
                aria-hidden={!isCurrent}
                initial={false}
                animate={{
                  opacity: isCurrent ? 1 : 0,
                  scale: isCurrent ? 1 : 1.045,
                }}
                transition={{
                  opacity: { duration: 0.7, ease: [0.16, 1, 0.3, 1] },
                  scale: { duration: Math.max(2, speedMs / 1000), ease: "easeOut" },
                }}
                style={{
                  maskImage: maskCss === "none" ? undefined : maskCss,
                  WebkitMaskImage: maskCss === "none" ? undefined : maskCss,
                }}
                className={`absolute inset-0 w-full h-full object-cover object-center select-none pointer-events-none ${
                  isCurrent ? "z-10" : "z-0"
                }`}
              />
            );
          })}

          {activeSlides.length > 1 && (
            <>
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Previous slide"
                className="absolute left-3 sm:left-6 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-none bg-white/95 hover:bg-neutral-950 hover:text-white text-neutral-950 border border-neutral-900 flex items-center justify-center cursor-pointer transition-colors"
              >
                <LeftOutlined className="text-xs" />
              </button>
              <button
                type="button"
                onClick={handleNext}
                aria-label="Next slide"
                className="absolute right-3 sm:right-6 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-none bg-white/95 hover:bg-neutral-950 hover:text-white text-neutral-950 border border-neutral-900 flex items-center justify-center cursor-pointer transition-colors"
              >
                <RightOutlined className="text-xs" />
              </button>

              <div className="absolute bottom-5 sm:bottom-7 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-2">
                <div
                  role="tablist"
                  aria-label={`${ariaLabel} slide selector`}
                  className="flex items-center gap-2 px-3 py-1.5 rounded-none bg-white/90 border border-neutral-200"
                >
                  {activeSlides.map((slide, idx) => {
                    const isActive = idx === safeIndex;
                    return (
                      <button
                        key={slide.id}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        aria-label={`Slide ${idx + 1}: ${slide.headline}`}
                        onClick={() => setCurrentIndex(idx)}
                        className={`h-1.5 rounded-none transition-all cursor-pointer ${
                          isActive
                            ? "w-7 bg-neutral-950"
                            : "w-2 bg-neutral-400 hover:bg-neutral-700"
                        }`}
                      />
                    );
                  })}
                </div>

                {!isPaused && (
                  <div className="w-24 h-0.5 rounded-none bg-slate-900/10 overflow-hidden">
                    <motion.div
                      key={`${safeIndex}-${speedMs}`}
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: 1 }}
                      transition={{ duration: speedMs / 1000, ease: "linear" }}
                      style={{
                        transformOrigin: "left",
                        backgroundColor: theme.accentColor,
                      }}
                      className="h-full w-full"
                    />
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </section>
    </MotionConfig>
  );
}

