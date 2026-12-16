import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  Button,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  Slider,
  Spin,
  Switch,
  message,
} from "antd";
import {
  ArrowDownOutlined,
  ArrowUpOutlined,
  DeleteOutlined,
  EditOutlined,
  EyeOutlined,
  PauseCircleOutlined,
  PlayCircleOutlined,
  PlusOutlined,
  ReloadOutlined,
  SaveOutlined,
  SendOutlined,
  UploadOutlined,
} from "@ant-design/icons";
import AxiosConfig from "../../Context/AxiosConfig";
import { useAuth } from "../../Context/AuthContext";
import { isAdminPublisherRole } from "../../../../shared/roleHelpers";
import AdminPortalShell from "../../components/AdminPortalShell";
import PageAdBannerSlideshow, {
  PAGE_ADS_UPDATED_EVENT,
} from "../../components/PageAdBannerSlideshow";
import TopRibbonEditor from "../../components/TopRibbonEditor";
import BentoTilesAdminPanel from "../../components/BentoTilesAdminPanel";
import AdApprovalQueuePanel, {
  AD_APPROVALS_UPDATED_EVENT,
} from "../../components/AdApprovalQueuePanel";
import PromoCardSetupModal from "../../components/PromoCardSetupModal";
import { PromoTicketQuickColorPicker } from "../../components/PromoTicketVisuals";
import { authFetch } from "../../utils/adminPortalHelpers";
import { formatLkr } from "../../../../shared/currencyHelpers";
import {
  PROMO_CARDS_UPDATED_EVENT,
  normalizePromoOfferItem,
  type PromoGradientPreset,
  type PromoOfferItem,
} from "../../../../shared/promoHelpers";
import {
  AD_ASSET_PRESETS,
  AD_PAGE_DEFINITIONS,
  AD_SPEED_PRESETS,
  DEFAULT_PAGE_ADS_CMS,
  clampSlideshowSpeedMs,
  countActiveAndPausedAds,
  isValidAdPageKey,
  moveArrayItemToIndex,
  normalizePageAdButtons,
  normalizePageAdsCms,
  normalizeSinglePageAdsConfig,
  type AdPageKey,
  type PageAdButton,
  type PageAdSlide,
  type PageAdsCmsPayload,
  type PageAdsConfig,
} from "../../../../shared/pageAdsHelpers";

