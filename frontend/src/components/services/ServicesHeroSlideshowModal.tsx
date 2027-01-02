import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { Modal, message } from "antd";
import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Eye,
  EyeOff,
  Film,
  Image as ImageIcon,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import { authFetch } from "../../utils/adminPortalHelpers";
import {
  DEFAULT_SERVICES_HERO_CMS,
  SERVICES_HERO_MEDIA_PRESETS,
  SERVICES_HERO_SLIDES_UPDATED_EVENT,
  createBlankServicesHeroSlide,
  normalizeServicesHeroCms,
  reorderServicesHeroSlides,
  type ServicesHeroMediaType,
  type ServicesHeroSlide,
  type ServicesHeroSlidesCmsPayload,
  type ServicesHeroTransitionStyle,
} from "../../../../shared/servicesHeroSlidesHelpers";

interface ServicesHeroSlideshowModalProps {
  open: boolean;
  initialCms: ServicesHeroSlidesCmsPayload;
  onClose: () => void;
  onSaved: (updated: ServicesHeroSlidesCmsPayload) => void;
}

const TRANSITION_OPTIONS: Array<{ value: ServicesHeroTransitionStyle; label: string }> = [
  { value: "crossfade", label: "Crossfade" },
  { value: "glide", label: "Slide Glide" },
  { value: "zoom", label: "Zoom Reveal" },
];

