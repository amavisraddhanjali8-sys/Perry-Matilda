import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type TouchEvent as ReactTouchEvent,
} from "react";
import { Link } from "react-router-dom";
import {
  FiArrowRight,
  FiCheck,
  FiChevronLeft,
  FiChevronRight,
  FiExternalLink,
  FiPlus,
  FiRotateCw,
  FiShoppingBag,
  FiSliders,
  FiX,
} from "react-icons/fi";
import AxiosConfig from "../../Context/AxiosConfig";
import { useAuth } from "../../Context/AuthContext";
import { useFurniture } from "../../Context/useFurniture";
import { detectHorizontalSwipe } from "../../utils/touchGestureHelpers";
import {
  DEFAULT_HERO_THEME,
  buildHeroBackgroundCss,
  clampPercent,
  normalizeHeroTheme,
  pickReadableTextColor,
} from "../../../../shared/heroThemeHelpers";
import {
  DEFAULT_HOME_EYEBROW,
  DEFAULT_HOME_SLIDESHOW_CMS,
  normalizeHomeSlideshowCms,
  parseVideoEmbedUrl,
  type HomeHeroHotspot,
  type HomeSlideshowCmsPayload,
} from "../../../../shared/homeSlideshowHelpers";
import { isOperatorRole } from "../../../../shared/roleHelpers";

