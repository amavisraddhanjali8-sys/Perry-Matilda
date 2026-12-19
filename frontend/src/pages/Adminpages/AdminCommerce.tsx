import { useCallback, useEffect, useMemo, useState } from "react";
import { App as AntdApp } from "antd";
import {
  FiShoppingBag,
  FiTag,
  FiPercent,
  FiDollarSign,
  FiTv,
  FiMessageSquare,
  FiCompass,
  FiBookOpen,
  FiRefreshCw,
  FiPlus,
  FiTrendingUp,
  FiEdit2,
  FiTrash2,
  FiPauseCircle,
  FiPlayCircle,
  FiSliders,
} from "react-icons/fi";
import AdminPortalShell from "../../components/AdminPortalShell";
import TopRibbonEditor from "../../components/TopRibbonEditor";
import AdApprovalQueuePanel, { AD_APPROVALS_UPDATED_EVENT } from "../../components/AdApprovalQueuePanel";
import PromoCardSetupModal from "../../components/PromoCardSetupModal";
import { PromoTicketQuickColorPicker } from "../../components/PromoTicketVisuals";
import { useAuth } from "../../Context/AuthContext";
import { useFurniture } from "../../Context/useFurniture";
import { isAdminPublisherRole } from "../../../../shared/roleHelpers";
import { authFetch } from "../../utils/adminPortalHelpers";
import { formatLkr, LKR_RATE_PER_USD } from "../../../../shared/currencyHelpers";
import {
  canProductDirectCheckout,
  listAllUnifiedProducts,
  saveProductOverride,
  type UnifiedProduct,
} from "../../../../shared/unifiedProductTypes";
import {
  PROMO_CARDS_UPDATED_EVENT,
  PROMO_OFFERS,
  normalizePromoOfferItem,
  type PromoGradientPreset,
  type PromoOfferItem,
} from "../../../../shared/promoHelpers";
import { Badge, Button, Card, DataTable, Modal } from "../../components/designSystem";
import {
  type AdPlacement,
  type PromotionRecord,
  type CouponRecord,
  type NegotiatedOfferRecord,
  type AuctionItemRecord,
  type AdRecord,
  type PopupRecord,
  type MarketingCampaignRecord,
  type ContentGuideItem,
  type SavedCartRecord,
  DEFAULT_PROMOTIONS,
  DEFAULT_COUPONS,
  DEFAULT_OFFERS,
  DEFAULT_AUCTIONS,
  DEFAULT_ADS,
  DEFAULT_POPUPS,
  DEFAULT_CAMPAIGNS,
  DEFAULT_CONTENT_GUIDES,
  CAMPAIGN_HIGHLIGHT_COLOR_PRESETS,
  getContrastTextColor,
  hexToRgba,
  normalizeHexColor,
  resolveProductPromoHighlight,
} from "../../../../shared/commercePlatformHelpers";

const fmtLkr = (usd: number | string | undefined) =>
  formatLkr(Math.round((Number(usd) || 0) * LKR_RATE_PER_USD));

