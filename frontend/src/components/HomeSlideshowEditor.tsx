import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type MouseEvent as ReactMouseEvent,
} from "react";
import { Link } from "react-router-dom";
import { message, Popconfirm, Switch } from "antd";
import {
  FiArrowDown,
  FiArrowUp,
  FiCrosshair,
  FiEdit2,
  FiEye,
  FiFilm,
  FiImage,
  FiMapPin,
  FiPlus,
  FiRotateCcw,
  FiSave,
  FiTrash2,
  FiUpload,
  FiX,
} from "react-icons/fi";
import AxiosConfig from "../Context/AxiosConfig";
import { FURNITURE_CATALOG } from "../data/furnitureCatalog";
import { formatLkr, LKR_RATE_PER_USD } from "../../../shared/currencyHelpers";
import {
  DEFAULT_DESIGNS_CATALOG,
  normalizeDesignItem,
  type DesignItem,
} from "../../../shared/productCatalogHelpers";
import {
  DEFAULT_HOME_DESCRIPTION,
  DEFAULT_HOME_EYEBROW,
  DEFAULT_HOME_HEADLINE,
  DEFAULT_HOME_SLIDESHOW_CMS,
  HOME_MEDIA_PRESETS,
  MAX_HOTSPOTS_PER_SLIDE,
  clampHomeSlideshowSpeedMs,
  deleteHomeSlide,
  inferMediaTypeFromUrl,
  moveHomeSlide,
  normalizeHomeSlideshowCms,
  parseVideoEmbedUrl,
  toggleHomeSlideActive,
  upsertHomeSlide,
  type HomeHeroHotspot,
  type HomeHeroSlide,
  type HomeSlideMediaType,
  type HomeSlideshowCmsPayload,
} from "../../../shared/homeSlideshowHelpers";
import HeroThemeEditor from "./HeroThemeEditor";
import {
  DEFAULT_HERO_THEME,
  describeHeroThemeSummary,
  normalizeHeroTheme,
  normalizeHexColor,
} from "../../../shared/heroThemeHelpers";

interface HomeSlideshowEditorProps {
  onCountChange?: (count: number) => void;
}

interface CatalogueOption {
  id: string;
  group: "Showroom Furniture" | "Architectural Systems";
  title: string;
  price: number;
  badgeLabel: string;
  linkTo: string;
}

