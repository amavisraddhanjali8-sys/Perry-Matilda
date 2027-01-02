import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import {
  FiAward,
  FiCompass,
  FiGift,
  FiTag,
  FiTruck,
  FiX,
} from "react-icons/fi";
import AxiosConfig from "../../Context/AxiosConfig";
import {
  DEFAULT_TOP_RIBBON_CMS,
  normalizeTopRibbonCms,
  sanitizeRibbonHref,
  type TopRibbonCategory,
  type TopRibbonCmsPayload,
  type TopRibbonItem,
} from "../../../../shared/topRibbonHelpers";

interface TopPromoRibbonProps {
  overrideConfig?: TopRibbonCmsPayload;
  previewMode?: boolean;
}

const DISMISS_SESSION_KEY = "perry_top_ribbon_dismissed_v1";
export const TOP_RIBBON_UPDATED_EVENT = "perry-top-ribbon-updated";

function CategoryIcon({ category, color }: { category: TopRibbonCategory; color: string }) {
  const style = { color };
  switch (category) {
    case "DELIVERY":
      return <FiTruck className="w-3.5 h-3.5 shrink-0" style={style} aria-hidden="true" />;
    case "PROMOTION":
      return <FiTag className="w-3.5 h-3.5 shrink-0" style={style} aria-hidden="true" />;
    case "SERVICE":
      return <FiCompass className="w-3.5 h-3.5 shrink-0" style={style} aria-hidden="true" />;
    case "WARRANTY":
      return <FiAward className="w-3.5 h-3.5 shrink-0" style={style} aria-hidden="true" />;
    default:
      return <FiGift className="w-3.5 h-3.5 shrink-0" style={style} aria-hidden="true" />;
  }
}

function RibbonItemSegment({
  item,
  accentColor,
  textColor,
  previewMode,
}: {
  item: TopRibbonItem;
  accentColor: string;
  textColor: string;
  previewMode?: boolean;
}) {
  const targetHref = sanitizeRibbonHref(item.ctaUrl);
  const isExternal = /^https?:\/\//i.test(targetHref);

  return (
    <div className="inline-flex items-center gap-2 px-4 sm:px-6 whitespace-nowrap shrink-0">
      <CategoryIcon category={item.category} color={accentColor} />
      {item.badge && (
        <span
          className="text-[10px] font-bold uppercase tracking-[0.14em] shrink-0"
          style={{ color: accentColor }}
        >
          {item.badge}
        </span>
      )}
      <span className="text-[11.5px] sm:text-xs font-medium leading-none opacity-95">
        {item.message}
      </span>
      {item.promoCode && (
        <code
          className="font-mono text-[10.5px] font-bold px-1.5 py-0.5 rounded-none border leading-none tracking-wider"
          style={{
            color: accentColor,
            borderColor: `${accentColor}55`,
            backgroundColor: "rgba(255,255,255,0.08)",
          }}
        >
          {item.promoCode}
        </code>
      )}
      {item.ctaLabel && targetHref && (
        previewMode ? (
          <span
            className="text-[11px] font-semibold underline underline-offset-2 opacity-95"
            style={{ color: accentColor }}
          >
            {item.ctaLabel} →
          </span>
        ) : isExternal ? (
          <a
            href={targetHref}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[11px] font-semibold underline underline-offset-2 hover:opacity-100 opacity-90 transition-opacity no-underline hover:underline"
            style={{ color: accentColor }}
          >
            {item.ctaLabel} →
          </a>
        ) : (
          <Link
            to={targetHref}
            className="text-[11px] font-semibold underline underline-offset-2 hover:opacity-100 opacity-90 transition-opacity"
            style={{ color: accentColor, textDecorationColor: accentColor }}
          >
            {item.ctaLabel} →
          </Link>
        )
      )}
      <span
        className="ml-2 text-xs opacity-35 select-none"
        style={{ color: textColor }}
        aria-hidden="true"
      >
        •
      </span>
    </div>
  );
}

