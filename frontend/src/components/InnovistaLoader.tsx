import { useId } from "react";
import BrandLogo from "./BrandLogo";

export interface InnovistaLoaderProps {
  size?: "sm" | "md" | "lg";
  className?: string;
  label?: string;
}

const SIZE_MAP = {
  sm: {
    box: "w-16 h-16",
    badge: "w-12 h-12 p-1.5",
    logoClass: "w-full h-full",
    viewBox: 64,
    stroke: 3.5,
  },
  md: {
    box: "w-24 h-24",
    badge: "w-[72px] h-[72px] p-2",
    logoClass: "w-full h-auto",
    viewBox: 96,
    stroke: 4,
  },
  lg: {
    box: "w-32 h-32",
    badge: "w-24 h-24 p-2.5",
    logoClass: "w-full h-auto",
    viewBox: 128,
    stroke: 4.5,
  },
} as const;

export function InnovistaLoader({
  size = "lg",
  className = "",
  label = "Loading Perry Matilda",
}: InnovistaLoaderProps) {
  const uid = useId().replace(/:/g, "");
  const gradId = `innovista-ring-${uid}`;
  const cfg = SIZE_MAP[size];
  const center = cfg.viewBox / 2;
  const radius = center - cfg.stroke - 2;
  const circumference = 2 * Math.PI * radius;
  const arcLength = circumference * 0.72;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={label}
      data-testid="innovista-loader"
      className={`inline-flex flex-col items-center justify-center select-none ${className}`}
    >
      <div
        className={`relative inline-flex items-center justify-center ${cfg.box}`}
      >
        <svg
          viewBox={`0 0 ${cfg.viewBox} ${cfg.viewBox}`}
          className="absolute inset-0 w-full h-full innovista-spin-ring"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#0F766E" />
              <stop offset="52%" stopColor="#14B8A6" />
              <stop offset="100%" stopColor="#064E3B" />
            </linearGradient>
          </defs>
          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke="rgba(15, 23, 42, 0.16)"
            strokeWidth={cfg.stroke}
          />
          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke={`url(#${gradId})`}
            strokeWidth={cfg.stroke}
            strokeLinecap="round"
            strokeDasharray={`${arcLength} ${circumference}`}
          />
        </svg>

        <div
          className={`relative z-10 rounded-full overflow-hidden flex items-center justify-center perry-loader-shaded-disc ${cfg.badge}`}
        >
          <BrandLogo
            variant={size === "sm" ? "mark" : "full"}
            shaded
            className={`${cfg.logoClass} perry-loader-logo-shaded`}
            label={label}
          />
          <span
            aria-hidden="true"
            className="absolute inset-0 perry-loader-shade-scrim pointer-events-none"
          />
        </div>
      </div>
    </div>
  );
}

export function InnovistaSpinIndicator() {
  return (
    <span className="innovista-spin-indicator inline-flex items-center justify-center">
      <InnovistaLoader size="md" />
    </span>
  );
}

export default InnovistaLoader;
