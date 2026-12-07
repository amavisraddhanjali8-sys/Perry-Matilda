import { useEffect, useMemo, useRef, useState, type TouchEvent as ReactTouchEvent } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { App as AntdApp, Modal } from "antd";
import {
  FiArrowLeft,
  FiCheck,
  FiChevronLeft,
  FiChevronRight,
  FiDownload,
  FiFileText,
  FiHeart,
  FiLayers,
  FiMail,
  FiMaximize2,
  FiMinus,
  FiPlus,
  FiRotateCw,
  FiSettings,
  FiShoppingBag,
  FiSliders,
  FiStar,
  FiTruck,
} from "react-icons/fi";
import {
  MdColorLens,
  MdOutlineArchitecture,
  MdOutlineLock,
  MdOutlineStraighten,
  MdOutlineViewCompact,
  MdOutlineWindow,
} from "react-icons/md";
import AxiosConfig from "../Context/AxiosConfig";
import { useAuth } from "../Context/AuthContext";
import { useFurniture } from "../Context/useFurniture";
import { isOperatorRole } from "../../../shared/roleHelpers";
import { buildSignupRedirectUrl } from "../utils/authHelpers";
import { detectHorizontalSwipe } from "../utils/touchGestureHelpers";
import AboutTaglineHeading from "../components/AboutTaglineHeading";
import ProductSystemCard from "../components/ProductSystemCard";
import ConfigurationDiagramSvg from "../components/ConfigurationDiagramSvg";
import CertificationBadgeCard from "../components/CertificationBadgeCard";
import ProductAccessoriesShowcase from "../components/ProductAccessoriesShowcase";
import PageAdBannerSlideshow from "../components/PageAdBannerSlideshow";
import RequestQuoteModal from "../components/RequestQuoteModal";
import PageMetadata from "../components/PageMetadata";
import RequestQuoteButton from "../components/RequestQuoteButton";
import { buildProductJsonLd } from "../../../shared/seoMetadataHelpers";
import { DEFAULT_CUSTOMIZATION_OPTIONS } from "../../../shared/commercePlatformHelpers";
import ProductPageDesignerModal from "../components/furnish/ProductPageDesignerModal";
import Product3DAndMediaViewer from "../components/furnish/Product3DAndMediaViewer";
import ColorVariantManagerModal from "../components/furnish/ColorVariantManagerModal";
import {
  canAccountDesignProduct,
  canAccountApproveDesign,
} from "../../../shared/productDesignAndBundleHelpers";
import { SUPPORTED_CURRENCY_CODES } from "../../../shared/currencyHelpers";
import {
  DEFAULT_DESIGNS_CATALOG,
  DEFAULT_PRODUCT_CATEGORIES,
  classifyHexColorFamily,
  hasPerformanceSpec,
  normalizeDesignItem,
  normalizeProductCategory,
  resolveRelatedDesigns,
  sanitizeDesignImages,
  slugifyCategoryName,
  triggerDesignSpecDownload,
  type CustomizationCategory,
  type DesignItem,
  type ProductCategory,
} from "../../../shared/productCatalogHelpers";

type DetailTabKey = "features" | "performance" | "configuration" | "download";

function renderCustomizationIcon(category: CustomizationCategory) {
  switch (category) {
    case "color":
      return <MdColorLens className="text-2xl text-white" />;
    case "glass":
      return <MdOutlineWindow className="text-2xl text-white" />;
    case "frame":
      return <MdOutlineViewCompact className="text-2xl text-white" />;
    case "size":
      return <MdOutlineStraighten className="text-2xl text-white" />;
    case "hardware":
      return <MdOutlineLock className="text-2xl text-white" />;
    case "style":
    default:
      return <MdOutlineArchitecture className="text-2xl text-white" />;
  }
}

