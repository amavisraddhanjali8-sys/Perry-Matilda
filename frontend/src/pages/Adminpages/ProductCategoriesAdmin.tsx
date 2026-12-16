import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  App as AntdApp,
  Button,
  Input,
  InputNumber,
  Popconfirm,
  Select,
  Slider,
  Spin,
  Switch,
} from "antd";
import {
  AppstoreOutlined,
  ArrowDownOutlined,
  ArrowUpOutlined,
  BgColorsOutlined,
  DeleteOutlined,
  EditOutlined,
  EyeInvisibleOutlined,
  EyeOutlined,
  LeftOutlined,
  LinkOutlined,
  PlusOutlined,
  RightOutlined,
  SaveOutlined,
  UnorderedListOutlined,
  UploadOutlined,
} from "@ant-design/icons";
import AxiosConfig from "../../Context/AxiosConfig";
import { useFurniture } from "../../Context/useFurniture";
import AdminPortalShell from "../../components/AdminPortalShell";
import CategoryCard from "../../components/CategoryCard";
import CategoryEditorModal, {
  type CategoryEditorSection,
} from "../../components/CategoryEditorModal";
import HeroThemeEditor, {
  type HeroThemeCopySource,
} from "../../components/HeroThemeEditor";
import {
  buildLiveUnifiedItems,
  toCategoryMatchable,
} from "../../data/platformTaxonomy";
import { uploadCategoryImageFile } from "../../utils/productMediaUpload";
import {
  DEFAULT_HERO_THEME,
  buildCategoryAccentFillCss,
  buildHeroBackgroundCss,
  buildHeroImageMaskCss,
  describeHeroThemeSummary,
  normalizeHeroTheme,
  type HeroThemeConfig,
} from "../../../../shared/heroThemeHelpers";
import {
  clampSlideshowSpeedMs,
  getNextSlideIndex,
  getPrevSlideIndex,
  moveArrayItem,
} from "../../../../shared/aboutContentHelpers";
import {
  CATEGORIES_UPDATED_EVENT,
  DEFAULT_PRODUCT_CATEGORIES,
  DEFAULT_PRODUCT_LANDING_CMS,
  PRODUCT_ASSET_PRESETS,
  normalizeProductCategory,
  normalizeProductLandingCms,
  productMatchesProductCategory,
  type ProductCategory,
  type ProductLandingCms,
  type WhyChooseAccent,
  type WhyChooseIcon,
} from "../../../../shared/productCatalogHelpers";

const SPEED_PRESETS = [
  { label: "Fast (1.5s)", ms: 1500 },
  { label: "Brisk (2.5s)", ms: 2500 },
  { label: "Balanced (4s)", ms: 4000 },
  { label: "Classic (5.5s)", ms: 5500 },
  { label: "Calm (8s)", ms: 8000 },
];