export default function HomeSlideshowEditor({
  onCountChange,
}: HomeSlideshowEditorProps) {
  const [cms, setCms] = useState<HomeSlideshowCmsPayload>(
    DEFAULT_HOME_SLIDESHOW_CMS
  );
  const [designsCatalog, setDesignsCatalog] = useState<DesignItem[]>(() =>
    DEFAULT_DESIGNS_CATALOG.map((d) => normalizeDesignItem(d))
  );
  const [msgApi, msgContextHolder] = message.useMessage();
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [uploadingPoster, setUploadingPoster] = useState(false);

  const formRef = useRef<HTMLFormElement>(null);
  const onCountChangeRef = useRef(onCountChange);
  onCountChangeRef.current = onCountChange;
  const msgApiRef = useRef(msgApi);
  msgApiRef.current = msgApi;

  // Add / Edit slide form state
  const [editingSlideId, setEditingSlideId] = useState<string | null>(null);
  const [draftMediaType, setDraftMediaType] =
    useState<HomeSlideMediaType>("image");
  const [draftMediaUrl, setDraftMediaUrl] = useState(
    "/assets/furnish/hero_furnish_teal_sofa_1796498688500.jpg"
  );
  const [draftPosterUrl, setDraftPosterUrl] = useState(
    "/assets/furnish/hero_furnish_teal_sofa_1796498688500.jpg"
  );
  const [draftEyebrow, setDraftEyebrow] = useState("");
  const [draftHeadline, setDraftHeadline] = useState("");
  const [draftDescription, setDraftDescription] = useState("");
  const [draftEyebrowColor, setDraftEyebrowColor] = useState("");
  const [draftHeadlineColor, setDraftHeadlineColor] = useState("");
  const [draftDescriptionColor, setDraftDescriptionColor] = useState("");
  const [draftHotspots, setDraftHotspots] = useState<HomeHeroHotspot[]>([]);
  const [selectedHotspotIdx, setSelectedHotspotIdx] = useState<number | null>(
    null
  );
  const [pinPlacementMode, setPinPlacementMode] = useState(false);
  const [draftActive, setDraftActive] = useState(true);

  const loadSlideshowCms = useCallback(async () => {
    try {
      setLoading(true);
      const [cmsRes, designsRes] = await Promise.all([
        AxiosConfig.get<{ data?: Partial<HomeSlideshowCmsPayload> }>(
          "/api/home-slideshow"
        ),
        AxiosConfig.get<{ data?: Partial<DesignItem>[] }>("/designs/all", {
          params: { page: 1, limit: 100 },
        }).catch(() => null),
      ]);
      if (cmsRes.data?.data) {
        const normalized = normalizeHomeSlideshowCms(cmsRes.data.data);
        setCms(normalized);
        onCountChangeRef.current?.(normalized.slides.length);
      }
      if (Array.isArray(designsRes?.data?.data) && designsRes.data.data.length > 0) {
        setDesignsCatalog(
          designsRes.data.data.map((d) => normalizeDesignItem(d))
        );
      }
    } catch {
      msgApiRef.current.error("Could not load Home slideshow configuration.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSlideshowCms();
  }, [loadSlideshowCms]);

  const catalogueOptions = useMemo<CatalogueOption[]>(() => {
    const furnitureItems: CatalogueOption[] = FURNITURE_CATALOG.map((item) => ({
      id: item.id,
      group: "Showroom Furniture",
      title: item.name,
      price: item.price,
      badgeLabel: item.tag || item.category.toUpperCase(),
      linkTo: `/product/${encodeURIComponent(item.id)}`,
    }));

    const architecturalItems: CatalogueOption[] = designsCatalog.map((d) => ({
      id: String(d.DesignID),
      group: "Architectural Systems",
      title: d.Design_Name,
      price: 0,
      badgeLabel: d.Categories?.[0] || "Architectural System",
      linkTo: `/product/${encodeURIComponent(String(d.DesignID))}`,
    }));

    return [...furnitureItems, ...architecturalItems];
  }, [designsCatalog]);

  const uploadMediaFile = async (
    file: File
  ): Promise<{ url: string; mediaType: HomeSlideMediaType } | null> => {
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await AxiosConfig.post<{
        secure_url?: string;
        url?: string;
        mediaType?: string;
      }>("/api/upload", formData);
      const data = res.data;
      const url = data.secure_url || data.url;
      if (url) {
        const resolvedType =
          data.mediaType === "video" || file.type.startsWith("video/")
            ? "video"
            : inferMediaTypeFromUrl(url);
        return { url, mediaType: resolvedType };
      }
    } catch {
      // fallback below for reasonably sized images
    }
    if (file.type.startsWith("image/") && file.size < 4 * 1024 * 1024) {
      return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === "string") {
            resolve({ url: reader.result, mediaType: "image" });
          } else {
            resolve(null);
          }
        };
        reader.onerror = () => resolve(null);
        reader.readAsDataURL(file);
      });
    }
    return null;
  };

  const handleUploadSlideMedia = async (file: File | undefined) => {
    if (!file) return;
    setUploadingMedia(true);
    const uploaded = await uploadMediaFile(file);
    setUploadingMedia(false);
    if (!uploaded) {
      msgApi.error("File upload failed. Please try a smaller file or paste a URL.");
      return;
    }
    setDraftMediaUrl(uploaded.url);
    setDraftMediaType(uploaded.mediaType);
    msgApi.success(
      uploaded.mediaType === "video"
        ? "Video uploaded! Place + pins or fill headline & save slide."
        : "Image uploaded! Place + pins or fill headline & save slide."
    );
  };

  const handleUploadPoster = async (file: File | undefined) => {
    if (!file) return;
    setUploadingPoster(true);
    const uploaded = await uploadMediaFile(file);
    setUploadingPoster(false);
    if (!uploaded) {
      msgApi.error("Poster upload failed.");
      return;
    }
    setDraftPosterUrl(uploaded.url);
    msgApi.success("Poster thumbnail updated.");
  };

  const persistCms = async (
    nextPayload: HomeSlideshowCmsPayload,
    toastText: string
  ) => {
    try {
      setSaving(true);
      const res = await AxiosConfig.put<{ data?: Partial<HomeSlideshowCmsPayload> }>(
        "/api/home-slideshow",
        nextPayload
      );
      const saved = normalizeHomeSlideshowCms(res.data?.data || nextPayload);
      setCms(saved);
      onCountChangeRef.current?.(saved.slides.length);
      msgApiRef.current.success(toastText);
    } catch {
      msgApiRef.current.error("Could not save Home slideshow changes.");
    } finally {
      setSaving(false);
    }
  };

  const resetDraftForm = () => {
    setEditingSlideId(null);
    setDraftMediaType("image");
    setDraftMediaUrl("/assets/furnish/hero_furnish_teal_sofa_1796498688500.jpg");
    setDraftPosterUrl("/assets/furnish/hero_furnish_teal_sofa_1796498688500.jpg");
    setDraftEyebrow("");
    setDraftHeadline("");
    setDraftDescription("");
    setDraftEyebrowColor("");
    setDraftHeadlineColor("");
    setDraftDescriptionColor("");
    setDraftHotspots([]);
    setSelectedHotspotIdx(null);
    setPinPlacementMode(false);
    setDraftActive(true);
  };

  const handleStartEditSlide = (slide: HomeHeroSlide) => {
    setEditingSlideId(slide.id);
    setDraftMediaType(slide.mediaType);
    setDraftMediaUrl(slide.mediaUrl);
    setDraftPosterUrl(
      slide.posterUrl || "/assets/furnish/hero_furnish_teal_sofa_1796498688500.jpg"
    );
    setDraftEyebrow(slide.eyebrow || "");
    setDraftHeadline(slide.headline);
    setDraftDescription(slide.description);
    setDraftEyebrowColor(slide.eyebrowColor || "");
    setDraftHeadlineColor(slide.headlineColor || "");
    setDraftDescriptionColor(slide.descriptionColor || "");
    const clonedHotspots = (slide.hotspots || []).map((spot) => ({ ...spot }));
    setDraftHotspots(clonedHotspots);
    setSelectedHotspotIdx(clonedHotspots.length > 0 ? 0 : null);
    setPinPlacementMode(false);
    setDraftActive(slide.active !== false);
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  };

  const handleAddDraftHotspot = (initialX = 50, initialY = 58) => {
    if (draftHotspots.length >= MAX_HOTSPOTS_PER_SLIDE) {
      msgApi.warning(`Maximum ${MAX_HOTSPOTS_PER_SLIDE} + pins per slide.`);
      return;
    }
    const defaultOpt = catalogueOptions[0];
    const newSpot: HomeHeroHotspot = {
      id: `spot-${Date.now()}-${draftHotspots.length + 1}`,
      x: Math.min(96, Math.max(4, Math.round(initialX * 10) / 10)),
      y: Math.min(96, Math.max(4, Math.round(initialY * 10) / 10)),
      productId: defaultOpt?.id || "white-fabric-sofa",
      title: defaultOpt?.title || "White Fabric Sofa",
      price: defaultOpt?.price ?? 112.0,
      badgeLabel: defaultOpt?.badgeLabel || "Curated Piece",
      linkTo: defaultOpt?.linkTo || "/product/white-fabric-sofa",
    };
    const next = [...draftHotspots, newSpot];
    setDraftHotspots(next);
    setSelectedHotspotIdx(next.length - 1);
  };

  const handleUpdateDraftHotspot = (
    idx: number,
    patch: Partial<HomeHeroHotspot>
  ) => {
    setDraftHotspots((prev) =>
      prev.map((spot, i) => (i === idx ? { ...spot, ...patch } : spot))
    );
  };

  const handleRemoveDraftHotspot = (idx: number) => {
    setDraftHotspots((prev) => prev.filter((_, i) => i !== idx));
    setSelectedHotspotIdx((prevIdx) => {
      if (prevIdx === null) return null;
      if (prevIdx === idx) return draftHotspots.length > 1 ? 0 : null;
      return prevIdx > idx ? prevIdx - 1 : prevIdx;
    });
  };

  const handlePreviewCanvasClick = (e: ReactMouseEvent<HTMLDivElement>) => {
    if (!pinPlacementMode) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const xPct = Math.min(
      96,
      Math.max(4, Math.round(((e.clientX - rect.left) / rect.width) * 1000) / 10)
    );
    const yPct = Math.min(
      96,
      Math.max(4, Math.round(((e.clientY - rect.top) / rect.height) * 1000) / 10)
    );

    if (
      selectedHotspotIdx !== null &&
      selectedHotspotIdx >= 0 &&
      selectedHotspotIdx < draftHotspots.length
    ) {
      handleUpdateDraftHotspot(selectedHotspotIdx, { x: xPct, y: yPct });
      msgApi.success(`Moved pin #${selectedHotspotIdx + 1} to (${xPct}%, ${yPct}%)`);
    } else {
      handleAddDraftHotspot(xPct, yPct);
      msgApi.success(`Added + pin at (${xPct}%, ${yPct}%)`);
    }
    setPinPlacementMode(false);
  };

  const handleSubmitSlide = async (e: FormEvent) => {
    e.preventDefault();
    if (!draftMediaUrl.trim()) {
      msgApi.error("Please provide or upload an image or video.");
      return;
    }
    const nextSlides = upsertHomeSlide(
      cms.slides,
      {
        mediaType: draftMediaType,
        mediaUrl: draftMediaUrl.trim(),
        posterUrl: draftPosterUrl.trim(),
        eyebrow: draftEyebrow.trim() || DEFAULT_HOME_EYEBROW,
        headline: draftHeadline.trim() || DEFAULT_HOME_HEADLINE,
        description: draftDescription.trim() || DEFAULT_HOME_DESCRIPTION,
        eyebrowColor: draftEyebrowColor || undefined,
        headlineColor: draftHeadlineColor || undefined,
        descriptionColor: draftDescriptionColor || undefined,
        hotspots: draftHotspots,
        active: draftActive,
      },
      editingSlideId
    );
    const nextCms = normalizeHomeSlideshowCms({ ...cms, slides: nextSlides });
    await persistCms(
      nextCms,
      editingSlideId
        ? "Slide, + pins & letter colors updated!"
        : "New slide added & published!"
    );
    resetDraftForm();
  };

  const handleDeleteSlide = async (slide: HomeHeroSlide) => {
    if (cms.slides.length <= 1) {
      msgApi.warning("At least one slide must remain in the Home slideshow.");
      return;
    }
    const nextSlides = deleteHomeSlide(cms.slides, slide.id);
    const nextCms = normalizeHomeSlideshowCms({ ...cms, slides: nextSlides });
    if (editingSlideId === slide.id) {
      resetDraftForm();
    }
    await persistCms(nextCms, `Removed slide "${slide.headline}".`);
  };

  const handleMoveSlide = async (index: number, direction: -1 | 1) => {
    const moved = moveHomeSlide(cms.slides, index, direction);
    const nextCms = normalizeHomeSlideshowCms({ ...cms, slides: moved });
    setCms(nextCms);
    await persistCms(nextCms, "Slide order updated & published!");
  };

  const handleToggleSlideActive = async (slideId: string) => {
    const toggled = toggleHomeSlideActive(cms.slides, slideId);
    const nextCms = normalizeHomeSlideshowCms({ ...cms, slides: toggled });
    setCms(nextCms);
    await persistCms(nextCms, "Slide visibility updated!");
  };

  const handleSaveAllSettings = async () => {
    await persistCms(cms, "All Home slideshow settings, + pins & colors saved!");
  };

  const handleResetDefaults = async () => {
    await persistCms(
      DEFAULT_HOME_SLIDESHOW_CMS,
      "Home slideshow restored to defaults."
    );
    resetDraftForm();
  };

  const speedSeconds = Number((cms.slideshowSpeedMs / 1000).toFixed(1));
  const draftEmbedUrl =
    draftMediaType === "video" ? parseVideoEmbedUrl(draftMediaUrl) : null;

  const editingSlideIndex = editingSlideId
    ? cms.slides.findIndex((s) => s.id === editingSlideId)
    : -1;

  const selectedHotspot =
    selectedHotspotIdx !== null ? draftHotspots[selectedHotspotIdx] || null : null;

  const themeFallback = normalizeHeroTheme(cms.heroTheme, DEFAULT_HERO_THEME);

  return (
    <div className="space-y-6">
      {msgContextHolder}

      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div>
          <h3 className="text-sm font-bold text-slate-900 m-0">
            Landing Hero Slides, + Catalogue Pins &amp; Letter Colors ({cms.slides.length})
          </h3>
          <p className="text-xs text-slate-500 m-0 mt-0.5">
            Accessible to Admins, Product Managers, Catalogue Managers &amp; Showroom Staff.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:border-[#22577A] px-3 py-2 text-xs font-semibold text-[#22577A] no-underline transition-colors"
          >
            <FiEye className="text-xs" />
            <span>Preview Live Home</span>
          </Link>
          <button
            type="button"
            onClick={handleResetDefaults}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:border-slate-300 px-3 py-2 text-xs font-semibold text-slate-600 cursor-pointer transition-colors"
          >
            <FiRotateCcw className="text-xs" />
            <span>Reset</span>
          </button>
          <button
            type="button"
            disabled={saving || loading}
            onClick={handleSaveAllSettings}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#22577A] hover:bg-[#1a435f] px-4 py-2 text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
          >
            <FiSave className="text-xs" />
            <span>{saving ? "Saving..." : "Publish All"}</span>
          </button>
        </div>
      </div>

      {/* Add / Edit Slide (Media, Interactive + Pins & Per-Slide Letter Colors) */}
      <form
        ref={formRef}
        onSubmit={handleSubmitSlide}
        data-testid="home-slide-editor-form"
        className={`rounded-xl border bg-white p-4 sm:p-5 space-y-4 transition-colors ${
          editingSlideId ? "border-[#22577A] ring-2 ring-[#22577A]/10" : "border-slate-200"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <span className="text-sm font-bold text-slate-900">
            {editingSlideId
              ? `Editing Slide #${editingSlideIndex >= 0 ? editingSlideIndex + 1 : ""}`
              : "Add New Hero Slide"}
          </span>

          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
            <button
              type="button"
              onClick={() => setDraftMediaType("image")}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                draftMediaType === "image"
                  ? "bg-[#22577A] text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <FiImage className="text-xs" />
              <span>Image</span>
            </button>
            <button
              type="button"
              onClick={() => setDraftMediaType("video")}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                draftMediaType === "video"
                  ? "bg-[#22577A] text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <FiFilm className="text-xs" />
              <span>Video</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Interactive Pin Placement Preview + Upload */}
          <div className="lg:col-span-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-700">
                Scene &amp; + Pin Preview ({draftHotspots.length})
              </span>
              <button
                type="button"
                onClick={() => setPinPlacementMode((p) => !p)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                  pinPlacementMode
                    ? "bg-amber-500 text-white border-amber-500 animate-pulse"
                    : "bg-sky-50 text-[#22577A] border-[#3393B8]/40 hover:bg-sky-100"
                }`}
              >
                <FiCrosshair className="text-xs" />
                <span>
                  {pinPlacementMode
                    ? "Click image to place pin..."
                    : "Click Image to Place + Pin"}
                </span>
              </button>
            </div>

            <div className="relative aspect-video w-full overflow-hidden bg-slate-900 border border-slate-200 rounded-none">
              {draftMediaType === "video" ? (
                draftEmbedUrl ? (
                  <iframe
                    src={draftEmbedUrl}
                    title="Slide video preview"
                    className="w-full h-full border-0 pointer-events-none"
                  />
                ) : (
                  <video
                    key={draftMediaUrl}
                    src={draftMediaUrl}
                    poster={draftPosterUrl}
                    muted
                    loop
                    playsInline
                    className="w-full h-full object-cover"
                  />
                )
              ) : (
                <img
                  src={draftMediaUrl}
                  alt="Slide preview"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              )}

              {/* Subtle Letter Color Live Preview Overlay */}
              <div className="absolute inset-0 bg-gradient-to-r from-black/55 via-black/20 to-transparent pointer-events-none p-3 flex flex-col justify-start">
                <span
                  style={{
                    color:
                      draftEyebrowColor || themeFallback.eyebrowColor || "#67E8F9",
                  }}
                  className="text-[9px] font-bold uppercase tracking-widest truncate max-w-[75%]"
                >
                  {draftEyebrow || DEFAULT_HOME_EYEBROW}
                </span>
                <span
                  style={{
                    color: draftHeadlineColor || themeFallback.headlineColor,
                  }}
                  className="text-xs font-extrabold leading-tight truncate max-w-[75%]"
                >
                  {draftHeadline || DEFAULT_HOME_HEADLINE}
                </span>
                <span
                  style={{
                    color:
                      draftDescriptionColor || themeFallback.subheadlineColor,
                  }}
                  className="text-[9px] line-clamp-1 max-w-[75%]"
                >
                  {draftDescription || DEFAULT_HOME_DESCRIPTION}
                </span>
              </div>

              {/* Placement Click Catcher Layer */}
              {pinPlacementMode && (
                <div
                  onClick={handlePreviewCanvasClick}
                  className="absolute inset-0 z-20 cursor-crosshair bg-cyan-500/15 border-2 border-dashed border-cyan-300"
                  title="Click anywhere to set + pin coordinates"
                />
              )}

              {/* Existing Draft + Pins Rendered Live */}
              {draftHotspots.map((spot, idx) => {
                const isSel = selectedHotspotIdx === idx;
                return (
                  <button
                    key={spot.id}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedHotspotIdx(idx);
                      setPinPlacementMode(false);
                    }}
                    style={{ left: `${spot.x}%`, top: `${spot.y}%` }}
                    title={`${spot.title} (${spot.x}%, ${spot.y}%)`}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 z-30 w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold shadow-md cursor-pointer transition-transform ${
                      isSel
                        ? "bg-amber-400 text-slate-950 scale-125 ring-2 ring-white"
                        : "bg-white text-slate-900 hover:scale-110"
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 rounded-xl border border-[#3393B8]/40 bg-sky-50 hover:bg-sky-100 px-3 py-2 text-xs font-semibold text-[#22577A] cursor-pointer transition-colors">
                <FiUpload className="text-xs" />
                <span>{uploadingMedia ? "Uploading..." : "Upload Sofa / Media"}</span>
                <input
                  type="file"
                  accept="video/*,image/*"
                  className="hidden"
                  onChange={(e) => {
                    handleUploadSlideMedia(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
              </label>

              {draftMediaType === "video" && (
                <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:border-[#22577A] px-3 py-2 text-xs font-semibold text-slate-700 cursor-pointer transition-colors">
                  <FiImage className="text-xs" />
                  <span>{uploadingPoster ? "Uploading..." : "Poster"}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      handleUploadPoster(e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />
                </label>
              )}
            </div>

            <div>
              <label
                htmlFor="home-slide-preset"
                className="block text-[11px] font-semibold text-slate-600 mb-1"
              >
                Showroom &amp; Architectural Presets
              </label>
              <select
                id="home-slide-preset"
                value={
                  HOME_MEDIA_PRESETS.some((p) => p.url === draftMediaUrl)
                    ? draftMediaUrl
                    : ""
                }
                onChange={(e) => {
                  const chosen = HOME_MEDIA_PRESETS.find(
                    (p) => p.url === e.target.value
                  );
                  if (!chosen) return;
                  setDraftMediaType(chosen.mediaType);
                  setDraftMediaUrl(chosen.url);
                  if (chosen.posterUrl) setDraftPosterUrl(chosen.posterUrl);
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 bg-white focus:outline-none focus:border-[#3393B8]"
              >
                <option value="">Choose a preset image or video...</option>
                {HOME_MEDIA_PRESETS.map((preset) => (
                  <option key={preset.url} value={preset.url}>
                    [{preset.mediaType.toUpperCase()}] {preset.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Right Inputs + Per-Slide Letter Colors + Hotspot Editor */}
          <div className="lg:col-span-7 space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="home-slide-media-url"
                  className="block text-xs font-bold text-slate-700 mb-1"
                >
                  Media URL
                </label>
                <input
                  id="home-slide-media-url"
                  type="text"
                  value={draftMediaUrl}
                  onChange={(e) => {
                    const nextUrl = e.target.value;
                    setDraftMediaUrl(nextUrl);
                    if (inferMediaTypeFromUrl(nextUrl) === "video") {
                      setDraftMediaType("video");
                    }
                  }}
                  placeholder="/assets/furnish/hero_furnish_teal_sofa_1796498688500.jpg"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-[#3393B8]"
                />
              </div>

              <div>
                <label
                  htmlFor="home-slide-eyebrow"
                  className="block text-xs font-bold text-slate-700 mb-1"
                >
                  Collection Eyebrow Label
                </label>
                <input
                  id="home-slide-eyebrow"
                  type="text"
                  value={draftEyebrow}
                  onChange={(e) => setDraftEyebrow(e.target.value)}
                  placeholder={DEFAULT_HOME_EYEBROW}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-[#3393B8]"
                />
              </div>
            </div>

            {draftMediaType === "video" && (
              <div>
                <label
                  htmlFor="home-slide-poster-url"
                  className="block text-xs font-bold text-slate-700 mb-1"
                >
                  Video Poster URL
                </label>
                <input
                  id="home-slide-poster-url"
                  type="text"
                  value={draftPosterUrl}
                  onChange={(e) => setDraftPosterUrl(e.target.value)}
                  placeholder="/assets/homeslider/image1.jpg"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-[#3393B8]"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="home-slide-headline"
                className="block text-xs font-bold text-slate-700 mb-1"
              >
                Headline
              </label>
              <input
                id="home-slide-headline"
                type="text"
                value={draftHeadline}
                onChange={(e) => setDraftHeadline(e.target.value)}
                placeholder={DEFAULT_HOME_HEADLINE}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-[#3393B8]"
              />
            </div>

            <div>
              <label
                htmlFor="home-slide-description"
                className="block text-xs font-bold text-slate-700 mb-1"
              >
                Description
              </label>
              <textarea
                id="home-slide-description"
                rows={2}
                value={draftDescription}
                onChange={(e) => setDraftDescription(e.target.value)}
                placeholder={DEFAULT_HOME_DESCRIPTION}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-[#3393B8]"
              />
            </div>

            {/* Per-Slide Letter Colors Override */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-800">
                  Per-Slide Letter Colors (Optional Overrides)
                </span>
                {(draftEyebrowColor ||
                  draftHeadlineColor ||
                  draftDescriptionColor) && (
                  <button
                    type="button"
                    onClick={() => {
                      setDraftEyebrowColor("");
                      setDraftHeadlineColor("");
                      setDraftDescriptionColor("");
                    }}
                    className="text-[11px] font-semibold text-[#22577A] hover:underline cursor-pointer"
                  >
                    Use Global Theme Defaults
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {[
                  {
                    label: "Eyebrow Color",
                    val: draftEyebrowColor,
                    fallback: themeFallback.eyebrowColor || "#67E8F9",
                    setter: setDraftEyebrowColor,
                  },
                  {
                    label: "Headline Color",
                    val: draftHeadlineColor,
                    fallback: themeFallback.headlineColor,
                    setter: setDraftHeadlineColor,
                  },
                  {
                    label: "Description Color",
                    val: draftDescriptionColor,
                    fallback: themeFallback.subheadlineColor,
                    setter: setDraftDescriptionColor,
                  },
                ].map((item) => {
                  const activeHex = item.val || item.fallback;
                  return (
                    <div
                      key={item.label}
                      className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5"
                    >
                      <div className="min-w-0">
                        <div className="text-[10px] font-bold text-slate-600 truncate">
                          {item.label}
                        </div>
                        <div className="text-[10px] font-mono text-slate-500">
                          {item.val ? item.val : `Theme (${item.fallback})`}
                        </div>
                      </div>
                      <input
                        type="color"
                        aria-label={item.label}
                        value={normalizeHexColor(activeHex, "#FFFFFF")}
                        onChange={(e) =>
                          item.setter(normalizeHexColor(e.target.value, "#FFFFFF"))
                        }
                        className="w-7 h-7 rounded border border-slate-300 p-0 cursor-pointer shrink-0 bg-transparent"
                      />
                    </div>
                  );
                })}
              </div>
            </div>

            {/* + Catalogue Hotspot Pin Manager */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800">
                  <FiMapPin className="text-[#22577A]" />
                  <span>
                    Interactive + Catalogue Hotspots ({draftHotspots.length}/
                    {MAX_HOTSPOTS_PER_SLIDE})
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => handleAddDraftHotspot(50, 58)}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#22577A] hover:bg-[#1a435f] text-white px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
                >
                  <FiPlus className="text-xs" />
                  <span>Add + Pin</span>
                </button>
              </div>

              {draftHotspots.length === 0 ? (
                <p className="text-[11px] text-slate-500 m-0">
                  No + pins added to this slide yet. Click &ldquo;Add + Pin&rdquo; or
                  &ldquo;Click Image to Place + Pin&rdquo; to tag furniture or architectural items.
                </p>
              ) : (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap gap-1.5">
                    {draftHotspots.map((spot, idx) => (
                      <button
                        key={spot.id}
                        type="button"
                        onClick={() => setSelectedHotspotIdx(idx)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors ${
                          selectedHotspotIdx === idx
                            ? "bg-[#22577A] text-white border-[#22577A]"
                            : "bg-white text-slate-700 border-slate-200 hover:border-[#3393B8]"
                        }`}
                      >
                        <span>#{idx + 1}</span>
                        <span className="max-w-[140px] truncate">{spot.title}</span>
                      </button>
                    ))}
                  </div>

                  {selectedHotspot && selectedHotspotIdx !== null && (
                    <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-[#22577A] uppercase tracking-wider">
                          Editing Pin #{selectedHotspotIdx + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveDraftHotspot(selectedHotspotIdx)}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-600 hover:text-red-700 cursor-pointer"
                        >
                          <FiTrash2 className="text-xs" />
                          <span>Remove Pin</span>
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[10px] font-bold text-slate-600 mb-1">
                            Link to Catalogue Product
                          </label>
                          <select
                            value={
                              catalogueOptions.some(
                                (opt) => opt.id === selectedHotspot.productId
                              )
                                ? selectedHotspot.productId
                                : ""
                            }
                            onChange={(e) => {
                              const picked = catalogueOptions.find(
                                (o) => o.id === e.target.value
                              );
                              if (!picked) return;
                              handleUpdateDraftHotspot(selectedHotspotIdx, {
                                productId: picked.id,
                                title: picked.title,
                                price: picked.price,
                                badgeLabel: picked.badgeLabel,
                                linkTo: picked.linkTo,
                              });
                            }}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-900 bg-white focus:outline-none focus:border-[#3393B8]"
                          >
                            <option value="">Custom Product Link...</option>
                            <optgroup label="Showroom Furniture">
                              {catalogueOptions
                                .filter((o) => o.group === "Showroom Furniture")
                                .map((o) => (
                                  <option key={o.id} value={o.id}>
                                    {o.title} ({formatLkr(Math.round(o.price * LKR_RATE_PER_USD))})
                                  </option>
                                ))}
                            </optgroup>
                            <optgroup label="Architectural Systems">
                              {catalogueOptions
                                .filter((o) => o.group === "Architectural Systems")
                                .map((o) => (
                                  <option key={o.id} value={o.id}>
                                    {o.title}
                                  </option>
                                ))}
                            </optgroup>
                          </select>
                        </div>

                        <div>
                          <label className="block text-[10px] font-bold text-slate-600 mb-1">
                            Pin Display Title
                          </label>
                          <input
                            type="text"
                            value={selectedHotspot.title}
                            onChange={(e) =>
                              handleUpdateDraftHotspot(selectedHotspotIdx, {
                                title: e.target.value,
                              })
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-900"
                          />
                        </div>

                        <div>
                          <label className="block text-[10px] font-bold text-slate-600 mb-1">
                            Badge Label
                          </label>
                          <input
                            type="text"
                            value={selectedHotspot.badgeLabel || ""}
                            onChange={(e) =>
                              handleUpdateDraftHotspot(selectedHotspotIdx, {
                                badgeLabel: e.target.value,
                              })
                            }
                            placeholder="Curated Piece"
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-900"
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block text-[10px] font-bold text-slate-600 mb-1">
                              Base Price ({formatLkr(Math.round((selectedHotspot.price || 0) * LKR_RATE_PER_USD))})
                            </label>
                            <input
                              type="number"
                              min={0}
                              step="0.01"
                              value={selectedHotspot.price}
                              onChange={(e) =>
                                handleUpdateDraftHotspot(selectedHotspotIdx, {
                                  price: Math.max(0, Number(e.target.value) || 0),
                                })
                              }
                              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-900"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-bold text-slate-600 mb-1">
                              Catalogue Route
                            </label>
                            <input
                              type="text"
                              value={selectedHotspot.linkTo || ""}
                              onChange={(e) =>
                                handleUpdateDraftHotspot(selectedHotspotIdx, {
                                  linkTo: e.target.value,
                                })
                              }
                              placeholder="/product/white-fabric-sofa"
                              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-mono text-slate-900"
                            />
                          </div>
                        </div>

                        <div>
                          <div className="flex justify-between text-[10px] font-bold text-slate-600 mb-0.5">
                            <span>Horizontal X</span>
                            <span className="font-mono text-[#22577A]">
                              {selectedHotspot.x}%
                            </span>
                          </div>
                          <input
                            type="range"
                            min={4}
                            max={96}
                            step={0.5}
                            value={selectedHotspot.x}
                            onChange={(e) =>
                              handleUpdateDraftHotspot(selectedHotspotIdx, {
                                x: Number(e.target.value),
                              })
                            }
                            className="w-full accent-[#22577A]"
                          />
                        </div>

                        <div>
                          <div className="flex justify-between text-[10px] font-bold text-slate-600 mb-0.5">
                            <span>Vertical Y</span>
                            <span className="font-mono text-[#22577A]">
                              {selectedHotspot.y}%
                            </span>
                          </div>
                          <input
                            type="range"
                            min={4}
                            max={96}
                            step={0.5}
                            value={selectedHotspot.y}
                            onChange={(e) =>
                              handleUpdateDraftHotspot(selectedHotspotIdx, {
                                y: Number(e.target.value),
                              })
                            }
                            className="w-full accent-[#22577A]"
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <Switch
                  size="small"
                  checked={draftActive}
                  onChange={(checked) => setDraftActive(checked)}
                />
                <span>Visible on Home Hero</span>
              </label>

              <div className="flex items-center gap-2">
                {editingSlideId && (
                  <button
                    type="button"
                    onClick={resetDraftForm}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 cursor-pointer hover:bg-slate-50"
                  >
                    <FiX className="text-xs" />
                    <span>Cancel</span>
                  </button>
                )}
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#22577A] hover:bg-[#19435E] px-4 py-2 text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
                >
                  {editingSlideId ? (
                    <FiSave className="text-xs" />
                  ) : (
                    <FiPlus className="text-xs" />
                  )}
                  <span>{editingSlideId ? "Save Slide Changes" : "Add Slide to Hero"}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </form>

      {/* Hero Stats Cards, Speed & Kept Buttons Config */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <h4 className="text-sm font-bold text-slate-900 m-0">
            Slideshow Timing &amp; Hero Actions
          </h4>
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
            <span>Show Stats Counters</span>
            <Switch
              size="small"
              checked={cms.showStats}
              onChange={(checked) =>
                setCms((prev) => ({ ...prev, showStats: checked }))
              }
            />
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {cms.stats.map((stat, idx) => (
            <div
              key={stat.id}
              className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2"
            >
              <div className="text-[11px] font-bold text-[#22577A] uppercase tracking-wider">
                Stat #{idx + 1}
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <label
                    htmlFor={`stat-${stat.id}-number`}
                    className="block text-[11px] text-slate-500 mb-0.5"
                  >
                    Number
                  </label>
                  <input
                    id={`stat-${stat.id}-number`}
                    type="number"
                    min={0}
                    value={stat.number}
                    onChange={(e) => {
                      const val = Math.max(0, Number(e.target.value) || 0);
                      setCms((prev) => ({
                        ...prev,
                        stats: prev.stats.map((s) =>
                          s.id === stat.id ? { ...s, number: val } : s
                        ),
                      }));
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-900"
                  />
                </div>
                <div>
                  <label
                    htmlFor={`stat-${stat.id}-suffix`}
                    className="block text-[11px] text-slate-500 mb-0.5"
                  >
                    Suffix
                  </label>
                  <input
                    id={`stat-${stat.id}-suffix`}
                    type="text"
                    maxLength={4}
                    value={stat.suffix}
                    onChange={(e) => {
                      const val = e.target.value;
                      setCms((prev) => ({
                        ...prev,
                        stats: prev.stats.map((s) =>
                          s.id === stat.id ? { ...s, suffix: val } : s
                        ),
                      }));
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-900"
                  />
                </div>
              </div>
              <div>
                <label
                  htmlFor={`stat-${stat.id}-label`}
                  className="block text-[11px] text-slate-500 mb-0.5"
                >
                  Label
                </label>
                <input
                  id={`stat-${stat.id}-label`}
                  type="text"
                  value={stat.label}
                  onChange={(e) => {
                    const val = e.target.value;
                    setCms((prev) => ({
                      ...prev,
                      stats: prev.stats.map((s) =>
                        s.id === stat.id ? { ...s, label: val } : s
                      ),
                    }));
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-900"
                />
              </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
          <div>
            <label
              htmlFor="home-primary-btn"
              className="block text-[11px] font-bold text-slate-600 mb-1"
            >
              Primary Button Label
            </label>
            <input
              id="home-primary-btn"
              type="text"
              value={cms.primaryButtonLabel}
              onChange={(e) =>
                setCms((prev) => ({
                  ...prev,
                  primaryButtonLabel: e.target.value,
                }))
              }
              className="w-full px-3 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-900"
            />
          </div>
          <div>
            <label
              htmlFor="home-secondary-btn"
              className="block text-[11px] font-bold text-slate-600 mb-1"
            >
              Secondary Catalogue CTA
            </label>
            <input
              id="home-secondary-btn"
              type="text"
              value={cms.secondaryButtonLabel}
              onChange={(e) =>
                setCms((prev) => ({
                  ...prev,
                  secondaryButtonLabel: e.target.value,
                }))
              }
              className="w-full px-3 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-900"
            />
          </div>
          <div>
            <label
              htmlFor="home-slide-speed"
              className="block text-[11px] font-bold text-slate-600 mb-1"
            >
              Auto-Slide Interval ({speedSeconds}s)
            </label>
            <input
              id="home-slide-speed"
              type="range"
              min={2}
              max={25}
              step={0.5}
              value={speedSeconds}
              onChange={(e) =>
                setCms((prev) => ({
                  ...prev,
                  slideshowSpeedMs: clampHomeSlideshowSpeedMs(
                    Number(e.target.value) * 1000
                  ),
                }))
              }
              className="w-full accent-[#22577A] mt-1.5"
            />
          </div>
        </div>
      </div>

      {/* Global Hero Colors, Letter Colors & Overlay */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <h4 className="text-sm font-bold text-slate-900 m-0">
              Global Hero Letter Colors &amp; Scrim Theme
            </h4>
            {cms.heroOverlayEnabled && (
              <span className="text-xs text-slate-500">
                {describeHeroThemeSummary(cms.heroTheme)}
              </span>
            )}
          </div>
          <div className="flex items-center gap-3">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <span>Theme Overlay</span>
              <Switch
                size="small"
                checked={Boolean(cms.heroOverlayEnabled)}
                onChange={(checked) =>
                  setCms((prev) => ({
                    ...prev,
                    heroOverlayEnabled: checked,
                    heroTheme: normalizeHeroTheme(prev.heroTheme, DEFAULT_HERO_THEME),
                  }))
                }
              />
            </label>
            <button
              type="button"
              disabled={saving || loading}
              onClick={handleSaveAllSettings}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#22577A] hover:bg-[#19435E] px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
            >
              <FiSave className="text-xs" />
              <span>Save Colors</span>
            </button>
          </div>
        </div>

        <HeroThemeEditor
          compact
          value={cms.heroTheme || DEFAULT_HERO_THEME}
          onChange={(nextTheme) =>
            setCms((prev) => ({
              ...prev,
              heroTheme: nextTheme,
            }))
          }
          title="Letter Colors, Accent Pin & Scrim"
          previewEyebrow={cms.slides[0]?.eyebrow || DEFAULT_HOME_EYEBROW}
          previewHeadline={cms.slides[0]?.headline || DEFAULT_HOME_HEADLINE}
          previewSubheadline={
            cms.slides[0]?.description || DEFAULT_HOME_DESCRIPTION
          }
          previewImage={
            cms.slides[0]?.posterUrl ||
            "/assets/furnish/hero_furnish_teal_sofa_1796498688500.jpg"
          }
        />
      </div>

      {/* Slide Deck Manager List */}
      <div className="space-y-3" data-testid="home-slides-list">
        <div className="flex items-center justify-between">
          <h4 className="text-sm font-bold text-slate-900">
            Active Slides Deck ({cms.slides.length})
          </h4>
          <span className="text-xs text-slate-500">
            {cms.slides.filter((s) => s.mediaType === "video").length} videos ·{" "}
            {cms.slides.filter((s) => s.mediaType === "image").length} images
          </span>
        </div>

        <div className="space-y-3">
          {cms.slides.map((slide, idx) => {
            const embedSrc =
              slide.mediaType === "video"
                ? parseVideoEmbedUrl(slide.mediaUrl)
                : null;
            return (
              <div
                key={slide.id}
                className={`rounded-2xl border p-4 grid grid-cols-1 md:grid-cols-12 gap-4 items-center transition-colors ${
                  slide.active === false
                    ? "border-amber-200 bg-amber-50/35"
                    : "border-slate-200 bg-white"
                }`}
              >
                {/* Thumbnail / Video Preview */}
                <div className="md:col-span-3">
                  <div className="relative aspect-video w-full overflow-hidden bg-slate-900 border border-slate-200 rounded-none">
                    {slide.mediaType === "video" ? (
                      embedSrc ? (
                        <iframe
                          src={embedSrc}
                          title={slide.headline}
                          className="w-full h-full border-0 pointer-events-none"
                        />
                      ) : (
                        <video
                          src={slide.mediaUrl}
                          poster={slide.posterUrl}
                          muted
                          playsInline
                          className="w-full h-full object-cover"
                        />
                      )
                    ) : (
                      <img
                        src={slide.mediaUrl}
                        alt={slide.headline}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    )}
                  </div>
                </div>

                {/* Slide Meta */}
                <div className="md:col-span-6 space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-bold text-[#22577A]">
                      Slide #{idx + 1}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
                      {slide.mediaType === "video" ? (
                        <>
                          <FiFilm className="text-[11px]" /> Video
                        </>
                      ) : (
                        <>
                          <FiImage className="text-[11px]" /> Image
                        </>
                      )}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 font-semibold text-cyan-700">
                      <FiMapPin className="text-[11px]" />
                      {slide.hotspots?.length || 0} + pins
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{slide.active === false ? "Hidden" : "Visible"}</span>
                  </div>
                  {slide.eyebrow && (
                    <div className="text-[10px] font-bold uppercase tracking-wider text-cyan-700 truncate">
                      {slide.eyebrow}
                    </div>
                  )}
                  <div className="text-sm font-bold text-slate-900 truncate">
                    {slide.headline}
                  </div>
                  <p className="text-xs text-slate-600 line-clamp-2 m-0">
                    {slide.description}
                  </p>
                  <div className="text-[11px] text-slate-400 truncate">
                    {slide.mediaUrl}
                  </div>
                </div>

                {/* Row Actions */}
                <div className="md:col-span-3 flex flex-wrap md:justify-end items-center gap-1.5">
                  <button
                    type="button"
                    disabled={idx === 0}
                    aria-label={`Move Slide ${idx + 1} Up`}
                    onClick={() => handleMoveSlide(idx, -1)}
                    className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:border-[#22577A] disabled:opacity-40 flex items-center justify-center text-slate-700 cursor-pointer"
                  >
                    <FiArrowUp className="text-xs" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === cms.slides.length - 1}
                    aria-label={`Move Slide ${idx + 1} Down`}
                    onClick={() => handleMoveSlide(idx, 1)}
                    className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:border-[#22577A] disabled:opacity-40 flex items-center justify-center text-slate-700 cursor-pointer"
                  >
                    <FiArrowDown className="text-xs" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleSlideActive(slide.id)}
                    className="px-2.5 h-8 rounded-lg border border-slate-200 bg-white hover:border-[#22577A] text-xs font-semibold text-slate-700 cursor-pointer"
                  >
                    {slide.active === false ? "Show" : "Hide"}
                  </button>
                  <button
                    type="button"
                    aria-label={`Edit Slide ${idx + 1}: ${slide.headline}`}
                    onClick={() => handleStartEditSlide(slide)}
                    className="inline-flex items-center gap-1 px-2.5 h-8 rounded-lg border border-[#3393B8]/40 bg-sky-50 hover:bg-sky-100 text-xs font-semibold text-[#22577A] cursor-pointer"
                  >
                    <FiEdit2 className="text-xs" />
                    <span>Edit</span>
                  </button>
                  <Popconfirm
                    title={`Delete slide "${slide.headline}"?`}
                    okText="Delete"
                    cancelText="Cancel"
                    onConfirm={() => handleDeleteSlide(slide)}
                  >
                    <button
                      type="button"
                      disabled={cms.slides.length <= 1}
                      aria-label={`Delete Slide ${idx + 1}: ${slide.headline}`}
                      className="inline-flex items-center gap-1 px-2.5 h-8 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 disabled:opacity-40 text-xs font-semibold text-red-600 cursor-pointer"
                    >
                      <FiTrash2 className="text-xs" />
                      <span>Delete</span>
                    </button>
                  </Popconfirm>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
