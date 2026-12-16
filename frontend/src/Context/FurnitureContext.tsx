import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import AxiosConfig from "./AxiosConfig";
import { useFirebase } from "./FirebaseContext";
import {
  deleteWishlistItem,
  fetchUserCart,
  fetchUserWishlist,
  saveWishlistItem,
  syncUserCart,
} from "../lib/firestoreService";
import {
  type FurnitureProduct,
  type CartItem,
  FURNITURE_CATALOG,
} from "../data/furnitureCatalog";
import { FurnitureContext } from "./furnitureContextDef";
import {
  DEFAULT_CAMPAIGNS,
  type MarketingCampaignRecord,
  type ProductCustomizationPayload,
  type Promotion,
} from "../../../shared/commercePlatformHelpers";
import { isOperatorRole } from "../../../shared/roleHelpers";
import {
  CATEGORIES_UPDATED_EVENT,
  DEFAULT_DESIGNS_CATALOG,
  DEFAULT_PRODUCT_CATEGORIES,
  normalizeDesignItem,
  normalizeProductCategory,
  type DesignItem,
  type ProductCategory,
} from "../../../shared/productCatalogHelpers";
import {
  DEFAULT_CURRENCY,
  type CurrencyCode,
  convertPrice as convertCurrencyPrice,
  formatPrice as formatCurrencyPrice,
} from "../../../shared/currencyHelpers";
import {
  DEFAULT_APPROVAL_SETTINGS,
  type ApprovalDelegationSettings,
  type ProductBundleOffer,
  type ProductPageDesignConfig,
} from "../../../shared/productDesignAndBundleHelpers";
import {
  PROMO_CARDS_UPDATED_EVENT,
  PROMO_OFFERS,
  normalizePromoOfferItem,
  type PromoOfferItem,
} from "../../../shared/promoHelpers";
import {
  DEFAULT_LOCATION_ZONES,
  LOCATION_STORAGE_KEY,
  LOCATION_UPDATED_EVENT,
  matchZoneForLocation,
  normalizeLocationZone,
  resolveLocationPricing,
  type DetectedLocation,
  type LocationZone,
  type ProductLocationPriceRule,
} from "../../../shared/locationPricingHelpers";
import {
  canProductDirectCheckout,
  getUnifiedProductById,
  hydrateServerUnifiedOverrides,
  isChairOrSofaProduct,
  type UnifiedProduct,
} from "../../../shared/unifiedProductTypes";

const STORAGE_KEY_CURRENCY = "furnish_currency";
const STORAGE_KEY_CART = "furnish_cart";
const STORAGE_KEY_WISHLIST = "furnish_wishlist";
const STORAGE_KEY_DESIGNS = "furnish_product_designs";
const STORAGE_KEY_APPROVAL_SETTINGS = "furnish_approval_settings";
const LOCATION_CLEARED_KEY = "innovista_location_cleared_v1";

