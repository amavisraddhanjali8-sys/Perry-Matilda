import React, { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Pause, Play, Sparkles } from "lucide-react";

export interface FurnitureShowcaseSlide {
  id: string;
  title: string;
  subtitle: string;
  materialNote: string;
  mediaType: "image" | "video";
  src: string;
  poster?: string;
}

const DEFAULT_FURNITURE_3D_SLIDES: FurnitureShowcaseSlide[] = [
  {
    id: "teal-sofa",
    title: "Sculptural Teal Lounge Suite",
    subtitle: "Hand-tailored velvet upholstery · Solid kiln-dried timber frame",
    materialNote: "10-year structural joinery warranty",
    mediaType: "image",
    src: "/assets/furnish/hero_furnish_teal_sofa_1796498688500.jpg",
  },
  {
    id: "architectural-film",
    title: "Architectural Showroom Motion",
    subtitle: "Live spatial choreography · Bespoke doors, lighting & seating",
    materialNote: "Custom site measurement & 3D spatial planning",
    mediaType: "video",
    src: "/assets/homeslider/showcase-architectural.mp4",
    poster: "/assets/furnish/furnish_interior_vignette_1796498690440.jpg",
  },
  {
    id: "irul-chair",
    title: "Irul Timber Accent Chair",
    subtitle: "Ergonomic carved armrests · Natural satin oil finish",
    materialNote: "FSC-sourced hardwood · Trade & residential ready",
    mediaType: "image",
    src: "/assets/furnish/furnish_irul_chair_1796498690100.jpg",
  },
  {
    id: "pedestal-table",
    title: "Architectural Pedestal Dining",
    subtitle: "Precision fluted timber base · Custom dimensions available",
    materialNote: "Made-to-measure fabrication",
    mediaType: "image",
    src: "/assets/furnish/furnish_pedestal_table_1796498689119.jpg",
  },
];

interface Furniture3DShowcaseStageProps {
  slides?: FurnitureShowcaseSlide[];
  initialIndex?: number;
  heightClass?: string;
  eyebrow?: string;
  compact?: boolean;
}

