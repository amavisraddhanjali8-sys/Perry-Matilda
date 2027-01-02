import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion, type Variants } from "framer-motion";
import { message } from "antd";
import {
  FiArrowRight,
  FiCheck,
  FiChevronLeft,
  FiChevronRight,
  FiCopy,
  FiFilm,
  FiPause,
  FiPlay,
  FiSliders,
} from "react-icons/fi";
import AxiosConfig from "../../Context/AxiosConfig";
import { useAuth } from "../../Context/AuthContext";
import { isOperatorRole } from "../../../../shared/roleHelpers";
import { PromoTicketBarcode } from "../PromoTicketVisuals";
import {
  DEALS_BANNERS_UPDATED_EVENT,
  DEFAULT_DEALS_BANNER_CMS,
  getActiveDealsBanners,
  normalizeDealsBannerCms,
  resolveDealsBannerTicketStyle,
  type DealsBannerCmsPayload,
  type DealsBannerItem,
  type DealsBannerTransitionStyle,
} from "../../../../shared/dealsBannerHelpers";
import DealsBannerEditorModal from "./DealsBannerEditorModal";

function buildTransitionVariants(
  style: DealsBannerTransitionStyle,
  reducedMotion: boolean
): Variants {
  if (reducedMotion) {
    return {
      enter: { opacity: 0 },
      center: { opacity: 1, transition: { duration: 0.2 } },
      exit: { opacity: 0, transition: { duration: 0.16 } },
    };
  }

  switch (style) {
    case "ticket-flip":
      return {
        enter: (dir: number) => ({
          opacity: 0,
          rotateX: dir >= 0 ? 18 : -18,
          scale: 0.96,
          y: dir >= 0 ? 14 : -14,
        }),
        center: {
          opacity: 1,
          rotateX: 0,
          scale: 1,
          y: 0,
          transition: { duration: 0.56, ease: [0.16, 1, 0.3, 1] },
        },
        exit: (dir: number) => ({
          opacity: 0,
          rotateX: dir >= 0 ? -16 : 16,
          scale: 0.97,
          y: dir >= 0 ? -12 : 12,
          transition: { duration: 0.36, ease: [0.4, 0, 0.2, 1] },
        }),
      };

    case "glide-zoom":
      return {
        enter: (dir: number) => ({
          opacity: 0,
          x: dir >= 0 ? 72 : -72,
          scale: 0.97,
        }),
        center: {
          opacity: 1,
          x: 0,
          scale: 1,
          transition: { duration: 0.52, ease: [0.16, 1, 0.3, 1] },
        },
        exit: (dir: number) => ({
          opacity: 0,
          x: dir >= 0 ? -64 : 64,
          scale: 0.98,
          transition: { duration: 0.36, ease: [0.4, 0, 0.2, 1] },
        }),
      };

    case "prism-fade":
      return {
        enter: {
          opacity: 0,
          scale: 1.02,
          filter: "blur(8px)",
        },
        center: {
          opacity: 1,
          scale: 1,
          filter: "blur(0px)",
          transition: { duration: 0.58, ease: [0.16, 1, 0.3, 1] },
        },
        exit: {
          opacity: 0,
          scale: 0.99,
          filter: "blur(6px)",
          transition: { duration: 0.36, ease: [0.4, 0, 0.2, 1] },
        },
      };

    case "curtain-wipe":
    default:
      return {
        enter: (dir: number) => ({
          opacity: 0.4,
          clipPath:
            dir >= 0 ? "inset(0% 0% 0% 100% round 16px)" : "inset(0% 100% 0% 0% round 16px)",
          scale: 1.025,
        }),
        center: {
          opacity: 1,
          clipPath: "inset(0% 0% 0% 0% round 16px)",
          scale: 1,
          transition: { duration: 0.62, ease: [0.22, 1, 0.36, 1] },
        },
        exit: (dir: number) => ({
          opacity: 0.25,
          clipPath:
            dir >= 0 ? "inset(0% 100% 0% 0% round 16px)" : "inset(0% 0% 0% 100% round 16px)",
          scale: 0.985,
          transition: { duration: 0.4, ease: [0.4, 0, 0.2, 1] },
        }),
      };
  }
}

