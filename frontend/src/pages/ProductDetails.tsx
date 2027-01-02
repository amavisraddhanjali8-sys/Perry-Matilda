import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { App as AntdApp } from "antd";
import {
  FiAlertTriangle,
  FiArrowLeft,
  FiArrowUp,
  FiBox,
  FiCheck,
  FiChevronDown,
  FiChevronUp,
  FiPlus,
  FiSliders,
  FiStar,
  FiTag,
  FiAlertCircle,
} from "react-icons/fi";
import { MdOutlineStraighten } from "react-icons/md";
import { useAuth } from "../Context/AuthContext";
import { useFurniture } from "../Context/useFurniture";
import { isOperatorRole } from "../../../shared/roleHelpers";
import {
  PENDING_CLAIM_CODE_KEY,
  PROMO_WALLET_EVENT,
  persistClaimedCouponCode,
  readClaimedCouponCodes,
} from "../../../shared/promoHelpers";
import PageMetadata from "../components/PageMetadata";
import RequestQuoteModal from "../components/RequestQuoteModal";
import UnifiedMediaGallery from "../components/product/UnifiedMediaGallery";
import UnifiedPurchaseModule from "../components/product/UnifiedPurchaseModule";
import UnifiedProductTabs from "../components/product/UnifiedProductTabs";
import UnifiedBundleCard from "../components/product/UnifiedBundleCard";
import UnifiedDeliveryEstimator from "../components/product/UnifiedDeliveryEstimator";
import UnifiedReviewsAndQA, {
  type FeedbackSummary,
} from "../components/product/UnifiedReviewsAndQA";
import UnifiedRelatedProducts from "../components/product/UnifiedRelatedProducts";
import UnifiedMobileActionBar from "../components/product/UnifiedMobileActionBar";
import UnifiedProductManagementModal from "../components/furnish/UnifiedProductManagementModal";
import { VoucherShimmerChip } from "../components/ProductCardBadges";
import {
  resolveUnifiedProductById,
  listAllUnifiedProducts,
  DEMO_1_FURNITURE_3D,
  canProductDirectCheckout,
  type UnifiedProduct,
  type UnifiedProductVariant,
  type UnifiedProductAddOn,
  type UnifiedProductVoucher,
} from "../../../shared/unifiedProductTypes";
import {
  resolveProductPromoHighlight,
  hexToRgba,
  getContrastTextColor,
} from "../../../shared/commercePlatformHelpers";
import type { FurnitureProduct } from "../data/furnitureCatalog";