export default function ProductDetails() {
  const { message } = AntdApp.useApp();
  const { designId } = useParams<{ designId?: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const { user, isLoggedIn } = useAuth();
  const {
    products: furnitureProducts,
    addToCart: addFurnitureToCart,
    addBundleToCart,
    open360View,
    openCustomizer,
    toggleWishlist,
    isInWishlist,
    currency,
    setCurrency,
    formatPrice,
    approvalSettings,
    approveProductDesign,
    rejectProductDesign,
    updateProductMediaAndVariants,
  } = useFurniture();

  const [designerModalOpen, setDesignerModalOpen] = useState(false);
  const [colorVariantModalOpen, setColorVariantModalOpen] = useState(false);
  const [bundleAdded, setBundleAdded] = useState(false);

  const initialMediaMode = useMemo<"photo" | "3d" | "video" | "turntable">(() => {
    const params = new URLSearchParams(location.search);
    const v = params.get("view");
    if (v === "3d") return "3d";
    if (v === "video") return "video";
    if (v === "360" || v === "turntable") return "turntable";
    return "photo";
  }, [location.search]);

  const resolvedId = useMemo(() => {
    if (designId) return designId;
    const params = new URLSearchParams(location.search);
    return params.get("id") || "1";
  }, [designId, location.search]);

  const furnitureMatch = useMemo(
    () => furnitureProducts.find((p) => p.id === resolvedId) || null,
    [furnitureProducts, resolvedId]
  );
  const [selectedFurnitureColor, setSelectedFurnitureColor] = useState(0);
  const [selectedFurnitureAngle, setSelectedFurnitureAngle] = useState(0);
  const [furnitureQty, setFurnitureQty] = useState(1);
  const [furnitureAdded, setFurnitureAdded] = useState(false);

  useEffect(() => {
    setSelectedFurnitureColor(0);
    setSelectedFurnitureAngle(0);
    setFurnitureQty(1);
    setFurnitureAdded(false);
  }, [resolvedId]);

  const [allDesigns, setAllDesigns] = useState<DesignItem[]>(() =>
    DEFAULT_DESIGNS_CATALOG.map((d) => normalizeDesignItem(d))
  );
  const [categories, setCategories] = useState<ProductCategory[]>(
    DEFAULT_PRODUCT_CATEGORIES
  );
  const [rawDesign, setRawDesign] = useState<DesignItem | null>(null);
  const [apiRelated, setApiRelated] = useState<DesignItem[] | null>(null);
  const [loading, setLoading] = useState(true);

  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [certLightboxImg, setCertLightboxImg] = useState<{
    title: string;
    image: string;
  } | null>(null);
  const [activeTab, setActiveTab] = useState<DetailTabKey>("features");
  const [certPageIndex, setCertPageIndex] = useState(0);
  const [openFaqId, setOpenFaqId] = useState<string>("faq-1");
  const [activeShowcaseIdx, setActiveShowcaseIdx] = useState(0);
  const [inCart, setInCart] = useState(false);
  const [quoteModalOpen, setQuoteModalOpen] = useState(false);
  const [quoteAccessory, setQuoteAccessory] = useState<string | undefined>(undefined);
  const [estQty, setEstQty] = useState(1);
  const [selectedEstOptions, setSelectedEstOptions] = useState<string[]>([]);
  const [estimateResult, setEstimateResult] = useState<{
    unitPrice: number;
    estimatedTotal: number;
    estimatedLeadTimeDays: number;
  } | null>(null);
  const photoTouchRef = useRef<{ x: number; y: number; t: number } | null>(null);

  const openQuoteModal = (accessory?: string) => {
    if (!isLoggedIn) {
      message.info("Please create a customer account to request a quotation.");
      navigate(buildSignupRedirectUrl(`${location.pathname}${location.search}`, "quote"));
      return;
    }
    setQuoteAccessory(accessory);
    setQuoteModalOpen(true);
  };

  useEffect(() => {
    if (furnitureMatch) {
      setLoading(false);
      return;
    }
    let active = true;
    const load = async () => {
      try {
        setLoading(true);
        const [allRes, catsRes, singleRes] = await Promise.all([
          AxiosConfig.get("/designs/all", { params: { page: 1, limit: 100 } }),
          AxiosConfig.get("/products/categories"),
          AxiosConfig.get(`/designs/${encodeURIComponent(resolvedId)}`).catch(
            () => null
          ),
        ]);

        if (!active) return;

        const loadedList: DesignItem[] = Array.isArray(allRes.data?.data)
          ? allRes.data.data.map((d: Partial<DesignItem>) => normalizeDesignItem(d))
          : DEFAULT_DESIGNS_CATALOG.map((d) => normalizeDesignItem(d));
        setAllDesigns(loadedList);

        const rawCats = Array.isArray(catsRes.data?.data)
          ? catsRes.data.data
          : Array.isArray(catsRes.data)
          ? catsRes.data
          : [];
        if (rawCats.length > 0) {
          setCategories(
            rawCats.map((c: Partial<ProductCategory>, idx: number) =>
              normalizeProductCategory(c, idx)
            )
          );
        }

        if (singleRes?.data?.data) {
          setRawDesign(normalizeDesignItem(singleRes.data.data));
          setApiRelated(
            Array.isArray(singleRes.data.relatedDesigns)
              ? singleRes.data.relatedDesigns.map((d: Partial<DesignItem>) =>
                  normalizeDesignItem(d)
                )
              : null
          );
        } else {
          const fallbackMatch =
            loadedList.find((d) => String(d.DesignID) === String(resolvedId)) ||
            loadedList[0];
          setRawDesign(fallbackMatch ? normalizeDesignItem(fallbackMatch) : null);
          setApiRelated(null);
        }
      } catch {
        const fallback =
          DEFAULT_DESIGNS_CATALOG.find(
            (d) => String(d.DesignID) === String(resolvedId)
          ) || DEFAULT_DESIGNS_CATALOG[0];
        if (active) {
          setRawDesign(normalizeDesignItem(fallback));
          setApiRelated(null);
        }
      } finally {
        if (active) {
          setLoading(false);
          setActivePhotoIndex(0);
          setActiveShowcaseIdx(0);
          setCertPageIndex(0);
        }
      }
    };

    load();
    return () => {
      active = false;
    };
  }, [resolvedId, furnitureMatch]);

  const design: DesignItem = useMemo(() => {
    if (rawDesign) return rawDesign;
    const found =
      allDesigns.find((d) => String(d.DesignID) === String(resolvedId)) ||
      allDesigns[0] ||
      DEFAULT_DESIGNS_CATALOG[0];
    return normalizeDesignItem(found);
  }, [rawDesign, allDesigns, resolvedId]);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("cart") || "[]");
      const list = Array.isArray(saved) ? saved.map(String) : [];
      setInCart(list.includes(String(design.DesignID)));
    } catch {
      setInCart(false);
    }
  }, [design.DesignID]);

  useEffect(() => {
    if (design.faqs && design.faqs.length > 0) {
      setOpenFaqId(design.faqs[0].id);
    } else {
      setOpenFaqId("");
    }
  }, [design.DesignID, design.faqs]);

  const photos = useMemo(
    () => sanitizeDesignImages(design.Design_Image),
    [design.Design_Image]
  );

  const primaryCategory = design.Categories?.[0] || "Architectural Systems";
  const categorySlug = slugifyCategoryName(primaryCategory);

  const relatedDesigns = useMemo(() => {
    if (apiRelated && apiRelated.length > 0) return apiRelated;
    return resolveRelatedDesigns(design, allDesigns, categories, 4);
  }, [apiRelated, design, allDesigns, categories]);

  const featureBullets = design.features || [];
  const featureTable = design.featureTable;
  const hasFeatureTable = Boolean(
    featureTable && featureTable.headers.length > 0 && featureTable.rows.length > 0
  );
  const hasFeaturesTab = featureBullets.length > 0 || hasFeatureTable;
  const hasPerfTab = hasPerformanceSpec(design.performance);
  const hasConfigTab = (design.configurations || []).length > 0;
  const hasDownloadTab = (design.downloads || []).length > 0;

  const availableTabs = useMemo(() => {
    const list: Array<{ key: DetailTabKey; label: string }> = [];
    if (hasFeaturesTab) list.push({ key: "features", label: "Product Features" });
    if (hasPerfTab) list.push({ key: "performance", label: "Product Performance" });
    if (hasConfigTab) list.push({ key: "configuration", label: "Configuration" });
    if (hasDownloadTab) list.push({ key: "download", label: "Download" });
    return list;
  }, [hasFeaturesTab, hasPerfTab, hasConfigTab, hasDownloadTab]);

  useEffect(() => {
    if (availableTabs.length > 0 && !availableTabs.some((t) => t.key === activeTab)) {
      setActiveTab(availableTabs[0].key);
    }
  }, [availableTabs, activeTab]);

  useEffect(() => {
    if (furnitureMatch) return;
    const base = Number(design.price || 450);
    let active = true;
    AxiosConfig.post<{
      data?: { unitPrice: number; estimatedTotal: number; estimatedLeadTimeDays: number };
    }>("/api/v1/configurations/estimate", {
      basePrice: base,
      quantity: estQty,
      optionCodes: selectedEstOptions,
    })
      .then((res) => {
        if (active && res.data?.data) setEstimateResult(res.data.data);
      })
      .catch(() => {
        if (active) {
          setEstimateResult({
            unitPrice: base,
            estimatedTotal: base * estQty,
            estimatedLeadTimeDays: 7,
          });
        }
      });
    return () => {
      active = false;
    };
  }, [furnitureMatch, design.DesignID, design.price, estQty, selectedEstOptions]);

  const handleAddToCart = () => {
    try {
      const saved = JSON.parse(localStorage.getItem("cart") || "[]");
      const currentList: (string | number)[] = Array.isArray(saved) ? saved : [];
      const keyStr = String(design.DesignID);

      if (!currentList.some((id) => String(id) === keyStr)) {
        const nextList = [...currentList, design.DesignID];
        localStorage.setItem("cart", JSON.stringify(nextList));
        setInCart(true);
        window.dispatchEvent(new Event("innovista-cart-updated"));
        message.success(`${design.Design_Name} added to your Quote & Order Cart.`);
      } else {
        navigate("/OrderCart");
      }
    } catch {
      message.error("Could not update quote cart.");
    }
  };

  const handlePrevPhoto = () => {
    setActivePhotoIndex((prev) => (prev - 1 + photos.length) % photos.length);
  };

  const handleNextPhoto = () => {
    setActivePhotoIndex((prev) => (prev + 1) % photos.length);
  };

  const handlePhotoTouchStart = (e: ReactTouchEvent<HTMLDivElement>) => {
    const t = e.changedTouches[0];
    if (t) photoTouchRef.current = { x: t.clientX, y: t.clientY, t: Date.now() };
  };

  const handlePhotoTouchEnd = (e: ReactTouchEvent<HTMLDivElement>) => {
    const start = photoTouchRef.current;
    photoTouchRef.current = null;
    const t = e.changedTouches[0];
    if (!start || !t || photos.length <= 1) return;
    const dir = detectHorizontalSwipe(
      start.x,
      start.y,
      t.clientX,
      t.clientY,
      Date.now() - start.t
    );
    if (dir === "left") handleNextPhoto();
    else if (dir === "right") handlePrevPhoto();
  };

  const certifications = design.certifications || [];
  const certificationImages = design.certificationImages || [];
  const hasAnyCertifications =
    certifications.length > 0 || certificationImages.length > 0;

  const certPagesCount = Math.max(1, Math.ceil(certifications.length / 4));
  const visibleCerts = certifications.slice(
    certPageIndex * 4,
    certPageIndex * 4 + 4
  );

  const accessories = design.accessories || [];
  const showcases = design.clientShowcases || [];
  const activeShowcase = showcases[activeShowcaseIdx] || showcases[0];

  const perf = design.performance!;

  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const canonicalProductPath = `/products/${design.DesignID}`;

  if (furnitureMatch) {
    const activeColor =
      furnitureMatch.colors[selectedFurnitureColor] || furnitureMatch.colors[0];
    const activeAngle =
      furnitureMatch.angles[selectedFurnitureAngle] || furnitureMatch.angles[0];
    const displayImg =
      activeColor?.previewImage || activeAngle?.image || furnitureMatch.image;
    const inWish = isInWishlist(furnitureMatch.id);
    const discountPct =
      furnitureMatch.originalPrice && furnitureMatch.originalPrice > furnitureMatch.price
        ? Math.round(
            ((furnitureMatch.originalPrice - furnitureMatch.price) /
              furnitureMatch.originalPrice) *
              100
          )
        : 0;
    const relatedFurniture = furnitureProducts
      .filter((p) => p.id !== furnitureMatch.id)
      .sort((a, b) =>
        a.category === furnitureMatch.category && b.category !== furnitureMatch.category
          ? -1
          : 0
      )
      .slice(0, 4);

    return (
      <div className="w-full bg-white text-slate-900">
        <PageMetadata
          title={`${furnitureMatch.name} — Furnish Showroom`}
          description={furnitureMatch.description}
          canonicalPath={`/product/${furnitureMatch.id}`}
          ogType="product"
          ogImage={furnitureMatch.image}
        />

        <section className="w-full max-w-[1720px] mx-auto px-4 sm:px-6 md:px-8 lg:px-10 xl:px-12 py-8 sm:py-12">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Link
                to="/shop"
                className="inline-flex items-center gap-1 font-semibold text-slate-700 hover:text-[#0e4b5d] no-underline"
              >
                <FiArrowLeft className="text-xs" />
                <span>Shop Showroom</span>
              </Link>
              <span>/</span>
              <Link
                to={`/shop?category=${encodeURIComponent(furnitureMatch.category)}`}
                className="font-semibold text-slate-700 hover:text-[#0e4b5d] no-underline capitalize"
              >
                {furnitureMatch.category}
              </Link>
              <span>/</span>
              <span className="font-semibold text-[#0e4b5d]">
                {furnitureMatch.name}
              </span>
            </div>

            <div className="flex items-center gap-2.5">
              {/* Currency Selector (Default LKR) */}
              <div className="flex items-center gap-1 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1">
                <span className="text-[10px] font-bold text-slate-500 uppercase">Currency:</span>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value as typeof currency)}
                  className="text-xs font-black text-[#0e4b5d] bg-transparent focus:outline-none cursor-pointer"
                  aria-label="Currency Selection"
                >
                  {SUPPORTED_CURRENCY_CODES.map((c) => (
                    <option key={c} value={c}>
                      {c} {c === "LKR" ? "(Default)" : ""}
                    </option>
                  ))}
                </select>
              </div>

              {canAccountDesignProduct(user?.role) && (
                <>
                  <button
                    type="button"
                    onClick={() => setColorVariantModalOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-cyan-50 hover:bg-cyan-100 border border-cyan-200 text-[#0e4b5d] text-xs font-bold cursor-pointer transition-colors shadow-xs"
                    title="Manage Color Variants, 3D Models, and 360 Video"
                  >
                    <MdColorLens className="text-sm text-[#0e4b5d]" />
                    <span>🎨 Color Variants &amp; 3D Media</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setDesignerModalOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-teal-50 hover:bg-teal-100 border border-teal-200 text-[#0e4b5d] text-xs font-bold cursor-pointer transition-colors shadow-xs"
                  >
                    <FiSliders className="text-xs" />
                    <span>Design Product Page</span>
                  </button>
                </>
              )}

              {isOperatorRole(user?.role) && (
                <Link
                  to="/admin-home?tab=slideshow"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#22577A] hover:text-[#3393B8] border border-slate-200 rounded-xl px-3 py-1.5 no-underline"
                >
                  <FiSliders className="text-xs" />
                  <span>Hero Pins</span>
                </Link>
              )}
            </div>
          </div>

          {/* Pending Approval / Published Design Status Banner */}
          {furnitureMatch.designConfig && (
            <div className="mb-6">
              {furnitureMatch.designConfig.status === "pending_approval" ? (
                <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
                  <div className="flex items-start gap-3">
                    <span className="text-xl">⚠️</span>
                    <div>
                      <h4 className="text-xs sm:text-sm font-bold text-amber-950">
                        Product Page Design Draft Pending Approval
                      </h4>
                      <p className="text-xs text-amber-900/80 mt-0.5">
                        Designed by{" "}
                        <strong className="text-amber-950">{furnitureMatch.designConfig.designedBy}</strong> (
                        {furnitureMatch.designConfig.designerRole}). Requires Admin or Delegated Approver
                        approval before being published live.
                      </p>
                    </div>
                  </div>

                  {canAccountApproveDesign(user?.role, user?.email, approvalSettings) && (
                    <div className="flex items-center gap-2 shrink-0 flex-wrap">
                      <button
                        type="button"
                        onClick={async () => {
                          await approveProductDesign(furnitureMatch.id, user?.email);
                          message.success("Product page design approved & published live!");
                        }}
                        className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer shadow-sm transition-colors"
                      >
                        ✓ Approve &amp; Publish
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await rejectProductDesign(furnitureMatch.id, "Design rejected by reviewer");
                          message.info("Product page design rejected.");
                        }}
                        className="px-3 py-2 rounded-xl border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-bold cursor-pointer"
                      >
                        Reject
                      </button>
                      <button
                        type="button"
                        onClick={() => setDesignerModalOpen(true)}
                        className="px-3 py-2 rounded-xl border border-amber-200 text-amber-800 hover:bg-amber-50 text-xs font-bold cursor-pointer"
                      >
                        Review / Edit...
                      </button>
                    </div>
                  )}
                </div>
              ) : furnitureMatch.designConfig.status === "published" ? (
                <div className="p-3 rounded-2xl bg-teal-50/70 border border-teal-200/80 flex items-center justify-between text-xs text-teal-950">
                  <span className="font-semibold flex items-center gap-1.5">
                    <FiCheck className="text-teal-700 text-sm" />
                    <span>Curated Product Page Design (Approved by {furnitureMatch.designConfig.approvedBy || "Admin"})</span>
                  </span>
                  {canAccountDesignProduct(user?.role) && (
                    <button
                      type="button"
                      onClick={() => setDesignerModalOpen(true)}
                      className="font-bold text-teal-800 hover:underline cursor-pointer"
                    >
                      Edit Design →
                    </button>
                  )}
                </div>
              ) : null}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
            {/* Embedded Multi-Mode 3D, Video, Turntable & Gallery Showcase */}
            <div className="lg:col-span-7 space-y-4">
              <Product3DAndMediaViewer
                product={furnitureMatch}
                selectedColorIndex={selectedFurnitureColor}
                onSelectColorIndex={setSelectedFurnitureColor}
                selectedAngleIndex={selectedFurnitureAngle}
                onSelectAngleIndex={setSelectedFurnitureAngle}
                initialMode={initialMediaMode}
                canManageMedia={canAccountDesignProduct(user?.role)}
                onUpdateProductMedia={(updates) => {
                  updateProductMediaAndVariants(furnitureMatch.id, updates);
                  message.success("Product media and color variants updated live!");
                }}
              />
            </div>

            {/* Product Summary & Cart Controls */}
            <div className="lg:col-span-5 space-y-5">
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold text-cyan-700 uppercase tracking-wider">
                  <span>{furnitureMatch.room} collection</span>
                  <span>·</span>
                  <span>{furnitureMatch.designer}</span>
                </div>
                <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight mt-1.5">
                  {furnitureMatch.name}
                </h1>

                <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-slate-600">
                  <span className="inline-flex items-center gap-1 font-bold text-amber-600">
                    <FiStar className="fill-amber-400 text-amber-500" />
                    <span>{furnitureMatch.rating.toFixed(1)}</span>
                    <span className="text-slate-500 font-normal">
                      ({furnitureMatch.reviewsCount} reviews)
                    </span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-emerald-700 font-semibold">
                    <FiTruck />
                    <span>Ships in {furnitureMatch.deliveryDays} days</span>
                  </span>
                </div>
              </div>

              <div className="flex items-baseline gap-3">
                <span className="text-3xl font-extrabold text-[#0e4b5d] tabular-nums">
                  {formatPrice(furnitureMatch.price)}
                </span>
                {furnitureMatch.originalPrice && (
                  <span className="text-base text-slate-400 line-through tabular-nums">
                    {formatPrice(furnitureMatch.originalPrice)}
                  </span>
                )}
                {discountPct > 0 && (
                  <span className="px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 text-xs font-extrabold border border-rose-200">
                    Save {discountPct}%
                  </span>
                )}
              </div>

              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                {furnitureMatch.description}
              </p>

              {/* Color Swatches */}
              {furnitureMatch.colors.length > 0 && (
                <div className="pt-2 border-t border-slate-100">
                  <div className="flex items-center justify-between mb-2">
                    <div className="text-xs font-bold text-slate-700">
                      Finish / Color:{" "}
                      <span className="text-[#0e4b5d] font-extrabold">
                        {activeColor?.name}
                      </span>
                    </div>
                    {canAccountDesignProduct(user?.role) && (
                      <button
                        type="button"
                        onClick={() => setColorVariantModalOpen(true)}
                        className="text-[11px] font-bold text-teal-700 hover:text-teal-900 inline-flex items-center gap-1 cursor-pointer"
                        title="Upload media and edit color variants"
                      >
                        <span>Edit / Upload Media →</span>
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    {furnitureMatch.colors.map((c, idx) => (
                      <button
                        key={c.name}
                        type="button"
                        onClick={() => setSelectedFurnitureColor(idx)}
                        aria-label={`Select ${c.name}`}
                        className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer transition-all ${
                          selectedFurnitureColor === idx
                            ? "border-[#0e4b5d] bg-cyan-50/70 text-[#0e4b5d] ring-2 ring-[#0e4b5d]/15 shadow-xs font-bold"
                            : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                        }`}
                      >
                        <span
                          style={{ backgroundColor: c.hex }}
                          className="w-4 h-4 rounded-full border border-slate-300 shrink-0 shadow-xs"
                        />
                        <span>{c.name}</span>
                        {c.previewImage && (
                          <span className="text-[10px] text-teal-700 font-bold ml-0.5" title="Media attached">
                            ✓
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* BUNDLE OFFER SECTION (IF AVAILABLE) */}
              {furnitureMatch.bundleOffer?.enabled && (
                <div className="p-4 sm:p-5 rounded-2xl bg-amber-50/90 border border-amber-200 text-slate-800 space-y-3 shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-amber-950 uppercase tracking-wider">
                      <FiLayers className="text-amber-700 text-base" />
                      <span>{furnitureMatch.bundleOffer.badgeText || "Bundle Offer Available"}</span>
                    </span>
                    <span className="text-xs font-extrabold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-md">
                      Special Suite Pricing
                    </span>
                  </div>

                  <h3 className="text-sm sm:text-base font-extrabold text-slate-900 m-0">
                    {furnitureMatch.bundleOffer.title}
                  </h3>

                  <p className="text-xs text-amber-950/85 leading-relaxed m-0 font-medium">
                    {furnitureMatch.bundleOffer.conditionDescription}
                  </p>

                  <div className="space-y-1 text-xs text-slate-700">
                    <div className="font-bold text-slate-900">Included in this bundle deal:</div>
                    <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1 pl-1 m-0">
                      {furnitureMatch.bundleOffer.includedItems.map((item) => (
                        <li key={item} className="flex items-center gap-1.5 text-xs text-slate-700">
                          <FiCheck className="text-teal-700 text-xs shrink-0" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="pt-2 border-t border-amber-200 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <span className="text-xs text-slate-500 block">Bundle Price:</span>
                      <span className="text-xl font-extrabold text-slate-900 tabular-nums">
                        {formatPrice(furnitureMatch.bundleOffer.bundlePrice)}
                      </span>
                      {furnitureMatch.bundleOffer.originalBundlePrice > furnitureMatch.bundleOffer.bundlePrice && (
                        <span className="ml-2 text-xs text-slate-400 line-through tabular-nums">
                          {formatPrice(furnitureMatch.bundleOffer.originalBundlePrice)}
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        if (!furnitureMatch.bundleOffer) return;
                        addBundleToCart(furnitureMatch, furnitureMatch.bundleOffer);
                        setBundleAdded(true);
                        setTimeout(() => setBundleAdded(false), 2000);
                      }}
                      className={`px-5 py-2.5 rounded-xl font-extrabold text-xs inline-flex items-center gap-1.5 cursor-pointer shadow-sm transition-all ${
                        bundleAdded
                          ? "bg-teal-600 text-white"
                          : "bg-amber-900 hover:bg-amber-950 text-white"
                      }`}
                    >
                      {bundleAdded ? <FiCheck /> : <FiLayers />}
                      <span>{bundleAdded ? "Bundle Added!" : "Add Complete Bundle to Bag"}</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Quantity & Primary Actions */}
              <div className="pt-3 flex flex-wrap items-center gap-3">
                <div className="inline-flex items-center rounded-xl border border-slate-300 bg-slate-50 h-11">
                  <button
                    type="button"
                    aria-label="Decrease quantity"
                    onClick={() => setFurnitureQty((q) => Math.max(1, q - 1))}
                    className="w-10 h-full flex items-center justify-center text-slate-700 hover:text-slate-950 cursor-pointer"
                  >
                    <FiMinus className="text-xs" />
                  </button>
                  <span className="w-9 text-center text-sm font-bold tabular-nums">
                    {furnitureQty}
                  </span>
                  <button
                    type="button"
                    aria-label="Increase quantity"
                    onClick={() => setFurnitureQty((q) => Math.min(20, q + 1))}
                    className="w-10 h-full flex items-center justify-center text-slate-700 hover:text-slate-950 cursor-pointer"
                  >
                    <FiPlus className="text-xs" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    addFurnitureToCart(
                      furnitureMatch,
                      furnitureQty,
                      activeColor?.name
                    );
                    setFurnitureAdded(true);
                    window.setTimeout(() => setFurnitureAdded(false), 1800);
                  }}
                  className="flex-1 min-w-[180px] h-11 px-6 rounded-xl bg-[#0e4b5d] hover:bg-[#0a3542] text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer shadow-sm transition-colors"
                >
                  {furnitureAdded ? (
                    <>
                      <FiCheck />
                      <span>Added to Bag</span>
                    </>
                  ) : (
                    <>
                      <FiShoppingBag />
                      <span>Add to Bag</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => toggleWishlist(furnitureMatch.id)}
                  aria-label="Toggle wishlist"
                  className={`h-11 px-3.5 rounded-xl border flex items-center justify-center gap-1.5 text-xs font-semibold cursor-pointer transition-colors ${
                    inWish
                      ? "border-rose-300 bg-rose-50 text-rose-600"
                      : "border-slate-300 bg-white text-slate-700 hover:border-slate-400"
                  }`}
                >
                  <FiHeart className={inWish ? "fill-rose-500" : ""} />
                </button>

                <button
                  type="button"
                  onClick={() => openCustomizer(furnitureMatch)}
                  className="h-11 px-4 rounded-xl border border-slate-300 bg-white hover:border-[#0e4b5d] text-slate-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <FiSliders />
                  <span>Custom Dimensions</span>
                </button>
              </div>
            </div>
          </div>

          <ProductPageDesignerModal
            product={furnitureMatch}
            isOpen={designerModalOpen}
            onClose={() => setDesignerModalOpen(false)}
          />

          {colorVariantModalOpen && (
            <ColorVariantManagerModal
              product={furnitureMatch}
              isOpen={colorVariantModalOpen}
              onClose={() => setColorVariantModalOpen(false)}
              onSave={(updates) => {
                updateProductMediaAndVariants(furnitureMatch.id, updates);
                message.success("Color variants, 3D model & videos saved live!");
              }}
            />
          )}

          {/* Related Showroom Pieces */}
          {relatedFurniture.length > 0 && (
            <div className="mt-14 pt-10 border-t border-slate-200">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-xl font-bold text-slate-900">
                  Complementary Showroom Pieces
                </h2>
                <Link
                  to="/shop"
                  className="text-xs font-bold text-[#0e4b5d] hover:underline no-underline"
                >
                  Browse Full Shop →
                </Link>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                {relatedFurniture.map((item) => (
                  <Link
                    key={item.id}
                    to={`/product/${item.id}`}
                    className="group rounded-2xl border border-slate-200 bg-white overflow-hidden no-underline hover:shadow-md transition-all"
                  >
                    <div className="aspect-[4/3] w-full bg-slate-100 overflow-hidden">
                      <img
                        src={item.image}
                        alt={item.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                    </div>
                    <div className="p-4">
                      <div className="text-[11px] font-semibold text-cyan-700 uppercase">
                        {item.category}
                      </div>
                      <div className="text-sm font-bold text-slate-900 mt-0.5">
                        {item.name}
                      </div>
                      <div className="text-sm font-extrabold text-[#0e4b5d] mt-1 tabular-nums">
                        ${item.price.toFixed(2)}
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    );
  }

  return (
    <div className="w-full bg-white text-[#14171A]">
      <PageMetadata
        title={`${design.Design_Name} — ${primaryCategory}`}
        description={design.Design_Description}
        canonicalPath={canonicalProductPath}
        ogType="product"
        ogImage={photos[0]}
        ogImageAlt={`${design.Design_Name} — ${primaryCategory}`}
        structuredData={buildProductJsonLd({
          name: design.Design_Name,
          description: design.Design_Description,
          image: photos[0]?.startsWith("http")
            ? photos[0]
            : `${origin}${photos[0]?.startsWith("/") ? photos[0] : `/${photos[0] || ""}`}`,
          category: primaryCategory,
          url: origin ? `${origin}${canonicalProductPath}` : canonicalProductPath,
        })}
      />
      {/* Product Hero Gallery & Overview */}
      <section className="w-full max-w-[1640px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 py-8 sm:py-12">
        {loading && !rawDesign ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 animate-pulse">
            <div className="lg:col-span-6 aspect-[4/3] bg-slate-200" />
            <div className="lg:col-span-6 space-y-4">
              <div className="h-9 w-3/4 bg-slate-200" />
              <div className="h-28 w-full bg-slate-100" />
              <div className="h-11 w-48 bg-slate-200" />
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
            {/* Left Thumbnail Column + Main Image Stage */}
            <div className="lg:col-span-6 flex flex-col-reverse sm:flex-row gap-3.5 items-stretch">
              {/* Vertical Thumbnails */}
              <div className="flex sm:flex-col gap-2.5 sm:w-20 overflow-x-auto sm:overflow-y-auto shrink-0">
                {photos.map((imgUrl, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActivePhotoIndex(idx)}
                    aria-label={`View gallery photo ${idx + 1}`}
                    className={`w-20 h-20 sm:w-full sm:h-20 overflow-hidden border-2 shrink-0 cursor-pointer transition-all rounded-lg ${
                      idx === activePhotoIndex
                        ? "border-[#22577A] ring-2 ring-[#3393B8]/25 opacity-100"
                        : "border-slate-200 opacity-70 hover:opacity-100"
                    }`}
                  >
                    <img
                      src={imgUrl}
                      alt={`${design.Design_Name} thumbnail ${idx + 1}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover block"
                    />
                  </button>
                ))}
              </div>

              {/* Main Stage with Arrows, Touch Swipe & Zoom Icon */}
              <div className="relative flex-1 flex items-center gap-1.5 sm:gap-2">
                {photos.length > 1 && (
                  <button
                    type="button"
                    onClick={handlePrevPhoto}
                    aria-label="Previous product image"
                    className="w-10 h-10 sm:w-9 sm:h-9 rounded-full text-slate-600 hover:text-[#22577A] hover:bg-slate-100 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                  >
                    <FiChevronLeft className="text-lg" />
                  </button>
                )}

                <div
                  onTouchStart={handlePhotoTouchStart}
                  onTouchEnd={handlePhotoTouchEnd}
                  className="relative flex-1 aspect-[4/3] bg-slate-100 border border-slate-200 overflow-hidden rounded-xl shadow-[0_14px_38px_-22px_rgba(34,87,122,0.2)] touch-pan-y"
                >
                  <img
                    src={photos[activePhotoIndex] || photos[0]}
                    alt={design.Design_Name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover block select-none"
                  />

                  <button
                    type="button"
                    onClick={() => setLightboxOpen(true)}
                    aria-label="Zoom product image"
                    className="absolute top-3 right-3 w-10 h-10 sm:w-9 sm:h-9 rounded-full bg-white/95 hover:bg-white text-slate-700 hover:text-[#22577A] shadow-sm border border-slate-200/80 flex items-center justify-center cursor-pointer transition-colors"
                  >
                    <FiMaximize2 className="text-sm" />
                  </button>
                </div>

                {photos.length > 1 && (
                  <button
                    type="button"
                    onClick={handleNextPhoto}
                    aria-label="Next product image"
                    className="w-10 h-10 sm:w-9 sm:h-9 rounded-full text-slate-600 hover:text-[#22577A] hover:bg-slate-100 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                  >
                    <FiChevronRight className="text-lg" />
                  </button>
                )}
              </div>
            </div>

            {/* Right Overview & Quote CTA */}
            <div className="lg:col-span-6 space-y-5">
              <div>
                <div className="flex items-center justify-between gap-3 mb-1.5">
                  <Link
                    to={`/products/category/${categorySlug}`}
                    className="inline-block text-xs font-bold uppercase tracking-widest text-teal-800 hover:text-[#0e4b5d] no-underline"
                  >
                    {primaryCategory}
                  </Link>
                  {isOperatorRole(user?.role) && (
                    <Link
                      to="/ViewAllDesigns"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0e4b5d] hover:text-[#09323e] border border-slate-200 rounded-lg px-2.5 py-1 no-underline"
                    >
                      <FiSliders className="text-xs" />
                      <span>Edit in Admin</span>
                    </Link>
                  )}
                </div>
                <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight leading-tight">
                  {design.Design_Name}
                </h1>

                <p className="mt-4 text-sm sm:text-base text-slate-600 leading-relaxed">
                  {design.Design_Description}
                </p>
              </div>

              {/* Compact Finishes & Size Span Row */}
              {(design.Design_Colors?.length > 0 || design.Design_Sizes?.length > 0) && (
                <div className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  {design.Design_Colors?.length > 0 && (
                    <div>
                      <div className="font-bold text-[#0e4b5d] uppercase tracking-wider text-[11px] mb-2">
                        Available Finishes
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {design.Design_Colors.map((hex, idx) => (
                          <span
                            key={idx}
                            title={`${hex} (${classifyHexColorFamily(hex)})`}
                            style={{ backgroundColor: hex }}
                            className="w-5 h-5 rounded-full border border-slate-300 inline-block shadow-2xs"
                          />
                        ))}
                      </div>
                    </div>
                  )}

                  {design.Design_Sizes?.length > 0 && (
                    <div>
                      <div className="font-bold text-[#0e4b5d] uppercase tracking-wider text-[11px] mb-2">
                        Standard &amp; Custom Spans
                      </div>
                      <div className="text-slate-700 font-medium leading-snug">
                        {design.Design_Sizes.join(" · ")}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Live Configuration & Lead Time Estimator */}
              <div className="rounded-2xl bg-[#f6f7f9] border border-slate-200/80 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-teal-800">
                    Instant Architectural Configurator
                  </span>
                  <span className="text-xs font-extrabold text-[#0e4b5d] tabular-nums">
                    {estimateResult
                      ? `$${estimateResult.estimatedTotal.toLocaleString()} · ${estimateResult.estimatedLeadTimeDays} days`
                      : "Calculating..."}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {DEFAULT_CUSTOMIZATION_OPTIONS.slice(0, 4).map((opt) => {
                    const checked = selectedEstOptions.includes(opt.code);
                    return (
                      <button
                        key={opt.code}
                        type="button"
                        onClick={() =>
                          setSelectedEstOptions((prev) =>
                            prev.includes(opt.code)
                              ? prev.filter((c) => c !== opt.code)
                              : [...prev, opt.code]
                          )
                        }
                        className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border transition-colors cursor-pointer ${
                          checked
                            ? "bg-[#0e4b5d] text-white border-[#0e4b5d]"
                            : "bg-white text-slate-700 border-slate-200 hover:border-[#0e4b5d]"
                        }`}
                      >
                        {opt.label}
                        {opt.priceAdjustment > 0 ? ` (+$${opt.priceAdjustment})` : ""}
                      </button>
                    );
                  })}
                </div>
                <div className="flex items-center justify-between text-xs pt-1">
                  <span className="text-slate-500 font-medium">Units / Modules:</span>
                  <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white">
                    <button
                      type="button"
                      onClick={() => setEstQty((q) => Math.max(1, q - 1))}
                      className="px-2.5 py-1 text-slate-700 cursor-pointer"
                    >
                      <FiMinus className="text-xs" />
                    </button>
                    <span className="px-2.5 font-bold tabular-nums">{estQty}</span>
                    <button
                      type="button"
                      onClick={() => setEstQty((q) => Math.min(50, q + 1))}
                      className="px-2.5 py-1 text-slate-700 cursor-pointer"
                    >
                      <FiPlus className="text-xs" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Primary & Secondary Action Buttons */}
              <div className="pt-1 flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3">
                <button
                  type="button"
                  onClick={() => openQuoteModal()}
                  className="w-full sm:w-auto min-h-[44px] px-6 py-3 rounded-xl bg-[#0e4b5d] hover:bg-[#09323e] text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer shadow-md transition-colors"
                >
                  <FiMail className="text-base" />
                  <span>Request Quote</span>
                </button>

                <button
                  type="button"
                  onClick={handleAddToCart}
                  className={`w-full sm:w-auto min-h-[44px] px-5 py-3 rounded-xl border text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                    inCart
                      ? "bg-teal-50 border-[#0e4b5d] text-[#0e4b5d]"
                      : "bg-white border-slate-300 hover:border-[#0e4b5d] text-slate-800 hover:text-[#0e4b5d]"
                  }`}
                >
                  {inCart ? (
                    <>
                      <FiCheck className="text-base text-[#0e4b5d]" />
                      <span>View Quote Cart</span>
                    </>
                  ) : (
                    <>
                      <FiShoppingBag className="text-base" />
                      <span>Add to Quote Cart</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => toggleWishlist(design.DesignID)}
                  aria-label="Save system to favorites"
                  className={`min-h-[44px] px-4 py-3 rounded-xl border inline-flex items-center justify-center gap-1.5 text-xs font-bold cursor-pointer transition-colors ${
                    isInWishlist(design.DesignID)
                      ? "border-rose-300 bg-rose-50 text-rose-600"
                      : "border-slate-300 bg-white text-slate-700 hover:border-slate-400"
                  }`}
                >
                  <FiHeart className={isInWishlist(design.DesignID) ? "fill-rose-500" : ""} />
                  <span>{isInWishlist(design.DesignID) ? "Saved" : "Wishlist"}</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* 3. Dynamic Technical Tabs (Hidden completely if none configured) */}
      {availableTabs.length > 0 && (
        <section className="w-full max-w-[1640px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 pb-14">
          <div
            role="tablist"
            aria-label="Product technical specification tabs"
            className="grid grid-cols-2 sm:grid-cols-4 bg-[#f6f7f9] border border-slate-200/80 rounded-2xl p-1.5 gap-1"
          >
            {availableTabs.map((tab) => {
              const isActive = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveTab(tab.key)}
                  className={`py-3 px-4 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer text-center ${
                    isActive
                      ? "bg-[#0e4b5d] text-white shadow-sm"
                      : "text-slate-700 hover:text-[#0e4b5d] hover:bg-white"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="pt-8 space-y-8">
            {/* Tab 1: Product Features + Admin Designed / Excel Feature Table */}
            {activeTab === "features" && hasFeaturesTab && (
              <div className="space-y-8">
                {featureBullets.length > 0 && (
                  <ul className="space-y-3 pl-5 list-disc text-sm sm:text-[15px] text-[#475569] leading-relaxed max-w-5xl">
                    {featureBullets.map((feat, idx) => (
                      <li key={idx} className="pl-1 marker:text-[#3393B8]">
                        {feat}
                      </li>
                    ))}
                  </ul>
                )}

                {hasFeatureTable && featureTable && (
                  <div className="space-y-3">
                    {featureTable.title && (
                      <h3 className="text-base sm:text-lg font-bold text-[#0e4b5d] m-0">
                        {featureTable.title}
                      </h3>
                    )}

                    {/* Mobile Stacked Spec Cards (Zero Horizontal Scroll) */}
                    <div className="sm:hidden space-y-2.5" data-feature-mobile-cards="true">
                      {featureTable.rows.map((row, rIdx) => (
                        <div
                          key={rIdx}
                          className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs space-y-2"
                        >
                          {featureTable.headers.map((header, cIdx) => (
                            <div
                              key={cIdx}
                              className="flex items-start justify-between gap-3 text-xs border-b last:border-b-0 border-slate-100 pb-1.5 last:pb-0"
                            >
                              <span className="font-semibold text-[#0e4b5d] shrink-0">
                                {header}
                              </span>
                              <span className="text-slate-700 text-right font-medium">
                                {row[cIdx] || "—"}
                              </span>
                            </div>
                          ))}
                        </div>
                      ))}
                    </div>

                    {/* Desktop / Tablet Full Engineering Table */}
                    <div
                      data-feature-table="true"
                      className="hidden sm:block overflow-x-auto rounded-xl border border-slate-200 shadow-[0_8px_24px_-16px_rgba(34,87,122,0.18)]"
                    >
                      <table className="w-full min-w-[600px] border-collapse text-left text-xs sm:text-[13px]">
                        <thead>
                          <tr className="bg-[#0e4b5d] text-white font-semibold">
                            {featureTable.headers.map((header, hIdx) => (
                              <th
                                key={hIdx}
                                className="p-3.5 border-r last:border-r-0 border-white/15 whitespace-nowrap"
                              >
                                {header}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {featureTable.rows.map((row, rIdx) => (
                            <tr
                              key={rIdx}
                              className={rIdx % 2 === 0 ? "bg-white" : "bg-[#F8FAFC]"}
                            >
                              {featureTable.headers.map((_, cIdx) => (
                                <td
                                  key={cIdx}
                                  className="p-3.5 border-t border-r last:border-r-0 border-slate-200 text-slate-700"
                                >
                                  {row[cIdx] || "—"}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Tab 2: Product Performance Spec Table (Mobile Cards + Desktop Matrix) */}
            {activeTab === "performance" && hasPerfTab && (
              <>
                <div className="sm:hidden grid grid-cols-1 gap-2.5">
                  {[
                    { label: "Airtightness", value: perf.airtightness },
                    { label: "Water-tightness", value: perf.watertightness },
                    { label: "Sound Insulation", value: perf.soundInsulation },
                    { label: "Thermal Insulation", value: perf.thermalInsulation },
                    { label: "Wind Resistance", value: perf.windResistance },
                    { label: "System Type", value: perf.productType },
                    { label: "Visible Surface", value: perf.visibleSurface },
                    { label: "Wall Thickness", value: perf.wallThickness },
                    { label: "Frame Thickness", value: perf.frameThickness },
                    { label: "Size Range (mm)", value: perf.sizeRange },
                    { label: "Glass Thickness", value: perf.glassThickness },
                    { label: "Maximum Load-Bearing", value: perf.maxLoadBearing },
                  ].map((spec) => (
                    <div
                      key={spec.label}
                      className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 text-xs"
                    >
                      <span className="font-semibold text-[#0e4b5d]">{spec.label}</span>
                      <span className="font-semibold text-slate-800 text-right tabular-nums">
                        {spec.value || "—"}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="hidden sm:block overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full min-w-[700px] border-collapse text-left text-xs sm:text-[13px]">
                    <tbody>
                      <tr className="bg-[#0e4b5d] text-white font-semibold">
                        <th className="p-3.5 border-b border-r border-white/15 w-1/5">
                          Airtightness
                        </th>
                        <th className="p-3.5 border-b border-r border-white/15 w-1/5">
                          Water-tightness
                        </th>
                        <th className="p-3.5 border-b border-r border-white/15 w-1/5">
                          Sound Insulation
                        </th>
                        <th className="p-3.5 border-b border-r border-white/15 w-1/5">
                          Thermal Insulation
                        </th>
                        <th className="p-3.5 border-b border-white/15 w-1/5">
                          Wind Resistance
                        </th>
                      </tr>
                      <tr className="bg-white text-slate-700">
                        <td className="p-3.5 border-b border-r border-slate-200">
                          {perf.airtightness || "—"}
                        </td>
                        <td className="p-3.5 border-b border-r border-slate-200">
                          {perf.watertightness || "—"}
                        </td>
                        <td className="p-3.5 border-b border-r border-slate-200">
                          {perf.soundInsulation || "—"}
                        </td>
                        <td className="p-3.5 border-b border-r border-slate-200">
                          {perf.thermalInsulation || "—"}
                        </td>
                        <td className="p-3.5 border-b border-slate-200">
                          {perf.windResistance || "—"}
                        </td>
                      </tr>

                      <tr className="bg-[#F1F5F9] text-[#0e4b5d] font-semibold">
                        <th className="p-3.5 border-b border-r border-slate-200">
                          System Type
                        </th>
                        <th className="p-3.5 border-b border-r border-slate-200">
                          Visible Surface
                        </th>
                        <th className="p-3.5 border-b border-r border-slate-200">
                          Wall Thickness
                        </th>
                        <th className="p-3.5 border-b border-r border-slate-200">
                          Frame Thickness
                        </th>
                        <th className="p-3.5 border-b border-slate-200">
                          Size Range (mm)
                        </th>
                      </tr>
                      <tr className="bg-white text-slate-700">
                        <td className="p-3.5 border-b border-r border-slate-200">
                          {perf.productType || "—"}
                        </td>
                        <td className="p-3.5 border-b border-r border-slate-200">
                          {perf.visibleSurface || "—"}
                        </td>
                        <td className="p-3.5 border-b border-r border-slate-200">
                          {perf.wallThickness || "—"}
                        </td>
                        <td className="p-3.5 border-b border-r border-slate-200">
                          {perf.frameThickness || "—"}
                        </td>
                        <td className="p-3.5 border-b border-slate-200">
                          {perf.sizeRange || "—"}
                        </td>
                      </tr>

                      <tr className="bg-[#F1F5F9] text-[#0e4b5d] font-semibold">
                        <th className="p-3.5 border-b border-r border-slate-200" colSpan={3}>
                          Glass Thickness
                        </th>
                        <th className="p-3.5 border-b border-slate-200" colSpan={2}>
                          Maximum Load-Bearing
                        </th>
                      </tr>
                      <tr className="bg-white text-slate-700">
                        <td className="p-3.5 border-r border-slate-200" colSpan={3}>
                          {perf.glassThickness || "—"}
                        </td>
                        <td className="p-3.5" colSpan={2}>
                          {perf.maxLoadBearing || "—"}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </>
            )}

            {/* Tab 3: Opening Configuration Diagrams */}
            {activeTab === "configuration" && hasConfigTab && (
              <div className="py-4 flex flex-wrap items-center justify-center gap-6 sm:gap-8">
                {(design.configurations || []).map((cfg, idx) => (
                  <ConfigurationDiagramSvg key={`${cfg}-${idx}`} code={cfg} />
                ))}
              </div>
            )}

            {/* Tab 4: Download Model & CAD Files */}
            {activeTab === "download" && hasDownloadTab && (
              <div className="space-y-4 max-w-2xl">
                {(design.downloads || []).map((doc) => (
                  <button
                    key={doc.id}
                    type="button"
                    onClick={() => triggerDesignSpecDownload(design, doc)}
                    className="w-full flex items-center justify-between gap-4 p-4 rounded-xl border border-slate-200 hover:border-[#0e4b5d] bg-[#F8FAFC] hover:bg-white text-left cursor-pointer transition-all group"
                  >
                    <div className="flex items-center gap-3.5">
                      <div className="w-10 h-10 rounded-lg bg-[#0e4b5d] text-white flex flex-col items-center justify-center shrink-0">
                        {doc.fileType === "CAD" ? (
                          <FiLayers className="text-base" />
                        ) : (
                          <FiFileText className="text-base" />
                        )}
                        <span className="text-[8px] font-bold leading-none mt-0.5">
                          {doc.fileType}
                        </span>
                      </div>
                      <span className="text-sm font-semibold text-slate-800 group-hover:text-[#0e4b5d]">
                        {doc.title}
                      </span>
                    </div>
                    <FiDownload className="text-slate-400 group-hover:text-[#0e4b5d] text-base shrink-0" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* 3B. Accessories & Variants Slideshow + Auto-Sliding Ribbon (Special products e.g. Doors / Windows; hidden if empty) */}
      <ProductAccessoriesShowcase
        heading={design.accessoriesHeading || "Hardware & Accessory Variants"}
        tagline={design.accessoriesTagline}
        accessories={accessories}
        slideshowSpeedMs={design.accessoriesSlideshowSpeedMs}
        ribbonSpeed={design.accessoriesRibbonSpeed}
        onQuoteWithVariant={(variantLabel) => openQuoteModal(variantLabel)}
      />

      {/* 4. Certifications (Up to 8 Uploaded Images + Rating Badges Carousel; hidden if both empty) */}
      {hasAnyCertifications && (
        <section
          id="product-certifications"
          className="w-full bg-white py-12 border-t border-slate-100"
        >
          <div className="max-w-[1640px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 space-y-8">
            <AboutTaglineHeading
              kicker="Tested Compliance & Lab Reports"
              heading="Certifications"
              tagline="Verified thermal, wind-load, acoustic, and marine corrosion certificates."
            />

            {/* Up to 8 Uploaded Certification Images Grid */}
            {certificationImages.length > 0 && (
              <div
                data-cert-images-grid="true"
                className="grid grid-cols-2 sm:grid-cols-4 gap-4"
              >
                {certificationImages.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setCertLightboxImg({ title: item.title, image: item.image })}
                    className="group relative rounded-xl overflow-hidden border border-slate-200 hover:border-[#3393B8] bg-[#F8FAFC] text-left cursor-pointer transition-all shadow-[0_6px_20px_-14px_rgba(34,87,122,0.22)]"
                  >
                    <div className="aspect-[4/3] w-full overflow-hidden bg-slate-100">
                      <img
                        src={item.image}
                        alt={item.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 block"
                      />
                    </div>
                    <div className="px-3 py-2.5 bg-white border-t border-slate-100 flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#0e4b5d] line-clamp-1">
                        {item.title}
                      </span>
                      <FiMaximize2 className="text-[11px] text-slate-400 group-hover:text-[#3393B8] shrink-0" />
                    </div>
                  </button>
                ))}
              </div>
            )}

            {/* Structured Energy Performance Rating Carousel */}
            {certifications.length > 0 && (
              <div>
                <div className="relative flex items-center gap-2">
                  {certPagesCount > 1 && (
                    <button
                      type="button"
                      aria-label="Previous certification page"
                      onClick={() =>
                        setCertPageIndex(
                          (prev) => (prev - 1 + certPagesCount) % certPagesCount
                        )
                      }
                      className="w-9 h-9 rounded-full border border-slate-200 hover:border-[#0e4b5d] text-slate-500 hover:text-[#0e4b5d] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                    >
                      <FiChevronLeft />
                    </button>
                  )}

                  <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
                    {visibleCerts.map((cert) => (
                      <CertificationBadgeCard
                        key={cert.id}
                        cert={cert}
                        systemName={design.Design_Name}
                      />
                    ))}
                  </div>

                  {certPagesCount > 1 && (
                    <button
                      type="button"
                      aria-label="Next certification page"
                      onClick={() =>
                        setCertPageIndex((prev) => (prev + 1) % certPagesCount)
                      }
                      className="w-9 h-9 rounded-full border border-slate-200 hover:border-[#0e4b5d] text-slate-500 hover:text-[#0e4b5d] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                    >
                      <FiChevronRight />
                    </button>
                  )}
                </div>

                {certPagesCount > 1 && (
                  <div className="flex items-center justify-center gap-1.5 mt-5">
                    {Array.from({ length: certPagesCount }).map((_, idx) => (
                      <button
                        key={idx}
                        type="button"
                        aria-label={`Certifications page ${idx + 1}`}
                        onClick={() => setCertPageIndex(idx)}
                        className={`w-2 h-2 rounded-full cursor-pointer transition-colors ${
                          idx === certPageIndex ? "bg-[#0e4b5d]" : "bg-slate-300"
                        }`}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      )}

      {/* 5. FAQs Accordion (Hidden if empty) */}
      {design.faqs && design.faqs.length > 0 && (
        <section
          id="product-faqs"
          className="w-full bg-slate-50/75 border-y border-slate-100 py-12"
        >
          <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
            <AboutTaglineHeading
              kicker="Engineering Clarifications"
              heading="FAQs"
              tagline="Answers to common architectural, glazing, and coastal installation questions."
            />

            <div className="space-y-1.5">
              {design.faqs.map((faq) => {
                const isOpen = openFaqId === faq.id;
                return (
                  <div key={faq.id} className="rounded-lg overflow-hidden border border-slate-200/80 bg-white">
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpenFaqId(isOpen ? "" : faq.id)}
                      className="w-full flex items-stretch text-left bg-white hover:bg-[#F8FAFC] transition-colors cursor-pointer"
                    >
                      <span
                        className={`w-11 shrink-0 text-white flex items-center justify-center text-sm font-bold transition-colors ${
                          isOpen ? "bg-[#3393B8]" : "bg-[#0e4b5d]"
                        }`}
                      >
                        {isOpen ? <FiMinus /> : <FiPlus />}
                      </span>
                      <span className="px-4 py-3.5 text-sm font-semibold text-[#14171A]">
                        {faq.question}
                      </span>
                    </button>
                    {isOpen && (
                      <div className="bg-[#F8FAFC] px-6 py-4 text-sm text-[#475569] leading-relaxed border-t border-slate-200/70">
                        {faq.answer}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* 6. Performance & Technical Advantages (Hidden if empty) */}
      {design.advantages && design.advantages.length > 0 && (
        <section id="product-advantages" className="w-full bg-white py-12">
          <div className="max-w-[1640px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10">
            <AboutTaglineHeading
              kicker="Core Engineering Benefits"
              heading="Performance & Technical Advantages"
              tagline="Built to resist tropical heat, coastal salt air, and heavy monsoon weather."
            />

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {design.advantages.slice(0, 6).map((adv) => (
                <article
                  key={adv.id}
                  className="bg-[#F8FAFC] border border-slate-200/85 rounded-2xl overflow-hidden flex flex-col shadow-[0_10px_28px_-20px_rgba(34,87,122,0.2)]"
                >
                  <div className="aspect-[16/10] w-full bg-slate-200 overflow-hidden">
                    <img
                      src={adv.image}
                      alt={adv.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-5 space-y-2 flex-1">
                    <h3 className="text-base font-bold text-[#0e4b5d]">{adv.title}</h3>
                    <p className="text-xs sm:text-[13px] text-[#475569] leading-relaxed m-0">
                      {adv.description}
                    </p>
                  </div>
                </article>
              ))}
            </div>

            <div className="mt-8 text-center">
              <RequestQuoteButton
                size="md"
                className="rounded-full"
                onClick={() => openQuoteModal()}
              >
                <FiMail />
                <span>Request Quote</span>
              </RequestQuoteButton>
            </div>
          </div>
        </section>
      )}

      {/* 7. Customization Options 3x2 Icon Card Grid (Hidden if empty) */}
      {design.customizations && design.customizations.length > 0 && (
        <section
          id="product-customizations"
          className="w-full bg-slate-50/75 border-y border-slate-100 py-12"
        >
          <div className="max-w-[1640px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10">
            <AboutTaglineHeading
              kicker="Tailored Specifications"
              heading={`Customization Options For ${design.Design_Name}`}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {design.customizations.map((cust) => (
                <div
                  key={cust.id}
                  className="bg-white rounded-2xl border border-slate-200/90 shadow-[0_4px_14px_rgba(15,23,42,0.03)] p-7 text-center flex flex-col items-center gap-3 hover:border-[#3393B8]/60 transition-colors"
                >
                  <div className="w-14 h-14 rounded-full bg-[#0e4b5d] flex items-center justify-center shadow-sm">
                    {renderCustomizationIcon(cust.category)}
                  </div>
                  <h3 className="text-base font-bold text-[#14171A] mt-1">
                    {cust.title}
                  </h3>
                  <p className="text-xs sm:text-[13px] text-[#475569] leading-relaxed max-w-xs m-0">
                    {cust.description}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-8 text-center">
              <RequestQuoteButton
                size="md"
                className="rounded-full"
                onClick={() => openQuoteModal()}
              >
                <FiMail />
                <span>Request Quote</span>
              </RequestQuoteButton>
            </div>
          </div>
        </section>
      )}

      {/* 8. Our Partner Services (Hidden if empty) */}
      {design.partnerServices && design.partnerServices.length > 0 && (
        <section
          id="product-partner-services"
          className="relative w-full py-14 sm:py-16 overflow-hidden"
        >
          <img
            src={design.partnerServiceBannerImage || "/assets/about/facade.jpg"}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(135deg, rgba(16,42,66,0.92) 0%, rgba(34,87,122,0.85) 100%)",
            }}
          />

          <div className="relative z-10 max-w-[1640px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10">
            <div className="text-center max-w-2xl mx-auto mb-10">
              <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#5CB6D2]">
                End-To-End Project Delivery
              </span>
              <h2 className="text-2xl sm:text-3xl font-bold text-white mt-1">
                Our Partner Services
              </h2>
              <p className="mt-2.5 text-xs sm:text-sm text-sky-100/90 m-0">
                At Innovista, we partner with architects, developers, and contractors to deliver calibrated fabrication and certified installation.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {design.partnerServices.map((srv) => (
                <div
                  key={srv.id}
                  className="bg-white rounded-xl p-7 text-center shadow-lg flex flex-col items-center gap-3 border border-white/60"
                >
                  <div className="w-12 h-12 rounded-full bg-[#0e4b5d] text-white text-base font-bold flex items-center justify-center tabular-nums shadow-xs">
                    {srv.step}
                  </div>
                  <h3 className="text-base font-bold text-[#14171A] mt-1">
                    {srv.title}
                  </h3>
                  <p className="text-xs sm:text-[13px] text-[#475569] leading-relaxed m-0">
                    {srv.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 9. Client Installations Showcase Strip (Hidden cleanly if no showcases are configured!) */}
      {showcases.length > 0 && activeShowcase && (
        <section
          id="product-client-installations"
          className="w-full bg-white py-12 border-t border-slate-100"
        >
          <div className="max-w-[1640px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10">
            <AboutTaglineHeading
              kicker="Site Proof & References"
              heading="Client Installations"
              tagline="Completed architectural commissions across residential villas and commercial developments."
            />

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              <div className="lg:col-span-3 flex flex-nowrap lg:flex-col gap-2.5 overflow-x-auto no-scrollbar pb-1 lg:pb-0">
                {showcases.map((sc, idx) => {
                  const isSelected = idx === activeShowcaseIdx;
                  return (
                    <button
                      key={sc.id}
                      type="button"
                      onClick={() => setActiveShowcaseIdx(idx)}
                      className={`shrink-0 lg:w-full min-h-[44px] px-4 py-3 rounded-lg text-left text-xs sm:text-[13px] font-semibold transition-all cursor-pointer border whitespace-nowrap lg:whitespace-normal ${
                        isSelected
                          ? "bg-gradient-to-r from-[#0e4b5d] via-[#3393B8] to-[#5CB6D2] text-white border-transparent shadow-xs"
                          : "bg-[#F1F5F9] text-[#0e4b5d] border-slate-200 hover:bg-slate-200/70"
                      }`}
                    >
                      {sc.location}
                    </button>
                  );
                })}
              </div>

              <div className="lg:col-span-9 relative aspect-[16/8] min-h-[260px] rounded-xl overflow-hidden bg-slate-900 border border-slate-200">
                <img
                  src={activeShowcase.image}
                  alt={activeShowcase.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      "linear-gradient(to top, rgba(11,31,51,0.90) 0%, rgba(15,23,42,0.22) 50%, rgba(15,23,42,0.04) 100%)",
                  }}
                />

                <div className="absolute top-4 right-4 z-10">
                  <RequestQuoteButton
                    size="sm"
                    onClick={() => openQuoteModal()}
                  >
                    <span>Request Quote</span>
                  </RequestQuoteButton>
                </div>

                <div className="absolute bottom-4 left-5 right-5 text-white">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[#5CB6D2]">
                    {activeShowcase.location}
                  </div>
                  <div className="text-base sm:text-lg font-bold mt-0.5">
                    {activeShowcase.title}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 9b. Page Advertisement Promotion Popup */}
      <PageAdBannerSlideshow pageKey="product-details" />

      {/* 10. Related Products For You (Admin-Linked + Category Siblings) */}
      {relatedDesigns.length > 0 && (
        <section
          id="product-related"
          className="w-full bg-slate-50/75 border-t border-slate-100 py-14"
        >
          <div className="max-w-[1640px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
              <AboutTaglineHeading
                kicker="Compatible Systems"
                heading="Related Products For You"
                align="left"
                compact
              />
              {isOperatorRole(user?.role) && (
                <Link
                  to="/ViewAllDesigns"
                  className="text-xs font-semibold text-[#0e4b5d] hover:text-[#3393B8] hover:underline inline-flex items-center gap-1 no-underline shrink-0 mb-2"
                >
                  <FiSettings className="text-xs" />
                  <span>Manage Linked Products</span>
                </Link>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 items-stretch">
              {relatedDesigns.map((rel) => (
                <ProductSystemCard key={rel.DesignID} design={rel} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Accessible Photo Zoom Modal */}
      <Modal
        open={lightboxOpen}
        onCancel={() => setLightboxOpen(false)}
        footer={null}
        centered
        width="min(860px, calc(100vw - 24px))"
        title={<span className="font-bold text-slate-900">{design.Design_Name}</span>}
      >
        <div className="space-y-3 pt-2">
          <div
            onTouchStart={handlePhotoTouchStart}
            onTouchEnd={handlePhotoTouchEnd}
            className="aspect-[16/10] w-full bg-slate-900 overflow-hidden rounded-lg touch-pan-y"
          >
            <img
              src={photos[activePhotoIndex] || photos[0]}
              alt={design.Design_Name}
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain bg-slate-900 select-none"
            />
          </div>
          {photos.length > 1 && (
            <div className="flex items-center justify-center gap-2 overflow-x-auto pb-1">
              {photos.map((url, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setActivePhotoIndex(idx)}
                  className={`w-16 h-12 shrink-0 rounded overflow-hidden border-2 cursor-pointer ${
                    idx === activePhotoIndex
                      ? "border-[#22577A]"
                      : "border-transparent opacity-65 hover:opacity-100"
                  }`}
                >
                  <img
                    src={url}
                    alt=""
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>
      </Modal>

      {/* Accessible Certificate Document Zoom Modal */}
      <Modal
        open={Boolean(certLightboxImg)}
        onCancel={() => setCertLightboxImg(null)}
        footer={null}
        centered
        width="min(760px, calc(100vw - 24px))"
        title={
          <span className="font-bold text-[#22577A]">
            {certLightboxImg?.title || "Certificate"}
          </span>
        }
      >
        {certLightboxImg && (
          <div className="pt-2">
            <div className="aspect-[16/11] w-full bg-slate-900 rounded-lg overflow-hidden">
              <img
                src={certLightboxImg.image}
                alt={certLightboxImg.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain"
              />
            </div>
          </div>
        )}
      </Modal>

      <RequestQuoteModal
        open={quoteModalOpen}
        onClose={() => setQuoteModalOpen(false)}
        productId={design.DesignID}
        productName={design.Design_Name}
        categoryName={primaryCategory}
        accessoryName={quoteAccessory}
      />
    </div>
  );
}
