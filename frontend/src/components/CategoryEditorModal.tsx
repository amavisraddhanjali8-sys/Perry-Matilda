import { useEffect, useMemo, useRef, useState, type DragEvent } from "react";
import { App as AntdApp, Button, Input, Modal, Select, Slider, Switch } from "antd";
import {
  DeleteOutlined,
  PlusOutlined,
  SaveOutlined,
  SearchOutlined,
  UploadOutlined,
} from "@ant-design/icons";
import AxiosConfig from "../Context/AxiosConfig";
import CategoryCard from "./CategoryCard";
import HeroThemeEditor, { type HeroThemeCopySource } from "./HeroThemeEditor";
import { useFurniture } from "../Context/useFurniture";
import {
  buildLiveUnifiedItems,
  getUnifiedCanonicalId,
  toCategoryMatchable,
} from "../data/platformTaxonomy";
import { uploadCategoryImageFile } from "../utils/productMediaUpload";
import {
  DEFAULT_HERO_THEME,
  normalizeHeroTheme,
  type HeroThemeConfig,
} from "../../../shared/heroThemeHelpers";
import {
  clampSlideshowSpeedMs,
  type HeroSlide,
} from "../../../shared/aboutContentHelpers";
import {
  CATEGORIES_UPDATED_EVENT,
  FURNISH_ASSET_PRESETS,
  PRODUCT_ASSET_PRESETS,
  clampCategoryOverlayStrength,
  createDefaultCategorySlides,
  normalizeProductCategory,
  productAutoMatchesCategory,
  productMatchesProductCategory,
  sanitizeCategoryHex,
  sanitizeCategoryImage,
  sanitizeCategoryUrl,
  slugifyCategoryName,
  type CategoryButtonStyle,
  type CategoryImageFocalPoint,
  type CategorySecondaryAction,
  type CategorySubcategory,
  type ProductCategory,
} from "../../../shared/productCatalogHelpers";

export type CategoryEditorSection = "details" | "images" | "buttons" | "products" | "colors";

export interface CategoryEditorModalProps {
  open: boolean;
  onClose: () => void;
  category?: ProductCategory | null;
  allCategories?: ProductCategory[];
  defaultHeroTheme?: HeroThemeConfig;
  copySources?: HeroThemeCopySource[];
  initialSection?: CategoryEditorSection;
  onSaved?: (saved: ProductCategory) => void;
  onApplyThemeToAll?: (theme: HeroThemeConfig) => Promise<void>;
  applyingToAll?: boolean;
}

const FOCAL_OPTIONS: Array<{ value: CategoryImageFocalPoint; label: string }> = [
  { value: "center", label: "Center" },
  { value: "top", label: "Top" },
  { value: "bottom", label: "Bottom" },
  { value: "left", label: "Left" },
  { value: "right", label: "Right" },
];

const BUTTON_STYLE_OPTIONS: Array<{ value: CategoryButtonStyle; label: string }> = [
  { value: "white", label: "White Classic (Reference)" },
  { value: "dark", label: "Solid Black" },
  { value: "outline", label: "White Outline" },
  { value: "brand", label: "Brand Teal" },
];

