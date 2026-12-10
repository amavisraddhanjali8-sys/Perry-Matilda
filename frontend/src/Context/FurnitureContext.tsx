import React, { useState, useEffect, useCallback, useMemo } from "react";
import AxiosConfig from "./AxiosConfig";
import {
  type FurnitureProduct,
  type CartItem,
  FURNITURE_CATALOG,
} from "../data/furnitureCatalog";
import { FurnitureContext } from "./furnitureContextDef";
import type { ProductCustomizationPayload, Promotion } from "../../../shared/commercePlatformHelpers";
import {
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

const STORAGE_KEY_CURRENCY = "furnish_currency";
const STORAGE_KEY_CART = "furnish_cart";
const STORAGE_KEY_WISHLIST = "furnish_wishlist";
const STORAGE_KEY_DESIGNS = "furnish_product_designs";
const STORAGE_KEY_APPROVAL_SETTINGS = "furnish_approval_settings";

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
  const [promoCards, setPromoCards] = useState<PromoOfferItem[]>(PROMO_OFFERS);
  const [catalogLoading, setCatalogLoading] = useState<boolean>(false);

  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [selectedRoom, setSelectedRoom] = useState<string>("drawing");
  const [searchQuery, setSearchQuery] = useState<string>("");

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_CART);
      return saved
        ? JSON.parse(saved)
        : [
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
    try {
      const saved = localStorage.getItem(STORAGE_KEY_WISHLIST);
      return saved ? JSON.parse(saved) : ["irul-chair", "white-fabric-sofa"];
    } catch {
      return ["irul-chair"];
    }
  });

  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [active360Product, setActive360Product] = useState<FurnitureProduct | null>(null);
  const [activeCustomizerProduct, setActiveCustomizerProduct] = useState<FurnitureProduct | null>(null);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isWishlistOpen, setIsWishlistOpen] = useState(false);

  const refreshPromoCards = useCallback(async () => {
    try {
      const res = await AxiosConfig.get<{ data?: Partial<PromoOfferItem>[] }>(
        "/api/v1/commerce/promo-cards?activeOnly=true",
        { headers: { "x-no-cache": "true" } }
      );
      if (Array.isArray(res.data?.data)) {
        setPromoCards(res.data.data.map((raw, idx) => normalizePromoOfferItem(raw, idx)));
      }
    } catch {
      // keep existing promoCards fallback
    }
  }, []);

  const refreshCatalog = useCallback(async () => {
    setCatalogLoading(true);
    try {
      const [prodRes, catRes, promoRes, promoCardsRes, designConfigsRes, approvalSettingsRes] =
        await Promise.allSettled([
          AxiosConfig.get<{ data?: Partial<DesignItem>[] }>("/api/products"),
          AxiosConfig.get<{ data?: Partial<ProductCategory>[] }>("/products/categories"),
          AxiosConfig.get<{ promotions?: Promotion[] }>("/api/v1/commerce/promotions?activeOnly=true"),
          AxiosConfig.get<{ data?: Partial<PromoOfferItem>[] }>("/api/v1/commerce/promo-cards?activeOnly=true"),
          AxiosConfig.get<{ data?: Record<string, ProductPageDesignConfig> }>("/api/v1/products/designs"),
          AxiosConfig.get<{ data?: ApprovalDelegationSettings }>("/api/v1/products/approvals/settings"),
        ]);

      if (
        prodRes.status === "fulfilled" &&
        Array.isArray(prodRes.value.data?.data) &&
        prodRes.value.data.data.length > 0
      ) {
        setDesignProducts(
          prodRes.value.data.data.map((raw, idx) => normalizeDesignItem(raw, idx))
        );
      }
      if (
        catRes.status === "fulfilled" &&
        Array.isArray(catRes.value.data?.data) &&
        catRes.value.data.data.length > 0
      ) {
        setCategories(
          catRes.value.data.data.map((raw, idx) => normalizeProductCategory(raw, idx))
        );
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
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshCatalog();
    const handlePromoCardsRefresh = () => {
      void refreshPromoCards();
    };
    window.addEventListener(PROMO_CARDS_UPDATED_EVENT, handlePromoCardsRefresh);
    return () => {
      window.removeEventListener(PROMO_CARDS_UPDATED_EVENT, handlePromoCardsRefresh);
    };
  }, [refreshCatalog, refreshPromoCards]);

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
  ) => {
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
  };

  const addBundleToCart = (product: FurnitureProduct, bundle: ProductBundleOffer) => {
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
    setWishlist((prev) =>
      prev.includes(key) ? prev.filter((id) => id !== key) : [...prev, key]
    );
  };

  const isInWishlist = (productId: string | number) => wishlist.includes(String(productId));

  const moveAllWishlistToCart = () => {
    const wishProds = products.filter((p) => wishlist.includes(p.id));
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
        promoCards,
        catalogLoading,
        refreshCatalog,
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