export default function ServicesHeroSlideshowModal({
  open,
  initialCms,
  onClose,
  onSaved,
}: ServicesHeroSlideshowModalProps) {
  const [draft, setDraft] = useState<ServicesHeroSlidesCmsPayload>(initialCms);
  const [selectedId, setSelectedId] = useState<string>(initialCms.slides[0]?.id || "");
  const [saving, setSaving] = useState(false);
  const [uploadingField, setUploadingField] = useState<"media" | "poster" | null>(null);
  const mediaInputRef = useRef<HTMLInputElement | null>(null);
  const posterInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const normalized = normalizeServicesHeroCms(initialCms, DEFAULT_SERVICES_HERO_CMS);
    setDraft(normalized);
    setSelectedId(normalized.slides[0]?.id || "");
  }, [open, initialCms]);

  const selectedIndex = Math.max(
    0,
    draft.slides.findIndex((s) => s.id === selectedId)
  );
  const selectedSlide = draft.slides[selectedIndex] || draft.slides[0] || null;

  const updateSlide = (patch: Partial<ServicesHeroSlide>) => {
    if (!selectedSlide) return;
    setDraft((prev) => ({
      ...prev,
      slides: prev.slides.map((s) =>
        s.id === selectedSlide.id ? { ...s, ...patch } : s
      ),
    }));
  };

  const handleAddSlide = (mediaType: ServicesHeroMediaType) => {
    const fresh = createBlankServicesHeroSlide(mediaType);
    setDraft((prev) => ({
      ...prev,
      slides: [...prev.slides, fresh],
    }));
    setSelectedId(fresh.id);
  };

  const handleDuplicateSlide = (slide: ServicesHeroSlide) => {
    const copy: ServicesHeroSlide = {
      ...slide,
      id: `srv-slide-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: `${slide.title} (Copy)`,
    };
    setDraft((prev) => ({
      ...prev,
      slides: [...prev.slides, copy],
    }));
    setSelectedId(copy.id);
  };

  const handleDeleteSlide = (slideId: string) => {
    if (draft.slides.length <= 1) {
      message.warning("Keep at least one slide in the Services Centre slideshow.");
      return;
    }
    setDraft((prev) => {
      const remaining = prev.slides.filter((s) => s.id !== slideId);
      if (selectedId === slideId && remaining[0]) {
        setSelectedId(remaining[0].id);
      }
      return { ...prev, slides: remaining };
    });
  };

  const handleMoveSlide = (index: number, delta: number) => {
    const target = index + delta;
    if (target < 0 || target >= draft.slides.length) return;
    setDraft((prev) => ({
      ...prev,
      slides: reorderServicesHeroSlides(prev.slides, index, target),
    }));
  };

  const handleUploadFile = async (
    e: ChangeEvent<HTMLInputElement>,
    field: "media" | "poster"
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !selectedSlide) return;

    setUploadingField(field);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await authFetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      const json = (await res.json().catch(() => ({}))) as {
        url?: string;
        secure_url?: string;
        error?: string;
        message?: string;
      };
      if (!res.ok) {
        throw new Error(json.error || json.message || "Media upload failed");
      }
      const uploadedUrl = json.url || json.secure_url || "";
      if (!uploadedUrl) {
        throw new Error("Upload succeeded without a file URL");
      }

      if (field === "poster") {
        updateSlide({ poster: uploadedUrl });
        message.success("Poster image uploaded.");
      } else {
        const isVideoFile =
          file.type.startsWith("video/") ||
          /\.(mp4|webm|mov|m4v)$/i.test(file.name);
        updateSlide({
          src: uploadedUrl,
          mediaType: isVideoFile ? "video" : "image",
        });
        message.success(isVideoFile ? "Video slide uploaded." : "Image slide uploaded.");
      }
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Could not upload media");
    } finally {
      setUploadingField(null);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const normalized = normalizeServicesHeroCms(draft, DEFAULT_SERVICES_HERO_CMS);
      const res = await authFetch("/api/services-hero-slides", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(normalized),
      });
      const json = (await res.json().catch(() => ({}))) as {
        data?: ServicesHeroSlidesCmsPayload;
        message?: string;
      };
      if (!res.ok) {
        throw new Error(json.message || "Failed to publish slideshow");
      }
      const saved = normalizeServicesHeroCms(json.data || json, normalized);
      window.dispatchEvent(new CustomEvent(SERVICES_HERO_SLIDES_UPDATED_EVENT));
      onSaved(saved);
      message.success("Services Centre hero slideshow published live.");
      onClose();
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Could not save slideshow");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onCancel={onClose}
      footer={null}
      width={980}
      centered
      title={null}
      destroyOnClose
    >
      <div className="space-y-5 pt-1">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 pb-4">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#0e4b5d] block">
              Services Centre Hero Studio
            </span>
            <h2 className="text-lg font-extrabold uppercase tracking-[0.04em] text-neutral-950 m-0 mt-0.5">
              Images &amp; Videos Slideshow Manager
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleAddSlide("image")}
              className="px-3.5 py-2 rounded-none border border-neutral-900 bg-white hover:bg-neutral-950 hover:text-white text-neutral-950 text-[11px] font-extrabold uppercase tracking-[0.12em] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <ImageIcon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Add Image</span>
            </button>
            <button
              type="button"
              onClick={() => handleAddSlide("video")}
              className="px-3.5 py-2 rounded-none border border-[#0e4b5d] bg-[#0e4b5d] hover:bg-neutral-950 hover:border-neutral-950 text-white text-[11px] font-extrabold uppercase tracking-[0.12em] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <Film className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Add Video</span>
            </button>
          </div>
        </div>

        {/* Global Playback Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-neutral-50 border border-neutral-200 p-3.5">
          <div>
            <label className="block text-[10px] font-extrabold uppercase tracking-[0.12em] text-neutral-600 mb-1.5">
              Transition Style
            </label>
            <div className="flex gap-1">
              {TRANSITION_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setDraft((p) => ({ ...p, transitionStyle: opt.value }))}
                  className={`flex-1 px-2 py-1.5 rounded-none text-[10px] font-extrabold uppercase tracking-[0.08em] border cursor-pointer transition-colors ${
                    draft.transitionStyle === opt.value
                      ? "bg-neutral-950 text-white border-neutral-950"
                      : "bg-white text-neutral-700 border-neutral-300 hover:border-neutral-950"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label
              htmlFor="srv-hero-speed"
              className="block text-[10px] font-extrabold uppercase tracking-[0.12em] text-neutral-600 mb-1.5"
            >
              Slide Interval ({(draft.autoRotateMs / 1000).toFixed(1)}s)
            </label>
            <input
              id="srv-hero-speed"
              type="range"
              min={3000}
              max={15000}
              step={500}
              value={draft.autoRotateMs}
              onChange={(e) =>
                setDraft((p) => ({ ...p, autoRotateMs: Number(e.target.value) }))
              }
              className="w-full accent-[#0e4b5d] cursor-pointer"
            />
          </div>

          <div>
            <label
              htmlFor="srv-hero-scrim"
              className="block text-[10px] font-extrabold uppercase tracking-[0.12em] text-neutral-600 mb-1.5"
            >
              Dark Scrim ({Math.round(draft.overlayOpacity * 100)}%)
            </label>
            <input
              id="srv-hero-scrim"
              type="range"
              min={0.3}
              max={0.85}
              step={0.05}
              value={draft.overlayOpacity}
              onChange={(e) =>
                setDraft((p) => ({ ...p, overlayOpacity: Number(e.target.value) }))
              }
              className="w-full accent-[#0e4b5d] cursor-pointer"
            />
          </div>
        </div>

        {/* Main 2-Column Studio Body */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: Slide List */}
          <div className="lg:col-span-5 space-y-2 max-h-[430px] overflow-y-auto pr-1">
            <div className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-neutral-500">
              Slides ({draft.slides.length})
            </div>
            {draft.slides.map((slide, idx) => {
              const isSelected = selectedSlide?.id === slide.id;
              return (
                <div
                  key={slide.id}
                  className={`border p-2.5 flex items-center gap-2.5 transition-colors ${
                    isSelected
                      ? "border-neutral-950 bg-neutral-50"
                      : "border-neutral-200 bg-white hover:border-neutral-400"
                  } ${slide.isActive === false ? "opacity-60" : ""}`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedId(slide.id)}
                    className="flex-1 min-w-0 flex items-center gap-2.5 text-left bg-transparent border-0 p-0 cursor-pointer"
                  >
                    <div className="w-16 h-11 bg-neutral-900 shrink-0 overflow-hidden relative border border-neutral-200">
                      {slide.mediaType === "video" ? (
                        <video
                          src={slide.src}
                          poster={slide.poster}
                          muted
                          playsInline
                          preload="metadata"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <img
                          src={slide.src}
                          alt={slide.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      )}
                      <span className="absolute bottom-0.5 right-0.5 bg-neutral-950/85 text-white text-[8px] font-extrabold uppercase px-1 py-0.5">
                        {slide.mediaType === "video" ? "VID" : "IMG"}
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-extrabold text-neutral-950 truncate">
                        {idx + 1}. {slide.title}
                      </div>
                      <div className="text-[10px] text-neutral-500 truncate">
                        {slide.isActive ? "Active" : "Hidden"} ·{" "}
                        {slide.mediaType === "video" ? "Video clip" : "Photo"}
                      </div>
                    </div>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleMoveSlide(idx, -1)}
                      disabled={idx === 0}
                      aria-label={`Move slide ${idx + 1} up`}
                      className="p-1 border border-neutral-200 bg-white hover:border-neutral-950 text-neutral-700 disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMoveSlide(idx, 1)}
                      disabled={idx === draft.slides.length - 1}
                      aria-label={`Move slide ${idx + 1} down`}
                      className="p-1 border border-neutral-200 bg-white hover:border-neutral-950 text-neutral-700 disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          slides: prev.slides.map((s) =>
                            s.id === slide.id ? { ...s, isActive: !s.isActive } : s
                          ),
                        }))
                      }
                      aria-label={slide.isActive ? "Hide slide" : "Show slide"}
                      className="p-1 border border-neutral-200 bg-white hover:border-neutral-950 text-neutral-700 cursor-pointer"
                    >
                      {slide.isActive ? (
                        <Eye className="w-3 h-3" />
                      ) : (
                        <EyeOff className="w-3 h-3" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDuplicateSlide(slide)}
                      aria-label={`Duplicate slide ${idx + 1}`}
                      className="p-1 border border-neutral-200 bg-white hover:border-neutral-950 text-neutral-700 cursor-pointer"
                    >
                      <Copy className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteSlide(slide.id)}
                      aria-label={`Delete slide ${idx + 1}`}
                      className="p-1 border border-neutral-200 bg-white hover:border-rose-600 hover:text-rose-600 text-neutral-600 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Right: Selected Slide Inspector & Live Preview */}
          <div className="lg:col-span-7 space-y-4">
            {selectedSlide && (
              <>
                {/* Live Hero Mini Preview */}
                <div className="relative h-44 w-full overflow-hidden bg-neutral-950 border border-neutral-900">
                  {selectedSlide.mediaType === "video" ? (
                    <video
                      key={selectedSlide.src}
                      src={selectedSlide.src}
                      poster={selectedSlide.poster}
                      autoPlay
                      muted
                      loop
                      playsInline
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <img
                      src={selectedSlide.src}
                      alt={selectedSlide.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  )}
                  <div
                    aria-hidden="true"
                    className="absolute inset-0"
                    style={{
                      background: `linear-gradient(90deg, rgba(10,10,10,${Math.min(
                        0.92,
                        draft.overlayOpacity + 0.16
                      )}) 0%, rgba(10,10,10,${draft.overlayOpacity * 0.72}) 55%, rgba(10,10,10,${
                        draft.overlayOpacity * 0.45
                      }) 100%)`,
                    }}
                  />
                  <div className="absolute inset-x-0 bottom-0 p-4 text-white">
                    <span className="text-[9px] font-extrabold uppercase tracking-[0.16em] text-teal-300 block">
                      {selectedSlide.mediaType === "video" ? "VIDEO SLIDE" : "IMAGE SLIDE"} · PREVIEW
                    </span>
                    <div className="text-base font-extrabold uppercase tracking-[0.04em] mt-0.5 truncate">
                      {selectedSlide.title}
                    </div>
                    {selectedSlide.caption && (
                      <p className="text-[11px] text-neutral-200 m-0 mt-0.5 line-clamp-1">
                        {selectedSlide.caption}
                      </p>
                    )}
                  </div>
                </div>

                {/* Media Type Switch */}
                <div className="grid grid-cols-2 gap-2">
                  {(["image", "video"] as const).map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => updateSlide({ mediaType: type })}
                      className={`py-2 px-3 rounded-none border text-[11px] font-extrabold uppercase tracking-[0.12em] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                        selectedSlide.mediaType === type
                          ? "bg-neutral-950 text-white border-neutral-950"
                          : "bg-white text-neutral-700 border-neutral-300 hover:border-neutral-950"
                      }`}
                    >
                      {type === "video" ? (
                        <Film className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <ImageIcon className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      <span>{type === "video" ? "Video Clip" : "Photo Image"}</span>
                    </button>
                  ))}
                </div>

                {/* Media URL + Upload */}
                <div className="space-y-3">
                  <div>
                    <label
                      htmlFor="srv-slide-src"
                      className="block text-[10px] font-extrabold uppercase tracking-[0.12em] text-neutral-700 mb-1"
                    >
                      {selectedSlide.mediaType === "video"
                        ? "Video URL (.mp4 / .webm / .mov)"
                        : "Image URL (.jpg / .png / .webp)"}
                    </label>
                    <div className="flex gap-2">
                      <input
                        id="srv-slide-src"
                        type="text"
                        value={selectedSlide.src}
                        onChange={(e) => updateSlide({ src: e.target.value })}
                        placeholder={
                          selectedSlide.mediaType === "video"
                            ? "/uploads/showroom.mp4 or https://..."
                            : "/uploads/photo.jpg or https://..."
                        }
                        className="flex-1 min-w-0 px-3 py-2 rounded-none border border-neutral-300 focus:border-neutral-950 focus:outline-none text-xs"
                      />
                      <input
                        ref={mediaInputRef}
                        type="file"
                        accept={
                          selectedSlide.mediaType === "video"
                            ? "video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov,.m4v"
                            : "image/jpeg,image/png,image/webp,image/gif"
                        }
                        className="hidden"
                        onChange={(e) => void handleUploadFile(e, "media")}
                      />
                      <button
                        type="button"
                        disabled={uploadingField !== null}
                        onClick={() => mediaInputRef.current?.click()}
                        className="px-3.5 py-2 rounded-none bg-neutral-950 hover:bg-[#0e4b5d] text-white text-[11px] font-extrabold uppercase tracking-[0.12em] inline-flex items-center gap-1.5 cursor-pointer border-0 shrink-0 disabled:opacity-50"
                      >
                        <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{uploadingField === "media" ? "Uploading..." : "Upload"}</span>
                      </button>
                    </div>
                  </div>

                  {selectedSlide.mediaType === "video" && (
                    <div>
                      <label
                        htmlFor="srv-slide-poster"
                        className="block text-[10px] font-extrabold uppercase tracking-[0.12em] text-neutral-700 mb-1"
                      >
                        Poster Thumbnail Image (Optional Fallback)
                      </label>
                      <div className="flex gap-2">
                        <input
                          id="srv-slide-poster"
                          type="text"
                          value={selectedSlide.poster || ""}
                          onChange={(e) => updateSlide({ poster: e.target.value })}
                          placeholder="/assets/furnish/furnish_interior_vignette_1796498690440.jpg"
                          className="flex-1 min-w-0 px-3 py-2 rounded-none border border-neutral-300 focus:border-neutral-950 focus:outline-none text-xs"
                        />
                        <input
                          ref={posterInputRef}
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className="hidden"
                          onChange={(e) => void handleUploadFile(e, "poster")}
                        />
                        <button
                          type="button"
                          disabled={uploadingField !== null}
                          onClick={() => posterInputRef.current?.click()}
                          className="px-3.5 py-2 rounded-none border border-neutral-900 bg-white hover:bg-neutral-950 hover:text-white text-neutral-950 text-[11px] font-extrabold uppercase tracking-[0.12em] inline-flex items-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-50"
                        >
                          <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{uploadingField === "poster" ? "..." : "Poster"}</span>
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="srv-slide-title"
                        className="block text-[10px] font-extrabold uppercase tracking-[0.12em] text-neutral-700 mb-1"
                      >
                        Slide Headline
                      </label>
                      <input
                        id="srv-slide-title"
                        type="text"
                        maxLength={120}
                        value={selectedSlide.title}
                        onChange={(e) => updateSlide({ title: e.target.value })}
                        className="w-full px-3 py-2 rounded-none border border-neutral-300 focus:border-neutral-950 focus:outline-none text-xs"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="srv-slide-caption"
                        className="block text-[10px] font-extrabold uppercase tracking-[0.12em] text-neutral-700 mb-1"
                      >
                        Short Caption
                      </label>
                      <input
                        id="srv-slide-caption"
                        type="text"
                        maxLength={220}
                        value={selectedSlide.caption || ""}
                        onChange={(e) => updateSlide({ caption: e.target.value })}
                        className="w-full px-3 py-2 rounded-none border border-neutral-300 focus:border-neutral-950 focus:outline-none text-xs"
                      />
                    </div>
                  </div>

                  {/* Quick Showroom Presets */}
                  <div className="pt-1">
                    <span className="block text-[10px] font-extrabold uppercase tracking-[0.12em] text-neutral-500 mb-1.5">
                      Quick Showroom Presets
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {SERVICES_HERO_MEDIA_PRESETS.map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() =>
                            updateSlide({
                              mediaType: preset.mediaType,
                              src: preset.src,
                              poster: preset.poster,
                              title: preset.title,
                              caption: preset.caption,
                            })
                          }
                          className="px-2.5 py-1 rounded-none border border-neutral-300 bg-white hover:border-neutral-950 hover:bg-neutral-950 hover:text-white text-[10px] font-bold text-neutral-800 cursor-pointer transition-colors"
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-2.5 border-t border-neutral-200 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-none border border-neutral-300 hover:border-neutral-950 bg-white text-neutral-900 text-[11px] font-extrabold uppercase tracking-[0.12em] cursor-pointer transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className="px-6 py-2.5 rounded-none bg-neutral-950 hover:bg-[#0e4b5d] text-white text-[11px] font-extrabold uppercase tracking-[0.14em] inline-flex items-center gap-1.5 cursor-pointer border-0 transition-colors disabled:opacity-60"
          >
            <Check className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{saving ? "Publishing..." : "Publish Slideshow"}</span>
          </button>
        </div>
      </div>
    </Modal>
  );
}
