import React, { useState, useEffect } from "react";
import {
  type FurnitureProduct,
  type CartItem,
  FURNITURE_CATALOG,
} from "../data/furnitureCatalog";
import { FurnitureContext } from "./furnitureContextDef";
import type { ProductCustomizationPayload } from "../../../shared/commercePlatformHelpers";

export const FurnitureProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [products] = useState<FurnitureProduct[]>(FURNITURE_CATALOG);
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

  const [active360Product, setActive360Product] = useState<FurnitureProduct | null>(null);
  const [activeCustomizerProduct, setActiveCustomizerProduct] = useState<FurnitureProduct | null>(null);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isWishlistOpen, setIsWishlistOpen] = useState(false);
  const [isMobileDeviceSimulated, setIsMobileDeviceSimulated] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem("furnish_cart", JSON.stringify(cart));
    } catch {
      // ignore
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem("furnish_wishlist", JSON.stringify(wishlist));
    } catch {
      // ignore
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
        next[existingIdx].quantity += quantity;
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

  const toggleWishlist = (productId: string) => {
    setWishlist((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId]
    );
  };

  const isInWishlist = (productId: string) => wishlist.includes(productId);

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
        removeFromCart,
        updateCartQuantity,
        clearCart,
        wishlist,
        toggleWishlist,
        isInWishlist,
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