export default function ProductDetails() {
  const { message } = AntdApp.useApp();
  const { designId } = useParams<{ designId?: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const { isLoggedIn, user } = useAuth();

  const {
    products: furnitureProducts,
    designProducts,
    categories,
    campaigns,
    catalogLoading,
    unifiedVersion,
    addToCart: addFurnitureToCart,
    addBundleToCart,
    addDesignToQuoteCart,
    formatPrice,
    resolveProductPricing,
    setIsLocationModalOpen,
  } = useFurniture();

  const [quoteModalOpen, setQuoteModalOpen] = useState(false);
  const [managementModalOpen, setManagementModalOpen] = useState(false);
  const [managementCreateMode, setManagementCreateMode] = useState(false);
  const [managementInitialTab, setManagementInitialTab] = useState<
    "info" | "media" | "merchandising" | "pricing"
  >("info");
  const [aboutExpanded, setAboutExpanded] = useState(false);
  const [sustainabilityOpen, setSustainabilityOpen] = useState(false);
  const [activeJumpSection, setActiveJumpSection] = useState<string>("top");
  const [claimedVoucherCodes, setClaimedVoucherCodes] = useState<string[]>(() =>
    isLoggedIn ? readClaimedCouponCodes(user) : []
  );
  const [appliedVoucherIds, setAppliedVoucherIds] = useState<string[]>([]);
  const [activeMediaMode, setActiveMediaMode] = useState<
    "photo" | "3d" | "video" | "turntable" | "diagrams"
  >("photo");
  const [liveFeedbackSummary, setLiveFeedbackSummary] =
    useState<FeedbackSummary | null>(null);

  const isAdminOrStaff = isOperatorRole(user?.role);

  const searchParams = useMemo(() => new URLSearchParams(location.search), [location.search]);
  const requestedView = searchParams.get("view")?.toLowerCase() || "";
  const [view3dNotice, setView3dNotice] = useState<string | null>(null);

  const resolvedId = useMemo(() => {
    if (designId) return designId;
    return searchParams.get("id")?.trim() || "";
  }, [designId, searchParams]);

  const allUnifiedProducts = useMemo(() => {
    void unifiedVersion;
    return listAllUnifiedProducts(furnitureProducts, designProducts, {
      includeDrafts: isAdminOrStaff,
      includeArchived: isAdminOrStaff,
    });
  }, [furnitureProducts, designProducts, unifiedVersion, isAdminOrStaff]);

  const resolution = useMemo(() => {
    void unifiedVersion;
    return resolveUnifiedProductById(resolvedId, furnitureProducts, designProducts, {
      includeDrafts: isAdminOrStaff,
      includeArchived: isAdminOrStaff,
    });
  }, [resolvedId, furnitureProducts, designProducts, unifiedVersion, isAdminOrStaff]);

  const [product, setProduct] = useState<UnifiedProduct | null>(() => resolution.product);

  useEffect(() => {
    setProduct(resolution.product);
    setAboutExpanded(false);
    setLiveFeedbackSummary(null);
  }, [resolution.product, resolvedId, unifiedVersion]);

  // Honor ?view=3d when a 3D model exists; otherwise stay on photo gallery and explain why (F23)
  useEffect(() => {
    if (!product) {
      setView3dNotice(null);
      return;
    }
    if (requestedView === "3d") {
      if (product.model3dUrl) {
        setActiveMediaMode("3d");
        setView3dNotice(null);
      } else {
        setActiveMediaMode("photo");
        setView3dNotice("A 3D interactive model is not available for this item. Showing photo gallery instead.");
      }
    } else {
      setView3dNotice(null);
    }
  }, [requestedView, product]);

  const handleFeedbackSummaryChange = useCallback((summary: FeedbackSummary) => {
    setLiveFeedbackSummary((prev) =>
      prev &&
      prev.count === summary.count &&
      prev.averageRating === summary.averageRating
        ? prev
        : summary
    );
  }, []);

  useEffect(() => {
    const handleOverrideUpdate = (e: Event) => {
      const customEvent = e as CustomEvent<{ productId: string }>;
      if (!product || customEvent.detail?.productId === product.id || customEvent.detail?.productId === "*") {
        const next = resolveUnifiedProductById(resolvedId, furnitureProducts, designProducts, {
          includeDrafts: isAdminOrStaff,
          includeArchived: isAdminOrStaff,
        });
        setProduct(next.product);
      }
    };
    window.addEventListener("unified-product-updated", handleOverrideUpdate);
    return () => window.removeEventListener("unified-product-updated", handleOverrideUpdate);
  }, [product, resolvedId, furnitureProducts, designProducts, isAdminOrStaff]);

  const fallbackVariant: UnifiedProductVariant = {
    id: "var-default",
    sku: product?.sku || "N/A",
    name: "Standard",
    price: product?.price || 0,
    stock: product?.stock || 0,
    leadTimeDays: product?.deliveryDays || 5,
  };

  const [selectedVariant, setSelectedVariant] = useState<UnifiedProductVariant>(
    product?.variants[0] || fallbackVariant
  );

  useEffect(() => {
    if (!product) return;
    setSelectedVariant(
      product.variants[0] || {
        id: "var-default",
        sku: product.sku,
        name: "Standard",
        price: product.price,
        stock: product.stock,
        leadTimeDays: product.deliveryDays,
      }
    );
  }, [product]);

  const categoryBreadcrumbSlug = useMemo(() => {
    if (!product) return "";
    const catLower = String(product.category || "").trim().toLowerCase();
    const matched = categories.find(
      (c) =>
        c.slug?.toLowerCase() === catLower ||
        c.name?.toLowerCase() === catLower
    );
    if (matched?.slug) return matched.slug;
    return catLower
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
  }, [product, categories]);

  const heroPricing = resolveProductPricing({
    basePriceUsd: selectedVariant.price,
    baseComparePriceUsd: selectedVariant.comparePrice,
    defaultShippingUsd: product?.shippingCostUsd ?? 12,
    defaultDays: selectedVariant.leadTimeDays || product?.deliveryDays || 5,
    locationRules: product?.locationPrices,
  });

  const promoHighlight = useMemo(
    () => (product ? resolveProductPromoHighlight(product.id, product, campaigns) : null),
    [product, campaigns]
  );

  const directCheckoutAllowed = product ? canProductDirectCheckout(product) : false;

  const demoPresets = [
    {
      id: DEMO_1_FURNITURE_3D.id,
      tag: "Irul Lounge Chair",
      icon: <FiBox className="text-xs" />,
    },
    {
      id: "malik-chair",
      tag: "Malik Accent Chair",
      icon: <FiTag className="text-xs" />,
    },
    {
      id: "deep-blue-sofa-set",
      tag: "Deep Blue Sofa (Quote)",
      icon: <MdOutlineStraighten className="text-xs" />,
    },
  ];

  const convertToCartProduct = (
    p: UnifiedProduct,
    variant: UnifiedProductVariant
  ): FurnitureProduct => {
    const resolvedVar = resolveProductPricing({
      basePriceUsd: variant.price,
      baseComparePriceUsd: variant.comparePrice,
      defaultShippingUsd: p.shippingCostUsd ?? 12,
      defaultDays: variant.leadTimeDays || p.deliveryDays,
      locationRules: p.locationPrices,
    });
    return {
      id: p.id,
      name: p.title,
      designer: p.brand,
      category: "chair",
      room: "drawing",
      price: resolvedVar.priceUsd,
      originalPrice: resolvedVar.comparePriceUsd,
      rating: p.rating,
      reviewsCount: p.reviewsCount,
      description: p.shortDescription,
      deliveryDays: resolvedVar.estimatedDays,
      image: variant.image || p.coverImage,
      colors: p.variants.map((v) => ({
        name: v.colorName || v.name,
        hex: v.colorHex || "#0e4b5d",
        previewImage: v.image || p.coverImage,
      })),
      angles: p.turntableFrames?.map((img, i) => ({
        label: `View ${i + 1}`,
        image: img,
        rotationDeg: i * 45,
      })) || [{ label: "Front", image: p.coverImage, rotationDeg: 0 }],
      bundleOffer: p.bundleOffer,
    };
  };

  const openQuoteForCurrentProduct = () => {
    if (!product) return;
    addDesignToQuoteCart(product.id);
    setQuoteModalOpen(true);
  };

  const handlePrimaryAction = ({
    variant,
    quantity,
    selectedAddOns,
    giftNote,
    customDimensions,
  }: {
    variant: UnifiedProductVariant;
    quantity: number;
    selectedAddOns: UnifiedProductAddOn[];
    giftNote?: string;
    customDimensions?: {
      width: number;
      depth: number;
      height: number;
      unit: string;
      estimatedPrice: number;
    };
  }) => {
    if (!product) return;
    if (
      !canProductDirectCheckout(product) ||
      product.primaryAction === "REQUEST_QUOTE" ||
      product.primaryAction === "ADD_TO_QUOTE_CART"
    ) {
      addDesignToQuoteCart(product.id);
      message.success(`${product.title} added to your quotation request list.`);
      setQuoteModalOpen(true);
      return;
    }

    const cartProd = convertToCartProduct(product, variant);
    const addOnTotal = selectedAddOns.reduce((s, a) => s + a.price, 0);

    const customizationNotes = [
      variant.colorName ? `Option: ${variant.colorName}` : "",
      variant.size ? `Size: ${variant.size}` : "",
      selectedAddOns.length > 0 ? `Extras: ${selectedAddOns.map((a) => a.name).join(", ")}` : "",
      giftNote ? `Gift: ${giftNote}` : "",
      customDimensions
        ? `Custom Size: ${customDimensions.width} × ${customDimensions.depth} × ${customDimensions.height} ${customDimensions.unit}`
        : "",
    ]
      .filter(Boolean)
      .join(" | ");

    const added = addFurnitureToCart(cartProd, quantity, variant.colorName || variant.name, {
      customNotes: customizationNotes,
      totalCustomizationDelta:
        addOnTotal + (customDimensions ? customDimensions.estimatedPrice - variant.price : 0),
    });

    if (!added) {
      addDesignToQuoteCart(product.id);
      message.info(`${product.title} is available by quotation request only.`);
      setQuoteModalOpen(true);
      return;
    }

    message.success(`${quantity}× ${product.title} added to cart.`);
  };

  const handleBuyNow = ({
    variant,
    quantity,
    selectedAddOns,
    giftNote,
  }: {
    variant: UnifiedProductVariant;
    quantity: number;
    selectedAddOns: UnifiedProductAddOn[];
    giftNote?: string;
  }) => {
    if (!product) return;
    if (!canProductDirectCheckout(product)) {
      addDesignToQuoteCart(product.id);
      message.info(`${product.title} requires a quotation request rather than direct checkout.`);
      setQuoteModalOpen(true);
      return;
    }
    handlePrimaryAction({ variant, quantity, selectedAddOns, giftNote });
    navigate("/checkout");
  };

  const handleAddBundleToBag = (bundle: UnifiedProduct["bundleOffer"]) => {
    if (!bundle || !product) return;
    if (!canProductDirectCheckout(product)) {
      addDesignToQuoteCart(product.id);
      message.info(`${product.title} is quotation-only and has been added to your quotation list.`);
      setQuoteModalOpen(true);
      return;
    }
    const cartProd = convertToCartProduct(product, selectedVariant);
    const added = addBundleToCart(cartProd, bundle);
    if (added) {
      message.success(`${bundle.title} added to cart.`);
    }
  };

  useEffect(() => {
    const syncWallet = () => {
      if (!isLoggedIn || !user) {
        setClaimedVoucherCodes([]);
        return;
      }
      setClaimedVoucherCodes(readClaimedCouponCodes(user));
    };
    syncWallet();
    window.addEventListener(PROMO_WALLET_EVENT, syncWallet);
    return () => window.removeEventListener(PROMO_WALLET_EVENT, syncWallet);
  }, [isLoggedIn, user]);

  const handleClaimVoucher = (voucher: UnifiedProductVoucher) => {
    setAppliedVoucherIds((prev) =>
      prev.includes(voucher.id) ? prev : [...prev, voucher.id]
    );
    if (!isLoggedIn || !user) {
      try {
        localStorage.setItem(PENDING_CLAIM_CODE_KEY, voucher.code);
      } catch {
        // ignore
      }
      message.info(`Coupon ${voucher.code} applied! Sign in at checkout to save it to your account.`);
      return;
    }
    if (!claimedVoucherCodes.includes(voucher.code)) {
      const next = persistClaimedCouponCode(voucher.code, user);
      setClaimedVoucherCodes(next);
    }
    message.success(`Coupon ${voucher.code} applied (${formatPrice(voucher.discountAmount)} off)!`);
  };

  const handleQuickAddRelated = (item: UnifiedProduct) => {
    if (!canProductDirectCheckout(item)) {
      addDesignToQuoteCart(item.id);
      message.info(`${item.title} is quote-only — added to your quotation list.`);
      return;
    }
    const defaultVariant = item.variants[0] || {
      id: "var-rel",
      sku: item.sku,
      name: "Standard",
      price: item.price,
      stock: item.stock,
      leadTimeDays: item.deliveryDays,
    };
    const cartProd = convertToCartProduct(item, defaultVariant);
    const added = addFurnitureToCart(cartProd, 1, defaultVariant.colorName || defaultVariant.name);
    if (added) {
      message.success(`${item.title} added to cart.`);
    }
  };

  const scrollToSection = (sectionId: string, navKey: string) => {
    setActiveJumpSection(navKey);
    if (sectionId === "top") {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const openManager = (createMode: boolean, tab: typeof managementInitialTab = "info") => {
    setManagementCreateMode(createMode);
    setManagementInitialTab(tab);
    setManagementModalOpen(true);
  };

  const aboutBullets = useMemo(() => {
    if (!product) return [];
    const bullets = [
      product.shortDescription,
      ...product.materials.map((m) => `Built with ${m}`),
      ...product.careInstructions,
    ].filter(Boolean);
    return bullets.slice(0, aboutExpanded ? bullets.length : 4);
  }, [product, aboutExpanded]);

  const jumpLinks = [
    { key: "top", label: "Top", target: "top" },
    { key: "about", label: "About this item", target: "about-item-section" },
    { key: "similar", label: "Similar", target: "similar-section" },
    { key: "brand", label: "From the Brand", target: "from-brand-section" },
    { key: "info", label: "Product information", target: "product-info-section" },
    { key: "reviews", label: "Customer Feedback", target: "reviews-section" },
  ];

  // Explicit loading, missing, and archived states (never silently substitute irul-chair!)
  if (!product) {
    if (catalogLoading) {
      return (
        <div className="w-full min-h-[60vh] flex items-center justify-center bg-white text-slate-600">
          <p className="text-sm font-medium m-0">Loading product details...</p>
        </div>
      );
    }

    const isArchived = resolution.status === "archived";
    return (
      <div className="w-full min-h-[65vh] bg-[#fafbfc] flex items-center justify-center px-4 py-16">
        <PageMetadata
          title={isArchived ? "Product Archived — Perry Matilda" : "Product Not Found — Perry Matilda"}
          description="The requested product could not be found or is no longer available."
          canonicalPath={resolvedId ? `/products/${resolvedId}` : "/shop"}
          noIndex
        />
        <div className="max-w-lg w-full bg-white rounded-none border border-neutral-200 p-8 sm:p-10 text-center space-y-5">
          <div className="w-12 h-12 rounded-none bg-neutral-100 border border-neutral-200 text-neutral-900 flex items-center justify-center mx-auto">
            <FiAlertCircle className="text-2xl" />
          </div>
          <div className="space-y-2">
            <h1 className="text-2xl font-extrabold uppercase tracking-[0.04em] text-neutral-950 m-0">
              {isArchived ? "PRODUCT UNAVAILABLE" : "PRODUCT NOT FOUND"}
            </h1>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
            <Link
              to="/shop"
              className="px-6 py-3 rounded-none bg-neutral-950 hover:bg-[#0e4b5d] text-white font-extrabold text-xs uppercase tracking-[0.14em] no-underline transition-colors"
            >
              BROWSE SHOP
            </Link>
            <Link
              to="/categories"
              className="px-6 py-3 rounded-none border border-neutral-900 text-neutral-950 hover:bg-neutral-950 hover:text-white font-extrabold text-xs uppercase tracking-[0.14em] no-underline transition-colors"
            >
              VIEW CATEGORIES
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full min-h-screen bg-white text-slate-900">
      <PageMetadata
        title={`${product.title} — Perry Matilda`}
        description={product.shortDescription || product.description}
        canonicalPath={`/products/${product.slug || product.id}`}
        ogType="product"
        ogImage={product.coverImage}
      />

      {/* 1. STAFF-ONLY CATALOG & EDIT BAR (strictly hidden from guests & customers) */}
      {isAdminOrStaff && (
        <section className="w-full bg-slate-900 text-white border-b border-slate-800 py-2 px-4 sm:px-6">
          <div className="max-w-[1680px] mx-auto flex items-center justify-between gap-2 flex-wrap text-xs">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-slate-400 font-bold uppercase text-[10px]">Staff Quick Jump:</span>
              {demoPresets.map((demo) => {
                const isActive = product.id === demo.id;
                return (
                  <button
                    key={demo.id}
                    type="button"
                    onClick={() => navigate(`/products/${demo.id}`)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-none font-bold uppercase tracking-wider text-[10px] transition-all cursor-pointer border-0 ${
                      isActive
                        ? "bg-white text-neutral-950"
                        : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                    }`}
                  >
                    {demo.icon}
                    <span>{demo.tag}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => openManager(true, "info")}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-none bg-white hover:bg-neutral-200 text-neutral-950 text-[10px] font-extrabold uppercase tracking-wider border-0 cursor-pointer"
              >
                <FiPlus className="text-xs" />
                <span>ADD PRODUCT</span>
              </button>
              <button
                type="button"
                onClick={() => openManager(false, "info")}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-none bg-slate-800 hover:bg-slate-700 text-white text-[10px] font-extrabold uppercase tracking-wider border border-white/30 cursor-pointer"
              >
                <FiSliders className="text-xs" />
                <span>EDIT PRODUCT</span>
              </button>
            </div>
          </div>
        </section>
      )}

      {/* 2. JUMP SUB-NAV WITH MINI PRODUCT SNIPPET */}
      <nav className="relative z-30 w-full bg-white/95 backdrop-blur-sm border-b border-neutral-200 px-4 sm:px-6">
        <div className="max-w-[1680px] mx-auto flex items-center justify-between gap-4 h-11 overflow-x-auto no-scrollbar">
          <div className="flex items-center gap-4 sm:gap-6 shrink-0 text-[11px]">
            {jumpLinks.map((lnk) => {
              const isActive = activeJumpSection === lnk.key;
              return (
                <button
                  key={lnk.key}
                  type="button"
                  onClick={() => scrollToSection(lnk.target, lnk.key)}
                  className={`h-11 inline-flex items-center gap-1 bg-transparent border-0 border-b-2 cursor-pointer whitespace-nowrap px-1 uppercase tracking-wider transition-colors ${
                    isActive
                      ? "border-neutral-950 text-neutral-950 font-extrabold"
                      : "border-transparent text-neutral-500 hover:text-neutral-950 font-bold"
                  }`}
                >
                  {lnk.key === "top" && <FiArrowUp className="text-[11px]" />}
                  <span>{lnk.label}</span>
                </button>
              );
            })}
          </div>

          <div className="hidden md:flex items-center gap-2.5 shrink-0">
            <img
              src={selectedVariant.image || product.coverImage}
              alt=""
              className="w-7 h-7 rounded object-cover border border-slate-200"
            />
            <span className="text-xs font-medium text-slate-700 truncate max-w-[200px]">
              {product.title}
            </span>
            <span className="text-xs font-black text-[#0e4b5d]">
              {formatPrice(heroPricing.priceUsd)}
            </span>
          </div>
        </div>
      </nav>

      {/* 3. BREADCRUMBS */}
      <div className="max-w-[1680px] mx-auto px-4 sm:px-6 pt-3 pb-1 flex items-center justify-between gap-2 text-xs text-slate-500 flex-wrap">
        <div className="flex items-center gap-1.5 flex-wrap">
          <Link
            to="/shop"
            className="inline-flex items-center gap-1 text-slate-600 hover:text-[#0e4b5d] font-medium no-underline"
          >
            <FiArrowLeft className="text-xs" />
            <span>Back to shop</span>
          </Link>
          <span>/</span>
          <Link
            to={categoryBreadcrumbSlug ? `/categories/${encodeURIComponent(categoryBreadcrumbSlug)}` : "/categories"}
            className="text-slate-600 hover:text-[#0e4b5d] no-underline"
          >
            {product.category}
          </Link>
          <span>/</span>
          <span className="text-slate-800 font-semibold truncate max-w-xs">{product.title}</span>
        </div>

        <button
          type="button"
          onClick={() => setIsLocationModalOpen(true)}
          className="text-[11px] font-semibold text-[#0e4b5d] hover:underline bg-transparent border-0 cursor-pointer"
        >
          {heroPricing.isGeneralFallback
            ? "Showing General Price · Set location"
            : `Regional price for ${heroPricing.locationLabel}`}
        </button>
      </div>

      {view3dNotice && (
        <div className="max-w-[1680px] mx-auto px-4 sm:px-6 pt-2">
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs text-amber-900">
            {view3dNotice}
          </div>
        </div>
      )}

      {/* 4. MAIN 3-COLUMN PRODUCT HERO */}
      <main className="max-w-[1680px] mx-auto px-4 sm:px-6 py-4 space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 xl:gap-8 items-start">
          {/* LEFT COLUMN (5 cols): Vertical Thumbnails + Large Media Stage */}
          <div className="lg:col-span-5 lg:sticky lg:top-16">
            <UnifiedMediaGallery
              product={product}
              selectedVariant={selectedVariant}
              activeMediaMode={activeMediaMode}
              onMediaModeChange={setActiveMediaMode}
              onShareClick={() => {
                navigator.clipboard?.writeText(window.location.href).catch(() => {});
                message.success("Product link copied.");
              }}
            />
          </div>

          {/* CENTER COLUMN (4 cols): Title, Ratings, Location Price, Mini Variant Tiles, Specs, About this item */}
          <div className="lg:col-span-4 space-y-4">
            {promoHighlight && (
              <div
                className="rounded-xl px-3.5 py-2.5 border flex items-center justify-between gap-2 text-xs"
                style={{
                  backgroundColor: hexToRgba(promoHighlight.color, 0.1),
                  borderColor: promoHighlight.color,
                }}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider shrink-0"
                    style={{
                      backgroundColor: promoHighlight.color,
                      color: getContrastTextColor(promoHighlight.color),
                    }}
                  >
                    {promoHighlight.source === "campaign" ? "Campaign Promo" : "Promotional Item"}
                  </span>
                  <span className="font-bold text-slate-900 truncate">
                    {promoHighlight.label}
                  </span>
                </div>
                {promoHighlight.campaignName && (
                  <span className="text-[11px] font-semibold text-slate-600 shrink-0 hidden sm:inline">
                    {promoHighlight.campaignName}
                  </span>
                )}
              </div>
            )}

            <div className="space-y-1.5 pb-3 border-b border-slate-200">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <Link
                  to={`/shop?q=${encodeURIComponent(product.brand)}`}
                  className="text-xs font-semibold text-[#0e4b5d] hover:underline no-underline"
                >
                  Visit the {product.brand} Store
                </Link>
                {!directCheckoutAllowed && (
                  <span className="px-2 py-0.5 rounded-sm bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-extrabold uppercase tracking-wider">
                    Quotation Request Only
                  </span>
                )}
              </div>

              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 leading-snug m-0">
                {product.title}
              </h1>

              {product.subtitle && (
                <p className="text-xs text-slate-600 m-0">{product.subtitle}</p>
              )}

              {/* Ratings + Bought Count */}
              <div className="flex items-center gap-2.5 flex-wrap text-xs pt-0.5">
                <button
                  type="button"
                  onClick={() => scrollToSection("reviews-section", "reviews")}
                  className="inline-flex items-center gap-1 bg-transparent border-0 p-0 cursor-pointer"
                >
                  <span className="font-bold text-slate-800 tabular-nums">
                    {(liveFeedbackSummary?.averageRating ?? product.rating).toFixed(1)}
                  </span>
                  <span className="flex items-center text-amber-400">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <FiStar
                        key={s}
                        className={`text-xs ${
                          s <= Math.round(liveFeedbackSummary?.averageRating ?? product.rating)
                            ? "fill-amber-400 text-amber-400"
                            : "text-slate-300"
                        }`}
                      />
                    ))}
                  </span>
                  <span className="text-[#0e4b5d] hover:underline font-medium tabular-nums">
                    ({liveFeedbackSummary?.count ?? product.reviewsCount})
                  </span>
                </button>

                {product.isBestSeller && (
                  <span className="px-2 py-0.5 rounded-sm bg-[#c85a32] text-white text-[10px] font-bold">
                    #1 Best Seller
                  </span>
                )}
              </div>

              {product.boughtCountLabel && (
                <div className="text-xs text-slate-600 font-medium">
                  {product.boughtCountLabel}
                </div>
              )}
            </div>

            {/* Price & Typical Comparison */}
            <div className="space-y-1 pb-3 border-b border-slate-200">
              <div className="flex items-baseline gap-2 flex-wrap">
                {heroPricing.discountPercent > 0 && (
                  <span className="text-xl font-medium text-[#c85a32]">
                    -{heroPricing.discountPercent}%
                  </span>
                )}
                <span className="text-2xl sm:text-3xl font-black text-slate-900">
                  {formatPrice(heroPricing.priceUsd)}
                </span>
              </div>

              {heroPricing.comparePriceUsd && heroPricing.comparePriceUsd > heroPricing.priceUsd && (
                <div className="text-xs text-slate-500">
                  Typical price:{" "}
                  <span className="line-through">
                    {formatPrice(heroPricing.comparePriceUsd)}
                  </span>
                </div>
              )}

              <div className="flex items-center gap-2 text-xs text-slate-600 flex-wrap">
                <span>
                  {heroPricing.shippingFeeUsd === 0
                    ? "Free shipping"
                    : `${formatPrice(heroPricing.shippingFeeUsd)} shipping`}
                </span>
                <span>·</span>
                <button
                  type="button"
                  onClick={() => setIsLocationModalOpen(true)}
                  className="text-[#0e4b5d] hover:underline font-semibold bg-transparent border-0 p-0 cursor-pointer"
                >
                  {heroPricing.isGeneralFallback
                    ? "General Price (Click to set area)"
                    : `Price for ${heroPricing.locationLabel}`}
                </button>
              </div>
            </div>

            {/* Animated Claimable Vouchers */}
            {product.vouchers && product.vouchers.length > 0 && (
              <div className="space-y-2 pb-3 border-b border-slate-200">
                <span className="text-xs font-bold text-slate-800 block">
                  Available Coupons &amp; Vouchers
                </span>
                <div className="space-y-1.5">
                  {product.vouchers.map((voucher) => {
                    const isApplied =
                      appliedVoucherIds.includes(voucher.id) ||
                      claimedVoucherCodes.includes(voucher.code);
                    return (
                      <div
                        key={voucher.id}
                        className="flex items-center justify-between gap-2 p-2 rounded-none bg-neutral-50 border border-neutral-200 text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <VoucherShimmerChip label={voucher.badgeLabel || "Save"} />
                          <span className="font-semibold text-neutral-800 truncate">
                            {voucher.title}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleClaimVoucher(voucher)}
                          className={`px-3 py-1 rounded-none text-[10px] font-extrabold uppercase tracking-wider shrink-0 cursor-pointer border transition-colors ${
                            isApplied
                              ? "bg-emerald-700 text-white border-emerald-700"
                              : "bg-white hover:bg-neutral-950 hover:text-white text-neutral-950 border-neutral-900"
                          }`}
                        >
                          {isApplied ? "✓ APPLIED" : "APPLY"}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Visual Mini-Image Variant Option Tiles (Screenshot 14) */}
            {product.variants.length > 0 && (
              <div className="space-y-2 pb-3 border-b border-slate-200">
                <div className="text-xs text-slate-700">
                  Option:{" "}
                  <strong className="text-slate-900">
                    {selectedVariant.colorName || selectedVariant.name}
                  </strong>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {product.variants.map((v) => {
                    const isSelected = v.id === selectedVariant.id;
                    const vPrice = resolveProductPricing({
                      basePriceUsd: v.price,
                      baseComparePriceUsd: v.comparePrice,
                      defaultShippingUsd: product.shippingCostUsd ?? 12,
                      defaultDays: v.leadTimeDays || product.deliveryDays,
                      locationRules: product.locationPrices,
                    });
                    return (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => {
                          setSelectedVariant(v);
                          if (v.image) setActiveMediaMode("photo");
                        }}
                        className={`flex flex-col p-2 rounded-none border text-left cursor-pointer transition-all bg-white ${
                          isSelected
                            ? "border-2 border-neutral-950 bg-neutral-50"
                            : "border-neutral-200 hover:border-neutral-950"
                        }`}
                      >
                        <div className="flex items-center gap-2 mb-1">
                          <img
                            src={v.image || product.coverImage}
                            alt={v.colorName || v.name}
                            className="w-9 h-9 rounded-none object-cover border border-neutral-200 shrink-0"
                          />
                          <span className="text-[11px] font-bold text-neutral-900 line-clamp-2 leading-tight">
                            {v.colorName || v.name}
                          </span>
                        </div>
                        <span className="text-[11px] font-extrabold text-neutral-950">
                          {formatPrice(vPrice.priceUsd)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Compact Spec Key-Value List */}
            <div className="pb-3 border-b border-slate-200 text-xs">
              <table className="w-full">
                <tbody className="divide-y divide-slate-100">
                  <tr>
                    <th className="py-1 pr-3 text-left font-bold text-slate-700 w-1/3">Brand</th>
                    <td className="py-1 text-slate-900">{product.brand}</td>
                  </tr>
                  <tr>
                    <th className="py-1 pr-3 text-left font-bold text-slate-700">Material</th>
                    <td className="py-1 text-slate-900">{product.materials[0] || "Premium Finish"}</td>
                  </tr>
                  <tr>
                    <th className="py-1 pr-3 text-left font-bold text-slate-700">Size</th>
                    <td className="py-1 text-slate-900">
                      {selectedVariant.dimensions ||
                        `${product.dimensions.width} × ${product.dimensions.depth} × ${product.dimensions.height} ${product.dimensions.unit}`}
                    </td>
                  </tr>
                  <tr>
                    <th className="py-1 pr-3 text-left font-bold text-slate-700">Item code</th>
                    <td className="py-1 text-slate-900 font-mono">{selectedVariant.sku}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Sustainability Pill */}
            {product.sustainabilityFeatures && product.sustainabilityFeatures.length > 0 && (
              <div className="pb-2">
                <button
                  type="button"
                  onClick={() => setSustainabilityOpen((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 bg-transparent border-0 p-0 cursor-pointer"
                >
                  <FiCheck />
                  <span>{product.sustainabilityFeatures.length} Eco-friendly features</span>
                  {sustainabilityOpen ? <FiChevronUp /> : <FiChevronDown />}
                </button>
                {sustainabilityOpen && (
                  <ul className="mt-1.5 list-disc list-inside text-xs text-slate-600 space-y-0.5 pl-1">
                    {product.sustainabilityFeatures.map((feat, i) => (
                      <li key={i}>{feat}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {/* About this item */}
            <div id="about-item-section" className="space-y-2 pb-3 border-b border-neutral-200">
              <h2 className="text-sm font-extrabold uppercase tracking-[0.06em] text-neutral-950 m-0">ABOUT THIS ITEM</h2>
              <ul className="list-disc list-inside text-xs sm:text-[13px] text-neutral-700 space-y-1.5 m-0 pl-1 leading-relaxed">
                {aboutBullets.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
              <div className="flex items-center gap-4 pt-1 text-xs">
                <button
                  type="button"
                  onClick={() => setAboutExpanded((v) => !v)}
                  className="text-neutral-900 hover:underline font-bold uppercase tracking-wider text-[11px] bg-transparent border-0 p-0 cursor-pointer"
                >
                  {aboutExpanded ? "SHOW LESS" : "SHOW MORE"}
                </button>
                <button
                  type="button"
                  onClick={() => scrollToSection("product-info-section", "info")}
                  className="text-neutral-900 hover:underline font-bold uppercase tracking-wider text-[11px] bg-transparent border-0 p-0 cursor-pointer"
                >
                  DETAILS
                </button>
              </div>
            </div>

            {/* Compatibility / Fitting Notice Box */}
            {product.compatibilityNotice && (
              <div className="p-3 rounded-none border border-amber-300 bg-amber-50/70 flex items-start gap-2.5 text-xs">
                <FiAlertTriangle className="text-amber-600 text-base shrink-0 mt-0.5" />
                <div>
                  <strong className="text-neutral-900 block">
                    {product.compatibilityNotice.title}
                  </strong>
                  <span className="text-neutral-700">{product.compatibilityNotice.message}</span>
                </div>
              </div>
            )}

            {/* Quick What's in the box */}
            <div className="space-y-1.5 text-xs">
              <h3 className="text-xs font-extrabold uppercase tracking-[0.06em] text-neutral-950 m-0">WHAT&apos;S IN THE BOX</h3>
              <ul className="list-disc list-inside text-neutral-700 space-y-0.5 m-0 pl-1">
                {product.whatIncluded.slice(0, 4).map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>
          </div>

          {/* RIGHT COLUMN (3 cols): Buy Box */}
          <div className="lg:col-span-3">
            <UnifiedPurchaseModule
              product={product}
              selectedVariant={selectedVariant}
              onPrimaryAction={handlePrimaryAction}
              onBuyNowAction={handleBuyNow}
              onOpenQuoteModal={openQuoteForCurrentProduct}
            />
          </div>
        </div>

        {/* 5. CONFIGURABLE SECTIONS: FBT/BUNDLES, 6-COL RELATED CAROUSELS, PRODUCT INFO, DELIVERY, REVIEWS */}
        <div className="space-y-4">
          {product.sectionOrder
            .filter((sec) => !product.hiddenSections.includes(sec))
            .map((sectionKey) => {
              switch (sectionKey) {
                case "bundle_offer":
                  return (
                    <UnifiedBundleCard
                      key="bundle_offer"
                      product={product}
                      allProducts={allUnifiedProducts}
                      onAddBundleToCart={handleAddBundleToBag}
                      onQuickAddProduct={handleQuickAddRelated}
                    />
                  );
                case "related_recommendations":
                  return (
                    <UnifiedRelatedProducts
                      key="related_recommendations"
                      product={product}
                      allProducts={allUnifiedProducts}
                      onQuickAdd={handleQuickAddRelated}
                      isOperator={isAdminOrStaff}
                      onOpenLinkingModal={() => openManager(false, "merchandising")}
                    />
                  );
                case "product_details_tabs":
                  return (
                    <UnifiedProductTabs
                      key="product_details_tabs"
                      product={product}
                      isOperator={isAdminOrStaff}
                      onManageMediaOrDetails={() => openManager(false, "media")}
                    />
                  );
                case "delivery_estimator":
                  return (
                    <UnifiedDeliveryEstimator
                      key="delivery_estimator"
                      product={product}
                    />
                  );
                case "customer_reviews_qa":
                  return (
                    <UnifiedReviewsAndQA
                      key="customer_reviews_qa"
                      product={product}
                      onFeedbackSummaryChange={handleFeedbackSummaryChange}
                    />
                  );
                default:
                  return null;
              }
            })}
          {!product.sectionOrder.includes("customer_reviews_qa") &&
            !product.hiddenSections.includes("customer_reviews_qa") && (
              <UnifiedReviewsAndQA
                product={product}
                onFeedbackSummaryChange={handleFeedbackSummaryChange}
              />
            )}
        </div>
      </main>

      {/* 6. BACK TO TOP FULL-WIDTH BAR ABOVE FOOTER */}
      <div className="mt-10 w-full">
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          className="w-full py-3.5 rounded-none bg-neutral-950 hover:bg-[#0e4b5d] text-white text-[11px] font-extrabold uppercase tracking-[0.16em] cursor-pointer border-0 transition-colors"
        >
          BACK TO TOP
        </button>
      </div>

      {/* 7. STICKY MOBILE BAR */}
      <UnifiedMobileActionBar
        product={product}
        selectedVariant={selectedVariant}
        totalPriceUsd={heroPricing.priceUsd}
        onPrimaryAction={() =>
          handlePrimaryAction({
            variant: selectedVariant,
            quantity: 1,
            selectedAddOns: [],
          })
        }
        onOpenQuoteModal={openQuoteForCurrentProduct}
      />

      {/* 8. MODALS */}
      <RequestQuoteModal
        open={quoteModalOpen}
        onClose={() => setQuoteModalOpen(false)}
        productName={product.title}
        productId={product.id}
        categoryName={product.category}
        onSubmitted={(orderId) => {
          message.success(
            `Quote request #${orderId || "RFQ"} sent. Our team will contact you shortly.`
          );
          setQuoteModalOpen(false);
        }}
      />

      {managementModalOpen && (
        <UnifiedProductManagementModal
          product={product}
          isOpen={managementModalOpen}
          initialCreateMode={managementCreateMode}
          initialTab={managementInitialTab}
          onClose={() => setManagementModalOpen(false)}
          onProductUpdated={(updated) => {
            setProduct(updated);
            if (updated.id !== product.id) {
              navigate(`/products/${updated.id}`);
            }
          }}
          onProductDeleted={() => {
            navigate("/shop");
          }}
        />
      )}
    </div>
  );
}
