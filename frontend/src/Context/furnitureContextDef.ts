import { createContext } from "react";
import type { FurnitureProduct, CartItem } from "../data/furnitureCatalog";
import type { ProductCustomizationPayload, Promotion } from "../../../shared/commercePlatformHelpers";
import type { DesignItem, ProductCategory } from "../../../shared/productCatalogHelpers";

export interface FurnitureContextType {
  products: FurnitureProduct[];
  designProducts: DesignItem[];
  categories: ProductCategory[];
  promotions: Promotion[];
  catalogLoading: boolean;
  refreshCatalog: () => Promise<void>;
  selectedCategory: string;
  setSelectedCategory: (cat: string) => void;
  selectedRoom: string;
  setSelectedRoom: (room: string) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  filteredProducts: FurnitureProduct[];
  cart: CartItem[];
  cartCount: number;
  cartSubtotal: number;
  addToCart: (
    product: FurnitureProduct,
    quantity?: number,
    color?: string,
    customization?: ProductCustomizationPayload
  ) => void;
  addDesignToQuoteCart: (designId: string | number) => boolean;
  removeFromCart: (productId: string, color: string) => void;
  updateCartQuantity: (productId: string, color: string, quantity: number) => void;
  clearCart: () => void;
  wishlist: string[];
  toggleWishlist: (productId: string | number) => void;
  isInWishlist: (productId: string | number) => boolean;
  compareIds: string[];
  toggleCompare: (productId: string | number) => void;
  clearCompare: () => void;
  active360Product: FurnitureProduct | null;
  open360View: (product: FurnitureProduct) => void;
  close360View: () => void;
  activeCustomizerProduct: FurnitureProduct | null;
  openCustomizer: (product: FurnitureProduct) => void;
  closeCustomizer: () => void;
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
  isWishlistOpen: boolean;
  setIsWishlistOpen: (open: boolean) => void;
  isMobileDeviceSimulated: boolean;
  setIsMobileDeviceSimulated: (sim: boolean) => void;
}

export const FurnitureContext = createContext<FurnitureContextType | undefined>(undefined);