export const FurnitureProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Currency state - locked strictly to LKR per system-wide currency policy
  const [currency, setCurrencyState] = useState<CurrencyCode>(() => {
    try {
      localStorage.setItem(STORAGE_KEY_CURRENCY, DEFAULT_CURRENCY);
    } catch {
      // ignore
    }
    return DEFAULT_CURRENCY;
  });

  const setCurrency = useCallback(() => {
    setCurrencyState(DEFAULT_CURRENCY);
    try {
      localStorage.setItem(STORAGE_KEY_CURRENCY, DEFAULT_CURRENCY);
    } catch {
      // ignore
    }
  }, []);

  const formatPrice = useCallback(
    (amountInUSD: number): string => {
      return formatCurrencyPrice(amountInUSD, "LKR", "USD");
    },
    []
  );

  const convertPrice = useCallback(
    (amountInUSD: number): number => {
      return convertCurrencyPrice(amountInUSD, "LKR", "USD");
    },
    []
  );

  // Approval delegation settings
  const [approvalSettings, setApprovalSettings] = useState<ApprovalDelegationSettings>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_APPROVAL_SETTINGS);
      return saved ? JSON.parse(saved) : DEFAULT_APPROVAL_SETTINGS;
    } catch {
      return DEFAULT_APPROVAL_SETTINGS;
    }
  });

  // Product Page custom designs & status
  const [productDesignConfigs, setProductDesignConfigs] = useState<
    Record<string, ProductPageDesignConfig>
  >(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_DESIGNS);
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const STORAGE_KEY_CUSTOM_OVERRIDES = "furniture_custom_overrides";
  const [customProductOverrides, setCustomProductOverrides] = useState<
    Record<string, Partial<FurnitureProduct>>
  >(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_CUSTOM_OVERRIDES);
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const updateProductMediaAndVariants = useCallback(
    (
      productId: string,
      updates: {
        colors?: FurnitureProduct["colors"];
        videoUrl?: string;
        model3dUrl?: string;
        image?: string;
      }
    ) => {
      setCustomProductOverrides((prev) => {
        const next = {
          ...prev,
          [productId]: {
            ...(prev[productId] || {}),
            ...updates,
          },
        };
        try {
          localStorage.setItem(STORAGE_KEY_CUSTOM_OVERRIDES, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
    },
    []
  );

  // Base catalog + any merged published/approved designs + custom overrides
  const [baseProducts] = useState<FurnitureProduct[]>(FURNITURE_CATALOG);

  const products = useMemo(() => {
    return baseProducts.map((prod) => {
      const design = productDesignConfigs[prod.id];
      const customOverride = customProductOverrides[prod.id] || {};

      let merged: FurnitureProduct = {
        ...prod,
        ...customOverride,
        colors: (customOverride.colors || design?.customColors || prod.colors) as FurnitureProduct["colors"],
        videoUrl: customOverride.videoUrl || design?.videoUrl || prod.videoUrl,
        model3dUrl: customOverride.model3dUrl || design?.model3dUrl || prod.model3dUrl,
      };

      if (design) {
        if (design.status === "published") {
          merged = {
            ...merged,
            tag: design.promotionalRibbon || merged.tag,
            bundleOffer:
              design.bundleOffer !== undefined
                ? design.bundleOffer || undefined
                : merged.bundleOffer,
            designConfig: design,
          };
        } else {
          merged = {
            ...merged,
            designConfig: design,
          };
        }
      }
      return merged;
    });
  }, [baseProducts, productDesignConfigs, customProductOverrides]);

  const [designProducts, setDesignProducts] = useState<DesignItem[]>(DEFAULT_DESIGNS_CATALOG);
  const [categories, setCategories] = useState<ProductCategory[]>(DEFAULT_PRODUCT_CATEGORIES);
  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [campaigns, setCampaigns] = useState<MarketingCampaignRecord[]>(DEFAULT_CAMPAIGNS);
  const [promoCards, setPromoCards] = useState<PromoOfferItem[]>(PROMO_OFFERS);
  const [catalogLoading, setCatalogLoading] = useState<boolean>(false);
  const [unifiedVersion, setUnifiedVersion] = useState<number>(1);

  // Location Tracking & Zone Pricing State (strict General Price fallback when unknown/cleared)
  const [locationZones, setLocationZones] = useState<LocationZone[]>(DEFAULT_LOCATION_ZONES);
  const [locationDetecting, setLocationDetecting] = useState<boolean>(false);
  const [isLocationModalOpen, setIsLocationModalOpen] = useState<boolean>(false);
  const [customerLocation, setCustomerLocation] = useState<DetectedLocation | null>(() => {
    try {
      if (localStorage.getItem(LOCATION_CLEARED_KEY) === "1") return null;
      const saved = localStorage.getItem(LOCATION_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as DetectedLocation) : null;
    } catch {
      return null;
    }
  });

  const isGeneralPriceFallback = useMemo(() => {
    if (!customerLocation) return true;
    return !matchZoneForLocation(customerLocation, locationZones);
  }, [customerLocation, locationZones]);

  const persistLocation = useCallback((loc: DetectedLocation | null) => {
    setCustomerLocation(loc);
    try {
      if (loc) {
        localStorage.removeItem(LOCATION_CLEARED_KEY);
        localStorage.setItem(LOCATION_STORAGE_KEY, JSON.stringify(loc));
      } else {
        localStorage.setItem(LOCATION_CLEARED_KEY, "1");
        localStorage.removeItem(LOCATION_STORAGE_KEY);
      }
      window.dispatchEvent(new Event(LOCATION_UPDATED_EVENT));
    } catch {
      // ignore storage failure
    }
  }, []);

  const refreshLocationZones = useCallback(async () => {
    try {
      const res = await AxiosConfig.get<{ data?: LocationZone[] }>(
        "/api/v1/commerce/location-zones",
        { headers: { "x-no-cache": "true" } }
      );
      if (Array.isArray(res.data?.data) && res.data.data.length > 0) {
        setLocationZones(res.data.data.map((z, idx) => normalizeLocationZone(z, idx)));
      }
    } catch {
      // keep default zones
    }
  }, []);

  const detectLocationAuto = useCallback(
    async (useGps = true) => {
      setLocationDetecting(true);
      try {
        let coords: { lat: number; lng: number } | null = null;
        if (useGps && typeof navigator !== "undefined" && navigator.geolocation) {
          coords = await new Promise<{ lat: number; lng: number } | null>((resolve) => {
            const timer = setTimeout(() => resolve(null), 5000);
            navigator.geolocation.getCurrentPosition(
              (pos) => {
                clearTimeout(timer);
                resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude });
              },
              () => {
                clearTimeout(timer);
                resolve(null);
              },
              { enableHighAccuracy: false, timeout: 4500, maximumAge: 300000 }
            );
          });
        }

        const res = await AxiosConfig.post<{
          data?: {
            location: DetectedLocation | null;
            zone: LocationZone | null;
            isGeneralFallback: boolean;
          };
        }>("/api/v1/commerce/location/detect", coords || {});

        const payload = res.data?.data;
        if (payload && !payload.isGeneralFallback && payload.location) {
          persistLocation(payload.location);
        } else {
          // Strict fallback to General Price when location cannot be verified
          persistLocation(null);
        }
      } catch {
        persistLocation(null);
      } finally {
        setLocationDetecting(false);
      }
    },
    [persistLocation]
  );

  const setManualLocation = useCallback(
    async (loc: Partial<DetectedLocation>) => {
      setLocationDetecting(true);
      try {
        const res = await AxiosConfig.post<{
          data?: {
            location: DetectedLocation | null;
            zone: LocationZone | null;
            isGeneralFallback: boolean;
          };
        }>("/api/v1/commerce/location/detect", loc);
        const payload = res.data?.data;
        if (payload && !payload.isGeneralFallback && payload.location) {
          persistLocation({ ...payload.location, source: "manual" });
          return;
        }
      } catch {
        // local zone matching fallback below
      } finally {
        setLocationDetecting(false);
      }

      const candidate: DetectedLocation = {
        country: loc.country || "Sri Lanka",
        region: loc.region || "",
        city: loc.city || loc.region || loc.country || "",
        postalCode: loc.postalCode,
        zoneKey: loc.zoneKey,
        source: "manual",
        label: loc.label || loc.city || loc.region || loc.country || "General Price",
      };
      const matched = matchZoneForLocation(candidate, locationZones);
      if (matched) {
        persistLocation({
          ...candidate,
          zoneKey: matched.zoneKey,
          label: candidate.city || matched.name,
        });
      } else {
        persistLocation(null);
      }
    },
    [locationZones, persistLocation]
  );

  const clearLocationToGeneral = useCallback(() => {
    persistLocation(null);
  }, [persistLocation]);

  const resolveProductPricing = useCallback(
    (params: {
      basePriceUsd: number;
      baseComparePriceUsd?: number;
      defaultShippingUsd?: number;
      defaultDays?: number;
      locationRules?: ProductLocationPriceRule[];
    }) => {
      return resolveLocationPricing({
        ...params,
        location: customerLocation,
        zones: locationZones,
      });
    },
    [customerLocation, locationZones]
  );

  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [selectedRoom, setSelectedRoom] = useState<string>("drawing");
  const [searchQuery, setSearchQuery] = useState<string>("");

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_CART);
      if (saved) {
        const parsed = JSON.parse(saved) as CartItem[];
        if (Array.isArray(parsed)) {
          return parsed.filter(
            (item) =>
              item?.product &&
              isChairOrSofaProduct(item.product) &&
              canProductDirectCheckout(
                getUnifiedProductById(item.product.id, FURNITURE_CATALOG, [])
              )
          );
        }
      }
      return [
        {
          product: FURNITURE_CATALOG[0],
          quantity: 1,
          selectedColor: FURNITURE_CATALOG[0].colors[0].name,
        },
      ];
    } catch {
      return [];
    }
  });

  const [wishlist, setWishlist] = useState<string[]>(() => {
    const validIds = new Set(FURNITURE_CATALOG.map((p) => p.id.toLowerCase()));
    try {
      const saved = localStorage.getItem(STORAGE_KEY_WISHLIST);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed
            .map(String)
            .filter((id) => validIds.has(id.toLowerCase()));
        }
      }
      return ["irul-chair", "white-fabric-sofa"];
    } catch {
      return ["irul-chair"];
    }
  });

  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [active360Product, setActive360Product] = useState<FurnitureProduct | null>(null);
  const [activeCustomizerProduct, setActiveCustomizerProduct] = useState<FurnitureProduct | null>(null);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isWishlistOpen, setIsWishlistOpen] = useState(false);
  const { firebaseUser, firebaseAuthReady } = useFirebase();
  const hydratedFirestoreUidRef = useRef<string | null>(null);
  const skipNextCartSyncRef = useRef(true);
  const [firestoreCartReady, setFirestoreCartReady] = useState(false);

  const isCurrentSessionOperator = useCallback((): boolean => {
    try {
      const raw = sessionStorage.getItem("userProfile");
      if (!raw) return false;
      const parsed = JSON.parse(raw) as { role?: string };
      return isOperatorRole(parsed?.role);
    } catch {
      return false;
    }
  }, []);

  const refreshPromoCards = useCallback(async () => {
    try {
      const activeOnly = !isCurrentSessionOperator();
      const res = await AxiosConfig.get<{ data?: Partial<PromoOfferItem>[] }>(
        `/api/v1/commerce/promo-cards?activeOnly=${activeOnly ? "true" : "false"}`,
        { headers: { "x-no-cache": "true" } }
      );
      if (Array.isArray(res.data?.data)) {
        setPromoCards(res.data.data.map((raw, idx) => normalizePromoOfferItem(raw, idx)));
      }
    } catch {
      // keep existing promoCards fallback
    }
  }, [isCurrentSessionOperator]);

  const refreshCampaigns = useCallback(async () => {
    try {
      const res = await AxiosConfig.get<{ data?: MarketingCampaignRecord[] }>(
        "/api/v1/commerce/campaigns",
        { headers: { "x-no-cache": "true" } }
      );
      if (Array.isArray(res.data?.data)) {
        setCampaigns(res.data.data);
      }
    } catch {
      // keep existing campaigns fallback
    }
  }, []);

  const refreshCategories = useCallback(async () => {
    try {
      const res = await AxiosConfig.get<{ data?: Partial<ProductCategory>[] }>(
        "/products/categories",
        { headers: { "x-no-cache": "true" } }
      );
      if (Array.isArray(res.data?.data) && res.data.data.length > 0) {
        setCategories(
          res.data.data
            .map((raw, idx) => normalizeProductCategory(raw, idx))
            .sort((a, b) => a.displayOrder - b.displayOrder)
        );
      }
    } catch {
      // keep existing categories fallback
    }
  }, []);

  const refreshCatalog = useCallback(async () => {
    setCatalogLoading(true);
    try {
      const activeOnly = !isCurrentSessionOperator();
      const [
        prodRes,
        catRes,
        promoRes,
        promoCardsRes,
        designConfigsRes,
        approvalSettingsRes,
        unifiedRes,
        zonesRes,
        campaignsRes,
      ] = await Promise.allSettled([
        AxiosConfig.get<{ data?: Partial<DesignItem>[] }>("/api/products"),
        AxiosConfig.get<{ data?: Partial<ProductCategory>[] }>("/products/categories"),
        AxiosConfig.get<{ promotions?: Promotion[] }>("/api/v1/commerce/promotions?activeOnly=true"),
        AxiosConfig.get<{ data?: Partial<PromoOfferItem>[] }>(
          `/api/v1/commerce/promo-cards?activeOnly=${activeOnly ? "true" : "false"}`
        ),
        AxiosConfig.get<{ data?: Record<string, ProductPageDesignConfig> }>("/api/v1/products/designs"),
        AxiosConfig.get<{ data?: ApprovalDelegationSettings }>("/api/v1/products/approvals/settings"),
        AxiosConfig.get<{
          data?: {
            items?: Record<string, Partial<UnifiedProduct> & { id: string }>;
            deletedIds?: string[];
          };
        }>("/api/v1/products/unified", { headers: { "x-no-cache": "true" } }),
        AxiosConfig.get<{ data?: LocationZone[] }>("/api/v1/commerce/location-zones", {
          headers: { "x-no-cache": "true" },
        }),
        AxiosConfig.get<{ data?: MarketingCampaignRecord[] }>("/api/v1/commerce/campaigns", {
          headers: { "x-no-cache": "true" },
        }),
      ]);

      if (prodRes.status === "fulfilled" && Array.isArray(prodRes.value.data?.data)) {
        const seatingDesigns = prodRes.value.data.data
          .map((raw, idx) => normalizeDesignItem(raw, idx))
          .filter((item) =>
            isChairOrSofaProduct({
              id: String(item.DesignID),
              category: item.Categories?.[0],
              title: item.Design_Name,
            })
          );
        setDesignProducts(seatingDesigns);
      }
      if (
        catRes.status === "fulfilled" &&
        Array.isArray(catRes.value.data?.data) &&
        catRes.value.data.data.length > 0
      ) {
        const liveCats = catRes.value.data.data
          .map((raw, idx) => normalizeProductCategory(raw, idx))
          .sort((a, b) => a.displayOrder - b.displayOrder);
        setCategories(liveCats.length > 0 ? liveCats : DEFAULT_PRODUCT_CATEGORIES);
      }
      if (promoRes.status === "fulfilled" && Array.isArray(promoRes.value.data?.promotions)) {
        setPromotions(promoRes.value.data.promotions);
      }
      if (promoCardsRes.status === "fulfilled" && Array.isArray(promoCardsRes.value.data?.data)) {
        setPromoCards(
          promoCardsRes.value.data.data.map((raw, idx) => normalizePromoOfferItem(raw, idx))
        );
      }
      if (designConfigsRes.status === "fulfilled" && designConfigsRes.value.data?.data) {
        setProductDesignConfigs((prev) => ({
          ...prev,
          ...designConfigsRes.value.data?.data,
        }));
      }
      if (approvalSettingsRes.status === "fulfilled" && approvalSettingsRes.value.data?.data) {
        setApprovalSettings(approvalSettingsRes.value.data.data);
      }
      if (unifiedRes.status === "fulfilled" && unifiedRes.value.data?.data) {
        const itemsObj = unifiedRes.value.data.data.items || {};
        const deletedList = unifiedRes.value.data.data.deletedIds || [];
        hydrateServerUnifiedOverrides(Object.values(itemsObj), deletedList);
        setUnifiedVersion((v) => v + 1);
      }
      if (zonesRes.status === "fulfilled" && Array.isArray(zonesRes.value.data?.data)) {
        setLocationZones(zonesRes.value.data.data.map((z, idx) => normalizeLocationZone(z, idx)));
      }
      if (campaignsRes.status === "fulfilled" && Array.isArray(campaignsRes.value.data?.data)) {
        setCampaigns(campaignsRes.value.data.data);
      }
    } finally {
      setCatalogLoading(false);
    }
  }, [isCurrentSessionOperator]);

  useEffect(() => {
    refreshCatalog();
    // Silent initial IP/header detection only if customer never picked or cleared location
    try {
      const hasSaved = Boolean(localStorage.getItem(LOCATION_STORAGE_KEY));
      const wasCleared = localStorage.getItem(LOCATION_CLEARED_KEY) === "1";
      if (!hasSaved && !wasCleared) {
        AxiosConfig.get<{
          data?: { location: DetectedLocation | null; isGeneralFallback: boolean };
        }>("/api/v1/commerce/location/detect")
          .then((res) => {
            const d = res.data?.data;
            if (d && !d.isGeneralFallback && d.location) {
              persistLocation(d.location);
            }
          })
          .catch(() => {
            // Keep General Price fallback silently
          });
      }
    } catch {
      // ignore
    }

    const handlePromoCardsRefresh = () => {
      void refreshPromoCards();
    };
    const handleCampaignsRefresh = () => {
      void refreshCampaigns();
    };
    const handleCategoriesRefresh = () => {
      void refreshCategories();
    };
    const handleUnifiedUpdated = () => {
      setUnifiedVersion((v) => v + 1);
    };
    window.addEventListener(PROMO_CARDS_UPDATED_EVENT, handlePromoCardsRefresh);
    window.addEventListener("innovista-auth-sync", handlePromoCardsRefresh);
    window.addEventListener("innovista-campaigns-updated", handleCampaignsRefresh);
    window.addEventListener(CATEGORIES_UPDATED_EVENT, handleCategoriesRefresh);
    window.addEventListener("unified-product-updated", handleUnifiedUpdated);
    return () => {
      window.removeEventListener(PROMO_CARDS_UPDATED_EVENT, handlePromoCardsRefresh);
      window.removeEventListener("innovista-auth-sync", handlePromoCardsRefresh);
      window.removeEventListener("innovista-campaigns-updated", handleCampaignsRefresh);
      window.removeEventListener(CATEGORIES_UPDATED_EVENT, handleCategoriesRefresh);
      window.removeEventListener("unified-product-updated", handleUnifiedUpdated);
    };
  }, [refreshCatalog, refreshPromoCards, refreshCampaigns, refreshCategories, persistLocation]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_CART, JSON.stringify(cart));
      window.dispatchEvent(new Event("innovista-cart-updated"));
    } catch {
      // ignore
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_WISHLIST, JSON.stringify(wishlist));
    } catch {
      // ignore
    }
  }, [wishlist]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    let cancelled = false;
    const syncWishlistFromServer = async () => {
      const token = sessionStorage.getItem("accessToken");
      if (!token) return;
      try {
        const res = await AxiosConfig.get<{ productIds?: string[] }>("/api/v1/me/wishlist", {
          headers: { "x-no-cache": "true" },
        });
        if (!cancelled && Array.isArray(res.data?.productIds)) {
          const serverIds = res.data.productIds.map(String).filter(Boolean);
          setWishlist(serverIds);
        }
      } catch {
        // Keep local wishlist fallback when offline or unauthenticated
      }
    };
    void syncWishlistFromServer();
    const handleAuthChange = () => {
      void syncWishlistFromServer();
    };
    window.addEventListener("storage", handleAuthChange);
    window.addEventListener("innovista-api-cache-clear", handleAuthChange);
    return () => {
      cancelled = true;
      window.removeEventListener("storage", handleAuthChange);
      window.removeEventListener("innovista-api-cache-clear", handleAuthChange);
    };
  }, []);

  useEffect(() => {
    if (!firebaseAuthReady) return;
    if (!firebaseUser || !firebaseUser.emailVerified) {
      hydratedFirestoreUidRef.current = null;
      skipNextCartSyncRef.current = true;
      setFirestoreCartReady(false);
      return;
    }
    if (hydratedFirestoreUidRef.current === firebaseUser.uid) return;
    hydratedFirestoreUidRef.current = firebaseUser.uid;
    let cancelled = false;

    const hydrateFromFirestore = async () => {
      try {
        const remoteWishlist = await fetchUserWishlist(firebaseUser.uid);
        if (!cancelled && remoteWishlist.length > 0) {
          setWishlist(remoteWishlist);
        }
      } catch {
        // Structured error already logged by handleFirestoreError
      }

      try {
        const remoteCart = await fetchUserCart(firebaseUser.uid);
        if (!cancelled) {
          skipNextCartSyncRef.current = true;
          if (remoteCart.length > 0) {
            const byId = new Map(FURNITURE_CATALOG.map((p) => [p.id, p]));
            const restored: CartItem[] = [];
            for (const entry of remoteCart) {
              const matched = byId.get(entry.productId);
              if (matched) {
                restored.push({
                  product: matched,
                  quantity: entry.quantity,
                  selectedColor: entry.selectedColor || matched.colors[0]?.name || "Default",
                });
              }
            }
            if (restored.length > 0) {
              setCart(restored);
            }
          }
          setFirestoreCartReady(true);
        }
      } catch {
        if (!cancelled) {
          skipNextCartSyncRef.current = true;
          setFirestoreCartReady(true);
        }
      }
    };

    void hydrateFromFirestore();
    return () => {
      cancelled = true;
    };
  }, [firebaseAuthReady, firebaseUser]);

  useEffect(() => {
    if (!firebaseAuthReady || !firebaseUser?.emailVerified || !firestoreCartReady) return;
    if (skipNextCartSyncRef.current) {
      skipNextCartSyncRef.current = false;
      return;
    }
    const timer = window.setTimeout(() => {
      void syncUserCart(
        firebaseUser,
        cart.map((item) => ({
          productId: item.product.id,
          productName: item.product.name,
          selectedColor: item.selectedColor,
          quantity: item.quantity,
          unitPrice: item.product.price + (item.customization?.totalCustomizationDelta || 0),
          imageUrl: item.product.image,
        }))
      ).catch(() => {});
    }, 1500);
    return () => {
      window.clearTimeout(timer);
    };
  }, [cart, firebaseAuthReady, firebaseUser, firestoreCartReady]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_DESIGNS, JSON.stringify(productDesignConfigs));
    } catch {
      // ignore
    }
  }, [productDesignConfigs]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY_APPROVAL_SETTINGS,
        JSON.stringify(approvalSettings)
      );
    } catch {
      // ignore
    }
  }, [approvalSettings]);

  const addToCart = (
    product: FurnitureProduct,
    quantity = 1,
    color?: string,
    customization?: ProductCustomizationPayload
  ): boolean => {
    const unified = getUnifiedProductById(product.id, products, designProducts);
    if (!canProductDirectCheckout(unified)) {
      return false;
    }
    const chosenColor = color || product.colors[0]?.name || "Default";
    setCart((prev) => {
      const existingIdx = prev.findIndex(
        (item) =>
          item.product.id === product.id &&
          item.selectedColor === chosenColor &&
          JSON.stringify(item.customization || {}) === JSON.stringify(customization || {})
      );
      if (existingIdx > -1) {
        const next = [...prev];
        next[existingIdx] = {
          ...next[existingIdx],
          quantity: next[existingIdx].quantity + quantity,
        };
        return next;
      }
      return [
        ...prev,
        {
          product,
          quantity,
          selectedColor: chosenColor,
          customization,
        },
      ];
    });
    setIsCartOpen(true);
    return true;
  };

  const addBundleToCart = (product: FurnitureProduct, bundle: ProductBundleOffer): boolean => {
    const unified = getUnifiedProductById(product.id, products, designProducts);
    if (!canProductDirectCheckout(unified)) {
      return false;
    }
    const chosenColor = product.colors[0]?.name || "Default";
    const bundleCustomization: ProductCustomizationPayload = {
      customNotes: `[BUNDLE OFFER: ${bundle.title}] Includes: ${bundle.includedItems.join(", ")}. Condition: ${bundle.conditionDescription}`,
      totalCustomizationDelta: bundle.bundlePrice - product.price,
    };

    setCart((prev) => [
      ...prev,
      {
        product: {
          ...product,
          name: `${product.name} (Bundle Deal)`,
          price: bundle.bundlePrice,
        },
        quantity: 1,
        selectedColor: chosenColor,
        customization: bundleCustomization,
      },
    ]);
    setIsCartOpen(true);
    return true;
  };

  const addDesignToQuoteCart = (designId: string | number): boolean => {
    try {
      const raw = JSON.parse(localStorage.getItem("cart") || "[]");
      const list = Array.isArray(raw) ? raw.map(String) : [];
      const key = String(designId);
      if (!list.includes(key)) {
        list.push(key);
        localStorage.setItem("cart", JSON.stringify(list));
        window.dispatchEvent(new Event("innovista-cart-updated"));
      }
      return true;
    } catch {
      return false;
    }
  };

  const removeFromCart = (productId: string, color: string) => {
    setCart((prev) =>
      prev.filter((item) => !(item.product.id === productId && item.selectedColor === color))
    );
  };

  const updateCartQuantity = (productId: string, color: string, quantity: number) => {
    if (quantity <= 0) {
      removeFromCart(productId, color);
      return;
    }
    setCart((prev) =>
      prev.map((item) => {
        if (item.product.id === productId && item.selectedColor === color) {
          return { ...item, quantity };
        }
        return item;
      })
    );
  };

  const clearCart = () => setCart([]);

  const toggleWishlist = (productId: string | number) => {
    const key = String(productId);
    const alreadySaved = wishlist.includes(key);
    setWishlist((prev) =>
      prev.includes(key) ? prev.filter((id) => id !== key) : [...prev, key]
    );
    const matched = alreadySaved ? undefined : products.find((p) => String(p.id) === key);
    if (typeof window !== "undefined" && sessionStorage.getItem("accessToken")) {
      if (alreadySaved) {
        AxiosConfig.delete(`/api/v1/me/wishlist/${encodeURIComponent(key)}`).catch(() => {});
      } else {
        AxiosConfig.post(`/api/v1/me/wishlist/${encodeURIComponent(key)}`, {
          productTitle: matched?.name || undefined,
        }).catch(() => {});
      }
    }
    if (firebaseUser?.emailVerified) {
      if (alreadySaved) {
        void deleteWishlistItem(firebaseUser.uid, key).catch(() => {});
      } else {
        void saveWishlistItem(firebaseUser, key, matched?.name || key).catch(() => {});
      }
    }
  };

  const isInWishlist = (productId: string | number) => wishlist.includes(String(productId));

  const moveAllWishlistToCart = () => {
    const wishProds = products.filter(
      (p) =>
        wishlist.includes(p.id) &&
        canProductDirectCheckout(getUnifiedProductById(p.id, products, designProducts))
    );
    if (wishProds.length === 0) return;

    setCart((prev) => {
      const updated = [...prev];
      for (const prod of wishProds) {
        const color = prod.colors[0]?.name || "Default";
        const idx = updated.findIndex(
          (c) => c.product.id === prod.id && c.selectedColor === color
        );
        if (idx > -1) {
          updated[idx] = { ...updated[idx], quantity: updated[idx].quantity + 1 };
        } else {
          updated.push({ product: prod, quantity: 1, selectedColor: color });
        }
      }
      return updated;
    });

    setIsCartOpen(true);
  };

  const toggleCompare = (productId: string | number) => {
    const key = String(productId);
    setCompareIds((prev) => {
      if (prev.includes(key)) return prev.filter((id) => id !== key);
      if (prev.length >= 4) return [...prev.slice(1), key];
      return [...prev, key];
    });
  };

  const clearCompare = () => setCompareIds([]);

  const open360View = (product: FurnitureProduct) => {
    setActive360Product(product);
    if (typeof window !== "undefined") {
      window.location.hash = `#/product/${product.id}?view=3d`;
    }
  };

  const close360View = () => {
    setActive360Product(null);
  };

  const openCustomizer = (product: FurnitureProduct) => {
    setActiveCustomizerProduct(product);
  };

  const closeCustomizer = () => {
    setActiveCustomizerProduct(null);
  };

  // Product Page Design Workflow methods
  const saveProductDesignDraft = async (config: ProductPageDesignConfig): Promise<boolean> => {
    const draft: ProductPageDesignConfig = {
      ...config,
      status: "draft",
      submittedAt: new Date().toISOString(),
    };
    setProductDesignConfigs((prev) => ({
      ...prev,
      [config.productId]: draft,
    }));
    try {
      await AxiosConfig.post(`/api/v1/products/${config.productId}/design`, draft);
    } catch {
      // Local fallback in state & storage is preserved
    }
    return true;
  };

  const submitProductDesignForApproval = async (
    config: ProductPageDesignConfig
  ): Promise<boolean> => {
    const pending: ProductPageDesignConfig = {
      ...config,
      status: "pending_approval",
      submittedAt: new Date().toISOString(),
    };
    setProductDesignConfigs((prev) => ({
      ...prev,
      [config.productId]: pending,
    }));
    try {
      await AxiosConfig.post(`/api/v1/products/${config.productId}/design/submit`, pending);
    } catch {
      // Local fallback in state & storage is preserved
    }
    return true;
  };

  const approveProductDesign = async (
    productId: string,
    approverEmail?: string
  ): Promise<boolean> => {
    const existing = productDesignConfigs[productId];
    if (!existing) return false;

    const approved: ProductPageDesignConfig = {
      ...existing,
      status: "published",
      approvedBy: approverEmail || "Administrator",
      approvedAt: new Date().toISOString(),
      rejectionReason: undefined,
    };
    setProductDesignConfigs((prev) => ({
      ...prev,
      [productId]: approved,
    }));
    try {
      await AxiosConfig.post(`/api/v1/products/${productId}/design/approve`, {
        approverEmail,
      });
    } catch {
      // Local fallback in state & storage is preserved
    }
    return true;
  };

  const rejectProductDesign = async (
    productId: string,
    reason: string
  ): Promise<boolean> => {
    const existing = productDesignConfigs[productId];
    if (!existing) return false;

    const rejected: ProductPageDesignConfig = {
      ...existing,
      status: "rejected",
      rejectionReason: reason || "Requires revision before publication.",
    };
    setProductDesignConfigs((prev) => ({
      ...prev,
      [productId]: rejected,
    }));
    try {
      await AxiosConfig.post(`/api/v1/products/${productId}/design/reject`, { reason });
    } catch {
      // Local fallback in state & storage is preserved
    }
    return true;
  };

  const updateApprovalSettings = async (
    newSettings: ApprovalDelegationSettings
  ): Promise<boolean> => {
    setApprovalSettings(newSettings);
    try {
      await AxiosConfig.post("/api/v1/products/approvals/settings", newSettings);
    } catch {
      // Local fallback in state & storage is preserved
    }
    return true;
  };

  const cartCount = cart.reduce((acc, item) => acc + item.quantity, 0);
  const cartSubtotal = cart.reduce((acc, item) => {
    const delta = item.customization?.totalCustomizationDelta || 0;
    return acc + (item.product.price + delta) * item.quantity;
  }, 0);

  const filteredProducts = products.filter((item) => {
    const matchCategory =
      selectedCategory === "all" || item.category === selectedCategory;
    const matchSearch =
      !searchQuery.trim() ||
      item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.designer.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.description.toLowerCase().includes(searchQuery.toLowerCase());
    return matchCategory && matchSearch;
  });

  return (
    <FurnitureContext.Provider
      value={{
        products,
        designProducts,
        categories,
        promotions,
        campaigns,
        promoCards,
        catalogLoading,
        unifiedVersion,
        refreshCatalog,
        refreshCampaigns,
        refreshPromoCards,
        refreshCategories,
        selectedCategory,
        setSelectedCategory,
        selectedRoom,
        setSelectedRoom,
        searchQuery,
        setSearchQuery,
        filteredProducts,
        currency,
        setCurrency,
        formatPrice,
        convertPrice,
        customerLocation,
        locationZones,
        locationDetecting,
        isGeneralPriceFallback,
        isLocationModalOpen,
        setIsLocationModalOpen,
        detectLocationAuto,
        setManualLocation,
        clearLocationToGeneral,
        refreshLocationZones,
        resolveProductPricing,
        cart,
        cartCount,
        cartSubtotal,
        addToCart,
        addBundleToCart,
        addDesignToQuoteCart,
        removeFromCart,
        updateCartQuantity,
        clearCart,
        wishlist,
        toggleWishlist,
        isInWishlist,
        moveAllWishlistToCart,
        compareIds,
        toggleCompare,
        clearCompare,
        active360Product,
        open360View,
        close360View,
        activeCustomizerProduct,
        openCustomizer,
        closeCustomizer,
        isCartOpen,
        setIsCartOpen,
        isWishlistOpen,
        setIsWishlistOpen,
        updateProductMediaAndVariants,
        productDesignConfigs,
        saveProductDesignDraft,
        submitProductDesignForApproval,
        approveProductDesign,
        rejectProductDesign,
        approvalSettings,
        updateApprovalSettings,
      }}
    >
      {children}
    </FurnitureContext.Provider>
  );
};
