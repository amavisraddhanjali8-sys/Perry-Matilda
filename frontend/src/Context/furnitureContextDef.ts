import { createContext } from "react";
import type { FurnitureProduct, CartItem } from "../data/furnitureCatalog";
import type {
  MarketingCampaignRecord,
  ProductCustomizationPayload,
  Promotion,
} from "../../../shared/commercePlatformHelpers";
import type { DesignItem, ProductCategory } from "../../../shared/productCatalogHelpers";
import type { CurrencyCode } from "../../../shared/currencyHelpers";
import type { PromoOfferItem } from "../../../shared/promoHelpers";
import type {
  ProductBundleOffer,
  ProductPageDesignConfig,
  ApprovalDelegationSettings,
} from "../../../shared/productDesignAndBundleHelpers";
import type {
  DetectedLocation,
  LocationZone,
  ProductLocationPriceRule,
  ResolvedPriceResult,
} from "../../../shared/locationPricingHelpers";

export interface FurnitureContextType {
  products: FurnitureProduct[];
  designProducts: DesignItem[];
  categories: ProductCategory[];
  promotions: Promotion[];
  campaigns: MarketingCampaignRecord[];
  promoCards: PromoOfferItem[];
  catalogLoading: boolean;
  unifiedVersion: number;
  refreshCatalog: () => Promise<void>;
  refreshCampaigns: () => Promise<void>;
  refreshPromoCards: () => Promise<void>;
  refreshCategories: () => Promise<void>;
  selectedCategory: string;
  setSelectedCategory: (cat: string) => void;
  selectedRoom: string;
  setSelectedRoom: (room: string) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  filteredProducts: FurnitureProduct[];

  // Currency Handling (Default LKR)
  currency: CurrencyCode;
  setCurrency: (c: CurrencyCode) => void;
  formatPrice: (amountInUSD: number, targetCurrency?: CurrencyCode) => string;
  convertPrice: (amountInUSD: number, targetCurrency?: CurrencyCode) => number;

  // Location Tracking & Regional Pricing (falls back strictly to General Price)
  customerLocation: DetectedLocation | null;
  locationZones: LocationZone[];
  locationDetecting: boolean;
  isGeneralPriceFallback: boolean;
  isLocationModalOpen: boolean;
  setIsLocationModalOpen: (open: boolean) => void;
  detectLocationAuto: (useGps?: boolean) => Promise<void>;
  setManualLocation: (loc: Partial<DetectedLocation>) => Promise<void>;
  clearLocationToGeneral: () => void;
  refreshLocationZones: () => Promise<void>;
  resolveProductPricing: (params: {
    basePriceUsd: number;
    baseComparePriceUsd?: number;
    defaultShippingUsd?: number;
    defaultDays?: number;
    locationRules?: ProductLocationPriceRule[];
  }) => ResolvedPriceResult;

  // Cart operations
  cart: CartItem[];
  cartCount: number;
  cartSubtotal: number;
  addToCart: (
    product: FurnitureProduct,
    quantity?: number,
    color?: string,
    customization?: ProductCustomizationPayload
  ) => boolean;
  addBundleToCart: (product: FurnitureProduct, bundle: ProductBundleOffer) => boolean;
  addDesignToQuoteCart: (designId: string | number) => boolean;
  removeFromCart: (productId: string, color: string) => void;
  updateCartQuantity: (productId: string, color: string, quantity: number) => void;
  clearCart: () => void;

  // Wishlist operations
  wishlist: string[];
  toggleWishlist: (productId: string | number) => void;
  isInWishlist: (productId: string | number) => boolean;
  moveAllWishlistToCart: () => void;

  // Comparison operations
  compareIds: string[];
  toggleCompare: (productId: string | number) => void;
  clearCompare: () => void;

  // 360 and Bespoke Modals
  active360Product: FurnitureProduct | null;
  open360View: (product: FurnitureProduct) => void;
  close360View: () => void;
  activeCustomizerProduct: FurnitureProduct | null;
  openCustomizer: (product: FurnitureProduct) => void;
  closeCustomizer: () => void;

  // UI Drawers
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
  isWishlistOpen: boolean;
  setIsWishlistOpen: (open: boolean) => void;

  // Product Media & Color Variant Management for Admin & Product Managers
  updateProductMediaAndVariants: (
    productId: string,
    updates: {
      colors?: FurnitureProduct["colors"];
      videoUrl?: string;
      model3dUrl?: string;
      image?: string;
    }
  ) => void;

  // Product Page Design & Approval Workflow
  productDesignConfigs: Record<string, ProductPageDesignConfig>;
  saveProductDesignDraft: (config: ProductPageDesignConfig) => Promise<boolean>;
  submitProductDesignForApproval: (config: ProductPageDesignConfig) => Promise<boolean>;
  approveProductDesign: (productId: string, approverEmail?: string) => Promise<boolean>;
  rejectProductDesign: (productId: string, reason: string) => Promise<boolean>;
  approvalSettings: ApprovalDelegationSettings;
  updateApprovalSettings: (settings: ApprovalDelegationSettings) => Promise<boolean>;
}

export const FurnitureContext = createContext<FurnitureContextType | undefined>(undefined);