export default function PageAdsAdmin() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const isAdmin = isAdminPublisherRole(user?.role);
  const [promoCardModalOpen, setPromoCardModalOpen] = useState(false);
  const [editingPromoCard, setEditingPromoCard] = useState<PromoOfferItem | null>(null);
  const [promoModalInitialSection, setPromoModalInitialSection] = useState<"details" | "colors">("details");
  const [updatingPaletteCardId, setUpdatingPaletteCardId] = useState<string | null>(null);
  const [promoCardsList, setPromoCardsList] = useState<PromoOfferItem[]>([]);
  const [promoCardsLoading, setPromoCardsLoading] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const initialPageParam = searchParams.get("page");
  const initialModeParam = searchParams.get("mode");
  const [adsMode, setAdsMode] = useState<"ribbon" | "popups" | "bento" | "promocards">(() =>
    initialModeParam === "bento"
      ? "bento"
      : initialModeParam === "promocards"
      ? "promocards"
      : initialModeParam === "popups" || isValidAdPageKey(initialPageParam)
      ? "popups"
      : "ribbon"
  );
  const [activePageKey, setActivePageKey] = useState<AdPageKey>(() =>
    isValidAdPageKey(initialPageParam) ? initialPageParam : "products"
  );

  const [cms, setCms] = useState<PageAdsCmsPayload>(DEFAULT_PAGE_ADS_CMS);
  const [msgApi, msgContextHolder] = message.useMessage();
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
  const [previewResetTick, setPreviewResetTick] = useState(0);
  const [popupPreviewOpen, setPopupPreviewOpen] = useState(false);

  // Add / Edit Advertisement Modal State
  const [adModalOpen, setAdModalOpen] = useState(false);
  const [editingAdId, setEditingAdId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState("");
  const [draftImage, setDraftImage] = useState(AD_ASSET_PRESETS[0].url);
  const [draftLinkUrl, setDraftLinkUrl] = useState("#/products");
  const [draftPaused, setDraftPaused] = useState(false);
  const [draftButtons, setDraftButtons] = useState<PageAdButton[]>([]);
  const [savingModalAd, setSavingModalAd] = useState(false);

  const fetchAdsCms = useCallback(async () => {
    try {
      setLoading(true);
      const res = await AxiosConfig.get("/ads/cms", {
        headers: { "x-no-cache": "true" },
      });
      const rawCms = res.data?.pages ? res.data : res.data?.data;
      if (rawCms?.pages) {
        setCms(normalizePageAdsCms(rawCms));
      }
    } catch {
      msgApi.error("Could not load page advertisement configuration.");
    } finally {
      setLoading(false);
    }
  }, [msgApi]);

  const fetchPromoCards = useCallback(async () => {
    try {
      setPromoCardsLoading(true);
      const res = await authFetch("/api/v1/commerce/promo-cards?activeOnly=false");
      if (res.ok) {
        const raw = (await res.json()).data;
        if (Array.isArray(raw)) {
          setPromoCardsList(raw.map((c: Partial<PromoOfferItem>, idx: number) => normalizePromoOfferItem(c, idx)));
        }
      }
    } catch {
      // keep existing list
    } finally {
      setPromoCardsLoading(false);
    }
  }, []);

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
        msgApi.info(data?.message || "Promo card status update submitted for Admin approval.");
        return;
      }
      if (res.ok) {
        window.dispatchEvent(new CustomEvent(PROMO_CARDS_UPDATED_EVENT));
        msgApi.success(card.isActive === false ? "Promo card activated live" : "Promo card paused");
        void fetchPromoCards();
      } else {
        msgApi.error(data?.message || "Failed to update promo card.");
      }
    } catch {
      msgApi.error("Error updating promo card.");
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
        msgApi.info(data?.message || "Ticket color update submitted for Admin approval.");
        return;
      }
      if (res.ok) {
        window.dispatchEvent(new Event("innovista-api-cache-clear"));
        window.dispatchEvent(new CustomEvent(PROMO_CARDS_UPDATED_EVENT));
        msgApi.success(`Updated "${card.code}" ticket gradient to ${preset.name}.`);
        void fetchPromoCards();
      } else {
        msgApi.error(data?.message || "Failed to update ticket gradient.");
      }
    } catch {
      msgApi.error("Error updating ticket gradient.");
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
        msgApi.info(data?.message || "Promo card removal submitted for Admin approval.");
        return;
      }
      if (res.ok) {
        window.dispatchEvent(new CustomEvent(PROMO_CARDS_UPDATED_EVENT));
        msgApi.success("Promo card deleted live.");
        void fetchPromoCards();
      } else {
        msgApi.error(data?.message || "Failed to delete promo card.");
      }
    } catch {
      msgApi.error("Error deleting promo card.");
    }
  };

  useEffect(() => {
    void fetchAdsCms();
    void fetchPromoCards();
    const handleAdsUpdated = (evt: Event) => {
      const customEvt = evt as CustomEvent<{
        pages?: Record<string, Partial<PageAdsConfig>>;
      }>;
      if (customEvt.detail?.pages) {
        setCms(normalizePageAdsCms({ pages: customEvt.detail.pages as PageAdsCmsPayload["pages"] }));
      } else {
        void fetchAdsCms();
      }
    };
    const handlePromoSync = () => void fetchPromoCards();
    window.addEventListener(PAGE_ADS_UPDATED_EVENT, handleAdsUpdated);
    window.addEventListener(PROMO_CARDS_UPDATED_EVENT, handlePromoSync);
    window.addEventListener(AD_APPROVALS_UPDATED_EVENT, handlePromoSync);
    return () => {
      window.removeEventListener(PAGE_ADS_UPDATED_EVENT, handleAdsUpdated);
      window.removeEventListener(PROMO_CARDS_UPDATED_EVENT, handlePromoSync);
      window.removeEventListener(AD_APPROVALS_UPDATED_EVENT, handlePromoSync);
    };
  }, [fetchAdsCms, fetchPromoCards]);

  useEffect(() => {
    const param = searchParams.get("page");
    if (isValidAdPageKey(param)) {
      setActivePageKey(param);
    }
  }, [searchParams]);

  const activeConfig: PageAdsConfig = cms.pages[activePageKey];
  const activeDef = useMemo(
    () =>
      AD_PAGE_DEFINITIONS.find((d) => d.pageKey === activePageKey) ||
      AD_PAGE_DEFINITIONS[0],
    [activePageKey]
  );

  const totalPublishedAds = useMemo(
    () =>
      AD_PAGE_DEFINITIONS.reduce(
        (sum, def) => sum + (cms.pages[def.pageKey]?.ads?.length || 0),
        0
      ),
    [cms]
  );

  const enabledPageCount = useMemo(
    () =>
      AD_PAGE_DEFINITIONS.filter(
        (def) =>
          cms.pages[def.pageKey]?.enabled &&
          (cms.pages[def.pageKey]?.ads?.length || 0) > 0
      ).length,
    [cms]
  );

  const { activeCount: activePageAdCount, pausedCount: pausedPageAdCount } =
    useMemo(() => countActiveAndPausedAds(activeConfig.ads), [activeConfig.ads]);

  const updateActivePageConfig = (
    updater: (prev: PageAdsConfig) => PageAdsConfig
  ) => {
    setCms((prev) => ({
      pages: {
        ...prev.pages,
        [activePageKey]: updater(prev.pages[activePageKey]),
      },
    }));
  };

  const uploadImageFile = async (file: File): Promise<string | null> => {
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await AxiosConfig.post<{ secure_url?: string; url?: string }>("/api/upload", fd);
      const data = res.data;
      const uploadedUrl = data.secure_url || data.url;
      if (uploadedUrl) {
        return uploadedUrl;
      }
    } catch {
      // Fallback to FileReader below
    }
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () =>
        resolve(typeof reader.result === "string" ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(file);
    });
  };

  const openAddAdModal = () => {
    const preset =
      AD_ASSET_PRESETS[activeConfig.ads.length % AD_ASSET_PRESETS.length];
    setEditingAdId(null);
    setDraftTitle(`${activeDef.label} Promotion ${activeConfig.ads.length + 1}`);
    setDraftImage(preset.url);
    setDraftLinkUrl("#/products");
    setDraftPaused(false);
    setDraftButtons([
      {
        id: `btn-${Date.now()}`,
        label: "Explore Offer",
        url: "#/products",
      },
    ]);
    setAdModalOpen(true);
  };

  const openEditAdModal = (ad: PageAdSlide) => {
    setEditingAdId(ad.id);
    setDraftTitle(ad.title || "");
    setDraftImage(ad.image || "");
    setDraftLinkUrl(ad.linkUrl || "");
    setDraftPaused(Boolean(ad.paused));
    setDraftButtons(
      Array.isArray(ad.buttons) ? ad.buttons.map((b) => ({ ...b })) : []
    );
    setAdModalOpen(true);
  };

  const handleSaveAdModal = async () => {
    if (!draftImage.trim()) {
      msgApi.error("Please upload or provide an advertisement image.");
      return;
    }
    try {
      setSavingModalAd(true);
      const payload = {
        title: draftTitle.trim() || `${activeDef.label} Promotion`,
        image: draftImage.trim(),
        linkUrl: draftLinkUrl.trim(),
        paused: draftPaused,
        buttons: normalizePageAdButtons(draftButtons),
      };

      if (editingAdId) {
        const res = await AxiosConfig.put(
          `/ads/cms/${encodeURIComponent(activePageKey)}/ads/${encodeURIComponent(
            editingAdId
          )}`,
          payload
        );
        if (res.status === 202 || res.data?.requiresApproval) {
          updateActivePageConfig((prev) => ({
            ...prev,
            ads: prev.ads.map((item) =>
              item.id === editingAdId ? { ...item, ...payload } : item
            ),
          }));
          window.dispatchEvent(new CustomEvent(AD_APPROVALS_UPDATED_EVENT));
          msgApi.info(
            res.data?.message ||
              "Banner update submitted for Administrator approval. It will go live once approved."
          );
          setAdModalOpen(false);
          return;
        }
        const updatedPage = res.data?.page || res.data?.data;
        if (updatedPage) {
          const normalizedPage = normalizeSinglePageAdsConfig(
            updatedPage,
            activePageKey
          );
          setCms((prev) => ({
            pages: {
              ...prev.pages,
              [activePageKey]: normalizedPage,
            },
          }));
          window.dispatchEvent(
            new CustomEvent(PAGE_ADS_UPDATED_EVENT, {
              detail: { pageKey: activePageKey, page: normalizedPage },
            })
          );
        }
        msgApi.success("Advertisement updated and published live!");
      } else {
        const res = await AxiosConfig.post(
          `/ads/cms/${encodeURIComponent(activePageKey)}/ads`,
          payload
        );
        if (res.status === 202 || res.data?.requiresApproval) {
          const draftSlide = res.data?.slide as PageAdSlide | undefined;
          if (draftSlide) {
            updateActivePageConfig((prev) => ({
              ...prev,
              ads: [...prev.ads, draftSlide],
            }));
          }
          window.dispatchEvent(new CustomEvent(AD_APPROVALS_UPDATED_EVENT));
          msgApi.info(
            res.data?.message ||
              "New banner slide submitted for Administrator approval. It will go live once approved."
          );
          setAdModalOpen(false);
          return;
        }
        const createdPage = res.data?.page || res.data?.data;
        if (createdPage) {
          const normalizedPage = normalizeSinglePageAdsConfig(
            createdPage,
            activePageKey
          );
          setCms((prev) => ({
            pages: {
              ...prev.pages,
              [activePageKey]: normalizedPage,
            },
          }));
          window.dispatchEvent(
            new CustomEvent(PAGE_ADS_UPDATED_EVENT, {
              detail: { pageKey: activePageKey, page: normalizedPage },
            })
          );
        }
        msgApi.success("New advertisement added and published live!");
      }
      setAdModalOpen(false);
    } catch {
      msgApi.error(
        editingAdId ? "Failed to update advertisement." : "Failed to add advertisement."
      );
    } finally {
      setSavingModalAd(false);
    }
  };

  const handleUploadSlideImage = async (
    slideId: string,
    file: File | undefined
  ) => {
    if (!file) return;
    setUploadingKey(slideId);
    const url = await uploadImageFile(file);
    setUploadingKey(null);
    if (!url) {
      msgApi.error("Image upload failed.");
      return;
    }
    if (slideId === "modal-draft") {
      setDraftImage(url);
      msgApi.success("Advertisement image ready.");
      return;
    }
    updateActivePageConfig((prev) => ({
      ...prev,
      ads: prev.ads.map((ad) =>
        ad.id === slideId ? { ...ad, image: url } : ad
      ),
    }));
    msgApi.success("Advertisement image updated in draft.");
  };

  const handleBulkUploadAds = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploadingKey("bulk-ad-upload");
    const createdAds: PageAdSlide[] = [];

    for (let i = 0; i < files.length; i += 1) {
      const file = files[i];
      const url = await uploadImageFile(file);
      if (url) {
        const cleanTitle = file.name
          .replace(/\.[^.]+$/, "")
          .replace(/[-_]+/g, " ")
          .trim();
        createdAds.push({
          id: `ad-${activePageKey}-${Date.now()}-${i}`,
          image: url,
          title:
            cleanTitle ||
            `Advertisement ${(activeConfig.ads.length || 0) + i + 1}`,
          linkUrl: "#/products",
          buttons: [
            {
              id: `btn-bulk-${Date.now()}-${i}`,
              label: "Explore Offer",
              url: "#/products",
            },
          ],
        });
      }
    }

    setUploadingKey(null);
    if (createdAds.length === 0) {
      msgApi.error("No images could be uploaded.");
      return;
    }

    const nextConfig: PageAdsConfig = {
      ...activeConfig,
      enabled: true,
      ads: [...activeConfig.ads, ...createdAds],
    };

    try {
      const normalizedBulk = normalizeSinglePageAdsConfig(nextConfig, activePageKey);
      const res = await AxiosConfig.put(
        `/ads/cms/${encodeURIComponent(activePageKey)}`,
        normalizedBulk
      );
      if (res.status === 202 || res.data?.requiresApproval) {
        updateActivePageConfig(() => normalizedBulk);
        window.dispatchEvent(new CustomEvent(AD_APPROVALS_UPDATED_EVENT));
        msgApi.info(
          res.data?.message ||
            `${createdAds.length} uploaded ${
              createdAds.length === 1 ? "banner" : "banners"
            } submitted for Administrator approval.`
        );
        return;
      }
      const bulkPage = res.data?.page || res.data?.data;
      if (bulkPage) {
        const normalizedPage = normalizeSinglePageAdsConfig(
          bulkPage,
          activePageKey
        );
        setCms((prev) => ({
          pages: {
            ...prev.pages,
            [activePageKey]: normalizedPage,
          },
        }));
        window.dispatchEvent(
          new CustomEvent(PAGE_ADS_UPDATED_EVENT, {
            detail: { pageKey: activePageKey, page: normalizedPage },
          })
        );
      }
      msgApi.success(
        `Published ${createdAds.length} advertisement ${
          createdAds.length === 1 ? "image" : "images"
        } live.`
      );
    } catch {
      updateActivePageConfig(() => nextConfig);
      msgApi.warning("Uploaded to draft — submit to persist.");
    }
  };

  const handleDeleteAd = async (slideId: string) => {
    try {
      const res = await AxiosConfig.delete(
        `/ads/cms/${encodeURIComponent(activePageKey)}/ads/${encodeURIComponent(
          slideId
        )}`
      );
      if (res.status === 202 || res.data?.requiresApproval) {
        updateActivePageConfig((prev) => ({
          ...prev,
          ads: prev.ads.filter((ad) => ad.id !== slideId),
        }));
        window.dispatchEvent(new CustomEvent(AD_APPROVALS_UPDATED_EVENT));
        msgApi.info(
          res.data?.message ||
            "Banner removal submitted for Administrator approval. Live banners remain unchanged until approved."
        );
        return;
      }
      const deletedPage = res.data?.page || res.data?.data;
      if (deletedPage) {
        const normalizedPage = normalizeSinglePageAdsConfig(
          deletedPage,
          activePageKey
        );
        setCms((prev) => ({
          pages: {
            ...prev.pages,
            [activePageKey]: normalizedPage,
          },
        }));
        window.dispatchEvent(
          new CustomEvent(PAGE_ADS_UPDATED_EVENT, {
            detail: { pageKey: activePageKey, page: normalizedPage },
          })
        );
      }
      msgApi.success("Advertisement deleted live.");
    } catch {
      updateActivePageConfig((prev) => ({
        ...prev,
        ads: prev.ads.filter((ad) => ad.id !== slideId),
      }));
      msgApi.success("Advertisement removed from draft.");
    }
  };

  const handleTogglePauseAd = async (slide: PageAdSlide) => {
    const nextPaused = !slide.paused;
    try {
      const res = await AxiosConfig.put(
        `/ads/cms/${encodeURIComponent(activePageKey)}/ads/${encodeURIComponent(
          slide.id
        )}`,
        {
          ...slide,
          paused: nextPaused,
        }
      );
      if (res.status === 202 || res.data?.requiresApproval) {
        updateActivePageConfig((prev) => ({
          ...prev,
          ads: prev.ads.map((ad) =>
            ad.id === slide.id ? { ...ad, paused: nextPaused } : ad
          ),
        }));
        window.dispatchEvent(new CustomEvent(AD_APPROVALS_UPDATED_EVENT));
        msgApi.info(
          res.data?.message ||
            "Banner status update submitted for Administrator approval."
        );
        return;
      }
      const toggledPage = res.data?.page || res.data?.data;
      if (toggledPage) {
        const normalizedPage = normalizeSinglePageAdsConfig(
          toggledPage,
          activePageKey
        );
        setCms((prev) => ({
          pages: {
            ...prev.pages,
            [activePageKey]: normalizedPage,
          },
        }));
        window.dispatchEvent(
          new CustomEvent(PAGE_ADS_UPDATED_EVENT, {
            detail: { pageKey: activePageKey, page: normalizedPage },
          })
        );
      }
      msgApi.success(
        nextPaused
          ? "Advertisement paused live (hidden from public popup)."
          : "Advertisement resumed and live on storefront."
      );
    } catch {
      updateActivePageConfig((prev) => ({
        ...prev,
        ads: prev.ads.map((ad) =>
          ad.id === slide.id ? { ...ad, paused: nextPaused } : ad
        ),
      }));
      msgApi.warning("Updated in draft — submit to persist.");
    }
  };

  const handleAddButtonToAd = (slideId: string) => {
    updateActivePageConfig((prev) => ({
      ...prev,
      ads: prev.ads.map((ad) => {
        if (ad.id !== slideId) return ad;
        const currentButtons = Array.isArray(ad.buttons) ? ad.buttons : [];
        return {
          ...ad,
          buttons: [
            ...currentButtons,
            {
              id: `btn-${slideId}-${Date.now()}`,
              label: currentButtons.length === 0 ? "Explore Offer" : "Learn More",
              url: "#/request-quote",
            },
          ],
        };
      }),
    }));
  };

  const handleUpdateAdButton = (
    slideId: string,
    buttonId: string,
    field: "label" | "url",
    value: string
  ) => {
    updateActivePageConfig((prev) => ({
      ...prev,
      ads: prev.ads.map((ad) => {
        if (ad.id !== slideId) return ad;
        return {
          ...ad,
          buttons: (ad.buttons || []).map((btn) =>
            btn.id === buttonId ? { ...btn, [field]: value } : btn
          ),
        };
      }),
    }));
  };

  const handleDeleteAdButton = (slideId: string, buttonId: string) => {
    updateActivePageConfig((prev) => ({
      ...prev,
      ads: prev.ads.map((ad) => {
        if (ad.id !== slideId) return ad;
        return {
          ...ad,
          buttons: (ad.buttons || []).filter((btn) => btn.id !== buttonId),
        };
      }),
    }));
  };

  const handleMoveAd = (fromIdx: number, toIdx: number) => {
    updateActivePageConfig((prev) => ({
      ...prev,
      ads: moveArrayItemToIndex(prev.ads, fromIdx, toIdx),
    }));
  };

  const handleSaveActivePage = async () => {
    try {
      setSaving(true);
      const normalized = normalizeSinglePageAdsConfig(
        activeConfig,
        activePageKey
      );
      const res = await AxiosConfig.put(
        `/ads/cms/${encodeURIComponent(activePageKey)}`,
        normalized
      );
      if (res.status === 202 || res.data?.requiresApproval) {
        updateActivePageConfig(() => normalized);
        window.dispatchEvent(new CustomEvent(AD_APPROVALS_UPDATED_EVENT));
        msgApi.info(
          res.data?.message ||
            `${activeDef.label} banner changes submitted for Administrator approval. They will display live once approved.`
        );
        return;
      }
      const savedPage = res.data?.page || res.data?.data;
      if (savedPage) {
        const normalizedPage = normalizeSinglePageAdsConfig(
          savedPage,
          activePageKey
        );
        setCms((prev) => ({
          pages: {
            ...prev.pages,
            [activePageKey]: normalizedPage,
          },
        }));
        window.dispatchEvent(
          new CustomEvent(PAGE_ADS_UPDATED_EVENT, {
            detail: { pageKey: activePageKey, page: normalizedPage },
          })
        );
      }
      msgApi.success(
        `${activeDef.label} advertisements & banner slideshow published live!`
      );
    } catch {
      msgApi.error("Failed to save page advertisements.");
    } finally {
      setSaving(false);
    }
  };

  const handleSelectPage = (key: AdPageKey) => {
    setActivePageKey(key);
    setSearchParams({ mode: "popups", page: key });
    setPreviewResetTick((t) => t + 1);
  };

  const publicPreviewHref = activeDef.routeHint
    .replace(":slug", "doors")
    .replace(":designId", "1");

  return (
    <AdminPortalShell
      sectionTitle="Ads & Promotions"
      stats={[
        { label: "Total", value: totalPublishedAds },
        { label: "Pages", value: enabledPageCount, tone: "navy" },
        { label: "Active", value: activePageAdCount, tone: "green" },
        { label: "Paused", value: pausedPageAdCount },
      ]}
      actions={
        adsMode === "popups"
          ? [
              {
                label: "Setup Promo Card",
                icon: <PlusOutlined />,
                onClick: () => {
                  setEditingPromoCard(null);
                  setPromoCardModalOpen(true);
                },
              },
              {
                label: "Promo Cards Hub",
                icon: <EyeOutlined />,
                onClick: () => navigate("/AdminCommerce"),
              },
              {
                label: "Reset to Live",
                icon: <ReloadOutlined />,
                onClick: () => void fetchAdsCms(),
              },
              {
                label: isAdmin ? "Publish Live" : "Submit for Approval",
                icon: isAdmin ? <SaveOutlined /> : <SendOutlined />,
                loading: saving,
                onClick: handleSaveActivePage,
              },
            ]
          : [
              {
                label: "Setup Promo Card",
                icon: <PlusOutlined />,
                onClick: () => {
                  setEditingPromoCard(null);
                  setPromoCardModalOpen(true);
                },
              },
              {
                label: "Promo Cards Hub",
                icon: <EyeOutlined />,
                onClick: () => navigate("/AdminCommerce"),
              },
            ]
      }
      primaryAction={
        adsMode === "popups"
          ? {
              label: "Add",
              icon: <PlusOutlined />,
              onClick: openAddAdModal,
            }
          : adsMode === "promocards"
          ? {
              label: isAdmin ? "New Promo Card" : "Submit Promo Card",
              icon: <PlusOutlined />,
              onClick: () => {
                setEditingPromoCard(null);
                setPromoCardModalOpen(true);
              },
            }
          : undefined
      }
    >
      {msgContextHolder}
      <div className="mb-5">
        <AdApprovalQueuePanel
          compact
          onApproved={() => {
            void fetchAdsCms();
            void fetchPromoCards();
          }}
        />
      </div>

      <div className="mb-5 flex flex-wrap items-center gap-2 bg-white rounded-xl border border-slate-200 p-2">
        <button
          type="button"
          onClick={() => {
            setAdsMode("ribbon");
            setSearchParams({ mode: "ribbon" });
          }}
          className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
            adsMode === "ribbon"
              ? "bg-[#0e4b5d] text-white shadow-xs"
              : "text-slate-700 hover:bg-slate-100"
          }`}
        >
          Top Navbar Ribbon (Speed &amp; Promotions)
        </button>
        <button
          type="button"
          onClick={() => {
            setAdsMode("popups");
            setSearchParams({ mode: "popups", page: activePageKey });
          }}
          className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
            adsMode === "popups"
              ? "bg-[#0e4b5d] text-white shadow-xs"
              : "text-slate-700 hover:bg-slate-100"
          }`}
        >
          Page Popup &amp; Banner Slideshows ({totalPublishedAds})
        </button>
        <button
          type="button"
          onClick={() => {
            setAdsMode("bento");
            setSearchParams({ mode: "bento" });
          }}
          className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
            adsMode === "bento"
              ? "bg-[#0e4b5d] text-white shadow-xs"
              : "text-slate-700 hover:bg-slate-100"
          }`}
        >
          Craft Bento Tiles &amp; Showcase Promotions
        </button>
        <button
          type="button"
          onClick={() => {
            setAdsMode("promocards");
            setSearchParams({ mode: "promocards" });
          }}
          className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
            adsMode === "promocards"
              ? "bg-[#0e4b5d] text-white shadow-xs"
              : "text-slate-700 hover:bg-slate-100"
          }`}
        >
          Discount Promo Cards &amp; LKR Rules ({promoCardsList.length})
        </button>
      </div>

      {adsMode === "ribbon" ? (
        <TopRibbonEditor />
      ) : adsMode === "bento" ? (
        <BentoTilesAdminPanel />
      ) : adsMode === "promocards" ? (
        <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900 m-0">
                All LKR Discount Promo Cards ({promoCardsList.length})
              </h2>
              <p className="text-xs text-slate-500 m-0 mt-0.5">
                Edit, pause, or submit Automatic and Claimable discount promo cards (strictly LKR).
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button size="small" icon={<ReloadOutlined />} onClick={() => void fetchPromoCards()}>
                Refresh
              </Button>
              <Button
                type="primary"
                size="small"
                icon={<PlusOutlined />}
                style={{ background: "#0e4b5d", borderColor: "#0e4b5d" }}
                onClick={() => {
                  setEditingPromoCard(null);
                  setPromoModalInitialSection("details");
                  setPromoCardModalOpen(true);
                }}
              >
                {isAdmin ? "New Promo Card" : "Submit Promo Card"}
              </Button>
            </div>
          </div>

          {promoCardsLoading ? (
            <div className="py-12 flex justify-center">
              <Spin />
            </div>
          ) : promoCardsList.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 py-10 text-center text-xs text-slate-500">
              No promo cards configured yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {promoCardsList.map((card) => (
                <div
                  key={card.id}
                  className="rounded-xl border border-slate-200 p-3.5 bg-slate-50/70 flex flex-col justify-between gap-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono font-bold text-xs text-teal-900 bg-teal-50 px-2 py-0.5 rounded border border-teal-200">
                          {card.code}
                        </span>
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-200/80 text-slate-800">
                          {card.claimMode === "AUTOMATIC" ? "Auto-Apply" : "Sign-In & Claim"}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                            card.isActive !== false
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {card.isActive !== false ? "Active" : "Paused"}
                        </span>
                      </div>
                      <h3 className="text-sm font-bold text-slate-900 mt-1.5 mb-0 truncate">
                        {card.title}
                      </h3>
                      <p className="text-xs text-slate-600 mt-0.5 mb-0 line-clamp-2">
                        {card.description}
                      </p>
                      <div className="text-[11px] text-slate-500 mt-1">
                        Offer: <strong className="text-slate-800">{card.discountDisplay} {card.discountSuffix}</strong> · Min: <strong>{formatLkr(card.minSpendLkr)}</strong> · Scope: {card.eligibleCategory}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/70">
                    <PromoTicketQuickColorPicker
                      card={card}
                      compact
                      busy={updatingPaletteCardId === card.id}
                      onSelectPreset={(preset) => handleQuickUpdatePromoPalette(card, preset)}
                      onOpenCustomEditor={() => {
                        setEditingPromoCard(card);
                        setPromoModalInitialSection("colors");
                        setPromoCardModalOpen(true);
                      }}
                    />
                    <div className="flex items-center gap-2 ml-auto">
                    <Button
                      size="small"
                      icon={<EditOutlined />}
                      onClick={() => {
                        setEditingPromoCard(card);
                        setPromoModalInitialSection("details");
                        setPromoCardModalOpen(true);
                      }}
                    >
                      Edit
                    </Button>
                    <Button
                      size="small"
                      icon={card.isActive !== false ? <PauseCircleOutlined /> : <PlayCircleOutlined />}
                      onClick={() => void handleTogglePromoCard(card)}
                    >
                      {card.isActive !== false ? "Pause" : "Activate"}
                    </Button>
                    <Popconfirm
                      title={isAdmin ? "Delete this promo card?" : "Submit removal for Admin approval?"}
                      okText={isAdmin ? "Delete" : "Submit"}
                      cancelText="Cancel"
                      onConfirm={() => void handleDeletePromoCard(card.id)}
                    >
                      <Button size="small" danger icon={<DeleteOutlined />}>
                        Delete
                      </Button>
                    </Popconfirm>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : loading ? (
        <div className="flex items-center justify-center py-20">
          <Spin size="large" />
        </div>
      ) : (
        <div className="space-y-6">
          {/* Pages */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="text-sm font-bold text-slate-900 m-0">
                Pages
              </h2>
              <a
                href={publicPreviewHref}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-white hover:border-[#22577A] px-3 py-1.5 text-xs font-semibold text-[#22577A] no-underline transition-colors shrink-0"
              >
                <EyeOutlined />
                <span>Open</span>
              </a>
            </div>

            <div className="flex flex-wrap gap-2">
              {AD_PAGE_DEFINITIONS.map((def) => {
                const cfg = cms.pages[def.pageKey];
                const isSelected = def.pageKey === activePageKey;
                const count = cfg?.ads?.length || 0;
                return (
                  <button
                    key={def.pageKey}
                    type="button"
                    onClick={() => handleSelectPage(def.pageKey)}
                    className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                      isSelected
                        ? "bg-[#22577A] text-white border-[#22577A]"
                        : "bg-slate-50 text-slate-700 border-slate-200 hover:border-[#3393B8] hover:bg-white"
                    }`}
                  >
                    <span>{def.label}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold tabular-nums ${
                        isSelected
                          ? "bg-white/25 text-white"
                          : "bg-white text-[#22577A] border border-slate-200"
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Settings */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <h2 className="text-sm font-bold text-slate-900 m-0">
                Settings
              </h2>
              <div className="flex items-center gap-2.5 shrink-0">
                <span className="text-xs font-semibold text-slate-700">
                  Enabled
                </span>
                <Switch
                  checked={activeConfig.enabled}
                  onChange={(checked) =>
                    updateActivePageConfig((prev) => ({
                      ...prev,
                      enabled: checked,
                    }))
                  }
                />
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
              <div className="lg:col-span-7 space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                  <span>Automatic Slideshow Animation Time</span>
                  <span className="text-[#22577A] font-bold tabular-nums">
                    {(activeConfig.slideshowSpeedMs / 1000).toFixed(1)} seconds
                  </span>
                </div>
                <Slider
                  min={1.5}
                  max={20}
                  step={0.5}
                  value={Number(
                    (activeConfig.slideshowSpeedMs / 1000).toFixed(1)
                  )}
                  onChange={(sec) =>
                    updateActivePageConfig((prev) => ({
                      ...prev,
                      slideshowSpeedMs: clampSlideshowSpeedMs(
                        Number(sec) * 1000
                      ),
                    }))
                  }
                />
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {AD_SPEED_PRESETS.map((preset) => {
                    const active =
                      Math.abs(activeConfig.slideshowSpeedMs - preset.ms) < 250;
                    return (
                      <button
                        key={preset.ms}
                        type="button"
                        onClick={() =>
                          updateActivePageConfig((prev) => ({
                            ...prev,
                            slideshowSpeedMs: preset.ms,
                          }))
                        }
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors ${
                          active
                            ? "bg-[#22577A] text-white border-[#22577A]"
                            : "bg-slate-50 text-slate-600 border-slate-200 hover:border-[#3393B8]"
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="lg:col-span-5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 bg-slate-50 border border-slate-200/80 rounded-xl p-3.5">
                <div>
                  <div className="text-xs font-bold text-slate-800">
                    Exact Delay (Seconds)
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Range: 1.5s – 20s
                  </div>
                </div>
                <InputNumber
                  min={1.5}
                  max={20}
                  step={0.5}
                  value={Number(
                    (activeConfig.slideshowSpeedMs / 1000).toFixed(1)
                  )}
                  onChange={(val) =>
                    updateActivePageConfig((prev) => ({
                      ...prev,
                      slideshowSpeedMs: clampSlideshowSpeedMs(
                        (Number(val) || 4) * 1000
                      ),
                    }))
                  }
                  suffix="s"
                  style={{ width: 105 }}
                />
              </div>
            </div>
          </div>

          {/* Preview */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-sm font-bold text-slate-900 m-0">
                Preview
              </h2>
              <div className="flex items-center gap-2">
                {activeConfig.enabled && activePageAdCount > 0 && (
                  <Button
                    type="primary"
                    size="small"
                    icon={<EyeOutlined />}
                    onClick={() => setPopupPreviewOpen(true)}
                  >
                    Test
                  </Button>
                )}
                <Button
                  size="small"
                  icon={<ReloadOutlined />}
                  onClick={() => setPreviewResetTick((t) => t + 1)}
                >
                  Reset
                </Button>
              </div>
            </div>

            {activeConfig.enabled && activePageAdCount > 0 ? (
              <div className="rounded-xl bg-slate-900/5 border border-slate-200/80 p-4">
                <PageAdBannerSlideshow
                  pageKey={activePageKey}
                  variant="inline"
                  overrideConfig={activeConfig}
                  resetSignal={previewResetTick}
                />
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 py-8 px-4 text-center text-xs text-slate-500">
                Empty
              </div>
            )}

            {popupPreviewOpen && (
              <PageAdBannerSlideshow
                pageKey={activePageKey}
                variant="popup"
                overrideConfig={activeConfig}
                onDismiss={() => setPopupPreviewOpen(false)}
              />
            )}
          </div>

          {/* Ads */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <h2 className="text-sm font-bold text-slate-900 m-0">
                Ads ({activeConfig.ads.length})
              </h2>

              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 px-3 py-1.5 text-xs font-semibold text-[#22577A] cursor-pointer transition-colors">
                  <UploadOutlined />
                  <span>
                    {uploadingKey === "bulk-ad-upload" ? "..." : "Upload"}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      handleBulkUploadAds(e.target.files);
                      e.target.value = "";
                    }}
                  />
                </label>

                <Button
                  type="primary"
                  icon={<PlusOutlined />}
                  onClick={openAddAdModal}
                  style={{ background: "#22577A", borderColor: "#22577A" }}
                >
                  Add
                </Button>
              </div>
            </div>

            {activeConfig.ads.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 py-10 px-4 text-center space-y-3">
                <div className="text-sm font-semibold text-slate-700">
                  Empty
                </div>
                <div className="flex items-center justify-center gap-2 pt-1">
                  <Button
                    type="primary"
                    icon={<PlusOutlined />}
                    onClick={openAddAdModal}
                    style={{ background: "#22577A", borderColor: "#22577A" }}
                  >
                    Add
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {activeConfig.ads.map((ad, idx) => (
                  <div
                    key={ad.id}
                    className={`rounded-xl border p-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-start transition-colors ${
                      ad.paused
                        ? "border-amber-200 bg-amber-50/35"
                        : "border-slate-200 bg-slate-50/60"
                    }`}
                  >
                    {/* Image Thumbnail + Upload */}
                    <div className="lg:col-span-4 space-y-2">
                      <div className="relative w-full rounded-lg overflow-hidden bg-slate-200/75 border border-slate-200 p-2 flex items-center justify-center min-h-[120px]">
                        <img
                          src={ad.image}
                          alt={ad.title}
                          referrerPolicy="no-referrer"
                          className={`max-h-48 w-auto h-auto max-w-full object-contain rounded transition-opacity ${
                            ad.paused ? "opacity-55 grayscale-[25%]" : ""
                          }`}
                        />
                        {ad.paused && (
                          <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-amber-500 text-white text-[10px] font-bold uppercase tracking-wider shadow-xs">
                            Paused
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white hover:border-[#22577A] px-2.5 py-1.5 text-xs font-semibold text-[#22577A] cursor-pointer transition-colors">
                          <UploadOutlined />
                          <span>
                            {uploadingKey === ad.id
                              ? "Uploading..."
                              : "Upload Image"}
                          </span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              handleUploadSlideImage(ad.id, e.target.files?.[0]);
                              e.target.value = "";
                            }}
                          />
                        </label>

                        <Select
                          size="small"
                          style={{ minWidth: 150, flex: 1 }}
                          value={
                            AD_ASSET_PRESETS.some((p) => p.url === ad.image)
                              ? ad.image
                              : undefined
                          }
                          placeholder="Choose preset..."
                          options={AD_ASSET_PRESETS.map((p) => ({
                            label: p.label,
                            value: p.url,
                          }))}
                          onChange={(val) =>
                            updateActivePageConfig((prev) => ({
                              ...prev,
                              ads: prev.ads.map((item) =>
                                item.id === ad.id
                                  ? { ...item, image: val }
                                  : item
                              ),
                            }))
                          }
                        />
                      </div>
                    </div>

                    {/* Ad Metadata Inputs */}
                    <div className="lg:col-span-6 space-y-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-[#22577A] uppercase tracking-wider">
                          Advertisement #{idx + 1}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider ${
                            ad.paused
                              ? "bg-amber-100 text-amber-800 border border-amber-200"
                              : "bg-emerald-100 text-emerald-800 border border-emerald-200"
                          }`}
                        >
                          {ad.paused ? "PAUSED" : "ACTIVE"}
                        </span>
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Ad Title / Alt Label
                        </label>
                        <Input
                          value={ad.title}
                          placeholder="e.g. Custom Glazing Promo"
                          onChange={(e) => {
                            const val = e.target.value;
                            updateActivePageConfig((prev) => ({
                              ...prev,
                              ads: prev.ads.map((item) =>
                                item.id === ad.id
                                  ? { ...item, title: val }
                                  : item
                              ),
                            }));
                          }}
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            Image URL
                          </label>
                          <Input
                            value={ad.image}
                            placeholder="/uploads/banner.jpg"
                            onChange={(e) => {
                              const val = e.target.value;
                              updateActivePageConfig((prev) => ({
                                ...prev,
                                ads: prev.ads.map((item) =>
                                  item.id === ad.id
                                    ? { ...item, image: val }
                                    : item
                                ),
                              }));
                            }}
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            Image Click Link (Optional)
                          </label>
                          <Input
                            value={ad.linkUrl || ""}
                            placeholder="#/request-quote or https://..."
                            onChange={(e) => {
                              const val = e.target.value;
                              updateActivePageConfig((prev) => ({
                                ...prev,
                                ads: prev.ads.map((item) =>
                                  item.id === ad.id
                                    ? { ...item, linkUrl: val }
                                    : item
                                ),
                              }));
                            }}
                          />
                        </div>
                      </div>

                      {/* Promotion Referral Action Buttons */}
                      <div className="pt-2 border-t border-slate-200/80 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                            Referral CTA Buttons ({ad.buttons?.length || 0})
                          </span>
                          <Button
                            size="small"
                            type="dashed"
                            icon={<PlusOutlined />}
                            onClick={() => handleAddButtonToAd(ad.id)}
                          >
                            Add Promo Button
                          </Button>
                        </div>

                        {(ad.buttons || []).length > 0 && (
                          <div className="space-y-2">
                            {(ad.buttons || []).map((btn, btnIdx) => (
                              <div
                                key={btn.id}
                                className="grid grid-cols-1 sm:grid-cols-[170px_minmax(0,1fr)_auto] items-center gap-2 bg-white border border-slate-200 rounded-lg p-2"
                              >
                                <Input
                                  size="small"
                                  value={btn.label}
                                  placeholder={`Button ${btnIdx + 1} label`}
                                  onChange={(e) =>
                                    handleUpdateAdButton(
                                      ad.id,
                                      btn.id,
                                      "label",
                                      e.target.value
                                    )
                                  }
                                />
                                <Input
                                  size="small"
                                  value={btn.url}
                                  placeholder="Link URL (e.g. #/products/category/doors)"
                                  onChange={(e) =>
                                    handleUpdateAdButton(
                                      ad.id,
                                      btn.id,
                                      "url",
                                      e.target.value
                                    )
                                  }
                                />
                                <Button
                                  size="small"
                                  danger
                                  icon={<DeleteOutlined />}
                                  aria-label="Remove button"
                                  onClick={() =>
                                    handleDeleteAdButton(ad.id, btn.id)
                                  }
                                />
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Edit / Pause / Reorder / Delete Actions */}
                    <div className="lg:col-span-2 flex flex-wrap lg:flex-col items-center lg:items-end justify-end gap-2">
                      <Button
                        size="small"
                        type={ad.paused ? "primary" : "default"}
                        icon={
                          ad.paused ? (
                            <PlayCircleOutlined />
                          ) : (
                            <PauseCircleOutlined />
                          )
                        }
                        onClick={() => handleTogglePauseAd(ad)}
                        aria-label={
                          ad.paused
                            ? `Resume ${ad.title}`
                            : `Pause ${ad.title}`
                        }
                      >
                        {ad.paused ? "Resume" : "Pause"}
                      </Button>

                      <Button
                        size="small"
                        icon={<EditOutlined />}
                        onClick={() => openEditAdModal(ad)}
                      >
                        Edit
                      </Button>

                      <div className="flex items-center gap-1.5">
                        <Button
                          size="small"
                          icon={<ArrowUpOutlined />}
                          disabled={idx === 0}
                          onClick={() => handleMoveAd(idx, idx - 1)}
                          aria-label="Move advertisement up"
                        />
                        <Button
                          size="small"
                          icon={<ArrowDownOutlined />}
                          disabled={idx === activeConfig.ads.length - 1}
                          onClick={() => handleMoveAd(idx, idx + 1)}
                          aria-label="Move advertisement down"
                        />
                      </div>

                      <Popconfirm
                        title={
                          isAdmin
                            ? "Delete this advertisement immediately?"
                            : "Submit banner removal for Administrator approval?"
                        }
                        okText={isAdmin ? "Delete" : "Submit"}
                        cancelText="Cancel"
                        onConfirm={() => handleDeleteAd(ad.id)}
                      >
                        <Button size="small" danger icon={<DeleteOutlined />}>
                          Delete
                        </Button>
                      </Popconfirm>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="pt-2 flex justify-end border-t border-slate-100">
              <Button
                type="primary"
                size="large"
                icon={isAdmin ? <SaveOutlined /> : <SendOutlined />}
                loading={saving}
                onClick={handleSaveActivePage}
                style={{ background: "#22577A", borderColor: "#22577A" }}
              >
                {isAdmin ? "Publish Banners Live" : "Submit for Admin Approval"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Modal */}
      <Modal
        open={adModalOpen}
        onCancel={() => setAdModalOpen(false)}
        title={
          <span className="font-bold text-slate-900">
            {editingAdId ? "Edit Advertisement" : "Add Advertisement"}
          </span>
        }
        okText={
          isAdmin
            ? editingAdId
              ? "Save & Publish Live"
              : "Add & Publish Live"
            : "Submit for Admin Approval"
        }
        confirmLoading={savingModalAd}
        onOk={handleSaveAdModal}
        width={640}
        destroyOnHidden
      >
        <div className="space-y-4 pt-2">
          {/* Natural Image Preview */}
          <div className="rounded-xl border border-slate-200 bg-slate-100 p-3 flex flex-col items-center justify-center gap-2 min-h-[140px]">
            {draftImage ? (
              <img
                src={draftImage}
                alt={draftTitle || "Ad Preview"}
                className="max-h-52 w-auto h-auto max-w-full object-contain rounded"
              />
            ) : (
              <span className="text-xs text-slate-400">No image selected</span>
            )}

            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white hover:border-[#22577A] px-3 py-1.5 text-xs font-semibold text-[#22577A] cursor-pointer">
                <UploadOutlined />
                <span>
                  {uploadingKey === "modal-draft"
                    ? "Uploading..."
                    : "Upload Ad Image"}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    handleUploadSlideImage("modal-draft", e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
              </label>

              <Select
                size="small"
                style={{ minWidth: 180 }}
                value={
                  AD_ASSET_PRESETS.some((p) => p.url === draftImage)
                    ? draftImage
                    : undefined
                }
                placeholder="Or pick architectural image..."
                options={AD_ASSET_PRESETS.map((p) => ({
                  label: p.label,
                  value: p.url,
                }))}
                onChange={(val) => setDraftImage(val)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Advertisement Title
              </label>
              <Input
                value={draftTitle}
                placeholder="e.g. Thermal Door Offer"
                onChange={(e) => setDraftTitle(e.target.value)}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Image URL
              </label>
              <Input
                value={draftImage}
                placeholder="/assets/products/door.jpg"
                onChange={(e) => setDraftImage(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Image Click Destination Link (Optional)
            </label>
            <Input
              value={draftLinkUrl}
              placeholder="#/products/category/doors or https://..."
              onChange={(e) => setDraftLinkUrl(e.target.value)}
            />
          </div>

          <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
            <div>
              <div className="text-xs font-bold text-slate-800">
                Pause Advertisement
              </div>
              <div className="text-[11px] text-slate-500">
                Paused ads stay saved in Admin but are hidden from public popups.
              </div>
            </div>
            <Switch checked={draftPaused} onChange={setDraftPaused} />
          </div>

          {/* Referral Buttons inside Modal */}
          <div className="border-t border-slate-100 pt-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700">
                Referral CTA Buttons ({draftButtons.length})
              </span>
              <Button
                size="small"
                type="dashed"
                icon={<PlusOutlined />}
                onClick={() =>
                  setDraftButtons((prev) => [
                    ...prev,
                    {
                      id: `btn-draft-${Date.now()}`,
                      label: prev.length === 0 ? "Explore Offer" : "Get Quote",
                      url: "#/products",
                    },
                  ])
                }
              >
                Add Referral Button
              </Button>
            </div>

            {draftButtons.map((btn, idx) => (
              <div
                key={btn.id}
                className="grid grid-cols-1 sm:grid-cols-[175px_minmax(0,1fr)_auto] items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg p-2"
              >
                <Input
                  size="small"
                  value={btn.label}
                  placeholder={`Button ${idx + 1} label`}
                  onChange={(e) => {
                    const val = e.target.value;
                    setDraftButtons((prev) =>
                      prev.map((item) =>
                        item.id === btn.id ? { ...item, label: val } : item
                      )
                    );
                  }}
                />
                <Input
                  size="small"
                  value={btn.url}
                  placeholder="#/products or https://..."
                  onChange={(e) => {
                    const val = e.target.value;
                    setDraftButtons((prev) =>
                      prev.map((item) =>
                        item.id === btn.id ? { ...item, url: val } : item
                      )
                    );
                  }}
                />
                <Button
                  size="small"
                  danger
                  icon={<DeleteOutlined />}
                  aria-label="Remove referral button"
                  onClick={() =>
                    setDraftButtons((prev) =>
                      prev.filter((item) => item.id !== btn.id)
                    )
                  }
                />
              </div>
            ))}
          </div>
        </div>
      </Modal>
      <PromoCardSetupModal
        key={`${editingPromoCard?.id || "page-ads-new-promo-card"}-${promoModalInitialSection}`}
        open={promoCardModalOpen}
        initialSection={promoModalInitialSection}
        onClose={() => {
          setPromoCardModalOpen(false);
          setEditingPromoCard(null);
          setPromoModalInitialSection("details");
        }}
        editingCard={editingPromoCard}
        onSaved={() => void fetchPromoCards()}
      />
    </AdminPortalShell>
  );
}