interface DealsTicketBannerSurfaceProps {
  banner: DealsBannerItem;
  copiedCode?: string | null;
  onCopyCode?: (code: string) => void;
  previewMode?: boolean;
  progressKey?: string;
  autoRotateMs?: number;
  showProgressBar?: boolean;
  isPaused?: boolean;
}

export function DealsTicketBannerSurface({
  banner,
  copiedCode = null,
  onCopyCode,
  previewMode = false,
  progressKey,
  autoRotateMs = 6500,
  showProgressBar = false,
  isPaused = false,
}: DealsTicketBannerSurfaceProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [videoFailed, setVideoFailed] = useState(false);
  const [posterFailed, setPosterFailed] = useState(false);

  useEffect(() => {
    setVideoFailed(false);
    setPosterFailed(false);
  }, [banner.id, banner.videoUrl, banner.posterUrl]);

  const ticketStyle = useMemo(() => resolveDealsBannerTicketStyle(banner), [banner]);
  const isCopied = Boolean(banner.voucherCode && copiedCode === banner.voucherCode);
  const isExternalCta = /^https?:\/\//i.test(banner.ctaHref);
  const hasVideo =
    banner.mediaType === "video" &&
    Boolean(banner.videoUrl) &&
    !videoFailed &&
    !prefersReducedMotion;
  const hasPosterImage =
    Boolean(banner.posterUrl) &&
    !posterFailed &&
    (banner.mediaType === "image" || (banner.mediaType === "video" && (!hasVideo || prefersReducedMotion)));

  const isLongDiscount = banner.discountDisplay.length > 7;
  const ctaButtonStyle = ticketStyle.isDarkInk
    ? { backgroundColor: "#0F172A", color: "#FFFFFF" }
    : { backgroundColor: "#FFFFFF", color: "#0C3C4B" };

  return (
    <div
      className="relative overflow-hidden rounded-2xl flex min-h-[148px] sm:min-h-[156px] select-none"
      style={{
        background: ticketStyle.bodyBackground,
        boxShadow: ticketStyle.boxShadow,
      }}
    >
      {/* Background Video or Photo Motion Layer */}
      {hasVideo && (
        <video
          key={banner.videoUrl}
          src={banner.videoUrl}
          poster={!posterFailed && banner.posterUrl ? banner.posterUrl : undefined}
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          onError={() => setVideoFailed(true)}
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover scale-[1.03] pointer-events-none"
        />
      )}

      {!hasVideo && hasPosterImage && (
        <motion.img
          src={banner.posterUrl}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          onError={() => setPosterFailed(true)}
          initial={prefersReducedMotion ? false : { scale: 1.03, x: -8 }}
          animate={prefersReducedMotion ? undefined : { scale: 1.09, x: 8 }}
          transition={{ duration: 11, repeat: Infinity, repeatType: "reverse", ease: "easeInOut" }}
          className="absolute inset-0 w-full h-full object-cover pointer-events-none"
        />
      )}

      {/* Rich Ticket Gradient Scrim (ensures crisp WCAG AA legibility over video/photo) */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background: ticketStyle.bodyBackground,
          opacity: hasVideo || hasPosterImage ? banner.overlayOpacity : 1,
        }}
      />

      {/* Subtle Dark Contrast Scrim when light text sits over bright video frames */}
      {(hasVideo || hasPosterImage) && !ticketStyle.isDarkInk && (
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none bg-gradient-to-r from-slate-950/55 via-slate-950/32 to-slate-950/48"
        />
      )}

      {/* Animated Specular Gradient Light Sweep */}
      {banner.gradientAnimation && !prefersReducedMotion && (
        <motion.div
          aria-hidden="true"
          initial={{ x: "-110%", opacity: 0.25 }}
          animate={{ x: "130%", opacity: [0.16, 0.34, 0.16] }}
          transition={{ duration: 5.4, repeat: Infinity, repeatDelay: 1.8, ease: "easeInOut" }}
          className="absolute inset-y-0 w-1/2 pointer-events-none"
          style={{
            background:
              "linear-gradient(105deg, transparent 10%, rgba(255,255,255,0.28) 48%, rgba(255,255,255,0.06) 72%, transparent 92%)",
          }}
        />
      )}

      {/* Semicircular Left & Right Ticket Cutout Notches (matches discount voucher cards) */}
      <div
        aria-hidden="true"
        className="w-7 h-7 rounded-full bg-white absolute -left-3.5 top-1/2 -translate-y-1/2 z-20"
        style={{ boxShadow: "inset -2px 0 4px rgba(15, 23, 42, 0.12)" }}
      />
      <div
        aria-hidden="true"
        className="w-7 h-7 rounded-full bg-white absolute -right-3.5 top-1/2 -translate-y-1/2 z-20"
        style={{ boxShadow: "inset 2px 0 4px rgba(15, 23, 42, 0.12)" }}
      />

      {/* Left Vertical Stub (matches discount voucher cards) */}
      <div
        className="relative z-10 w-[48px] sm:w-[56px] shrink-0 flex items-center justify-center pl-2"
        style={{
          background: ticketStyle.stubBackground,
          borderRight: `1px dashed ${ticketStyle.stubDividerColor}`,
        }}
      >
        <span
          className="[writing-mode:vertical-rl] rotate-180 uppercase tracking-[0.22em] font-bold text-[10.5px] sm:text-[11px] whitespace-nowrap"
          style={{
            color: ticketStyle.inkColor,
            textShadow: ticketStyle.textShadow,
          }}
        >
          {banner.stubLabel || "DISCOUNT"}
        </span>
      </div>

      {/* Main Ticket Body */}
      <div className="relative z-10 flex-1 px-4 sm:px-6 lg:px-7 py-4 sm:py-5 pr-6 sm:pr-8 flex flex-col lg:flex-row lg:items-center justify-between gap-4 min-w-0">
        {/* Left-Center: Bold Discount Figure + Scannable Barcode */}
        <div className="flex items-center gap-5 shrink-0">
          <div className="min-w-[126px] sm:min-w-[152px]">
            <div
              className={`font-black tracking-tight leading-none tabular-nums whitespace-nowrap ${
                isLongDiscount
                  ? "text-[26px] sm:text-[30px]"
                  : "text-[34px] sm:text-[42px]"
              }`}
              style={{
                color: ticketStyle.inkColor,
                textShadow: ticketStyle.headlineShadow,
              }}
            >
              {banner.discountDisplay}
            </div>
            <div className="mt-2.5">
              <PromoTicketBarcode
                value={banner.barcodeNumber}
                compact
                barColor={
                  !ticketStyle.isDarkInk && (hasVideo || hasPosterImage)
                    ? "rgba(255, 255, 255, 0.94)"
                    : ticketStyle.barcodeColor
                }
                labelColor={
                  !ticketStyle.isDarkInk && (hasVideo || hasPosterImage)
                    ? "rgba(255, 255, 255, 0.9)"
                    : ticketStyle.barcodeLabelColor
                }
              />
            </div>
          </div>

          {/* Perforated Divider between Discount/Barcode & Message */}
          <div
            aria-hidden="true"
            className="hidden md:block self-stretch my-1 border-l border-dashed"
            style={{ borderColor: ticketStyle.stubDividerColor }}
          />
        </div>

        {/* Center: Kicker, Headline, Subtext & Voucher Copy Control */}
        <div className="flex-1 min-w-0 space-y-1.5">
          <div
            className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-semibold tracking-wide"
            style={{
              color: ticketStyle.inkMutedColor,
              textShadow: ticketStyle.textShadow,
            }}
          >
            <span>{banner.kicker}</span>
            {banner.mediaType === "video" && hasVideo && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1">
                  <FiFilm className="w-3 h-3" aria-hidden="true" />
                  <span>Motion</span>
                </span>
              </>
            )}
          </div>

          <h3
            className="text-base sm:text-lg lg:text-[21px] font-extrabold tracking-tight leading-snug m-0 text-balance"
            style={{
              color: ticketStyle.inkColor,
              textShadow: ticketStyle.headlineShadow,
            }}
          >
            {banner.headline}
          </h3>

          {banner.subtext && (
            <p
              className="text-xs sm:text-[13px] leading-relaxed m-0 line-clamp-2 max-w-2xl"
              style={{
                color: ticketStyle.inkMutedColor,
                textShadow: ticketStyle.textShadow,
              }}
            >
              {banner.subtext}
            </p>
          )}
        </div>

        {/* Right: Voucher Code Copy + Primary CTA */}
        <div className="flex flex-wrap sm:flex-nowrap lg:flex-col items-stretch sm:items-center lg:items-end justify-between gap-2.5 shrink-0">
          {banner.voucherCode && (
            <button
              type="button"
              onClick={() => onCopyCode?.(banner.voucherCode)}
              disabled={previewMode}
              className="no-btn-fx inline-flex items-center justify-center gap-2 px-3 py-1.5 rounded-none text-xs font-mono font-extrabold tracking-wider border cursor-pointer transition-opacity hover:opacity-90 whitespace-nowrap disabled:cursor-default"
              style={{
                backgroundColor: ticketStyle.isDarkInk
                  ? "rgba(15, 23, 42, 0.08)"
                  : "rgba(15, 23, 42, 0.34)",
                borderColor: ticketStyle.stubDividerColor,
                color: ticketStyle.inkColor,
              }}
              aria-label={`Copy voucher code ${banner.voucherCode}`}
            >
              <span>{banner.voucherCode}</span>
              {isCopied ? (
                <FiCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <FiCopy className="w-3.5 h-3.5 shrink-0 opacity-85" aria-hidden="true" />
              )}
              <span className="font-sans text-[10px] font-bold uppercase tracking-wider opacity-90">
                {isCopied ? "Copied" : "Copy"}
              </span>
            </button>
          )}

          {previewMode ? (
            <span
              className="px-5 py-2.5 rounded-none text-[11px] sm:text-xs font-extrabold uppercase tracking-[0.14em] whitespace-nowrap inline-flex items-center justify-center gap-1.5 shadow-sm"
              style={ctaButtonStyle}
            >
              <span>{banner.ctaLabel}</span>
              <FiArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
          ) : isExternalCta ? (
            <a
              href={banner.ctaHref}
              target="_blank"
              rel="noopener noreferrer"
              className="no-btn-fx px-5 py-2.5 rounded-none text-[11px] sm:text-xs font-extrabold uppercase tracking-[0.14em] whitespace-nowrap inline-flex items-center justify-center gap-1.5 no-underline shadow-sm transition-opacity duration-150 hover:opacity-90"
              style={ctaButtonStyle}
            >
              <span>{banner.ctaLabel}</span>
              <FiArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          ) : (
            <Link
              to={banner.ctaHref}
              className="no-btn-fx px-5 py-2.5 rounded-none text-[11px] sm:text-xs font-extrabold uppercase tracking-[0.14em] whitespace-nowrap inline-flex items-center justify-center gap-1.5 no-underline shadow-sm transition-opacity duration-150 hover:opacity-90"
              style={ctaButtonStyle}
            >
              <span>{banner.ctaLabel}</span>
              <FiArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          )}
        </div>
      </div>

      {/* Bottom Auto-Advance Progress Line */}
      {showProgressBar && !prefersReducedMotion && (
        <div
          aria-hidden="true"
          className="absolute bottom-0 left-[48px] sm:left-[56px] right-0 h-[3px] bg-black/15 z-20 overflow-hidden"
        >
          {!isPaused && (
            <motion.div
              key={progressKey}
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: autoRotateMs / 1000, ease: "linear" }}
              style={{
                transformOrigin: "left center",
                backgroundColor: ticketStyle.isDarkInk
                  ? "rgba(15, 23, 42, 0.55)"
                  : "rgba(255, 255, 255, 0.85)",
              }}
              className="h-full w-full"
            />
          )}
        </div>
      )}
    </div>
  );
}

