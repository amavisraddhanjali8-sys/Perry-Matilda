import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { App as AntdApp } from "antd";
import { FiExternalLink, FiRotateCcw, FiSave } from "react-icons/fi";
import AxiosConfig from "../Context/AxiosConfig";
import { RibbonSpeedControl } from "./AdminAboutListEditors";
import {
  BRANDS_RIBBON_UPDATED_EVENT,
  DEFAULT_PARTNERS,
  DEFAULT_PARTNERS_RIBBON_SPEED,
  clampRibbonSpeed,
  sanitizeAboutImage,
  type PartnerItem,
} from "../../../shared/aboutContentHelpers";

interface HomeBrandsSpeedEditorProps {
  onSpeedSaved?: (speed: number) => void;
}

export default function HomeBrandsSpeedEditor({
  onSpeedSaved,
}: HomeBrandsSpeedEditorProps) {
  const { message } = AntdApp.useApp();
  const navigate = useNavigate();

  const [speed, setSpeed] = useState<number>(DEFAULT_PARTNERS_RIBBON_SPEED);
  const [savedSpeed, setSavedSpeed] = useState<number>(DEFAULT_PARTNERS_RIBBON_SPEED);
  const [partners, setPartners] = useState<PartnerItem[]>(DEFAULT_PARTNERS);
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const primaryRef = useRef<HTMLDivElement | null>(null);
  const cloneRef = useRef<HTMLDivElement | null>(null);
  const speedRef = useRef<number>(DEFAULT_PARTNERS_RIBBON_SPEED);
  const posRef = useRef<number>(0);

  useEffect(() => {
    speedRef.current = clampRibbonSpeed(speed, DEFAULT_PARTNERS_RIBBON_SPEED);
  }, [speed]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        setLoading(true);
        const res = await AxiosConfig.get<{
          partnersRibbonSpeed?: number;
          data?: Partial<PartnerItem>[];
        }>("/about/partners", { headers: { "x-no-cache": "true" } });
        if (!active || !res.data) return;

        const loadedSpeed = clampRibbonSpeed(
          res.data.partnersRibbonSpeed,
          DEFAULT_PARTNERS_RIBBON_SPEED
        );
        setSpeed(loadedSpeed);
        setSavedSpeed(loadedSpeed);
        onSpeedSaved?.(loadedSpeed);

        if (Array.isArray(res.data.data) && res.data.data.length > 0) {
          const clean = res.data.data
            .map((p, idx) => ({
              id: String(p.id || `partner-${idx}`),
              name: String(p.name || "").trim(),
              category: String(p.category || "Authorized Brand").trim(),
              description: String(p.description || "").trim(),
              logo: sanitizeAboutImage(String(p.logo || ""), ""),
              scale: typeof p.scale === "number" ? p.scale : 1,
            }))
            .filter((p) => p.name.length > 0);
          if (clean.length > 0) {
            setPartners(clean);
          }
        }
      } catch {
        message.error("Could not load brand sliding speed.");
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [message, onSpeedSaved]);

  const previewItems = useMemo(() => {
    const source = partners.length > 0 ? partners : DEFAULT_PARTNERS;
    const repeats = Math.max(1, Math.ceil(6 / source.length));
    const list: Array<{ partner: PartnerItem; key: string }> = [];
    for (let r = 0; r < repeats; r += 1) {
      for (const partner of source) {
        list.push({ partner, key: `${r}-${partner.id}` });
      }
    }
    return list;
  }, [partners]);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport || previewItems.length === 0) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
    if (prefersReduced) return;

    let rafId = 0;
    let lastTime: number | null = null;

    const tick = (now: number) => {
      const dt = lastTime === null ? 0 : Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const primary = primaryRef.current;
      const clone = cloneRef.current;
      const loopWidth =
        primary && clone && clone.offsetLeft > primary.offsetLeft
          ? clone.offsetLeft - primary.offsetLeft
          : primary?.offsetWidth ?? 0;

      if (loopWidth > 0 && !document.hidden) {
        posRef.current = (posRef.current + speedRef.current * dt) % loopWidth;
        viewport.scrollLeft = posRef.current;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [previewItems.length]);

  const handleSave = async () => {
    const clamped = clampRibbonSpeed(speed, DEFAULT_PARTNERS_RIBBON_SPEED);
    try {
      setSaving(true);
      const res = await AxiosConfig.put<{ partnersRibbonSpeed?: number }>(
        "/about/partners",
        { partnersRibbonSpeed: clamped }
      );
      const persisted = clampRibbonSpeed(res.data?.partnersRibbonSpeed ?? clamped, clamped);
      setSpeed(persisted);
      setSavedSpeed(persisted);
      onSpeedSaved?.(persisted);
      window.dispatchEvent(new Event(BRANDS_RIBBON_UPDATED_EVENT));
      message.success(`Brands We Sell sliding speed saved (${persisted} px/s).`);
    } catch {
      message.error("Could not save brand sliding speed.");
    } finally {
      setSaving(false);
    }
  };

  const hasUnsavedChanges = speed !== savedSpeed;

  return (
    <div className="space-y-5 max-w-4xl">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900 m-0">
            Brands We Sell — Sliding Speed
          </h3>
          <p className="text-xs text-slate-600 mt-1 m-0">
            Adjust how fast brand and partner logos glide across the homepage strip. Changes also stay in sync with the About page Partners ribbon.
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate("/EditVisionMission?tab=partners")}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:border-[#22577A] hover:text-[#22577A] text-xs font-semibold text-slate-700 transition-colors cursor-pointer whitespace-nowrap"
        >
          <span>Manage Brand Logos ({partners.length})</span>
          <FiExternalLink className="text-xs" />
        </button>
      </div>

      <RibbonSpeedControl
        id="home-brands-ribbon-speed"
        label="Sliding Speed"
        description="Choose a preset or enter a custom speed between 10 and 240 pixels per second."
        speed={speed}
        onChange={(next) => setSpeed(clampRibbonSpeed(next, DEFAULT_PARTNERS_RIBBON_SPEED))}
      />

      {/* Live Preview Strip */}
      <div className="rounded-xl border border-slate-200 bg-[#f8fafc] overflow-hidden">
        <div className="px-4 py-2.5 border-b border-slate-200/80 flex items-center justify-between gap-2 text-xs text-slate-600">
          <span className="font-semibold text-slate-800">Live preview</span>
          <span className="tabular-nums font-medium">
            {loading ? "Loading..." : `${speed} px/s`}
          </span>
        </div>

        <div className="relative py-6">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 w-10 bg-gradient-to-r from-[#f8fafc] to-transparent z-10"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-[#f8fafc] to-transparent z-10"
          />
          <div
            ref={viewportRef}
            aria-label="Live preview of brand logo sliding speed"
            className="brands-marquee-viewport overflow-hidden w-full"
          >
            <div className="flex w-max gap-12 px-6">
              <div ref={primaryRef} className="flex shrink-0 items-center gap-12">
                {previewItems.map(({ partner, key }) => (
                  <div
                    key={`p-${key}`}
                    className="flex items-center justify-center h-14 shrink-0"
                  >
                    {partner.logo ? (
                      <img
                        src={partner.logo}
                        alt={partner.name}
                        draggable={false}
                        referrerPolicy="no-referrer"
                        className="h-12 w-auto max-w-[200px] object-contain mix-blend-multiply"
                      />
                    ) : (
                      <span className="text-lg font-extrabold tracking-[0.16em] uppercase text-slate-800 whitespace-nowrap">
                        {partner.name}
                      </span>
                    )}
                  </div>
                ))}
              </div>
              <div
                ref={cloneRef}
                aria-hidden="true"
                className="flex shrink-0 items-center gap-12"
              >
                {previewItems.map(({ partner, key }) => (
                  <div
                    key={`c-${key}`}
                    className="flex items-center justify-center h-14 shrink-0"
                  >
                    {partner.logo ? (
                      <img
                        src={partner.logo}
                        alt=""
                        draggable={false}
                        referrerPolicy="no-referrer"
                        className="h-12 w-auto max-w-[200px] object-contain mix-blend-multiply"
                      />
                    ) : (
                      <span className="text-lg font-extrabold tracking-[0.16em] uppercase text-slate-800 whitespace-nowrap">
                        {partner.name}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5 pt-1">
        <button
          type="button"
          onClick={() => void handleSave()}
          disabled={saving || loading}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#22577A] hover:bg-[#19435E] text-white text-xs font-semibold cursor-pointer disabled:opacity-60 border-0 transition-colors"
        >
          <FiSave className="text-xs" />
          <span>{saving ? "Saving..." : "Save Speed"}</span>
        </button>

        <button
          type="button"
          onClick={() => setSpeed(DEFAULT_PARTNERS_RIBBON_SPEED)}
          disabled={saving || speed === DEFAULT_PARTNERS_RIBBON_SPEED}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-slate-200 bg-white hover:border-slate-300 text-slate-700 text-xs font-semibold cursor-pointer disabled:opacity-50 transition-colors"
        >
          <FiRotateCcw className="text-xs" />
          <span>Reset Default ({DEFAULT_PARTNERS_RIBBON_SPEED} px/s)</span>
        </button>

        {hasUnsavedChanges && (
          <span className="text-xs text-amber-700 font-medium">
            Unsaved change (currently saved: {savedSpeed} px/s)
          </span>
        )}
      </div>
    </div>
  );
}