export default function FurnishHero() {
  const { user } = useAuth();
  const { products, addToCart, open360View } = useFurniture();

  const [cms, setCms] = useState<HomeSlideshowCmsPayload>(
    DEFAULT_HOME_SLIDESHOW_CMS
  );
  const [activeSlideIdx, setActiveSlideIdx] = useState(0);
  const [activeHotspotId, setActiveHotspotId] = useState<string | null>(
    DEFAULT_HOME_SLIDESHOW_CMS.slides[0]?.hotspots?.[0]?.id || null
  );
  const [addedItemId, setAddedItemId] = useState<string | null>(null);
  const [isPaused, setIsPaused] = useState(false);

  const touchStartRef = useRef<{ x: number; y: number; t: number } | null>(null);

  useEffect(() => {
    let mounted = true;
    AxiosConfig.get<{ data?: Partial<HomeSlideshowCmsPayload> }>(
      "/api/home-slideshow"
    )
      .then((res) => {
        if (!mounted || !res.data?.data) return;
        const normalized = normalizeHomeSlideshowCms(res.data.data);
        setCms(normalized);
        const firstVisible =
          normalized.slides.find((s) => s.active !== false) ||
          normalized.slides[0];
        setActiveSlideIdx(0);
        setActiveHotspotId(firstVisible?.hotspots?.[0]?.id || null);
      })
      .catch(() => {
        // Fallback to DEFAULT_HOME_SLIDESHOW_CMS seamlessly
      });
    return () => {
      mounted = false;
    };
  }, []);

  const visibleSlides = useMemo(() => {
    const activeOnes = cms.slides.filter((s) => s.active !== false);
    return activeOnes.length > 0 ? activeOnes : cms.slides;
  }, [cms.slides]);

  const safeSlideIdx =
    visibleSlides.length > 0 ? activeSlideIdx % visibleSlides.length : 0;
  const currentSlide = visibleSlides[safeSlideIdx] || visibleSlides[0];

  // Auto-advance slides when more than 1 slide exists and user isn't hovering or inspecting a hotspot
  useEffect(() => {
    if (visibleSlides.length <= 1 || isPaused) return undefined;
    const speed = Math.max(2000, cms.slideshowSpeedMs || 8000);
    const timer = window.setInterval(() => {
      setActiveSlideIdx((prev) => {
        const nextIdx = (prev + 1) % visibleSlides.length;
        const nextSlide = visibleSlides[nextIdx];
        setActiveHotspotId(nextSlide?.hotspots?.[0]?.id || null);
        return nextIdx;
      });
    }, speed);
    return () => window.clearInterval(timer);
  }, [visibleSlides, cms.slideshowSpeedMs, isPaused]);

  const goToSlide = (nextIdx: number) => {
    if (visibleSlides.length === 0) return;
    const wrapped =
      ((nextIdx % visibleSlides.length) + visibleSlides.length) %
      visibleSlides.length;
    setActiveSlideIdx(wrapped);
    const targetSlide = visibleSlides[wrapped];
    setActiveHotspotId(targetSlide?.hotspots?.[0]?.id || null);
  };

  const handleTouchStart = (e: ReactTouchEvent<HTMLElement>) => {
    const t = e.changedTouches[0];
    if (t) touchStartRef.current = { x: t.clientX, y: t.clientY, t: Date.now() };
  };

  const handleTouchEnd = (e: ReactTouchEvent<HTMLElement>) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    const t = e.changedTouches[0];
    if (!start || !t || visibleSlides.length <= 1) return;
    const dir = detectHorizontalSwipe(
      start.x,
      start.y,
      t.clientX,
      t.clientY,
      Date.now() - start.t
    );
    if (dir === "left") goToSlide(safeSlideIdx + 1);
    else if (dir === "right") goToSlide(safeSlideIdx - 1);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (visibleSlides.length <= 1) return;
    if (e.key === "ArrowRight") {
      e.preventDefault();
      goToSlide(safeSlideIdx + 1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      goToSlide(safeSlideIdx - 1);
    }
  };

  const handleAddHotspotToCart = (spot: HomeHeroHotspot) => {
    const matched = products.find((p) => p.id === spot.productId);
    if (!matched) return;
    addToCart(matched, 1, matched.colors[0]?.name);
    setAddedItemId(spot.id);
    window.setTimeout(() => setAddedItemId(null), 1800);
  };

  const theme = useMemo(
    () => normalizeHeroTheme(cms.heroTheme, DEFAULT_HERO_THEME),
    [cms.heroTheme]
  );

  const eyebrowText =
    currentSlide?.eyebrow !== undefined
      ? currentSlide.eyebrow
      : DEFAULT_HOME_EYEBROW;
  const eyebrowColor =
    currentSlide?.eyebrowColor || theme.eyebrowColor || "#67E8F9";
  const headlineColor =
    currentSlide?.headlineColor || theme.headlineColor || "#FFFFFF";
  const descriptionColor =
    currentSlide?.descriptionColor || theme.subheadlineColor || "#E0F2FE";
  const accentColor = theme.accentColor || "#06B6D4";
  const accentTextColor = pickReadableTextColor(accentColor);
  const scrimAlpha = clampPercent(theme.scrimOpacity, 38, 0, 90) / 100;
  const overlayCss =
    cms.heroOverlayEnabled !== false ? buildHeroBackgroundCss(theme) : undefined;

  const canEditSlideshow = isOperatorRole(user?.role);

  return (
    <section
      aria-label="Featured showroom hero slideshow"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="relative w-full h-[540px] sm:h-[620px] lg:h-[690px] xl:h-[750px] overflow-hidden rounded-none bg-slate-950 text-white select-none focus:outline-none"
    >
      {/* Full-bleed Edge-to-Edge Slides Stack */}
      {visibleSlides.map((slide, idx) => {
        const isCurrent = idx === safeSlideIdx;
        const embedUrl =
          slide.mediaType === "video" ? parseVideoEmbedUrl(slide.mediaUrl) : null;

        return (
          <div
            key={slide.id}
            aria-hidden={!isCurrent}
            className={`absolute inset-0 w-full h-full rounded-none transition-opacity duration-700 ease-out ${
              isCurrent
                ? "opacity-100 z-0 pointer-events-auto"
                : "opacity-0 z-0 pointer-events-none"
            }`}
          >
            {slide.mediaType === "video" ? (
              embedUrl ? (
                <iframe
                  src={embedUrl}
                  title={slide.headline}
                  allow="autoplay; encrypted-media; picture-in-picture"
                  className="w-full h-full border-0 rounded-none pointer-events-none scale-[1.06]"
                />
              ) : (
                <video
                  src={slide.mediaUrl}
                  poster={slide.posterUrl}
                  autoPlay={isCurrent}
                  muted
                  loop
                  playsInline
                  className="w-full h-full object-cover object-center rounded-none block"
                />
              )
            ) : (
              <img
                src={slide.mediaUrl}
                alt={slide.headline}
                referrerPolicy="no-referrer"
                className={`w-full h-full object-cover object-center rounded-none block transition-transform duration-[7000ms] ease-out ${
                  isCurrent ? "scale-[1.02]" : "scale-100"
                }`}
              />
            )}
          </div>
        );
      })}

      {/* Theme Tint + Contrast Readability Scrim (keeps full-bleed furniture vivid) */}
      {overlayCss && (
        <div
          aria-hidden="true"
          style={{ background: overlayCss, opacity: 0.3 }}
          className="absolute inset-0 pointer-events-none z-10 mix-blend-multiply"
        />
      )}
      <div
        aria-hidden="true"
        style={{
          background: `linear-gradient(95deg, rgba(6, 22, 32, ${Math.min(
            0.88,
            scrimAlpha + 0.28
          ).toFixed(2)}) 0%, rgba(6, 22, 32, ${(scrimAlpha * 0.72).toFixed(
            2
          )}) 45%, rgba(6, 22, 32, ${(scrimAlpha * 0.35).toFixed(
            2
          )}) 100%), linear-gradient(180deg, rgba(6, 22, 32, ${(
            scrimAlpha * 0.45
          ).toFixed(2)}) 0%, transparent 45%, rgba(6, 22, 32, ${Math.min(
            0.82,
            scrimAlpha + 0.16
          ).toFixed(2)}) 100%)`,
        }}
        className="absolute inset-0 pointer-events-none z-10"
      />

      {/* Click empty stage backdrop to dismiss an open hotspot card */}
      {activeHotspotId && (
        <div
          aria-hidden="true"
          onClick={() => setActiveHotspotId(null)}
          className="absolute inset-0 z-10"
        />
      )}

      {/* Operator Quick-Edit Shortcut (Admin, Product Manager, Catalogue Manager, Staff) */}
      {canEditSlideshow && (
        <div className="absolute top-4 right-4 sm:top-6 sm:right-6 z-30">
          <Link
            to="/admin-home?tab=slideshow"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-950/75 hover:bg-slate-950/95 backdrop-blur-md border border-white/25 text-xs font-semibold text-white no-underline shadow-lg transition-all"
          >
            <FiSliders className="text-cyan-300" />
            <span>Edit Slides, + Pins &amp; Colors</span>
          </Link>
        </div>
      )}

      {/* Hero Editorial Overlay Copy (Top-Left / Left Anchor) */}
      {currentSlide && (
        <div className="relative z-20 h-full w-full max-w-[1720px] mx-auto px-4 sm:px-6 md:px-8 lg:px-10 xl:px-12 pt-8 sm:pt-12 pb-16 sm:pb-20 flex flex-col justify-between pointer-events-none">
          <div className="max-w-xl pointer-events-auto">
            {eyebrowText && (
              <span
                style={{ color: eyebrowColor }}
                className="inline-block text-[11px] sm:text-xs font-bold tracking-[0.2em] uppercase mb-2.5 drop-shadow-sm"
              >
                {eyebrowText}
              </span>
            )}
            <h1
              style={{ color: headlineColor }}
              className="text-2xl sm:text-4xl md:text-5xl lg:text-[54px] font-extrabold tracking-tight leading-[1.08] text-balance drop-shadow-[0_2px_12px_rgba(0,0,0,0.45)]"
            >
              {currentSlide.headline}
            </h1>
            <p
              style={{ color: descriptionColor }}
              className="mt-3 sm:mt-4 text-sm sm:text-base max-w-lg leading-relaxed font-normal drop-shadow-[0_1px_6px_rgba(0,0,0,0.45)]"
            >
              {currentSlide.description}
            </p>

            {/* Primary & Secondary Action Buttons */}
            <div className="mt-5 sm:mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  const firstHotspotProduct = currentSlide.hotspots?.[0]?.productId;
                  const targetProduct =
                    products.find((p) => p.id === firstHotspotProduct) || products[0];
                  if (targetProduct) open360View(targetProduct);
                }}
                style={{ backgroundColor: accentColor, color: accentTextColor }}
                className="px-4 py-2.5 sm:px-5 sm:py-3 rounded-lg text-xs sm:text-sm font-bold shadow-lg hover:brightness-110 transition-all flex items-center gap-2 cursor-pointer"
              >
                <FiRotateCw className="text-sm animate-spin-slow" />
                <span>Experience 360° Showroom</span>
              </button>

              <Link
                to={cms.secondaryButtonPath || "/products"}
                className="px-4 py-2.5 sm:px-5 sm:py-3 rounded-lg bg-white/15 hover:bg-white/25 backdrop-blur-md border border-white/30 text-white text-xs sm:text-sm font-semibold no-underline transition-all inline-flex items-center gap-2"
              >
                <span>{cms.secondaryButtonLabel || "Explore Catalogue"}</span>
                <FiArrowRight className="text-xs" />
              </Link>
            </div>
          </div>

          {/* Bottom Controls Bar: Slide Progress Indicators + Count + Hotspot Hint */}
          <div className="flex flex-wrap items-end justify-between gap-4 pointer-events-auto">
            {visibleSlides.length > 1 ? (
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5">
                  {visibleSlides.map((slide, idx) => {
                    const active = idx === safeSlideIdx;
                    return (
                      <button
                        key={slide.id}
                        type="button"
                        onClick={() => goToSlide(idx)}
                        aria-label={`Go to slide ${idx + 1}: ${slide.headline}`}
                        className={`h-1.5 rounded-full transition-all cursor-pointer ${
                          active
                            ? "w-10 bg-white shadow-sm"
                            : "w-4 bg-white/40 hover:bg-white/75"
                        }`}
                      />
                    );
                  })}
                </div>
                <span className="text-xs font-semibold text-white/85 tabular-nums tracking-wider">
                  {safeSlideIdx + 1} / {visibleSlides.length}
                </span>
              </div>
            ) : (
              <div />
            )}

            {(currentSlide.hotspots?.length || 0) > 0 && (
              <div className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-black/40 backdrop-blur-md border border-white/15 text-[11px] font-medium text-white/90">
                <span
                  style={{ backgroundColor: accentColor }}
                  className="w-4 h-4 rounded-full inline-flex items-center justify-center text-[10px]"
                >
                  <FiPlus style={{ color: accentTextColor }} />
                </span>
                <span>
                  Click any + pin to inspect &amp; shop items in this scene
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Interactive '+' Catalogue Hotspots Placed Directly Over Full-Bleed Scene */}
      {currentSlide?.hotspots?.map((spot) => {
        const isOpen = activeHotspotId === spot.id;
        const matchedFurniture = products.find((p) => p.id === spot.productId);
        const displayTitle = matchedFurniture?.name || spot.title;
        const displayPrice =
          matchedFurniture?.price !== undefined
            ? matchedFurniture.price
            : spot.price;
        const displayImage = matchedFurniture?.image;
        const catalogueHref =
          spot.linkTo && spot.linkTo.startsWith("/")
            ? spot.linkTo
            : `/product/${encodeURIComponent(spot.productId)}`;

        // Edge-aware popover alignment so tooltips never clip off left/right/top edges
        const horizontalClass =
          spot.x < 28
            ? "left-0 translate-x-0"
            : spot.x > 72
            ? "right-0 translate-x-0"
            : "left-1/2 -translate-x-1/2";
        const verticalClass =
          spot.y < 38 ? "top-full mt-3" : "bottom-full mb-3";

        return (
          <div
            key={spot.id}
            style={{ left: `${spot.x}%`, top: `${spot.y}%` }}
            className="absolute -translate-x-1/2 -translate-y-1/2 z-30"
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setActiveHotspotId(isOpen ? null : spot.id);
              }}
              aria-label={`Inspect ${displayTitle}`}
              aria-expanded={isOpen}
              style={
                isOpen
                  ? { backgroundColor: accentColor, color: accentTextColor }
                  : undefined
              }
              className={`relative w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center cursor-pointer transition-all shadow-[0_6px_20px_rgba(0,0,0,0.45)] ${
                isOpen
                  ? "scale-110 ring-4 ring-white/50"
                  : "bg-white/90 backdrop-blur-md text-slate-900 hover:bg-white hover:scale-110 ring-2 ring-white/40"
              }`}
            >
              {!isOpen && (
                <span
                  aria-hidden="true"
                  className="absolute inset-0 rounded-full bg-white/50 animate-ping opacity-60"
                />
              )}
              <FiPlus
                className={`relative text-base font-bold transition-transform duration-200 ${
                  isOpen ? "rotate-45" : "rotate-0"
                }`}
              />
            </button>

            {isOpen && (
              <div
                onClick={(e) => e.stopPropagation()}
                className={`absolute ${horizontalClass} ${verticalClass} w-64 sm:w-72 max-w-[calc(100vw-32px)] bg-white/95 backdrop-blur-xl rounded-xl p-3.5 shadow-2xl border border-slate-200/80 text-slate-900 z-40 animate-fadeIn`}
              >
                <button
                  type="button"
                  onClick={() => setActiveHotspotId(null)}
                  aria-label="Close item preview"
                  className="absolute top-2.5 right-2.5 w-6 h-6 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center cursor-pointer"
                >
                  <FiX className="text-xs" />
                </button>

                <div className="flex items-start gap-3 pr-5">
                  {displayImage && (
                    <Link
                      to={catalogueHref}
                      className="w-14 h-14 rounded-lg overflow-hidden bg-slate-100 border border-slate-200 shrink-0 block"
                    >
                      <img
                        src={displayImage}
                        alt={displayTitle}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </Link>
                  )}
                  <div className="min-w-0">
                    <p
                      style={{ color: accentColor }}
                      className="text-[10px] font-bold uppercase tracking-wider truncate"
                    >
                      {spot.badgeLabel || "Curated Piece"}
                    </p>
                    <Link
                      to={catalogueHref}
                      className="text-xs sm:text-sm font-bold text-slate-900 hover:text-[#0e4b5d] leading-snug mt-0.5 line-clamp-2 no-underline block"
                    >
                      {displayTitle}
                    </Link>
                    {displayPrice > 0 && (
                      <p className="text-sm sm:text-base font-extrabold text-[#0e4b5d] mt-1 tabular-nums">
                        ${displayPrice.toFixed(2)}
                      </p>
                    )}
                  </div>
                </div>

                <div className="mt-3 flex items-center gap-1.5 pt-2.5 border-t border-slate-100">
                  {matchedFurniture ? (
                    <button
                      type="button"
                      onClick={() => handleAddHotspotToCart(spot)}
                      className="flex-1 py-1.5 px-2.5 rounded-lg bg-[#0e4b5d] text-white text-xs font-semibold hover:bg-[#0a3542] transition-colors flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
                    >
                      {addedItemId === spot.id ? (
                        <>
                          <FiCheck className="text-xs" />
                          <span>Added</span>
                        </>
                      ) : (
                        <>
                          <FiShoppingBag className="text-xs" />
                          <span>Add to Bag</span>
                        </>
                      )}
                    </button>
                  ) : null}

                  <Link
                    to={catalogueHref}
                    className={`${
                      matchedFurniture ? "px-2.5" : "flex-1 justify-center px-3"
                    } py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-semibold no-underline inline-flex items-center gap-1 transition-colors`}
                  >
                    <span>View Item</span>
                    <FiExternalLink className="text-[11px]" />
                  </Link>

                  {matchedFurniture && (
                    <button
                      type="button"
                      onClick={() => open360View(matchedFurniture)}
                      title="Interactive 360° Studio View"
                      className="p-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 transition-colors flex items-center justify-center cursor-pointer"
                    >
                      <FiRotateCw className="text-xs" />
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        );
      })}

      {/* Prev / Next Slideshow Arrow Controls */}
      {visibleSlides.length > 1 && (
        <>
          <button
            type="button"
            onClick={() => goToSlide(safeSlideIdx - 1)}
            aria-label="Previous slide"
            className="hidden sm:flex absolute left-4 lg:left-6 top-1/2 -translate-y-1/2 z-30 w-10 h-10 rounded-full bg-black/35 hover:bg-black/65 backdrop-blur-md border border-white/25 text-white items-center justify-center cursor-pointer transition-all shadow-lg"
          >
            <FiChevronLeft className="text-lg" />
          </button>
          <button
            type="button"
            onClick={() => goToSlide(safeSlideIdx + 1)}
            aria-label="Next slide"
            className="hidden sm:flex absolute right-4 lg:right-6 top-1/2 -translate-y-1/2 z-30 w-10 h-10 rounded-full bg-black/35 hover:bg-black/65 backdrop-blur-md border border-white/25 text-white items-center justify-center cursor-pointer transition-all shadow-lg"
          >
            <FiChevronRight className="text-lg" />
          </button>
        </>
      )}
    </section>
  );
}
