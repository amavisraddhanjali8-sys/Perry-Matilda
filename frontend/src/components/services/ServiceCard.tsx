import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import type { ServiceDefinitionRecord } from "../../../../shared/serviceCentreHelpers";
import { getDefaultCardConfig, type ServiceCardConfig } from "../../../../shared/serviceCardConfig";
import { ServiceCard3DIcon, ServiceCardEffectLayer } from "./ServiceCardVisual";

interface ServiceCardProps {
  service: ServiceDefinitionRecord;
  overrideConfig?: ServiceCardConfig;
  previewOnly?: boolean;
}

function isColorDark(hex: string): boolean {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 < 0.58;
}

export default function ServiceCard({
  service,
  overrideConfig,
  previewOnly = false,
}: ServiceCardProps) {
  const cfg =
    overrideConfig ||
    service.cardConfig ||
    getDefaultCardConfig(service.slug, service.title);

  const hasImage = cfg.backgroundMode === "image" && Boolean(cfg.imageUrl?.trim());
  const isGradient = cfg.backgroundMode === "gradient";

  const backgroundStyle = hasImage
    ? undefined
    : isGradient
    ? {
        backgroundImage: `linear-gradient(${cfg.gradientAngle}deg, ${cfg.gradientFrom} 0%, ${cfg.gradientTo} 100%)`,
      }
    : { backgroundColor: cfg.bgColor };

  const isDarkBg = hasImage
    ? isColorDark(cfg.overlayColor)
    : isGradient
    ? isColorDark(cfg.gradientFrom) || isColorDark(cfg.gradientTo)
    : isColorDark(cfg.bgColor);

  const borderClass = isDarkBg
    ? "border-white/10 shadow-[0_18px_38px_-18px_rgba(15,23,42,0.55)]"
    : "border-slate-200/90 shadow-[0_16px_34px_-20px_rgba(15,23,42,0.22)]";

  const cardInner = (
    <>
      {hasImage && (
        <>
          <img
            src={cfg.imageUrl}
            alt={`${cfg.line1} ${cfg.line2}`.trim()}
            className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
          <div
            className="pointer-events-none absolute inset-0"
            style={{ backgroundColor: cfg.overlayColor, opacity: cfg.overlayOpacity }}
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "linear-gradient(95deg, rgba(15,23,42,0.34) 0%, rgba(15,23,42,0.08) 58%, transparent 100%)",
            }}
            aria-hidden="true"
          />
        </>
      )}

      <ServiceCardEffectLayer effect={cfg.effect} isDarkBackground={isDarkBg} />

      {!hasImage && isDarkBg && (
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-white/40 via-white/15 to-transparent"
          aria-hidden="true"
        />
      )}

      <div className="relative z-10 flex h-full w-full items-center justify-between gap-4 p-6 sm:p-7">
        <div className="flex h-full min-w-0 flex-1 flex-col justify-between">
          <div className="space-y-0.5">
            <h3
              className="m-0 text-[22px] sm:text-[24px] font-bold leading-[1.15] tracking-[-0.02em] break-words"
              style={{ color: cfg.textColor }}
            >
              {cfg.line1}
            </h3>
            {cfg.line2 && (
              <p
                className="m-0 text-[21px] sm:text-[23px] font-normal leading-[1.15] tracking-[-0.02em] break-words"
                style={{ color: cfg.line2Color }}
              >
                {cfg.line2}
              </p>
            )}
          </div>

          <div className="mt-5 inline-flex items-center gap-3">
            <span
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full shadow-sm transition-transform duration-300 group-hover:scale-110 group-hover:rotate-12"
              style={{ backgroundColor: cfg.buttonBgColor, color: cfg.buttonIconColor }}
              aria-hidden="true"
            >
              <ArrowUpRight className="h-4 w-4" strokeWidth={2.4} />
            </span>
            <span
              className="text-[11px] sm:text-[12px] font-bold uppercase tracking-[0.09em] whitespace-nowrap"
              style={{ color: cfg.buttonTextColor }}
            >
              {cfg.ctaLabel || "LEARN MORE"}
            </span>
          </div>
        </div>

        {!hasImage ? (
          <div className="hidden sm:flex items-center justify-center pl-1 -mr-1">
            <ServiceCard3DIcon
              iconKey={cfg.iconKey}
              effect={cfg.effect}
              isDarkBackground={isDarkBg}
              accentColor={cfg.buttonBgColor}
            />
          </div>
        ) : cfg.effect === "3d-spin" || cfg.effect === "pulse-ring" ? (
          <div className="hidden sm:flex items-center justify-center pl-1 opacity-90">
            <ServiceCard3DIcon
              iconKey={cfg.iconKey}
              effect={cfg.effect}
              isDarkBackground={true}
              accentColor={cfg.overlayColor}
            />
          </div>
        ) : null}
      </div>
    </>
  );

  const wrapperClass = `group relative block h-[206px] sm:h-[218px] w-full overflow-hidden rounded-[22px] border no-underline transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_24px_48px_-20px_rgba(15,23,42,0.34)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00A88F] focus-visible:ring-offset-2 ${borderClass}`;

  if (previewOnly) {
    return (
      <article className={wrapperClass} style={backgroundStyle}>
        {cardInner}
      </article>
    );
  }

  return (
    <Link
      to={`/services/${encodeURIComponent(service.slug)}`}
      className={wrapperClass}
      style={backgroundStyle}
      aria-label={`${cfg.line1} ${cfg.line2} — ${cfg.ctaLabel}`}
    >
      {cardInner}
    </Link>
  );
}