export default function DealsTicketBannerCarousel() {
  const { user } = useAuth();
  const canManage = isOperatorRole(user?.role);
  const prefersReducedMotion = Boolean(useReducedMotion());

  const [cms, setCms] = useState<DealsBannerCmsPayload>(DEFAULT_DEALS_BANNER_CMS);
  const [activeIndex, setActiveIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const [isHovered, setIsHovered] = useState(false);
  const [isManualPaused, setIsManualPaused] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  const loadBanners = useCallback(async () => {
    try {
      const res = await AxiosConfig.get("/api/deals-banners");
      const normalized = normalizeDealsBannerCms(res.data?.data || res.data, DEFAULT_DEALS_BANNER_CMS);
      setCms(normalized);
    } catch {
      // Fallback to default curated banners cleanly
    }
  }, []);

  useEffect(() => {
    void loadBanners();
    const onUpdated = (ev: Event) => {
      const detail = (ev as CustomEvent<DealsBannerCmsPayload>).detail;
      if (detail) {
        setCms(normalizeDealsBannerCms(detail, DEFAULT_DEALS_BANNER_CMS));
      } else {
        void loadBanners();
      }
    };
    window.addEventListener(DEALS_BANNERS_UPDATED_EVENT, onUpdated);
    return () => {
      window.removeEventListener(DEALS_BANNERS_UPDATED_EVENT, onUpdated);
    };
  }, [loadBanners]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const activeBanners = useMemo(() => getActiveDealsBanners(cms), [cms]);
  const total = activeBanners.length;
  const safeIndex = total > 0 ? activeIndex % total : 0;
  const currentBanner = activeBanners[safeIndex] || null;
  const isPaused = isManualPaused || (cms.pauseOnHover && isHovered) || editorOpen || total <= 1;

  const goTo = useCallback(
    (nextIdx: number, dir?: number) => {
      if (total <= 1) return;
      const normalizedIdx = ((nextIdx % total) + total) % total;
      setDirection(dir ?? (normalizedIdx >= safeIndex ? 1 : -1));
      setActiveIndex(normalizedIdx);
    },
    [safeIndex, total]
  );

  const goNext = useCallback(() => goTo(safeIndex + 1, 1), [goTo, safeIndex]);
  const goPrev = useCallback(() => goTo(safeIndex - 1, -1), [goTo, safeIndex]);

  useEffect(() => {
    if (isPaused || total <= 1 || !cms.enabled) return;
    const timer = window.setInterval(() => {
      setDirection(1);
      setActiveIndex((prev) => (prev + 1) % total);
    }, cms.autoRotateMs);
    return () => window.clearInterval(timer);
  }, [cms.autoRotateMs, cms.enabled, isPaused, total]);

  const handleCopyCode = async (code: string) => {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      message.success(`Voucher code ${code} copied to clipboard`);
    } catch {
      setCopiedCode(code);
      message.info(`Use code ${code} at checkout`);
    }
    if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => setCopiedCode(null), 2200);
  };

  const variants = useMemo(
    () => buildTransitionVariants(cms.transitionStyle, prefersReducedMotion),
    [cms.transitionStyle, prefersReducedMotion]
  );

  if (!cms.enabled && !canManage) {
    return null;
  }

  return (
    <div
      className="space-y-2.5"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      aria-label="Featured promotional voucher banners"
    >
      {currentBanner && cms.enabled ? (
        <div
          className="relative"
          style={{ perspective: cms.transitionStyle === "ticket-flip" ? "1200px" : undefined }}
        >
          <AnimatePresence mode="wait" custom={direction} initial={false}>
            <motion.div
              key={`${currentBanner.id}-${safeIndex}`}
              custom={direction}
              variants={variants}
              initial="enter"
              animate="center"
              exit="exit"
              style={{ transformStyle: cms.transitionStyle === "ticket-flip" ? "preserve-3d" : undefined }}
            >
              <DealsTicketBannerSurface
                banner={currentBanner}
                copiedCode={copiedCode}
                onCopyCode={handleCopyCode}
                progressKey={`${currentBanner.id}-${safeIndex}-${cms.autoRotateMs}`}
                autoRotateMs={cms.autoRotateMs}
                showProgressBar={total > 1}
                isPaused={isPaused}
              />
            </motion.div>
          </AnimatePresence>
        </div>
      ) : (
        canManage && (
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-xs text-slate-600 flex items-center justify-between">
            <span>Deals voucher banner carousel is currently paused.</span>
            <button
              type="button"
              onClick={() => setEditorOpen(true)}
              className="no-btn-fx px-3 py-1.5 rounded-lg bg-[#0e4b5d] text-white font-semibold cursor-pointer"
            >
              Configure Banners
            </button>
          </div>
        )
      )}

      {/* Compact Carousel Controls & Admin Manager Trigger */}
      {(total > 1 || canManage) && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2">
            {total > 1 && (
              <>
                <div className="flex items-center gap-1.5" role="tablist" aria-label="Select promotional banner">
                  {activeBanners.map((b, idx) => {
                    const isCurrent = idx === safeIndex;
                    return (
                      <button
                        key={b.id}
                        type="button"
                        role="tab"
                        aria-selected={isCurrent}
                        aria-label={`Show banner ${idx + 1}: ${b.discountDisplay} ${b.kicker}`}
                        onClick={() => goTo(idx)}
                        className={`no-btn-fx h-2 rounded-full transition-all duration-200 cursor-pointer border-0 p-0 ${
                          isCurrent
                            ? "w-7 bg-[#0e4b5d]"
                            : "w-2 bg-slate-300 hover:bg-slate-400"
                        }`}
                      />
                    );
                  })}
                </div>
                <span className="text-[11px] font-semibold text-slate-500 tabular-nums ml-1">
                  {safeIndex + 1} / {total}
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {total > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => setIsManualPaused((p) => !p)}
                  aria-label={isManualPaused ? "Play banner rotation" : "Pause banner rotation"}
                  className="no-btn-fx w-9 h-9 rounded-none border border-neutral-300 bg-white hover:bg-neutral-950 hover:text-white hover:border-neutral-950 text-neutral-900 inline-flex items-center justify-center cursor-pointer transition-colors"
                >
                  {isManualPaused ? (
                    <FiPlay className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <FiPause className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={goPrev}
                  aria-label="Previous promotional banner"
                  className="no-btn-fx w-9 h-9 rounded-none border border-neutral-300 bg-white hover:bg-neutral-950 hover:text-white hover:border-neutral-950 text-neutral-900 inline-flex items-center justify-center cursor-pointer transition-colors"
                >
                  <FiChevronLeft className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={goNext}
                  aria-label="Next promotional banner"
                  className="no-btn-fx w-9 h-9 rounded-none border border-neutral-950 bg-neutral-950 hover:bg-[#0e4b5d] hover:border-[#0e4b5d] text-white inline-flex items-center justify-center cursor-pointer transition-colors"
                >
                  <FiChevronRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </>
            )}

            {canManage && (
              <button
                type="button"
                onClick={() => setEditorOpen(true)}
                className="no-btn-fx inline-flex items-center gap-1.5 min-h-[36px] px-3.5 rounded-none border border-neutral-900 bg-white hover:bg-neutral-950 hover:text-white text-neutral-950 text-[11px] font-extrabold uppercase tracking-[0.12em] cursor-pointer transition-colors whitespace-nowrap"
              >
                <FiSliders className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Manage ({cms.banners.length})</span>
              </button>
            )}
          </div>
        </div>
      )}

      {canManage && (
        <DealsBannerEditorModal
          open={editorOpen}
          initialCms={cms}
          onClose={() => setEditorOpen(false)}
          onSaved={(updated) => {
            setCms(updated);
            setActiveIndex(0);
          }}
        />
      )}
    </div>
  );
}