export default function ProductCategoriesAdmin() {
  const { message } = AntdApp.useApp();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const tabParam = searchParams.get("tab");
  const initialTab =
    tabParam === "slideshow"
      ? "slideshow"
      : tabParam === "whychoose"
      ? "whychoose"
      : "categories";

  const { products, designProducts, formatPrice, unifiedVersion, refreshCategories } =
    useFurniture();

  const [activeTab, setActiveTab] = useState<
    "categories" | "slideshow" | "whychoose"
  >(initialTab);
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [loading, setLoading] = useState(false);
  const [savingLanding, setSavingLanding] = useState(false);
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  // Product Landing Slideshow State
  const [landingCms, setLandingCms] = useState<ProductLandingCms>(
    DEFAULT_PRODUCT_LANDING_CMS
  );
  const [previewSlideIdx, setPreviewSlideIdx] = useState(0);

  // Categories CRUD State
  const [categories, setCategories] = useState<ProductCategory[]>(
    DEFAULT_PRODUCT_CATEGORIES
  );

  // Shared Category Editor Modal State
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<ProductCategory | null>(null);
  const [editorSection, setEditorSection] = useState<CategoryEditorSection>("details");

  const [aboutHeroTheme, setAboutHeroTheme] =
    useState<HeroThemeConfig>(DEFAULT_HERO_THEME);
  const [applyingAllCategories, setApplyingAllCategories] = useState(false);
  const handledEditParamRef = useRef<string | null>(null);

  const broadcastCategoriesUpdated = useCallback(() => {
    window.dispatchEvent(new Event("innovista-api-cache-clear"));
    window.dispatchEvent(new Event(CATEGORIES_UPDATED_EVENT));
    void refreshCategories();
  }, [refreshCategories]);

  const fetchAllProductCms = useCallback(async () => {
    try {
      setLoading(true);
      const [res, heroRes] = await Promise.all([
        AxiosConfig.get("/products/cms", { headers: { "x-no-cache": "true" } }),
        AxiosConfig.get("/api/hero-themes").catch(() => null),
      ]);
      const rawLanding = res.data?.landing ?? res.data?.data;
      if (rawLanding) {
        setLandingCms(normalizeProductLandingCms(rawLanding));
      }
      if (Array.isArray(res.data?.categories)) {
        setCategories(
          res.data.categories.map((c: Partial<ProductCategory>, idx: number) =>
            normalizeProductCategory(c, idx)
          )
        );
      }
      if (heroRes?.data?.aboutHeroTheme) {
        setAboutHeroTheme(
          normalizeHeroTheme(heroRes.data.aboutHeroTheme, DEFAULT_HERO_THEME)
        );
      }
    } catch {
      message.error("Could not load Product Categories CMS.");
    } finally {
      setLoading(false);
    }
  }, [message]);

  useEffect(() => {
    void fetchAllProductCms();
  }, [fetchAllProductCms]);

  const allLiveProducts = useMemo(() => {
    void unifiedVersion;
    return buildLiveUnifiedItems(products, designProducts);
  }, [products, designProducts, unifiedVersion]);

  const categoryStats = useMemo(() => {
    const map = new Map<string, { count: number; startingPriceLabel?: string }>();
    for (const cat of categories) {
      const matched = allLiveProducts.filter((item) =>
        productMatchesProductCategory(toCategoryMatchable(item), cat)
      );
      const prices = matched.map((item) => item.price).filter((p) => p > 0);
      map.set(cat.CategoryID, {
        count: matched.length,
        startingPriceLabel: prices.length > 0 ? formatPrice(Math.min(...prices)) : undefined,
      });
    }
    return map;
  }, [categories, allLiveProducts, formatPrice]);

  const openCategoryEditor = useCallback(
    (cat?: ProductCategory, section: CategoryEditorSection = "details") => {
      setEditingCategory(cat ? { ...cat } : null);
      setEditorSection(section);
      setEditorOpen(true);
    },
    []
  );

  useEffect(() => {
    const requestedTab = searchParams.get("tab");
    if (
      requestedTab === "slideshow" ||
      requestedTab === "categories" ||
      requestedTab === "whychoose"
    ) {
      setActiveTab(requestedTab);
    }
    const editParam = searchParams.get("edit");
    if (!editParam) {
      handledEditParamRef.current = null;
      return;
    }
    const rawSection = searchParams.get("section");
    const validSections: CategoryEditorSection[] = [
      "details",
      "images",
      "buttons",
      "products",
      "colors",
    ];
    const resolvedSection: CategoryEditorSection = validSections.includes(
      rawSection as CategoryEditorSection
    )
      ? (rawSection as CategoryEditorSection)
      : "details";

    if (handledEditParamRef.current !== `${editParam}:${resolvedSection}` && categories.length > 0) {
      const match = categories.find(
        (c) => c.CategoryID === editParam || c.slug === editParam
      );
      if (match) {
        handledEditParamRef.current = `${editParam}:${resolvedSection}`;
        openCategoryEditor(match, resolvedSection);
      }
    }
  }, [searchParams, categories, openCategoryEditor]);

  const handleUpload = async (
    file: File,
    key: string,
    onDone: (url: string) => void
  ) => {
    setUploadingKey(key);
    try {
      const url = await uploadCategoryImageFile(file);
      onDone(url);
      message.success("Image uploaded and saved.");
    } catch (err) {
      message.error((err as Error).message || "Could not upload image.");
    } finally {
      setUploadingKey(null);
    }
  };

  const handleQuickUploadCategoryImage = async (cat: ProductCategory, file: File) => {
    const key = `quick-${cat.CategoryID}`;
    setUploadingKey(key);
    try {
      const url = await uploadCategoryImageFile(file);
      await AxiosConfig.put(`/products/categories/${encodeURIComponent(cat.CategoryID)}`, {
        coverImage: url,
      });
      setCategories((prev) =>
        prev.map((c) => (c.CategoryID === cat.CategoryID ? { ...c, coverImage: url } : c))
      );
      broadcastCategoriesUpdated();
      setRefreshTick((t) => t + 1);
      message.success(`Cover photo updated for "${cat.name}".`);
    } catch (err) {
      message.error((err as Error).message || "Could not upload cover photo.");
    } finally {
      setUploadingKey(null);
    }
  };

  const handleToggleCategoryVisibility = async (cat: ProductCategory) => {
    const nextActive = cat.isActive === false;
    setTogglingId(cat.CategoryID);
    try {
      await AxiosConfig.put(`/products/categories/${encodeURIComponent(cat.CategoryID)}`, {
        isActive: nextActive,
      });
      setCategories((prev) =>
        prev.map((c) => (c.CategoryID === cat.CategoryID ? { ...c, isActive: nextActive } : c))
      );
      broadcastCategoriesUpdated();
      message.success(
        nextActive
          ? `"${cat.name}" is now visible to shoppers.`
          : `"${cat.name}" is now hidden from shoppers.`
      );
    } catch {
      message.error("Could not update category visibility.");
    } finally {
      setTogglingId(null);
    }
  };

  const handleApplyThemeToAllCategories = async (theme: HeroThemeConfig) => {
    try {
      setApplyingAllCategories(true);
      const clean = normalizeHeroTheme(theme, DEFAULT_HERO_THEME);
      await AxiosConfig.put("/products/categories/apply-theme", { theme: clean });
      message.success(
        `Applied color theme to all ${categories.length} product categories.`
      );
      setRefreshTick((t) => t + 1);
      broadcastCategoriesUpdated();
      await fetchAllProductCms();
    } catch {
      message.error("Could not apply colors across all categories.");
    } finally {
      setApplyingAllCategories(false);
    }
  };

  const handleDeleteCategory = async (categoryId: string, name: string) => {
    try {
      await AxiosConfig.delete(`/products/categories/${encodeURIComponent(categoryId)}`);
      message.success(`Category "${name}" deleted.`);
      setRefreshTick((t) => t + 1);
      broadcastCategoriesUpdated();
      await fetchAllProductCms();
    } catch {
      message.error("At least one active category must remain.");
    }
  };

  const handleReorderCategory = async (idx: number, direction: -1 | 1) => {
    const nextList = moveArrayItem(categories, idx, direction);
    setCategories(nextList);
    try {
      await AxiosConfig.put("/products/categories/reorder", {
        orderedIds: nextList.map((c) => c.CategoryID),
      });
      broadcastCategoriesUpdated();
      message.success("Category display order saved.");
    } catch {
      await fetchAllProductCms();
    }
  };

  const handleSaveLandingSlideshow = async () => {
    try {
      setSavingLanding(true);
      const cleaned = normalizeProductLandingCms(landingCms);
      await AxiosConfig.put("/products/cms", { landing: cleaned });
      message.success("Category page layout & settings published!");
      setRefreshTick((t) => t + 1);
      broadcastCategoriesUpdated();
      await fetchAllProductCms();
    } catch {
      message.error("Failed to save category page settings.");
    } finally {
      setSavingLanding(false);
    }
  };

  const activeLandingSlide =
    landingCms.heroSlides[previewSlideIdx] || landingCms.heroSlides[0];
  const landingSpeedSec = Number((landingCms.slideshowSpeedMs / 1000).toFixed(1));
  const totalCategorySlides = categories.reduce(
    (acc, c) => acc + (c.heroSlides?.length || 1),
    0
  );
  const visibleCategoryCount = categories.filter((c) => c.isActive !== false).length;

  return (
    <AdminPortalShell
      sectionTitle="Categories"
      refreshTrigger={refreshTick}
      stats={[
        { label: "Categories", value: categories.length, tone: "navy" },
        { label: "Visible", value: visibleCategoryCount, tone: "green" },
        { label: "Products", value: allLiveProducts.length },
        { label: "Slides", value: totalCategorySlides },
      ]}
      actions={[
        {
          label: "View Page",
          icon: <EyeOutlined />,
          onClick: () => navigate("/categories"),
        },
        {
          label: "Designs",
          onClick: () => navigate("/ViewAllDesigns"),
        },
        {
          label: "Hero Slides & + Pins",
          onClick: () => navigate("/admin-home?tab=slideshow"),
        },
      ]}
      primaryAction={
        activeTab === "categories"
          ? {
              label: "Add Category",
              icon: <PlusOutlined />,
              onClick: () => openCategoryEditor(),
            }
          : {
              label: savingLanding ? "Saving..." : "Publish",
              icon: <SaveOutlined />,
              loading: savingLanding,
              onClick: handleSaveLandingSlideshow,
            }
      }
    >
      <Spin spinning={loading}>
        {/* Tabs */}
        <div
          role="tablist"
          aria-label="Category sections"
          className="flex flex-wrap items-center gap-2 pb-4 mb-5 border-b border-slate-200"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "categories"}
            onClick={() => setActiveTab("categories")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === "categories"
                ? "bg-[#22577A] text-white border-[#22577A]"
                : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-white"
            }`}
          >
            Categories
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "slideshow"}
            onClick={() => setActiveTab("slideshow")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === "slideshow"
                ? "bg-[#22577A] text-white border-[#22577A]"
                : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-white"
            }`}
          >
            Slideshow
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "whychoose"}
            onClick={() => setActiveTab("whychoose")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === "whychoose"
                ? "bg-[#22577A] text-white border-[#22577A]"
                : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-white"
            }`}
          >
            Highlights
          </button>
        </div>

        {/* TAB 1: Categories */}
        {activeTab === "categories" && (
          <div className="space-y-5">
            {/* Compact Page Display Settings */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 sm:p-4 flex flex-col lg:flex-row lg:items-end justify-between gap-3">
              <div className="flex-1 min-w-[200px]">
                <label
                  htmlFor="admin-cat-heading"
                  className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1"
                >
                  Page Heading
                </label>
                <Input
                  id="admin-cat-heading"
                  value={landingCms.categoriesHeading}
                  placeholder="Shop by Category"
                  onChange={(e) =>
                    setLandingCms((prev) => ({
                      ...prev,
                      categoriesHeading: e.target.value,
                    }))
                  }
                />
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <div>
                  <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                    Default Columns
                  </span>
                  <div className="inline-flex border border-slate-300 bg-white rounded-md overflow-hidden">
                    {([2, 3] as const).map((cols) => (
                      <button
                        key={cols}
                        type="button"
                        onClick={() =>
                          setLandingCms((prev) => ({ ...prev, gridColumns: cols }))
                        }
                        className={`px-3 py-1 text-xs font-bold border-0 cursor-pointer transition-colors ${
                          (landingCms.gridColumns ?? 2) === cols
                            ? "bg-neutral-950 text-white"
                            : "bg-white text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        {cols} Col
                      </button>
                    ))}
                  </div>
                </div>

                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer pt-4">
                  <Switch
                    size="small"
                    checked={Boolean(landingCms.showHeroBanner)}
                    onChange={(checked) =>
                      setLandingCms((prev) => ({ ...prev, showHeroBanner: checked }))
                    }
                  />
                  <span>Show Top Hero Slideshow</span>
                </label>

                <div className="pt-4">
                  <Button
                    type="primary"
                    loading={savingLanding}
                    icon={<SaveOutlined />}
                    onClick={handleSaveLandingSlideshow}
                    style={{ background: "#22577A", borderColor: "#22577A" }}
                  >
                    Save Layout
                  </Button>
                </div>
              </div>
            </div>

            {/* Toolbar */}
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900 m-0">
                  Category Tiles ({categories.length})
                </h2>
                <p className="text-xs text-slate-500 m-0 mt-0.5">
                  Upload cover photos, customize CTA buttons, and link catalog products directly to each category.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <div className="inline-flex border border-slate-200 rounded-lg overflow-hidden bg-slate-50">
                  <button
                    type="button"
                    onClick={() => setViewMode("grid")}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border-0 cursor-pointer transition-colors ${
                      viewMode === "grid"
                        ? "bg-[#22577A] text-white"
                        : "bg-transparent text-slate-700 hover:bg-white"
                    }`}
                  >
                    <AppstoreOutlined />
                    <span>Preview Grid</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode("list")}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border-0 cursor-pointer transition-colors ${
                      viewMode === "list"
                        ? "bg-[#22577A] text-white"
                        : "bg-transparent text-slate-700 hover:bg-white"
                    }`}
                  >
                    <UnorderedListOutlined />
                    <span>Manage List</span>
                  </button>
                </div>
                <Button
                  type="primary"
                  icon={<PlusOutlined />}
                  onClick={() => openCategoryEditor()}
                  style={{ background: "#22577A", borderColor: "#22577A" }}
                >
                  Add Category
                </Button>
              </div>
            </div>

            {/* PREVIEW GRID VIEW */}
            {viewMode === "grid" && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {categories.map((cat, idx) => {
                  const stats = categoryStats.get(cat.CategoryID);
                  const isHidden = cat.isActive === false;
                  const isUploading = uploadingKey === `quick-${cat.CategoryID}`;
                  return (
                    <div
                      key={cat.CategoryID}
                      className="bg-white border border-slate-200 p-3 space-y-2.5 flex flex-col"
                    >
                      <CategoryCard
                        category={cat}
                        itemCount={stats?.count ?? 0}
                        startingPriceLabel={stats?.startingPriceLabel}
                        variant="editorial"
                        showDetails
                        isOperator
                        uploading={isUploading}
                        onPrimaryClick={(c) =>
                          navigate(`/categories/${encodeURIComponent(c.slug)}`)
                        }
                        onViewInShop={
                          cat.secondaryCtaAction === "shop"
                            ? undefined
                            : (c) =>
                                navigate(`/shop?category=${encodeURIComponent(c.slug)}`)
                        }
                        onSelectSub={(c, subSlug) =>
                          navigate(
                            `/categories/${encodeURIComponent(c.slug)}?sub=${encodeURIComponent(
                              subSlug
                            )}`
                          )
                        }
                        onQuickUploadImage={(c, file) =>
                          void handleQuickUploadCategoryImage(c, file)
                        }
                        onEdit={(c) => openCategoryEditor(c, "details")}
                      />

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-slate-600">
                        <span className="truncate font-medium">
                          CTA: <strong className="text-slate-900">{cat.ctaLabel || "SHOP NOW"}</strong>{" "}
                          · /categories/{cat.slug}
                        </span>
                        <div className="flex flex-wrap items-center gap-1 shrink-0">
                          <Button
                            size="small"
                            icon={<ArrowUpOutlined />}
                            disabled={idx === 0}
                            aria-label={`Move ${cat.name} Up`}
                            onClick={() => handleReorderCategory(idx, -1)}
                          />
                          <Button
                            size="small"
                            icon={<ArrowDownOutlined />}
                            disabled={idx === categories.length - 1}
                            aria-label={`Move ${cat.name} Down`}
                            onClick={() => handleReorderCategory(idx, 1)}
                          />
                          <Button
                            size="small"
                            icon={<LinkOutlined />}
                            onClick={() => openCategoryEditor(cat, "products")}
                          >
                            Products
                          </Button>
                          <Button
                            size="small"
                            loading={togglingId === cat.CategoryID}
                            icon={isHidden ? <EyeOutlined /> : <EyeInvisibleOutlined />}
                            onClick={() => void handleToggleCategoryVisibility(cat)}
                          >
                            {isHidden ? "Show" : "Hide"}
                          </Button>
                          <Button
                            size="small"
                            icon={<EyeOutlined />}
                            onClick={() =>
                              navigate(`/categories/${encodeURIComponent(cat.slug)}`)
                            }
                          >
                            Live
                          </Button>
                          <Button
                            size="small"
                            type="primary"
                            icon={<EditOutlined />}
                            onClick={() => openCategoryEditor(cat, "details")}
                            style={{ background: "#22577A", borderColor: "#22577A" }}
                          >
                            Edit
                          </Button>
                          <Popconfirm
                            title={`Delete "${cat.name}" category?`}
                            description="This removes the category tile and its landing route."
                            okText="Delete"
                            cancelText="Cancel"
                            onConfirm={() => handleDeleteCategory(cat.CategoryID, cat.name)}
                          >
                            <Button
                              size="small"
                              danger
                              icon={<DeleteOutlined />}
                              disabled={categories.length <= 1}
                              aria-label={`Delete ${cat.name}`}
                            />
                          </Popconfirm>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* MANAGE LIST VIEW */}
            {viewMode === "list" && (
              <div className="space-y-3">
                {categories.map((cat, idx) => {
                  const stats = categoryStats.get(cat.CategoryID);
                  const isHidden = cat.isActive === false;
                  const isUploading = uploadingKey === `quick-${cat.CategoryID}`;
                  return (
                    <div
                      key={cat.CategoryID}
                      className={`rounded-xl border border-slate-200/90 bg-slate-50/60 hover:bg-white p-3.5 sm:p-4 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                        isHidden ? "opacity-75" : ""
                      }`}
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <img
                          src={cat.coverImage}
                          alt={cat.name}
                          referrerPolicy="no-referrer"
                          className="w-20 h-14 object-cover border border-slate-200 shrink-0 bg-slate-100"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-bold text-slate-900 truncate">
                              {cat.name}
                            </span>
                            <span className="text-[11px] font-medium text-[#22577A]">
                              /categories/{cat.slug}
                            </span>
                            {isHidden && (
                              <span className="text-[11px] font-semibold text-amber-700">
                                · Hidden
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-600 line-clamp-1 mt-0.5">
                            {cat.tagline}
                          </div>
                          <div className="flex items-center gap-2 flex-wrap text-[11px] text-slate-500 mt-1 tabular-nums">
                            <span className="font-semibold text-slate-800">
                              {stats?.count ?? 0}{" "}
                              {(stats?.count ?? 0) === 1 ? "product" : "products"}
                            </span>
                            {stats?.startingPriceLabel && (
                              <span>· From {stats.startingPriceLabel}</span>
                            )}
                            <span>· CTA: {cat.ctaLabel || "SHOP NOW"}</span>
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-600">
                              <span
                                className="w-2.5 h-2.5 rounded-full border border-slate-300 shrink-0"
                                style={{
                                  background: buildCategoryAccentFillCss(cat.heroTheme),
                                }}
                              />
                              <span>{describeHeroThemeSummary(cat.heroTheme)}</span>
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                        <Button
                          size="small"
                          icon={<ArrowUpOutlined />}
                          disabled={idx === 0}
                          aria-label={`Move ${cat.name} Up`}
                          onClick={() => handleReorderCategory(idx, -1)}
                        />
                        <Button
                          size="small"
                          icon={<ArrowDownOutlined />}
                          disabled={idx === categories.length - 1}
                          aria-label={`Move ${cat.name} Down`}
                          onClick={() => handleReorderCategory(idx, 1)}
                        />
                        <label className="inline-flex items-center gap-1 h-6 px-2 rounded border border-slate-300 bg-white hover:border-[#22577A] text-xs font-medium text-slate-700 cursor-pointer whitespace-nowrap">
                          <UploadOutlined />
                          <span>{isUploading ? "Uploading..." : "Photo"}</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            disabled={isUploading}
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) void handleQuickUploadCategoryImage(cat, f);
                              e.target.value = "";
                            }}
                          />
                        </label>
                        <Button
                          size="small"
                          icon={<LinkOutlined />}
                          onClick={() => openCategoryEditor(cat, "products")}
                        >
                          Products
                        </Button>
                        <Button
                          size="small"
                          icon={<BgColorsOutlined />}
                          aria-label={`Edit ${cat.name} Colors`}
                          onClick={() => openCategoryEditor(cat, "colors")}
                        >
                          Colors
                        </Button>
                        <Button
                          size="small"
                          loading={togglingId === cat.CategoryID}
                          icon={isHidden ? <EyeOutlined /> : <EyeInvisibleOutlined />}
                          onClick={() => void handleToggleCategoryVisibility(cat)}
                        >
                          {isHidden ? "Show" : "Hide"}
                        </Button>
                        <Button
                          size="small"
                          icon={<EyeOutlined />}
                          onClick={() =>
                            navigate(`/categories/${encodeURIComponent(cat.slug)}`)
                          }
                        >
                          Live
                        </Button>
                        <Button
                          size="small"
                          type="primary"
                          icon={<EditOutlined />}
                          onClick={() => openCategoryEditor(cat, "details")}
                          style={{ background: "#22577A", borderColor: "#22577A" }}
                        >
                          Edit
                        </Button>
                        <Popconfirm
                          title={`Delete "${cat.name}" category?`}
                          description="This removes the category tile and its landing route."
                          okText="Delete"
                          cancelText="Cancel"
                          onConfirm={() => handleDeleteCategory(cat.CategoryID, cat.name)}
                        >
                          <Button
                            size="small"
                            danger
                            icon={<DeleteOutlined />}
                            disabled={categories.length <= 1}
                            aria-label={`Delete ${cat.name}`}
                          />
                        </Popconfirm>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: Slideshow */}
        {activeTab === "slideshow" && (
          <div className="space-y-4">
            {activeLandingSlide && (
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <EyeOutlined className="text-[#3393B8]" />
                    <span className="text-xs font-bold text-slate-900">
                      Preview
                    </span>
                    <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
                      ({previewSlideIdx + 1}/{landingCms.heroSlides.length} · {landingSpeedSec}s)
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label="Preview Previous Slide"
                      onClick={() =>
                        setPreviewSlideIdx((prev) =>
                          getPrevSlideIndex(prev, landingCms.heroSlides.length)
                        )
                      }
                      className="w-7 h-7 rounded-lg border border-slate-200 flex items-center justify-center hover:bg-slate-50 cursor-pointer"
                    >
                      <LeftOutlined className="text-[10px]" />
                    </button>
                    <button
                      type="button"
                      aria-label="Preview Next Slide"
                      onClick={() =>
                        setPreviewSlideIdx((prev) =>
                          getNextSlideIndex(prev, landingCms.heroSlides.length)
                        )
                      }
                      className="w-7 h-7 rounded-lg border border-slate-200 flex items-center justify-center hover:bg-slate-50 cursor-pointer"
                    >
                      <RightOutlined className="text-[10px]" />
                    </button>
                  </div>
                </div>

                <div
                  style={{ background: buildHeroBackgroundCss(landingCms.heroTheme) }}
                  className="relative rounded-xl overflow-hidden pt-4 text-center border border-slate-100"
                >
                  <h4
                    style={{
                      color:
                        landingCms.heroTheme?.headlineColor ||
                        DEFAULT_HERO_THEME.headlineColor,
                    }}
                    className="px-3 text-sm font-semibold leading-snug"
                  >
                    {activeLandingSlide.headline}
                  </h4>
                  <p
                    style={{
                      color:
                        landingCms.heroTheme?.subheadlineColor ||
                        DEFAULT_HERO_THEME.subheadlineColor,
                    }}
                    className="px-3 mt-1 text-[11px] line-clamp-2"
                  >
                    {activeLandingSlide.subheadline}
                  </p>
                  <img
                    src={activeLandingSlide.image}
                    alt={activeLandingSlide.headline}
                    referrerPolicy="no-referrer"
                    style={{
                      maskImage:
                        buildHeroImageMaskCss(landingCms.heroTheme) === "none"
                          ? undefined
                          : buildHeroImageMaskCss(landingCms.heroTheme),
                      WebkitMaskImage:
                        buildHeroImageMaskCss(landingCms.heroTheme) === "none"
                          ? undefined
                          : buildHeroImageMaskCss(landingCms.heroTheme),
                    }}
                    className="w-full h-36 object-cover mt-1 block"
                  />
                </div>
              </div>
            )}

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="text-xs font-bold text-[#22577A]">
                  Speed
                </div>
                <div className="flex items-center gap-2">
                  <label
                    htmlFor="product-landing-speed"
                    className="text-xs font-semibold text-slate-700"
                  >
                    Interval
                  </label>
                  <InputNumber
                    id="product-landing-speed"
                    min={1.5}
                    max={20}
                    step={0.5}
                    value={landingSpeedSec}
                    onChange={(val) => {
                      if (typeof val === "number") {
                        setLandingCms((prev) => ({
                          ...prev,
                          slideshowSpeedMs: clampSlideshowSpeedMs(val * 1000),
                        }));
                      }
                    }}
                    style={{ width: 90 }}
                  />
                </div>
              </div>

              <Slider
                min={1.5}
                max={15}
                step={0.5}
                value={landingSpeedSec}
                onChange={(val) =>
                  setLandingCms((prev) => ({
                    ...prev,
                    slideshowSpeedMs: clampSlideshowSpeedMs(val * 1000),
                  }))
                }
              />

              <div className="flex flex-wrap items-center gap-2">
                {SPEED_PRESETS.map((preset) => {
                  const isActive = landingCms.slideshowSpeedMs === preset.ms;
                  return (
                    <button
                      key={preset.ms}
                      type="button"
                      onClick={() =>
                        setLandingCms((prev) => ({
                          ...prev,
                          slideshowSpeedMs: preset.ms,
                        }))
                      }
                      className={`px-3 py-1 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                        isActive
                          ? "bg-[#3393B8] text-white border-[#3393B8]"
                          : "bg-white text-slate-700 border-slate-200 hover:border-[#3393B8]"
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Categories Section Title
                </label>
                <Input
                  value={landingCms.categoriesHeading}
                  onChange={(e) =>
                    setLandingCms((prev) => ({
                      ...prev,
                      categoriesHeading: e.target.value,
                    }))
                  }
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Why Choose Us Title
                </label>
                <Input
                  value={landingCms.whyChooseHeading}
                  onChange={(e) =>
                    setLandingCms((prev) => ({
                      ...prev,
                      whyChooseHeading: e.target.value,
                    }))
                  }
                />
              </div>
            </div>

            <HeroThemeEditor
              value={landingCms.heroTheme}
              onChange={(nextTheme) =>
                setLandingCms((prev) => ({ ...prev, heroTheme: nextTheme }))
              }
              title="Colors"
              previewHeadline={activeLandingSlide?.headline || "Aluminium & Glazing Systems"}
              previewSubheadline="Aluminium & Glazing Systems"
              previewImage={activeLandingSlide?.image || "/assets/products/hero-showroom.jpg"}
              copySources={[
                { id: "about-hero", label: "About", theme: aboutHeroTheme },
                ...categories.map((cat) => ({
                  id: `cat-${cat.CategoryID}`,
                  label: cat.name,
                  theme: normalizeHeroTheme(cat.heroTheme, DEFAULT_HERO_THEME),
                })),
              ]}
              onApplyToAll={handleApplyThemeToAllCategories}
              applyToAllLabel="Apply"
              applyingToAll={applyingAllCategories}
            />

            <div className="flex items-center justify-between gap-3 flex-wrap pt-2 border-t border-slate-100">
              <span className="text-xs font-bold text-slate-800">
                Slides
              </span>
              <Button
                type="dashed"
                icon={<PlusOutlined />}
                onClick={() => {
                  const nextIdx = landingCms.heroSlides.length + 1;
                  const preset =
                    PRODUCT_ASSET_PRESETS[nextIdx % PRODUCT_ASSET_PRESETS.length];
                  setLandingCms((prev) => ({
                    ...prev,
                    heroSlides: [
                      ...prev.heroSlides,
                      {
                        id: `prod-slide-${Date.now()}`,
                        headline: `Architectural Product Series ${nextIdx}`,
                        subheadline:
                          "Precision extruded aluminium framing paired with solar low-E glazing.",
                        image: preset.url,
                      },
                    ],
                  }));
                  setPreviewSlideIdx(landingCms.heroSlides.length);
                }}
              >
                Add
              </Button>
            </div>

            <div className="space-y-3">
              {landingCms.heroSlides.map((slide, idx) => (
                <div
                  key={slide.id}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-700">
                      Slide {idx + 1}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <Button
                        size="small"
                        icon={<ArrowUpOutlined />}
                        disabled={idx === 0}
                        onClick={() =>
                          setLandingCms((prev) => ({
                            ...prev,
                            heroSlides: moveArrayItem(prev.heroSlides, idx, -1),
                          }))
                        }
                      />
                      <Button
                        size="small"
                        icon={<ArrowDownOutlined />}
                        disabled={idx === landingCms.heroSlides.length - 1}
                        onClick={() =>
                          setLandingCms((prev) => ({
                            ...prev,
                            heroSlides: moveArrayItem(prev.heroSlides, idx, 1),
                          }))
                        }
                      />
                      <Button
                        size="small"
                        danger
                        icon={<DeleteOutlined />}
                        disabled={landingCms.heroSlides.length <= 1}
                        onClick={() =>
                          setLandingCms((prev) => ({
                            ...prev,
                            heroSlides: prev.heroSlides.filter((s) => s.id !== slide.id),
                          }))
                        }
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Headline
                    </label>
                    <Input
                      value={slide.headline}
                      onChange={(e) => {
                        const val = e.target.value;
                        setLandingCms((prev) => ({
                          ...prev,
                          heroSlides: prev.heroSlides.map((s) =>
                            s.id === slide.id ? { ...s, headline: val } : s
                          ),
                        }));
                        setPreviewSlideIdx(idx);
                      }}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Subheadline
                    </label>
                    <Input.TextArea
                      rows={2}
                      value={slide.subheadline}
                      onChange={(e) => {
                        const val = e.target.value;
                        setLandingCms((prev) => ({
                          ...prev,
                          heroSlides: prev.heroSlides.map((s) =>
                            s.id === slide.id ? { ...s, subheadline: val } : s
                          ),
                        }));
                        setPreviewSlideIdx(idx);
                      }}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Slide Image URL
                    </label>
                    <Input
                      value={slide.image}
                      onChange={(e) => {
                        const val = e.target.value;
                        setLandingCms((prev) => ({
                          ...prev,
                          heroSlides: prev.heroSlides.map((s) =>
                            s.id === slide.id ? { ...s, image: val } : s
                          ),
                        }));
                        setPreviewSlideIdx(idx);
                      }}
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border border-dashed border-slate-300 bg-white text-xs font-medium cursor-pointer hover:border-[#22577A]">
                      <UploadOutlined />
                      <span>
                        {uploadingKey === slide.id ? "Uploading..." : "Upload Photo"}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        style={{ display: "none" }}
                        onChange={(e) => {
                          if (e.target.files?.[0]) {
                            handleUpload(e.target.files[0], slide.id, (url) => {
                              setLandingCms((prev) => ({
                                ...prev,
                                heroSlides: prev.heroSlides.map((s) =>
                                  s.id === slide.id ? { ...s, image: url } : s
                                ),
                              }));
                            });
                          }
                        }}
                      />
                    </label>
                    {PRODUCT_ASSET_PRESETS.slice(0, 6).map((preset) => (
                      <button
                        key={preset.url}
                        type="button"
                        onClick={() => {
                          setLandingCms((prev) => ({
                            ...prev,
                            heroSlides: prev.heroSlides.map((s) =>
                              s.id === slide.id ? { ...s, image: preset.url } : s
                            ),
                          }));
                          setPreviewSlideIdx(idx);
                        }}
                        className="px-2 py-1 rounded-md bg-white border border-slate-200 hover:border-[#3393B8] text-[11px] font-medium cursor-pointer"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-2">
              <Button
                type="primary"
                size="large"
                block
                loading={savingLanding}
                icon={<SaveOutlined />}
                onClick={handleSaveLandingSlideshow}
                style={{
                  background: "#22577A",
                  borderColor: "#22577A",
                  fontWeight: 600,
                }}
              >
                Publish
              </Button>
            </div>
          </div>
        )}

        {/* TAB 3: Highlights */}
        {activeTab === "whychoose" && (
          <div className="space-y-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div className="flex-1 min-w-0">
                <label
                  htmlFor="why-choose-heading-input"
                  className="block text-xs font-bold text-[#22577A] mb-1"
                >
                  Heading
                </label>
                <Input
                  id="why-choose-heading-input"
                  value={landingCms.whyChooseHeading}
                  placeholder="Highlights"
                  onChange={(e) =>
                    setLandingCms((prev) => ({
                      ...prev,
                      whyChooseHeading: e.target.value,
                    }))
                  }
                />
              </div>

              <Button
                type="dashed"
                icon={<PlusOutlined />}
                onClick={() => {
                  const nextNum = landingCms.whyChooseUs.length + 1;
                  setLandingCms((prev) => ({
                    ...prev,
                    whyChooseUs: [
                      ...prev.whyChooseUs,
                      {
                        id: `why-${Date.now()}`,
                        metric: "100%",
                        title: `Engineering Point ${nextNum}`,
                        percent: 90,
                        icon: "craft",
                        accent: "blue",
                      },
                    ],
                  }));
                }}
              >
                Add
              </Button>
            </div>

            <div className="space-y-3">
              {landingCms.whyChooseUs.map((item, idx) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-800">
                      Infographic Item {String(idx + 1).padStart(2, "0")}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <Button
                        size="small"
                        icon={<ArrowUpOutlined />}
                        disabled={idx === 0}
                        aria-label={`Move ${item.title} Up`}
                        onClick={() =>
                          setLandingCms((prev) => ({
                            ...prev,
                            whyChooseUs: moveArrayItem(prev.whyChooseUs, idx, -1),
                          }))
                        }
                      />
                      <Button
                        size="small"
                        icon={<ArrowDownOutlined />}
                        disabled={idx === landingCms.whyChooseUs.length - 1}
                        aria-label={`Move ${item.title} Down`}
                        onClick={() =>
                          setLandingCms((prev) => ({
                            ...prev,
                            whyChooseUs: moveArrayItem(prev.whyChooseUs, idx, 1),
                          }))
                        }
                      />
                      <Button
                        size="small"
                        danger
                        icon={<DeleteOutlined />}
                        disabled={landingCms.whyChooseUs.length <= 1}
                        aria-label={`Delete ${item.title}`}
                        onClick={() =>
                          setLandingCms((prev) => ({
                            ...prev,
                            whyChooseUs: prev.whyChooseUs.filter(
                              (w) => w.id !== item.id
                            ),
                          }))
                        }
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div>
                      <label
                        htmlFor={`why-metric-${item.id}`}
                        className="block text-[11px] font-semibold text-slate-700 mb-1"
                      >
                        Key Metric / Value
                      </label>
                      <Input
                        id={`why-metric-${item.id}`}
                        value={item.metric}
                        placeholder="20 mm"
                        onChange={(e) => {
                          const val = e.target.value;
                          setLandingCms((prev) => ({
                            ...prev,
                            whyChooseUs: prev.whyChooseUs.map((w) =>
                              w.id === item.id ? { ...w, metric: val } : w
                            ),
                          }));
                        }}
                      />
                    </div>

                    <div>
                      <label
                        htmlFor={`why-title-${item.id}`}
                        className="block text-[11px] font-semibold text-slate-700 mb-1"
                      >
                        Simple Short Title
                      </label>
                      <Input
                        id={`why-title-${item.id}`}
                        value={item.title}
                        placeholder="Slim Sightlines"
                        onChange={(e) => {
                          const val = e.target.value;
                          setLandingCms((prev) => ({
                            ...prev,
                            whyChooseUs: prev.whyChooseUs.map((w) =>
                              w.id === item.id ? { ...w, title: val } : w
                            ),
                          }));
                        }}
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        Infographic Icon
                      </label>
                      <Select
                        value={item.icon}
                        style={{ width: "100%" }}
                        onChange={(val: WhyChooseIcon) =>
                          setLandingCms((prev) => ({
                            ...prev,
                            whyChooseUs: prev.whyChooseUs.map((w) =>
                              w.id === item.id ? { ...w, icon: val } : w
                            ),
                          }))
                        }
                        options={[
                          { label: "Precision Compass", value: "precision" },
                          { label: "Warranty Shield", value: "shield" },
                          { label: "Acoustic Seal", value: "acoustic" },
                          { label: "Weather Proof", value: "weather" },
                          { label: "Award Craft", value: "craft" },
                          { label: "On-Time Delivery", value: "speed" },
                        ]}
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        Ring Accent Color
                      </label>
                      <Select
                        value={item.accent}
                        style={{ width: "100%" }}
                        onChange={(val: WhyChooseAccent) =>
                          setLandingCms((prev) => ({
                            ...prev,
                            whyChooseUs: prev.whyChooseUs.map((w) =>
                              w.id === item.id ? { ...w, accent: val } : w
                            ),
                          }))
                        }
                        options={[
                          { label: "Brand Navy (#22577A)", value: "navy" },
                          { label: "Ocean Blue (#3393B8)", value: "blue" },
                          { label: "Sky Cyan (#5CB6D2)", value: "cyan" },
                          { label: "Signal Red (#E60000)", value: "red" },
                        ]}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600">
                      <span>Infographic Ring Fill</span>
                      <span className="tabular-nums text-[#22577A]">
                        {item.percent}%
                      </span>
                    </div>
                    <Slider
                      min={15}
                      max={100}
                      step={1}
                      value={item.percent}
                      onChange={(val) =>
                        setLandingCms((prev) => ({
                          ...prev,
                          whyChooseUs: prev.whyChooseUs.map((w) =>
                            w.id === item.id ? { ...w, percent: val } : w
                          ),
                        }))
                      }
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-2">
              <Button
                type="primary"
                size="large"
                block
                loading={savingLanding}
                icon={<SaveOutlined />}
                onClick={handleSaveLandingSlideshow}
                style={{
                  background: "#22577A",
                  borderColor: "#22577A",
                  fontWeight: 600,
                }}
              >
                Publish
              </Button>
            </div>
          </div>
        )}
      </Spin>

      {/* Shared Category Editor Modal */}
      <CategoryEditorModal
        open={editorOpen}
        onClose={() => {
          setEditorOpen(false);
          setEditingCategory(null);
        }}
        category={editingCategory}
        allCategories={categories}
        defaultHeroTheme={landingCms.heroTheme}
        initialSection={editorSection}
        copySources={
          [
            {
              id: "prod-landing",
              label: "Categories Page",
              theme: normalizeHeroTheme(landingCms.heroTheme, DEFAULT_HERO_THEME),
            },
            {
              id: "about-hero",
              label: "About",
              theme: aboutHeroTheme,
            },
            ...categories
              .filter((c) => c.CategoryID !== editingCategory?.CategoryID)
              .map((c) => ({
                id: `cat-${c.CategoryID}`,
                label: c.name,
                theme: normalizeHeroTheme(c.heroTheme, DEFAULT_HERO_THEME),
              })),
          ] as HeroThemeCopySource[]
        }
        onApplyThemeToAll={handleApplyThemeToAllCategories}
        applyingToAll={applyingAllCategories}
        onSaved={() => {
          setRefreshTick((t) => t + 1);
          broadcastCategoriesUpdated();
          void fetchAllProductCms();
        }}
      />
    </AdminPortalShell>
  );
}
