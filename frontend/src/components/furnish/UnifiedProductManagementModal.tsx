import { useCallback, useEffect, useMemo, useState } from "react";
import {
  FiArrowDown,
  FiArrowUp,
  FiCheck,
  FiEdit2,
  FiGlobe,
  FiLink,
  FiMapPin,
  FiPlus,
  FiRotateCcw,
  FiSave,
  FiSearch,
  FiSliders,
  FiTrash2,
  FiX,
} from "react-icons/fi";
import type {
  UnifiedProduct,
  ProductSectionKey,
  SellingActionType,
  SecondaryActionType,
  UnifiedProductVariant,
  UnifiedProductAddOn,
  UnifiedProductVoucher,
  UnifiedMediaItem,
  WholesaleTier,
} from "../../../../shared/unifiedProductTypes";
import {
  DEFAULT_SECTION_ORDER,
  DEMO_1_FURNITURE_3D,
  canProductDirectCheckout,
  clearProductOverride,
  listAllUnifiedProducts,
  removeStoredProduct,
  saveProductOverride,
} from "../../../../shared/unifiedProductTypes";
import {
  CAMPAIGN_HIGHLIGHT_COLOR_PRESETS,
  getContrastTextColor,
  hexToRgba,
  resolveProductPromoHighlight,
} from "../../../../shared/commercePlatformHelpers";
import type {
  LocationZone,
  ProductLocationPriceRule,
} from "../../../../shared/locationPricingHelpers";
import {
  PROMO_CARDS_UPDATED_EVENT,
  normalizePromoOfferItem,
  type PromoOfferItem,
} from "../../../../shared/promoHelpers";
import { formatLkr } from "../../../../shared/currencyHelpers";
import { authFetch } from "../../utils/adminPortalHelpers";
import { useFurniture } from "../../Context/useFurniture";
import PromoCardSetupModal from "../PromoCardSetupModal";
import { PromoTicketMiniSwatch } from "../PromoTicketVisuals";

export type ManagementTab =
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

interface UnifiedProductManagementModalProps {
  product: UnifiedProduct;
  isOpen: boolean;
  initialCreateMode?: boolean;
  initialTab?: ManagementTab;
  onClose: () => void;
  onProductUpdated?: (updated: UnifiedProduct) => void;
  onProductDeleted?: (deletedId: string) => void;
}

interface LinkableProductCandidate {
  id: string;
  title: string;
  sku: string;
  category: string;
  brand: string;
  price: number;
  coverImage: string;
}

function recordToRows(rec?: Record<string, string>): Array<{ key: string; value: string }> {
  if (!rec) return [];
  return Object.entries(rec).map(([key, value]) => ({ key, value: String(value ?? "") }));
}

