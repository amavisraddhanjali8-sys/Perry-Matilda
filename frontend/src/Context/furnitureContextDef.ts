import { createContext } from "react";
import type { FurnitureProduct, CartItem } from "../data/furnitureCatalog";
import type { ProductCustomizationPayload } from "../../../shared/commercePlatformHelpers";

export interface FurnitureContextType {
  products: FurnitureProduct[];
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
  removeFromCart: (productId: string, color: string) => void;
  updateCartQuantity: (productId: string, color: string, quantity: number) => void;
  clearCart: () => void;
  wishlist: string[];
  toggleWishlist: (productId: string) => void;
  isInWishlist: (productId: string) => boolean;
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

