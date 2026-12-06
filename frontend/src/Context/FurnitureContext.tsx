import React, { useState, useEffect, useCallback } from "react";
import AxiosConfig from "./AxiosConfig";
import {
  type FurnitureProduct,
  type CartItem,
  FURNITURE_CATALOG,
} from "../data/furnitureCatalog";
import { FurnitureContext } from "./furnitureContextDef";
import type { ProductCustomizationPayload, Promotion } from "../../../shared/commercePlatformHelpers";
import {
  normalizeDesignItem,
  normalizeProductCategory,
  type DesignItem,
  type ProductCategory,
} from "../../../shared/productCatalogHelpers";

export const FurnitureProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [products] = useState<FurnitureProduct[]>(FURNITURE_CATALOG);
  const [designProducts, setDesignProducts] = useState<DesignItem[]>([]);
  const [categories, setCategories] = useState<ProductCategory[]>([]);
  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [catalogLoading, setCatalogLoading] = useState<boolean>(false);

  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [selectedRoom, setSelectedRoom] = useState<string>("drawing");
  const [searchQuery, setSearchQuery] = useState<string>("");

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem("furnish_cart");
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
      const saved = localStorage.getItem("furnish_wishlist");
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
  const [isMobileDeviceSimulated, setIsMobileDeviceSimulated] = useState(false);

  const refreshCatalog = useCallback(async () => {
    setCatalogLoading(true);
    try {
      const [prodRes, catRes, promoRes] = await Promise.allSettled([
        AxiosConfig.get<{ data?: Partial<DesignItem>[] }>("/api/products"),
        AxiosConfig.get<{ data?: Partial<ProductCategory>[] }>("/products/categories"),
        AxiosConfig.get<{ promotions?: Promotion[] }>("/api/v1/commerce/promotions?activeOnly=true"),
      ]);

      if (prodRes.status === "fulfilled" && Array.isArray(prodRes.value.data?.data)) {
        setDesignProducts(
          prodRes.value.data.data.map((raw, idx) => normalizeDesignItem(raw, idx))
        );
      }
      if (catRes.status === "fulfilled" && Array.isArray(catRes.value.data?.data)) {
        setCategories(
          catRes.value.data.data.map((raw, idx) => normalizeProductCategory(raw, idx))
        );
      }
      if (promoRes.status === "fulfilled" && Array.isArray(promoRes.value.data?.promotions)) {
        setPromotions(promoRes.value.data.promotions);
      }
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshCatalog();
  }, [refreshCatalog]);

  useEffect(() => {
    try {
      localStorage.setItem("furnish_cart", JSON.stringify(cart));
      window.dispatchEvent(new Event("innovista-cart-updated"));
    } catch {
      // ignore storage errors
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem("furnish_wishlist", JSON.stringify(wishlist));
    } catch {
      // ignore storage errors
    }
  }, [wishlist]);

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
        catalogLoading,
        refreshCatalog,
        selectedCategory,
        setSelectedCategory,
        selectedRoom,
        setSelectedRoom,
        searchQuery,
        setSearchQuery,
        filteredProducts,
        cart,
        cartCount,
        cartSubtotal,
        addToCart,
        addDesignToQuoteCart,
        removeFromCart,
        updateCartQuantity,
        clearCart,
        wishlist,
        toggleWishlist,
        isInWishlist,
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
        isMobileDeviceSimulated,
        setIsMobileDeviceSimulated,
      }}
    >
      {children}
    </FurnitureContext.Provider>
  );
};
