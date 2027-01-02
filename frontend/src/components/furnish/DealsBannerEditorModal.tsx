import { useEffect, useState } from "react";
import { Modal, message } from "antd";
import {
  FiArrowDown,
  FiArrowUp,
  FiCopy,
  FiFilm,
  FiImage,
  FiLayers,
  FiPlus,
  FiSave,
  FiTrash2,
  FiUpload,
} from "react-icons/fi";
import { authFetch } from "../../utils/adminPortalHelpers";
import { PROMO_GRADIENT_PRESETS } from "../../../../shared/promoHelpers";
import {
  DEALS_BANNERS_UPDATED_EVENT,
  DEALS_BANNER_TRANSITION_OPTIONS,
  DEFAULT_DEALS_BANNER_CMS,
  normalizeDealsBannerCms,
  normalizeDealsBannerItem,
  reorderDealsBanners,
  type DealsBannerCmsPayload,
  type DealsBannerItem,
  type DealsBannerMediaType,
  type DealsBannerTransitionStyle,
} from "../../../../shared/dealsBannerHelpers";
import { DealsTicketBannerSurface } from "./DealsTicketBannerCarousel";

interface DealsBannerEditorModalProps {
  open: boolean;
  initialCms?: DealsBannerCmsPayload;
  onClose: () => void;
  onSaved?: (next: DealsBannerCmsPayload) => void;
}

