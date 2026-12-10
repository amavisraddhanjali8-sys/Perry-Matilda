import { useCallback, useEffect, useState } from "react";
import {
  FiArrowDown,
  FiArrowUp,
  FiCheck,
  FiEdit2,
  FiEye,
  FiPlus,
  FiRotateCcw,
  FiSave,
  FiSliders,
  FiSmartphone,
  FiTrash2,
  FiX,
} from "react-icons/fi";
import type {
  UnifiedProduct,
  ProductSectionKey,
  SellingActionType,
  SecondaryActionType,
  UnifiedProductVariant,
  WholesaleTier,
} from "../../../../shared/unifiedProductTypes";
import { saveProductOverride, clearProductOverride } from "../../../../shared/unifiedProductTypes";
import {
  PROMO_CARDS_UPDATED_EVENT,
  normalizePromoOfferItem,
  type PromoOfferItem,
} from "../../../../shared/promoHelpers";
import { formatLkr } from "../../../../shared/currencyHelpers";
import { authFetch } from "../../utils/adminPortalHelpers";
import { useFurniture } from "../../Context/useFurniture";
import PromoCardSetupModal from "../PromoCardSetupModal";

interface UnifiedProductManagementModalProps {
  product: UnifiedProduct;
  isOpen: boolean;
  onClose: () => void;
  onProductUpdated?: (updated: UnifiedProduct) => void;
}

type ManagementTab =
  | "info"
  | "layout"
  | "media"
  | "variants"
  | "selling"
  | "pricing"
  | "fulfilment"
  | "trust"
  | "merchandising"
  | "publishing";

