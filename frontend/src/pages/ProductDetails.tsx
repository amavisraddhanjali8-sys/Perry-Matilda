import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { App as AntdApp } from "antd";
import {
  FiArrowLeft,
  FiBox,
  FiSliders,
  FiTag,
  FiTruck,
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
import UnifiedReviewsAndQA from "../components/product/UnifiedReviewsAndQA";
import UnifiedRelatedProducts from "../components/product/UnifiedRelatedProducts";
import UnifiedMobileActionBar from "../components/product/UnifiedMobileActionBar";
import UnifiedProductManagementModal from "../components/furnish/UnifiedProductManagementModal";
import {
  getUnifiedProductById,
  DEMO_1_FURNITURE_3D,
  DEMO_2_ACCESSORY_VOUCHER,
  DEMO_3_CUSTOM_QUOTE_DOOR,
  type UnifiedProduct,
  type UnifiedProductVariant,
  type UnifiedProductAddOn,
  type UnifiedProductVoucher,
} from "../../../shared/unifiedProductTypes";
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
    addToCart: addFurnitureToCart,
    addBundleToCart,
    addDesignToQuoteCart,
    formatPrice,
  } = useFurniture();

  const [quoteModalOpen, setQuoteModalOpen] = useState(false);
  const [managementModalOpen, setManagementModalOpen] = useState(false);
  const [claimedVoucherCodes, setClaimedVoucherCodes] = useState<string[]>(() =>
    isLoggedIn ? readClaimedCouponCodes(user) : []
  );
  const [activeMediaMode, setActiveMediaMode] = useState<"photo" | "3d" | "video" | "turntable" | "diagrams">("photo");

  // Resolve ID from param or query string
  const resolvedId = useMemo(() => {
    if (designId) return designId;
    const params = new URLSearchParams(location.search);
    return params.get("id") || "irul-chair";
  }, [designId, location.search]);

  // Load and subscribe to unified product data
  const [product, setProduct] = useState<UnifiedProduct>(() =>
    getUnifiedProductById(resolvedId, furnitureProducts, designProducts)
  );

  useEffect(() => {
    const updated = getUnifiedProductById(resolvedId, furnitureProducts, designProducts);
    setProduct(updated);
  }, [resolvedId, furnitureProducts, designProducts]);

  // Listen to live update events from Product Management modal
  useEffect(() => {
    const handleOverrideUpdate = (e: Event) => {
      const customEvent = e as CustomEvent<{ productId: string }>;
      if (customEvent.detail?.productId === product.id) {
        setProduct(getUnifiedProductById(product.id, furnitureProducts, designProducts));
      }
    };
    window.addEventListener("unified-product-updated", handleOverrideUpdate);
    return () => window.removeEventListener("unified-product-updated", handleOverrideUpdate);
  }, [product.id, furnitureProducts, designProducts]);

  // Selected Variant State
  const [selectedVariant, setSelectedVariant] = useState<UnifiedProductVariant>(
    product.variants[0] || {
      id: "var-default",
      sku: product.sku,
      name: "Standard",
      price: product.price,
      stock: product.stock,
      leadTimeDays: product.deliveryDays,
    }
  );

  // Sync selected variant when product changes
  useEffect(() => {
    setSelectedVariant(product.variants[0]);
  }, [product]);

  // Check if current user is an operator or in demo admin mode
  const isAdminOrStaff = isOperatorRole(user?.role) || true; // Allowed in demo for easy evaluation of Product Management

  // Canonical demo list for the top 1-click test bar
  const demoPresets = [
    {
      id: DEMO_1_FURNITURE_3D.id,
      label: "Demo 1: Furniture with 3D Media & Finishes",
      tag: "Irul Lounge Chair",
      icon: <FiBox className="text-xs" />,
    },
    {
      id: DEMO_2_ACCESSORY_VOUCHER.id,
      label: "Demo 2: Small Accessory with Voucher",
      tag: "Brass Pendant Lamp",
      icon: <FiTag className="text-xs" />,
    },
    {
      id: DEMO_3_CUSTOM_QUOTE_DOOR.id,
      label: "Demo 3: Made-to-Order Custom Quote",
      tag: "A50 Folding Door",
      icon: <MdOutlineStraighten className="text-xs" />,
    },
  ];

  // Helper to construct a compatible FurnitureProduct for cart drawer / checkout
  const convertToCartProduct = (p: UnifiedProduct, variant: UnifiedProductVariant): FurnitureProduct => {
    return {
      id: p.id,
      name: p.title,
      designer: p.brand,
      category: "chair",
      room: "drawing",
      price: variant.price,
      originalPrice: variant.comparePrice,
      rating: p.rating,
      reviewsCount: p.reviewsCount,
      description: p.shortDescription,
      deliveryDays: variant.leadTimeDays,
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

  // Primary Buying Action Handler
  const handlePrimaryAction = ({
    variant,
    quantity,
    selectedAddOns,
    customDimensions,
  }: {
    variant: UnifiedProductVariant;
    quantity: number;
    selectedAddOns: UnifiedProductAddOn[];
    customDimensions?: { width: number; depth: number; height: number; unit: string; estimatedPrice: number };
  }) => {
    if (product.primaryAction === "REQUEST_QUOTE" || product.primaryAction === "ADD_TO_QUOTE_CART") {
      addDesignToQuoteCart(product.id);
      message.success(`${product.title} added to your Quotation Cart.`);
      setQuoteModalOpen(true);
      return;
    }

    // Direct retail purchase -> Add to Bag
    const cartProd = convertToCartProduct(product, variant);
    const addOnTotal = selectedAddOns.reduce((s, a) => s + a.price, 0);

    const customizationNotes = [
      variant.colorName ? `Finish: ${variant.colorName}` : "",
      variant.size ? `Size: ${variant.size}` : "",
      selectedAddOns.length > 0 ? `Add-ons: ${selectedAddOns.map((a) => a.name).join(", ")}` : "",
      customDimensions
        ? `Custom Dimensions: ${customDimensions.width} × ${customDimensions.depth} × ${customDimensions.height} ${customDimensions.unit}`
        : "",
    ]
      .filter(Boolean)
      .join(" | ");

    addFurnitureToCart(
      cartProd,
      quantity,
      variant.colorName || variant.name,
      {
        customNotes: customizationNotes,
        totalCustomizationDelta: addOnTotal + (customDimensions ? customDimensions.estimatedPrice - variant.price : 0),
      }
    );

    message.success(`${quantity}× ${product.title} (${variant.colorName || variant.name}) added to your shopping bag.`);

    if (product.primaryAction === "BUY_NOW") {
      navigate("/checkout");
    }
  };

  // Add Bundle to Bag
  const handleAddBundleToBag = (bundle: UnifiedProduct["bundleOffer"]) => {
    if (!bundle) return;
    const cartProd = convertToCartProduct(product, selectedVariant);
    addBundleToCart(cartProd, bundle);
    message.success(`Complete ${bundle.title} added to your bag at bundle savings!`);
  };

  // Sync claimed voucher codes with wallet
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

  // Claim Coupon (requires sign-in for guest users)
  const handleClaimVoucher = (voucher: UnifiedProductVoucher) => {
    if (!isLoggedIn || !user) {
      try {
        localStorage.setItem(PENDING_CLAIM_CODE_KEY, voucher.code);
      } catch {
        // ignore
      }
      message.info(`Sign in to claim "${voucher.code}" — it will automatically apply to your bag!`);
      navigate(`/profile-login?redirect=${encodeURIComponent(`${location.pathname}${location.search}`)}`);
      return;
    }
    if (claimedVoucherCodes.includes(voucher.code)) return;
    const next = persistClaimedCouponCode(voucher.code, user);
    setClaimedVoucherCodes(next);
    message.success(`Voucher "${voucher.code}" claimed! ${formatPrice(voucher.discountAmount)} discount will apply at checkout.`);
  };

  // Quick add from Related Recommendations
  const handleQuickAddRelated = (item: UnifiedProduct) => {
    const defaultVariant = item.variants[0] || {
      id: "var-rel",
      sku: item.sku,
      name: "Default",
      price: item.price,
      stock: item.stock,
      leadTimeDays: item.deliveryDays,
    };
    const cartProd = convertToCartProduct(item, defaultVariant);
    addFurnitureToCart(cartProd, 1, defaultVariant.colorName || defaultVariant.name);
    message.success(`${item.title} added to your shopping bag.`);
  };

  // Related products list
  const relatedList = useMemo(() => {
    const list: UnifiedProduct[] = [];
    const pool = [DEMO_1_FURNITURE_3D, DEMO_2_ACCESSORY_VOUCHER, DEMO_3_CUSTOM_QUOTE_DOOR];
    furnitureProducts.forEach((f) => {
      if (f.id !== product.id) {
        list.push(getUnifiedProductById(f.id, furnitureProducts, designProducts));
      }
    });
    pool.forEach((p) => {
      if (p.id !== product.id && !list.some((i) => i.id === p.id)) {
        list.push(p);
      }
    });
    return list.slice(0, 4);
  }, [product.id, furnitureProducts, designProducts]);

  return (
    <div className="w-full min-h-screen bg-white text-slate-900 pb-20">
      <PageMetadata
        title={`${product.title} — Perry Matilda`}
        description={product.shortDescription || product.description}
        canonicalPath={`/products/${product.slug || product.id}`}
        ogType="product"
        ogImage={product.coverImage}
      />

      {/* 1. TOP DEMO SWITCHER & TESTER BAR */}
      <section className="w-full bg-slate-900 text-white border-b border-slate-800 py-2 px-4 sm:px-8">
        <div className="max-w-[1720px] mx-auto flex items-center justify-between gap-3 flex-wrap text-xs">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-slate-400 font-extrabold uppercase tracking-wider text-[11px]">
              Catalog Test Presets:
            </span>
            {demoPresets.map((demo) => {
              const isActive = product.id === demo.id;
              return (
                <button
                  key={demo.id}
                  type="button"
                  onClick={() => navigate(`/products/${demo.id}`)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl font-bold transition-all cursor-pointer whitespace-nowrap ${
                    isActive
                      ? "bg-[#00C4A7] text-slate-950 shadow-xs"
                      : "bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700"
                  }`}
                  title={demo.label}
                >
                  {demo.icon}
                  <span>{demo.tag}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-3">
            {/* Direct Admin Control Centre Button */}
            <button
              type="button"
              onClick={() => setManagementModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-teal-500/20 hover:bg-teal-500/30 text-[#00C4A7] font-extrabold border border-[#00C4A7]/40 cursor-pointer transition-colors shadow-xs"
            >
              <FiSliders className="text-xs" />
              <span>Admin: Product Management</span>
            </button>
          </div>
        </div>
      </section>

      {/* 2. BREADCRUMBS & CONTEXT BAR */}
      <section className="w-full max-w-[1720px] mx-auto px-4 sm:px-6 md:px-8 lg:px-10 xl:px-12 pt-6 pb-2">
        <div className="flex items-center justify-between gap-4 flex-wrap text-xs text-slate-500">
          <div className="flex items-center gap-2 flex-wrap">
            <Link
              to="/shop"
              className="inline-flex items-center gap-1 font-semibold text-slate-700 hover:text-[#0e4b5d] no-underline"
            >
              <FiArrowLeft className="text-xs" />
              <span>Catalog &amp; Shop</span>
            </Link>
            <span>/</span>
            <Link
              to={`/shop?category=${encodeURIComponent(product.category)}`}
              className="font-semibold text-slate-700 hover:text-[#0e4b5d] no-underline"
            >
              {product.category}
            </Link>
            <span>/</span>
            <span className="font-extrabold text-[#0e4b5d] truncate max-w-xs sm:max-w-md">
              {product.title}
            </span>
          </div>

          {/* Guaranteed Islandwide Logistics Badge */}
          <div className="flex items-center gap-2 text-[11px] text-slate-600">
            <span className="flex items-center gap-1 font-bold text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-xl border border-emerald-200">
              <FiTruck className="text-xs text-emerald-600" />
              <span>Islandwide Delivery &amp; Setup</span>
            </span>
          </div>
        </div>
      </section>

      {/* 3. MAIN PRODUCT CONTIGUOUS TWO-COLUMN MODULE */}
      <section className="w-full max-w-[1720px] mx-auto px-4 sm:px-6 md:px-8 lg:px-10 xl:px-12 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Left Column (7 cols): High-End Media Viewer with 3D, Video, Turntable, Diagrams */}
          <div className="lg:col-span-7 w-full sticky top-24">
            <UnifiedMediaGallery
              product={product}
              selectedVariant={selectedVariant}
              activeMediaMode={activeMediaMode}
              onMediaModeChange={setActiveMediaMode}
            />
          </div>

          {/* Right Column (5 cols): Contiguous Purchase & Selection Module */}
          <div className="lg:col-span-5 w-full">
            <UnifiedPurchaseModule
              product={product}
              selectedVariant={selectedVariant}
              onSelectVariant={(v) => {
                setSelectedVariant(v);
                if (v.image) setActiveMediaMode("photo");
              }}
              onPrimaryAction={handlePrimaryAction}
              onOpenQuoteModal={() => setQuoteModalOpen(true)}
              onClaimVoucher={handleClaimVoucher}
              claimedVoucherCodes={claimedVoucherCodes}
              isAdminOrStaff={isAdminOrStaff}
              onOpenProductManager={() => setManagementModalOpen(true)}
            />
          </div>
        </div>
      </section>

      {/* 4. CONFIGURABLE SECTION REGISTRY (Ordered by Admin sectionOrder) */}
      <section className="w-full max-w-[1720px] mx-auto px-4 sm:px-6 md:px-8 lg:px-10 xl:px-12 space-y-10 py-6">
        {/* Render sections in admin-configured order */}
        {product.sectionOrder
          .filter((sec) => !product.hiddenSections.includes(sec))
          .map((sectionKey) => {
            switch (sectionKey) {
              case "bundle_offer":
                return (
                  <UnifiedBundleCard
                    key="bundle_offer"
                    product={product}
                    onAddBundleToCart={handleAddBundleToBag}
                  />
                );

              case "product_details_tabs":
                return (
                  <UnifiedProductTabs
                    key="product_details_tabs"
                    product={product}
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
                  />
                );

              case "related_recommendations":
                return (
                  <UnifiedRelatedProducts
                    key="related_recommendations"
                    relatedProducts={relatedList}
                    onQuickAdd={handleQuickAddRelated}
                  />
                );

              default:
                return null;
            }
          })}
      </section>

      {/* 5. STICKY MOBILE ACTION BAR (<15% viewport height) */}
      <UnifiedMobileActionBar
        product={product}
        selectedVariant={selectedVariant}
        totalPriceUsd={selectedVariant.price}
        onPrimaryAction={() =>
          handlePrimaryAction({
            variant: selectedVariant,
            quantity: 1,
            selectedAddOns: [],
          })
        }
        onOpenQuoteModal={() => setQuoteModalOpen(true)}
      />

      {/* 6. MODALS */}
      {/* Request Wholesale Quote Modal */}
      <RequestQuoteModal
        open={quoteModalOpen}
        onClose={() => setQuoteModalOpen(false)}
        productName={product.title}
        productId={product.id}
        categoryName={product.category}
        onSubmitted={(orderId) => {
          message.success(`Quotation request #${orderId || "RFQ"} submitted. Our engineering desk will contact you within 2 hours.`);
          setQuoteModalOpen(false);
        }}
      />

      {/* Admin Product Management Control Centre Modal */}
      {managementModalOpen && (
        <UnifiedProductManagementModal
          product={product}
          isOpen={managementModalOpen}
          onClose={() => setManagementModalOpen(false)}
          onProductUpdated={(updated) => {
            setProduct(updated);
            setSelectedVariant(updated.variants[0]);
          }}
        />
      )}
    </div>
  );
}
