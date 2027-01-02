import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import type { ServiceDefinitionRecord } from "../../../../shared/serviceCentreHelpers";
import {
  formatServiceCategoryLabel,
  inferServiceRequirementTags,
} from "../../../../shared/serviceDiscoveryHelpers";
import { getDefaultCardConfig, type ServiceCardConfig } from "../../../../shared/serviceCardConfig";
import { ServiceCard3DIcon, ServiceCardEffectLayer } from "./ServiceCardVisual";

interface ServiceCardProps {
  service: ServiceDefinitionRecord;
  overrideConfig?: ServiceCardConfig;
  previewOnly?: boolean;
  onQuickFilterCategory?: (category: string) => void;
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
  onQuickFilterCategory,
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
    ? "border-white/15 shadow-[0_18px_38px_-18px_rgba(15,23,42,0.52)]"
    : "border-slate-200/90 shadow-[0_14px_30px_-18px_rgba(15,23,42,0.16)]";

  const categoryLabel = formatServiceCategoryLabel(service.category);
  const requirementTags = inferServiceRequirementTags(service).slice(0, 2);
  const metaTextColor = isDarkBg ? "text-white/80" : "text-slate-600";

  const cardInner = (
    <>
      {hasImage && (
        <>
          <img
            src={cfg.imageUrl}
            alt={`${cfg.line1} ${cfg.line2}`.trim()}
            referrerPolicy="no-referrer"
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
                "linear-gradient(95deg, rgba(15,23,42,0.44) 0%, rgba(15,23,42,0.16) 58%, transparent 100%)",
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

      <div className="relative z-10 flex h-full w-full items-center justify-between gap-4 p-5 sm:p-6">
        <div className="flex h-full min-w-0 flex-1 flex-col justify-between">
          <div className="space-y-1.5">
            {/* Unboxed structured service category & requirement metadata */}
            <div className={`flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] font-semibold ${metaTextColor}`}>
              {onQuickFilterCategory && !previewOnly ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    onQuickFilterCategory(String(service.category || "ALL").toUpperCase());
                  }}
                  className="hover:underline bg-transparent border-0 p-0 text-inherit font-semibold cursor-pointer"
                >
                  {categoryLabel}
                </button>
              ) : (
                <span>{categoryLabel}</span>
              )}
              {service.estimatedDurationLabel && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{service.estimatedDurationLabel}</span>
                </>
              )}
            </div>

            <div className="space-y-0.5">
              <h3
                className="m-0 text-[20px] sm:text-[22px] font-bold leading-[1.15] tracking-[-0.02em] break-words"
                style={{ color: cfg.textColor }}
              >
                {cfg.line1}
              </h3>
              {cfg.line2 && (
                <p
                  className="m-0 text-[18px] sm:text-[20px] font-normal leading-[1.15] tracking-[-0.02em] break-words"
                  style={{ color: cfg.line2Color }}
                >
                  {cfg.line2}
                </p>
              )}
            </div>

            {/* Service requirement breakdown list (clean unboxed text) */}
            <p className={`m-0 text-[11px] leading-snug ${metaTextColor}`}>
              {requirementTags.map((t) => t.label).join(" · ")}
              {service.requiresEstimate ? " · Custom Estimate" : ""}
            </p>
          </div>

          <div className="mt-4 inline-flex items-center">
            <span
              className="inline-flex items-center gap-2 rounded-none px-4 py-2 text-[11px] font-extrabold uppercase tracking-[0.14em] transition-opacity group-hover:opacity-90 whitespace-nowrap"
              style={{ backgroundColor: cfg.buttonBgColor, color: cfg.buttonIconColor }}
            >
              <span>{cfg.ctaLabel || "Start Request"}</span>
              <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={2.4} aria-hidden="true" />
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

  const wrapperClass = `group relative block h-[228px] sm:h-[238px] w-full overflow-hidden rounded-none border no-underline transition-transform transition-shadow duration-300 hover:-translate-y-0.5 hover:shadow-[0_18px_36px_-18px_rgba(15,23,42,0.3)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950 focus-visible:ring-offset-2 ${borderClass}`;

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
      aria-label={`${cfg.line1} ${cfg.line2} (${categoryLabel}) — ${cfg.ctaLabel}`}
    >
      {cardInner}
    </Link>
  );
}