export default function UnifiedProductManagementModal({
  product,
  isOpen,
  onClose,
  onProductUpdated,
}: UnifiedProductManagementModalProps) {
  const { formatPrice } = useFurniture();
  const [activeTab, setActiveTab] = useState<ManagementTab>("info");
  const [previewMode, setPreviewMode] = useState<"none" | "desktop" | "mobile">("none");
  const [saveFeedback, setSaveFeedback] = useState("");
  const [promoSetupOpen, setPromoSetupOpen] = useState(false);
  const [editingPromoCard, setEditingPromoCard] = useState<PromoOfferItem | null>(null);
  const [allPromoCards, setAllPromoCards] = useState<PromoOfferItem[]>([]);

  // Form State initialized from product
  const [title, setTitle] = useState(product.title);
  const [slug, setSlug] = useState(product.slug);
  const [sku, setSku] = useState(product.sku);
  const [brand, setBrand] = useState(product.brand);
  const [collection, setCollection] = useState(product.collection || "");
  const [category, setCategory] = useState(product.category);
  const [shortDesc, setShortDesc] = useState(product.shortDescription);
  const [desc, setDesc] = useState(product.description);
  const [materialsStr, setMaterialsStr] = useState(product.materials.join(", "));
  const [width, setWidth] = useState(product.dimensions.width);
  const [depth, setDepth] = useState(product.dimensions.depth);
  const [height, setHeight] = useState(product.dimensions.height);
  const [unit, setUnit] = useState(product.dimensions.unit);
  const [weightKg, setWeightKg] = useState(product.weightKg || 20);
  const [whatIncludedStr, setWhatIncludedStr] = useState(product.whatIncluded.join("\n"));
  const [careInstructionsStr, setCareInstructionsStr] = useState(product.careInstructions.join("\n"));
  const [seoTitle, setSeoTitle] = useState(product.seo?.title || "");
  const [seoDesc, setSeoDesc] = useState(product.seo?.description || "");
  const [status, setStatus] = useState(product.status);

  // Layout & Selling Actions
  const [sectionOrder, setSectionOrder] = useState<ProductSectionKey[]>(product.sectionOrder);
  const [hiddenSections, setHiddenSections] = useState<ProductSectionKey[]>(product.hiddenSections || []);
  const [primaryAction, setPrimaryAction] = useState<SellingActionType>(product.primaryAction);
  const [secondaryAction, setSecondaryAction] = useState<SecondaryActionType | undefined>(product.secondaryAction);

  // Media
  const [coverImage, setCoverImage] = useState(product.coverImage);
  const [videoUrl, setVideoUrl] = useState(product.videoUrl || "");
  const [model3dUrl, setModel3dUrl] = useState(product.model3dUrl || "");

  // Variants
  const [variants, setVariants] = useState<UnifiedProductVariant[]>(product.variants);

  // Pricing & Wholesale
  const [price, setPrice] = useState(product.price);
  const [comparePrice, setComparePrice] = useState(product.comparePrice || product.price * 1.3);
  const [wholesaleEnabled, setWholesaleEnabled] = useState(product.wholesale?.enabled ?? false);
  const [wholesaleMoq, setWholesaleMoq] = useState(product.wholesale?.moq || 4);
  const [wholesaleTiers, setWholesaleTiers] = useState<WholesaleTier[]>(
    product.wholesale?.tiers || [
      { minQty: 4, maxQty: 9, unitPrice: Math.round(product.price * 0.85), leadTimeDays: 7 },
      { minQty: 10, maxQty: undefined, unitPrice: Math.round(product.price * 0.75), leadTimeDays: 14 },
    ]
  );

  // Bundle Offer
  const [bundleEnabled, setBundleEnabled] = useState(product.bundleOffer?.enabled ?? false);
  const [bundleTitle, setBundleTitle] = useState(product.bundleOffer?.title || `${product.title} Complete Suite`);
  const [bundlePrice, setBundlePrice] = useState(product.bundleOffer?.bundlePrice || Math.round(product.price * 1.4));
  const [originalBundlePrice, setOriginalBundlePrice] = useState(
    product.bundleOffer?.originalBundlePrice || Math.round(product.price * 1.8)
  );

  // Fulfilment
  const [stock, setStock] = useState(product.stock);
  const [lowStockThreshold, setLowStockThreshold] = useState(product.lowStockThreshold || 3);
  const [deliveryDays, setDeliveryDays] = useState(product.deliveryDays || 3);
  const [whiteGloveAvailable, setWhiteGloveAvailable] = useState(product.whiteGloveAvailable);
  const [roomOfChoiceAvailable, setRoomOfChoiceAvailable] = useState(product.roomOfChoiceAvailable);

  // Trust & Warranty
  const [warrantyYears, setWarrantyYears] = useState(product.warrantyYears || 10);
  const [warrantySummary, setWarrantySummary] = useState(product.warrantySummary);
  const [returnPolicyDays, setReturnPolicyDays] = useState(product.returnPolicyDays || 30);

  const loadPromoCards = useCallback(async () => {
    try {
      const res = await authFetch("/api/v1/commerce/promo-cards?activeOnly=false");
      if (res.ok) {
        const raw = (await res.json()).data;
        if (Array.isArray(raw)) {
          setAllPromoCards(
            raw.map((c: Partial<PromoOfferItem>, idx: number) => normalizePromoOfferItem(c, idx))
          );
        }
      }
    } catch {
      // ignore fetch errors inside modal
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    void loadPromoCards();
    const handleSync = () => void loadPromoCards();
    window.addEventListener(PROMO_CARDS_UPDATED_EVENT, handleSync);
    return () => window.removeEventListener(PROMO_CARDS_UPDATED_EVENT, handleSync);
  }, [isOpen, loadPromoCards]);

  if (!isOpen) return null;

  const productPromoCards = allPromoCards.filter((card) => {
    const prodMatch = card.eligibleProductIds?.some(
      (pid) => String(pid).toLowerCase() === String(product.id).toLowerCase()
    );
    const catLower = (category || product.category || "").toLowerCase();
    const catMatch =
      Boolean(catLower) &&
      card.eligibleItemCategories?.some((c) => c.toLowerCase() === catLower);
    return Boolean(prodMatch || catMatch);
  });

  // Section order moving
  const moveSection = (idx: number, direction: "up" | "down") => {
    const targetIdx = direction === "up" ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= sectionOrder.length) return;
    const next = [...sectionOrder];
    const temp = next[idx];
    next[idx] = next[targetIdx];
    next[targetIdx] = temp;
    setSectionOrder(next);
  };

  const toggleHideSection = (sec: ProductSectionKey) => {
    setHiddenSections((prev) =>
      prev.includes(sec) ? prev.filter((s) => s !== sec) : [...prev, sec]
    );
  };

  // Add / Remove Variant
  const handleAddVariant = () => {
    const newVar: UnifiedProductVariant = {
      id: `var-${Date.now()}`,
      sku: `${sku}-V${variants.length + 1}`,
      name: `Variant ${variants.length + 1}`,
      colorName: "New Finish",
      colorHex: "#0e4b5d",
      price,
      comparePrice,
      stock: 5,
      leadTimeDays: deliveryDays,
      isAvailable: true,
    };
    setVariants((prev) => [...prev, newVar]);
  };

  const handleRemoveVariant = (id: string) => {
    if (variants.length <= 1) return;
    setVariants((prev) => prev.filter((v) => v.id !== id));
  };

  const handleSave = () => {
    const updated: UnifiedProduct = {
      ...product,
      title,
      slug,
      sku,
      brand,
      collection,
      category,
      shortDescription: shortDesc,
      description: desc,
      materials: materialsStr.split(",").map((s) => s.trim()).filter(Boolean),
      dimensions: { width, depth, height, unit },
      weightKg,
      whatIncluded: whatIncludedStr.split("\n").map((s) => s.trim()).filter(Boolean),
      careInstructions: careInstructionsStr.split("\n").map((s) => s.trim()).filter(Boolean),
      seo: { title: seoTitle, description: seoDesc },
      status,
      sectionOrder,
      hiddenSections,
      primaryAction,
      secondaryAction,
      coverImage,
      videoUrl: videoUrl || undefined,
      model3dUrl: model3dUrl || undefined,
      variants,
      price: Number(price),
      comparePrice: Number(comparePrice),
      stock: Number(stock),
      lowStockThreshold: Number(lowStockThreshold),
      deliveryDays: Number(deliveryDays),
      whiteGloveAvailable,
      roomOfChoiceAvailable,
      warrantyYears: Number(warrantyYears),
      warrantySummary,
      returnPolicyDays: Number(returnPolicyDays),
      wholesale: {
        enabled: wholesaleEnabled,
        moq: wholesaleMoq,
        packSize: 2,
        samplePrice: price,
        sampleLeadTimeDays: 4,
        tiers: wholesaleTiers,
      },
      bundleOffer: bundleEnabled
        ? {
            id: product.bundleOffer?.id || `bundle-${product.id}`,
            title: bundleTitle,
            includedItems: product.bundleOffer?.includedItems || [product.title, "Companion Piece", "Care Kit"],
            bundlePrice: Number(bundlePrice),
            originalBundlePrice: Number(originalBundlePrice),
            conditionDescription: "Save on the coordinated suite when ordered together.",
            badgeText: "Complete The Look",
            enabled: true,
          }
        : undefined,
    };

    saveProductOverride(product.id, updated);
    onProductUpdated?.(updated);
    setSaveFeedback("✓ Product changes saved live to store configuration!");
    setTimeout(() => setSaveFeedback(""), 4000);
  };

  const handleResetDefaults = () => {
    if (window.confirm("Roll back all customized settings for this product to factory defaults?")) {
      clearProductOverride(product.id);
      window.location.reload();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-6"
    >
      <div className="relative w-full max-w-5xl h-[92vh] bg-white rounded-3xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden">
        {/* Modal Top Bar */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#0e4b5d] text-white flex items-center justify-center text-lg shadow-xs">
              <FiSliders />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black text-slate-900">
                Product Management Control Centre
              </h2>
              <span className="text-xs text-slate-500 font-mono">
                Editing: {product.title} (ID: {product.id})
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Desktop / Mobile Preview Mode Toggle */}
            <div className="hidden sm:flex items-center gap-1 bg-white border border-slate-200 rounded-xl p-1 text-xs">
              <button
                type="button"
                onClick={() => setPreviewMode("none")}
                className={`px-2.5 py-1 rounded-lg font-bold transition-colors cursor-pointer ${
                  previewMode === "none" ? "bg-slate-100 text-slate-900" : "text-slate-500"
                }`}
              >
                Editor
              </button>
              <button
                type="button"
                onClick={() => setPreviewMode("desktop")}
                className={`px-2.5 py-1 rounded-lg font-bold transition-colors cursor-pointer flex items-center gap-1 ${
                  previewMode === "desktop" ? "bg-teal-50 text-[#0e4b5d]" : "text-slate-500"
                }`}
              >
                <FiEye className="text-xs" />
                <span>Desktop Preview</span>
              </button>
              <button
                type="button"
                onClick={() => setPreviewMode("mobile")}
                className={`px-2.5 py-1 rounded-lg font-bold transition-colors cursor-pointer flex items-center gap-1 ${
                  previewMode === "mobile" ? "bg-teal-50 text-[#0e4b5d]" : "text-slate-500"
                }`}
              >
                <FiSmartphone className="text-xs" />
                <span>Mobile Preview</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors cursor-pointer"
              aria-label="Close modal"
            >
              <FiX className="text-lg" />
            </button>
          </div>
        </div>

        {/* 10 Navigation Tabs */}
        <div className="flex items-center gap-1 px-4 py-2 bg-slate-100/80 border-b border-slate-200 overflow-x-auto no-scrollbar shrink-0 text-xs">
          {[
            { key: "info", label: "1. Information" },
            { key: "layout", label: "2. Layout & Actions" },
            { key: "media", label: "3. Media & 3D" },
            { key: "variants", label: "4. Variants & Finishes" },
            { key: "selling", label: "5. Selling Methods" },
            { key: "pricing", label: "6. Prices & Wholesale" },
            { key: "fulfilment", label: "7. Stock & Fulfilment" },
            { key: "trust", label: "8. Trust & Specs" },
            { key: "merchandising", label: "9. Merchandising" },
            { key: "publishing", label: "10. Publishing" },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key as ManagementTab)}
              className={`px-3 py-1.5 rounded-xl font-bold whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                activeTab === tab.key
                  ? "bg-white text-[#0e4b5d] shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Tab Content Body */}
        <div className="flex-1 overflow-y-auto p-6 sm:p-8 space-y-6">
          {saveFeedback && (
            <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center gap-2">
              <FiCheck className="text-emerald-700 text-base" />
              <span>{saveFeedback}</span>
            </div>
          )}

          {/* TAB 1: PRODUCT INFORMATION */}
          {activeTab === "info" && (
            <div className="space-y-4">
              <h3 className="text-sm font-extrabold text-slate-900 uppercase tracking-wider">
                1. Core Product Specifications
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-700">Product Title</label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700">URL Slug</label>
                  <input
                    type="text"
                    value={slug}
                    onChange={(e) => setSlug(e.target.value)}
                    className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-700">SKU</label>
                  <input
                    type="text"
                    value={sku}
                    onChange={(e) => setSku(e.target.value)}
                    className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none font-mono"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700">Brand / Maker</label>
                  <input
                    type="text"
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700">Collection</label>
                  <input
                    type="text"
                    value={collection}
                    onChange={(e) => setCollection(e.target.value)}
                    placeholder="e.g. Ceylon Living"
                    className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700">Category</label>
                  <input
                    type="text"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700">Short Summary</label>
                <input
                  type="text"
                  value={shortDesc}
                  onChange={(e) => setShortDesc(e.target.value)}
                  className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700">Full Description</label>
                <textarea
                  rows={3}
                  value={desc}
                  onChange={(e) => setDesc(e.target.value)}
                  className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700">Materials &amp; Finishes (comma-separated)</label>
                <input
                  type="text"
                  value={materialsStr}
                  onChange={(e) => setMaterialsStr(e.target.value)}
                  placeholder="e.g. Solid Teak, Handwoven Natural Cane, Powder-coated Steel"
                  className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-700">Width</label>
                  <input
                    type="number"
                    value={width}
                    onChange={(e) => setWidth(Number(e.target.value))}
                    className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700">Depth</label>
                  <input
                    type="number"
                    value={depth}
                    onChange={(e) => setDepth(Number(e.target.value))}
                    className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700">Height</label>
                  <input
                    type="number"
                    value={height}
                    onChange={(e) => setHeight(Number(e.target.value))}
                    className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700">Unit</label>
                  <select
                    value={unit}
                    onChange={(e) => setUnit(e.target.value as "mm" | "cm" | "inches")}
                    className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none font-bold"
                  >
                    <option value="mm">mm</option>
                    <option value="cm">cm</option>
                    <option value="inches">inches</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700">Net Weight (kg)</label>
                  <input
                    type="number"
                    value={weightKg}
                    onChange={(e) => setWeightKg(Number(e.target.value))}
                    className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-700">What&apos;s Included (one per line)</label>
                  <textarea
                    rows={3}
                    value={whatIncludedStr}
                    onChange={(e) => setWhatIncludedStr(e.target.value)}
                    placeholder="1x Frame&#10;1x Cushion Set&#10;Assembly hardware"
                    className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none font-mono"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700">Care Instructions (one per line)</label>
                  <textarea
                    rows={3}
                    value={careInstructionsStr}
                    onChange={(e) => setCareInstructionsStr(e.target.value)}
                    placeholder="Wipe clean with a damp cloth&#10;Avoid abrasive cleaners&#10;Treat wood annually"
                    className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none font-mono"
                  />
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                <span className="text-xs font-bold text-slate-900 block">SEO &amp; Search Engine Metadata</span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-bold text-slate-700">Meta Title</label>
                    <input
                      type="text"
                      value={seoTitle}
                      onChange={(e) => setSeoTitle(e.target.value)}
                      placeholder="e.g. Irul Artisan Lounge Chair | Perry Matilda"
                      className="w-full mt-1 px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-700">Meta Description</label>
                    <input
                      type="text"
                      value={seoDesc}
                      onChange={(e) => setSeoDesc(e.target.value)}
                      placeholder="e.g. Handcrafted timber armchair made in Sri Lanka..."
                      className="w-full mt-1 px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: PAGE LAYOUT & ACTIONS */}
          {activeTab === "layout" && (
            <div className="space-y-5">
              <h3 className="text-sm font-extrabold text-slate-900 uppercase tracking-wider">
                2. Configure Page Section Order &amp; Buying Action
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-700">Primary Storefront Action</label>
                  <select
                    value={primaryAction}
                    onChange={(e) => setPrimaryAction(e.target.value as SellingActionType)}
                    className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none font-bold"
                  >
                    <option value="ADD_TO_BAG">Add to Bag (Instant Cart Checkout)</option>
                    <option value="BUY_NOW">Buy Now with 1-Click</option>
                    <option value="REQUEST_QUOTE">Get Wholesale Quote / RFQ</option>
                    <option value="ADD_TO_QUOTE_CART">Add to Quote Cart</option>
                    <option value="ORDER_SAMPLE">Order Material Sample</option>
                    <option value="PREORDER">Pre-Order</option>
                    <option value="NOTIFY_ME">Notify Me When In Stock</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700">Secondary Action (Optional)</label>
                  <select
                    value={secondaryAction || ""}
                    onChange={(e) => setSecondaryAction((e.target.value as SecondaryActionType) || undefined)}
                    className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none"
                  >
                    <option value="">None</option>
                    <option value="REQUEST_QUOTE">Request Custom Architectural Quote</option>
                    <option value="DOWNLOAD_SPEC">Download CAD/PDF Specification</option>
                    <option value="SHARE">Share Piece</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 mb-2 block">
                  Reorder or Hide Optional Page Sections:
                </label>
                <div className="space-y-2">
                  {sectionOrder.map((sec, idx) => {
                    const isHidden = hiddenSections.includes(sec);
                    return (
                      <div
                        key={sec}
                        className={`flex items-center justify-between p-3 rounded-2xl border ${
                          isHidden ? "bg-slate-100 opacity-60 border-slate-200" : "bg-white border-slate-200"
                        }`}
                      >
                        <span className="text-xs font-bold text-slate-900 capitalize">
                          {sec.replace(/_/g, " ")}
                        </span>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => moveSection(idx, "up")}
                            disabled={idx === 0}
                            className="p-1.5 rounded-lg bg-slate-100 text-slate-600 hover:text-slate-900 disabled:opacity-30 cursor-pointer"
                            title="Move section up"
                          >
                            <FiArrowUp className="text-xs" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveSection(idx, "down")}
                            disabled={idx === sectionOrder.length - 1}
                            className="p-1.5 rounded-lg bg-slate-100 text-slate-600 hover:text-slate-900 disabled:opacity-30 cursor-pointer"
                            title="Move section down"
                          >
                            <FiArrowDown className="text-xs" />
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleHideSection(sec)}
                            className={`px-2.5 py-1 text-xs font-bold rounded-lg cursor-pointer ${
                              isHidden ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {isHidden ? "Show" : "Hide"}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: MEDIA & 3D */}
          {activeTab === "media" && (
            <div className="space-y-4">
              <h3 className="text-sm font-extrabold text-slate-900 uppercase tracking-wider">
                3. High-Resolution Photos, 3D Assets &amp; Video
              </h3>

              <div>
                <label className="text-xs font-bold text-slate-700">Cover Image URL</label>
                <input
                  type="text"
                  value={coverImage}
                  onChange={(e) => setCoverImage(e.target.value)}
                  className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700">360° Video URL (MP4 / WebM)</label>
                <input
                  type="text"
                  value={videoUrl}
                  onChange={(e) => setVideoUrl(e.target.value)}
                  placeholder="/assets/homeslider/showcase-architectural.mp4"
                  className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none font-mono"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700">3D Model Path or Engine Key</label>
                <input
                  type="text"
                  value={model3dUrl}
                  onChange={(e) => setModel3dUrl(e.target.value)}
                  placeholder="internal://three-chair-model"
                  className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none font-mono"
                />
              </div>
            </div>
          )}

          {/* TAB 4: VARIANTS & FINISHES */}
          {activeTab === "variants" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-slate-900 uppercase tracking-wider">
                  4. Configure Sizes, Colors &amp; SKU Variants
                </h3>
                <button
                  type="button"
                  onClick={handleAddVariant}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0e4b5d] text-white text-xs font-bold cursor-pointer"
                >
                  <FiPlus />
                  <span>Add Variant</span>
                </button>
              </div>

              <div className="space-y-3">
                {variants.map((v, idx) => (
                  <div
                    key={v.id}
                    className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col gap-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black text-slate-900">
                        Variant #{idx + 1}: {v.name}
                      </span>
                      {variants.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveVariant(v.id)}
                          className="text-rose-600 hover:text-rose-700 p-1 text-xs font-bold cursor-pointer"
                        >
                          <FiTrash2 />
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                      <div>
                        <label className="font-bold text-slate-600">Variant Name</label>
                        <input
                          type="text"
                          value={v.name}
                          onChange={(e) => {
                            const val = e.target.value;
                            setVariants((prev) =>
                              prev.map((item) => (item.id === v.id ? { ...item, name: val } : item))
                            );
                          }}
                          className="w-full mt-1 px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs"
                        />
                      </div>
                      <div>
                        <label className="font-bold text-slate-600">Color / Hex</label>
                        <div className="flex items-center gap-1.5 mt-1">
                          <input
                            type="color"
                            value={v.colorHex || "#0e4b5d"}
                            onChange={(e) => {
                              const val = e.target.value;
                              setVariants((prev) =>
                                prev.map((item) => (item.id === v.id ? { ...item, colorHex: val } : item))
                              );
                            }}
                            className="w-7 h-7 rounded border border-slate-200 cursor-pointer p-0"
                          />
                          <input
                            type="text"
                            value={v.colorName || ""}
                            onChange={(e) => {
                              const val = e.target.value;
                              setVariants((prev) =>
                                prev.map((item) => (item.id === v.id ? { ...item, colorName: val } : item))
                              );
                            }}
                            placeholder="Color label"
                            className="flex-1 px-2 py-1 bg-white border border-slate-200 rounded-lg text-xs"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="font-bold text-slate-600">Variant Catalog Rate</label>
                        <input
                          type="number"
                          value={v.price}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            setVariants((prev) =>
                              prev.map((item) => (item.id === v.id ? { ...item, price: val } : item))
                            );
                          }}
                          className="w-full mt-1 px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs"
                        />
                      </div>
                      <div>
                        <label className="font-bold text-slate-600">Stock Count</label>
                        <input
                          type="number"
                          value={v.stock}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            setVariants((prev) =>
                              prev.map((item) => (item.id === v.id ? { ...item, stock: val } : item))
                            );
                          }}
                          className="w-full mt-1 px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 5: SELLING METHODS */}
          {activeTab === "selling" && (
            <div className="space-y-4">
              <h3 className="text-sm font-extrabold text-slate-900 uppercase tracking-wider">
                5. Supported Selling &amp; Procurement Workflows
              </h3>
              <p className="text-xs text-slate-600">
                Control how retail shoppers, architects, and corporate procurement teams can purchase this item.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <label className="flex items-center gap-2.5 p-3 rounded-2xl bg-slate-50 border border-slate-200 cursor-pointer">
                  <input type="checkbox" checked defaultChecked className="w-4 h-4 accent-[#0e4b5d]" />
                  <div>
                    <span className="font-bold text-slate-900 block">Retail Direct Purchase</span>
                    <span className="text-[11px] text-slate-500">Allow instant Add to Bag and checkout</span>
                  </div>
                </label>

                <label className="flex items-center gap-2.5 p-3 rounded-2xl bg-slate-50 border border-slate-200 cursor-pointer">
                  <input type="checkbox" checked defaultChecked className="w-4 h-4 accent-[#0e4b5d]" />
                  <div>
                    <span className="font-bold text-slate-900 block">Wholesale &amp; Studio Quotation</span>
                    <span className="text-[11px] text-slate-500">Allow bulk RFQ submissions with custom specs</span>
                  </div>
                </label>

                <label className="flex items-center gap-2.5 p-3 rounded-2xl bg-slate-50 border border-slate-200 cursor-pointer">
                  <input type="checkbox" checked defaultChecked className="w-4 h-4 accent-[#0e4b5d]" />
                  <div>
                    <span className="font-bold text-slate-900 block">Sample Orders</span>
                    <span className="text-[11px] text-slate-500">Offer material swatches and single unit samples</span>
                  </div>
                </label>

                <label className="flex items-center gap-2.5 p-3 rounded-2xl bg-slate-50 border border-slate-200 cursor-pointer">
                  <input type="checkbox" checked defaultChecked className="w-4 h-4 accent-[#0e4b5d]" />
                  <div>
                    <span className="font-bold text-slate-900 block">Custom Dimensions Calculator</span>
                    <span className="text-[11px] text-slate-500">Enable width × height precision sizing</span>
                  </div>
                </label>
              </div>
            </div>
          )}

          {/* TAB 6: PRICES & WHOLESALE */}
          {activeTab === "pricing" && (
            <div className="space-y-5">
              <h3 className="text-sm font-extrabold text-slate-900 uppercase tracking-wider">
                6. Retail Price, Promotions &amp; Wholesale Tiers
              </h3>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-700">Standard Catalog Rate</label>
                  <input
                    type="number"
                    value={price}
                    onChange={(e) => setPrice(Number(e.target.value))}
                    className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none"
                  />
                  <span className="text-[11px] text-slate-500 mt-0.5 block">
                    Displays to customers as {formatPrice(price)}
                  </span>
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700">Comparison Original Rate</label>
                  <input
                    type="number"
                    value={comparePrice}
                    onChange={(e) => setComparePrice(Number(e.target.value))}
                    className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none"
                  />
                  <span className="text-[11px] text-slate-500 mt-0.5 block">
                    Displays as {formatPrice(comparePrice)}
                  </span>
                </div>
              </div>

              {/* Wholesale Pricing Tiers */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col gap-3">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={wholesaleEnabled}
                    onChange={(e) => setWholesaleEnabled(e.target.checked)}
                    className="w-4 h-4 accent-[#0e4b5d]"
                  />
                  <span className="text-xs font-bold text-slate-900">
                    Enable Alibaba-Style Tiered Volume Discounts
                  </span>
                </label>

                {wholesaleEnabled && (
                  <div className="space-y-3 pt-2">
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div>
                        <label className="font-bold text-slate-600">MOQ (Min Order Qty)</label>
                        <input
                          type="number"
                          value={wholesaleMoq}
                          onChange={(e) => setWholesaleMoq(Number(e.target.value))}
                          className="w-full mt-1 px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs"
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <span className="text-xs font-bold text-slate-700 block">Wholesale Volume Tiers:</span>
                      {wholesaleTiers.map((tier, idx) => (
                        <div key={idx} className="grid grid-cols-4 gap-2 items-center bg-white p-2.5 rounded-xl border border-slate-200 text-xs">
                          <div>
                            <span className="text-[10px] text-slate-500 block">Min Qty</span>
                            <input
                              type="number"
                              value={tier.minQty}
                              onChange={(e) => {
                                const val = Number(e.target.value);
                                setWholesaleTiers((prev) =>
                                  prev.map((t, i) => (i === idx ? { ...t, minQty: val } : t))
                                );
                              }}
                              className="w-full px-2 py-1 bg-slate-50 border border-slate-200 rounded text-xs"
                            />
                          </div>
                          <div>
                            <span className="text-[10px] text-slate-500 block">Max Qty (blank = +)</span>
                            <input
                              type="number"
                              value={tier.maxQty ?? ""}
                              onChange={(e) => {
                                const val = e.target.value === "" ? undefined : Number(e.target.value);
                                setWholesaleTiers((prev) =>
                                  prev.map((t, i) => (i === idx ? { ...t, maxQty: val } : t))
                                );
                              }}
                              placeholder="Any"
                              className="w-full px-2 py-1 bg-slate-50 border border-slate-200 rounded text-xs"
                            />
                          </div>
                          <div>
                            <span className="text-[10px] text-slate-500 block">Unit Rate ({formatPrice(tier.unitPrice)})</span>
                            <input
                              type="number"
                              value={tier.unitPrice}
                              onChange={(e) => {
                                const val = Number(e.target.value);
                                setWholesaleTiers((prev) =>
                                  prev.map((t, i) => (i === idx ? { ...t, unitPrice: val } : t))
                                );
                              }}
                              className="w-full px-2 py-1 bg-slate-50 border border-slate-200 rounded text-xs"
                            />
                          </div>
                          <div>
                            <span className="text-[10px] text-slate-500 block">Lead Time (days)</span>
                            <input
                              type="number"
                              value={tier.leadTimeDays || 7}
                              onChange={(e) => {
                                const val = Number(e.target.value);
                                setWholesaleTiers((prev) =>
                                  prev.map((t, i) => (i === idx ? { ...t, leadTimeDays: val } : t))
                                );
                              }}
                              className="w-full px-2 py-1 bg-slate-50 border border-slate-200 rounded text-xs"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Bundle Editor */}
              <div className="p-4 rounded-2xl bg-teal-50/50 border border-teal-200 flex flex-col gap-3">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={bundleEnabled}
                    onChange={(e) => setBundleEnabled(e.target.checked)}
                    className="w-4 h-4 accent-[#0e4b5d]"
                  />
                  <span className="text-xs font-bold text-teal-950">
                    Enable &quot;Frequently Bought Together&quot; Suite Bundle
                  </span>
                </label>

                {bundleEnabled && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs pt-2">
                    <div>
                      <label className="font-bold text-slate-600">Bundle Title</label>
                      <input
                        type="text"
                        value={bundleTitle}
                        onChange={(e) => setBundleTitle(e.target.value)}
                        className="w-full mt-1 px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-600">Bundle Price ({formatPrice(bundlePrice)})</label>
                      <input
                        type="number"
                        value={bundlePrice}
                        onChange={(e) => setBundlePrice(Number(e.target.value))}
                        className="w-full mt-1 px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-600">Original Total ({formatPrice(originalBundlePrice)})</label>
                      <input
                        type="number"
                        value={originalBundlePrice}
                        onChange={(e) => setOriginalBundlePrice(Number(e.target.value))}
                        className="w-full mt-1 px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Product-Scoped Promo Card Launcher & Existing Cards */}
              <div className="p-4 rounded-2xl bg-sky-50/70 border border-sky-200 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <span className="text-xs font-extrabold text-[#0e4b5d] block">
                      Item / Category Promo Card &amp; Auto-Promotion (LKR)
                    </span>
                    <span className="text-[11px] text-slate-600 block mt-0.5">
                      Create or edit an automatic item/timeframe/account-tier discount or a claimable voucher card linked to this product or its category.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingPromoCard(null);
                      setPromoSetupOpen(true);
                    }}
                    className="px-4 py-2 rounded-xl bg-[#0e4b5d] hover:bg-[#082a35] text-white text-xs font-bold shrink-0 cursor-pointer border-0"
                  >
                    + Setup Promo Card (LKR)
                  </button>
                </div>

                {productPromoCards.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    {productPromoCards.map((card) => (
                      <div
                        key={card.id}
                        className="flex items-center justify-between gap-2 rounded-xl bg-white border border-sky-200/80 px-3 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono font-bold text-[11px] text-[#0e4b5d]">
                              {card.code}
                            </span>
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                              {card.discountDisplay}
                            </span>
                          </div>
                          <div className="text-[11px] font-semibold text-slate-800 truncate">
                            {card.title}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            Min {formatLkr(card.minSpendLkr)} · {card.claimMode === "AUTOMATIC" ? "Auto" : "Claimable"}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingPromoCard(card);
                            setPromoSetupOpen(true);
                          }}
                          className="px-2.5 py-1 rounded-lg border border-slate-200 hover:border-[#0e4b5d] bg-slate-50 text-slate-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
                        >
                          <FiEdit2 className="w-3 h-3" />
                          <span>Edit</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 7: STOCK & FULFILMENT */}
          {activeTab === "fulfilment" && (
            <div className="space-y-4">
              <h3 className="text-sm font-extrabold text-slate-900 uppercase tracking-wider">
                7. Inventory &amp; White-Glove Fulfilment
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-700">Total Available Stock</label>
                  <input
                    type="number"
                    value={stock}
                    onChange={(e) => setStock(Number(e.target.value))}
                    className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700">Low Stock Alert Threshold</label>
                  <input
                    type="number"
                    value={lowStockThreshold}
                    onChange={(e) => setLowStockThreshold(Number(e.target.value))}
                    className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700">Standard Delivery Days</label>
                  <input
                    type="number"
                    value={deliveryDays}
                    onChange={(e) => setDeliveryDays(Number(e.target.value))}
                    className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs pt-2">
                <label className="flex items-center gap-2 p-3 rounded-2xl bg-slate-50 border border-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={whiteGloveAvailable}
                    onChange={(e) => setWhiteGloveAvailable(e.target.checked)}
                    className="w-4 h-4 accent-[#0e4b5d]"
                  />
                  <span className="font-bold text-slate-800">Complimentary White-Glove Installation</span>
                </label>

                <label className="flex items-center gap-2 p-3 rounded-2xl bg-slate-50 border border-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={roomOfChoiceAvailable}
                    onChange={(e) => setRoomOfChoiceAvailable(e.target.checked)}
                    className="w-4 h-4 accent-[#0e4b5d]"
                  />
                  <span className="font-bold text-slate-800">Room-of-Choice Delivery</span>
                </label>
              </div>
            </div>
          )}

          {/* TAB 8: TRUST & SPECS */}
          {activeTab === "trust" && (
            <div className="space-y-4">
              <h3 className="text-sm font-extrabold text-slate-900 uppercase tracking-wider">
                8. Guarantees, FAQs &amp; Returns
              </h3>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-700">Warranty (Years)</label>
                  <input
                    type="number"
                    value={warrantyYears}
                    onChange={(e) => setWarrantyYears(Number(e.target.value))}
                    className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700">Return Window (Days)</label>
                  <input
                    type="number"
                    value={returnPolicyDays}
                    onChange={(e) => setReturnPolicyDays(Number(e.target.value))}
                    className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700">Warranty Summary Text</label>
                <textarea
                  rows={2}
                  value={warrantySummary}
                  onChange={(e) => setWarrantySummary(e.target.value)}
                  className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none"
                />
              </div>
            </div>
          )}

          {/* TAB 9: MERCHANDISING */}
          {activeTab === "merchandising" && (
            <div className="space-y-4">
              <h3 className="text-sm font-extrabold text-slate-900 uppercase tracking-wider">
                9. Merchandising &amp; Linked Recommendations
              </h3>
              <p className="text-xs text-slate-600">
                Cross-sell related pieces, replacement hardware, and room collection items automatically based on taxonomy and custom links.
              </p>
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <span>
                  Currently linked products: {product.relatedProductIds?.join(", ") || "Auto-resolved from category."}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setEditingPromoCard(null);
                    setPromoSetupOpen(true);
                  }}
                  className="px-3.5 py-2 rounded-xl bg-[#0e4b5d] hover:bg-[#082a35] text-white text-xs font-bold shrink-0 cursor-pointer border-0"
                >
                  + Create Promo Card for Item
                </button>
              </div>
            </div>
          )}

          {/* TAB 10: PUBLISHING & REVISIONS */}
          {activeTab === "publishing" && (
            <div className="space-y-4">
              <h3 className="text-sm font-extrabold text-slate-900 uppercase tracking-wider">
                10. Lifecycle Status, Revision History &amp; Rollback
              </h3>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-700">Publishing Status</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as typeof status)}
                    className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none font-bold"
                  >
                    <option value="published">Published Live</option>
                    <option value="draft">Draft (Hidden from public storefront)</option>
                    <option value="scheduled">Scheduled for Future Campaign</option>
                  </select>
                </div>

                <div className="flex flex-col justify-end">
                  <button
                    type="button"
                    onClick={handleResetDefaults}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl border border-rose-200 text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
                  >
                    <FiRotateCcw className="text-xs" />
                    <span>Rollback to Store Defaults</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Bottom Actions */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-slate-200 bg-slate-50">
          <span className="text-xs text-slate-500">
            Changes take effect immediately across all customer storefront views.
          </span>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-bold text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={handleSave}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-[#0e4b5d] hover:bg-[#093542] text-white text-xs font-extrabold shadow-md transition-all cursor-pointer"
            >
              <FiSave className="text-sm" />
              <span>Save &amp; Publish Changes</span>
            </button>
          </div>
        </div>
      </div>

      <PromoCardSetupModal
        key={editingPromoCard?.id || `product-promo-${product.id}`}
        open={promoSetupOpen}
        onClose={() => {
          setPromoSetupOpen(false);
          setEditingPromoCard(null);
        }}
        editingCard={editingPromoCard}
        defaultProductScope={{
          productId: product.id,
          productName: title || product.title,
          category: category || product.category,
        }}
        onSaved={({ message }) => {
          setSaveFeedback(message);
          void loadPromoCards();
          setTimeout(() => setSaveFeedback(""), 5000);
        }}
      />
    </div>
  );
}
