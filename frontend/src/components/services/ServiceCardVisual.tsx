import type { ServiceCardEffect, ServiceCardIconKey } from "../../../../shared/serviceCardConfig";
import { SERVICE_CARD_ICONS } from "./serviceCardIcons";

const PARTICLES = [
  { left: "16%", bottom: "18%", size: 4, dx: "10px", dur: "4.6s", delay: "0s" },
  { left: "34%", bottom: "12%", size: 5, dx: "-8px", dur: "5.4s", delay: "0.9s" },
  { left: "52%", bottom: "20%", size: 3, dx: "12px", dur: "4.2s", delay: "1.6s" },
  { left: "68%", bottom: "14%", size: 6, dx: "-6px", dur: "5.8s", delay: "0.4s" },
  { left: "78%", bottom: "28%", size: 4, dx: "14px", dur: "4.9s", delay: "2.1s" },
  { left: "86%", bottom: "16%", size: 5, dx: "-10px", dur: "5.1s", delay: "1.2s" },
  { left: "61%", bottom: "36%", size: 3, dx: "7px", dur: "4.4s", delay: "2.7s" },
  { left: "44%", bottom: "44%", size: 4, dx: "-12px", dur: "5.6s", delay: "0.7s" },
];

export function ServiceCardEffectLayer({
  effect,
  isDarkBackground,
}: {
  effect: ServiceCardEffect;
  isDarkBackground: boolean;
}) {
  if (effect === "none") return null;
  const tone = isDarkBackground ? "rgba(255,255,255," : "rgba(15,23,42,";

  if (effect === "particles") {
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        {PARTICLES.map((p, idx) => (
          <span
            key={idx}
            className="svc-particle absolute rounded-full"
            style={
              {
                left: p.left,
                bottom: p.bottom,
                width: `${p.size}px`,
                height: `${p.size}px`,
                backgroundColor: isDarkBackground ? "rgba(255,255,255,0.75)" : "rgba(14,75,93,0.4)",
                boxShadow: isDarkBackground
                  ? "0 0 10px rgba(255,255,255,0.7)"
                  : "0 0 6px rgba(14,75,93,0.28)",
                "--svc-dx": p.dx,
                "--svc-dur": p.dur,
                "--svc-delay": p.delay,
              } as React.CSSProperties
            }
          />
        ))}
      </div>
    );
  }

  if (effect === "floating-orbs") {
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <div
          className="svc-orb-a absolute -top-10 -right-10 h-44 w-44 rounded-full blur-2xl"
          style={{ background: isDarkBackground ? "rgba(255,255,255,0.2)" : "rgba(0,168,143,0.22)" }}
        />
        <div
          className="svc-orb-b absolute -bottom-12 right-14 h-36 w-36 rounded-full blur-2xl"
          style={{ background: isDarkBackground ? "rgba(255,255,255,0.14)" : "rgba(14,75,93,0.16)" }}
        />
      </div>
    );
  }

  if (effect === "grid-shimmer") {
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: `linear-gradient(${tone}0.08) 1px, transparent 1px), linear-gradient(90deg, ${tone}0.08) 1px, transparent 1px)`,
            backgroundSize: "26px 26px",
            maskImage: "radial-gradient(ellipse at 78% 50%, black 20%, transparent 80%)",
            WebkitMaskImage: "radial-gradient(ellipse at 78% 50%, black 20%, transparent 80%)",
          }}
        />
        <div
          className="svc-grid-sweep absolute top-0 bottom-0 w-24"
          style={{
            background: isDarkBackground
              ? "linear-gradient(90deg, transparent, rgba(255,255,255,0.16), transparent)"
              : "linear-gradient(90deg, transparent, rgba(14,75,93,0.09), transparent)",
          }}
        />
      </div>
    );
  }

  return null;
}

export function ServiceCard3DIcon({
  iconKey,
  effect,
  isDarkBackground,
  accentColor,
}: {
  iconKey: ServiceCardIconKey;
  effect: ServiceCardEffect;
  isDarkBackground: boolean;
  accentColor: string;
}) {
  const entry = SERVICE_CARD_ICONS[iconKey] || SERVICE_CARD_ICONS.compass;
  const Icon = entry.Icon;

  const pedestalBg = isDarkBackground
    ? "linear-gradient(145deg, rgba(255,255,255,0.28) 0%, rgba(255,255,255,0.08) 100%)"
    : "linear-gradient(145deg, #1f2937 0%, #090d16 100%)";

  const pedestalBorder = isDarkBackground
    ? "1px solid rgba(255,255,255,0.38)"
    : "1px solid rgba(15,23,42,0.18)";

  const pedestalShadow = isDarkBackground
    ? "0 24px 38px -12px rgba(0,0,0,0.45), inset 0 1px 1px rgba(255,255,255,0.55)"
    : "0 22px 34px -10px rgba(15,23,42,0.42), inset 0 2px 3px rgba(255,255,255,0.26)";

  return (
    <div
      className="relative flex h-28 w-28 sm:h-32 sm:w-32 items-center justify-center shrink-0 select-none"
      aria-hidden="true"
    >
      {effect === "pulse-ring" && (
        <>
          <span
            className="svc-pulse-ring absolute inset-2 rounded-full border-2"
            style={{ borderColor: isDarkBackground ? "rgba(255,255,255,0.42)" : "rgba(14,75,93,0.32)" }}
          />
          <span
            className="svc-pulse-ring-delay absolute inset-2 rounded-full border"
            style={{ borderColor: isDarkBackground ? "rgba(255,255,255,0.28)" : "rgba(0,168,143,0.28)" }}
          />
        </>
      )}

      {effect === "3d-spin" && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div
            className="svc-orbit-ring h-32 w-32 rounded-full border-2"
            style={{
              borderColor: isDarkBackground ? "rgba(255,255,255,0.55)" : "rgba(14,75,93,0.38)",
              boxShadow: isDarkBackground ? "0 0 18px rgba(255,255,255,0.25)" : "none",
            }}
          />
          <div
            className="svc-orbit-ring-reverse absolute h-24 w-24 rounded-full border border-dashed"
            style={{ borderColor: isDarkBackground ? "rgba(255,255,255,0.35)" : "rgba(0,168,143,0.4)" }}
          />
        </div>
      )}

      <div
        className="absolute bottom-2 h-5 w-20 rounded-full blur-md opacity-40"
        style={{ backgroundColor: isDarkBackground ? "#000000" : accentColor }}
      />

      <div
        className={`relative flex h-24 w-24 sm:h-[104px] sm:w-[104px] items-center justify-center rounded-[26px] backdrop-blur-md transition-transform duration-300 group-hover:scale-105 group-hover:-rotate-3 ${
          effect === "3d-spin" ? "svc-icon-3d-tilt" : "rotate-[8deg]"
        }`}
        style={{ background: pedestalBg, border: pedestalBorder, boxShadow: pedestalShadow }}
      >
        <div
          className="pointer-events-none absolute inset-x-3 top-1.5 h-6 rounded-full"
          style={{ background: "linear-gradient(180deg, rgba(255,255,255,0.42), rgba(255,255,255,0))" }}
        />
        <Icon
          className="h-12 w-12 sm:h-13 sm:w-13 text-white drop-shadow-[0_6px_12px_rgba(0,0,0,0.35)]"
          strokeWidth={1.65}
        />
      </div>
    </div>
  );
}