export default function AdminCommerce() {
  const { message } = AntdApp.useApp();
  const { user } = useAuth();
  const {
    products: catalogProducts,
    designProducts,
    unifiedVersion,
    refreshCatalog,
    refreshCampaigns,
  } = useFurniture();
  const isAdmin = isAdminPublisherRole(user?.role);

  const [activeTab, setActiveTab] = useState<
    | "promotions"
    | "product_controls"
    | "coupons"
    | "offers"
    | "auctions"
    | "ads"
    | "popups"
    | "campaigns"
    | "guides"
    | "carts"
  >("promotions");
  const [loading, setLoading] = useState(false);
  const [savingProductId, setSavingProductId] = useState<string | null>(null);
  const [productLabelDrafts, setProductLabelDrafts] = useState<Record<string, string>>({});

  const chairAndSofaProducts = useMemo(() => {
    void unifiedVersion;
    return listAllUnifiedProducts(catalogProducts, designProducts);
  }, [catalogProducts, designProducts, unifiedVersion]);

  // Data states
  const [promoCards, setPromoCards] = useState<PromoOfferItem[]>(PROMO_OFFERS);
  const [promotions, setPromotions] = useState<PromotionRecord[]>(DEFAULT_PROMOTIONS);
  const [coupons, setCoupons] = useState<CouponRecord[]>(DEFAULT_COUPONS);
  const [offers, setOffers] = useState<NegotiatedOfferRecord[]>(DEFAULT_OFFERS);
  const [auctions, setAuctions] = useState<AuctionItemRecord[]>(DEFAULT_AUCTIONS);
  const [ads, setAds] = useState<AdRecord[]>(DEFAULT_ADS);
  const [popups, setPopups] = useState<PopupRecord[]>(DEFAULT_POPUPS);
  const [campaigns, setCampaigns] = useState<MarketingCampaignRecord[]>(DEFAULT_CAMPAIGNS);
  const [guides, setGuides] = useState<ContentGuideItem[]>(DEFAULT_CONTENT_GUIDES);
  const [savedCarts, setSavedCarts] = useState<SavedCartRecord[]>([]);

  // Modals
  const [promoCardModalOpen, setPromoCardModalOpen] = useState(false);
  const [editingPromoCard, setEditingPromoCard] = useState<PromoOfferItem | null>(null);
  const [promoModalInitialSection, setPromoModalInitialSection] = useState<"details" | "colors">("details");
  const [updatingPaletteCardId, setUpdatingPaletteCardId] = useState<string | null>(null);

  const [couponModalOpen, setCouponModalOpen] = useState(false);
  const [editingCoupon, setEditingCoupon] = useState<CouponRecord | null>(null);
  const [newCouponCode, setNewCouponCode] = useState("");
  const [newCouponDesc, setNewCouponDesc] = useState("");
  const [newCouponType, setNewCouponType] = useState<"PERCENTAGE" | "FIXED">("PERCENTAGE");
  const [newCouponValue, setNewCouponValue] = useState(15);
  const [newCouponMinSpendLkr, setNewCouponMinSpendLkr] = useState(30000);
  const [newCouponMaxUses, setNewCouponMaxUses] = useState(100);
  const [newCouponIsActive, setNewCouponIsActive] = useState(true);

  const [selectedOffer, setSelectedOffer] = useState<NegotiatedOfferRecord | null>(null);
  const [counterPrice, setCounterPrice] = useState<number>(0);
  const [counterNotes, setCounterNotes] = useState<string>("");

  const [newPromoModal, setNewPromoModal] = useState(false);
  const [editingPromo, setEditingPromo] = useState<PromotionRecord | null>(null);
  const [newPromoTitle, setNewPromoTitle] = useState("");
  const [newPromoDesc, setNewPromoDesc] = useState("");
  const [newPromoType, setNewPromoType] = useState<PromotionRecord["promoType"]>("PERCENTAGE_DISCOUNT");
  const [newPromoValue, setNewPromoValue] = useState(10);
  const [newPromoMinSpendLkr, setNewPromoMinSpendLkr] = useState(0);
  const [newPromoPriority, setNewPromoPriority] = useState(5);
  const [newPromoStackable, setNewPromoStackable] = useState(true);
  const [newPromoIsActive, setNewPromoIsActive] = useState(true);

  // Campaign Modal State
  const [campaignModalOpen, setCampaignModalOpen] = useState(false);
  const [editingCampaign, setEditingCampaign] = useState<MarketingCampaignRecord | null>(null);
  const [campName, setCampName] = useState("");
  const [campSlug, setCampSlug] = useState("");
  const [campTagline, setCampTagline] = useState("");
  const [campTargetSegment, setCampTargetSegment] = useState("All Customers");
  const [campBadgeText, setCampBadgeText] = useState("");
  const [campBudgetLkr, setCampBudgetLkr] = useState(150000);
  const [campStatus, setCampStatus] = useState<MarketingCampaignRecord["status"]>("ACTIVE");
  const [campHighlightColor, setCampHighlightColor] = useState("#0d9488");
  const [campProductIds, setCampProductIds] = useState<string[]>([]);

  // Storefront Banner Ad Modal State
  const [adModalOpen, setAdModalOpen] = useState(false);
  const [editingAd, setEditingAd] = useState<AdRecord | null>(null);
  const [adTitle, setAdTitle] = useState("");
  const [adHeadline, setAdHeadline] = useState("");
  const [adSubheadline, setAdSubheadline] = useState("");
  const [adPlacement, setAdPlacement] = useState<AdPlacement>("HOMEPAGE_BANNER");
  const [adCtaText, setAdCtaText] = useState("Explore Offer");
  const [adCtaUrl, setAdCtaUrl] = useState("/shop");
  const [adMediaUrl, setAdMediaUrl] = useState("/assets/furnish/hero_furnish_teal_sofa_1796498688500.jpg");
  const [adIsActive, setAdIsActive] = useState(true);

  // Interactive Popup Modal State
  const [popupModalOpen, setPopupModalOpen] = useState(false);
  const [editingPopup, setEditingPopup] = useState<PopupRecord | null>(null);
  const [popupTitle, setPopupTitle] = useState("");
  const [popupHeadline, setPopupHeadline] = useState("");
  const [popupBody, setPopupBody] = useState("");
  const [popupLocation, setPopupLocation] = useState<PopupRecord["displayLocation"]>("HOMEPAGE_ONLY");
  const [popupTiming, setPopupTiming] = useState<PopupRecord["triggerTiming"]>("DELAY_10S");
  const [popupPromoCode, setPopupPromoCode] = useState("");
  const [popupActionText, setPopupActionText] = useState("Claim Offer");
  const [popupActionUrl, setPopupActionUrl] = useState("/shop");
  const [popupIsActive, setPopupIsActive] = useState(true);

  const fetchCommerceData = useCallback(async () => {
    try {
      setLoading(true);
      const [cardsRes, promosRes, coupRes, offRes, aucRes, adsRes, popRes, campRes, guideRes, cartsRes] =
        await Promise.all([
          authFetch("/api/v1/commerce/promo-cards?activeOnly=false"),
          authFetch("/api/v1/commerce/promotions"),
          authFetch("/api/v1/commerce/coupons"),
          authFetch("/api/v1/commerce/offers"),
          authFetch("/api/v1/commerce/auctions"),
          authFetch("/api/v1/commerce/ads"),
          authFetch("/api/v1/commerce/popups?activeOnly=false"),
          authFetch("/api/v1/commerce/campaigns"),
          authFetch("/api/v1/commerce/guides"),
          authFetch("/api/v1/commerce/cart/saved"),
        ]);

      if (cardsRes.ok) {
        const rawCards = (await cardsRes.json()).data;
        if (Array.isArray(rawCards)) {
          setPromoCards(rawCards.map((c: Partial<PromoOfferItem>, idx: number) => normalizePromoOfferItem(c, idx)));
        }
      }
      if (promosRes.ok) setPromotions((await promosRes.json()).data || DEFAULT_PROMOTIONS);
      if (coupRes.ok) setCoupons((await coupRes.json()).data || DEFAULT_COUPONS);
      if (offRes.ok) setOffers((await offRes.json()).data || DEFAULT_OFFERS);
      if (aucRes.ok) setAuctions((await aucRes.json()).data || DEFAULT_AUCTIONS);
      if (adsRes.ok) setAds((await adsRes.json()).data || DEFAULT_ADS);
      if (popRes.ok) setPopups((await popRes.json()).data || DEFAULT_POPUPS);
      if (campRes.ok) setCampaigns((await campRes.json()).data || DEFAULT_CAMPAIGNS);
      if (guideRes.ok) setGuides((await guideRes.json()).data || DEFAULT_CONTENT_GUIDES);
      if (cartsRes.ok) setSavedCarts((await cartsRes.json()).data || []);
    } catch {
      message.error("Failed to refresh commerce platform data.");
    } finally {
      setLoading(false);
    }
  }, [message]);

  useEffect(() => {
    void fetchCommerceData();
    const handleRefresh = () => void fetchCommerceData();
    window.addEventListener(PROMO_CARDS_UPDATED_EVENT, handleRefresh);
    window.addEventListener(AD_APPROVALS_UPDATED_EVENT, handleRefresh);
    return () => {
      window.removeEventListener(PROMO_CARDS_UPDATED_EVENT, handleRefresh);
      window.removeEventListener(AD_APPROVALS_UPDATED_EVENT, handleRefresh);
    };
  }, [fetchCommerceData]);

  const handleTogglePromoCard = async (card: PromoOfferItem) => {
    try {
      const res = await authFetch(`/api/v1/commerce/promo-cards/${encodeURIComponent(card.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: card.isActive === false }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 202 || data?.requiresApproval) {
        window.dispatchEvent(new CustomEvent(AD_APPROVALS_UPDATED_EVENT));
        message.info(data?.message || "Promo card status change submitted for Admin approval.");
        return;
      }
      if (res.ok) {
        window.dispatchEvent(new Event("innovista-api-cache-clear"));
        window.dispatchEvent(new CustomEvent(PROMO_CARDS_UPDATED_EVENT));
        message.success(card.isActive === false ? "Promo card activated live" : "Promo card paused live");
        void fetchCommerceData();
      } else {
        message.error(data?.message || "Failed to update promo card");
      }
    } catch {
      message.error("Error updating promo card");
    }
  };

  const handleQuickUpdatePromoPalette = async (
    card: PromoOfferItem,
    preset: PromoGradientPreset
  ) => {
    try {
      setUpdatingPaletteCardId(card.id);
      const res = await authFetch(`/api/v1/commerce/promo-cards/${encodeURIComponent(card.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          badgeType: preset.badgeType,
          palette: { ...preset.palette },
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 202 || data?.requiresApproval) {
        window.dispatchEvent(new CustomEvent(AD_APPROVALS_UPDATED_EVENT));
        message.info(data?.message || "Ticket color update submitted for Admin approval.");
        return;
      }
      if (res.ok) {
        window.dispatchEvent(new Event("innovista-api-cache-clear"));
        window.dispatchEvent(new CustomEvent(PROMO_CARDS_UPDATED_EVENT));
        message.success(`Updated "${card.code}" ticket gradient to ${preset.name}.`);
        void fetchCommerceData();
      } else {
        message.error(data?.message || "Failed to update ticket gradient.");
      }
    } catch {
      message.error("Error updating ticket gradient.");
    } finally {
      setUpdatingPaletteCardId(null);
    }
  };

  const handleDeletePromoCard = async (cardId: string) => {
    try {
      const res = await authFetch(`/api/v1/commerce/promo-cards/${encodeURIComponent(cardId)}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 202 || data?.requiresApproval) {
        window.dispatchEvent(new CustomEvent(AD_APPROVALS_UPDATED_EVENT));
        message.info(data?.message || "Promo card removal submitted for Admin approval.");
        return;
      }
      if (res.ok) {
        window.dispatchEvent(new Event("innovista-api-cache-clear"));
        window.dispatchEvent(new CustomEvent(PROMO_CARDS_UPDATED_EVENT));
        message.success("Promo card removed live");
        void fetchCommerceData();
      } else {
        message.error(data?.message || "Failed to remove promo card");
      }
    } catch {
      message.error("Error removing promo card");
    }
  };

  const openCouponModal = (coupon?: CouponRecord) => {
    if (coupon) {
      setEditingCoupon(coupon);
      setNewCouponCode(coupon.code);
      setNewCouponDesc(coupon.description || "");
      const isFixed =
        coupon.discountType === "FIXED" ||
        (coupon.discountType as string) === "FIXED_AMOUNT";
      setNewCouponType(isFixed ? "FIXED" : "PERCENTAGE");
      setNewCouponValue(
        isFixed
          ? Math.round((Number(coupon.discountValue) || 0) * LKR_RATE_PER_USD)
          : Number(coupon.discountValue) || 10
      );
      setNewCouponMinSpendLkr(
        Math.round((Number(coupon.minPurchaseAmount) || 0) * LKR_RATE_PER_USD)
      );
      setNewCouponMaxUses(Number(coupon.maxRedemptions) || 100);
      setNewCouponIsActive(coupon.isActive !== false);
    } else {
      setEditingCoupon(null);
      setNewCouponCode("");
      setNewCouponDesc("");
      setNewCouponType("PERCENTAGE");
      setNewCouponValue(15);
      setNewCouponMinSpendLkr(30000);
      setNewCouponMaxUses(100);
      setNewCouponIsActive(true);
    }
    setCouponModalOpen(true);
  };

  const handleSaveCoupon = async () => {
    const cleanCode = newCouponCode.trim().toUpperCase();
    if (!cleanCode) {
      message.warning("Coupon code is required");
      return;
    }
    try {
      const valueUsd =
        newCouponType === "FIXED"
          ? Math.round((Number(newCouponValue) / LKR_RATE_PER_USD) * 100) / 100
          : Math.max(1, Number(newCouponValue));
      const minUsd = Math.round((Number(newCouponMinSpendLkr) / LKR_RATE_PER_USD) * 100) / 100;
      const endpoint = editingCoupon
        ? `/api/v1/commerce/coupons/${encodeURIComponent(editingCoupon.code)}`
        : "/api/v1/commerce/coupons";
      const res = await authFetch(endpoint, {
        method: editingCoupon ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: cleanCode,
          description:
            newCouponDesc.trim() ||
            `Promotional voucher ${cleanCode} (Min ${formatLkr(newCouponMinSpendLkr)})`,
          discountType: newCouponType,
          discountValue: valueUsd,
          minPurchaseAmount: minUsd,
          maxRedemptions: Math.max(1, Number(newCouponMaxUses) || 50),
          perUserLimit: editingCoupon?.perUserLimit ?? 2,
          validFrom: editingCoupon?.validFrom || new Date().toISOString(),
          validUntil: editingCoupon?.validUntil || new Date(Date.now() + 180 * 86400_000).toISOString(),
          isActive: newCouponIsActive,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 202 || data?.requiresApproval) {
        window.dispatchEvent(new CustomEvent(AD_APPROVALS_UPDATED_EVENT));
        message.info(data?.message || "Coupon submitted for Administrator approval.");
        setCouponModalOpen(false);
        setEditingCoupon(null);
        return;
      }
      if (res.ok) {
        message.success(
          data?.message || (editingCoupon ? "Coupon updated live" : "Coupon created live")
        );
        setCouponModalOpen(false);
        setEditingCoupon(null);
        void fetchCommerceData();
      } else {
        message.error(data?.message || "Failed to save coupon");
      }
    } catch {
      message.error("Error saving coupon");
    }
  };

  const handleToggleCoupon = async (coupon: CouponRecord) => {
    try {
      const res = await authFetch(`/api/v1/commerce/coupons/${encodeURIComponent(coupon.code)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !coupon.isActive }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 202 || data?.requiresApproval) {
        window.dispatchEvent(new CustomEvent(AD_APPROVALS_UPDATED_EVENT));
        message.info(data?.message || "Coupon status change submitted for Admin approval.");
        return;
      }
      if (res.ok) {
        message.success(!coupon.isActive ? "Coupon activated" : "Coupon paused");
        void fetchCommerceData();
      } else {
        message.error(data?.message || "Failed to update coupon");
      }
    } catch {
      message.error("Error updating coupon");
    }
  };

  const handleDeleteCoupon = async (couponCode: string) => {
    try {
      const res = await authFetch(`/api/v1/commerce/coupons/${encodeURIComponent(couponCode)}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 202 || data?.requiresApproval) {
        window.dispatchEvent(new CustomEvent(AD_APPROVALS_UPDATED_EVENT));
        message.info(data?.message || "Coupon deletion submitted for Admin approval.");
        return;
      }
      if (res.ok) {
        message.success("Coupon deleted live");
        void fetchCommerceData();
      } else {
        message.error(data?.message || "Failed to delete coupon");
      }
    } catch {
      message.error("Error deleting coupon");
    }
  };

  const handleOfferDecision = async (
    status: "ACCEPTED" | "COUNTER_OFFERED" | "REJECTED"
  ) => {
    if (!selectedOffer) return;
    try {
      const res = await authFetch(`/api/v1/commerce/offers/${selectedOffer.id}/decide`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          counterOfferedPrice:
            status === "COUNTER_OFFERED"
              ? Number((Number(counterPrice) / LKR_RATE_PER_USD).toFixed(2))
              : undefined,
          adminNotes: counterNotes,
        }),
      });
      if (res.ok) {
        message.success(`Offer marked as ${status}`);
        setSelectedOffer(null);
        void fetchCommerceData();
      } else {
        message.error("Failed to update offer status");
      }
    } catch {
      message.error("Error communicating with server");
    }
  };

  const openPromoModal = (promo?: PromotionRecord) => {
    if (promo) {
      const isPercent =
        promo.promoType === "PERCENTAGE_DISCOUNT" ||
        promo.promoType === "FIRST_ORDER" ||
        promo.promoType === "QUANTITY_DISCOUNT" ||
        promo.promoType === "BUNDLE_DISCOUNT";
      setEditingPromo(promo);
      setNewPromoTitle(promo.title);
      setNewPromoDesc(promo.description || "");
      setNewPromoType(promo.promoType);
      setNewPromoValue(
        isPercent
          ? Number(promo.discountValue) || 10
          : Math.round((Number(promo.discountValue) || 0) * LKR_RATE_PER_USD)
      );
      setNewPromoMinSpendLkr(
        Math.round((Number(promo.minPurchaseAmount) || 0) * LKR_RATE_PER_USD)
      );
      setNewPromoPriority(Number(promo.priority) || 5);
      setNewPromoStackable(promo.allowStacking !== false);
      setNewPromoIsActive(promo.isActive !== false);
    } else {
      setEditingPromo(null);
      setNewPromoTitle("");
      setNewPromoDesc("");
      setNewPromoType("PERCENTAGE_DISCOUNT");
      setNewPromoValue(10);
      setNewPromoMinSpendLkr(0);
      setNewPromoPriority(5);
      setNewPromoStackable(true);
      setNewPromoIsActive(true);
    }
    setNewPromoModal(true);
  };

  const handleSavePromo = async () => {
    if (!newPromoTitle.trim()) {
      message.warning("Title is required");
      return;
    }
    const isPercent =
      newPromoType === "PERCENTAGE_DISCOUNT" ||
      newPromoType === "FIRST_ORDER" ||
      newPromoType === "QUANTITY_DISCOUNT" ||
      newPromoType === "BUNDLE_DISCOUNT";
    const storedDiscountValue = isPercent
      ? Number(newPromoValue)
      : Math.round((Number(newPromoValue) / LKR_RATE_PER_USD) * 100) / 100;
    const storedMinUsd =
      Math.round((Number(newPromoMinSpendLkr) / LKR_RATE_PER_USD) * 100) / 100;

    try {
      const endpoint = editingPromo
        ? `/api/v1/commerce/promotions/${encodeURIComponent(editingPromo.id)}`
        : "/api/v1/commerce/promotions";
      const res = await authFetch(endpoint, {
        method: editingPromo ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newPromoTitle.trim(),
          description:
            newPromoDesc.trim() || `Architectural promotional rule: ${newPromoTitle.trim()}`,
          promoType: newPromoType,
          discountValue: storedDiscountValue,
          minPurchaseAmount: storedMinUsd,
          priority: Math.max(1, Number(newPromoPriority) || 5),
          allowStacking: newPromoStackable,
          isExclusive: !newPromoStackable,
          startDate: editingPromo?.startDate || new Date().toISOString(),
          endDate:
            editingPromo?.endDate ||
            new Date(Date.now() + 90 * 24 * 3600_000).toISOString(),
          isActive: newPromoIsActive,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 202 || data?.requiresApproval) {
        window.dispatchEvent(new CustomEvent(AD_APPROVALS_UPDATED_EVENT));
        message.info(
          data?.message || "Promotional rule submitted for Administrator approval."
        );
        setNewPromoModal(false);
        setEditingPromo(null);
        return;
      }
      if (res.ok) {
        message.success(
          data?.message ||
            (editingPromo ? "Promotion updated live" : "Promotion published live")
        );
        setNewPromoModal(false);
        setEditingPromo(null);
        void fetchCommerceData();
      } else {
        message.error(data?.message || "Failed to save promotion");
      }
    } catch {
      message.error("Error saving promotion");
    }
  };

  const handleTogglePromo = async (promo: PromotionRecord) => {
    try {
      const res = await authFetch(`/api/v1/commerce/promotions/${encodeURIComponent(promo.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !promo.isActive }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 202 || data?.requiresApproval) {
        window.dispatchEvent(new CustomEvent(AD_APPROVALS_UPDATED_EVENT));
        message.info(data?.message || "Promotion status update submitted for Administrator approval.");
        return;
      }
      if (res.ok) {
        message.success(!promo.isActive ? "Promotion activated live" : "Promotion paused live");
        void fetchCommerceData();
      } else {
        message.error(data?.message || "Failed to update promotion");
      }
    } catch {
      message.error("Error updating promotion");
    }
  };

  const handleDeletePromo = async (promoId: string) => {
    try {
      const res = await authFetch(`/api/v1/commerce/promotions/${encodeURIComponent(promoId)}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 202 || data?.requiresApproval) {
        window.dispatchEvent(new CustomEvent(AD_APPROVALS_UPDATED_EVENT));
        message.info(data?.message || "Promotion deletion submitted for Administrator approval.");
        return;
      }
      if (res.ok) {
        message.success("Promotion removed live");
        void fetchCommerceData();
      } else {
        message.error(data?.message || "Failed to delete promotion");
      }
    } catch {
      message.error("Error deleting promotion");
    }
  };

  const openCampaignModal = (camp?: MarketingCampaignRecord) => {
    if (camp) {
      setEditingCampaign(camp);
      setCampName(camp.name);
      setCampSlug(camp.slug);
      setCampTagline(camp.tagline || "");
      setCampTargetSegment(camp.targetSegment || "All Customers");
      setCampBadgeText(camp.discountBadgeText || "");
      setCampBudgetLkr(Math.round((Number(camp.budget) || 0) * LKR_RATE_PER_USD));
      setCampStatus(camp.status);
      setCampHighlightColor(normalizeHexColor(camp.highlightColor, "#0d9488"));
      setCampProductIds(Array.isArray(camp.promotionalProductIds) ? camp.promotionalProductIds : []);
    } else {
      setEditingCampaign(null);
      setCampName("");
      setCampSlug("");
      setCampTagline("");
      setCampTargetSegment("All Customers");
      setCampBadgeText("Seasonal LKR Event");
      setCampBudgetLkr(150000);
      setCampStatus("ACTIVE");
      setCampHighlightColor("#0d9488");
      setCampProductIds([]);
    }
    setCampaignModalOpen(true);
  };

  const toggleCampaignProductId = (productId: string) => {
    setCampProductIds((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId]
    );
  };

  const handleSaveCampaign = async () => {
    if (!campName.trim()) {
      message.warning("Campaign name is required");
      return;
    }
    const cleanSlug = (
      campSlug.trim() ||
      campName
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, "-")
        .replace(/^-|-$/g, "")
    );
    const budgetUsd = Math.round((Number(campBudgetLkr) / LKR_RATE_PER_USD) * 100) / 100;

    try {
      const endpoint = editingCampaign
        ? `/api/v1/commerce/campaigns/${encodeURIComponent(editingCampaign.id)}`
        : "/api/v1/commerce/campaigns";
      const res = await authFetch(endpoint, {
        method: editingCampaign ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: campName.trim(),
          slug: cleanSlug,
          tagline: campTagline.trim() || campName.trim(),
          targetSegment: campTargetSegment.trim() || "All Customers",
          discountBadgeText: campBadgeText.trim(),
          highlightColor: normalizeHexColor(campHighlightColor, "#0d9488"),
          promotionalProductIds: campProductIds,
          budget: budgetUsd,
          status: campStatus,
          startDate: editingCampaign?.startDate || new Date().toISOString(),
          endDate:
            editingCampaign?.endDate ||
            new Date(Date.now() + 90 * 24 * 3600_000).toISOString(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 202 || data?.requiresApproval) {
        window.dispatchEvent(new CustomEvent(AD_APPROVALS_UPDATED_EVENT));
        message.info(data?.message || "Campaign submitted for Administrator approval.");
        setCampaignModalOpen(false);
        setEditingCampaign(null);
        return;
      }
      if (res.ok) {
        window.dispatchEvent(new Event("innovista-campaigns-updated"));
        void refreshCampaigns();
        message.success(
          data?.message || (editingCampaign ? "Campaign updated live" : "Campaign launched live")
        );
        setCampaignModalOpen(false);
        setEditingCampaign(null);
        void fetchCommerceData();
      } else {
        message.error(data?.message || "Failed to save campaign");
      }
    } catch {
      message.error("Error saving campaign");
    }
  };

  const handleToggleCampaign = async (camp: MarketingCampaignRecord) => {
    const nextStatus = camp.status === "ACTIVE" ? "PAUSED" : "ACTIVE";
    try {
      const res = await authFetch(`/api/v1/commerce/campaigns/${encodeURIComponent(camp.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 202 || data?.requiresApproval) {
        window.dispatchEvent(new CustomEvent(AD_APPROVALS_UPDATED_EVENT));
        message.info(data?.message || "Campaign status change submitted for Admin approval.");
        return;
      }
      if (res.ok) {
        window.dispatchEvent(new Event("innovista-campaigns-updated"));
        void refreshCampaigns();
        message.success(nextStatus === "ACTIVE" ? "Campaign activated live" : "Campaign paused");
        void fetchCommerceData();
      } else {
        message.error(data?.message || "Failed to update campaign");
      }
    } catch {
      message.error("Error updating campaign");
    }
  };

  const handleDeleteCampaign = async (campaignId: string) => {
    try {
      const res = await authFetch(`/api/v1/commerce/campaigns/${encodeURIComponent(campaignId)}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 202 || data?.requiresApproval) {
        window.dispatchEvent(new CustomEvent(AD_APPROVALS_UPDATED_EVENT));
        message.info(data?.message || "Campaign removal submitted for Admin approval.");
        return;
      }
      if (res.ok) {
        window.dispatchEvent(new Event("innovista-campaigns-updated"));
        void refreshCampaigns();
        message.success("Campaign deleted live");
        void fetchCommerceData();
      } else {
        message.error(data?.message || "Failed to delete campaign");
      }
    } catch {
      message.error("Error deleting campaign");
    }
  };

  const handleQuickUpdateProductRule = async (
    item: UnifiedProduct,
    patch: Partial<
      Pick<
        UnifiedProduct,
        | "allowDirectCheckout"
        | "allowQuoteRequest"
        | "primaryAction"
        | "isPromotionalHighlight"
        | "promoHighlightColor"
        | "promoHighlightLabel"
      >
    >,
    successMsg: string
  ) => {
    setSavingProductId(item.id);
    const nextAllowCheckout =
      typeof patch.allowDirectCheckout === "boolean"
        ? patch.allowDirectCheckout
        : canProductDirectCheckout(item);
    const updated: UnifiedProduct = {
      ...item,
      ...patch,
      allowDirectCheckout: nextAllowCheckout,
      allowQuoteRequest: true,
      primaryAction: nextAllowCheckout
        ? item.primaryAction === "REQUEST_QUOTE" || item.primaryAction === "ADD_TO_QUOTE_CART"
          ? "ADD_TO_BAG"
          : item.primaryAction
        : "REQUEST_QUOTE",
    };

    try {
      await authFetch(`/api/v1/products/unified/${encodeURIComponent(item.id)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updated),
      });
      saveProductOverride(item.id, updated);
      await refreshCatalog();
      message.success(successMsg);
    } catch {
      saveProductOverride(item.id, updated);
      message.warning("Updated locally — server sync will retry on next refresh.");
    } finally {
      setSavingProductId(null);
    }
  };

  const openAdModal = (ad?: AdRecord) => {
    if (ad) {
      setEditingAd(ad);
      setAdTitle(ad.title);
      setAdHeadline(ad.headline);
      setAdSubheadline(ad.subheadline || "");
      setAdPlacement(ad.placement);
      setAdCtaText(ad.ctaText);
      setAdCtaUrl(ad.ctaUrl);
      setAdMediaUrl(ad.mediaUrl);
      setAdIsActive(ad.isActive);
    } else {
      setEditingAd(null);
      setAdTitle("Seasonal Showroom Banner");
      setAdHeadline("");
      setAdSubheadline("");
      setAdPlacement("HOMEPAGE_BANNER");
      setAdCtaText("Explore Offer");
      setAdCtaUrl("/shop");
      setAdMediaUrl("/assets/furnish/hero_furnish_teal_sofa_1796498688500.jpg");
      setAdIsActive(true);
    }
    setAdModalOpen(true);
  };

  const handleSaveAd = async () => {
    if (!adHeadline.trim()) {
      message.warning("Banner headline is required");
      return;
    }
    const payload = {
      title: adTitle.trim() || adHeadline.trim(),
      headline: adHeadline.trim(),
      subheadline: adSubheadline.trim(),
      placement: adPlacement,
      ctaText: adCtaText.trim() || "Explore",
      ctaUrl: adCtaUrl.trim() || "/shop",
      mediaUrl: adMediaUrl.trim() || "/assets/furnish/hero_furnish_teal_sofa_1796498688500.jpg",
      mediaType: "IMAGE" as const,
      isActive: adIsActive,
      startAt: editingAd?.startAt || new Date().toISOString(),
      endAt: editingAd?.endAt || new Date(Date.now() + 90 * 24 * 3600_000).toISOString(),
      priority: editingAd?.priority || 10,
    };
    try {
      const endpoint = editingAd
        ? `/api/v1/commerce/ads/${encodeURIComponent(editingAd.id)}`
        : "/api/v1/commerce/ads";
      const res = await authFetch(endpoint, {
        method: editingAd ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 202 || data?.requiresApproval) {
        window.dispatchEvent(new CustomEvent(AD_APPROVALS_UPDATED_EVENT));
        message.info(data?.message || "Storefront banner submitted for Administrator approval.");
        setAdModalOpen(false);
        return;
      }
      if (res.ok) {
        message.success(data?.message || (editingAd ? "Banner updated live" : "Banner published live"));
        setAdModalOpen(false);
        void fetchCommerceData();
      } else {
        message.error(data?.message || "Failed to save banner");
      }
    } catch {
      message.error("Error saving storefront banner");
    }
  };

  const handleToggleAd = async (ad: AdRecord) => {
    try {
      const res = await authFetch(`/api/v1/commerce/ads/${encodeURIComponent(ad.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !ad.isActive }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 202 || data?.requiresApproval) {
        window.dispatchEvent(new CustomEvent(AD_APPROVALS_UPDATED_EVENT));
        message.info(data?.message || "Banner status update submitted for Administrator approval.");
        return;
      }
      if (res.ok) {
        message.success(!ad.isActive ? "Banner activated live" : "Banner paused live");
        void fetchCommerceData();
      }
    } catch {
      message.error("Error updating banner");
    }
  };

  const handleDeleteAd = async (adId: string) => {
    try {
      const res = await authFetch(`/api/v1/commerce/ads/${encodeURIComponent(adId)}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 202 || data?.requiresApproval) {
        window.dispatchEvent(new CustomEvent(AD_APPROVALS_UPDATED_EVENT));
        message.info(data?.message || "Banner deletion submitted for Administrator approval.");
        return;
      }
      if (res.ok) {
        message.success("Banner removed live");
        void fetchCommerceData();
      }
    } catch {
      message.error("Error removing banner");
    }
  };

  const openPopupModal = (popup?: PopupRecord) => {
    if (popup) {
      setEditingPopup(popup);
      setPopupTitle(popup.title);
      setPopupHeadline(popup.headline);
      setPopupBody(popup.bodyText);
      setPopupLocation(popup.displayLocation);
      setPopupTiming(popup.triggerTiming);
      setPopupPromoCode(popup.promotionCode || "");
      setPopupActionText(popup.actionButtonText);
      setPopupActionUrl(popup.actionUrl || "/shop");
      setPopupIsActive(popup.isActive);
    } else {
      setEditingPopup(null);
      setPopupTitle("Promotional Popup");
      setPopupHeadline("");
      setPopupBody("");
      setPopupLocation("HOMEPAGE_ONLY");
      setPopupTiming("DELAY_10S");
      setPopupPromoCode("");
      setPopupActionText("Claim Offer");
      setPopupActionUrl("/shop");
      setPopupIsActive(true);
    }
    setPopupModalOpen(true);
  };

  const handleSavePopup = async () => {
    if (!popupHeadline.trim()) {
      message.warning("Popup headline is required");
      return;
    }
    const payload = {
      title: popupTitle.trim() || popupHeadline.trim(),
      headline: popupHeadline.trim(),
      bodyText: popupBody.trim() || popupHeadline.trim(),
      displayLocation: popupLocation,
      triggerTiming: popupTiming,
      customerSegment: editingPopup?.customerSegment || ("ALL" as const),
      frequency: editingPopup?.frequency || ("ONCE_PER_SESSION" as const),
      dismissalBehavior: editingPopup?.dismissalBehavior || ("DISMISS_7D" as const),
      promotionCode: popupPromoCode.trim().toUpperCase() || undefined,
      actionButtonText: popupActionText.trim() || "Claim Offer",
      actionUrl: popupActionUrl.trim() || "/shop",
      expiresAt: editingPopup?.expiresAt || new Date(Date.now() + 90 * 24 * 3600_000).toISOString(),
      isActive: popupIsActive,
    };
    try {
      const endpoint = editingPopup
        ? `/api/v1/commerce/popups/${encodeURIComponent(editingPopup.id)}`
        : "/api/v1/commerce/popups";
      const res = await authFetch(endpoint, {
        method: editingPopup ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 202 || data?.requiresApproval) {
        window.dispatchEvent(new CustomEvent(AD_APPROVALS_UPDATED_EVENT));
        message.info(data?.message || "Interactive popup submitted for Administrator approval.");
        setPopupModalOpen(false);
        return;
      }
      if (res.ok) {
        message.success(data?.message || (editingPopup ? "Popup updated live" : "Popup published live"));
        setPopupModalOpen(false);
        void fetchCommerceData();
      } else {
        message.error(data?.message || "Failed to save popup");
      }
    } catch {
      message.error("Error saving interactive popup");
    }
  };

  const handleTogglePopup = async (popup: PopupRecord) => {
    try {
      const res = await authFetch(`/api/v1/commerce/popups/${encodeURIComponent(popup.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !popup.isActive }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 202 || data?.requiresApproval) {
        window.dispatchEvent(new CustomEvent(AD_APPROVALS_UPDATED_EVENT));
        message.info(data?.message || "Popup status update submitted for Administrator approval.");
        return;
      }
      if (res.ok) {
        message.success(!popup.isActive ? "Popup activated live" : "Popup paused live");
        void fetchCommerceData();
      }
    } catch {
      message.error("Error updating popup");
    }
  };

  const handleDeletePopup = async (popupId: string) => {
    try {
      const res = await authFetch(`/api/v1/commerce/popups/${encodeURIComponent(popupId)}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 202 || data?.requiresApproval) {
        window.dispatchEvent(new CustomEvent(AD_APPROVALS_UPDATED_EVENT));
        message.info(data?.message || "Popup deletion submitted for Administrator approval.");
        return;
      }
      if (res.ok) {
        message.success("Popup removed live");
        void fetchCommerceData();
      }
    } catch {
      message.error("Error removing popup");
    }
  };

  return (
    <AdminPortalShell
      sectionTitle="Advanced Commerce & Marketing Hub"
      sectionSubtitle="Phases 041-050: Multi-tier cart, dynamic checkout rules, promotions engine, coupons, bidding, ads & SEO guides"
      actions={[
        {
          label: "Refresh Hub",
          icon: <FiRefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />,
          onClick: fetchCommerceData,
        },
      ]}
    >
      <div className="flex flex-col gap-6">
        {/* Hub KPI Metrics */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="border-teal-200 bg-teal-50/20">
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase">Active Promotions</p>
              <p className="text-2xl font-extrabold text-teal-800 mt-1">
                {promotions.filter((p) => p.isActive).length}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">Stacking & priority enforced</p>
            </div>
          </Card>

          <Card className="border-amber-200 bg-amber-50/20">
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase">Pending Offers</p>
              <p className="text-2xl font-extrabold text-amber-800 mt-1">
                {offers.filter((o) => o.status === "PENDING_REVIEW" || o.status === "COUNTER_OFFERED").length}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">Margin floor protected</p>
            </div>
          </Card>

          <Card className="border-sky-200 bg-sky-50/20">
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase">Live Bidding Auctions</p>
              <p className="text-2xl font-extrabold text-sky-800 mt-1">
                {auctions.filter((a) => a.status === "LIVE").length}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">Clearance & display samples</p>
            </div>
          </Card>

          <Card className="border-purple-200 bg-purple-50/20">
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase">Marketing Campaigns</p>
              <p className="text-2xl font-extrabold text-purple-800 mt-1">
                {campaigns.filter((c) => c.status === "ACTIVE").length}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">UTM conversion tracked</p>
            </div>
          </Card>
        </div>

        {/* Tab Controls */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-2 border-b border-slate-200 text-xs">
          {[
            { key: "promotions", label: "Promotions (043)", icon: FiPercent },
            { key: "product_controls", label: "Checkout & Promo Items", icon: FiSliders },
            { key: "campaigns", label: "Campaigns & Colors (049)", icon: FiCompass },
            { key: "coupons", label: "Coupons (044)", icon: FiTag },
            { key: "offers", label: "Make-an-Offer (045)", icon: FiDollarSign },
            { key: "auctions", label: "Bidding Auctions (046)", icon: FiTrendingUp },
            { key: "ads", label: "Ads & Placements (047)", icon: FiTv },
            { key: "popups", label: "Popups & Anti-Obstruction (048)", icon: FiMessageSquare },
            { key: "guides", label: "SEO & Style Guides (050)", icon: FiBookOpen },
            { key: "carts", label: "Cart & Checkout Rules (041/042)", icon: FiShoppingBag },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key as typeof activeTab)}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-lg font-medium whitespace-nowrap transition-colors ${
                  active
                    ? "bg-slate-900 text-white shadow-sm"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Approval Queue Banner on Marketing & Ads Tabs */}
        {(activeTab === "promotions" ||
          activeTab === "coupons" ||
          activeTab === "ads" ||
          activeTab === "popups" ||
          activeTab === "campaigns") && (
          <AdApprovalQueuePanel compact onApproved={() => void fetchCommerceData()} />
        )}

        {/* TAB 1: PROMOTIONS */}
        {activeTab === "promotions" && (
          <div className="space-y-6">
            <Card
              title="Storefront Promo Cards & Auto Rules (LKR)"
              subtitle="Set up Automatic (item, timeframe, account tier, free delivery) or Claimable wallet promo cards for Storefront & Checkout"
              action={
                <Button
                  size="sm"
                  variant="primary"
                  onClick={() => {
                    setEditingPromoCard(null);
                    setPromoModalInitialSection("details");
                    setPromoCardModalOpen(true);
                  }}
                >
                  <FiPlus className="w-3.5 h-3.5 mr-1" />{" "}
                  {isAdmin ? "New Promo Card" : "Submit Promo Card"}
                </Button>
              }
            >
              <DataTable<PromoOfferItem>
                data={promoCards}
                keyExtractor={(c) => c.id}
                columns={[
                  {
                    key: "code",
                    header: "Promo Card & Code",
                    render: (c) => (
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono font-bold text-xs text-teal-900 bg-teal-50 px-1.5 py-0.5 rounded border border-teal-200">
                            {c.code}
                          </span>
                          <span className="font-semibold text-slate-900">{c.title}</span>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">{c.description}</p>
                      </div>
                    ),
                  },
                  {
                    key: "colors",
                    header: "Ticket Gradient",
                    render: (c) => (
                      <PromoTicketQuickColorPicker
                        card={c}
                        busy={updatingPaletteCardId === c.id}
                        onSelectPreset={(preset) => handleQuickUpdatePromoPalette(c, preset)}
                        onOpenCustomEditor={() => {
                          setEditingPromoCard(c);
                          setPromoModalInitialSection("colors");
                          setPromoCardModalOpen(true);
                        }}
                      />
                    ),
                  },
                  {
                    key: "mode",
                    header: "Mode / Rule",
                    render: (c) => (
                      <div className="flex flex-col gap-0.5 text-[11px]">
                        <Badge tone={c.claimMode === "AUTOMATIC" ? "brand" : "info"}>
                          {c.claimMode === "AUTOMATIC" ? "Auto-Applied" : "Sign-In & Claim"}
                        </Badge>
                        <span className="text-slate-500">{c.ruleType.replace(/_/g, " ")}</span>
                      </div>
                    ),
                  },
                  {
                    key: "discount",
                    header: "LKR Offer / Min Spend",
                    render: (c) => (
                      <div className="text-xs">
                        <div className="font-bold text-slate-900">
                          {c.discountDisplay} {c.discountSuffix}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          Min: {formatLkr(c.minSpendLkr)}
                        </div>
                      </div>
                    ),
                  },
                  {
                    key: "scope",
                    header: "Item / Account Scope",
                    render: (c) => (
                      <div className="text-[11px] text-slate-600 max-w-[180px]">
                        <div className="truncate">{c.eligibleCategory}</div>
                        {c.eligibleAccountRoles && c.eligibleAccountRoles.length > 0 && (
                          <div className="text-amber-700 font-medium truncate">
                            Roles: {c.eligibleAccountRoles.join(", ")}
                          </div>
                        )}
                      </div>
                    ),
                  },
                  {
                    key: "status",
                    header: "Status",
                    render: (c) => (
                      <Badge tone={c.isActive !== false ? "success" : "neutral"} dot>
                        {c.isActive !== false ? "Active" : "Paused"}
                      </Badge>
                    ),
                  },
                  {
                    key: "actions",
                    header: "Actions",
                    align: "right",
                    render: (c) => (
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setEditingPromoCard(c);
                            setPromoModalInitialSection("details");
                            setPromoCardModalOpen(true);
                          }}
                          title="Edit promo card"
                        >
                          <FiEdit2 className="w-3.5 h-3.5 mr-1" />
                          Edit
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => void handleTogglePromoCard(c)}
                          title={c.isActive !== false ? "Pause promo card" : "Activate promo card"}
                        >
                          {c.isActive !== false ? (
                            <FiPauseCircle className="w-3.5 h-3.5" />
                          ) : (
                            <FiPlayCircle className="w-3.5 h-3.5" />
                          )}
                        </Button>
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() => void handleDeletePromoCard(c.id)}
                          title="Remove promo card"
                        >
                          <FiTrash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    ),
                  },
                ]}
              />
            </Card>

            <Card
              title="Configurable Promotions & Discount Rules"
              subtitle="Percentage, fixed, volume bulk discounts, room bundle discounts, and clearance offers"
              action={
                <Button size="sm" variant="primary" onClick={() => openPromoModal()}>
                  <FiPlus className="w-3.5 h-3.5 mr-1" />{" "}
                  {isAdmin ? "New Promotion" : "Submit Promotion"}
                </Button>
              }
            >
            <DataTable<PromotionRecord>
              data={promotions}
              keyExtractor={(p) => p.id}
              columns={[
                {
                  key: "title",
                  header: "Promotion Name",
                  render: (p) => (
                    <div>
                      <span className="font-semibold text-slate-900">{p.title}</span>
                      <p className="text-xs text-slate-500 mt-0.5">{p.description}</p>
                    </div>
                  ),
                },
                {
                  key: "promoType",
                  header: "Type",
                  render: (p) => <Badge tone="brand">{p.promoType.replace(/_/g, " ")}</Badge>,
                },
                {
                  key: "discountValue",
                  header: "Discount",
                  render: (p) => (
                    <span className="font-bold text-slate-800">
                      {p.promoType === "PERCENTAGE_DISCOUNT" ||
                      p.promoType === "FIRST_ORDER" ||
                      p.promoType === "QUANTITY_DISCOUNT" ||
                      p.promoType === "BUNDLE_DISCOUNT"
                        ? `${p.discountValue}%`
                        : formatLkr(Math.round(p.discountValue * LKR_RATE_PER_USD))}
                    </span>
                  ),
                },
                {
                  key: "priority",
                  header: "Priority / Stacking",
                  render: (p) => (
                    <div className="text-xs">
                      <span className="font-mono text-slate-700">P{p.priority}</span>
                      <span className="text-slate-400 mx-1">·</span>
                      <span className={p.allowStacking ? "text-emerald-600 font-medium" : "text-slate-400"}>
                        {p.allowStacking ? "Stackable" : "Exclusive"}
                      </span>
                    </div>
                  ),
                },
                {
                  key: "status",
                  header: "Status",
                  render: (p) => <Badge tone={p.isActive ? "success" : "neutral"} dot>{p.isActive ? "Active" : "Paused"}</Badge>,
                },
                {
                  key: "actions",
                  header: "Actions",
                  align: "right",
                  render: (p) => (
                    <div className="flex items-center justify-end gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => openPromoModal(p)}
                        title="Edit promotion"
                      >
                        <FiEdit2 className="w-3.5 h-3.5 mr-1" />
                        Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void handleTogglePromo(p)}
                        title={p.isActive ? "Pause promotion" : "Activate promotion"}
                      >
                        {p.isActive ? <FiPauseCircle className="w-3.5 h-3.5" /> : <FiPlayCircle className="w-3.5 h-3.5" />}
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() => void handleDeletePromo(p.id)}
                        title="Delete promotion"
                      >
                        <FiTrash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  ),
                },
              ]}
            />
          </Card>
          </div>
        )}

        {/* TAB: CHECKOUT PERMISSIONS & PROMO HIGHLIGHTS (CHAIRS & SOFAS) */}
        {activeTab === "product_controls" && (
          <Card
            title="Chair & Sofa Checkout Permissions & Promotional Highlights"
            subtitle="Choose which products allow direct checkout (Request for Quotation is always enabled for every item) and highlight promotional items manually or via linked campaigns."
            action={
              <Button size="sm" variant="outline" onClick={() => setActiveTab("campaigns")}>
                <FiCompass className="w-3.5 h-3.5 mr-1" />
                Manage Campaign Colors
              </Button>
            }
          >
            <DataTable<UnifiedProduct>
              data={chairAndSofaProducts}
              keyExtractor={(p) => p.id}
              columns={[
                {
                  key: "product",
                  header: "Chair / Sofa Product",
                  render: (p) => (
                    <div className="flex items-center gap-2.5">
                      <img
                        src={p.coverImage}
                        alt={p.title}
                        className="w-10 h-10 rounded-lg object-cover border border-slate-200 shrink-0"
                      />
                      <div>
                        <div className="font-bold text-slate-900">{p.title}</div>
                        <div className="text-[11px] text-slate-500">
                          {p.category} · {fmtLkr(p.price)}
                        </div>
                      </div>
                    </div>
                  ),
                },
                {
                  key: "checkout_mode",
                  header: "Direct Checkout vs Quote",
                  render: (p) => {
                    const directAllowed = canProductDirectCheckout(p);
                    const busy = savingProductId === p.id;
                    return (
                      <div className="flex flex-col gap-1.5">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              void handleQuickUpdateProductRule(
                                p,
                                { allowDirectCheckout: true },
                                `${p.title}: Direct Checkout & Request Quote enabled`
                              )
                            }
                            className={`px-2.5 py-1 rounded-md text-[11px] font-bold border cursor-pointer transition-colors ${
                              directAllowed
                                ? "bg-emerald-600 text-white border-emerald-600"
                                : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                            }`}
                          >
                            Direct Checkout
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              void handleQuickUpdateProductRule(
                                p,
                                { allowDirectCheckout: false },
                                `${p.title}: Set to Request for Quotation Only`
                              )
                            }
                            className={`px-2.5 py-1 rounded-md text-[11px] font-bold border cursor-pointer transition-colors ${
                              !directAllowed
                                ? "bg-amber-600 text-white border-amber-600"
                                : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                            }`}
                          >
                            Quote Only
                          </button>
                        </div>
                        <span className="text-[10px] text-teal-700 font-semibold">
                          ✓ Request for Quotation always enabled
                        </span>
                      </div>
                    );
                  },
                },
                {
                  key: "campaign_link",
                  header: "Linked Campaign Highlight",
                  render: (p) => {
                    const campHighlight = resolveProductPromoHighlight(
                      p.id,
                      { isPromotionalHighlight: false },
                      campaigns
                    );
                    if (!campHighlight) {
                      return (
                        <span className="text-[11px] text-slate-400">No active campaign linked</span>
                      );
                    }
                    return (
                      <div
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-bold"
                        style={{
                          backgroundColor: hexToRgba(campHighlight.color, 0.12),
                          borderColor: campHighlight.color,
                          color: "#0f172a",
                        }}
                      >
                        <span
                          className="w-3 h-3 rounded-full shrink-0 border border-white"
                          style={{ backgroundColor: campHighlight.color }}
                        />
                        <span>{campHighlight.campaignName}</span>
                      </div>
                    );
                  },
                },
                {
                  key: "manual_promo",
                  header: "Manual Promo Highlight & Color",
                  render: (p) => {
                    const isHighlighted = Boolean(p.isPromotionalHighlight);
                    const color = normalizeHexColor(p.promoHighlightColor, "#d97706");
                    const labelValue =
                      productLabelDrafts[p.id] ?? p.promoHighlightLabel ?? "Featured Deal";
                    const busy = savingProductId === p.id;

                    return (
                      <div className="flex flex-col gap-1.5 min-w-[230px]">
                        <div className="flex items-center gap-2">
                          <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800 cursor-pointer">
                            <input
                              type="checkbox"
                              disabled={busy}
                              checked={isHighlighted}
                              onChange={(e) =>
                                void handleQuickUpdateProductRule(
                                  p,
                                  {
                                    isPromotionalHighlight: e.target.checked,
                                    promoHighlightColor: color,
                                    promoHighlightLabel: labelValue.trim() || "Featured Deal",
                                  },
                                  e.target.checked
                                    ? `${p.title} highlighted as promotional item`
                                    : `${p.title} manual highlight removed`
                                )
                              }
                            />
                            <span>{isHighlighted ? "Highlighted" : "Off"}</span>
                          </label>

                          {isHighlighted && (
                            <>
                              <input
                                type="color"
                                value={color}
                                disabled={busy}
                                onChange={(e) =>
                                  void handleQuickUpdateProductRule(
                                    p,
                                    {
                                      isPromotionalHighlight: true,
                                      promoHighlightColor: e.target.value,
                                      promoHighlightLabel: labelValue.trim() || "Featured Deal",
                                    },
                                    `${p.title} highlight color updated`
                                  )
                                }
                                className="w-7 h-6 rounded border border-slate-300 cursor-pointer bg-white"
                                title="Pick highlight color"
                              />
                              <span
                                className="px-2 py-0.5 rounded text-[10px] font-bold uppercase truncate max-w-[110px]"
                                style={{
                                  backgroundColor: color,
                                  color: getContrastTextColor(color),
                                }}
                              >
                                {labelValue || "Featured"}
                              </span>
                            </>
                          )}
                        </div>

                        {isHighlighted && (
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={labelValue}
                              onChange={(e) =>
                                setProductLabelDrafts((prev) => ({
                                  ...prev,
                                  [p.id]: e.target.value,
                                }))
                              }
                              onBlur={() => {
                                if ((productLabelDrafts[p.id] ?? "") !== (p.promoHighlightLabel ?? "")) {
                                  void handleQuickUpdateProductRule(
                                    p,
                                    {
                                      isPromotionalHighlight: true,
                                      promoHighlightColor: color,
                                      promoHighlightLabel: labelValue.trim() || "Featured Deal",
                                    },
                                    `${p.title} promo label saved`
                                  );
                                }
                              }}
                              placeholder="Highlight badge label"
                              className="flex-1 px-2 py-1 rounded border border-slate-200 text-[11px] bg-white"
                            />
                            <div className="flex items-center gap-1">
                              {CAMPAIGN_HIGHLIGHT_COLOR_PRESETS.slice(0, 5).map((preset) => (
                                <button
                                  key={preset.hex}
                                  type="button"
                                  disabled={busy}
                                  onClick={() =>
                                    void handleQuickUpdateProductRule(
                                      p,
                                      {
                                        isPromotionalHighlight: true,
                                        promoHighlightColor: preset.hex,
                                        promoHighlightLabel: labelValue.trim() || "Featured Deal",
                                      },
                                      `${p.title} set to ${preset.label}`
                                    )
                                  }
                                  className="w-4 h-4 rounded-full border border-white shadow-xs cursor-pointer"
                                  style={{ backgroundColor: preset.hex }}
                                  title={preset.label}
                                />
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  },
                },
              ]}
            />
          </Card>
        )}

        {/* TAB 2: COUPONS */}
        {activeTab === "coupons" && (
          <Card
            title="Coupon Management & Redemption History"
            subtitle="Usage limits, customer eligibility restrictions, minimum thresholds, and redemption audit"
            action={
              <Button size="sm" variant="primary" onClick={() => openCouponModal()}>
                <FiPlus className="w-3.5 h-3.5 mr-1" />{" "}
                {isAdmin ? "New Coupon" : "Submit Coupon"}
              </Button>
            }
          >
            <DataTable<CouponRecord>
              data={coupons}
              keyExtractor={(c) => c.code}
              columns={[
                {
                  key: "code",
                  header: "Coupon Code",
                  render: (c) => (
                    <div>
                      <span className="font-mono font-bold text-teal-800 bg-teal-50 px-2 py-0.5 rounded border border-teal-200">
                        {c.code}
                      </span>
                      <p className="text-xs text-slate-500 mt-1">{c.description}</p>
                    </div>
                  ),
                },
                {
                  key: "discount",
                  header: "Value",
                  render: (c) => (
                    <span className="font-bold text-slate-800">
                      {c.discountType === "PERCENTAGE"
                        ? `${c.discountValue}% OFF`
                        : `${formatLkr(Math.round(c.discountValue * LKR_RATE_PER_USD))} FLAT`}
                    </span>
                  ),
                },
                {
                  key: "minPurchase",
                  header: "Min Order",
                  render: (c) => <span>{formatLkr(Math.round(c.minPurchaseAmount * LKR_RATE_PER_USD))}</span>,
                },
                {
                  key: "redemptions",
                  header: "Redemptions",
                  render: (c) => (
                    <span className="text-xs text-slate-700">
                      <span className="font-semibold text-slate-900">{c.currentRedemptions}</span> / {c.maxRedemptions}
                    </span>
                  ),
                },
                {
                  key: "status",
                  header: "Status",
                  render: (c) => <Badge tone={c.isActive ? "success" : "neutral"} dot>{c.isActive ? "Active" : "Inactive"}</Badge>,
                },
                {
                  key: "actions",
                  header: "Actions",
                  align: "right",
                  render: (c) => (
                    <div className="flex items-center justify-end gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => openCouponModal(c)}
                        title="Edit coupon"
                      >
                        <FiEdit2 className="w-3.5 h-3.5 mr-1" />
                        Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void handleToggleCoupon(c)}
                        title={c.isActive ? "Pause coupon" : "Activate coupon"}
                      >
                        {c.isActive ? <FiPauseCircle className="w-3.5 h-3.5" /> : <FiPlayCircle className="w-3.5 h-3.5" />}
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() => void handleDeleteCoupon(c.code)}
                        title="Delete coupon"
                      >
                        <FiTrash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  ),
                },
              ]}
            />
          </Card>
        )}

        {/* TAB 3: MAKE AN OFFER */}
        {activeTab === "offers" && (
          <Card
            title="Negotiated Product Offers (Phase 045)"
            subtitle="Customer-proposed pricing, margin limits, counteroffers, and executive director approvals"
          >
            <DataTable<NegotiatedOfferRecord>
              data={offers}
              keyExtractor={(o) => o.id}
              columns={[
                {
                  key: "offerNumber",
                  header: "Offer Ref",
                  render: (o) => (
                    <div>
                      <span className="font-mono font-bold text-slate-900">{o.offerNumber}</span>
                      <p className="text-xs text-slate-500">{o.productName} (Qty: {o.quantity})</p>
                    </div>
                  ),
                },
                {
                  key: "pricing",
                  header: "Catalog vs Offer",
                  render: (o) => (
                    <div className="text-xs">
                      <div>Catalog: <span className="line-through text-slate-400">{fmtLkr(o.catalogPrice)}</span></div>
                      <div className="font-bold text-teal-800">Offered: {fmtLkr(o.customerOfferedPrice)}</div>
                      {o.counterOfferedPrice && (
                        <div className="font-medium text-amber-700">Counter: {fmtLkr(o.counterOfferedPrice)}</div>
                      )}
                    </div>
                  ),
                },
                {
                  key: "client",
                  header: "Customer",
                  render: (o) => (
                    <div className="text-xs">
                      <div className="font-medium text-slate-900">{o.customerName}</div>
                      <div className="text-slate-500">{o.customerEmail}</div>
                    </div>
                  ),
                },
                {
                  key: "status",
                  header: "Status",
                  render: (o) => (
                    <Badge
                      tone={
                        o.status === "ACCEPTED"
                          ? "success"
                          : o.status === "COUNTER_OFFERED"
                          ? "warning"
                          : o.status === "REJECTED"
                          ? "danger"
                          : "brand"
                      }
                      dot
                    >
                      {o.status.replace(/_/g, " ")}
                    </Badge>
                  ),
                },
                {
                  key: "actions",
                  header: "Actions",
                  align: "right",
                  render: (o) => (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setSelectedOffer(o);
                        setCounterPrice(
                          Math.round((o.counterOfferedPrice || o.catalogPrice * 0.9) * LKR_RATE_PER_USD)
                        );
                        setCounterNotes(o.adminNotes || "");
                      }}
                    >
                      Review Offer
                    </Button>
                  ),
                },
              ]}
            />
          </Card>
        )}

        {/* TAB 4: BIDDING AUCTIONS */}
        {activeTab === "auctions" && (
          <Card
            title="Controlled Bidding & Clearance Auctions (Phase 046)"
            subtitle="Transparent showroom sample auctions with verified conditions, increments, and winner sign-off"
          >
            <DataTable<AuctionItemRecord>
              data={auctions}
              keyExtractor={(a) => a.id}
              columns={[
                {
                  key: "productName",
                  header: "Auction Lot",
                  render: (a) => (
                    <div className="flex items-center gap-3">
                      <img src={a.productImage} alt={a.productName} className="w-10 h-10 rounded-lg object-cover border border-slate-200" />
                      <div>
                        <span className="font-semibold text-slate-900">{a.productName}</span>
                        <p className="text-xs text-slate-500">{a.auctionCode} · {a.conditionDescription}</p>
                      </div>
                    </div>
                  ),
                },
                {
                  key: "currentLeadingBid",
                  header: "Leading Bid",
                  render: (a) => (
                    <div className="text-xs">
                      <div className="font-extrabold text-teal-800 text-sm">{fmtLkr(a.currentLeadingBid)}</div>
                      <div className="text-slate-400">Min inc: +{fmtLkr(a.minimumBidIncrement)}</div>
                    </div>
                  ),
                },
                {
                  key: "totalBidsCount",
                  header: "Bids Placed",
                  render: (a) => <span className="font-semibold text-slate-700">{a.totalBidsCount} bids</span>,
                },
                {
                  key: "status",
                  header: "Auction Status",
                  render: (a) => <Badge tone={a.status === "LIVE" ? "success" : "neutral"} dot>{a.status}</Badge>,
                },
              ]}
            />
          </Card>
        )}

        {/* TAB 5: ADS */}
        {activeTab === "ads" && (
          <div className="space-y-6">
            <TopRibbonEditor />
            <Card
              title="Advertisement Management & Placement Engine (Phase 047)"
              subtitle="Homepage banners, category ribbons, announcement bars, promotional sliders, and CTR telemetry"
              action={
                <Button size="sm" variant="primary" onClick={() => openAdModal()}>
                  <FiPlus className="w-3.5 h-3.5 mr-1" />{" "}
                  {isAdmin ? "Publish Banner Ad" : "Submit Banner Ad"}
                </Button>
              }
            >
            <DataTable<AdRecord>
              data={ads}
              keyExtractor={(ad) => ad.id}
              columns={[
                {
                  key: "headline",
                  header: "Ad Creative",
                  render: (ad) => (
                    <div>
                      <span className="font-bold text-slate-900">{ad.headline}</span>
                      <p className="text-xs text-slate-500 mt-0.5">{ad.subheadline || ad.title}</p>
                      <div className="text-[11px] font-mono text-teal-700 mt-1">CTA: {ad.ctaText} → {ad.ctaUrl}</div>
                    </div>
                  ),
                },
                {
                  key: "placement",
                  header: "Placement",
                  render: (ad) => <Badge tone="info">{ad.placement.replace(/_/g, " ")}</Badge>,
                },
                {
                  key: "performance",
                  header: "CTR & Telemetry",
                  render: (ad) => {
                    const ctr = ad.impressions > 0 ? ((ad.clicks / ad.impressions) * 100).toFixed(1) : "0.0";
                    return (
                      <div className="text-xs">
                        <div>{ad.impressions.toLocaleString()} imp · {ad.clicks.toLocaleString()} clicks</div>
                        <div className="font-semibold text-emerald-700">{ctr}% CTR ({ad.conversions} orders)</div>
                      </div>
                    );
                  },
                },
                {
                  key: "status",
                  header: "Status",
                  render: (ad) => <Badge tone={ad.isActive ? "success" : "neutral"} dot>{ad.isActive ? "Active" : "Draft"}</Badge>,
                },
                {
                  key: "actions",
                  header: "Actions",
                  align: "right",
                  render: (ad) => (
                    <div className="flex items-center justify-end gap-1.5">
                      <Button size="sm" variant="outline" onClick={() => openAdModal(ad)} title="Edit banner">
                        <FiEdit2 className="w-3.5 h-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void handleToggleAd(ad)}
                        title={ad.isActive ? "Pause banner" : "Activate banner"}
                      >
                        {ad.isActive ? <FiPauseCircle className="w-3.5 h-3.5" /> : <FiPlayCircle className="w-3.5 h-3.5" />}
                      </Button>
                      <Button size="sm" variant="danger" onClick={() => void handleDeleteAd(ad.id)} title="Remove banner">
                        <FiTrash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  ),
                },
              ]}
            />
            </Card>
          </div>
        )}

        {/* TAB 6: POPUPS */}
        {activeTab === "popups" && (
          <Card
            title="Interactive Popup Manager with Non-Obstruction Rule (Phase 048)"
            subtitle="Strict architectural rule: Popups are hard-coded to never obstruct cart, checkout, or payment gateways"
            action={
              <Button size="sm" variant="primary" onClick={() => openPopupModal()}>
                <FiPlus className="w-3.5 h-3.5 mr-1" />{" "}
                {isAdmin ? "Publish Popup" : "Submit Popup"}
              </Button>
            }
          >
            <DataTable<PopupRecord>
              data={popups}
              keyExtractor={(p) => p.id}
              columns={[
                {
                  key: "title",
                  header: "Popup Content",
                  render: (p) => (
                    <div>
                      <span className="font-bold text-slate-900">{p.title}</span>
                      <p className="text-xs text-slate-600 mt-0.5 font-medium">{p.headline}</p>
                      <p className="text-xs text-slate-400 mt-0.5 line-clamp-1">{p.bodyText}</p>
                    </div>
                  ),
                },
                {
                  key: "rules",
                  header: "Display Location & Timing",
                  render: (p) => (
                    <div className="text-xs">
                      <div>Location: <span className="font-medium text-slate-800">{p.displayLocation}</span></div>
                      <div>Trigger: <span className="font-medium text-slate-800">{p.triggerTiming}</span></div>
                      <div className="text-emerald-700 font-semibold mt-0.5">✓ Checkout Suppressed</div>
                    </div>
                  ),
                },
                {
                  key: "frequency",
                  header: "Frequency / Dismissal",
                  render: (p) => (
                    <span className="text-xs text-slate-600">
                      {p.frequency} · {p.dismissalBehavior}
                    </span>
                  ),
                },
                {
                  key: "status",
                  header: "Status",
                  render: (p) => <Badge tone={p.isActive ? "success" : "neutral"} dot>{p.isActive ? "Live" : "Paused"}</Badge>,
                },
                {
                  key: "actions",
                  header: "Actions",
                  align: "right",
                  render: (p) => (
                    <div className="flex items-center justify-end gap-1.5">
                      <Button size="sm" variant="outline" onClick={() => openPopupModal(p)} title="Edit popup">
                        <FiEdit2 className="w-3.5 h-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void handleTogglePopup(p)}
                        title={p.isActive ? "Pause popup" : "Activate popup"}
                      >
                        {p.isActive ? <FiPauseCircle className="w-3.5 h-3.5" /> : <FiPlayCircle className="w-3.5 h-3.5" />}
                      </Button>
                      <Button size="sm" variant="danger" onClick={() => void handleDeletePopup(p.id)} title="Remove popup">
                        <FiTrash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  ),
                },
              ]}
            />
          </Card>
        )}

        {/* TAB 7: CAMPAIGNS */}
        {activeTab === "campaigns" && (
          <Card
            title="Marketing Campaign Management (Phase 049)"
            subtitle="Landing pages, customer segmentation, UTM parameters, and ROI conversion reports"
            action={
              <Button size="sm" variant="primary" onClick={() => openCampaignModal()}>
                <FiPlus className="w-3.5 h-3.5 mr-1" />{" "}
                {isAdmin ? "New Campaign" : "Submit Campaign"}
              </Button>
            }
          >
            <DataTable<MarketingCampaignRecord>
              data={campaigns}
              keyExtractor={(c) => c.id}
              columns={[
                {
                  key: "name",
                  header: "Campaign",
                  render: (c) => (
                    <div>
                      <span className="font-bold text-slate-900">{c.name}</span>
                      <p className="text-xs text-slate-500 mt-0.5">{c.tagline}</p>
                      <div className="text-[11px] font-mono text-teal-700 mt-1">/{c.slug} · UTM: {c.trackingParameters.utmCampaign}</div>
                    </div>
                  ),
                },
                {
                  key: "segment",
                  header: "Target Segment",
                  render: (c) => <span className="text-xs text-slate-700">{c.targetSegment}</span>,
                },
                {
                  key: "highlight",
                  header: "Highlight Color & Linked Items",
                  render: (c) => {
                    const color = normalizeHexColor(c.highlightColor, "#0d9488");
                    const linkedIds = Array.isArray(c.promotionalProductIds) ? c.promotionalProductIds : [];
                    return (
                      <div className="space-y-1 text-xs">
                        <div className="inline-flex items-center gap-1.5">
                          <span
                            className="w-4 h-4 rounded-full border border-slate-200 shrink-0"
                            style={{ backgroundColor: color }}
                          />
                          <span className="font-mono text-[11px] font-bold text-slate-700">
                            {color.toUpperCase()}
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {linkedIds.length === 0 ? (
                            <span className="text-[11px] text-slate-400">No items linked</span>
                          ) : (
                            linkedIds.map((pid) => {
                              const found = chairAndSofaProducts.find(
                                (p) => p.id.toLowerCase() === pid.toLowerCase()
                              );
                              return (
                                <span
                                  key={pid}
                                  className="px-1.5 py-0.5 rounded text-[10px] font-bold"
                                  style={{
                                    backgroundColor: hexToRgba(color, 0.14),
                                    color: "#0f172a",
                                    border: `1px solid ${hexToRgba(color, 0.45)}`,
                                  }}
                                >
                                  {found ? found.title : pid}
                                </span>
                              );
                            })
                          )}
                        </div>
                      </div>
                    );
                  },
                },
                {
                  key: "metrics",
                  header: "Performance & ROI",
                  render: (c) => (
                    <div className="text-xs">
                      <div className="font-semibold text-slate-900">{fmtLkr(c.totalRevenue)} revenue</div>
                      <div className="text-slate-500">{c.inquiriesCount} inquiries · {c.ordersCount} orders</div>
                      <div className="text-slate-400">Budget: {fmtLkr(c.budget)}</div>
                    </div>
                  ),
                },
                {
                  key: "status",
                  header: "Status",
                  render: (c) => <Badge tone={c.status === "ACTIVE" ? "success" : "neutral"} dot>{c.status}</Badge>,
                },
                {
                  key: "actions",
                  header: "Actions",
                  align: "right",
                  render: (c) => (
                    <div className="flex items-center justify-end gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => openCampaignModal(c)}
                        title="Edit campaign"
                      >
                        <FiEdit2 className="w-3.5 h-3.5 mr-1" />
                        Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void handleToggleCampaign(c)}
                        title={c.status === "ACTIVE" ? "Pause campaign" : "Activate campaign"}
                      >
                        {c.status === "ACTIVE" ? <FiPauseCircle className="w-3.5 h-3.5" /> : <FiPlayCircle className="w-3.5 h-3.5" />}
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() => void handleDeleteCampaign(c.id)}
                        title="Delete campaign"
                      >
                        <FiTrash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  ),
                },
              ]}
            />
          </Card>
        )}

        {/* TAB 8: GUIDES & SEO */}
        {activeTab === "guides" && (
          <Card
            title="SEO & Architectural Content Guides (Phase 050)"
            subtitle="Style guides, material guides, furniture buying guides, maintenance articles, and sitemaps"
          >
            <DataTable<ContentGuideItem>
              data={guides}
              keyExtractor={(g) => g.id}
              columns={[
                {
                  key: "title",
                  header: "Guide Title",
                  render: (g) => (
                    <div className="flex items-center gap-3">
                      <img src={g.heroImage} alt={g.title} className="w-10 h-10 rounded-lg object-cover border border-slate-200" />
                      <div>
                        <span className="font-semibold text-slate-900">{g.title}</span>
                        <p className="text-xs text-slate-500 mt-0.5">{g.subtitle}</p>
                        <div className="text-[11px] font-mono text-teal-700 mt-1">Author: {g.author} ({g.readTimeMinutes} min read)</div>
                      </div>
                    </div>
                  ),
                },
                {
                  key: "guideType",
                  header: "Category",
                  render: (g) => <Badge tone="brand">{g.guideType.replace(/_/g, " ")}</Badge>,
                },
                {
                  key: "tags",
                  header: "Tags & Canonical",
                  render: (g) => (
                    <div className="text-xs text-slate-500">
                      <div>{g.tags.join(", ")}</div>
                      <div className="font-mono text-[10px] text-slate-400 mt-0.5">{g.canonicalUrl}</div>
                    </div>
                  ),
                },
              ]}
            />
          </Card>
        )}

        {/* TAB 9: CARTS */}
        {activeTab === "carts" && (
          <Card
            title="Shopping Cart & Saved Carts (Phase 041 & 042)"
            subtitle="Saved customer carts, multi-product classifications (regular, customized, packages, services, preorders)"
          >
            <DataTable<SavedCartRecord>
              data={savedCarts}
              keyExtractor={(c) => c.id}
              columns={[
                {
                  key: "title",
                  header: "Cart Reference",
                  render: (c) => (
                    <div>
                      <span className="font-bold text-slate-900">{c.title}</span>
                      <p className="text-xs text-slate-500 mt-0.5">{c.id} · {new Date(c.createdAt).toLocaleDateString()}</p>
                    </div>
                  ),
                },
                {
                  key: "itemsCount",
                  header: "Items Count",
                  render: (c) => <span className="font-semibold text-slate-800">{c.items.length} items</span>,
                },
                {
                  key: "subtotal",
                  header: "Cart Total",
                  render: (c) => <span className="font-bold text-teal-800">{fmtLkr(c.subtotal)}</span>,
                },
              ]}
            />
          </Card>
        )}
      </div>

      {/* Review Offer Modal */}
      <Modal
        open={Boolean(selectedOffer)}
        onClose={() => setSelectedOffer(null)}
        title={`Review Negotiated Offer: ${selectedOffer?.offerNumber}`}
        subtitle={`${selectedOffer?.productName} for ${selectedOffer?.customerName}`}
        footer={
          <div className="flex items-center justify-between w-full">
            <Button variant="danger" onClick={() => handleOfferDecision("REJECTED")}>
              Reject Offer
            </Button>
            <div className="flex items-center gap-2">
              <Button variant="outline" onClick={() => handleOfferDecision("COUNTER_OFFERED")}>
                Propose Counter-Offer
              </Button>
              <Button variant="primary" onClick={() => handleOfferDecision("ACCEPTED")}>
                Accept & Authorize
              </Button>
            </div>
          </div>
        }
      >
        <div className="flex flex-col gap-4 text-xs">
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
            <div className="flex justify-between py-1">
              <span className="text-slate-500">Catalog Base Price:</span>
              <span className="font-bold text-slate-800">{fmtLkr(selectedOffer?.catalogPrice)}</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-slate-500">Customer Offered Price:</span>
              <span className="font-bold text-teal-800">{fmtLkr(selectedOffer?.customerOfferedPrice)}</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-slate-500">Minimum Margin Floor:</span>
              <span className="font-mono text-slate-600">{fmtLkr(selectedOffer?.minimumMarginFloor)}</span>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Counter-Offer Price (LKR)</label>
            <input
              type="number"
              value={counterPrice}
              onChange={(e) => setCounterPrice(Number(e.target.value))}
              className="w-full p-2.5 rounded-xl border border-slate-200 bg-white"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Director Negotiation Notes</label>
            <textarea
              rows={3}
              value={counterNotes}
              onChange={(e) => setCounterNotes(e.target.value)}
              placeholder="e.g., Valid for contract signed within 48 hours with 50% deposit..."
              className="w-full p-2.5 rounded-xl border border-slate-200 bg-white"
            />
          </div>
        </div>
      </Modal>

      {/* Create / Edit Promotion Modal */}
      <Modal
        open={newPromoModal}
        onClose={() => {
          setNewPromoModal(false);
          setEditingPromo(null);
        }}
        title={
          editingPromo
            ? isAdmin
              ? `Edit Promotional Rule (${editingPromo.title})`
              : `Submit Promotion Update (${editingPromo.title})`
            : isAdmin
            ? "Publish Promotional Rule"
            : "Submit Promotional Rule for Approval"
        }
        subtitle={
          isAdmin
            ? "Publishes immediately to storefront checkout and cart rules (LKR)"
            : "Queued for Administrator approval before becoming active on storefront"
        }
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <Button
              variant="outline"
              onClick={() => {
                setNewPromoModal(false);
                setEditingPromo(null);
              }}
            >
              Cancel
            </Button>
            <Button variant="primary" onClick={() => void handleSavePromo()}>
              {isAdmin
                ? editingPromo
                  ? "Save & Publish Live"
                  : "Publish Promotion Live"
                : "Submit for Admin Approval"}
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-3 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Promotion Title</label>
            <input
              type="text"
              value={newPromoTitle}
              onChange={(e) => setNewPromoTitle(e.target.value)}
              placeholder="e.g., Architectural Spring Suite Advantage"
              className="w-full p-2.5 rounded-xl border border-slate-200 bg-white"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Promotion Type</label>
              <select
                value={newPromoType}
                onChange={(e) => setNewPromoType(e.target.value as PromotionRecord["promoType"])}
                className="w-full p-2.5 rounded-xl border border-slate-200 bg-white"
              >
                <option value="PERCENTAGE_DISCOUNT">Percentage Discount (%)</option>
                <option value="FIXED_DISCOUNT">Fixed Discount (LKR)</option>
                <option value="FREE_DELIVERY">Free Delivery</option>
                <option value="QUANTITY_DISCOUNT">Volume / Quantity Discount (%)</option>
                <option value="BUNDLE_DISCOUNT">Room Bundle Discount (%)</option>
                <option value="FIRST_ORDER">First Order Welcome Privilege (%)</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                {newPromoType === "FIXED_DISCOUNT" || newPromoType === "FREE_DELIVERY"
                  ? "Discount Value (LKR)"
                  : "Discount Value (%)"}
              </label>
              <input
                type="number"
                value={newPromoValue}
                onChange={(e) => setNewPromoValue(Number(e.target.value))}
                className="w-full p-2.5 rounded-xl border border-slate-200 bg-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Min Order Threshold (LKR)</label>
              <input
                type="number"
                min={0}
                step={500}
                value={newPromoMinSpendLkr}
                onChange={(e) => setNewPromoMinSpendLkr(Number(e.target.value))}
                className="w-full p-2.5 rounded-xl border border-slate-200 bg-white"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Rule Priority</label>
              <input
                type="number"
                min={1}
                max={20}
                value={newPromoPriority}
                onChange={(e) => setNewPromoPriority(Number(e.target.value))}
                className="w-full p-2.5 rounded-xl border border-slate-200 bg-white"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Description</label>
            <input
              type="text"
              value={newPromoDesc}
              onChange={(e) => setNewPromoDesc(e.target.value)}
              placeholder="Auto-generated if left blank"
              className="w-full p-2.5 rounded-xl border border-slate-200 bg-white"
            />
          </div>

          <div className="flex flex-wrap gap-4 pt-1">
            <label className="inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={newPromoStackable}
                onChange={(e) => setNewPromoStackable(e.target.checked)}
              />
              <span>Allow Stacking with Coupons</span>
            </label>
            <label className="inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={newPromoIsActive}
                onChange={(e) => setNewPromoIsActive(e.target.checked)}
              />
              <span>Active on Storefront</span>
            </label>
          </div>
        </div>
      </Modal>

      {/* Storefront Banner Ad Modal */}
      <Modal
        open={adModalOpen}
        onClose={() => setAdModalOpen(false)}
        title={
          editingAd
            ? isAdmin
              ? "Edit & Publish Banner Live"
              : "Submit Banner Update for Approval"
            : isAdmin
            ? "Publish New Storefront Banner"
            : "Submit New Banner for Approval"
        }
        subtitle={
          isAdmin
            ? "Changes go live immediately on the storefront."
            : "Administrator approval is required before this banner displays live."
        }
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <Button variant="outline" onClick={() => setAdModalOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={() => void handleSaveAd()}>
              {isAdmin ? "Publish Banner Live" : "Submit for Admin Approval"}
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Internal Title</label>
              <input
                type="text"
                value={adTitle}
                onChange={(e) => setAdTitle(e.target.value)}
                className="w-full p-2 rounded-xl border border-slate-200 bg-white"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Placement</label>
              <select
                value={adPlacement}
                onChange={(e) => setAdPlacement(e.target.value as AdPlacement)}
                className="w-full p-2 rounded-xl border border-slate-200 bg-white"
              >
                <option value="HOMEPAGE_BANNER">Homepage Banner</option>
                <option value="CATEGORY_BANNER">Category Banner</option>
                <option value="PROMOTIONAL_SLIDER">Promotional Slider</option>
                <option value="ANNOUNCEMENT_BAR">Announcement Bar</option>
                <option value="FLOATING_AD">Floating Ad</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Banner Headline</label>
            <input
              type="text"
              value={adHeadline}
              onChange={(e) => setAdHeadline(e.target.value)}
              placeholder="e.g., 25% Off Architectural Door & Window Systems"
              className="w-full p-2 rounded-xl border border-slate-200 bg-white"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Subheadline</label>
            <input
              type="text"
              value={adSubheadline}
              onChange={(e) => setAdSubheadline(e.target.value)}
              placeholder="Complimentary on-site measurement included"
              className="w-full p-2 rounded-xl border border-slate-200 bg-white"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">CTA Label</label>
              <input
                type="text"
                value={adCtaText}
                onChange={(e) => setAdCtaText(e.target.value)}
                className="w-full p-2 rounded-xl border border-slate-200 bg-white"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">CTA Destination URL</label>
              <input
                type="text"
                value={adCtaUrl}
                onChange={(e) => setAdCtaUrl(e.target.value)}
                className="w-full p-2 rounded-xl border border-slate-200 bg-white"
              />
            </div>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Banner Image URL</label>
            <input
              type="text"
              value={adMediaUrl}
              onChange={(e) => setAdMediaUrl(e.target.value)}
              className="w-full p-2 rounded-xl border border-slate-200 bg-white"
            />
          </div>
          <label className="inline-flex items-center gap-2 font-semibold text-slate-700 pt-1 cursor-pointer">
            <input
              type="checkbox"
              checked={adIsActive}
              onChange={(e) => setAdIsActive(e.target.checked)}
            />
            <span>Active on storefront once approved/published</span>
          </label>
        </div>
      </Modal>

      {/* Interactive Popup Modal */}
      <Modal
        open={popupModalOpen}
        onClose={() => setPopupModalOpen(false)}
        title={
          editingPopup
            ? isAdmin
              ? "Edit & Publish Popup Live"
              : "Submit Popup Update for Approval"
            : isAdmin
            ? "Publish New Interactive Popup"
            : "Submit New Popup for Approval"
        }
        subtitle={
          isAdmin
            ? "Publishes immediately (suppressed on cart & checkout pages)."
            : "Queued for Administrator approval before displaying to visitors."
        }
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <Button variant="outline" onClick={() => setPopupModalOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={() => void handleSavePopup()}>
              {isAdmin ? "Publish Popup Live" : "Submit for Admin Approval"}
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-3 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Popup Internal Title</label>
            <input
              type="text"
              value={popupTitle}
              onChange={(e) => setPopupTitle(e.target.value)}
              className="w-full p-2 rounded-xl border border-slate-200 bg-white"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Headline</label>
            <input
              type="text"
              value={popupHeadline}
              onChange={(e) => setPopupHeadline(e.target.value)}
              placeholder="e.g., Unlock 15% Off Your First Bespoke Sofa"
              className="w-full p-2 rounded-xl border border-slate-200 bg-white"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Body Copy</label>
            <textarea
              rows={2}
              value={popupBody}
              onChange={(e) => setPopupBody(e.target.value)}
              className="w-full p-2 rounded-xl border border-slate-200 bg-white"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Display Location</label>
              <select
                value={popupLocation}
                onChange={(e) => setPopupLocation(e.target.value as PopupRecord["displayLocation"])}
                className="w-full p-2 rounded-xl border border-slate-200 bg-white"
              >
                <option value="HOMEPAGE_ONLY">Homepage Only</option>
                <option value="ALL_PAGES">All Non-Checkout Pages</option>
                <option value="CATALOG_ONLY">Catalog Pages Only</option>
                <option value="INTERIOR_SHOWROOM">Interior Showroom</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Trigger Timing</label>
              <select
                value={popupTiming}
                onChange={(e) => setPopupTiming(e.target.value as PopupRecord["triggerTiming"])}
                className="w-full p-2 rounded-xl border border-slate-200 bg-white"
              >
                <option value="DELAY_10S">After 10 Seconds</option>
                <option value="ON_LOAD_3S">After 3 Seconds</option>
                <option value="SCROLL_50">50% Page Scroll</option>
                <option value="EXIT_INTENT">Exit Intent</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Promo Code</label>
              <input
                type="text"
                value={popupPromoCode}
                onChange={(e) => setPopupPromoCode(e.target.value.toUpperCase())}
                placeholder="WELCOME15"
                className="w-full p-2 rounded-xl border border-slate-200 bg-white"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Button Text</label>
              <input
                type="text"
                value={popupActionText}
                onChange={(e) => setPopupActionText(e.target.value)}
                className="w-full p-2 rounded-xl border border-slate-200 bg-white"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Destination URL</label>
              <input
                type="text"
                value={popupActionUrl}
                onChange={(e) => setPopupActionUrl(e.target.value)}
                className="w-full p-2 rounded-xl border border-slate-200 bg-white"
              />
            </div>
          </div>
          <label className="inline-flex items-center gap-2 font-semibold text-slate-700 pt-1 cursor-pointer">
            <input
              type="checkbox"
              checked={popupIsActive}
              onChange={(e) => setPopupIsActive(e.target.checked)}
            />
            <span>Active on storefront once approved/published</span>
          </label>
        </div>
      </Modal>

      <PromoCardSetupModal
        key={`${editingPromoCard?.id || "new-promo-card"}-${promoModalInitialSection}`}
        open={promoCardModalOpen}
        initialSection={promoModalInitialSection}
        onClose={() => {
          setPromoCardModalOpen(false);
          setEditingPromoCard(null);
          setPromoModalInitialSection("details");
        }}
        editingCard={editingPromoCard}
        onSaved={() => void fetchCommerceData()}
      />

      <Modal
        open={couponModalOpen}
        onClose={() => {
          setCouponModalOpen(false);
          setEditingCoupon(null);
        }}
        title={
          editingCoupon
            ? isAdmin
              ? `Edit Coupon Voucher (${editingCoupon.code})`
              : `Submit Coupon Update (${editingCoupon.code})`
            : isAdmin
            ? "Create Coupon Voucher"
            : "Submit Coupon Voucher for Approval"
        }
        subtitle={
          isAdmin
            ? "Creates or updates a redeemable voucher validated in LKR"
            : "Queued for Administrator approval before becoming active"
        }
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <Button
              variant="outline"
              onClick={() => {
                setCouponModalOpen(false);
                setEditingCoupon(null);
              }}
            >
              Cancel
            </Button>
            <Button variant="primary" onClick={() => void handleSaveCoupon()}>
              {isAdmin
                ? editingCoupon
                  ? "Save & Publish Coupon"
                  : "Publish Coupon Live"
                : "Submit for Admin Approval"}
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Coupon Code</label>
              <input
                type="text"
                value={newCouponCode}
                onChange={(e) => setNewCouponCode(e.target.value.toUpperCase())}
                placeholder="e.g. TEAK15K"
                className="w-full p-2 rounded-xl border border-slate-200 bg-white font-mono uppercase"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Discount Type</label>
              <select
                value={newCouponType}
                onChange={(e) => setNewCouponType(e.target.value as "PERCENTAGE" | "FIXED")}
                className="w-full p-2 rounded-xl border border-slate-200 bg-white"
              >
                <option value="PERCENTAGE">Percentage (%)</option>
                <option value="FIXED">Fixed Amount (LKR)</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                {newCouponType === "PERCENTAGE" ? "Discount (%)" : "Amount (LKR)"}
              </label>
              <input
                type="number"
                min={1}
                value={newCouponValue}
                onChange={(e) => setNewCouponValue(Number(e.target.value))}
                className="w-full p-2 rounded-xl border border-slate-200 bg-white"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Min Order (LKR)</label>
              <input
                type="number"
                min={0}
                step={500}
                value={newCouponMinSpendLkr}
                onChange={(e) => setNewCouponMinSpendLkr(Number(e.target.value))}
                className="w-full p-2 rounded-xl border border-slate-200 bg-white"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Max Redemptions</label>
              <input
                type="number"
                min={1}
                value={newCouponMaxUses}
                onChange={(e) => setNewCouponMaxUses(Number(e.target.value))}
                className="w-full p-2 rounded-xl border border-slate-200 bg-white"
              />
            </div>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Description</label>
            <input
              type="text"
              value={newCouponDesc}
              onChange={(e) => setNewCouponDesc(e.target.value)}
              placeholder="e.g. LKR 15,000 off showroom living orders"
              className="w-full p-2 rounded-xl border border-slate-200 bg-white"
            />
          </div>
          <label className="inline-flex items-center gap-2 font-semibold text-slate-700 pt-1 cursor-pointer">
            <input
              type="checkbox"
              checked={newCouponIsActive}
              onChange={(e) => setNewCouponIsActive(e.target.checked)}
            />
            <span>Active coupon voucher</span>
          </label>
        </div>
      </Modal>

      <Modal
        open={campaignModalOpen}
        onClose={() => {
          setCampaignModalOpen(false);
          setEditingCampaign(null);
        }}
        title={
          editingCampaign
            ? isAdmin
              ? `Edit Campaign (${editingCampaign.name})`
              : `Submit Campaign Update (${editingCampaign.name})`
            : isAdmin
            ? "Launch Marketing Campaign"
            : "Submit Campaign for Approval"
        }
        subtitle="Manage seasonal LKR campaigns, UTM slugs, and audience segments"
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <Button
              variant="outline"
              onClick={() => {
                setCampaignModalOpen(false);
                setEditingCampaign(null);
              }}
            >
              Cancel
            </Button>
            <Button variant="primary" onClick={() => void handleSaveCampaign()}>
              {isAdmin
                ? editingCampaign
                  ? "Save Campaign"
                  : "Launch Campaign"
                : "Submit for Admin Approval"}
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Campaign Name</label>
              <input
                type="text"
                value={campName}
                onChange={(e) => setCampName(e.target.value)}
                placeholder="e.g. Colombo Monsoon Suite Sale"
                className="w-full p-2 rounded-xl border border-slate-200 bg-white"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">URL Slug</label>
              <input
                type="text"
                value={campSlug}
                onChange={(e) => setCampSlug(e.target.value)}
                placeholder="colombo-monsoon-sale"
                className="w-full p-2 rounded-xl border border-slate-200 bg-white font-mono"
              />
            </div>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Tagline</label>
            <input
              type="text"
              value={campTagline}
              onChange={(e) => setCampTagline(e.target.value)}
              placeholder="Up to 20% LKR privilege on bespoke interiors"
              className="w-full p-2 rounded-xl border border-slate-200 bg-white"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Target Segment</label>
              <input
                type="text"
                value={campTargetSegment}
                onChange={(e) => setCampTargetSegment(e.target.value)}
                className="w-full p-2 rounded-xl border border-slate-200 bg-white"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Budget (LKR)</label>
              <input
                type="number"
                min={0}
                step={5000}
                value={campBudgetLkr}
                onChange={(e) => setCampBudgetLkr(Number(e.target.value))}
                className="w-full p-2 rounded-xl border border-slate-200 bg-white"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Status</label>
              <select
                value={campStatus}
                onChange={(e) => setCampStatus(e.target.value as MarketingCampaignRecord["status"])}
                className="w-full p-2 rounded-xl border border-slate-200 bg-white"
              >
                <option value="ACTIVE">Active</option>
                <option value="PAUSED">Paused</option>
                <option value="DRAFT">Draft</option>
                <option value="ENDED">Ended</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Promo Badge Label</label>
            <input
              type="text"
              value={campBadgeText}
              onChange={(e) => setCampBadgeText(e.target.value)}
              placeholder="Seasonal LKR Event"
              className="w-full p-2 rounded-xl border border-slate-200 bg-white"
            />
          </div>

          {/* Campaign Highlight Color Picker */}
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div>
                <label className="block font-bold text-slate-800">
                  Campaign Highlight Color
                </label>
                <span className="text-[11px] text-slate-500">
                  Applied automatically to every linked Chair &amp; Sofa card while this campaign is Active.
                </span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={campHighlightColor}
                  onChange={(e) => setCampHighlightColor(e.target.value)}
                  className="w-9 h-8 rounded border border-slate-300 cursor-pointer bg-white"
                  aria-label="Campaign highlight color picker"
                />
                <span className="font-mono text-xs font-bold text-slate-700">
                  {campHighlightColor.toUpperCase()}
                </span>
                <span
                  className="px-2.5 py-1 rounded-md text-[10px] font-black uppercase tracking-wider"
                  style={{
                    backgroundColor: campHighlightColor,
                    color: getContrastTextColor(campHighlightColor),
                  }}
                >
                  {campBadgeText.trim() || campName.trim() || "Campaign Badge"}
                </span>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {CAMPAIGN_HIGHLIGHT_COLOR_PRESETS.map((preset) => (
                <button
                  key={preset.hex}
                  type="button"
                  onClick={() => setCampHighlightColor(preset.hex)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors ${
                    campHighlightColor.toLowerCase() === preset.hex.toLowerCase()
                      ? "bg-slate-900 text-white border-slate-900"
                      : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  <span
                    className="w-3 h-3 rounded-full border border-white/70"
                    style={{ backgroundColor: preset.hex }}
                  />
                  <span>{preset.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Linked Promotional Products Multi-Select */}
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <div className="flex items-center justify-between">
              <label className="font-bold text-slate-800">
                Linked Promotional Products ({campProductIds.length} selected)
              </label>
              {campProductIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => setCampProductIds([])}
                  className="text-[11px] font-bold text-rose-600 hover:underline bg-transparent border-0 cursor-pointer"
                >
                  Clear Selection
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-52 overflow-y-auto pr-1">
              {chairAndSofaProducts.map((prod) => {
                const selected = campProductIds.includes(prod.id);
                return (
                  <label
                    key={prod.id}
                    className="flex items-center gap-2.5 p-2 rounded-lg border cursor-pointer transition-all"
                    style={{
                      backgroundColor: selected ? hexToRgba(campHighlightColor, 0.12) : "#ffffff",
                      borderColor: selected ? campHighlightColor : "#e2e8f0",
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={selected}
                      onChange={() => toggleCampaignProductId(prod.id)}
                      className="w-4 h-4 shrink-0"
                    />
                    <img
                      src={prod.coverImage}
                      alt={prod.title}
                      className="w-8 h-8 rounded object-cover border border-slate-200 shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="font-bold text-slate-900 truncate">{prod.title}</div>
                      <div className="text-[10px] text-slate-500">
                        {prod.category} · {fmtLkr(prod.price)}
                      </div>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>
        </div>
      </Modal>
    </AdminPortalShell>
  );
}
