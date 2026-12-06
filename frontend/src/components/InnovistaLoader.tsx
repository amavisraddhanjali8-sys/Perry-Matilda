import { useId } from "react";

const PERRY_MATILDA_LOGO =
  "/assets/aistudio/WhatsApp_Image_2026-12-06_at_8.31.16_PM_f1ee92f5.jpeg";

export interface InnovistaLoaderProps {
  size?: "sm" | "md" | "lg";
  className?: string;
  label?: string;
}

const SIZE_MAP = {
  sm: {
    box: "w-14 h-14",
    badge: "w-10 h-10 p-1.5",
    viewBox: 56,
    stroke: 3.5,
  },
  md: {
    box: "w-20 h-20",
    badge: "w-14 h-14 p-2",
    viewBox: 80,
    stroke: 4,
  },
  lg: {
    box: "w-28 h-28",
    badge: "w-20 h-20 p-2.5",
    viewBox: 112,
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
              <stop offset="100%" stopColor="#22577A" />
            </linearGradient>
          </defs>
          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke="rgba(148, 163, 184, 0.22)"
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
          className={`relative z-10 rounded-full bg-white overflow-hidden flex items-center justify-center shadow-inner ${cfg.badge}`}
        >
          <img
            src={PERRY_MATILDA_LOGO}
            alt="Perry Matilda"
            className="w-full h-full object-contain perry-loader-logo-shaded"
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