export const Furniture3DShowcaseStage: React.FC<Furniture3DShowcaseStageProps> = ({
  slides = DEFAULT_FURNITURE_3D_SLIDES,
  initialIndex = 0,
  heightClass = "h-[320px] sm:h-[360px]",
  eyebrow = "Interactive 3D Studio View",
  compact = false,
}) => {
  const [activeIdx, setActiveIdx] = useState(() =>
    slides.length > 0 ? ((initialIndex % slides.length) + slides.length) % slides.length : 0
  );
  const [autoPlay, setAutoPlay] = useState(true);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, shineX: 50, shineY: 50 });
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPrefersReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, []);

  useEffect(() => {
    if (!autoPlay || prefersReducedMotion || slides.length <= 1) return;
    const timer = window.setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % slides.length);
    }, 5500);
    return () => window.clearInterval(timer);
  }, [autoPlay, prefersReducedMotion, slides.length]);

  const activeSlide = slides[activeIdx] || slides[0];

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (prefersReducedMotion || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const ry = (px - 0.5) * 10; // -5deg to +5deg
    const rx = (0.5 - py) * 8; // -4deg to +4deg
    setTilt({ rx, ry, shineX: Math.round(px * 100), shineY: Math.round(py * 100) });
  };

  const handlePointerLeave = () => {
    setTilt({ rx: 0, ry: 0, shineX: 50, shineY: 50 });
  };

  const stepSlide = (delta: number) => {
    setActiveIdx((prev) => (prev + delta + slides.length) % slides.length);
  };

  if (!activeSlide) return null;

  return (
    <div
      ref={containerRef}
      data-testid="furniture-3d-stage"
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="relative w-full select-none"
      style={{ perspective: "1100px" }}
    >
      <div
        className={`relative w-full ${heightClass} rounded-2xl overflow-hidden bg-slate-950 border border-white/15 shadow-[0_24px_54px_-22px_rgba(2,6,23,0.65)] transition-transform duration-300 ease-out`}
        style={{
          transform: prefersReducedMotion
            ? undefined
            : `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
          transformStyle: "preserve-3d",
          willChange: "transform",
        }}
      >
        {activeSlide.mediaType === "video" ? (
          <video
            key={activeSlide.id}
            src={activeSlide.src}
            poster={activeSlide.poster}
            autoPlay={!prefersReducedMotion}
            muted
            loop
            playsInline
            className="absolute inset-0 w-full h-full object-cover transition-transform duration-700"
            style={{
              transform: prefersReducedMotion
                ? undefined
                : `scale(1.04) translate3d(${-tilt.ry * 1.4}px, ${tilt.rx * 1.2}px, 0)`,
            }}
          />
        ) : (
          <img
            key={activeSlide.id}
            src={activeSlide.src}
            alt={activeSlide.title}
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover transition-transform duration-700"
            style={{
              transform: prefersReducedMotion
                ? undefined
                : `scale(1.05) translate3d(${-tilt.ry * 1.5}px, ${tilt.rx * 1.3}px, 0)`,
            }}
          />
        )}

        {/* Measured contrast scrim for legible overlay copy */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-slate-950/15"
        />

        {/* Subtle directional specular sheen tracking pointer */}
        {!prefersReducedMotion && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-35 transition-opacity duration-300"
            style={{
              background: `radial-gradient(circle at ${tilt.shineX}% ${tilt.shineY}%, rgba(255,255,255,0.28), transparent 58%)`,
            }}
          />
        )}

        {/* Top bar */}
        <div className="relative z-10 flex items-center justify-between gap-2 px-4 pt-4">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-cyan-100/95">
            <Sparkles className="w-3.5 h-3.5 text-teal-300" aria-hidden="true" />
            {eyebrow}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setAutoPlay((p) => !p)}
              aria-label={autoPlay ? "Pause furniture showcase" : "Play furniture showcase"}
              className="p-1.5 rounded-lg bg-slate-950/55 hover:bg-slate-950/80 text-white border border-white/15 transition-colors cursor-pointer"
            >
              {autoPlay ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => stepSlide(-1)}
              aria-label="Previous furniture piece"
              className="p-1.5 rounded-lg bg-slate-950/55 hover:bg-slate-950/80 text-white border border-white/15 transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => stepSlide(1)}
              aria-label="Next furniture piece"
              className="p-1.5 rounded-lg bg-slate-950/55 hover:bg-slate-950/80 text-white border border-white/15 transition-colors cursor-pointer"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Bottom 3D elevated caption layer */}
        <div
          className="absolute inset-x-0 bottom-0 z-10 p-4 sm:p-5"
          style={{
            transform: prefersReducedMotion ? undefined : "translateZ(26px)",
          }}
        >
          <p className="text-[11px] font-medium text-teal-200/95 m-0">
            {activeSlide.materialNote}
          </p>
          <h3
            className={`font-bold text-white tracking-tight m-0 mt-1 text-balance ${
              compact ? "text-base sm:text-lg" : "text-lg sm:text-xl"
            }`}
          >
            {activeSlide.title}
          </h3>
          <p className="text-xs text-slate-200/90 m-0 mt-1 line-clamp-2">
            {activeSlide.subtitle}
          </p>

          <div className="mt-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {slides.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setActiveIdx(idx)}
                  aria-label={`View ${s.title}`}
                  className={`h-1.5 rounded-full transition-all cursor-pointer border-0 ${
                    idx === activeIdx
                      ? "w-7 bg-teal-400"
                      : "w-2 bg-white/40 hover:bg-white/70"
                  }`}
                />
              ))}
            </div>
            <span className="text-[11px] font-mono tabular-nums text-white/75">
              {String(activeIdx + 1).padStart(2, "0")} / {String(slides.length).padStart(2, "0")}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Furniture3DShowcaseStage;
