import React, { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { FiEdit3, FiSliders, FiCopy, FiCheck, FiArrowRight } from "react-icons/fi";
import { useFurniture } from "../../Context/useFurniture";
import { useAuth } from "../../Context/AuthContext";
import { isOperatorRole } from "../../../../shared/roleHelpers";
import AxiosConfig from "../../Context/AxiosConfig";
import {
  DEFAULT_BENTO_SECTION_CONFIG,
  getRadiusClasses,
  normalizeBentoSectionConfig,
  type BentoSectionConfig,
} from "../../../../shared/bentoTilesHelpers";
import BentoTilesEditorModal, {
  BENTO_TILES_UPDATED_EVENT,
} from "./BentoTilesEditorModal";

export default function FurnishBentoCategories() {
  const navigate = useNavigate();
  const { setSelectedCategory } = useFurniture();
  const { user } = useAuth();
  const isOperator = isOperatorRole(user?.role);

  const [config, setConfig] = useState<BentoSectionConfig>(DEFAULT_BENTO_SECTION_CONFIG);
  const [copiedCodeId, setCopiedCodeId] = useState<string | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);

  const fetchConfig = useCallback(async () => {
    try {
      const res = await AxiosConfig.get<{ data?: BentoSectionConfig }>("/api/bento-tiles", {
        headers: { "x-no-cache": "true" },
      });
      if (res.data?.data) {
        setConfig(normalizeBentoSectionConfig(res.data.data));
      }
    } catch {
      // Clean fallback to defaults if offline
    }
  }, []);

  useEffect(() => {
    void fetchConfig();
    const handleUpdate = (evt: Event) => {
      const custom = evt as CustomEvent<BentoSectionConfig>;
      if (custom.detail) {
        setConfig(normalizeBentoSectionConfig(custom.detail));
      } else {
        void fetchConfig();
      }
    };
    window.addEventListener(BENTO_TILES_UPDATED_EVENT, handleUpdate);
    return () => {
      window.removeEventListener(BENTO_TILES_UPDATED_EVENT, handleUpdate);
    };
  }, [fetchConfig]);

  const handleCopyCode = (code: string, id: string) => {
    if (!code) return;
    navigator.clipboard?.writeText(code);
    setCopiedCodeId(id);
    setTimeout(() => {
      setCopiedCodeId((prev) => (prev === id ? null : prev));
    }, 2200);
  };

  const handleCategoryClick = (cat?: string) => {
    if (!cat) return;
    setSelectedCategory(cat);
    navigate(`/shop?category=${encodeURIComponent(cat)}`);
  };

  const handleButtonClick = (btn: { url?: string; actionType?: string; couponCode?: string; id: string }, tileId: string) => {
    if (btn.actionType === "copy_coupon" && btn.couponCode) {
      handleCopyCode(btn.couponCode, tileId);
      return;
    }
    if (btn.url) {
      if (btn.url.startsWith("http")) {
        window.open(btn.url, "_blank", "noopener,noreferrer");
      } else if (btn.url.startsWith("#/")) {
        window.location.hash = btn.url.slice(1);
      } else {
        navigate(btn.url);
      }
    }
  };

  const radiusClasses = getRadiusClasses(config.cornerRadius);

  // Map gridColSpan (1-12) to responsive Tailwind grid classes
  const getColSpanClass = (span: number) => {
    switch (span) {
      case 12:
        return "md:col-span-12";
      case 7:
        return "md:col-span-7";
      case 6:
        return "md:col-span-6";
      case 5:
        return "md:col-span-5";
      case 4:
        return "md:col-span-4";
      case 8:
        return "md:col-span-8";
      default:
        return "md:col-span-6";
    }
  };

  const visibleTiles = config.tiles.filter((t) => t.isPublished !== false);

  return (
    <section className="w-full max-w-[1720px] mx-auto px-4 sm:px-6 md:px-8 lg:px-10 xl:px-12 py-8 sm:py-12 relative">
      {/* Section Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <span className="text-xs font-bold text-teal-800 uppercase tracking-widest block">
            {config.sectionTag || "CATEGORIES & COLLECTIONS"}
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mt-1">
            {config.sectionTitle || "Shop by Specialty Craft"}
          </h2>
          {config.sectionDescription && (
            <p className="text-xs sm:text-sm text-slate-500 mt-1 max-w-xl">
              {config.sectionDescription}
            </p>
          )}
        </div>

        {/* Quick Edit button in header for Admin / Ad Manager */}
        {isOperator && (
          <button
            type="button"
            onClick={() => setEditorOpen(true)}
            aria-label="Edit Craft Tiles & Ads"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-50 hover:bg-teal-100 border border-teal-200 text-teal-800 text-xs font-semibold shadow-xs transition-colors cursor-pointer"
          >
            <FiSliders className="text-xs" />
            <span>Edit Tiles &amp; Ads</span>
            <span className="text-[10px] px-1.5 py-0.2 bg-teal-600 text-white rounded font-mono">
              Radius: {config.cornerRadius}
            </span>
          </button>
        )}
      </div>

      {/* Bento Tiles Grid */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 sm:gap-6">
        {visibleTiles.map((tile) => {
          const isCopied = copiedCodeId === tile.id;
          const colSpanClass = getColSpanClass(tile.gridColSpan);

          // Motion effect class
          let motionClass = "hover:shadow-lg transition-all duration-300";
          if (tile.motionEffect === "float") {
            motionClass = "bento-motion-float hover:shadow-xl transition-all duration-300";
          } else if (tile.motionEffect === "pulse") {
            motionClass = "bento-motion-pulse hover:shadow-xl transition-all duration-300";
          } else if (tile.motionEffect === "tilt") {
            motionClass = "hover:scale-[1.015] hover:-rotate-[0.3deg] hover:shadow-xl transition-all duration-300";
          } else if (tile.motionEffect === "bounce_subtle") {
            motionClass = "hover:scale-[1.02] hover:shadow-xl transition-all duration-300";
          }

          const hasRibbonTop = tile.slidingRibbon?.enabled && tile.slidingRibbon.position !== "bottom";
          const hasRibbonBottom = tile.slidingRibbon?.enabled && tile.slidingRibbon.position === "bottom";

          return (
            <div
              key={tile.id}
              className={`${colSpanClass} ${radiusClasses.container} p-6 sm:p-8 relative overflow-hidden flex flex-col justify-between group ${motionClass} ${
                tile.isPromoAd ? "shadow-md" : ""
              }`}
              style={{
                background:
                  tile.isGradient && tile.bgGradientEnd
                    ? `linear-gradient(135deg, ${tile.bgColor}, ${tile.bgGradientEnd})`
                    : tile.bgColor,
                color: tile.textColor,
              }}
            >
              {/* Optional Shimmer Light Beam */}
              {tile.motionEffect === "shimmer" && (
                <div className="bento-shimmer-beam" />
              )}

              {/* Sliding Marquee Ribbon (Top) */}
              {hasRibbonTop && (
                <div
                  className="absolute top-0 left-0 right-0 overflow-hidden py-1 px-3 text-[10px] font-bold tracking-wider z-20 bento-sliding-ribbon-container shadow-xs"
                  style={{
                    background: tile.slidingRibbon!.bgColor,
                    color: tile.slidingRibbon!.textColor,
                    "--bento-ribbon-duration": `${tile.slidingRibbon!.speedSec || 16}s`,
                  } as React.CSSProperties}
                >
                  <div className="bento-sliding-ribbon-track">
                    <span className="pr-10">{tile.slidingRibbon!.text}</span>
                    <span className="pr-10">{tile.slidingRibbon!.text}</span>
                  </div>
                </div>
              )}

              {/* Decorative background aura for dark promo cards */}
              {tile.isPromoAd && (
                <div
                  aria-hidden="true"
                  className="absolute -right-8 -top-8 w-44 h-44 bg-teal-400/20 rounded-full blur-2xl pointer-events-none"
                />
              )}

              {/* Card Content Top Section */}
              <div
                className={`relative z-10 ${
                  tile.imageUrl ? "max-w-xs" : "w-full"
                } ${hasRibbonTop ? "pt-3.5" : ""}`}
              >
                {/* Badge Tag */}
                {tile.badgeText && (
                  <span
                    className={`inline-block text-[11px] font-bold px-2.5 py-1 ${radiusClasses.badge} shadow-xs mb-3`}
                    style={{
                      background: tile.badgeBgColor || "rgba(255, 255, 255, 0.85)",
                      color: tile.badgeTextColor || (tile.textColor === "#ffffff" ? "#fde047" : "#64748b"),
                      border: tile.isPromoAd ? "1px solid rgba(251, 191, 36, 0.3)" : undefined,
                    }}
                  >
                    {tile.badgeText}
                  </span>
                )}

                {/* Card Title */}
                <h3
                  className="text-2xl sm:text-3xl font-extrabold tracking-tight"
                  style={{ color: tile.textColor }}
                >
                  {tile.title}
                </h3>

                {/* Bullet Points / Subcategories / Description */}
                {tile.bulletPoints && tile.bulletPoints.length > 0 && (
                  <ul
                    className={`mt-3 space-y-1 text-xs sm:text-sm font-medium ${
                      tile.textColor === "#ffffff"
                        ? "text-cyan-100/90 leading-relaxed"
                        : "text-slate-500"
                    }`}
                  >
                    {tile.bulletPoints.map((point, idx) => (
                      <li key={idx}>{point}</li>
                    ))}
                  </ul>
                )}

                {/* Action Buttons & Links */}
                {tile.buttons && tile.buttons.length > 0 && !tile.isPromoAd && (
                  <div className="mt-6 flex flex-wrap items-center gap-2">
                    {tile.buttons.map((btn) => (
                      <button
                        key={btn.id}
                        type="button"
                        onClick={() =>
                          btn.actionType === "category" && tile.categorySlug
                            ? handleCategoryClick(tile.categorySlug)
                            : handleButtonClick(btn, tile.id)
                        }
                        className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold hover:underline cursor-pointer transition-transform group-hover:translate-x-0.5"
                        style={{ color: tile.accentColor || "#0e4b5d" }}
                      >
                        <span>{btn.label}</span>
                        <FiArrowRight className="text-sm transition-transform group-hover:translate-x-1" />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Product Image Crop (for Showcase Cards) */}
              {tile.imageUrl && (
                <div className="mt-4 md:mt-0 md:absolute md:right-4 md:bottom-4 md:w-3/5 max-w-[280px] lg:max-w-[380px] self-center group-hover:scale-105 transition-transform duration-500">
                  <img
                    src={tile.imageUrl}
                    alt={tile.imageAlt || tile.title}
                    className={`w-full h-auto object-contain drop-shadow-xl ${radiusClasses.image}`}
                    referrerPolicy="no-referrer"
                  />
                </div>
              )}

              {/* Promotional Banner Footer (with Coupon Code & Promo Buttons) */}
              {tile.isPromoAd && (
                <div
                  className={`mt-6 pt-4 border-t flex flex-wrap items-center justify-between gap-3 relative z-10 ${
                    tile.textColor === "#ffffff"
                      ? "border-white/10"
                      : "border-slate-200"
                  }`}
                >
                  {/* Coupon Code Pill */}
                  {tile.couponCode && (
                    <div
                      className={`px-3 py-2 ${radiusClasses.button} font-mono text-sm tracking-wider font-bold border flex items-center gap-2`}
                      style={{
                        background:
                          tile.textColor === "#ffffff"
                            ? "rgba(255, 255, 255, 0.12)"
                            : "rgba(0, 0, 0, 0.05)",
                        color:
                          tile.textColor === "#ffffff" ? "#fde047" : tile.accentColor,
                        borderColor:
                          tile.textColor === "#ffffff"
                            ? "rgba(255, 255, 255, 0.18)"
                            : "rgba(0, 0, 0, 0.1)",
                      }}
                    >
                      <span>{tile.couponCode}</span>
                    </div>
                  )}

                  {/* Buttons with links */}
                  <div className="flex items-center gap-2 ml-auto">
                    {tile.couponCode && (
                      <button
                        type="button"
                        onClick={() => handleCopyCode(tile.couponCode!, tile.id)}
                        className={`py-2 px-4 ${radiusClasses.button} text-xs font-bold transition-all cursor-pointer shadow-sm flex items-center gap-1.5 ${
                          tile.textColor === "#ffffff"
                            ? "bg-white text-slate-900 hover:bg-cyan-50"
                            : "bg-slate-900 text-white hover:bg-slate-800"
                        }`}
                      >
                        {isCopied ? (
                          <>
                            <FiCheck className="text-emerald-600" />
                            <span>Copied!</span>
                          </>
                        ) : (
                          <>
                            <FiCopy />
                            <span>{tile.couponLabel || "Copy Code"}</span>
                          </>
                        )}
                      </button>
                    )}

                    {tile.buttons &&
                      tile.buttons.map((b) => {
                        if (b.actionType === "copy_coupon") return null;
                        return (
                          <button
                            key={b.id}
                            type="button"
                            onClick={() => handleButtonClick(b, tile.id)}
                            className={`py-2 px-4 ${radiusClasses.button} text-xs font-bold transition-all cursor-pointer shadow-sm flex items-center gap-1.5 ${
                              b.variant === "white"
                                ? "bg-white text-slate-900 hover:bg-slate-100"
                                : b.variant === "dark"
                                ? "bg-slate-900 text-white hover:bg-slate-800"
                                : "text-white"
                            }`}
                            style={{
                              background:
                                b.variant === "primary"
                                  ? tile.accentColor
                                  : undefined,
                            }}
                          >
                            <span>{b.label}</span>
                          </button>
                        );
                      })}
                  </div>
                </div>
              )}

              {/* Sliding Marquee Ribbon (Bottom) */}
              {hasRibbonBottom && (
                <div
                  className="absolute bottom-0 left-0 right-0 overflow-hidden py-1 px-3 text-[10px] font-bold tracking-wider z-20 bento-sliding-ribbon-container shadow-xs"
                  style={{
                    background: tile.slidingRibbon!.bgColor,
                    color: tile.slidingRibbon!.textColor,
                    "--bento-ribbon-duration": `${tile.slidingRibbon!.speedSec || 16}s`,
                  } as React.CSSProperties}
                >
                  <div className="bento-sliding-ribbon-track">
                    <span className="pr-10">{tile.slidingRibbon!.text}</span>
                    <span className="pr-10">{tile.slidingRibbon!.text}</span>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Floating Action Button (Matches the circular floating pencil button in the screenshot) */}
      {isOperator && (
        <aside
          aria-label="Operator Quick Action"
          className="fixed right-4 sm:right-6 top-1/2 -translate-y-1/2 z-50 flex flex-col items-center gap-2"
        >
          <button
            type="button"
            onClick={() => setEditorOpen(true)}
            aria-label="Edit Craft Tiles & Ads"
            title="Edit Bento Craft Tiles, Reduced Radius, Colors & Promo Ads"
            className="w-12 h-12 rounded-full bg-slate-900 text-white hover:bg-teal-700 shadow-xl border-2 border-white/80 flex items-center justify-center cursor-pointer transition-all hover:scale-110 active:scale-95 group"
          >
            <FiEdit3 className="text-lg group-hover:rotate-12 transition-transform" />
          </button>
        </aside>
      )}

      {/* Interactive Modal for Editing Tiles, Radius, Colors, Ribbons & Ads */}
      <BentoTilesEditorModal
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        initialConfig={config}
        onConfigSaved={(saved) => setConfig(saved)}
      />
    </section>
  );
}
