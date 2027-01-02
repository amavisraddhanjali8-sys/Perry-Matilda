import React from "react";
import { ArrowUpRight, type LucideIcon } from "lucide-react";
import {
  getHubPalette,
  type HubCardPaletteId,
} from "../../../../shared/hubCardConfig";
import type { ServiceCardEffect } from "../../../../shared/serviceCardConfig";
import { ServiceCardEffectLayer } from "../services/ServiceCardVisual";

export interface HubFeatureCardProps {
  line1: string;
  line2: string;
  cta: string;
  palette: HubCardPaletteId;
  effect: ServiceCardEffect;
  icon: LucideIcon;
  active?: boolean;
  onClick: () => void;
  ariaLabel?: string;
}

export const HubFeatureCard: React.FC<HubFeatureCardProps> = ({
  line1,
  line2,
  cta,
  palette,
  effect,
  icon: Icon,
  active = false,
  onClick,
  ariaLabel,
}) => {
  const colors = getHubPalette(palette);
  const isDark = colors.isDark;

  const backgroundStyle =
    colors.bgFrom === colors.bgTo
      ? colors.bgFrom
      : `linear-gradient(135deg, ${colors.bgFrom} 0%, ${colors.bgTo} 100%)`;

  const pedestalBg = isDark
    ? "linear-gradient(145deg, rgba(255,255,255,0.30) 0%, rgba(255,255,255,0.08) 100%)"
    : "linear-gradient(145deg, #1f2937 0%, #090d16 100%)";

  const pedestalBorder = isDark
    ? "1px solid rgba(255,255,255,0.40)"
    : "1px solid rgba(15,23,42,0.18)";

  const pedestalShadow = isDark
    ? "0 24px 38px -12px rgba(0,0,0,0.45), inset 0 1px 1px rgba(255,255,255,0.58)"
    : "0 22px 34px -10px rgba(15,23,42,0.42), inset 0 2px 3px rgba(255,255,255,0.28)";

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel || `${line1} ${line2}`}
      aria-pressed={active}
      className={`group relative flex h-[204px] sm:h-[218px] w-full flex-col justify-between overflow-hidden rounded-[22px] p-6 text-left cursor-pointer transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#0c3c4b] ${
        active
          ? "ring-2 ring-offset-2 ring-[#0c3c4b] shadow-[0_24px_46px_-14px_rgba(12,60,75,0.35)]"
          : ""
      }`}
      style={{
        background: backgroundStyle,
        border: isDark
          ? "1px solid rgba(255,255,255,0.14)"
          : "1px solid rgba(15,23,42,0.08)",
        boxShadow: active
          ? undefined
          : isDark
            ? "0 16px 34px -12px rgba(15,23,42,0.30)"
            : "0 14px 30px -12px rgba(15,23,42,0.10), 0 2px 6px rgba(15,23,42,0.04)",
      }}
    >
      {/* Live animated effect layer */}
      <ServiceCardEffectLayer effect={effect} isDarkBackground={isDark} />

      {/* Subtle hover sheen sweep */}
      <div
        className="hub-card-sheen pointer-events-none absolute inset-y-0 -left-1/2 w-1/2 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        style={{
          background: isDark
            ? "linear-gradient(105deg, transparent 25%, rgba(255,255,255,0.16) 50%, transparent 75%)"
            : "linear-gradient(105deg, transparent 25%, rgba(12,60,75,0.06) 50%, transparent 75%)",
        }}
        aria-hidden="true"
      />

      {/* Main split content: minimal 2-line title + tilted 3D glossy icon */}
      <div className="relative z-10 flex h-full items-center justify-between gap-3">
        <div className="flex h-full min-w-0 flex-1 flex-col justify-between">
          <div className="pt-0.5">
            <h3
              className="m-0 text-[20px] sm:text-[22px] font-bold leading-[1.15] tracking-[-0.02em]"
              style={{ color: isDark ? "#ffffff" : "#0f172a" }}
            >
              {line1}
            </h3>
            <p
              className="m-0 mt-0.5 text-[18px] sm:text-[20px] font-normal leading-[1.18] tracking-[-0.015em]"
              style={{
                color: isDark ? "rgba(255,255,255,0.84)" : "#475569",
              }}
            >
              {line2}
            </p>
          </div>

          <div className="flex items-center gap-2.5 pt-2">
            <span
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-transform duration-300 group-hover:scale-110 group-hover:rotate-6"
              style={{
                backgroundColor: colors.ctaBg,
                color: colors.ctaIconColor,
                boxShadow: "0 6px 14px rgba(0,0,0,0.16)",
              }}
            >
              <ArrowUpRight className="h-4 w-4" strokeWidth={2.3} />
            </span>
            <span
              className="text-[11px] font-bold uppercase tracking-[0.09em] whitespace-nowrap"
              style={{
                color: isDark ? "rgba(255,255,255,0.96)" : "#0f172a",
              }}
            >
              {cta}
            </span>
          </div>
        </div>

        {/* Right glossy 3D tilted icon pedestal with live effects */}
        <div
          className="relative flex h-28 w-28 sm:h-[124px] sm:w-[124px] shrink-0 items-center justify-center select-none"
          aria-hidden="true"
        >
          {effect === "pulse-ring" && (
            <>
              <span
                className="svc-pulse-ring absolute inset-2 rounded-full border-2"
                style={{
                  borderColor: isDark
                    ? "rgba(255,255,255,0.44)"
                    : "rgba(14,75,93,0.32)",
                }}
              />
              <span
                className="svc-pulse-ring-delay absolute inset-2 rounded-full border"
                style={{
                  borderColor: isDark
                    ? "rgba(255,255,255,0.28)"
                    : "rgba(0,168,143,0.28)",
                }}
              />
            </>
          )}

          {effect === "3d-spin" && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div
                className="svc-orbit-ring h-32 w-32 rounded-full border-2"
                style={{
                  borderColor: isDark
                    ? "rgba(255,255,255,0.55)"
                    : "rgba(14,75,93,0.38)",
                  boxShadow: isDark
                    ? "0 0 18px rgba(255,255,255,0.25)"
                    : "none",
                }}
              />
              <div
                className="svc-orbit-ring-reverse absolute h-24 w-24 rounded-full border border-dashed"
                style={{
                  borderColor: isDark
                    ? "rgba(255,255,255,0.36)"
                    : "rgba(0,168,143,0.40)",
                }}
              />
            </div>
          )}

          <div
            className="absolute bottom-2 h-5 w-20 rounded-full blur-md opacity-40"
            style={{ backgroundColor: isDark ? "#000000" : colors.accentColor }}
          />

          <div
            className={`relative flex h-24 w-24 sm:h-[104px] sm:w-[104px] items-center justify-center rounded-[26px] backdrop-blur-md transition-transform duration-300 group-hover:scale-105 group-hover:-rotate-3 ${
              effect === "3d-spin"
                ? "svc-icon-3d-tilt"
                : "hub-icon-float rotate-[8deg]"
            }`}
            style={{
              background: pedestalBg,
              border: pedestalBorder,
              boxShadow: pedestalShadow,
            }}
          >
            <div
              className="pointer-events-none absolute inset-x-3 top-1.5 h-6 rounded-full"
              style={{
                background:
                  "linear-gradient(180deg, rgba(255,255,255,0.44), rgba(255,255,255,0))",
              }}
            />
            <Icon
              className="h-11 w-11 sm:h-12 sm:w-12 text-white drop-shadow-[0_6px_12px_rgba(0,0,0,0.35)]"
              strokeWidth={1.65}
            />
          </div>
        </div>
      </div>

      {/* Subtle active live beacon */}
      {active && (
        <span
          className="absolute top-3.5 right-3.5 z-20 flex h-2.5 w-2.5"
          aria-hidden="true"
        >
          <span
            className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-75"
            style={{ backgroundColor: isDark ? "#ffffff" : "#0c3c4b" }}
          />
          <span
            className="relative inline-flex rounded-full h-2.5 w-2.5"
            style={{ backgroundColor: isDark ? "#ffffff" : "#0c3c4b" }}
          />
        </span>
      )}
    </button>
  );
};

export default HubFeatureCard;