export default function TopPromoRibbon({
  overrideConfig,
  previewMode = false,
}: TopPromoRibbonProps) {
  const [fetchedConfig, setFetchedConfig] = useState<TopRibbonCmsPayload>(DEFAULT_TOP_RIBBON_CMS);
  const [dismissed, setDismissed] = useState<boolean>(() => {
    if (previewMode || typeof window === "undefined") return false;
    try {
      return window.sessionStorage.getItem(DISMISS_SESSION_KEY) === "1";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (overrideConfig) return;
    let active = true;

    const loadRibbon = async (bypassCache = false) => {
      try {
        const res = await AxiosConfig.get<{ data?: Partial<TopRibbonCmsPayload> }>("/api/top-ribbon", {
          ...(bypassCache ? { headers: { "x-no-cache": "true" } } : {}),
        });
        if (active && res.data?.data) {
          setFetchedConfig(normalizeTopRibbonCms(res.data.data, DEFAULT_TOP_RIBBON_CMS));
        }
      } catch {
        // Keep seeded default promotion & free-delivery items cleanly when offline
      }
    };

    void loadRibbon(false);

    const handleUpdated = (evt: Event) => {
      const customEvt = evt as CustomEvent<Partial<TopRibbonCmsPayload>>;
      if (customEvt.detail) {
        setFetchedConfig(normalizeTopRibbonCms(customEvt.detail, DEFAULT_TOP_RIBBON_CMS));
      } else {
        void loadRibbon(true);
      }
    };

    window.addEventListener(TOP_RIBBON_UPDATED_EVENT, handleUpdated);
    return () => {
      active = false;
      window.removeEventListener(TOP_RIBBON_UPDATED_EVENT, handleUpdated);
    };
  }, [overrideConfig]);

  const config = useMemo(
    () =>
      overrideConfig
        ? normalizeTopRibbonCms(overrideConfig, DEFAULT_TOP_RIBBON_CMS)
        : fetchedConfig,
    [overrideConfig, fetchedConfig]
  );

  const activeItems = useMemo(
    () => config.items.filter((item) => item.isActive),
    [config.items]
  );

  // Repeat items cleanly inside each track half so short lists still span wide viewports edge-to-edge
  const repeatedSegmentItems = useMemo(() => {
    if (activeItems.length === 0) return [];
    const copies = activeItems.length <= 1 ? 4 : activeItems.length === 2 ? 3 : activeItems.length === 3 ? 2 : 1;
    const expanded: TopRibbonItem[] = [];
    for (let c = 0; c < copies; c += 1) {
      for (const item of activeItems) {
        expanded.push(item);
      }
    }
    return expanded;
  }, [activeItems]);

  if (!config.enabled || activeItems.length === 0) {
    return null;
  }

  if (!previewMode && config.dismissible && dismissed) {
    return null;
  }

  const trackStyle = {
    "--ribbon-duration": `${config.speedSeconds}s`,
    animationDuration: `${config.speedSeconds}s`,
  } as CSSProperties;

  return (
    <div
      role="region"
      aria-label="Promotions and Delivery Services"
      data-pause-on-hover={config.pauseOnHover ? "true" : "false"}
      data-speed-seconds={config.speedSeconds}
      className="top-ribbon-marquee-root relative w-full h-8 sm:h-9 overflow-hidden flex items-center border-b border-white/10 select-none"
      style={{
        backgroundColor: config.backgroundColor,
        color: config.textColor,
      }}
    >
      {/* Left ambient editorial fade */}
      <div
        className="pointer-events-none absolute inset-y-0 left-0 w-6 sm:w-10 z-10"
        style={{
          background: `linear-gradient(to right, ${config.backgroundColor}, transparent)`,
        }}
        aria-hidden="true"
      />

      {/* Right ambient editorial fade */}
      <div
        className={`pointer-events-none absolute inset-y-0 ${
          config.dismissible && !previewMode ? "right-8" : "right-0"
        } w-6 sm:w-10 z-10`}
        style={{
          background: `linear-gradient(to left, ${config.backgroundColor}, transparent)`,
        }}
        aria-hidden="true"
      />

      {/* Infinite Right-to-Left Flowing Marquee Track */}
      <div className="top-ribbon-marquee-track items-center" style={trackStyle}>
        <div className="flex items-center shrink-0">
          {repeatedSegmentItems.map((item, idx) => (
            <RibbonItemSegment
              key={`a-${item.id}-${idx}`}
              item={item}
              accentColor={config.accentColor}
              textColor={config.textColor}
              previewMode={previewMode}
            />
          ))}
        </div>
        <div className="flex items-center shrink-0" aria-hidden="true">
          {repeatedSegmentItems.map((item, idx) => (
            <RibbonItemSegment
              key={`b-${item.id}-${idx}`}
              item={item}
              accentColor={config.accentColor}
              textColor={config.textColor}
              previewMode={previewMode}
            />
          ))}
        </div>
      </div>

      {config.dismissible && !previewMode && (
        <button
          type="button"
          onClick={() => {
            setDismissed(true);
            try {
              window.sessionStorage.setItem(DISMISS_SESSION_KEY, "1");
            } catch {
              // Ignore storage restrictions
            }
          }}
          aria-label="Dismiss promotion ribbon"
          className="absolute right-1.5 z-20 w-6 h-6 rounded-none flex items-center justify-center opacity-70 hover:opacity-100 hover:bg-white/10 transition-all cursor-pointer"
          style={{ color: config.textColor }}
        >
          <FiX className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}