function rowsToRecord(rows: Array<{ key: string; value: string }>): Record<string, string> | undefined {
  const out: Record<string, string> = {};
  for (const r of rows) {
    const k = r.key.trim();
    const v = r.value.trim();
    if (k && v) out[k] = v;
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

export default function UnifiedProductManagementModal({
  product,
  isOpen,
  initialCreateMode = false,
  initialTab = "info",
  onClose,
  onProductUpdated,
  onProductDeleted,
}: UnifiedProductManagementModalProps) {
  const {
    formatPrice,
    categories: liveCategories,
    products: furnitureCatalog,
    designProducts,
    campaigns,
    locationZones,
    refreshCatalog,
    refreshLocationZones,
  } = useFurniture();

  const [isCreateMode, setIsCreateMode] = useState(initialCreateMode);
  const [activeTab, setActiveTab] = useState<ManagementTab>(initialTab);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteProduct, setConfirmDeleteProduct] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState("");
  const [promoSetupOpen, setPromoSetupOpen] = useState(false);
  const [editingPromoCard, setEditingPromoCard] = useState<PromoOfferItem | null>(null);
  const [allPromoCards, setAllPromoCards] = useState<PromoOfferItem[]>([]);

  // Core Info
  const [customId, setCustomId] = useState(product.id);
  const [title, setTitle] = useState(product.title);
  const [subtitle, setSubtitle] = useState(product.subtitle || "");
  const [slug, setSlug] = useState(product.slug);
  const [sku, setSku] = useState(product.sku);
  const [brand, setBrand] = useState(product.brand);
  const [collection, setCollection] = useState(product.collection || "");
  const [category, setCategory] = useState(product.category);
  const [room, setRoom] = useState(product.room || "");
  const [shortDesc, setShortDesc] = useState(product.shortDescription);
  const [desc, setDesc] = useState(product.description);
  const [materialsStr, setMaterialsStr] = useState(product.materials.join(", "));
  const [boughtCountLabel, setBoughtCountLabel] = useState(product.boughtCountLabel || "");
  const [isBestSeller, setIsBestSeller] = useState(Boolean(product.isBestSeller));
  const [isSuperSale, setIsSuperSale] = useState(Boolean(product.isSuperSale));
  const [width, setWidth] = useState(product.dimensions.width);
  const [depth, setDepth] = useState(product.dimensions.depth);
  const [height, setHeight] = useState(product.dimensions.height);
  const [unit, setUnit] = useState(product.dimensions.unit);
  const [weightKg, setWeightKg] = useState(product.weightKg || 20);
  const [whatIncludedStr, setWhatIncludedStr] = useState(product.whatIncluded.join("\n"));
  const [careInstructionsStr, setCareInstructionsStr] = useState(product.careInstructions.join("\n"));
  const [sustainabilityStr, setSustainabilityStr] = useState(
    (product.sustainabilityFeatures || []).join("\n")
  );
  const [compatEnabled, setCompatEnabled] = useState(Boolean(product.compatibilityNotice));
  const [compatTitle, setCompatTitle] = useState(
    product.compatibilityNotice?.title || "Please verify measurements before ordering"
  );
  const [compatMessage, setCompatMessage] = useState(
    product.compatibilityNotice?.message || ""
  );
  const [itemDetailsRows, setItemDetailsRows] = useState(() => recordToRows(product.itemDetails));
  const [measurementsRows, setMeasurementsRows] = useState(() => recordToRows(product.measurements));
  const [additionalRows, setAdditionalRows] = useState(() => recordToRows(product.additionalDetails));
  const [seoTitle, setSeoTitle] = useState(product.seo?.title || "");
  const [seoDesc, setSeoDesc] = useState(product.seo?.description || "");
  const [status, setStatus] = useState(product.status);

  // Layout & Actions
  const [sectionOrder, setSectionOrder] = useState<ProductSectionKey[]>(
    product.sectionOrder || DEFAULT_SECTION_ORDER
  );
  const [hiddenSections, setHiddenSections] = useState<ProductSectionKey[]>(
    product.hiddenSections || []
  );
  const [primaryAction, setPrimaryAction] = useState<SellingActionType>(product.primaryAction);
  const [secondaryAction, setSecondaryAction] = useState<SecondaryActionType | undefined>(
    product.secondaryAction
  );
  const [allowDirectCheckout, setAllowDirectCheckout] = useState<boolean>(
    canProductDirectCheckout(product)
  );
  const [isPromotionalHighlight, setIsPromotionalHighlight] = useState<boolean>(
    Boolean(product.isPromotionalHighlight)
  );
  const [promoHighlightColor, setPromoHighlightColor] = useState<string>(
    product.promoHighlightColor || "#0d9488"
  );
  const [promoHighlightLabel, setPromoHighlightLabel] = useState<string>(
    product.promoHighlightLabel || "Featured Deal"
  );

  // Media & Videos
  const [coverImage, setCoverImage] = useState(product.coverImage);
  const [videoUrl, setVideoUrl] = useState(product.videoUrl || "");
  const [model3dUrl, setModel3dUrl] = useState(product.model3dUrl || "");
  const [mediaGallery, setMediaGallery] = useState<UnifiedMediaItem[]>(product.mediaGallery || []);
  const [videos, setVideos] = useState<NonNullable<UnifiedProduct["videos"]>>(product.videos || []);

  // Variants
  const [variants, setVariants] = useState<UnifiedProductVariant[]>(product.variants || []);

  // Selling, Gifts & Add-Ons
  const [giftEnabled, setGiftEnabled] = useState(Boolean(product.giftOffer?.enabled));
  const [giftTitle, setGiftTitle] = useState(product.giftOffer?.title || "Complimentary Gift Included");
  const [giftItemName, setGiftItemName] = useState(product.giftOffer?.giftItemName || "");
  const [giftDesc, setGiftDesc] = useState(product.giftOffer?.description || "");
  const [giftFreeWrap, setGiftFreeWrap] = useState(product.giftOffer?.freeGiftWrap ?? true);
  const [addOns, setAddOns] = useState<UnifiedProductAddOn[]>(product.compatibleAddOns || []);

  // Pricing, Location Pricing, Wholesale, Bundles, Vouchers
  const [price, setPrice] = useState(product.price);
  const [comparePrice, setComparePrice] = useState(product.comparePrice || Math.round(product.price * 1.25));
  const [shippingCostUsd, setShippingCostUsd] = useState(product.shippingCostUsd ?? 12);
  const [locationPrices, setLocationPrices] = useState<ProductLocationPriceRule[]>(
    product.locationPrices || []
  );
  const [newZoneRuleKey, setNewZoneRuleKey] = useState(locationZones[0]?.zoneKey || "colombo-metro");
  const [newZoneRulePrice, setNewZoneRulePrice] = useState(product.price);
  const [newZoneRuleShipping, setNewZoneRuleShipping] = useState(locationZones[0]?.shippingFeeUsd ?? 5);
  const [newZoneRuleDays, setNewZoneRuleDays] = useState(locationZones[0]?.estimatedDays ?? 2);

  // Global Location Zone Manager states
  const [zoneManagerOpen, setZoneManagerOpen] = useState(false);
  const [zoneFormName, setZoneFormName] = useState("");
  const [zoneFormCountry, setZoneFormCountry] = useState("Sri Lanka");
  const [zoneFormRegion, setZoneFormRegion] = useState("");
  const [zoneFormCities, setZoneFormCities] = useState("");
  const [zoneFormPostal, setZoneFormPostal] = useState("");
  const [zoneFormMultiplier, setZoneFormMultiplier] = useState(1.0);
  const [zoneFormShipping, setZoneFormShipping] = useState(10);
  const [zoneFormDays, setZoneFormDays] = useState(3);

  const [wholesaleEnabled, setWholesaleEnabled] = useState(product.wholesale?.enabled ?? false);
  const [wholesaleMoq, setWholesaleMoq] = useState(product.wholesale?.moq || 4);
  const [wholesaleTiers, setWholesaleTiers] = useState<WholesaleTier[]>(
    product.wholesale?.tiers || [
      { minQty: 4, maxQty: 9, unitPrice: Math.round(product.price * 0.85), leadTimeDays: 7 },
      { minQty: 10, maxQty: undefined, unitPrice: Math.round(product.price * 0.75), leadTimeDays: 14 },
    ]
  );

  const [bundleEnabled, setBundleEnabled] = useState(product.bundleOffer?.enabled ?? false);
  const [bundleTitle, setBundleTitle] = useState(product.bundleOffer?.title || `${product.title} Suite`);
  const [bundleBadgeText, setBundleBadgeText] = useState(product.bundleOffer?.badgeText || "Bundle Deal");
  const [bundleCondDesc, setBundleCondDesc] = useState(
    product.bundleOffer?.conditionDescription || "Save when you buy these items together."
  );
  const [bundlePrice, setBundlePrice] = useState(
    product.bundleOffer?.bundlePrice || Math.round(product.price * 1.4)
  );
  const [originalBundlePrice, setOriginalBundlePrice] = useState(
    product.bundleOffer?.originalBundlePrice || Math.round(product.price * 1.8)
  );
  const [bundleItemsStr, setBundleItemsStr] = useState(
    (product.bundleOffer?.includedItems || [product.title, "Matching Side Item"]).join("\n")
  );
  const [vouchers, setVouchers] = useState<UnifiedProductVoucher[]>(product.vouchers || []);

  // Fulfilment
  const [stock, setStock] = useState(product.stock);
  const [lowStockThreshold, setLowStockThreshold] = useState(product.lowStockThreshold || 3);
  const [deliveryDays, setDeliveryDays] = useState(product.deliveryDays || 3);
  const [handlingTimeDays, setHandlingTimeDays] = useState(product.handlingTimeDays || 1);
  const [freeDeliveryThresholdUsd, setFreeDeliveryThresholdUsd] = useState(
    product.freeDeliveryThresholdUsd || 100
  );
  const [doorwayAccessMin, setDoorwayAccessMin] = useState(
    product.packageSpecs?.doorwayAccessMin || "Standard Doorway Clears"
  );
  const [whiteGloveAvailable, setWhiteGloveAvailable] = useState(product.whiteGloveAvailable);
  const [roomOfChoiceAvailable, setRoomOfChoiceAvailable] = useState(product.roomOfChoiceAvailable);

  // Trust & FAQs
  const [warrantyYears, setWarrantyYears] = useState(product.warrantyYears || 10);
  const [warrantySummary, setWarrantySummary] = useState(product.warrantySummary);
  const [returnPolicyDays, setReturnPolicyDays] = useState(product.returnPolicyDays || 30);
  const [returnPolicyDetails, setReturnPolicyDetails] = useState(product.returnPolicyDetails || "");
  const [faqs, setFaqs] = useState(product.faqs || []);

  // Merchandising: Manual Product Linking + Keywords
  const [keywords, setKeywords] = useState<string[]>(product.keywords || product.seo?.keywords || []);
  const [newKeywordInput, setNewKeywordInput] = useState("");
  const [relatedProductIds, setRelatedProductIds] = useState<string[]>(product.relatedProductIds || []);
  const [similarProductIds, setSimilarProductIds] = useState<string[]>(product.similarProductIds || []);
  const [fbtProductIds, setFbtProductIds] = useState<string[]>(
    product.frequentlyBoughtTogetherIds || []
  );
  const [linkSearchQuery, setLinkSearchQuery] = useState("");
  const [linkCandidates, setLinkCandidates] = useState<LinkableProductCandidate[]>([]);
  const [searchingLinks, setSearchingLinks] = useState(false);

  const loadFromProduct = useCallback((p: UnifiedProduct, createFlag: boolean) => {
    setIsCreateMode(createFlag);
    setConfirmDeleteProduct(false);
    setCustomId(createFlag ? `item-${Date.now().toString(36)}` : p.id);
    setTitle(createFlag ? "" : p.title);
    setSubtitle(createFlag ? "" : p.subtitle || "");
    setSlug(createFlag ? "" : p.slug);
    setSku(createFlag ? `SKU-${Date.now().toString(36).toUpperCase()}` : p.sku);
    setBrand(p.brand || "Perry Matilda");
    setCollection(createFlag ? "" : p.collection || "");
    setCategory(p.category || "Furniture & Living");
    setRoom(p.room || "Living Room");
    setShortDesc(createFlag ? "" : p.shortDescription);
    setDesc(createFlag ? "" : p.description);
    setMaterialsStr(createFlag ? "Solid Timber, Steel" : p.materials.join(", "));
    setBoughtCountLabel(createFlag ? "50+ bought in past month" : p.boughtCountLabel || "");
    setIsBestSeller(Boolean(p.isBestSeller));
    setIsSuperSale(Boolean(p.isSuperSale));
    setWidth(p.dimensions.width);
    setDepth(p.dimensions.depth);
    setHeight(p.dimensions.height);
    setUnit(p.dimensions.unit);
    setWeightKg(p.weightKg || 15);
    setWhatIncludedStr(createFlag ? "Main product\nUser guide" : p.whatIncluded.join("\n"));
    setCareInstructionsStr(p.careInstructions.join("\n"));
    setSustainabilityStr((p.sustainabilityFeatures || []).join("\n"));
    setCompatEnabled(Boolean(p.compatibilityNotice));
    setCompatTitle(p.compatibilityNotice?.title || "Compatibility note");
    setCompatMessage(p.compatibilityNotice?.message || "");
    setItemDetailsRows(createFlag ? [] : recordToRows(p.itemDetails));
    setMeasurementsRows(createFlag ? [] : recordToRows(p.measurements));
    setAdditionalRows(createFlag ? [] : recordToRows(p.additionalDetails));
    setSeoTitle(createFlag ? "" : p.seo?.title || "");
    setSeoDesc(createFlag ? "" : p.seo?.description || "");
    setStatus("published");
    setSectionOrder(p.sectionOrder || DEFAULT_SECTION_ORDER);
    setHiddenSections(p.hiddenSections || []);
    setPrimaryAction(p.primaryAction || "ADD_TO_BAG");
    setSecondaryAction(p.secondaryAction);
    setAllowDirectCheckout(createFlag ? true : canProductDirectCheckout(p));
    setIsPromotionalHighlight(createFlag ? false : Boolean(p.isPromotionalHighlight));
    setPromoHighlightColor(p.promoHighlightColor || "#0d9488");
    setPromoHighlightLabel(p.promoHighlightLabel || "Featured Deal");
    setCoverImage(p.coverImage);
    setVideoUrl(p.videoUrl || "");
    setModel3dUrl(p.model3dUrl || "");
    setMediaGallery(createFlag ? [{ id: `m-${Date.now()}`, type: "photo", url: p.coverImage, altText: "Main view" }] : p.mediaGallery);
    setVideos(createFlag ? [] : p.videos || []);
    setVariants(
      createFlag
        ? [
            {
              id: `var-${Date.now()}`,
              sku: `SKU-${Date.now().toString(36).toUpperCase()}-1`,
              name: "Standard Edition",
              colorName: "Standard",
              colorHex: "#0e4b5d",
              price: 99,
              comparePrice: 129,
              stock: 20,
              leadTimeDays: 3,
              image: p.coverImage,
              isAvailable: true,
            },
          ]
        : p.variants
    );
    setGiftEnabled(Boolean(p.giftOffer?.enabled));
    setGiftTitle(p.giftOffer?.title || "Complimentary Gift Included");
    setGiftItemName(p.giftOffer?.giftItemName || "");
    setGiftDesc(p.giftOffer?.description || "");
    setGiftFreeWrap(p.giftOffer?.freeGiftWrap ?? true);
    setAddOns(createFlag ? [] : p.compatibleAddOns || []);
    setPrice(createFlag ? 99 : p.price);
    setComparePrice(createFlag ? 129 : p.comparePrice || Math.round(p.price * 1.25));
    setShippingCostUsd(p.shippingCostUsd ?? 12);
    setLocationPrices(createFlag ? [] : p.locationPrices || []);
    setWholesaleEnabled(p.wholesale?.enabled ?? false);
    setWholesaleMoq(p.wholesale?.moq || 4);
    setWholesaleTiers(p.wholesale?.tiers || []);
    setBundleEnabled(createFlag ? false : Boolean(p.bundleOffer?.enabled));
    setBundleTitle(createFlag ? "Complete Bundle" : p.bundleOffer?.title || `${p.title} Suite`);
    setBundleBadgeText(p.bundleOffer?.badgeText || "Bundle Deal");
    setBundleCondDesc(p.bundleOffer?.conditionDescription || "Save when bought together.");
    setBundlePrice(p.bundleOffer?.bundlePrice || Math.round(p.price * 1.4));
    setOriginalBundlePrice(p.bundleOffer?.originalBundlePrice || Math.round(p.price * 1.8));
    setBundleItemsStr((p.bundleOffer?.includedItems || [p.title || "Main Product"]).join("\n"));
    setVouchers(createFlag ? [] : p.vouchers || []);
    setStock(p.stock);
    setLowStockThreshold(p.lowStockThreshold || 3);
    setDeliveryDays(p.deliveryDays || 3);
    setHandlingTimeDays(p.handlingTimeDays || 1);
    setFreeDeliveryThresholdUsd(p.freeDeliveryThresholdUsd || 100);
    setDoorwayAccessMin(p.packageSpecs?.doorwayAccessMin || "Standard Doorway");
    setWhiteGloveAvailable(p.whiteGloveAvailable);
    setRoomOfChoiceAvailable(p.roomOfChoiceAvailable);
    setWarrantyYears(p.warrantyYears || 5);
    setWarrantySummary(p.warrantySummary || "");
    setReturnPolicyDays(p.returnPolicyDays || 30);
    setReturnPolicyDetails(p.returnPolicyDetails || "");
    setFaqs(createFlag ? [] : p.faqs || []);
    setKeywords(createFlag ? [] : p.keywords || p.seo?.keywords || []);
    setRelatedProductIds(createFlag ? [] : p.relatedProductIds || []);
    setSimilarProductIds(createFlag ? [] : p.similarProductIds || []);
    setFbtProductIds(createFlag ? [] : p.frequentlyBoughtTogetherIds || []);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    setActiveTab(initialTab);
    loadFromProduct(product, initialCreateMode);
  }, [isOpen, product, initialCreateMode, initialTab, loadFromProduct]);

  const loadPromoCards = useCallback(async () => {
    try {
      const res = await authFetch("/api/v1/commerce/promo-cards?activeOnly=false");
      if (res.ok) {
        const raw = (await res.json()).data;
        if (Array.isArray(raw)) {
          setAllPromoCards(raw.map((c: Partial<PromoOfferItem>, idx: number) => normalizePromoOfferItem(c, idx)));
        }
      }
    } catch {
      // ignore
    }
  }, []);

  const searchLinkableProducts = useCallback(
    async (queryText: string) => {
      setSearchingLinks(true);
      try {
        const res = await fetch(
          `/api/v1/products/search/linkable?q=${encodeURIComponent(queryText)}&excludeId=${encodeURIComponent(customId)}`
        );
        if (res.ok) {
          const json = (await res.json()) as { data?: LinkableProductCandidate[] };
          if (Array.isArray(json.data)) {
            setLinkCandidates(json.data);
            return;
          }
        }
      } catch {
        // local fallback below
      } finally {
        setSearchingLinks(false);
      }

      const localPool = listAllUnifiedProducts(furnitureCatalog, designProducts)
        .filter((p) => p.id !== customId)
        .filter((p) => {
          if (!queryText.trim()) return true;
          const q = queryText.toLowerCase();
          return (
            p.title.toLowerCase().includes(q) ||
            p.sku.toLowerCase().includes(q) ||
            p.category.toLowerCase().includes(q) ||
            (p.keywords || []).some((k) => k.toLowerCase().includes(q))
          );
        })
        .slice(0, 24)
        .map((p) => ({
          id: p.id,
          title: p.title,
          sku: p.sku,
          category: p.category,
          brand: p.brand,
          price: p.price,
          coverImage: p.coverImage,
        }));
      setLinkCandidates(localPool);
    },
    [customId, furnitureCatalog, designProducts]
  );

  useEffect(() => {
    if (!isOpen) return;
    void loadPromoCards();
    const handleSync = () => void loadPromoCards();
    window.addEventListener(PROMO_CARDS_UPDATED_EVENT, handleSync);
    return () => window.removeEventListener(PROMO_CARDS_UPDATED_EVENT, handleSync);
  }, [isOpen, loadPromoCards]);

  useEffect(() => {
    if (isOpen && activeTab === "merchandising") {
      void searchLinkableProducts(linkSearchQuery);
    }
  }, [isOpen, activeTab, linkSearchQuery, searchLinkableProducts]);

  const allLocalCatalog = useMemo(
    () => listAllUnifiedProducts(furnitureCatalog, designProducts),
    [furnitureCatalog, designProducts]
  );

  const resolveTitleById = (id: string) =>
    allLocalCatalog.find((p) => p.id === id)?.title ||
    linkCandidates.find((c) => c.id === id)?.title ||
    id;

  if (!isOpen) return null;

  const productPromoCards = allPromoCards.filter((card) => {
    const prodMatch = card.eligibleProductIds?.some(
      (pid) => String(pid).toLowerCase() === String(customId).toLowerCase()
    );
    const catLower = (category || "").toLowerCase();
    const catMatch =
      Boolean(catLower) && card.eligibleItemCategories?.some((c) => c.toLowerCase() === catLower);
    return Boolean(prodMatch || catMatch);
  });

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

  const buildUnifiedPayload = (): UnifiedProduct => {
    const cleanTitle = title.trim() || "Untitled Product";
    const cleanId = (
      customId ||
      cleanTitle.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-|-$/g, "") ||
      `item-${Date.now().toString(36)}`
    ).trim();

    return {
      ...DEMO_1_FURNITURE_3D,
      ...product,
      id: cleanId,
      slug: slug.trim() || cleanId,
      sku: sku.trim() || `SKU-${cleanId.toUpperCase()}`,
      title: cleanTitle,
      subtitle: subtitle.trim() || undefined,
      brand: brand.trim() || "Perry Matilda",
      collection: collection.trim() || undefined,
      category: category.trim() || "Furniture",
      room: room.trim() || undefined,
      shortDescription: shortDesc.trim(),
      description: desc.trim() || shortDesc.trim(),
      materials: materialsStr
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      boughtCountLabel: boughtCountLabel.trim() || undefined,
      isBestSeller,
      isSuperSale,
      dimensions: { width: Number(width), depth: Number(depth), height: Number(height), unit },
      weightKg: Number(weightKg),
      packageSpecs: {
        boxCount: product.packageSpecs?.boxCount || 1,
        dimensions: `${width} × ${depth} × ${height} ${unit}`,
        weight: `${weightKg} kg`,
        doorwayAccessMin,
      },
      whatIncluded: whatIncludedStr
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean),
      careInstructions: careInstructionsStr
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean),
      sustainabilityFeatures: sustainabilityStr
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean),
      compatibilityNotice:
        compatEnabled && compatMessage.trim()
          ? { title: compatTitle.trim() || "Check fit", message: compatMessage.trim(), severity: "info" }
          : undefined,
      itemDetails: rowsToRecord(itemDetailsRows),
      measurements: rowsToRecord(measurementsRows),
      additionalDetails: rowsToRecord(additionalRows),
      seo: { title: seoTitle, description: seoDesc, keywords },
      status,
      sectionOrder,
      hiddenSections,
      primaryAction: allowDirectCheckout
        ? primaryAction === "REQUEST_QUOTE" || primaryAction === "ADD_TO_QUOTE_CART"
          ? "ADD_TO_BAG"
          : primaryAction
        : "REQUEST_QUOTE",
      secondaryAction,
      allowDirectCheckout,
      allowQuoteRequest: true,
      isPromotionalHighlight,
      promoHighlightColor: isPromotionalHighlight ? promoHighlightColor : undefined,
      promoHighlightLabel: isPromotionalHighlight
        ? promoHighlightLabel.trim() || "Featured Deal"
        : undefined,
      coverImage: coverImage.trim() || product.coverImage,
      mediaGallery: mediaGallery.length > 0 ? mediaGallery : product.mediaGallery,
      videoUrl: videoUrl.trim() || undefined,
      videos,
      model3dUrl: model3dUrl.trim() || undefined,
      variants: variants.length > 0 ? variants : product.variants,
      compatibleAddOns: addOns,
      price: Number(price),
      comparePrice: Number(comparePrice) > Number(price) ? Number(comparePrice) : undefined,
      shippingCostUsd: Number(shippingCostUsd),
      locationPrices,
      vouchers,
      giftOffer: giftEnabled
        ? {
            enabled: true,
            title: giftTitle.trim() || "Complimentary Gift",
            giftItemName: giftItemName.trim() || "Bonus Gift",
            description: giftDesc.trim() || "Included free with your order",
            minQty: 1,
            freeGiftWrap: giftFreeWrap,
          }
        : undefined,
      stock: Number(stock),
      lowStockThreshold: Number(lowStockThreshold),
      deliveryDays: Number(deliveryDays),
      handlingTimeDays: Number(handlingTimeDays),
      freeDeliveryThresholdUsd: Number(freeDeliveryThresholdUsd),
      whiteGloveAvailable,
      roomOfChoiceAvailable,
      warrantyYears: Number(warrantyYears),
      warrantySummary,
      returnPolicyDays: Number(returnPolicyDays),
      returnPolicyDetails,
      faqs,
      keywords,
      relatedProductIds,
      similarProductIds,
      frequentlyBoughtTogetherIds: fbtProductIds,
      wholesale: {
        enabled: wholesaleEnabled,
        moq: wholesaleMoq,
        packSize: 2,
        samplePrice: Number(price),
        sampleLeadTimeDays: 4,
        tiers: wholesaleTiers,
      },
      bundleOffer: bundleEnabled
        ? {
            id: product.bundleOffer?.id || `bundle-${cleanId}`,
            title: bundleTitle,
            includedItems: bundleItemsStr
              .split("\n")
              .map((s) => s.trim())
              .filter(Boolean),
            bundlePrice: Number(bundlePrice),
            originalBundlePrice: Number(originalBundlePrice),
            conditionDescription: bundleCondDesc,
            badgeText: bundleBadgeText || "Bundle Deal",
            enabled: true,
          }
        : undefined,
    };
  };

  const handleSave = async () => {
    if (!title.trim()) {
      setSaveFeedback("Please enter a product title before saving.");
      setActiveTab("info");
      return;
    }

    setSaving(true);
    const payload = buildUnifiedPayload();

    try {
      const endpoint = isCreateMode
        ? "/api/v1/products/unified"
        : `/api/v1/products/unified/${encodeURIComponent(payload.id)}`;
      const method = isCreateMode ? "POST" : "PUT";

      const res = await authFetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const finalProd: UnifiedProduct =
        res.ok ? ((await res.json().catch(() => ({}))) as { data?: UnifiedProduct }).data || payload : payload;

      saveProductOverride(finalProd.id, finalProd);
      onProductUpdated?.(finalProd);
      await refreshCatalog();
      setIsCreateMode(false);
      setCustomId(finalProd.id);

      setSaveFeedback(
        res.ok
          ? "✓ Saved to database and updated across the store."
          : "Saved locally (sign in as Staff/Admin to sync to database)."
      );
      setTimeout(() => setSaveFeedback(""), 4500);
    } catch {
      saveProductOverride(payload.id, payload);
      onProductUpdated?.(payload);
      setSaveFeedback("Saved locally. Check connection to sync database.");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveLinksOnly = async () => {
    setSaving(true);
    try {
      const res = await authFetch(`/api/v1/products/${encodeURIComponent(customId)}/links`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          relatedProductIds,
          similarProductIds,
          frequentlyBoughtTogetherIds: fbtProductIds,
          keywords,
        }),
      });
      const updated = buildUnifiedPayload();
      saveProductOverride(customId, updated);
      onProductUpdated?.(updated);
      await refreshCatalog();
      setSaveFeedback(
        res.ok
          ? "✓ Product links & keywords saved to database."
          : "Product links saved locally."
      );
      setTimeout(() => setSaveFeedback(""), 3500);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteProduct = async () => {
    if (!confirmDeleteProduct) {
      setConfirmDeleteProduct(true);
      return;
    }
    setSaving(true);
    try {
      await authFetch(`/api/v1/products/unified/${encodeURIComponent(customId)}`, {
        method: "DELETE",
      });
      removeStoredProduct(customId);
      await refreshCatalog();
      onProductDeleted?.(customId);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleDeletePromoCard = async (card: PromoOfferItem) => {
    try {
      const res = await authFetch(`/api/v1/commerce/promo-cards/${encodeURIComponent(card.id)}`, {
        method: "DELETE",
      });
      if (res.ok) {
        window.dispatchEvent(new Event("innovista-api-cache-clear"));
        window.dispatchEvent(new CustomEvent(PROMO_CARDS_UPDATED_EVENT));
        setSaveFeedback(`Promo card "${card.code}" removed.`);
        void loadPromoCards();
      } else {
        setSaveFeedback("Sign in with Admin/Staff role to delete promo cards.");
      }
    } catch {
      setSaveFeedback("Network error deleting promo card.");
    }
  };

  const handleCreateGlobalZone = async () => {
    if (!zoneFormName.trim()) return;
    try {
      const res = await authFetch("/api/v1/commerce/location-zones", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: zoneFormName.trim(),
          country: zoneFormCountry.trim() || "Sri Lanka",
          region: zoneFormRegion.trim() || "Custom Region",
          cities: zoneFormCities.split(",").map((s) => s.trim()).filter(Boolean),
          postalPrefixes: zoneFormPostal.split(",").map((s) => s.trim()).filter(Boolean),
          priceMultiplier: Number(zoneFormMultiplier) || 1,
          shippingFeeUsd: Number(zoneFormShipping) || 0,
          estimatedDays: Number(zoneFormDays) || 3,
          isActive: true,
        }),
      });
      if (res.ok) {
        setZoneFormName("");
        setZoneFormCities("");
        setZoneFormPostal("");
        await refreshLocationZones();
        setSaveFeedback("✓ New location pricing zone created.");
      } else {
        setSaveFeedback("Sign in as Staff/Admin to manage global zones.");
      }
    } catch {
      setSaveFeedback("Could not reach server to create zone.");
    }
  };

  const handleDeleteGlobalZone = async (zone: LocationZone) => {
    try {
      const res = await authFetch(`/api/v1/commerce/location-zones/${encodeURIComponent(zone.id)}`, {
        method: "DELETE",
      });
      if (res.ok) {
        await refreshLocationZones();
        setSaveFeedback(`Deleted zone "${zone.name}".`);
      }
    } catch {
      // ignore
    }
  };

  const addLinkToList = (
    targetId: string,
    setter: React.Dispatch<React.SetStateAction<string[]>>
  ) => {
    setter((prev) => (prev.includes(targetId) ? prev : [...prev, targetId]));
  };

  const removeLinkFromList = (
    targetId: string,
    setter: React.Dispatch<React.SetStateAction<string[]>>
  ) => {
    setter((prev) => prev.filter((id) => id !== targetId));
  };

  const addKeyword = () => {
    const clean = newKeywordInput.trim();
    if (!clean) return;
    if (!keywords.some((k) => k.toLowerCase() === clean.toLowerCase())) {
      setKeywords((prev) => [...prev, clean]);
    }
    setNewKeywordInput("");
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-5"
    >
      <div className="relative w-full max-w-6xl h-[93vh] bg-white rounded-3xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden">
        {/* Top Bar */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex-wrap gap-2">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#0e4b5d] text-white flex items-center justify-center text-base">
              <FiSliders />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-black text-slate-900 m-0">
                {isCreateMode ? "Create New Product" : "Manage Product Details"}
              </h2>
              <span className="text-[11px] text-slate-500 font-mono">
                {isCreateMode ? `New ID: ${customId}` : `${title || product.title} (${customId})`}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {!isCreateMode ? (
              <>
                <button
                  type="button"
                  onClick={() => loadFromProduct(product, true)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#00A88F] hover:bg-[#0e4b5d] text-white text-xs font-bold cursor-pointer border-0"
                >
                  <FiPlus />
                  <span>New Product</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleDeleteProduct()}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer border ${
                    confirmDeleteProduct
                      ? "bg-rose-600 text-white border-rose-600"
                      : "bg-white text-rose-600 border-rose-200 hover:bg-rose-50"
                  }`}
                >
                  <FiTrash2 />
                  <span>{confirmDeleteProduct ? "Confirm Delete?" : "Delete"}</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => loadFromProduct(product, false)}
                className="px-3 py-1.5 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold cursor-pointer border-0"
              >
                Switch back to Edit
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-slate-500 hover:bg-slate-200 cursor-pointer border-0 bg-transparent"
              aria-label="Close modal"
            >
              <FiX className="text-lg" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1 px-4 py-2 bg-slate-100 border-b border-slate-200 overflow-x-auto no-scrollbar shrink-0 text-xs">
          {[
            { key: "info", label: "1. Info & Details" },
            { key: "layout", label: "2. Layout & Actions" },
            { key: "media", label: "3. Media & Videos" },
            { key: "variants", label: "4. Variants" },
            { key: "selling", label: "5. Gifts & Extras" },
            { key: "pricing", label: "6. Prices, Location & Bundles" },
            { key: "fulfilment", label: "7. Stock & Delivery" },
            { key: "trust", label: "8. Warranty & FAQs" },
            { key: "merchandising", label: "9. Link Products & Keywords" },
            { key: "publishing", label: "10. Publishing" },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key as ManagementTab)}
              className={`px-3 py-1.5 rounded-lg font-bold whitespace-nowrap transition-colors cursor-pointer shrink-0 border-0 ${
                activeTab === tab.key
                  ? "bg-white text-[#0e4b5d] shadow-xs"
                  : "bg-transparent text-slate-600 hover:text-slate-900"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-7 space-y-6 text-xs">
          {saveFeedback && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 font-bold flex items-center gap-2">
              <FiCheck className="text-emerald-700 text-base shrink-0" />
              <span>{saveFeedback}</span>
            </div>
          )}

          {/* TAB 1: INFO & DETAILS */}
          {activeTab === "info" && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="font-bold text-slate-700">Product Title *</label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Clear product name..."
                    className="w-full mt-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700">Subtitle</label>
                  <input
                    type="text"
                    value={subtitle}
                    onChange={(e) => setSubtitle(e.target.value)}
                    className="w-full mt-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700">URL Slug</label>
                  <input
                    type="text"
                    value={slug}
                    onChange={(e) => setSlug(e.target.value)}
                    className="w-full mt-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div>
                  <label className="font-bold text-slate-700">SKU</label>
                  <input
                    type="text"
                    value={sku}
                    onChange={(e) => setSku(e.target.value)}
                    className="w-full mt-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700">Brand</label>
                  <input
                    type="text"
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    className="w-full mt-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700">Category</label>
                  <input
                    type="text"
                    list="live-storefront-categories"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    placeholder="Select or type category..."
                    className="w-full mt-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                  <datalist id="live-storefront-categories">
                    {liveCategories.map((cat) => (
                      <option key={cat.CategoryID} value={cat.name} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="font-bold text-slate-700">Room</label>
                  <input
                    type="text"
                    value={room}
                    onChange={(e) => setRoom(e.target.value)}
                    className="w-full mt-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700">Bought Count Label</label>
                  <input
                    type="text"
                    value={boughtCountLabel}
                    onChange={(e) => setBoughtCountLabel(e.target.value)}
                    placeholder="200+ bought in past month"
                    className="w-full mt-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>

              <div className="flex items-center gap-5 pt-1">
                <label className="flex items-center gap-2 font-bold text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isBestSeller}
                    onChange={(e) => setIsBestSeller(e.target.checked)}
                    className="accent-[#0e4b5d]"
                  />
                  <span>Mark as #1 Best Seller</span>
                </label>
                <label className="flex items-center gap-2 font-bold text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isSuperSale}
                    onChange={(e) => setIsSuperSale(e.target.checked)}
                    className="accent-[#0e4b5d]"
                  />
                  <span>Feature on Deals / Super Sale</span>
                </label>
              </div>

              <div>
                <label className="font-bold text-slate-700">Short Summary</label>
                <input
                  type="text"
                  value={shortDesc}
                  onChange={(e) => setShortDesc(e.target.value)}
                  className="w-full mt-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700">Full Description</label>
                <textarea
                  rows={3}
                  value={desc}
                  onChange={(e) => setDesc(e.target.value)}
                  className="w-full mt-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700">Materials (comma-separated)</label>
                <input
                  type="text"
                  value={materialsStr}
                  onChange={(e) => setMaterialsStr(e.target.value)}
                  className="w-full mt-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div>
                  <label className="font-bold text-slate-700">Width</label>
                  <input
                    type="number"
                    value={width}
                    onChange={(e) => setWidth(Number(e.target.value))}
                    className="w-full mt-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700">Depth</label>
                  <input
                    type="number"
                    value={depth}
                    onChange={(e) => setDepth(Number(e.target.value))}
                    className="w-full mt-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700">Height</label>
                  <input
                    type="number"
                    value={height}
                    onChange={(e) => setHeight(Number(e.target.value))}
                    className="w-full mt-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700">Unit</label>
                  <select
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    className="w-full mt-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                  >
                    <option value="mm">mm</option>
                    <option value="cm">cm</option>
                    <option value="inches">inches</option>
                  </select>
                </div>
                <div>
                  <label className="font-bold text-slate-700">Weight (kg)</label>
                  <input
                    type="number"
                    value={weightKg}
                    onChange={(e) => setWeightKg(Number(e.target.value))}
                    className="w-full mt-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="font-bold text-slate-700">What&apos;s in the box (1 per line)</label>
                  <textarea
                    rows={3}
                    value={whatIncludedStr}
                    onChange={(e) => setWhatIncludedStr(e.target.value)}
                    className="w-full mt-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700">Care Instructions (1 per line)</label>
                  <textarea
                    rows={3}
                    value={careInstructionsStr}
                    onChange={(e) => setCareInstructionsStr(e.target.value)}
                    className="w-full mt-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700">Eco Features (1 per line)</label>
                  <textarea
                    rows={3}
                    value={sustainabilityStr}
                    onChange={(e) => setSustainabilityStr(e.target.value)}
                    placeholder="FSC certified wood&#10;Low-VOC water finish"
                    className="w-full mt-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>

              {/* Compatibility Box */}
              <div className="p-3.5 rounded-xl bg-amber-50/60 border border-amber-200 space-y-2">
                <label className="flex items-center gap-2 font-bold text-slate-900 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={compatEnabled}
                    onChange={(e) => setCompatEnabled(e.target.checked)}
                    className="accent-[#0e4b5d]"
                  />
                  <span>Show Compatibility / Fitting Note Box</span>
                </label>
                {compatEnabled && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={compatTitle}
                      onChange={(e) => setCompatTitle(e.target.value)}
                      placeholder="Notice title"
                      className="px-3 py-1.5 bg-white border border-amber-300 rounded-lg"
                    />
                    <input
                      type="text"
                      value={compatMessage}
                      onChange={(e) => setCompatMessage(e.target.value)}
                      placeholder="e.g. Fits doorways wider than 750 mm"
                      className="px-3 py-1.5 bg-white border border-amber-300 rounded-lg"
                    />
                  </div>
                )}
              </div>

              {/* Accordion Specs Editors: Item Details / Measurements / Additional */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {[
                  { title: "Item Details Rows", rows: itemDetailsRows, setter: setItemDetailsRows },
                  { title: "Measurements Rows", rows: measurementsRows, setter: setMeasurementsRows },
                  { title: "Additional Details Rows", rows: additionalRows, setter: setAdditionalRows },
                ].map((group) => (
                  <div
                    key={group.title}
                    className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-800">{group.title}</span>
                      <button
                        type="button"
                        onClick={() => group.setter((prev) => [...prev, { key: "", value: "" }])}
                        className="px-2 py-0.5 rounded bg-[#0e4b5d] text-white text-[11px] font-bold cursor-pointer border-0"
                      >
                        + Row
                      </button>
                    </div>
                    {group.rows.map((r, i) => (
                      <div key={i} className="flex items-center gap-1">
                        <input
                          type="text"
                          value={r.key}
                          placeholder="Label"
                          onChange={(e) => {
                            const v = e.target.value;
                            group.setter((prev) => prev.map((x, idx) => (idx === i ? { ...x, key: v } : x)));
                          }}
                          className="w-2/5 px-2 py-1 bg-white border border-slate-200 rounded"
                        />
                        <input
                          type="text"
                          value={r.value}
                          placeholder="Value"
                          onChange={(e) => {
                            const v = e.target.value;
                            group.setter((prev) => prev.map((x, idx) => (idx === i ? { ...x, value: v } : x)));
                          }}
                          className="flex-1 px-2 py-1 bg-white border border-slate-200 rounded"
                        />
                        <button
                          type="button"
                          onClick={() => group.setter((prev) => prev.filter((_, idx) => idx !== i))}
                          className="p-1 text-rose-600 cursor-pointer border-0 bg-transparent"
                        >
                          <FiTrash2 />
                        </button>
                      </div>
                    ))}
                  </div>
                ))}
              </div>

              {/* SEO */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div>
                  <label className="font-bold text-slate-700">SEO Title</label>
                  <input
                    type="text"
                    value={seoTitle}
                    onChange={(e) => setSeoTitle(e.target.value)}
                    className="w-full mt-1 px-3 py-1.5 bg-white border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700">SEO Description</label>
                  <input
                    type="text"
                    value={seoDesc}
                    onChange={(e) => setSeoDesc(e.target.value)}
                    className="w-full mt-1 px-3 py-1.5 bg-white border border-slate-200 rounded-lg"
                  />
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: LAYOUT & ACTIONS */}
          {activeTab === "layout" && (
            <div className="space-y-4">
              {/* Direct Checkout vs Quotation Permission */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-slate-900 text-xs sm:text-sm">
                      Checkout &amp; Quotation Permission
                    </div>
                    <p className="text-[11px] text-slate-600 m-0">
                      Every product can always be added to Request for Quotation. Only allowed items can directly checkout.
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded-md bg-teal-50 border border-teal-200 text-[#0e4b5d] text-[11px] font-bold shrink-0">
                    Request for Quotation: Always Enabled
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setAllowDirectCheckout(true);
                      if (primaryAction === "REQUEST_QUOTE" || primaryAction === "ADD_TO_QUOTE_CART") {
                        setPrimaryAction("ADD_TO_BAG");
                      }
                    }}
                    className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${
                      allowDirectCheckout
                        ? "bg-emerald-50 border-emerald-500 text-emerald-950 ring-1 ring-emerald-500"
                        : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <div className="font-bold text-xs">Direct Checkout + Request Quote</div>
                    <div className="text-[11px] text-slate-600 mt-0.5">
                      Customers can add to cart &amp; checkout directly, or request a quote.
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAllowDirectCheckout(false);
                      setPrimaryAction("REQUEST_QUOTE");
                    }}
                    className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${
                      !allowDirectCheckout
                        ? "bg-amber-50 border-amber-500 text-amber-950 ring-1 ring-amber-500"
                        : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <div className="font-bold text-xs">Request for Quotation Only</div>
                    <div className="text-[11px] text-slate-600 mt-0.5">
                      Direct checkout &amp; Add to Cart are disabled; customers request a quote.
                    </div>
                  </button>
                </div>
              </div>

              {/* Manual & Campaign Promotional Highlight */}
              {(() => {
                const activeCampaignHighlight = resolveProductPromoHighlight(
                  customId,
                  { isPromotionalHighlight: false },
                  campaigns
                );
                return (
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <div className="font-bold text-slate-900 text-xs sm:text-sm">
                          Promotional Item Highlight &amp; Color
                        </div>
                        <p className="text-[11px] text-slate-600 m-0">
                          Highlight this product manually, or link it to a promotional campaign in Admin Commerce.
                        </p>
                      </div>
                      <label className="inline-flex items-center gap-2 font-bold text-xs text-slate-900 cursor-pointer shrink-0">
                        <input
                          type="checkbox"
                          checked={isPromotionalHighlight}
                          onChange={(e) => setIsPromotionalHighlight(e.target.checked)}
                          className="w-4 h-4 accent-[#0e4b5d]"
                        />
                        <span>Highlight Manually</span>
                      </label>
                    </div>

                    {activeCampaignHighlight && (
                      <div
                        className="p-2.5 rounded-lg border flex items-center justify-between gap-2 text-xs"
                        style={{
                          backgroundColor: hexToRgba(activeCampaignHighlight.color, 0.1),
                          borderColor: activeCampaignHighlight.color,
                        }}
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className="w-3.5 h-3.5 rounded-full border border-white shrink-0"
                            style={{ backgroundColor: activeCampaignHighlight.color }}
                          />
                          <span className="font-semibold text-slate-900">
                            Linked to Active Campaign: <strong>{activeCampaignHighlight.campaignName}</strong>
                          </span>
                        </div>
                        <span
                          className="px-2 py-0.5 rounded text-[10px] font-bold uppercase"
                          style={{
                            backgroundColor: activeCampaignHighlight.color,
                            color: getContrastTextColor(activeCampaignHighlight.color),
                          }}
                        >
                          {activeCampaignHighlight.label}
                        </span>
                      </div>
                    )}

                    {isPromotionalHighlight && (
                      <div className="space-y-3 pt-1">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="font-bold text-slate-700 text-xs block mb-1">
                              Manual Highlight Label
                            </label>
                            <input
                              type="text"
                              value={promoHighlightLabel}
                              onChange={(e) => setPromoHighlightLabel(e.target.value)}
                              placeholder="e.g. Showroom Spotlight"
                              className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs"
                            />
                          </div>
                          <div>
                            <label className="font-bold text-slate-700 text-xs block mb-1">
                              Highlight Color
                            </label>
                            <div className="flex items-center gap-2">
                              <input
                                type="color"
                                value={promoHighlightColor}
                                onChange={(e) => setPromoHighlightColor(e.target.value)}
                                className="w-9 h-8 rounded border border-slate-300 cursor-pointer bg-white"
                              />
                              <span className="font-mono text-xs text-slate-700 font-semibold">
                                {promoHighlightColor.toUpperCase()}
                              </span>
                              <span
                                className="px-2 py-0.5 rounded text-[10px] font-bold uppercase"
                                style={{
                                  backgroundColor: promoHighlightColor,
                                  color: getContrastTextColor(promoHighlightColor),
                                }}
                              >
                                {promoHighlightLabel || "Featured Deal"}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          {CAMPAIGN_HIGHLIGHT_COLOR_PRESETS.map((preset) => (
                            <button
                              key={preset.hex}
                              type="button"
                              onClick={() => setPromoHighlightColor(preset.hex)}
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-[11px] font-semibold cursor-pointer ${
                                promoHighlightColor.toLowerCase() === preset.hex.toLowerCase()
                                  ? "border-slate-900 bg-slate-900 text-white"
                                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                              }`}
                            >
                              <span
                                className="w-2.5 h-2.5 rounded-full"
                                style={{ backgroundColor: preset.hex }}
                              />
                              <span>{preset.label}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="font-bold text-slate-700">Primary Buying Action</label>
                  <select
                    value={allowDirectCheckout ? primaryAction : "REQUEST_QUOTE"}
                    disabled={!allowDirectCheckout}
                    onChange={(e) => setPrimaryAction(e.target.value as SellingActionType)}
                    className="w-full mt-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold disabled:opacity-60"
                  >
                    <option value="ADD_TO_BAG">Add to Cart</option>
                    <option value="BUY_NOW">Buy Now</option>
                    <option value="REQUEST_QUOTE">Request Quote</option>
                    <option value="ADD_TO_QUOTE_CART">Add to Quote Cart</option>
                    <option value="ORDER_SAMPLE">Order Sample</option>
                    <option value="PREORDER">Pre-Order</option>
                  </select>
                </div>
                <div>
                  <label className="font-bold text-slate-700">Secondary Action</label>
                  <select
                    value={secondaryAction || ""}
                    onChange={(e) => setSecondaryAction((e.target.value as SecondaryActionType) || undefined)}
                    className="w-full mt-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                  >
                    <option value="">None</option>
                    <option value="REQUEST_QUOTE">Request Quote</option>
                    <option value="DOWNLOAD_SPEC">Download Spec Sheet</option>
                    <option value="SHARE">Share</option>
                  </select>
                </div>
              </div>

              <div className="space-y-2">
                <span className="font-bold text-slate-700 block">Page Section Order</span>
                {sectionOrder.map((sec, idx) => {
                  const isHidden = hiddenSections.includes(sec);
                  return (
                    <div
                      key={sec}
                      className={`flex items-center justify-between p-3 rounded-xl border ${
                        isHidden ? "bg-slate-100 opacity-60 border-slate-200" : "bg-white border-slate-200"
                      }`}
                    >
                      <span className="font-bold text-slate-900 capitalize">{sec.replace(/_/g, " ")}</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => moveSection(idx, "up")}
                          disabled={idx === 0}
                          className="p-1.5 rounded bg-slate-100 cursor-pointer border-0"
                        >
                          <FiArrowUp />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveSection(idx, "down")}
                          disabled={idx === sectionOrder.length - 1}
                          className="p-1.5 rounded bg-slate-100 cursor-pointer border-0"
                        >
                          <FiArrowDown />
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleHideSection(sec)}
                          className={`px-2.5 py-1 rounded font-bold cursor-pointer border-0 ${
                            isHidden ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-700"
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
          )}

          {/* TAB 3: MEDIA & VIDEOS */}
          {activeTab === "media" && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="font-bold text-slate-700">Cover Image URL</label>
                  <input
                    type="text"
                    value={coverImage}
                    onChange={(e) => setCoverImage(e.target.value)}
                    className="w-full mt-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700">Main Video URL</label>
                  <input
                    type="text"
                    value={videoUrl}
                    onChange={(e) => setVideoUrl(e.target.value)}
                    className="w-full mt-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700">3D Model Key</label>
                  <input
                    type="text"
                    value={model3dUrl}
                    onChange={(e) => setModel3dUrl(e.target.value)}
                    className="w-full mt-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono"
                  />
                </div>
              </div>

              {/* Gallery Photos CRUD */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900">Gallery Photos ({mediaGallery.length})</span>
                  <button
                    type="button"
                    onClick={() =>
                      setMediaGallery((prev) => [
                        ...prev,
                        { id: `med-${Date.now()}`, type: "photo", url: coverImage, altText: title },
                      ])
                    }
                    className="px-3 py-1 rounded-lg bg-[#0e4b5d] text-white font-bold cursor-pointer border-0"
                  >
                    + Add Photo
                  </button>
                </div>
                {mediaGallery.map((m, idx) => (
                  <div key={m.id || idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center bg-white p-2 rounded-lg border border-slate-200">
                    <img src={m.url} alt="" className="w-10 h-10 rounded object-cover sm:col-span-1 border border-slate-200" />
                    <input
                      type="text"
                      value={m.url}
                      placeholder="Image URL"
                      onChange={(e) => {
                        const v = e.target.value;
                        setMediaGallery((prev) => prev.map((x, i) => (i === idx ? { ...x, url: v } : x)));
                      }}
                      className="sm:col-span-6 px-2 py-1.5 bg-slate-50 border border-slate-200 rounded"
                    />
                    <input
                      type="text"
                      value={m.caption || ""}
                      placeholder="Caption"
                      onChange={(e) => {
                        const v = e.target.value;
                        setMediaGallery((prev) => prev.map((x, i) => (i === idx ? { ...x, caption: v } : x)));
                      }}
                      className="sm:col-span-4 px-2 py-1.5 bg-slate-50 border border-slate-200 rounded"
                    />
                    <button
                      type="button"
                      onClick={() => setMediaGallery((prev) => prev.filter((_, i) => i !== idx))}
                      className="p-1.5 text-rose-600 cursor-pointer border-0 bg-transparent justify-self-end"
                    >
                      <FiTrash2 />
                    </button>
                  </div>
                ))}
              </div>

              {/* Videos Section CRUD */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900">Product Showcase Videos ({videos.length})</span>
                  <button
                    type="button"
                    onClick={() =>
                      setVideos((prev) => [
                        ...prev,
                        {
                          id: `vid-${Date.now()}`,
                          title: `${title || "Product"} Video`,
                          url: videoUrl || "/assets/homeslider/showcase-architectural.mp4",
                          thumbnailUrl: coverImage,
                          duration: "0:45",
                        },
                      ])
                    }
                    className="px-3 py-1 rounded-lg bg-[#0e4b5d] text-white font-bold cursor-pointer border-0"
                  >
                    + Add Video
                  </button>
                </div>
                {videos.map((v, idx) => (
                  <div key={v.id || idx} className="grid grid-cols-1 sm:grid-cols-4 gap-2 bg-white p-2.5 rounded-lg border border-slate-200 items-center">
                    <input
                      type="text"
                      value={v.title}
                      placeholder="Video title"
                      onChange={(e) => {
                        const val = e.target.value;
                        setVideos((prev) => prev.map((x, i) => (i === idx ? { ...x, title: val } : x)));
                      }}
                      className="px-2 py-1.5 bg-slate-50 border border-slate-200 rounded"
                    />
                    <input
                      type="text"
                      value={v.url}
                      placeholder="MP4 Video URL"
                      onChange={(e) => {
                        const val = e.target.value;
                        setVideos((prev) => prev.map((x, i) => (i === idx ? { ...x, url: val } : x)));
                      }}
                      className="px-2 py-1.5 bg-slate-50 border border-slate-200 rounded font-mono"
                    />
                    <input
                      type="text"
                      value={v.thumbnailUrl}
                      placeholder="Thumbnail image URL"
                      onChange={(e) => {
                        const val = e.target.value;
                        setVideos((prev) => prev.map((x, i) => (i === idx ? { ...x, thumbnailUrl: val } : x)));
                      }}
                      className="px-2 py-1.5 bg-slate-50 border border-slate-200 rounded"
                    />
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={v.duration || ""}
                        placeholder="0:45"
                        onChange={(e) => {
                          const val = e.target.value;
                          setVideos((prev) => prev.map((x, i) => (i === idx ? { ...x, duration: val } : x)));
                        }}
                        className="flex-1 px-2 py-1.5 bg-slate-50 border border-slate-200 rounded"
                      />
                      <button
                        type="button"
                        onClick={() => setVideos((prev) => prev.filter((_, i) => i !== idx))}
                        className="p-1.5 text-rose-600 cursor-pointer border-0 bg-transparent"
                      >
                        <FiTrash2 />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 4: VARIANTS */}
          {activeTab === "variants" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="font-extrabold text-slate-900 uppercase">Product Options &amp; Variants</span>
                <button
                  type="button"
                  onClick={() =>
                    setVariants((prev) => [
                      ...prev,
                      {
                        id: `var-${Date.now()}`,
                        sku: `${sku}-V${prev.length + 1}`,
                        name: `Option ${prev.length + 1}`,
                        colorName: "New Option",
                        colorHex: "#0e4b5d",
                        price,
                        comparePrice,
                        stock: 10,
                        leadTimeDays: deliveryDays,
                        image: coverImage,
                        isAvailable: true,
                      },
                    ])
                  }
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#0e4b5d] text-white font-bold cursor-pointer border-0"
                >
                  <FiPlus />
                  <span>Add Option</span>
                </button>
              </div>

              {variants.map((v, idx) => (
                <div key={v.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <img src={v.image || coverImage} alt="" className="w-8 h-8 rounded object-cover border border-slate-200" />
                      <span className="font-bold text-slate-900">
                        #{idx + 1}: {v.colorName || v.name}
                      </span>
                    </div>
                    {variants.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setVariants((prev) => prev.filter((item) => item.id !== v.id))}
                        className="text-rose-600 cursor-pointer border-0 bg-transparent"
                      >
                        <FiTrash2 />
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5">
                    <div>
                      <label className="font-bold text-slate-600">Option Label</label>
                      <input
                        type="text"
                        value={v.colorName || v.name}
                        onChange={(e) => {
                          const val = e.target.value;
                          setVariants((prev) =>
                            prev.map((x) => (x.id === v.id ? { ...x, colorName: val, name: val } : x))
                          );
                        }}
                        className="w-full mt-1 px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-600">Image URL</label>
                      <input
                        type="text"
                        value={v.image || ""}
                        onChange={(e) => {
                          const val = e.target.value;
                          setVariants((prev) => prev.map((x) => (x.id === v.id ? { ...x, image: val } : x)));
                        }}
                        className="w-full mt-1 px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-600">Size / Detail</label>
                      <input
                        type="text"
                        value={v.size || ""}
                        onChange={(e) => {
                          const val = e.target.value;
                          setVariants((prev) => prev.map((x) => (x.id === v.id ? { ...x, size: val } : x)));
                        }}
                        className="w-full mt-1 px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-600">Price ({formatPrice(v.price)})</label>
                      <input
                        type="number"
                        value={v.price}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          setVariants((prev) => prev.map((x) => (x.id === v.id ? { ...x, price: val } : x)));
                        }}
                        className="w-full mt-1 px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-600">Stock</label>
                      <input
                        type="number"
                        value={v.stock}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          setVariants((prev) => prev.map((x) => (x.id === v.id ? { ...x, stock: val } : x)));
                        }}
                        className="w-full mt-1 px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-600">Color Dot</label>
                      <input
                        type="color"
                        value={v.colorHex || "#0e4b5d"}
                        onChange={(e) => {
                          const val = e.target.value;
                          setVariants((prev) => prev.map((x) => (x.id === v.id ? { ...x, colorHex: val } : x)));
                        }}
                        className="w-full h-8 mt-1 rounded border border-slate-200 cursor-pointer"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* TAB 5: GIFTS & EXTRAS */}
          {activeTab === "selling" && (
            <div className="space-y-5">
              {/* Gift Offer Editor */}
              <div className="p-4 rounded-xl bg-blue-50/70 border border-blue-200 space-y-3">
                <label className="flex items-center gap-2 font-extrabold text-blue-950 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={giftEnabled}
                    onChange={(e) => setGiftEnabled(e.target.checked)}
                    className="accent-[#0e4b5d]"
                  />
                  <span>Include Free Gift Offer on This Product</span>
                </label>

                {giftEnabled && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="font-bold text-slate-700">Gift Banner Title</label>
                      <input
                        type="text"
                        value={giftTitle}
                        onChange={(e) => setGiftTitle(e.target.value)}
                        className="w-full mt-1 px-3 py-1.5 bg-white border border-blue-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-700">Free Gift Item Name</label>
                      <input
                        type="text"
                        value={giftItemName}
                        onChange={(e) => setGiftItemName(e.target.value)}
                        placeholder="e.g. Leather Care Balm"
                        className="w-full mt-1 px-3 py-1.5 bg-white border border-blue-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-700">Gift Note / Condition</label>
                      <input
                        type="text"
                        value={giftDesc}
                        onChange={(e) => setGiftDesc(e.target.value)}
                        className="w-full mt-1 px-3 py-1.5 bg-white border border-blue-200 rounded-lg"
                      />
                    </div>
                    <label className="flex items-center gap-2 font-semibold text-blue-900 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={giftFreeWrap}
                        onChange={(e) => setGiftFreeWrap(e.target.checked)}
                      />
                      <span>Free gift wrap included</span>
                    </label>
                  </div>
                )}
              </div>

              {/* Compatible Add-Ons CRUD */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900">Optional Extras &amp; Add-Ons ({addOns.length})</span>
                  <button
                    type="button"
                    onClick={() =>
                      setAddOns((prev) => [
                        ...prev,
                        { id: `addon-${Date.now()}`, name: "Extra Item", price: 15, description: "" },
                      ])
                    }
                    className="px-3 py-1 rounded-lg bg-[#0e4b5d] text-white font-bold cursor-pointer border-0"
                  >
                    + Add Extra
                  </button>
                </div>
                {addOns.map((a, idx) => (
                  <div key={a.id || idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center bg-white p-2 rounded-lg border border-slate-200">
                    <input
                      type="text"
                      value={a.name}
                      placeholder="Name"
                      onChange={(e) => {
                        const v = e.target.value;
                        setAddOns((prev) => prev.map((x, i) => (i === idx ? { ...x, name: v } : x)));
                      }}
                      className="sm:col-span-5 px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded"
                    />
                    <input
                      type="number"
                      value={a.price}
                      placeholder="Price USD"
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        setAddOns((prev) => prev.map((x, i) => (i === idx ? { ...x, price: v } : x)));
                      }}
                      className="sm:col-span-2 px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded"
                    />
                    <input
                      type="text"
                      value={a.description || ""}
                      placeholder="Description"
                      onChange={(e) => {
                        const v = e.target.value;
                        setAddOns((prev) => prev.map((x, i) => (i === idx ? { ...x, description: v } : x)));
                      }}
                      className="sm:col-span-4 px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded"
                    />
                    <button
                      type="button"
                      onClick={() => setAddOns((prev) => prev.filter((_, i) => i !== idx))}
                      className="p-1.5 text-rose-600 cursor-pointer border-0 bg-transparent justify-self-end"
                    >
                      <FiTrash2 />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 6: PRICES, LOCATION & BUNDLES */}
          {activeTab === "pricing" && (
            <div className="space-y-5">
              {/* General Price Base Rates */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200">
                <div>
                  <label className="font-bold text-slate-700">General Price (Base USD)</label>
                  <input
                    type="number"
                    value={price}
                    onChange={(e) => setPrice(Number(e.target.value))}
                    className="w-full mt-1 px-3 py-2 bg-white border border-slate-200 rounded-xl"
                  />
                  <span className="text-[11px] text-slate-500 mt-0.5 block">
                    Shows as {formatPrice(price)} when no location matched
                  </span>
                </div>
                <div>
                  <label className="font-bold text-slate-700">Typical / Original Price</label>
                  <input
                    type="number"
                    value={comparePrice}
                    onChange={(e) => setComparePrice(Number(e.target.value))}
                    className="w-full mt-1 px-3 py-2 bg-white border border-slate-200 rounded-xl"
                  />
                  <span className="text-[11px] text-slate-500 mt-0.5 block">
                    Strikethrough: {formatPrice(comparePrice)}
                  </span>
                </div>
                <div>
                  <label className="font-bold text-slate-700">Default Shipping (General Fallback)</label>
                  <input
                    type="number"
                    value={shippingCostUsd}
                    onChange={(e) => setShippingCostUsd(Number(e.target.value))}
                    className="w-full mt-1 px-3 py-2 bg-white border border-slate-200 rounded-xl"
                  />
                  <span className="text-[11px] text-slate-500 mt-0.5 block">
                    {formatPrice(shippingCostUsd)}
                  </span>
                </div>
              </div>

              {/* Per-Product Location Pricing Rules */}
              <div className="p-4 rounded-xl bg-teal-50/50 border border-teal-200 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2 font-extrabold text-[#0e4b5d]">
                    <FiMapPin />
                    <span>Location-Based Price Overrides ({locationPrices.length})</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setZoneManagerOpen((v) => !v)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-teal-300 text-[#0e4b5d] font-bold cursor-pointer"
                  >
                    <FiGlobe />
                    <span>{zoneManagerOpen ? "Hide Global Zones" : "Manage Global Location Zones"}</span>
                  </button>
                </div>

                {/* Add Rule Row */}
                <div className="grid grid-cols-1 sm:grid-cols-5 gap-2 items-end bg-white p-3 rounded-lg border border-teal-200">
                  <div>
                    <label className="text-[10px] font-bold text-slate-600">Location Zone</label>
                    <select
                      value={newZoneRuleKey}
                      onChange={(e) => setNewZoneRuleKey(e.target.value)}
                      className="w-full mt-0.5 px-2 py-1.5 bg-slate-50 border border-slate-200 rounded"
                    >
                      {locationZones.map((z) => (
                        <option key={z.zoneKey} value={z.zoneKey}>
                          {z.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-600">Zone Price (USD)</label>
                    <input
                      type="number"
                      value={newZoneRulePrice}
                      onChange={(e) => setNewZoneRulePrice(Number(e.target.value))}
                      className="w-full mt-0.5 px-2 py-1.5 bg-slate-50 border border-slate-200 rounded"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-600">Shipping Fee (USD)</label>
                    <input
                      type="number"
                      value={newZoneRuleShipping}
                      onChange={(e) => setNewZoneRuleShipping(Number(e.target.value))}
                      className="w-full mt-0.5 px-2 py-1.5 bg-slate-50 border border-slate-200 rounded"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-600">Delivery Days</label>
                    <input
                      type="number"
                      value={newZoneRuleDays}
                      onChange={(e) => setNewZoneRuleDays(Number(e.target.value))}
                      className="w-full mt-0.5 px-2 py-1.5 bg-slate-50 border border-slate-200 rounded"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const zObj = locationZones.find((z) => z.zoneKey === newZoneRuleKey);
                      const nextRule: ProductLocationPriceRule = {
                        id: `loc-${newZoneRuleKey}`,
                        zoneKey: newZoneRuleKey,
                        zoneName: zObj?.name || newZoneRuleKey,
                        priceUsd: Number(newZoneRulePrice),
                        shippingFeeUsd: Number(newZoneRuleShipping),
                        estimatedDays: Number(newZoneRuleDays),
                      };
                      setLocationPrices((prev) => [
                        ...prev.filter((r) => r.zoneKey !== newZoneRuleKey),
                        nextRule,
                      ]);
                    }}
                    className="py-1.5 px-3 rounded-lg bg-[#0e4b5d] text-white font-bold cursor-pointer border-0"
                  >
                    + Set Zone Price
                  </button>
                </div>

                {locationPrices.length > 0 && (
                  <div className="space-y-1.5">
                    {locationPrices.map((rule) => (
                      <div
                        key={rule.zoneKey}
                        className="flex items-center justify-between gap-2 bg-white px-3 py-2 rounded-lg border border-slate-200"
                      >
                        <span>
                          <strong>{rule.zoneName || rule.zoneKey}</strong>: {formatPrice(rule.priceUsd)} ·{" "}
                          Shipping {formatPrice(rule.shippingFeeUsd ?? 0)} · {rule.estimatedDays ?? 3}d
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setLocationPrices((prev) => prev.filter((r) => r.zoneKey !== rule.zoneKey))
                          }
                          className="p-1 text-rose-600 cursor-pointer border-0 bg-transparent"
                        >
                          <FiTrash2 />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {zoneManagerOpen && (
                  <div className="mt-3 p-3 rounded-xl bg-white border border-slate-200 space-y-3">
                    <span className="font-bold text-slate-900 block">Global Location Zones</span>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <input
                        type="text"
                        placeholder="Zone Name"
                        value={zoneFormName}
                        onChange={(e) => setZoneFormName(e.target.value)}
                        className="px-2 py-1.5 bg-slate-50 border border-slate-200 rounded"
                      />
                      <input
                        type="text"
                        placeholder="Country"
                        value={zoneFormCountry}
                        onChange={(e) => setZoneFormCountry(e.target.value)}
                        className="px-2 py-1.5 bg-slate-50 border border-slate-200 rounded"
                      />
                      <input
                        type="text"
                        placeholder="Region"
                        value={zoneFormRegion}
                        onChange={(e) => setZoneFormRegion(e.target.value)}
                        className="px-2 py-1.5 bg-slate-50 border border-slate-200 rounded"
                      />
                      <input
                        type="text"
                        placeholder="Cities (comma)"
                        value={zoneFormCities}
                        onChange={(e) => setZoneFormCities(e.target.value)}
                        className="px-2 py-1.5 bg-slate-50 border border-slate-200 rounded"
                      />
                      <input
                        type="text"
                        placeholder="Postal prefixes"
                        value={zoneFormPostal}
                        onChange={(e) => setZoneFormPostal(e.target.value)}
                        className="px-2 py-1.5 bg-slate-50 border border-slate-200 rounded"
                      />
                      <input
                        type="number"
                        step="0.01"
                        placeholder="Multiplier (1.0)"
                        value={zoneFormMultiplier}
                        onChange={(e) => setZoneFormMultiplier(Number(e.target.value))}
                        className="px-2 py-1.5 bg-slate-50 border border-slate-200 rounded"
                      />
                      <input
                        type="number"
                        placeholder="Shipping USD"
                        value={zoneFormShipping}
                        onChange={(e) => setZoneFormShipping(Number(e.target.value))}
                        className="px-2 py-1.5 bg-slate-50 border border-slate-200 rounded"
                      />
                      <input
                        type="number"
                        min={1}
                        placeholder="Est. Days"
                        value={zoneFormDays}
                        onChange={(e) => setZoneFormDays(Number(e.target.value))}
                        className="px-2 py-1.5 bg-slate-50 border border-slate-200 rounded"
                      />
                      <button
                        type="button"
                        onClick={() => void handleCreateGlobalZone()}
                        className="px-3 py-1.5 rounded bg-[#00A88F] text-white font-bold cursor-pointer border-0"
                      >
                        + Add Global Zone
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {locationZones.map((z) => (
                        <span
                          key={z.id}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 text-[11px]"
                        >
                          <strong>{z.name}</strong> ({z.priceMultiplier}x · {z.estimatedDays}d)
                          <button
                            type="button"
                            onClick={() => void handleDeleteGlobalZone(z)}
                            className="text-rose-600 cursor-pointer border-0 bg-transparent p-0"
                          >
                            <FiX />
                          </button>
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Bundle Editor */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <label className="flex items-center gap-2 font-bold text-slate-900 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={bundleEnabled}
                    onChange={(e) => setBundleEnabled(e.target.checked)}
                    className="accent-[#0e4b5d]"
                  />
                  <span>Enable Bundle Package Deal</span>
                </label>
                {bundleEnabled && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="font-bold text-slate-600">Bundle Title</label>
                      <input
                        type="text"
                        value={bundleTitle}
                        onChange={(e) => setBundleTitle(e.target.value)}
                        className="w-full mt-1 px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-600">Bundle Price ({formatPrice(bundlePrice)})</label>
                      <input
                        type="number"
                        value={bundlePrice}
                        onChange={(e) => setBundlePrice(Number(e.target.value))}
                        className="w-full mt-1 px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-600">Original Total ({formatPrice(originalBundlePrice)})</label>
                      <input
                        type="number"
                        value={originalBundlePrice}
                        onChange={(e) => setOriginalBundlePrice(Number(e.target.value))}
                        className="w-full mt-1 px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-600">Badge Label</label>
                      <input
                        type="text"
                        value={bundleBadgeText}
                        onChange={(e) => setBundleBadgeText(e.target.value)}
                        className="w-full mt-1 px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="font-bold text-slate-600">Bundle Items (1 per line)</label>
                      <textarea
                        rows={2}
                        value={bundleItemsStr}
                        onChange={(e) => setBundleItemsStr(e.target.value)}
                        className="w-full mt-1 px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Product Vouchers CRUD */}
              <div className="p-4 rounded-xl bg-amber-50/60 border border-amber-200 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900">Product Vouchers / Instant Coupons ({vouchers.length})</span>
                  <button
                    type="button"
                    onClick={() =>
                      setVouchers((prev) => [
                        ...prev,
                        {
                          id: `vouch-${Date.now()}`,
                          code: `SAVE${Math.floor(10 + Math.random() * 89)}`,
                          discountAmount: 10,
                          minSpendAmount: 30,
                          title: "Save on this item",
                          badgeLabel: "Save with voucher",
                          validUntil: "2027-12-31",
                        },
                      ])
                    }
                    className="px-3 py-1 rounded-lg bg-[#0e4b5d] text-white font-bold cursor-pointer border-0"
                  >
                    + Add Voucher
                  </button>
                </div>
                {vouchers.map((vc, idx) => (
                  <div key={vc.id} className="grid grid-cols-2 sm:grid-cols-6 gap-2 items-center bg-white p-2 rounded-lg border border-amber-200">
                    <input
                      type="text"
                      value={vc.code}
                      placeholder="CODE"
                      onChange={(e) => {
                        const v = e.target.value.toUpperCase();
                        setVouchers((prev) => prev.map((x, i) => (i === idx ? { ...x, code: v } : x)));
                      }}
                      className="px-2 py-1 bg-slate-50 border border-slate-200 rounded font-mono font-bold"
                    />
                    <input
                      type="text"
                      value={vc.title}
                      placeholder="Voucher title"
                      onChange={(e) => {
                        const v = e.target.value;
                        setVouchers((prev) => prev.map((x, i) => (i === idx ? { ...x, title: v } : x)));
                      }}
                      className="sm:col-span-2 px-2 py-1 bg-slate-50 border border-slate-200 rounded"
                    />
                    <input
                      type="number"
                      value={vc.discountAmount}
                      placeholder="Off USD"
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        setVouchers((prev) => prev.map((x, i) => (i === idx ? { ...x, discountAmount: v } : x)));
                      }}
                      className="px-2 py-1 bg-slate-50 border border-slate-200 rounded"
                    />
                    <input
                      type="number"
                      value={vc.minSpendAmount}
                      placeholder="Min USD"
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        setVouchers((prev) => prev.map((x, i) => (i === idx ? { ...x, minSpendAmount: v } : x)));
                      }}
                      className="px-2 py-1 bg-slate-50 border border-slate-200 rounded"
                    />
                    <button
                      type="button"
                      onClick={() => setVouchers((prev) => prev.filter((_, i) => i !== idx))}
                      className="p-1 text-rose-600 cursor-pointer border-0 bg-transparent justify-self-end"
                    >
                      <FiTrash2 />
                    </button>
                  </div>
                ))}
              </div>

              {/* Wholesale Pricing */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                <label className="flex items-center gap-2 font-bold text-slate-900 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={wholesaleEnabled}
                    onChange={(e) => setWholesaleEnabled(e.target.checked)}
                    className="accent-[#0e4b5d]"
                  />
                  <span>Enable Bulk / Trade Quantity Tiers</span>
                </label>
                {wholesaleEnabled && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="font-bold text-slate-600">
                        Min Order Qty:
                        <input
                          type="number"
                          value={wholesaleMoq}
                          onChange={(e) => setWholesaleMoq(Number(e.target.value))}
                          className="ml-2 w-20 px-2 py-1 bg-white border border-slate-200 rounded"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          setWholesaleTiers((prev) => [
                            ...prev,
                            { minQty: 10, unitPrice: Math.round(price * 0.8), leadTimeDays: 10 },
                          ])
                        }
                        className="px-2.5 py-1 rounded bg-[#0e4b5d] text-white font-bold cursor-pointer border-0"
                      >
                        + Tier
                      </button>
                    </div>
                    {wholesaleTiers.map((tier, idx) => (
                      <div key={idx} className="grid grid-cols-4 gap-2 bg-white p-2 rounded border border-slate-200 items-center">
                        <input
                          type="number"
                          value={tier.minQty}
                          placeholder="Min"
                          onChange={(e) => {
                            const v = Number(e.target.value);
                            setWholesaleTiers((prev) => prev.map((t, i) => (i === idx ? { ...t, minQty: v } : t)));
                          }}
                          className="px-2 py-1 bg-slate-50 border border-slate-200 rounded"
                        />
                        <input
                          type="number"
                          value={tier.maxQty ?? ""}
                          placeholder="Max"
                          onChange={(e) => {
                            const v = e.target.value === "" ? undefined : Number(e.target.value);
                            setWholesaleTiers((prev) => prev.map((t, i) => (i === idx ? { ...t, maxQty: v } : t)));
                          }}
                          className="px-2 py-1 bg-slate-50 border border-slate-200 rounded"
                        />
                        <input
                          type="number"
                          value={tier.unitPrice}
                          placeholder="Price"
                          onChange={(e) => {
                            const v = Number(e.target.value);
                            setWholesaleTiers((prev) => prev.map((t, i) => (i === idx ? { ...t, unitPrice: v } : t)));
                          }}
                          className="px-2 py-1 bg-slate-50 border border-slate-200 rounded"
                        />
                        <button
                          type="button"
                          onClick={() => setWholesaleTiers((prev) => prev.filter((_, i) => i !== idx))}
                          className="p-1 text-rose-600 cursor-pointer border-0 bg-transparent justify-self-end"
                        >
                          <FiTrash2 />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Scoped Promo Cards */}
              <div className="p-4 rounded-xl bg-sky-50/70 border border-sky-200 flex items-center justify-between gap-3">
                <div>
                  <span className="font-bold text-[#0e4b5d] block">
                    Promo Cards Linked to This Product ({productPromoCards.length})
                  </span>
                  <span className="text-[11px] text-slate-600">Create or edit LKR promo cards for this product or category.</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEditingPromoCard(null);
                    setPromoSetupOpen(true);
                  }}
                  className="px-4 py-2 rounded-xl bg-[#0e4b5d] text-white font-bold cursor-pointer border-0 shrink-0"
                >
                  + Setup Promo Card
                </button>
              </div>
            </div>
          )}

          {/* TAB 7: STOCK & DELIVERY */}
          {activeTab === "fulfilment" && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="font-bold text-slate-700">Stock Count</label>
                  <input
                    type="number"
                    value={stock}
                    onChange={(e) => setStock(Number(e.target.value))}
                    className="w-full mt-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700">Low Stock Alert</label>
                  <input
                    type="number"
                    value={lowStockThreshold}
                    onChange={(e) => setLowStockThreshold(Number(e.target.value))}
                    className="w-full mt-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700">Delivery Days</label>
                  <input
                    type="number"
                    value={deliveryDays}
                    onChange={(e) => setDeliveryDays(Number(e.target.value))}
                    className="w-full mt-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700">Handling Days</label>
                  <input
                    type="number"
                    value={handlingTimeDays}
                    onChange={(e) => setHandlingTimeDays(Number(e.target.value))}
                    className="w-full mt-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700">Free Setup Threshold (USD)</label>
                  <input
                    type="number"
                    value={freeDeliveryThresholdUsd}
                    onChange={(e) => setFreeDeliveryThresholdUsd(Number(e.target.value))}
                    className="w-full mt-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700">Doorway Clearance Note</label>
                  <input
                    type="text"
                    value={doorwayAccessMin}
                    onChange={(e) => setDoorwayAccessMin(e.target.value)}
                    className="w-full mt-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-5 pt-1">
                <label className="flex items-center gap-2 font-bold text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={whiteGloveAvailable}
                    onChange={(e) => setWhiteGloveAvailable(e.target.checked)}
                  />
                  <span>White-Glove Setup Included</span>
                </label>
                <label className="flex items-center gap-2 font-bold text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={roomOfChoiceAvailable}
                    onChange={(e) => setRoomOfChoiceAvailable(e.target.checked)}
                  />
                  <span>Room-of-Choice Delivery</span>
                </label>
              </div>
            </div>
          )}

          {/* TAB 8: WARRANTY & FAQS */}
          {activeTab === "trust" && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="font-bold text-slate-700">Warranty (Years)</label>
                  <input
                    type="number"
                    value={warrantyYears}
                    onChange={(e) => setWarrantyYears(Number(e.target.value))}
                    className="w-full mt-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700">Return Window (Days)</label>
                  <input
                    type="number"
                    value={returnPolicyDays}
                    onChange={(e) => setReturnPolicyDays(Number(e.target.value))}
                    className="w-full mt-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700">Warranty Summary</label>
                <textarea
                  rows={2}
                  value={warrantySummary}
                  onChange={(e) => setWarrantySummary(e.target.value)}
                  className="w-full mt-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700">Return Policy Summary</label>
                <textarea
                  rows={2}
                  value={returnPolicyDetails}
                  onChange={(e) => setReturnPolicyDetails(e.target.value)}
                  className="w-full mt-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>

              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900">Product FAQs ({faqs.length})</span>
                  <button
                    type="button"
                    onClick={() =>
                      setFaqs((prev) => [
                        ...prev,
                        { id: `faq-${Date.now()}`, question: "", answer: "" },
                      ])
                    }
                    className="px-3 py-1 rounded-lg bg-[#0e4b5d] text-white font-bold cursor-pointer border-0"
                  >
                    + Add FAQ
                  </button>
                </div>
                {faqs.map((faq, idx) => (
                  <div key={faq.id || idx} className="p-2.5 bg-white border border-slate-200 rounded-lg space-y-1.5">
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={faq.question}
                        placeholder="Question"
                        onChange={(e) => {
                          const v = e.target.value;
                          setFaqs((prev) => prev.map((x, i) => (i === idx ? { ...x, question: v } : x)));
                        }}
                        className="flex-1 px-2.5 py-1 bg-slate-50 border border-slate-200 rounded font-bold"
                      />
                      <button
                        type="button"
                        onClick={() => setFaqs((prev) => prev.filter((_, i) => i !== idx))}
                        className="text-rose-600 cursor-pointer border-0 bg-transparent"
                      >
                        <FiTrash2 />
                      </button>
                    </div>
                    <textarea
                      rows={2}
                      value={faq.answer}
                      placeholder="Answer"
                      onChange={(e) => {
                        const v = e.target.value;
                        setFaqs((prev) => prev.map((x, i) => (i === idx ? { ...x, answer: v } : x)));
                      }}
                      className="w-full px-2.5 py-1 bg-slate-50 border border-slate-200 rounded"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 9: MANUAL PRODUCT LINKING BY SEARCH + KEYWORDS */}
          {activeTab === "merchandising" && (
            <div className="space-y-5">
              {/* Keywords Editor */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                <span className="font-extrabold text-slate-900 block">
                  Matching Keywords (Auto-matches related &amp; similar products)
                </span>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={newKeywordInput}
                    onChange={(e) => setNewKeywordInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addKeyword();
                      }
                    }}
                    placeholder="Add a keyword (e.g. lounge, oak, brass, dining)..."
                    className="flex-1 px-3 py-1.5 bg-white border border-slate-200 rounded-lg"
                  />
                  <button
                    type="button"
                    onClick={addKeyword}
                    className="px-3.5 py-1.5 rounded-lg bg-[#0e4b5d] text-white font-bold cursor-pointer border-0"
                  >
                    + Add Keyword
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {keywords.map((kw) => (
                    <span
                      key={kw}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-slate-300 text-slate-800 font-semibold"
                    >
                      <span>{kw}</span>
                      <button
                        type="button"
                        onClick={() => setKeywords((prev) => prev.filter((k) => k !== kw))}
                        className="text-slate-400 hover:text-rose-600 cursor-pointer border-0 bg-transparent p-0"
                      >
                        <FiX />
                      </button>
                    </span>
                  ))}
                </div>
              </div>

              {/* Linked Lists Overview */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {[
                  {
                    label: "Related Products",
                    list: relatedProductIds,
                    setter: setRelatedProductIds,
                  },
                  {
                    label: "Similar / Featured",
                    list: similarProductIds,
                    setter: setSimilarProductIds,
                  },
                  {
                    label: "Frequently Bought Together",
                    list: fbtProductIds,
                    setter: setFbtProductIds,
                  },
                ].map((group) => (
                  <div
                    key={group.label}
                    className="p-3 rounded-xl bg-teal-50/40 border border-teal-200 space-y-2"
                  >
                    <span className="font-bold text-[#0e4b5d] block">
                      {group.label} ({group.list.length})
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {group.list.length === 0 ? (
                        <span className="text-[11px] text-slate-500">None linked yet</span>
                      ) : (
                        group.list.map((id) => (
                          <span
                            key={id}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white border border-teal-200 text-[11px] font-semibold text-slate-800"
                          >
                            <span className="truncate max-w-[140px]">{resolveTitleById(id)}</span>
                            <button
                              type="button"
                              onClick={() => removeLinkFromList(id, group.setter)}
                              className="text-rose-600 cursor-pointer border-0 bg-transparent p-0"
                            >
                              <FiX />
                            </button>
                          </span>
                        ))
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Live Search & Link Products Box */}
              <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="font-extrabold text-slate-900 flex items-center gap-1.5">
                    <FiLink className="text-[#0e4b5d]" />
                    <span>Search Catalog &amp; Link Products</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleSaveLinksOnly()}
                    className="px-3 py-1.5 rounded-lg bg-[#00A88F] hover:bg-[#0e4b5d] text-white font-bold cursor-pointer border-0"
                  >
                    Save Links &amp; Keywords
                  </button>
                </div>

                <div className="relative">
                  <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={linkSearchQuery}
                    onChange={(e) => setLinkSearchQuery(e.target.value)}
                    placeholder="Search by product name, SKU, category, or keyword..."
                    className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>

                <div className="max-h-60 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-xl">
                  {searchingLinks && (
                    <div className="p-3 text-slate-500">Searching products...</div>
                  )}
                  {!searchingLinks && linkCandidates.length === 0 && (
                    <div className="p-3 text-slate-500">No matching products found.</div>
                  )}
                  {linkCandidates.map((cand) => (
                    <div
                      key={cand.id}
                      className="flex items-center justify-between gap-3 p-2.5 hover:bg-slate-50"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <img
                          src={cand.coverImage}
                          alt={cand.title}
                          className="w-9 h-9 rounded object-cover border border-slate-200 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900 truncate">{cand.title}</div>
                          <div className="text-[11px] text-slate-500 truncate">
                            {cand.category} · {cand.sku} · {formatPrice(cand.price)}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => addLinkToList(cand.id, setRelatedProductIds)}
                          className={`px-2 py-1 rounded text-[11px] font-bold cursor-pointer border ${
                            relatedProductIds.includes(cand.id)
                              ? "bg-[#0e4b5d] text-white border-[#0e4b5d]"
                              : "bg-white text-slate-700 border-slate-300 hover:border-[#0e4b5d]"
                          }`}
                        >
                          {relatedProductIds.includes(cand.id) ? "✓ Related" : "+ Related"}
                        </button>
                        <button
                          type="button"
                          onClick={() => addLinkToList(cand.id, setSimilarProductIds)}
                          className={`px-2 py-1 rounded text-[11px] font-bold cursor-pointer border ${
                            similarProductIds.includes(cand.id)
                              ? "bg-[#0e4b5d] text-white border-[#0e4b5d]"
                              : "bg-white text-slate-700 border-slate-300 hover:border-[#0e4b5d]"
                          }`}
                        >
                          {similarProductIds.includes(cand.id) ? "✓ Similar" : "+ Similar"}
                        </button>
                        <button
                          type="button"
                          onClick={() => addLinkToList(cand.id, setFbtProductIds)}
                          className={`px-2 py-1 rounded text-[11px] font-bold cursor-pointer border ${
                            fbtProductIds.includes(cand.id)
                              ? "bg-[#00A88F] text-white border-[#00A88F]"
                              : "bg-white text-slate-700 border-slate-300 hover:border-[#00A88F]"
                          }`}
                        >
                          {fbtProductIds.includes(cand.id) ? "✓ FBT" : "+ FBT"}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Scoped Promo Cards */}
              {productPromoCards.length > 0 && (
                <div className="space-y-2">
                  <span className="font-bold text-slate-800 block">
                    Promo Cards Linked to This Product ({productPromoCards.length})
                  </span>
                  {productPromoCards.map((card) => (
                    <div
                      key={card.id}
                      className="p-2.5 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <PromoTicketMiniSwatch
                          palette={card.palette}
                          badgeType={card.badgeType}
                          discountText={card.discountDisplay.length > 6 ? "%" : card.discountDisplay}
                          notchBgClass="bg-slate-50"
                          size="sm"
                        />
                        <div className="min-w-0 truncate">
                          <span className="font-mono font-bold text-[#0e4b5d] mr-2">{card.code}</span>
                          <span className="font-bold text-slate-900">{card.title}</span>
                          <span className="text-slate-500 ml-2">
                            ({card.discountDisplay} · Min {formatLkr(card.minSpendLkr)})
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingPromoCard(card);
                            setPromoSetupOpen(true);
                          }}
                          className="px-2 py-1 rounded border border-slate-200 bg-white font-bold cursor-pointer"
                        >
                          <FiEdit2 />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeletePromoCard(card)}
                          className="px-2 py-1 rounded border border-rose-200 bg-white text-rose-600 cursor-pointer"
                        >
                          <FiTrash2 />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 10: PUBLISHING */}
          {activeTab === "publishing" && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="font-bold text-slate-700">Product Status</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as typeof status)}
                    className="w-full mt-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                  >
                    <option value="published">Published Live</option>
                    <option value="draft">Draft (Hidden)</option>
                    <option value="scheduled">Scheduled</option>
                  </select>
                </div>
                <div className="flex items-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm("Reset local edits for this item to default?")) {
                        clearProductOverride(customId);
                        window.location.reload();
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-rose-200 text-rose-700 hover:bg-rose-50 font-bold cursor-pointer bg-white"
                  >
                    <FiRotateCcw />
                    <span>Reset to Default</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between px-5 py-3.5 border-t border-slate-200 bg-slate-50">
          <span className="text-[11px] text-slate-500">
            Updates product pages, shop search, pricing, and links right away.
          </span>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 font-bold text-slate-600 hover:text-slate-900 cursor-pointer border-0 bg-transparent"
            >
              Close
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave()}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#0e4b5d] hover:bg-[#093542] disabled:opacity-60 text-white font-extrabold cursor-pointer border-0 shadow-sm"
            >
              <FiSave />
              <span>{saving ? "Saving..." : isCreateMode ? "Create Product" : "Save All Changes"}</span>
            </button>
          </div>
        </div>
      </div>

      <PromoCardSetupModal
        key={editingPromoCard?.id || `product-promo-${customId}`}
        open={promoSetupOpen}
        onClose={() => {
          setPromoSetupOpen(false);
          setEditingPromoCard(null);
        }}
        editingCard={editingPromoCard}
        defaultProductScope={{
          productId: customId,
          productName: title || product.title,
          category,
        }}
        onSaved={({ message }) => {
          setSaveFeedback(message);
          void loadPromoCards();
          setTimeout(() => setSaveFeedback(""), 4500);
        }}
      />
    </div>
  );
}