export default function CategoryEditorModal({
  open,
  onClose,
  category,
  allCategories = [],
  defaultHeroTheme = DEFAULT_HERO_THEME,
  copySources,
  initialSection = "details",
  onSaved,
  onApplyThemeToAll,
  applyingToAll = false,
}: CategoryEditorModalProps) {
  const { message } = AntdApp.useApp();
  const { products, designProducts, formatPrice, unifiedVersion } = useFurniture();
  const scrollBodyRef = useRef<HTMLDivElement | null>(null);

  const [saving, setSaving] = useState(false);
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
  const [dragTarget, setDragTarget] = useState<"cover" | "hover" | null>(null);
  const [simulateHover, setSimulateHover] = useState(false);
  const [showArchPresets, setShowArchPresets] = useState(false);
  const [showAdvancedHero, setShowAdvancedHero] = useState(false);

  // Form fields
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [badgeText, setBadgeText] = useState("");
  const [tagline, setTagline] = useState("");
  const [description, setDescription] = useState("");
  const [coverImage, setCoverImage] = useState(FURNISH_ASSET_PRESETS[0].url);
  const [hoverImage, setHoverImage] = useState("");
  const [imageFocalPoint, setImageFocalPoint] = useState<CategoryImageFocalPoint>("center");
  const [overlayStrength, setOverlayStrength] = useState(62);
  const [ctaLabel, setCtaLabel] = useState("SHOP NOW");
  const [ctaUrl, setCtaUrl] = useState("");
  const [buttonStyle, setButtonStyle] = useState<CategoryButtonStyle>("white");
  const [buttonBgColor, setButtonBgColor] = useState("");
  const [buttonTextColor, setButtonTextColor] = useState("");
  const [showSecondaryCta, setShowSecondaryCta] = useState(true);
  const [secondaryCtaLabel, setSecondaryCtaLabel] = useState("Request Quote");
  const [secondaryCtaAction, setSecondaryCtaAction] = useState<CategorySecondaryAction>("quote");
  const [secondaryCtaUrl, setSecondaryCtaUrl] = useState("");
  const [subcategories, setSubcategories] = useState<CategorySubcategory[]>([]);
  const [newSubName, setNewSubName] = useState("");
  const [linkedProductIds, setLinkedProductIds] = useState<string[]>([]);
  const [productQuery, setProductQuery] = useState("");
  const [featured, setFeatured] = useState(true);
  const [isActive, setIsActive] = useState(true);
  const [specsText, setSpecsText] = useState("");
  const [slideshowSpeedMs, setSlideshowSpeedMs] = useState(4500);
  const [heroSlides, setHeroSlides] = useState<HeroSlide[]>([]);
  const [heroTheme, setHeroTheme] = useState<HeroThemeConfig>(DEFAULT_HERO_THEME);

  useEffect(() => {
    if (!open) return;
    setSimulateHover(false);
    setDragTarget(null);
    setProductQuery("");
    setNewSubName("");
    setShowAdvancedHero(initialSection === "colors");

    if (category) {
      const norm = normalizeProductCategory(category);
      setEditingId(norm.CategoryID);
      setName(norm.name);
      setSlug(norm.slug);
      setBadgeText(norm.badgeText || "");
      setTagline(norm.tagline);
      setDescription(norm.description);
      setCoverImage(norm.coverImage);
      setHoverImage(norm.hoverImage || "");
      setImageFocalPoint(norm.imageFocalPoint || "center");
      setOverlayStrength(norm.overlayStrength ?? 62);
      setCtaLabel(norm.ctaLabel || "SHOP NOW");
      setCtaUrl(norm.ctaUrl || "");
      setButtonStyle(norm.buttonStyle || "white");
      setButtonBgColor(norm.buttonBgColor || "");
      setButtonTextColor(norm.buttonTextColor || "");
      setShowSecondaryCta(norm.showSecondaryCta !== false);
      setSecondaryCtaLabel(norm.secondaryCtaLabel || "Request Quote");
      setSecondaryCtaAction(norm.secondaryCtaAction || "quote");
      setSecondaryCtaUrl(norm.secondaryCtaUrl || "");
      setSubcategories((norm.subcategories || []).map((s) => ({ ...s })));
      setLinkedProductIds([...(norm.linkedProductIds || [])]);
      setFeatured(norm.featured);
      setIsActive(norm.isActive !== false);
      setSpecsText((norm.specHighlights || []).join(", "));
      setSlideshowSpeedMs(norm.slideshowSpeedMs || 4500);
      setHeroTheme(normalizeHeroTheme(norm.heroTheme, defaultHeroTheme));
      setHeroSlides(
        norm.heroSlides?.length
          ? norm.heroSlides.map((s) => ({ ...s }))
          : createDefaultCategorySlides(norm.name, norm.tagline, norm.coverImage)
      );
    } else {
      const preset = FURNISH_ASSET_PRESETS[allCategories.length % FURNISH_ASSET_PRESETS.length];
      setEditingId(null);
      setName("");
      setSlug("");
      setBadgeText("");
      setTagline("");
      setDescription("");
      setCoverImage(preset.url);
      setHoverImage("");
      setImageFocalPoint("center");
      setOverlayStrength(62);
      setCtaLabel("SHOP NOW");
      setCtaUrl("");
      setButtonStyle("white");
      setButtonBgColor("");
      setButtonTextColor("");
      setShowSecondaryCta(true);
      setSecondaryCtaLabel("Request Quote");
      setSecondaryCtaAction("quote");
      setSecondaryCtaUrl("");
      setSubcategories([]);
      setLinkedProductIds([]);
      setFeatured(true);
      setIsActive(true);
      setSpecsText("Handcrafted Frames, Curated Finishes, 5-Year Warranty");
      setSlideshowSpeedMs(4500);
      setHeroTheme(normalizeHeroTheme(defaultHeroTheme, DEFAULT_HERO_THEME));
      setHeroSlides([
        {
          id: `cat-slide-${Date.now()}-1`,
          headline: "Signature Collection",
          subheadline: "Curated contemporary pieces crafted to enduring studio standards.",
          image: preset.url,
        },
      ]);
    }

    if (initialSection && initialSection !== "details") {
      const timer = setTimeout(() => {
        document
          .getElementById(`cat-editor-section-${initialSection}`)
          ?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 180);
      return () => clearTimeout(timer);
    }
    scrollBodyRef.current?.scrollTo({ top: 0 });
  }, [open, category, initialSection, allCategories.length, defaultHeroTheme]);

  const allLiveProducts = useMemo(() => {
    void unifiedVersion;
    return buildLiveUnifiedItems(products, designProducts);
  }, [products, designProducts, unifiedVersion]);

  const previewCategory: ProductCategory = useMemo(() => {
    const safeName = name.trim() || "New Category";
    const safeSlug = slugifyCategoryName(slug.trim() || safeName);
    return {
      CategoryID: editingId || `preview-${safeSlug}`,
      name: safeName,
      slug: safeSlug,
      tagline: tagline.trim() || "Short editorial description shown below the tile.",
      description: description.trim(),
      coverImage: sanitizeCategoryImage(coverImage, FURNISH_ASSET_PRESETS[0].url),
      hoverImage: sanitizeCategoryImage(hoverImage, ""),
      badgeText: badgeText.trim(),
      ctaLabel: ctaLabel.trim() || "SHOP NOW",
      ctaUrl: sanitizeCategoryUrl(ctaUrl),
      buttonStyle,
      buttonBgColor: sanitizeCategoryHex(buttonBgColor),
      buttonTextColor: sanitizeCategoryHex(buttonTextColor),
      showSecondaryCta,
      secondaryCtaLabel: secondaryCtaLabel.trim() || "Request Quote",
      secondaryCtaAction,
      secondaryCtaUrl: sanitizeCategoryUrl(secondaryCtaUrl),
      overlayStrength: clampCategoryOverlayStrength(overlayStrength, 62),
      imageFocalPoint,
      subcategories,
      linkedProductIds,
      isActive,
      featured,
      displayOrder: category?.displayOrder ?? allCategories.length + 1,
      slideshowSpeedMs,
      heroSlides,
      specHighlights: specsText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      heroTheme,
    };
  }, [
    editingId,
    name,
    slug,
    tagline,
    description,
    coverImage,
    hoverImage,
    badgeText,
    ctaLabel,
    ctaUrl,
    buttonStyle,
    buttonBgColor,
    buttonTextColor,
    showSecondaryCta,
    secondaryCtaLabel,
    secondaryCtaAction,
    secondaryCtaUrl,
    overlayStrength,
    imageFocalPoint,
    subcategories,
    linkedProductIds,
    isActive,
    featured,
    category?.displayOrder,
    allCategories.length,
    slideshowSpeedMs,
    heroSlides,
    specsText,
    heroTheme,
  ]);

  const matchedPreviewItems = useMemo(() => {
    return allLiveProducts.filter((item) =>
      productMatchesProductCategory(toCategoryMatchable(item), previewCategory)
    );
  }, [allLiveProducts, previewCategory]);

  const startingPriceLabel = useMemo(() => {
    const prices = matchedPreviewItems.map((i) => i.price).filter((p) => p > 0);
    if (prices.length === 0) return undefined;
    return formatPrice(Math.min(...prices));
  }, [matchedPreviewItems, formatPrice]);

  const filteredProductChoices = useMemo(() => {
    const q = productQuery.trim().toLowerCase();
    if (!q) return allLiveProducts;
    return allLiveProducts.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        getUnifiedCanonicalId(item).toLowerCase().includes(q)
    );
  }, [allLiveProducts, productQuery]);

  const handleUploadFile = async (
    file: File,
    key: string,
    onDone: (url: string) => void
  ) => {
    setUploadingKey(key);
    try {
      const url = await uploadCategoryImageFile(file);
      onDone(url);
      message.success("Image uploaded and saved to media library.");
    } catch (err) {
      message.error((err as Error).message || "Could not upload image.");
    } finally {
      setUploadingKey(null);
    }
  };

  const handleDropImage = (
    e: DragEvent<HTMLLabelElement>,
    target: "cover" | "hover"
  ) => {
    e.preventDefault();
    e.stopPropagation();
    setDragTarget(null);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    if (target === "cover") {
      void handleUploadFile(file, "cover", (url) => setCoverImage(url));
    } else {
      void handleUploadFile(file, "hover", (url) => setHoverImage(url));
    }
  };

  const handleAddSubcategory = () => {
    const trimmed = newSubName.trim();
    if (!trimmed) return;
    const subSlug = slugifyCategoryName(trimmed);
    if (subcategories.some((s) => s.slug === subSlug)) {
      message.info("That subcategory already exists.");
      return;
    }
    setSubcategories((prev) => [
      ...prev,
      { id: `sub-${Date.now()}-${subSlug}`, name: trimmed, slug: subSlug },
    ]);
    setNewSubName("");
  };

  const toggleLinkedProduct = (canonicalId: string) => {
    setLinkedProductIds((prev) => {
      const exists = prev.some((id) => id.toLowerCase() === canonicalId.toLowerCase());
      if (exists) {
        return prev.filter((id) => id.toLowerCase() !== canonicalId.toLowerCase());
      }
      return [...prev, canonicalId];
    });
  };

  const handleSave = async () => {
    const cleanName = name.trim();
    if (!cleanName) {
      message.warning("Please enter a category name.");
      return;
    }
    const cleanSlug = slugifyCategoryName(slug.trim() || cleanName);
    const resolvedCover = sanitizeCategoryImage(coverImage, FURNISH_ASSET_PRESETS[0].url);
    const cleanedSlides = (
      heroSlides.length > 0
        ? heroSlides
        : createDefaultCategorySlides(cleanName, tagline.trim(), resolvedCover)
    ).map((s, idx) => ({
      id: s.id || `cat-slide-${Date.now()}-${idx}`,
      headline:
        s.headline.trim() && s.headline.trim() !== "Signature Collection"
          ? s.headline.trim()
          : idx === 0
          ? `${cleanName} Collection`
          : `${cleanName} Showcase ${idx + 1}`,
      subheadline:
        s.subheadline.trim() ||
        tagline.trim() ||
        "Curated contemporary seating and handcrafted studio furnishings.",
      image: sanitizeCategoryImage(s.image, resolvedCover),
    }));

    const payload: Partial<ProductCategory> = {
      name: cleanName,
      slug: cleanSlug,
      badgeText: badgeText.trim(),
      tagline:
        tagline.trim() ||
        "Curated contemporary seating and handcrafted studio furnishings.",
      description:
        description.trim() ||
        "Designed with architectural proportions, tactile upholstery, and enduring craftsmanship.",
      coverImage: resolvedCover,
      hoverImage: sanitizeCategoryImage(hoverImage, ""),
      imageFocalPoint,
      overlayStrength: clampCategoryOverlayStrength(overlayStrength, 62),
      ctaLabel: ctaLabel.trim() || "SHOP NOW",
      ctaUrl: sanitizeCategoryUrl(ctaUrl),
      buttonStyle,
      buttonBgColor: sanitizeCategoryHex(buttonBgColor) || "",
      buttonTextColor: sanitizeCategoryHex(buttonTextColor) || "",
      showSecondaryCta,
      secondaryCtaLabel: secondaryCtaLabel.trim() || "Request Quote",
      secondaryCtaAction,
      secondaryCtaUrl: sanitizeCategoryUrl(secondaryCtaUrl),
      subcategories,
      linkedProductIds,
      featured,
      isActive,
      slideshowSpeedMs: clampSlideshowSpeedMs(slideshowSpeedMs, 4500),
      heroSlides: cleanedSlides,
      heroTheme: normalizeHeroTheme(heroTheme, defaultHeroTheme),
      specHighlights: specsText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    };

    try {
      setSaving(true);
      let saved: ProductCategory;
      if (editingId) {
        const res = await AxiosConfig.put<{ category?: ProductCategory }>(
          `/products/categories/${encodeURIComponent(editingId)}`,
          payload
        );
        saved = normalizeProductCategory(res.data?.category || { ...payload, CategoryID: editingId });
        message.success(`Category "${saved.name}" updated.`);
      } else {
        const res = await AxiosConfig.post<{ category?: ProductCategory }>(
          "/products/categories",
          payload
        );
        saved = normalizeProductCategory(res.data?.category || payload);
        message.success(`Category "${saved.name}" created.`);
      }
      window.dispatchEvent(new Event("innovista-api-cache-clear"));
      window.dispatchEvent(new Event(CATEGORIES_UPDATED_EVENT));
      onSaved?.(saved);
      onClose();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string; error?: string } } })?.response?.data
          ?.message ||
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        "Failed to save category.";
      message.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const activePresets = showArchPresets
    ? [...FURNISH_ASSET_PRESETS, ...PRODUCT_ASSET_PRESETS]
    : FURNISH_ASSET_PRESETS;
  const speedSec = Number((slideshowSpeedMs / 1000).toFixed(1));

  return (
    <Modal
      open={open}
      onCancel={onClose}
      width={860}
      centered
      destroyOnHidden
      title={
        <span className="font-bold text-slate-900">
          {editingId ? `Edit Category — ${name || "Category"}` : "Add New Category"}
        </span>
      }
      footer={[
        <Button key="cancel" onClick={onClose}>
          Cancel
        </Button>,
        <Button
          key="save"
          type="primary"
          loading={saving}
          icon={<SaveOutlined />}
          onClick={() => void handleSave()}
          style={{ background: "#0e4b5d", borderColor: "#0e4b5d" }}
        >
          {editingId ? "Save Changes" : "Create Category"}
        </Button>,
      ]}
    >
      <div
        ref={scrollBodyRef}
        className="space-y-5 max-h-[76vh] overflow-y-auto pr-1 pt-2"
      >
        {/* Live Editorial Tile Preview */}
        <div className="bg-white border border-slate-200 p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
              Live Category Card Preview
            </span>
            {hoverImage && (
              <button
                type="button"
                onClick={() => setSimulateHover((v) => !v)}
                className="text-[11px] font-semibold text-[#0e4b5d] hover:underline bg-transparent border-0 p-0 cursor-pointer"
              >
                {simulateHover ? "Show Cover Photo" : "Preview Hover Photo"}
              </button>
            )}
          </div>
          <div className="max-w-[460px] mx-auto">
            <CategoryCard
              category={previewCategory}
              itemCount={matchedPreviewItems.length}
              startingPriceLabel={startingPriceLabel}
              previewMode
              simulateHover={simulateHover}
              showDetails
              onViewInShop={() => undefined}
              onSecondaryClick={() => undefined}
            />
          </div>
        </div>

        {/* 1. Core Details */}
        <div id="cat-editor-section-details" className="space-y-3">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 m-0 border-b border-slate-200 pb-1.5">
            1. Category Details
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="cat-ed-name" className="block text-xs font-semibold text-slate-700 mb-1">
                Display Name *
              </label>
              <Input
                id="cat-ed-name"
                value={name}
                placeholder="e.g. Dining Tables"
                onChange={(e) => {
                  const val = e.target.value;
                  setName(val);
                  if (!editingId) {
                    setSlug(slugifyCategoryName(val));
                  }
                }}
              />
            </div>
            <div>
              <label htmlFor="cat-ed-slug" className="block text-xs font-semibold text-slate-700 mb-1">
                URL Slug
              </label>
              <Input
                id="cat-ed-slug"
                value={slug}
                placeholder="dining-tables"
                onChange={(e) => setSlug(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="cat-ed-badge" className="block text-xs font-semibold text-slate-700 mb-1">
                Top Kicker (Optional)
              </label>
              <Input
                id="cat-ed-badge"
                value={badgeText}
                maxLength={32}
                placeholder="e.g. New Season"
                onChange={(e) => setBadgeText(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label htmlFor="cat-ed-tagline" className="block text-xs font-semibold text-slate-700 mb-1">
              Short Tagline (shown below the tile)
            </label>
            <Input
              id="cat-ed-tagline"
              value={tagline}
              placeholder="Sculptural lounge chairs, ergonomic armchairs, and outdoor seating."
              onChange={(e) => setTagline(e.target.value)}
            />
          </div>

          <div>
            <label htmlFor="cat-ed-desc" className="block text-xs font-semibold text-slate-700 mb-1">
              Full Description
            </label>
            <Input.TextArea
              id="cat-ed-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div className="sm:col-span-2">
              <label htmlFor="cat-ed-specs" className="block text-xs font-semibold text-slate-700 mb-1">
                Highlights (comma-separated)
              </label>
              <Input
                id="cat-ed-specs"
                value={specsText}
                placeholder="Solid Hardwood, Stain-Shield Fabric, 5-Year Warranty"
                onChange={(e) => setSpecsText(e.target.value)}
              />
            </div>
            <div className="flex items-center gap-4 pb-1">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <Switch size="small" checked={isActive} onChange={setIsActive} />
                <span>Visible</span>
              </label>
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <Switch size="small" checked={featured} onChange={setFeatured} />
                <span>Featured</span>
              </label>
            </div>
          </div>
        </div>

        {/* 2. Images & Framing */}
        <div
          id="cat-editor-section-images"
          className="space-y-3.5 bg-slate-50/70 border border-slate-200 p-4"
        >
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 m-0 border-b border-slate-200 pb-1.5">
            2. Category Images &amp; Upload
          </h4>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Cover Image Dropzone */}
            <div className="space-y-2">
              <span className="block text-xs font-semibold text-slate-700">
                Cover Image (Primary) *
              </span>
              <label
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragTarget("cover");
                }}
                onDragLeave={() => setDragTarget(null)}
                onDrop={(e) => handleDropImage(e, "cover")}
                className={`flex items-center gap-3 p-3 border border-dashed bg-white cursor-pointer transition-colors ${
                  dragTarget === "cover"
                    ? "border-[#0e4b5d] bg-teal-50/40"
                    : "border-slate-300 hover:border-[#0e4b5d]"
                }`}
              >
                <img
                  src={coverImage}
                  alt="Cover thumbnail"
                  referrerPolicy="no-referrer"
                  className="w-16 h-12 object-cover bg-slate-100 shrink-0 border border-slate-200"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                    <UploadOutlined />
                    <span>
                      {uploadingKey === "cover" ? "Uploading..." : "Drop photo or click to upload"}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    JPG, PNG, WEBP up to 5 MB (4:3 recommended)
                  </div>
                </div>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleUploadFile(f, "cover", (url) => setCoverImage(url));
                    e.target.value = "";
                  }}
                />
              </label>
              <Input
                size="small"
                placeholder="/uploads/... or /assets/furnish/..."
                value={coverImage}
                onChange={(e) => setCoverImage(e.target.value)}
              />
            </div>

            {/* Hover Image Dropzone */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700">
                  Hover Photo (Optional Crossfade)
                </span>
                {hoverImage && (
                  <button
                    type="button"
                    onClick={() => {
                      setHoverImage("");
                      setSimulateHover(false);
                    }}
                    className="text-[11px] font-semibold text-red-600 hover:underline bg-transparent border-0 p-0 cursor-pointer"
                  >
                    Remove
                  </button>
                )}
              </div>
              <label
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragTarget("hover");
                }}
                onDragLeave={() => setDragTarget(null)}
                onDrop={(e) => handleDropImage(e, "hover")}
                className={`flex items-center gap-3 p-3 border border-dashed bg-white cursor-pointer transition-colors ${
                  dragTarget === "hover"
                    ? "border-[#0e4b5d] bg-teal-50/40"
                    : "border-slate-300 hover:border-[#0e4b5d]"
                }`}
              >
                {hoverImage ? (
                  <img
                    src={hoverImage}
                    alt="Hover thumbnail"
                    referrerPolicy="no-referrer"
                    className="w-16 h-12 object-cover bg-slate-100 shrink-0 border border-slate-200"
                  />
                ) : (
                  <div className="w-16 h-12 bg-slate-100 border border-slate-200 shrink-0 flex items-center justify-center text-[10px] text-slate-400">
                    None
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                    <UploadOutlined />
                    <span>
                      {uploadingKey === "hover" ? "Uploading..." : "Upload alternate hover photo"}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Fades in smoothly when shoppers hover the tile
                  </div>
                </div>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleUploadFile(f, "hover", (url) => setHoverImage(url));
                    e.target.value = "";
                  }}
                />
              </label>
              <Input
                size="small"
                placeholder="Optional hover image URL"
                value={hoverImage}
                onChange={(e) => setHoverImage(e.target.value)}
              />
            </div>
          </div>

          {/* Focal Point & Scrim Controls */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            <div>
              <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                Image Focal Point
              </span>
              <div className="flex flex-wrap gap-1.5">
                {FOCAL_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setImageFocalPoint(opt.value)}
                    className={`px-2.5 py-1 text-[11px] font-semibold border cursor-pointer transition-colors ${
                      imageFocalPoint === opt.value
                        ? "bg-neutral-950 text-white border-neutral-950"
                        : "bg-white text-slate-700 border-slate-200 hover:border-slate-400"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                <span>Bottom Scrim Darkness (Title Contrast)</span>
                <span className="tabular-nums text-[#0e4b5d]">{overlayStrength}%</span>
              </div>
              <Slider
                min={20}
                max={90}
                step={2}
                value={overlayStrength}
                onChange={(val) => setOverlayStrength(val)}
              />
            </div>
          </div>

          {/* Preset Thumbnail Picker */}
          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-slate-600">
                Or pick a studio preset (sets Cover Image):
              </span>
              <button
                type="button"
                onClick={() => setShowArchPresets((v) => !v)}
                className="text-[11px] font-semibold text-[#0e4b5d] hover:underline bg-transparent border-0 p-0 cursor-pointer"
              >
                {showArchPresets ? "Furniture Only" : "Show More Studio Assets"}
              </button>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {activePresets.map((preset) => {
                const selected = coverImage === preset.url;
                return (
                  <button
                    key={preset.url}
                    type="button"
                    onClick={() => setCoverImage(preset.url)}
                    className={`group text-left p-0 bg-white border overflow-hidden cursor-pointer transition-colors ${
                      selected
                        ? "border-neutral-950 ring-2 ring-neutral-950/20"
                        : "border-slate-200 hover:border-slate-400"
                    }`}
                  >
                    <img
                      src={preset.url}
                      alt={preset.label}
                      referrerPolicy="no-referrer"
                      className="w-full aspect-[4/3] object-cover block"
                    />
                    <span className="block px-1.5 py-1 text-[10px] font-medium text-slate-700 truncate">
                      {preset.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* 3. Buttons & Links */}
        <div id="cat-editor-section-buttons" className="space-y-3">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 m-0 border-b border-slate-200 pb-1.5">
            3. Buttons &amp; Actions
          </h4>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="cat-ed-cta" className="block text-xs font-semibold text-slate-700 mb-1">
                Primary Button Text
              </label>
              <Input
                id="cat-ed-cta"
                value={ctaLabel}
                maxLength={28}
                placeholder="SHOP NOW"
                onChange={(e) => setCtaLabel(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Primary Button Style
              </label>
              <Select
                value={buttonStyle}
                style={{ width: "100%" }}
                onChange={(val: CategoryButtonStyle) => setButtonStyle(val)}
                options={BUTTON_STYLE_OPTIONS}
              />
            </div>
            <div>
              <label htmlFor="cat-ed-cta-url" className="block text-xs font-semibold text-slate-700 mb-1">
                Custom Link (Optional)
              </label>
              <Input
                id="cat-ed-cta-url"
                value={ctaUrl}
                placeholder={`/categories/${slugifyCategoryName(slug || name || "slug")}`}
                onChange={(e) => setCtaUrl(e.target.value)}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs">
            <label className="inline-flex items-center gap-2 font-medium text-slate-700">
              <span>Custom Button Fill:</span>
              <input
                type="color"
                value={sanitizeCategoryHex(buttonBgColor) || "#FFFFFF"}
                onChange={(e) => setButtonBgColor(e.target.value.toUpperCase())}
                className="w-7 h-7 border border-slate-300 cursor-pointer bg-white p-0.5"
              />
            </label>
            <label className="inline-flex items-center gap-2 font-medium text-slate-700">
              <span>Custom Button Text:</span>
              <input
                type="color"
                value={sanitizeCategoryHex(buttonTextColor) || "#0A0A0A"}
                onChange={(e) => setButtonTextColor(e.target.value.toUpperCase())}
                className="w-7 h-7 border border-slate-300 cursor-pointer bg-white p-0.5"
              />
            </label>
            {(buttonBgColor || buttonTextColor) && (
              <button
                type="button"
                onClick={() => {
                  setButtonBgColor("");
                  setButtonTextColor("");
                }}
                className="text-xs font-semibold text-[#0e4b5d] hover:underline bg-transparent border-0 p-0 cursor-pointer"
              >
                Reset to preset button style
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100">
            <div className="flex items-center gap-2">
              <Switch size="small" checked={showSecondaryCta} onChange={setShowSecondaryCta} />
              <span className="text-xs font-semibold text-slate-700">Show Secondary Action</span>
            </div>
            {showSecondaryCta && (
              <>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Secondary Action Type
                  </label>
                  <Select
                    value={secondaryCtaAction}
                    style={{ width: "100%" }}
                    onChange={(val: CategorySecondaryAction) => setSecondaryCtaAction(val)}
                    options={[
                      { value: "quote", label: "Open Request Quote" },
                      { value: "shop", label: "Open Filtered Shop" },
                      { value: "custom", label: "Custom URL" },
                      { value: "none", label: "None" },
                    ]}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Secondary Button Label
                  </label>
                  <Input
                    value={secondaryCtaLabel}
                    maxLength={28}
                    placeholder="Request Quote"
                    onChange={(e) => setSecondaryCtaLabel(e.target.value)}
                  />
                </div>
                {secondaryCtaAction === "custom" && (
                  <div className="sm:col-span-3">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Secondary Destination URL
                    </label>
                    <Input
                      value={secondaryCtaUrl}
                      placeholder="/deals or /request-quote"
                      onChange={(e) => setSecondaryCtaUrl(e.target.value)}
                    />
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* 4. Subcategories */}
        <div className="space-y-2.5">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 m-0 border-b border-slate-200 pb-1.5">
            4. Subcategory Quick Links
          </h4>
          <div className="flex items-center gap-2">
            <Input
              value={newSubName}
              placeholder="Add subcategory (e.g. Swivel Chairs)"
              onChange={(e) => setNewSubName(e.target.value)}
              onPressEnter={(e) => {
                e.preventDefault();
                handleAddSubcategory();
              }}
            />
            <Button icon={<PlusOutlined />} onClick={handleAddSubcategory}>
              Add
            </Button>
          </div>
          {subcategories.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {subcategories.map((sub) => (
                <span
                  key={sub.id}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-slate-100 border border-slate-200 text-xs font-medium text-slate-800"
                >
                  <span>{sub.name}</span>
                  <button
                    type="button"
                    aria-label={`Remove ${sub.name}`}
                    onClick={() =>
                      setSubcategories((prev) => prev.filter((item) => item.id !== sub.id))
                    }
                    className="text-slate-500 hover:text-red-600 bg-transparent border-0 p-0 cursor-pointer leading-none"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        {/* 5. Linked Products */}
        <div
          id="cat-editor-section-products"
          className="space-y-2.5 bg-slate-50/70 border border-slate-200 p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-1.5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 m-0">
              5. Linked Products ({matchedPreviewItems.length} total in category)
            </h4>
            <span className="text-[11px] text-slate-500">
              Matching products link automatically; check any item to pin it explicitly.
            </span>
          </div>

          <Input
            prefix={<SearchOutlined className="text-slate-400" />}
            placeholder="Search products to link..."
            value={productQuery}
            onChange={(e) => setProductQuery(e.target.value)}
            allowClear
          />

          <div className="max-h-56 overflow-y-auto divide-y divide-slate-200 border border-slate-200 bg-white">
            {filteredProductChoices.length === 0 ? (
              <div className="p-4 text-center text-xs text-slate-500">
                No catalog products match your search.
              </div>
            ) : (
              filteredProductChoices.map((item) => {
                const canonicalId = getUnifiedCanonicalId(item);
                const isPinned = linkedProductIds.some(
                  (id) => id.toLowerCase() === canonicalId.toLowerCase()
                );
                const isAutoMatched = productAutoMatchesCategory(
                  toCategoryMatchable(item),
                  previewCategory
                );
                return (
                  <label
                    key={item.id}
                    className="flex items-center justify-between gap-3 px-3 py-2 hover:bg-slate-50 cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <input
                        type="checkbox"
                        checked={isPinned}
                        onChange={() => toggleLinkedProduct(canonicalId)}
                        className="accent-[#0e4b5d] cursor-pointer shrink-0"
                      />
                      <img
                        src={item.image}
                        alt={item.name}
                        referrerPolicy="no-referrer"
                        className="w-9 h-9 object-cover bg-slate-100 border border-slate-200 shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900 truncate">
                          {item.name}
                        </div>
                        <div className="text-[11px] text-slate-500 tabular-nums">
                          {item.category} · {formatPrice(item.price)}
                        </div>
                      </div>
                    </div>
                    <span className="text-[11px] font-semibold shrink-0 text-right">
                      {isPinned ? (
                        <span className="text-[#0e4b5d]">Pinned</span>
                      ) : isAutoMatched ? (
                        <span className="text-emerald-700">Auto-linked</span>
                      ) : (
                        <span className="text-slate-400">Not linked</span>
                      )}
                    </span>
                  </label>
                );
              })
            )}
          </div>
        </div>

        {/* 6. Landing Page Slideshow & Theme Colors (Collapsible) */}
        <div id="cat-editor-section-colors" className="border border-slate-200 bg-white">
          <button
            type="button"
            onClick={() => setShowAdvancedHero((v) => !v)}
            className="w-full flex items-center justify-between px-4 py-3 text-xs font-bold uppercase tracking-wider text-slate-800 bg-slate-50 hover:bg-slate-100 border-0 cursor-pointer"
          >
            <span>
              6. Category Landing Slideshow &amp; Theme Colors ({heroSlides.length} slides)
            </span>
            <span className="text-[#0e4b5d]">{showAdvancedHero ? "Hide" : "Expand"}</span>
          </button>

          {showAdvancedHero && (
            <div className="p-4 space-y-4 border-t border-slate-200">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-700">
                    Auto-advance speed: {speedSec}s
                  </span>
                  <Button
                    size="small"
                    type="dashed"
                    icon={<PlusOutlined />}
                    onClick={() => {
                      const nextNum = heroSlides.length + 1;
                      const preset =
                        FURNISH_ASSET_PRESETS[nextNum % FURNISH_ASSET_PRESETS.length];
                      setHeroSlides((prev) => [
                        ...prev,
                        {
                          id: `cat-slide-${Date.now()}-${nextNum}`,
                          headline: `${name || "Category"} Feature ${nextNum}`,
                          subheadline:
                            tagline || "Curated contemporary pieces crafted to order.",
                          image: preset.url,
                        },
                      ]);
                    }}
                  >
                    Add Slide
                  </Button>
                </div>

                <Slider
                  min={1.5}
                  max={15}
                  step={0.5}
                  value={speedSec}
                  onChange={(val) => setSlideshowSpeedMs(clampSlideshowSpeedMs(val * 1000))}
                />

                <div className="space-y-2.5">
                  {heroSlides.map((slide, sIdx) => (
                    <div
                      key={slide.id}
                      className="border border-slate-200 bg-slate-50/60 p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-slate-700">
                          Slide {sIdx + 1}
                        </span>
                        <Button
                          size="small"
                          danger
                          icon={<DeleteOutlined />}
                          disabled={heroSlides.length <= 1}
                          onClick={() =>
                            setHeroSlides((prev) => prev.filter((item) => item.id !== slide.id))
                          }
                        />
                      </div>
                      <Input
                        size="small"
                        placeholder="Headline"
                        value={slide.headline}
                        onChange={(e) => {
                          const val = e.target.value;
                          setHeroSlides((prev) =>
                            prev.map((item) =>
                              item.id === slide.id ? { ...item, headline: val } : item
                            )
                          );
                        }}
                      />
                      <Input
                        size="small"
                        placeholder="Subtitle"
                        value={slide.subheadline}
                        onChange={(e) => {
                          const val = e.target.value;
                          setHeroSlides((prev) =>
                            prev.map((item) =>
                              item.id === slide.id ? { ...item, subheadline: val } : item
                            )
                          );
                        }}
                      />
                      <div className="flex items-center gap-2">
                        <Input
                          size="small"
                          placeholder="Image URL"
                          value={slide.image}
                          onChange={(e) => {
                            const val = e.target.value;
                            setHeroSlides((prev) =>
                              prev.map((item) =>
                                item.id === slide.id ? { ...item, image: val } : item
                              )
                            );
                          }}
                        />
                        <label className="inline-flex items-center gap-1 px-2.5 py-1 border border-dashed border-slate-300 bg-white text-[11px] font-medium cursor-pointer shrink-0 hover:border-[#0e4b5d]">
                          <UploadOutlined />
                          <span>{uploadingKey === slide.id ? "..." : "Upload"}</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) {
                                void handleUploadFile(f, slide.id, (url) => {
                                  setHeroSlides((prev) =>
                                    prev.map((item) =>
                                      item.id === slide.id ? { ...item, image: url } : item
                                    )
                                  );
                                });
                              }
                              e.target.value = "";
                            }}
                          />
                        </label>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <HeroThemeEditor
                value={heroTheme}
                onChange={setHeroTheme}
                title="Landing Header Colors"
                previewHeadline={heroSlides[0]?.headline || `${name || "Category"} Collection`}
                previewSubheadline={tagline || "Curated studio furniture and custom finishes."}
                previewImage={heroSlides[0]?.image || coverImage}
                copySources={copySources}
                onApplyToAll={onApplyThemeToAll}
                applyToAllLabel="Apply to All"
                applyingToAll={applyingToAll}
                compact
              />
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