export default function DealsBannerEditorModal({
  open,
  initialCms,
  onClose,
  onSaved,
}: DealsBannerEditorModalProps) {
  const [draft, setDraft] = useState<DealsBannerCmsPayload>(
    initialCms || DEFAULT_DEALS_BANNER_CMS
  );
  const [selectedId, setSelectedId] = useState<string>(
    (initialCms || DEFAULT_DEALS_BANNER_CMS).banners[0]?.id || ""
  );
  const [saving, setSaving] = useState(false);
  const [uploadingField, setUploadingField] = useState<"video" | "poster" | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    const loadLatest = async () => {
      try {
        const res = await authFetch("/api/deals-banners");
        if (!res.ok) throw new Error("fetch failed");
        const json = await res.json();
        const normalized = normalizeDealsBannerCms(json.data || json, initialCms || DEFAULT_DEALS_BANNER_CMS);
        if (!cancelled) {
          setDraft(normalized);
          setSelectedId((prev) =>
            normalized.banners.some((b) => b.id === prev)
              ? prev
              : normalized.banners[0]?.id || ""
          );
        }
      } catch {
        if (!cancelled && initialCms) {
          setDraft(initialCms);
          setSelectedId(initialCms.banners[0]?.id || "");
        }
      }
    };

    void loadLatest();
    return () => {
      cancelled = true;
    };
  }, [open, initialCms]);

  const selectedIndex = draft.banners.findIndex((b) => b.id === selectedId);
  const selectedBanner =
    (selectedIndex >= 0 ? draft.banners[selectedIndex] : draft.banners[0]) ||
    DEFAULT_DEALS_BANNER_CMS.banners[0];

  const updateSelectedBanner = (patch: Partial<DealsBannerItem>) => {
    setDraft((prev) => {
      const idx = prev.banners.findIndex((b) => b.id === selectedBanner.id);
      if (idx < 0) return prev;
      const nextBanners = [...prev.banners];
      nextBanners[idx] = { ...nextBanners[idx], ...patch };
      return { ...prev, banners: nextBanners };
    });
  };

  const handleAddBanner = () => {
    if (draft.banners.length >= 20) {
      message.warning("Maximum 20 banners allowed.");
      return;
    }
    const presetCycle = PROMO_GRADIENT_PRESETS[draft.banners.length % PROMO_GRADIENT_PRESETS.length];
    const newId = `banner-${Date.now().toString(36)}`;
    const created = normalizeDealsBannerItem(
      {
        id: newId,
        stubLabel: "DISCOUNT",
        kicker: "Limited Showroom Event",
        discountDisplay: "25% OFF",
        headline: "Save on bespoke seating & architectural collections",
        subtext: "Copy your voucher code at checkout or explore eligible showroom items.",
        voucherCode: `SAVE${20 + (draft.banners.length % 4) * 5}`,
        barcodeNumber: String(9102847510 + draft.banners.length),
        ctaLabel: "Shop Featured Deals",
        ctaHref: "/deals",
        palettePresetId: presetCycle.id,
        badgeType: presetCycle.badgeType,
        mediaType: "video",
        videoUrl: "/assets/homeslider/showcase-architectural.mp4",
        posterUrl: "/assets/furnish/hero_furnish_teal_sofa_1796498688500.jpg",
        overlayOpacity: 0.72,
        gradientAnimation: true,
        isActive: true,
        sortOrder: draft.banners.length,
      },
      draft.banners.length
    );
    setDraft((prev) => ({ ...prev, banners: [...prev.banners, created] }));
    setSelectedId(created.id);
  };

  const handleDuplicateBanner = (item: DealsBannerItem) => {
    if (draft.banners.length >= 20) {
      message.warning("Maximum 20 banners allowed.");
      return;
    }
    const clone: DealsBannerItem = {
      ...item,
      id: `banner-${Date.now().toString(36)}`,
      kicker: `${item.kicker} (Copy)`.slice(0, 90),
      sortOrder: draft.banners.length,
    };
    setDraft((prev) => ({ ...prev, banners: [...prev.banners, clone] }));
    setSelectedId(clone.id);
  };

  const handleDeleteBanner = (id: string) => {
    if (draft.banners.length <= 1) {
      message.warning("At least one banner must remain. Pause the carousel if you want to hide all banners.");
      return;
    }
    setDraft((prev) => {
      const remaining = prev.banners
        .filter((b) => b.id !== id)
        .map((b, i) => ({ ...b, sortOrder: i }));
      if (selectedId === id && remaining[0]) {
        setSelectedId(remaining[0].id);
      }
      return { ...prev, banners: remaining };
    });
  };

  const handleMove = (index: number, delta: number) => {
    const target = index + delta;
    if (target < 0 || target >= draft.banners.length) return;
    setDraft((prev) => reorderDealsBanners(prev, index, target));
  };

  const handleFileUpload = async (field: "video" | "poster", file: File | null) => {
    if (!file) return;
    setUploadingField(field);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("entityScope", "deals_banner_media");
      formData.append("title", `Deals Banner ${field}: ${selectedBanner.kicker}`);
      const res = await authFetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json.error || json.message || "Upload failed");
      }
      const uploadedUrl = json.url || json.secure_url || "";
      if (!uploadedUrl) throw new Error("Upload succeeded without file URL");
      if (field === "video") {
        updateSelectedBanner({ videoUrl: uploadedUrl, mediaType: "video" });
        message.success("Video uploaded for banner background");
      } else {
        updateSelectedBanner({
          posterUrl: uploadedUrl,
          mediaType: selectedBanner.mediaType === "gradient" ? "image" : selectedBanner.mediaType,
        });
        message.success("Poster image uploaded");
      }
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Could not upload media");
    } finally {
      setUploadingField(null);
    }
  };

  const handlePublish = async () => {
    setSaving(true);
    try {
      const payload = normalizeDealsBannerCms(draft, DEFAULT_DEALS_BANNER_CMS);
      const res = await authFetch("/api/deals-banners", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json.message || "Could not save deals banners");
      }
      const saved = normalizeDealsBannerCms(json.data || json, payload);
      setDraft(saved);
      window.dispatchEvent(new CustomEvent(DEALS_BANNERS_UPDATED_EVENT, { detail: saved }));
      onSaved?.(saved);
      message.success("Deals ticket banners published live");
      onClose();
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onCancel={onClose}
      footer={null}
      width={1080}
      destroyOnHidden
      title={
        <div className="flex items-center justify-between pr-8">
          <div>
            <div className="text-base font-extrabold text-slate-900">
              Deals Voucher Banner Studio
            </div>
            <div className="text-xs font-normal text-slate-500">
              Create multiple ticket-styled banners with gradient motion, background video, and carousel transitions.
            </div>
          </div>
        </div>
      }
    >
      <div className="space-y-5 pt-2">
        {/* Live Preview of Currently Selected Banner */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-semibold text-slate-700">Live Ticket Banner Preview</span>
            <span>
              {draft.banners.filter((b) => b.isActive).length} active of {draft.banners.length} banners
            </span>
          </div>
          <div className="p-2 bg-slate-50 rounded-2xl border border-slate-200/80">
            <DealsTicketBannerSurface banner={selectedBanner} previewMode />
          </div>
        </div>

        {/* Global Carousel Transition & Playback Controls */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
          <label className="space-y-1 text-xs">
            <span className="font-semibold text-slate-700 block">Transition Style</span>
            <select
              value={draft.transitionStyle}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  transitionStyle: e.target.value as DealsBannerTransitionStyle,
                }))
              }
              className="w-full px-2.5 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-800"
            >
              {DEALS_BANNER_TRANSITION_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 text-xs">
            <span className="font-semibold text-slate-700 flex justify-between">
              <span>Auto-Advance</span>
              <span className="font-mono text-[#0e4b5d]">
                {(draft.autoRotateMs / 1000).toFixed(1)}s
              </span>
            </span>
            <input
              type="range"
              min={3000}
              max={15000}
              step={500}
              value={draft.autoRotateMs}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, autoRotateMs: Number(e.target.value) }))
              }
              className="w-full accent-[#0e4b5d] mt-2"
            />
          </label>

          <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer pt-4">
            <input
              type="checkbox"
              checked={draft.pauseOnHover}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, pauseOnHover: e.target.checked }))
              }
              className="w-4 h-4 accent-[#0e4b5d]"
            />
            <span>Pause rotation on hover</span>
          </label>

          <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer pt-4">
            <input
              type="checkbox"
              checked={draft.enabled}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, enabled: e.target.checked }))
              }
              className="w-4 h-4 accent-[#0e4b5d]"
            />
            <span>Show carousel on Home</span>
          </label>
        </div>

        {/* Main 2-Column Split: Banner List + Selected Banner Editor */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left: Multiple Banners Stack */}
          <div className="lg:col-span-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700">
                Banners ({draft.banners.length})
              </span>
              <button
                type="button"
                onClick={handleAddBanner}
                className="no-btn-fx inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0e4b5d] hover:bg-[#09323e] text-white text-xs font-bold cursor-pointer"
              >
                <FiPlus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Add Banner</span>
              </button>
            </div>

            <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
              {draft.banners.map((item, idx) => {
                const isSelected = item.id === selectedBanner.id;
                const preset = PROMO_GRADIENT_PRESETS.find((p) => p.id === item.palettePresetId);
                return (
                  <div
                    key={item.id}
                    onClick={() => setSelectedId(item.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setSelectedId(item.id);
                      }
                    }}
                    className={`p-2.5 rounded-xl border transition-colors cursor-pointer ${
                      isSelected
                        ? "border-[#0e4b5d] bg-teal-50/60"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-7 h-7 rounded-lg shrink-0 border border-black/10"
                          style={{
                            background: preset
                              ? `linear-gradient(120deg, ${preset.palette.bodyStart}, ${preset.palette.bodyEnd})`
                              : "#0e4b5d",
                          }}
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold text-slate-900 truncate">
                            {item.discountDisplay} · {item.voucherCode || item.stubLabel}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate">
                            {item.kicker}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`text-[10px] font-bold shrink-0 ${
                          item.isActive ? "text-emerald-700" : "text-slate-400"
                        }`}
                      >
                        {item.isActive ? "Active" : "Paused"}
                      </span>
                    </div>

                    <div className="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between gap-1">
                      <span className="text-[10px] font-medium text-slate-500 capitalize">
                        {item.mediaType}
                      </span>
                      <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => handleMove(idx, -1)}
                          aria-label="Move banner up"
                          className="no-btn-fx p-1 rounded hover:bg-slate-200 text-slate-600 disabled:opacity-30 cursor-pointer"
                        >
                          <FiArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === draft.banners.length - 1}
                          onClick={() => handleMove(idx, 1)}
                          aria-label="Move banner down"
                          className="no-btn-fx p-1 rounded hover:bg-slate-200 text-slate-600 disabled:opacity-30 cursor-pointer"
                        >
                          <FiArrowDown className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDuplicateBanner(item)}
                          aria-label="Duplicate banner"
                          className="no-btn-fx p-1 rounded hover:bg-slate-200 text-slate-600 cursor-pointer"
                        >
                          <FiCopy className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteBanner(item.id)}
                          aria-label="Delete banner"
                          className="no-btn-fx p-1 rounded hover:bg-red-100 text-red-600 cursor-pointer"
                        >
                          <FiTrash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right: Selected Banner Configuration */}
          <div className="lg:col-span-8 space-y-4 border border-slate-200 rounded-xl p-4 bg-white">
            {/* Ticket Gradient Palette Swatches */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700">
                  Discount Ticket Gradient Theme
                </span>
                <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedBanner.isActive}
                    onChange={(e) => updateSelectedBanner({ isActive: e.target.checked })}
                    className="w-3.5 h-3.5 accent-[#0e4b5d]"
                  />
                  <span>Banner Active</span>
                </label>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                {PROMO_GRADIENT_PRESETS.slice(0, 10).map((preset) => {
                  const chosen = selectedBanner.palettePresetId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() =>
                        updateSelectedBanner({
                          palettePresetId: preset.id,
                          badgeType: preset.badgeType,
                        })
                      }
                      className={`no-btn-fx p-1.5 rounded-lg border text-left cursor-pointer transition-all ${
                        chosen
                          ? "border-[#0e4b5d] ring-2 ring-[#0e4b5d]/20"
                          : "border-slate-200 hover:border-slate-300"
                      }`}
                    >
                      <div
                        className="h-6 rounded-md w-full mb-1"
                        style={{
                          background: `linear-gradient(110deg, ${preset.palette.bodyStart}, ${
                            preset.palette.bodyVia || preset.palette.bodyEnd
                          }, ${preset.palette.bodyEnd})`,
                        }}
                      />
                      <div className="text-[10px] font-semibold text-slate-700 truncate">
                        {preset.name}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Background Animation Mode (Gradient / Video / Photo) */}
            <div className="space-y-3 pt-2 border-t border-slate-100">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-700">
                  Gradient &amp; Video Motion Layer
                </span>
                <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg">
                  {(
                    [
                      ["video", "Gradient + Video", FiFilm],
                      ["image", "Gradient + Photo", FiImage],
                      ["gradient", "Gradient Only", FiLayers],
                    ] as Array<[DealsBannerMediaType, string, typeof FiFilm]>
                  ).map(([mode, label, Icon]) => {
                    const active = selectedBanner.mediaType === mode;
                    return (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => updateSelectedBanner({ mediaType: mode })}
                        className={`no-btn-fx inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-bold cursor-pointer ${
                          active
                            ? "bg-white text-[#0e4b5d] shadow-xs"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        <Icon className="w-3 h-3" aria-hidden="true" />
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {selectedBanner.mediaType === "video" && (
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-700 block">
                      Background Video (.mp4 / .webm)
                    </label>
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={selectedBanner.videoUrl}
                        onChange={(e) => updateSelectedBanner({ videoUrl: e.target.value })}
                        placeholder="/assets/homeslider/showcase-architectural.mp4"
                        className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
                      />
                      <label className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer shrink-0">
                        <FiUpload className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{uploadingField === "video" ? "..." : "Upload"}</span>
                        <input
                          type="file"
                          accept="video/mp4,video/webm,video/quicktime"
                          className="hidden"
                          onChange={(e) => {
                            void handleFileUpload("video", e.target.files?.[0] || null);
                            e.target.value = "";
                          }}
                        />
                      </label>
                    </div>
                  </div>
                )}

                {selectedBanner.mediaType !== "gradient" && (
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-700 block">
                      {selectedBanner.mediaType === "video" ? "Video Poster / Fallback Image" : "Background Photo"}
                    </label>
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={selectedBanner.posterUrl}
                        onChange={(e) => updateSelectedBanner({ posterUrl: e.target.value })}
                        placeholder="/assets/furnish/hero_furnish_teal_sofa_1796498688500.jpg"
                        className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
                      />
                      <label className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer shrink-0">
                        <FiUpload className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{uploadingField === "poster" ? "..." : "Upload"}</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/avif"
                          className="hidden"
                          onChange={(e) => {
                            void handleFileUpload("poster", e.target.files?.[0] || null);
                            e.target.value = "";
                          }}
                        />
                      </label>
                    </div>
                  </div>
                )}

                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-slate-700 flex justify-between">
                    <span>Gradient Overlay Blend</span>
                    <span className="font-mono text-[#0e4b5d]">
                      {Math.round(selectedBanner.overlayOpacity * 100)}%
                    </span>
                  </label>
                  <input
                    type="range"
                    min={0.28}
                    max={0.92}
                    step={0.02}
                    value={selectedBanner.overlayOpacity}
                    onChange={(e) =>
                      updateSelectedBanner({ overlayOpacity: Number(e.target.value) })
                    }
                    className="w-full accent-[#0e4b5d]"
                  />
                </div>

                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer pt-4">
                  <input
                    type="checkbox"
                    checked={selectedBanner.gradientAnimation}
                    onChange={(e) =>
                      updateSelectedBanner({ gradientAnimation: e.target.checked })
                    }
                    className="w-4 h-4 accent-[#0e4b5d]"
                  />
                  <span>Animated gradient light sweep</span>
                </label>
              </div>
            </div>

            {/* Ticket Copy, Voucher & Action Fields */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100">
              <label className="space-y-1 text-xs">
                <span className="font-semibold text-slate-700 block">Discount Display *</span>
                <input
                  type="text"
                  value={selectedBanner.discountDisplay}
                  onChange={(e) => updateSelectedBanner({ discountDisplay: e.target.value })}
                  placeholder="30% OFF"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-bold"
                />
              </label>

              <label className="space-y-1 text-xs">
                <span className="font-semibold text-slate-700 block">Left Stub Label</span>
                <input
                  type="text"
                  value={selectedBanner.stubLabel}
                  onChange={(e) => updateSelectedBanner({ stubLabel: e.target.value })}
                  placeholder="DISCOUNT"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs uppercase"
                />
              </label>

              <label className="space-y-1 text-xs">
                <span className="font-semibold text-slate-700 block">Voucher Code</span>
                <input
                  type="text"
                  value={selectedBanner.voucherCode}
                  onChange={(e) => updateSelectedBanner({ voucherCode: e.target.value })}
                  placeholder="FURNISH30"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-mono uppercase"
                />
              </label>

              <label className="space-y-1 text-xs sm:col-span-2">
                <span className="font-semibold text-slate-700 block">Banner Headline *</span>
                <input
                  type="text"
                  value={selectedBanner.headline}
                  onChange={(e) => updateSelectedBanner({ headline: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
                />
              </label>

              <label className="space-y-1 text-xs">
                <span className="font-semibold text-slate-700 block">Kicker</span>
                <input
                  type="text"
                  value={selectedBanner.kicker}
                  onChange={(e) => updateSelectedBanner({ kicker: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
                />
              </label>

              <label className="space-y-1 text-xs sm:col-span-3">
                <span className="font-semibold text-slate-700 block">Supporting Line</span>
                <input
                  type="text"
                  value={selectedBanner.subtext}
                  onChange={(e) => updateSelectedBanner({ subtext: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
                />
              </label>

              <label className="space-y-1 text-xs">
                <span className="font-semibold text-slate-700 block">CTA Button Label</span>
                <input
                  type="text"
                  value={selectedBanner.ctaLabel}
                  onChange={(e) => updateSelectedBanner({ ctaLabel: e.target.value })}
                  placeholder="Explore All 40+ Deals"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
                />
              </label>

              <label className="space-y-1 text-xs">
                <span className="font-semibold text-slate-700 block">CTA Destination Route</span>
                <input
                  type="text"
                  value={selectedBanner.ctaHref}
                  onChange={(e) => updateSelectedBanner({ ctaHref: e.target.value })}
                  placeholder="/deals"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
                />
              </label>

              <label className="space-y-1 text-xs">
                <span className="font-semibold text-slate-700 block">Ticket Barcode #</span>
                <input
                  type="text"
                  value={selectedBanner.barcodeNumber}
                  onChange={(e) => updateSelectedBanner({ barcodeNumber: e.target.value })}
                  placeholder="1234567890"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-mono"
                />
              </label>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-200">
          <button
            type="button"
            onClick={onClose}
            className="no-btn-fx px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handlePublish()}
            className="no-btn-fx inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-[#0e4b5d] hover:bg-[#09323e] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
          >
            <FiSave className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{saving ? "Publishing..." : "Save & Publish Banners"}</span>
          </button>
        </div>
      </div>
    </Modal>
  );
}
