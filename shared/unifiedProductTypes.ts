import type { FurnitureProduct } from "../frontend/src/data/furnitureCatalog";
import type {
  DesignItem,
  ProductDownloadDoc,
  ProductFeatureTable,
  ProductPerformanceSpec,
  ProductCertification,
  CertificationImageItem,
  ProductAdvantageItem,
} from "./productCatalogHelpers";
import type { ProductBundleOffer } from "./productDesignAndBundleHelpers";
import type { ProductLocationPriceRule } from "./locationPricingHelpers";

export type ProductPublishStatus = "published" | "draft" | "scheduled";

export type SellingActionType =
  | "ADD_TO_BAG"
  | "BUY_NOW"
  | "REQUEST_QUOTE"
  | "ADD_TO_QUOTE_CART"
  | "CUSTOM_DIMENSIONS"
  | "ORDER_SAMPLE"
  | "PREORDER"
  | "NOTIFY_ME"
  | "BOOK_SITE_VISIT";

export type SecondaryActionType =
  | "REQUEST_QUOTE"
  | "ADD_TO_QUOTE_CART"
  | "DOWNLOAD_SPEC"
  | "CONTACT_TRADE"
  | "SHARE"
  | "BOOK_SITE_VISIT";

export type ProductSectionKey =
  | "gallery_media"
  | "overview_purchase"
  | "promotions_vouchers"
  | "wholesale_pricing"
  | "bundle_offer"
  | "custom_dimensions"
  | "product_details_tabs"
  | "delivery_estimator"
  | "customer_reviews_qa"
  | "related_recommendations";

export interface UnifiedProductVariant {
  id: string;
  sku: string;
  name: string;
  colorName?: string;
  colorHex?: string;
  material?: string;
  size?: string;
  finish?: string;
  price: number; // in USD base currency
  comparePrice?: number;
  stock: number;
  leadTimeDays: number;
  image?: string;
  dimensions?: string;
  isAvailable?: boolean;
}

export interface UnifiedProductAddOn {
  id: string;
  name: string;
  price: number; // in USD base
  description?: string;
  image?: string;
  defaultSelected?: boolean;
}

export interface UnifiedProductVoucher {
  id: string;
  code: string;
  discountAmount: number; // in USD base
  minSpendAmount: number; // in USD base
  title: string;
  badgeLabel: string;
  validUntil: string;
}

export interface WholesaleTier {
  minQty: number;
  maxQty?: number;
  unitPrice: number; // USD base
  leadTimeDays: number;
}

export interface WholesaleConfig {
  enabled: boolean;
  moq: number;
  packSize: number;
  samplePrice: number; // USD base
  sampleLeadTimeDays: number;
  cartonDimensions?: string;
  cartonWeightKg?: number;
  tiers: WholesaleTier[];
}

export interface CustomDimensionConfig {
  enabled: boolean;
  minWidth: number;
  maxWidth: number;
  minHeight: number;
  maxHeight: number;
  minDepth?: number;
  maxDepth?: number;
  unit: "mm" | "cm" | "inches";
  basePricePerSqMeter: number; // USD base
  customLeadTimeDays: number;
  notesPrompt?: string;
}

export interface ProductReviewItem {
  id: string;
  author: string;
  rating: number;
  date: string;
  variantName?: string;
  verifiedPurchase: boolean;
  title: string;
  comment: string;
  helpfulCount: number;
  images?: string[];
}

export interface ProductQaItem {
  id: string;
  question: string;
  askedBy: string;
  date: string;
  answer: string;
  answeredBy: string;
}

export interface UnifiedMediaItem {
  id: string;
  type: "photo" | "lifestyle" | "diagram" | "3d" | "video";
  url: string;
  altText: string;
  caption?: string;
  variantId?: string;
  isCover?: boolean;
}

export interface UnifiedProduct {
  id: string;
  slug: string;
  sku: string;
  title: string;
  subtitle?: string;
  brand: string;
  collection?: string;
  category: string;
  room?: string;
  shortDescription: string;
  description: string;
  materials: string[];
  dimensions: {
    width: number;
    depth: number;
    height: number;
    unit: string;
  };
  weightKg?: number;
  packageSpecs?: {
    boxCount: number;
    dimensions: string;
    weight: string;
    doorwayAccessMin: string;
  };
  whatIncluded: string[];
  assemblyRequired: boolean;
  assemblyGuideUrl?: string;
  careInstructions: string[];
  seo: {
    title?: string;
    description?: string;
    keywords?: string[];
  };
  status: ProductPublishStatus;
  scheduledPublishDate?: string;

  // Media
  coverImage: string;
  mediaGallery: UnifiedMediaItem[];
  model3dUrl?: string;
  videoUrl?: string;
  turntableFrames?: string[];
  dimensionDiagrams?: Array<{
    title: string;
    image: string;
    notes?: string;
  }>;
  downloads?: ProductDownloadDoc[];

  // Variants & Add-ons
  variants: UnifiedProductVariant[];
  compatibleAddOns: UnifiedProductAddOn[];
  customDimensions?: CustomDimensionConfig;

  // Selling Methods & Checkout / Quotation Permissions
  primaryAction: SellingActionType;
  secondaryAction?: SecondaryActionType;
  enabledActions: SellingActionType[];
  /** Only products with allowDirectCheckout === true can directly checkout / add to cart. */
  allowDirectCheckout?: boolean;
  /** Any product can be added to a Request for Quotation (defaults to true). */
  allowQuoteRequest?: boolean;

  // Prices & Promotions
  price: number; // Base retail in USD
  comparePrice?: number;
  isBestSeller?: boolean;
  isSuperSale?: boolean;
  isNewArrival?: boolean;
  /** Manual promotional highlight flag (also auto-highlighted when linked to an active campaign). */
  isPromotionalHighlight?: boolean;
  /** Custom hex highlight color applied when manually highlighted. */
  promoHighlightColor?: string;
  /** Optional custom highlight label shown on product cards. */
  promoHighlightLabel?: string;
  badges?: string[];
  vouchers?: UnifiedProductVoucher[];
  flashSale?: {
    endsAt: string;
    discountPercent: number;
    unitsRemaining: number;
  };
  wholesale?: WholesaleConfig;
  bundleOffer?: ProductBundleOffer;

  // Stock & Fulfilment
  stock: number;
  lowStockThreshold: number;
  deliveryDays: number;
  freeDeliveryThresholdUsd: number;
  whiteGloveAvailable: boolean;
  roomOfChoiceAvailable: boolean;
  pickupAvailable: boolean;
  handlingTimeDays: number;

  // Trust & Support
  warrantyYears: number;
  warrantySummary: string;
  returnPolicyDays: number;
  returnPolicyDetails: string;
  supplierInfo?: {
    name: string;
    verified: boolean;
    location: string;
    yearsExperience: number;
    rating: number;
    certifications: string[];
  };
  faqs: Array<{ id: string; question: string; answer: string }>;
  featureTable?: ProductFeatureTable;
  performance?: ProductPerformanceSpec;
  certifications?: ProductCertification[];
  certificationImages?: CertificationImageItem[];
  advantages?: ProductAdvantageItem[];

  // Social Proof & Reviews
  rating: number;
  reviewsCount: number;
  reviews: ProductReviewItem[];
  qaItems: ProductQaItem[];

  // Merchandising
  keywords?: string[];
  relatedProductIds: string[];
  similarProductIds?: string[];
  frequentlyBoughtTogetherIds?: string[];
  replacementPartIds?: string[];
  alternativeProductIds?: string[];

  // Location Pricing, Gift, Extra Product Details & Videos
  locationPrices?: ProductLocationPriceRule[];
  giftOffer?: {
    enabled: boolean;
    title: string;
    giftItemName: string;
    description: string;
    minQty: number;
    freeGiftWrap: boolean;
    badgeText?: string;
  };
  compatibilityNotice?: {
    title: string;
    message: string;
    severity?: "info" | "warning";
  };
  sustainabilityFeatures?: string[];
  boughtCountLabel?: string;
  shippingCostUsd?: number;
  itemDetails?: Record<string, string>;
  measurements?: Record<string, string>;
  additionalDetails?: Record<string, string>;
  videos?: Array<{
    id: string;
    title: string;
    url: string;
    thumbnailUrl: string;
    duration?: string;
    linkedProductId?: string;
    linkedProductTitle?: string;
    linkedProductPrice?: number;
    linkedProductRating?: number;
  }>;

  // Page Section Layout
  sectionOrder: ProductSectionKey[];
  hiddenSections: ProductSectionKey[];
}

export const DEFAULT_SECTION_ORDER: ProductSectionKey[] = [
  "gallery_media",
  "overview_purchase",
  "promotions_vouchers",
  "wholesale_pricing",
  "bundle_offer",
  "custom_dimensions",
  "product_details_tabs",
  "delivery_estimator",
  "customer_reviews_qa",
  "related_recommendations",
];

// ============================================================================
// THREE CANONICAL DEMO PRODUCTS (Required by prompt)
// 1. Furniture with finishes and 3D media
// 2. Small accessory with direct purchase and a voucher
// 3. Made-to-order item with custom dimensions and a quote action
// ============================================================================

export const DEMO_1_FURNITURE_3D: UnifiedProduct = {
  id: "irul-chair",
  slug: "irul-sculptural-lounge-chair",
  sku: "FURN-IRUL-001",
  title: "Irul Sculptural Lounge Chair",
  subtitle: "Handcrafted Top-Grain Leather with Brushed Steel Swivel Base",
  brand: "Perry Matilda Atelier",
  collection: "Signature Living 2026",
  category: "Furniture & Living",
  room: "Living Room & Lounge",
  shortDescription:
    "Sculptural armchair balancing ergonomic lumbar support with architectural purity. Features aniline leather upholstery, high-resilience moulded core, and silent 360° swivel hardware.",
  description:
    "Designed for intimate contemporary spaces and discerning architectural interiors, the Irul Lounge Chair is constructed from kiln-dried beechwood, certified steel structural armature, and hand-finished full-grain upholstery. Every seam is double-stitched by master artisans in Colombo to guarantee decades of resilient comfort.",
  materials: ["Full-Grain Aniline Leather", "Brushed 304 Stainless Steel", "High-Density Rebound Foam", "Kiln-Dried Hardwood Armature"],
  dimensions: { width: 840, depth: 820, height: 960, unit: "mm" },
  weightKg: 24.5,
  packageSpecs: {
    boxCount: 1,
    dimensions: "920 × 900 × 1020 mm",
    weight: "29 kg",
    doorwayAccessMin: "750 mm (Standard Doorway Clears)",
  },
  whatIncluded: [
    "Irul Sculptural Lounge Chair (fully assembled)",
    "Brushed Steel Swivel Base with floor protector glides",
    "Certificate of Authenticity & 10-Year Craftsmanship Guarantee",
    "Artisan Leather Nourishing Cream (100ml)",
  ],
  assemblyRequired: false,
  assemblyGuideUrl: "/assets/reference/reference_mission_clean.jpg",
  careInstructions: [
    "Wipe clean weekly with a soft, dry microfibre cloth.",
    "Condition leather twice yearly with the provided pH-balanced balm.",
    "Keep away from direct heat sources and sustained midday equatorial sun.",
  ],
  seo: {
    title: "Irul Sculptural Lounge Chair — Perry Matilda Atelier",
    description: "Architectural lounge chair with full 3D interactive viewer, finish swatches, and 10-year warranty.",
    keywords: ["armchair", "leather swivel chair", "architectural furniture", "perry matilda"],
  },
  status: "published",

  coverImage: "/assets/furnish/furnish_irul_chair_1796498690100.jpg",
  mediaGallery: [
    {
      id: "media-irul-1",
      type: "photo",
      url: "/assets/furnish/furnish_irul_chair_1796498690100.jpg",
      altText: "Irul Chair in Terracotta Cognac full view",
      caption: "Terracotta Cognac Finish — Hand-stitched full grain leather",
      isCover: true,
      variantId: "var-irul-terracotta",
    },
    {
      id: "media-irul-2",
      type: "lifestyle",
      url: "/assets/furnish/furnish_interior_vignette_1796498690440.jpg",
      altText: "Irul Chair in Charcoal living room vignette",
      caption: "Matte Charcoal Finish in architectural reading nook",
      variantId: "var-irul-charcoal",
    },
    {
      id: "media-irul-3",
      type: "photo",
      url: "/assets/furnish/furnish_cyan_lounge_chair_1796498689396.jpg",
      altText: "Irul Chair in Deep Petrol Blue finish",
      caption: "Deep Petrol Blue finish with brushed stainless base",
      variantId: "var-irul-petrol",
    },
    {
      id: "media-irul-4",
      type: "diagram",
      url: "/assets/furnish/furnish_pedestal_table_1796498689119.jpg",
      altText: "Irul Chair side profile and ergonomic dimensions",
      caption: "Ergonomic 105° recline angle and lumbar elevation",
    },
  ],
  model3dUrl: "internal://three-chair-model",
  videoUrl: "/assets/homeslider/showcase-architectural.mp4",
  turntableFrames: [
    "/assets/furnish/furnish_irul_chair_1796498690100.jpg",
    "/assets/furnish/furnish_cyan_lounge_chair_1796498689396.jpg",
    "/assets/furnish/furnish_interior_vignette_1796498690440.jpg",
  ],
  dimensionDiagrams: [
    {
      title: "Isometric Elevation & Seat Depth Profile",
      image: "/assets/furnish/furnish_irul_chair_1796498690100.jpg",
      notes: "Seat Height: 440mm | Armrest Elevation: 610mm | Backrest Width: 780mm",
    },
  ],
  downloads: [
    { id: "dl-irul-pdf", title: "Irul Lounge Chair Architectural Spec Sheet", fileType: "PDF", url: "#spec-pdf" },
    { id: "dl-irul-cad", title: "2D/3D BIM & Revit CAD Model (DWG/RVT)", fileType: "CAD", url: "#cad-dwg" },
  ],

  variants: [
    {
      id: "var-irul-terracotta",
      sku: "IRUL-CH-TC-01",
      name: "Terracotta Cognac Leather",
      colorName: "Terracotta Cognac",
      colorHex: "#c85a32",
      material: "Full-Grain Aniline Leather",
      size: "Standard (84 × 82 × 96 cm)",
      finish: "Hand-Waxed Matt",
      price: 102.0, // in USD
      comparePrice: 145.0,
      stock: 8,
      leadTimeDays: 2,
      image: "/assets/furnish/furnish_irul_chair_1796498690100.jpg",
      dimensions: "840 × 820 × 960 mm",
      isAvailable: true,
    },
    {
      id: "var-irul-charcoal",
      sku: "IRUL-CH-CH-02",
      name: "Matte Charcoal Leather",
      colorName: "Matte Charcoal",
      colorHex: "#22252a",
      material: "Full-Grain Aniline Leather",
      size: "Standard (84 × 82 × 96 cm)",
      finish: "Satin Anodized Base",
      price: 110.0,
      comparePrice: 155.0,
      stock: 4,
      leadTimeDays: 3,
      image: "/assets/furnish/furnish_interior_vignette_1796498690440.jpg",
      dimensions: "840 × 820 × 960 mm",
      isAvailable: true,
    },
    {
      id: "var-irul-petrol",
      sku: "IRUL-CH-PB-03",
      name: "Deep Petrol Blue Velvet",
      colorName: "Deep Petrol Blue",
      colorHex: "#164e63",
      material: "Belgian Heavy Velvet",
      size: "Standard (84 × 82 × 96 cm)",
      finish: "Brushed Champagne Gold Base",
      price: 118.0,
      comparePrice: 168.0,
      stock: 3,
      leadTimeDays: 4,
      image: "/assets/furnish/furnish_cyan_lounge_chair_1796498689396.jpg",
      dimensions: "840 × 820 × 960 mm",
      isAvailable: true,
    },
  ],

  compatibleAddOns: [
    {
      id: "addon-ottoman",
      name: "Matching Ergonomic Footstool / Ottoman",
      price: 45.0,
      description: "Contoured footrest matching chair leather and steel swivel base.",
      image: "/assets/furnish/furnish_pedestal_table_1796498689119.jpg",
      defaultSelected: false,
    },
    {
      id: "addon-care-kit",
      name: "Artisan Leather & Metal Restoration Kit",
      price: 16.0,
      description: "Natural beeswax balm, microfibre applicator, and steel metal luster polish.",
      image: "/assets/furnish/furnish_pendant_lamp_1796498689956.jpg",
      defaultSelected: true,
    },
  ],

  primaryAction: "ADD_TO_BAG",
  secondaryAction: "REQUEST_QUOTE",
  enabledActions: ["ADD_TO_BAG", "BUY_NOW", "REQUEST_QUOTE", "ADD_TO_QUOTE_CART", "ORDER_SAMPLE"],

  price: 102.0,
  comparePrice: 145.0,
  isBestSeller: true,
  isSuperSale: false,
  isNewArrival: false,
  badges: ["Bestseller", "Design Award 2026", "In Stock · Islandwide Delivery"],

  vouchers: [
    {
      id: "vouch-perry-welcome",
      code: "FURNISH30",
      discountAmount: 30.0,
      minSpendAmount: 100.0,
      title: "Save LKR 9,240 on Living Orders",
      badgeLabel: "Instant Coupon",
      validUntil: "2026-12-31",
    },
  ],

  flashSale: {
    endsAt: new Date(Date.now() + 18 * 3600 * 1000).toISOString(),
    discountPercent: 30,
    unitsRemaining: 5,
  },

  wholesale: {
    enabled: true,
    moq: 4,
    packSize: 2,
    samplePrice: 95.0,
    sampleLeadTimeDays: 5,
    cartonDimensions: "950 × 920 × 1060 mm",
    cartonWeightKg: 32,
    tiers: [
      { minQty: 4, maxQty: 9, unitPrice: 88.0, leadTimeDays: 7 },
      { minQty: 10, maxQty: 24, unitPrice: 79.0, leadTimeDays: 14 },
      { minQty: 25, maxQty: undefined, unitPrice: 69.0, leadTimeDays: 21 },
    ],
  },

  bundleOffer: {
    id: "bundle-irul-suite",
    title: "Irul Executive Lounge Suite",
    includedItems: ["Irul Leather Swivel Chair", "Matching Terracotta Ottoman", "Artisan Care Kit"],
    originalBundlePrice: 163.0,
    bundlePrice: 122.0,
    conditionDescription: "Save 25% on the entire room ensemble when purchased as a coordinated set.",
    badgeText: "Complete The Look · Save 25%",
    enabled: true,
  },

  stock: 15,
  lowStockThreshold: 4,
  deliveryDays: 2,
  freeDeliveryThresholdUsd: 100.0,
  whiteGloveAvailable: true,
  roomOfChoiceAvailable: true,
  pickupAvailable: true,
  handlingTimeDays: 1,

  warrantyYears: 10,
  warrantySummary: "10-Year Craftsmanship Guarantee covering frame structural integrity, swivel hardware, and seam stitching.",
  returnPolicyDays: 30,
  returnPolicyDetails: "30-Day Hassle-Free Returns with complimentary home pickup for unsoiled items in original condition.",

  supplierInfo: {
    name: "Perry Matilda Atelier Works",
    verified: true,
    location: "Colombo 05, Sri Lanka",
    yearsExperience: 14,
    rating: 4.9,
    certifications: ["ISO 9001:2015", "FSC Certified Hardwood", "OEKO-TEX Class 1"],
  },

  faqs: [
    {
      id: "faq-irul-1",
      question: "Can the swivel mechanism be locked into a stationary position?",
      answer: "The Irul swivel system features a smooth return-memory swivel that automatically recenters gently when not in use. A stationary lock bolt can be requested during white-glove setup.",
    },
    {
      id: "faq-irul-2",
      question: "What is the weight capacity of the Irul Lounge Chair?",
      answer: "Engineered and certified for up to 160 kg (350 lbs) dynamic load with reinforced Swedish spring steel bearings.",
    },
    {
      id: "faq-irul-3",
      question: "How long does delivery take across Sri Lanka?",
      answer: "Colombo & Greater Western Province delivers in 24–48 hours with complimentary room-of-choice setup. Outstation deliveries take 3–5 working days.",
    },
  ],

  rating: 4.8,
  reviewsCount: 128,
  reviews: [
    {
      id: "rev-1",
      author: "Archt. Dinuk Fernando",
      rating: 5,
      date: "2026-11-28",
      variantName: "Terracotta Cognac Leather",
      verifiedPurchase: true,
      title: "Flawless proportions and extraordinary comfort",
      comment: "Specified four of these for a private residence in Cinnamon Gardens. The leather finish has a soft, buttery tactile grain and the swivel base feels weighty and silent. Easily rivals imported Italian seating at a fraction of the cost.",
      helpfulCount: 29,
      images: ["/assets/furnish/furnish_irul_chair_1796498690100.jpg"],
    },
    {
      id: "rev-2",
      author: "Nisansala Jayawardena",
      rating: 5,
      date: "2026-11-12",
      variantName: "Matte Charcoal Leather",
      verifiedPurchase: true,
      title: "Centerpiece of our drawing room",
      comment: "Arrived fully assembled by the Perry Matilda team. They set it up in our chosen spot and showed us how to use the care balm. Highly recommended!",
      helpfulCount: 14,
    },
  ],

  qaItems: [
    {
      id: "qa-1",
      question: "Does the chair come with armrest covers?",
      askedBy: "Shehan P.",
      date: "2026-11-15",
      answer: "The armrests are permanently integrated with padded leather. Optional removable protective sleeves can be added through our custom department.",
      answeredBy: "Perry Matilda Product Care",
    },
  ],

  allowDirectCheckout: true,
  allowQuoteRequest: true,
  relatedProductIds: ["malik-chair", "white-fabric-sofa", "comfort-chair", "seto-chair"],
  frequentlyBoughtTogetherIds: ["malik-chair", "white-fabric-sofa"],
  sectionOrder: DEFAULT_SECTION_ORDER,
  hiddenSections: [],
};

export const DEMO_2_ACCESSORY_VOUCHER: UnifiedProduct = {
  id: "brass-pendant-lamp",
  slug: "artisan-brushed-brass-pendant-lamp",
  sku: "ACC-LAMP-BR-01",
  title: "Artisan Brushed Brass Pendant Lamp",
  subtitle: "Hand-Spun Solid Brass Luminaire with Warm Amber Glow",
  brand: "Perry Matilda Studio",
  collection: "Nordic Warmth Lighting",
  category: "Lighting & Décor",
  room: "Dining & Island",
  shortDescription:
    "Sculptural pendant lamp spun from solid heavy-gauge brass, finished with a subtle directional satin brush and protective clear micro-ceramic seal.",
  description:
    "Cast warm, atmospheric light above your dining table, kitchen island, or bedside console. Fitted with standard E27 porcelain socket compatible with smart bulbs and dimmable filaments, suspended by a 2-metre braided fabric cord and brass ceiling rose.",
  materials: ["Solid Spun Brass", "Braided Cotton Flex Cord", "Porcelain E27 Socket", "Solid Brass Ceiling Canopy"],
  dimensions: { width: 280, depth: 280, height: 320, unit: "mm" },
  weightKg: 2.1,
  packageSpecs: {
    boxCount: 1,
    dimensions: "340 × 340 × 380 mm",
    weight: "2.8 kg",
    doorwayAccessMin: "Any standard entryway",
  },
  whatIncluded: [
    "Solid Brushed Brass Shade (280mm diameter)",
    "2.0m Adjustable Charcoal Braided Fabric Cable",
    "Matching Solid Brass Ceiling Rose & Mounting Bracket",
    "Complimentary 6W 2700K Dimmable Warm Filament LED Bulb",
  ],
  assemblyRequired: true,
  assemblyGuideUrl: "#assembly-pendant",
  careInstructions: [
    "Dust gently with a clean dry feather duster or soft cloth.",
    "Do not use abrasive metal polish or acidic cleaning sprays.",
  ],
  seo: {
    title: "Artisan Brushed Brass Pendant Lamp — Perry Matilda",
    description: "Solid brass pendant lamp with instant coupon, fast dispatch, and direct purchase.",
    keywords: ["brass pendant lamp", "designer lighting", "dining room light", "perry matilda"],
  },
  status: "published",

  coverImage: "/assets/furnish/furnish_pendant_lamp_1796498689956.jpg",
  mediaGallery: [
    {
      id: "media-lamp-1",
      type: "photo",
      url: "/assets/furnish/furnish_pendant_lamp_1796498689956.jpg",
      altText: "Artisan Brushed Brass Pendant Lamp illuminated",
      caption: "Spun Solid Brass — Hand-brushed satin finish with protective nano-seal",
      isCover: true,
      variantId: "var-lamp-brass",
    },
    {
      id: "media-lamp-2",
      type: "lifestyle",
      url: "/assets/furnish/furnish_interior_vignette_1796498690440.jpg",
      altText: "Pendant lamp suspended over dining nook",
      caption: "Soft amber illumination in contemporary dining space",
    },
    {
      id: "media-lamp-3",
      type: "photo",
      url: "/assets/furnish/furnish_pedestal_table_1796498689119.jpg",
      altText: "Pendant lamp with matching timber dining table",
      caption: "Paired with Perry Matilda pedestal timber table",
    },
  ],
  videoUrl: "/assets/homeslider/showcase-architectural.mp4",

  variants: [
    {
      id: "var-lamp-brass",
      sku: "LAMP-BR-280",
      name: "Brushed Satin Brass (28cm)",
      colorName: "Satin Brass",
      colorHex: "#d4af37",
      material: "Solid Brass",
      size: "28 cm Diameter",
      finish: "Hand-Brushed Satin",
      price: 38.0, // in USD (~LKR 11,700)
      comparePrice: 55.0,
      stock: 42,
      leadTimeDays: 1,
      image: "/assets/furnish/furnish_pendant_lamp_1796498689956.jpg",
      dimensions: "280 × 280 × 320 mm",
      isAvailable: true,
    },
    {
      id: "var-lamp-copper",
      sku: "LAMP-CP-280",
      name: "Spun Rose Copper (28cm)",
      colorName: "Rose Copper",
      colorHex: "#b87333",
      material: "Solid Spun Copper",
      size: "28 cm Diameter",
      finish: "Polished Mirror Clear",
      price: 42.0,
      comparePrice: 60.0,
      stock: 18,
      leadTimeDays: 2,
      image: "/assets/furnish/furnish_pedestal_table_1796498689119.jpg",
      dimensions: "280 × 280 × 320 mm",
      isAvailable: true,
    },
    {
      id: "var-lamp-black",
      sku: "LAMP-BK-280",
      name: "Matte Anodized Black (28cm)",
      colorName: "Architectural Black",
      colorHex: "#1c1917",
      material: "Anodized Heavy Aluminium",
      size: "28 cm Diameter",
      finish: "Electrostatic Powder Matte",
      price: 34.0,
      comparePrice: 48.0,
      stock: 25,
      leadTimeDays: 1,
      image: "/assets/furnish/furnish_interior_vignette_1796498690440.jpg",
      dimensions: "280 × 280 × 320 mm",
      isAvailable: true,
    },
  ],

  compatibleAddOns: [
    {
      id: "addon-smart-bulb",
      name: "Zigbee / Philips Hue Smart Filament E27 LED",
      price: 12.0,
      description: "Dimmable 2200K-6500K tunable white smart globe.",
      defaultSelected: true,
    },
    {
      id: "addon-brass-canopy-trio",
      name: "Linear 3-Pendant Ceiling Bar Canopy",
      price: 24.0,
      description: "Allows mounting three pendants in a row over a long island.",
      defaultSelected: false,
    },
  ],

  primaryAction: "ADD_TO_BAG",
  secondaryAction: "SHARE",
  enabledActions: ["ADD_TO_BAG", "BUY_NOW", "ORDER_SAMPLE"],

  price: 38.0,
  comparePrice: 55.0,
  isBestSeller: true,
  isSuperSale: true,
  isNewArrival: false,
  badges: ["Special Offer", "Fast Dispatch", "Verified Stock"],

  vouchers: [
    {
      id: "vouch-lamp-5k",
      code: "LIGHTING15",
      discountAmount: 8.0, // in USD
      minSpendAmount: 35.0, // in USD
      title: "Save LKR 2,500 on Lighting",
      badgeLabel: "Claimable Coupon",
      validUntil: "2026-12-31",
    },
    {
      id: "vouch-lamp-free-ship",
      code: "FREESHIP",
      discountAmount: 5.0,
      minSpendAmount: 50.0,
      title: "Free Express Courier Shipping",
      badgeLabel: "Delivery Voucher",
      validUntil: "2026-12-31",
    },
  ],

  flashSale: {
    endsAt: new Date(Date.now() + 12 * 3600 * 1000).toISOString(),
    discountPercent: 31,
    unitsRemaining: 14,
  },

  wholesale: {
    enabled: true,
    moq: 6,
    packSize: 6,
    samplePrice: 38.0,
    sampleLeadTimeDays: 2,
    cartonDimensions: "720 × 360 × 400 mm",
    cartonWeightKg: 18,
    tiers: [
      { minQty: 6, maxQty: 17, unitPrice: 32.0, leadTimeDays: 3 },
      { minQty: 18, maxQty: 49, unitPrice: 28.0, leadTimeDays: 7 },
      { minQty: 50, maxQty: undefined, unitPrice: 23.0, leadTimeDays: 14 },
    ],
  },

  stock: 42,
  lowStockThreshold: 10,
  deliveryDays: 1,
  freeDeliveryThresholdUsd: 50.0,
  whiteGloveAvailable: false,
  roomOfChoiceAvailable: false,
  pickupAvailable: true,
  handlingTimeDays: 1,

  warrantyYears: 5,
  warrantySummary: "5-Year Electrical & Finish Guarantee covering socket assembly, wiring, and brass surface oxidation protection.",
  returnPolicyDays: 30,
  returnPolicyDetails: "30-Day Money-Back Guarantee with prepaid return shipping.",

  faqs: [
    {
      id: "faq-lamp-1",
      question: "Can the fabric cable length be shortened during installation?",
      answer: "Yes, the braided fabric cable can be easily trimmed or adjusted inside the brass ceiling rose to suit any ceiling height from 2.4m to 4.5m.",
    },
    {
      id: "faq-lamp-2",
      question: "Is this luminaire compatible with wall dimmer switches?",
      answer: "Yes, the socket supports standard TRIAC dimmers and all phase-cut LED dimmer switches.",
    },
  ],

  rating: 4.9,
  reviewsCount: 86,
  reviews: [
    {
      id: "rev-lamp-1",
      author: "Kavinda Wickramasinghe",
      rating: 5,
      date: "2026-12-01",
      variantName: "Brushed Satin Brass (28cm)",
      verifiedPurchase: true,
      title: "Superb quality and packaging",
      comment: "Bought two for over our kitchen island. The brass is solid and heavy, not cheap plated tin. The included bulb gives a cozy warm glow. Claimed the coupon code and got free delivery next morning!",
      helpfulCount: 18,
      images: ["/assets/furnish/furnish_pendant_lamp_1796498689956.jpg"],
    },
  ],

  qaItems: [
    {
      id: "qa-lamp-1",
      question: "Is the brass coated to prevent tarnishing in humid tropical coastal air?",
      askedBy: "Malith S.",
      date: "2026-11-20",
      answer: "Yes! Each shade receives a baked electro-ceramic clear nano-seal specifically tested against salt spray and coastal oxidation.",
      answeredBy: "Perry Matilda Workshop",
    },
  ],

  relatedProductIds: ["pedestal-table", "irul-chair", "white-fabric-sofa"],
  sectionOrder: DEFAULT_SECTION_ORDER,
  hiddenSections: [],
};

export const DEMO_3_CUSTOM_QUOTE_DOOR: UnifiedProduct = {
  id: "a50-folding-door",
  slug: "a50-series-architectural-folding-door",
  sku: "ARCH-DOOR-A50",
  title: "A50 Series Aluminium Bi-Fold Door System",
  subtitle: "Thermally Improved Slimline Glazing Suite for Wide-Span Openings",
  brand: "Perry Matilda Architectural",
  collection: "Commercial & Luxury Residential",
  category: "Architectural Glazing & Doors",
  room: "Verandah, Patio & Balcony",
  shortDescription:
    "High-performance architectural aluminium folding door featuring slim profile sightlines, top-hung heavy-duty stainless steel bearing carriage, and customizable multi-panel configurations.",
  description:
    "The A50 Series delivers effortless operation and panoramic outdoor-indoor integration for luxury residences, hotels, and commercial pavilions. Available in 2 to 8 folding panel configurations with flush weather-rated recessed threshold track, multi-point euro-groove locking, and double-glazed low-E argon filled glass.",
  materials: ["6063-T6 Extruded Architectural Aluminium", "German Multi-Point Lock Hardware", "5mm+9A+5mm Tempered Double Glazing", "EPDM Co-Extruded Weather Seals"],
  dimensions: { width: 3200, depth: 75, height: 2400, unit: "mm" },
  weightKg: 140,
  packageSpecs: {
    boxCount: 3,
    dimensions: "3400 × 300 × 200 mm (Frame) + Sash Crates",
    weight: "165 kg Total",
    doorwayAccessMin: "Site access inspection recommended for wide crates",
  },
  whatIncluded: [
    "Complete structural outer frame with thermal barrier",
    "Pre-hung glazed folding panels with German rollers",
    "Flush low-profile sill track with integrated drainage",
    "Architectural lever handles and multi-point security keys",
    "Full engineering specification and shop drawing sign-off",
  ],
  assemblyRequired: true,
  assemblyGuideUrl: "#spec-doors",
  careInstructions: [
    "Clean aluminum profiles with mild soapy water and a soft sponge twice yearly.",
    "Keep bottom track free of debris; lubricate roller tracks with silicone spray annually.",
  ],
  seo: {
    title: "A50 Series Aluminium Folding Door — Perry Matilda Architectural",
    description: "Custom-dimension bi-fold aluminium door with wholesale pricing, CAD downloads, and engineering quotes.",
    keywords: ["folding door", "aluminium bi-fold", "architectural door", "perry matilda"],
  },
  status: "published",

  coverImage: "/public/assets/products/door.jpg",
  mediaGallery: [
    {
      id: "media-door-1",
      type: "photo",
      url: "/public/assets/products/door.jpg",
      altText: "A50 Series Folding Door in contemporary villa opening to garden",
      caption: "Panoramic Garden Opening — 4-panel folding system in Charcoal Satin",
      isCover: true,
      variantId: "var-door-4panel",
    },
    {
      id: "media-door-2",
      type: "diagram",
      url: "/public/assets/products/facade-detail.jpg",
      altText: "A50 profile section and thermal barrier extrusion detail",
      caption: "Slim 50mm profile with integrated thermal insulation barrier",
    },
    {
      id: "media-door-3",
      type: "photo",
      url: "/public/assets/products/shopfront.jpg",
      altText: "Commercial installation of A50 Series in hotel pavilion",
      caption: "Commercial hospitality installation with flush floor track",
    },
  ],
  dimensionDiagrams: [
    {
      title: "Panel Folding Stacking Layouts (3-3-0, 4-1-3, 5-5-0, 6-1-5, 7-0-7)",
      image: "/public/assets/products/door.jpg",
      notes: "Sash width: 500-900mm | Sash height: 1800-2800mm | Max sash weight: 70kg",
    },
  ],
  downloads: [
    { id: "dl-door-pdf", title: "A50 Series Technical Performance Brochure", fileType: "PDF", url: "#pdf-door" },
    { id: "dl-door-cad", title: "A50 Architectural CAD Details & DWG Profiles", fileType: "CAD", url: "#cad-door" },
  ],

  variants: [
    {
      id: "var-door-3panel",
      sku: "A50-DOOR-3PANEL",
      name: "3-Panel Folding Suite (Width ~2400mm)",
      colorName: "Architectural Charcoal",
      colorHex: "#27272a",
      material: "Double Glazed 5+9A+5 Low-E",
      size: "2400 × 2400 mm",
      finish: "Fluorocarbon Matte Anodized",
      price: 1120.0, // in USD base (~LKR 345,000)
      comparePrice: 1350.0,
      stock: 5,
      leadTimeDays: 14,
      image: "/public/assets/products/door.jpg",
      dimensions: "2400 × 75 × 2400 mm",
      isAvailable: true,
    },
    {
      id: "var-door-4panel",
      sku: "A50-DOOR-4PANEL",
      name: "4-Panel Folding Suite (Width ~3200mm)",
      colorName: "Deep Champagne Bronze",
      colorHex: "#785338",
      material: "Double Glazed 5+12A+5 Acoustic Low-E",
      size: "3200 × 2400 mm",
      finish: "Powder Coated Bronze Metallic",
      price: 1480.0,
      comparePrice: 1750.0,
      stock: 4,
      leadTimeDays: 16,
      image: "/public/assets/products/door.jpg",
      dimensions: "3200 × 75 × 2400 mm",
      isAvailable: true,
    },
    {
      id: "var-door-6panel",
      sku: "A50-DOOR-6PANEL",
      name: "6-Panel Wide Span Suite (Width ~4800mm)",
      colorName: "Pure Pearl White",
      colorHex: "#f4f4f5",
      material: "Triple Glazed Argon Thermal",
      size: "4800 × 2600 mm",
      finish: "Marine Grade Electrostatic White",
      price: 2190.0,
      comparePrice: 2600.0,
      stock: 2,
      leadTimeDays: 21,
      image: "/public/assets/products/shopfront.jpg",
      dimensions: "4800 × 75 × 2600 mm",
      isAvailable: true,
    },
  ],

  compatibleAddOns: [
    {
      id: "addon-mesh-screen",
      name: "Integrated Concertina Retractable Insect Screen",
      price: 180.0,
      description: "Concealed magnetic pleat mesh protecting opening from insects.",
    },
    {
      id: "addon-smart-motor",
      name: "Automated Electric Motorized Push-Button Slide Operator",
      price: 490.0,
      description: "Heavy-duty electric drive with remote control and wall keypad.",
    },
  ],

  customDimensions: {
    enabled: true,
    minWidth: 1500,
    maxWidth: 7200,
    minHeight: 1800,
    maxHeight: 3200,
    minDepth: 75,
    maxDepth: 120,
    unit: "mm",
    basePricePerSqMeter: 160.0, // USD per m2
    customLeadTimeDays: 21,
    notesPrompt: "Specify opening orientation, sill flush detail, and RAL powder coat color code.",
  },

  primaryAction: "REQUEST_QUOTE",
  secondaryAction: "DOWNLOAD_SPEC",
  enabledActions: ["REQUEST_QUOTE", "ADD_TO_QUOTE_CART", "CUSTOM_DIMENSIONS", "ORDER_SAMPLE", "BOOK_SITE_VISIT"],

  price: 1120.0,
  comparePrice: 1350.0,
  isBestSeller: true,
  badges: ["Trade & B2B Eligible", "Custom Made-to-Order", "10-Yr Guarantee"],

  wholesale: {
    enabled: true,
    moq: 2,
    packSize: 1,
    samplePrice: 990.0,
    sampleLeadTimeDays: 10,
    tiers: [
      { minQty: 2, maxQty: 5, unitPrice: 980.0, leadTimeDays: 14 },
      { minQty: 6, maxQty: 15, unitPrice: 890.0, leadTimeDays: 21 },
      { minQty: 16, maxQty: undefined, unitPrice: 790.0, leadTimeDays: 28 },
    ],
  },

  stock: 12,
  lowStockThreshold: 2,
  deliveryDays: 14,
  freeDeliveryThresholdUsd: 500.0,
  whiteGloveAvailable: true,
  roomOfChoiceAvailable: true,
  pickupAvailable: true,
  handlingTimeDays: 3,

  warrantyYears: 10,
  warrantySummary: "10-Year Comprehensive Warranty on structural aluminum extrusions, finish adhesion, and heavy hardware.",
  returnPolicyDays: 14,
  returnPolicyDetails: "Custom fabrication warranty includes free site remediation and precision alignment.",

  supplierInfo: {
    name: "Innovista Fabriconix Works",
    verified: true,
    location: "Industrial Zone, Colombo, Sri Lanka",
    yearsExperience: 22,
    rating: 5.0,
    certifications: ["ISO 9001", "AAMA Standard", "CSA A440.2-19 Certified"],
  },

  featureTable: {
    title: "A50 Series Engineering Specifications",
    headers: ["Parameter", "Laboratory Test Standard", "Specification Value"],
    rows: [
      ["Airtightness", "ASTM E283", "Class 4 (≤ 0.5 m³/m²·h)"],
      ["Water-tightness", "ASTM E331", "Class 3 at 350 Pa (No Leakage)"],
      ["Sound Insulation", "ISO 10140-2", "Rw 36 dB (Double Glazing)"],
      ["Thermal U-Factor", "NFRC 100", "2.30 W/m²·K (Low-E Double)"],
      ["Wind Load Resistance", "ASTM E330", "CW Design Pressure ± 2400 Pa"],
      ["Max Sash Weight", "EN 13126-15", "70 kg per folding panel"],
    ],
  },

  performance: {
    airtightness: "Class 4 (≤ 0.5 m³/m²·h)",
    watertightness: "Class 3 at 350 Pa",
    soundInsulation: "Rw 36 dB",
    thermalInsulation: "2.30 W/m²·K",
    windResistance: "CW Design (2400 Pa)",
    productType: "Bi-Fold Architectural Door",
    visibleSurface: "Glass Sash: 50mm Slim",
    wallThickness: "1.8 mm Heavy Extrusion",
    frameThickness: "50 mm",
    sizeRange: "Width: 1500-7200mm | Height: 1800-3200mm",
    glassThickness: "5mm + 9A/12A + 5mm Low-E",
    maxLoadBearing: "70 kg / sash",
  },

  certifications: [
    {
      id: "cert-1",
      standardLabel: "CSA A440.2-19 Energy Performance",
      uFactor: "1.93 / 0.34",
      shgc: "0.25",
      energyRating: "12",
      visibleTransmittance: "0.40",
      specSummary: "Argon filled low-e double glazing",
      badgeCode: "CSA-ENERGY",
    },
    {
      id: "cert-2",
      standardLabel: "AAMA Weather & Structural Certified",
      uFactor: "2.30 / 0.41",
      shgc: "0.31",
      energyRating: "08",
      visibleTransmittance: "0.50",
      specSummary: "Heavy extrusion wind & water tested",
      badgeCode: "AAMA-CW",
    },
  ],

  faqs: [
    {
      id: "faq-door-1",
      question: "Can this system be installed with a flush floor transition?",
      answer: "Yes, the A50 series features an optional low-profile recessed floor sill that embeds into finished tile or timber floors, creating a seamless threshold with zero tripping hazard.",
    },
    {
      id: "faq-door-2",
      question: "How does the custom measurement and quotation process work?",
      answer: "Submit your rough opening dimensions via the Request Quote form or Quotation Cart. Our technical engineers provide a comprehensive shop drawing and site inspection before fabrication begins.",
    },
  ],

  rating: 4.9,
  reviewsCount: 38,
  reviews: [
    {
      id: "rev-door-1",
      author: "Eng. Rohan Wickramaratne",
      rating: 5,
      date: "2026-11-20",
      variantName: "4-Panel Folding Suite (Width ~3200mm)",
      verifiedPurchase: true,
      title: "Engineered to perfection",
      comment: "We used the A50 system for an oceanfront villa in Galle. Withstands heavy coastal monsoon rain without a single drop penetrating the tracks. Glides with one finger.",
      helpfulCount: 34,
    },
  ],

  qaItems: [
    {
      id: "qa-door-1",
      question: "What is the warranty period for the German hardware?",
      askedBy: "Archt. Sanjaya",
      date: "2026-11-04",
      answer: "The German multi-point rollers and locks carry a 10-year replacement warranty under standard operation.",
      answeredBy: "Innovista Technical Support",
    },
  ],

  relatedProductIds: ["irul-chair", "white-fabric-sofa", "malik-chair"],
  sectionOrder: DEFAULT_SECTION_ORDER,
  hiddenSections: [],
};

// ============================================================================
// CONVERTERS & CATALOG RESOLUTION
// ============================================================================

export function convertFurnitureToUnified(f: FurnitureProduct): UnifiedProduct {
  const gallery: UnifiedMediaItem[] = f.colors.map((c, idx) => ({
    id: `furn-media-${idx}`,
    type: "photo",
    url: c.previewImage || f.image,
    altText: `${f.name} in ${c.name}`,
    caption: `${c.name} finish`,
    variantId: `var-${f.id}-${idx}`,
    isCover: idx === 0,
  }));

  const variants: UnifiedProductVariant[] = f.colors.map((c, idx) => ({
    id: `var-${f.id}-${idx}`,
    sku: `${f.id.toUpperCase()}-${idx + 1}`,
    name: `${f.name} — ${c.name}`,
    colorName: c.name,
    colorHex: c.hex,
    price: f.price,
    comparePrice: f.originalPrice,
    stock: f.id === "irul-chair" ? 8 : 12,
    leadTimeDays: f.deliveryDays || 2,
    image: c.previewImage || f.image,
    dimensions: "Standard Proportions",
    isAvailable: true,
  }));

  return {
    id: f.id,
    slug: f.id,
    sku: `SKU-${f.id.toUpperCase()}`,
    title: f.name,
    subtitle: `${f.designer} · ${f.tag || "Signature Collection"}`,
    brand: "Perry Matilda Atelier",
    collection: "Crafted Living 2026",
    category: f.category.charAt(0).toUpperCase() + f.category.slice(1),
    room: f.room.charAt(0).toUpperCase() + f.room.slice(1),
    shortDescription: f.description,
    description: f.description,
    materials: ["Solid Kiln-Dried Hardwood", "Brushed Metal Hardware", "Premium Rebound Cushioning"],
    dimensions: { width: 850, depth: 850, height: 900, unit: "mm" },
    weightKg: 22,
    packageSpecs: {
      boxCount: 1,
      dimensions: "900 × 900 × 950 mm",
      weight: "26 kg",
      doorwayAccessMin: "750 mm doorway clearance",
    },
    whatIncluded: [f.name, "Floor Protector Glides", "10-Year Craftsmanship Warranty"],
    assemblyRequired: false,
    careInstructions: ["Clean with dry microfibre cloth", "Avoid harsh abrasive detergents"],
    seo: {
      title: `${f.name} — Perry Matilda`,
      description: f.description,
    },
    status: "published",

    coverImage: f.image,
    mediaGallery: gallery,
    model3dUrl: f.model3dUrl || "internal://three-chair-model",
    videoUrl: f.videoUrl,
    turntableFrames: f.angles?.map((a) => a.image) || [f.image],

    variants,
    compatibleAddOns: [
      {
        id: `addon-${f.id}-care`,
        name: "Artisan Wood & Fabric Care Balm",
        price: 15.0,
        description: "Organic formulation preserving furniture texture and sheen.",
      },
    ],

    primaryAction: f.allowDirectCheckout === false ? "REQUEST_QUOTE" : "ADD_TO_BAG",
    secondaryAction: "REQUEST_QUOTE",
    enabledActions:
      f.allowDirectCheckout === false
        ? ["REQUEST_QUOTE", "ADD_TO_QUOTE_CART", "ORDER_SAMPLE"]
        : ["ADD_TO_BAG", "BUY_NOW", "REQUEST_QUOTE", "ADD_TO_QUOTE_CART", "ORDER_SAMPLE"],
    allowDirectCheckout: f.allowDirectCheckout !== false,
    allowQuoteRequest: f.allowQuoteRequest !== false,

    price: f.price,
    comparePrice: f.originalPrice,
    isBestSeller: Boolean(f.isBestSeller),
    isSuperSale: Boolean(f.isSuperSale),
    isPromotionalHighlight: Boolean(f.isPromotionalHighlight),
    promoHighlightColor: f.promoHighlightColor,
    promoHighlightLabel: f.promoHighlightLabel,
    badges: f.tag
      ? [f.tag, f.allowDirectCheckout === false ? "Request Quotation" : "In Stock · Islandwide Delivery"]
      : ["Signature Series"],

    vouchers: [
      {
        id: `vouch-${f.id}`,
        code: "FURNISH30",
        discountAmount: Math.round(f.price * 0.2),
        minSpendAmount: f.price,
        title: `Save LKR ${Math.round(f.price * 0.2 * 308).toLocaleString()} on your order`,
        badgeLabel: "Instant Coupon",
        validUntil: "2026-12-31",
      },
    ],

    flashSale: f.isSuperSale
      ? {
          endsAt: new Date(Date.now() + 14 * 3600 * 1000).toISOString(),
          discountPercent: 25,
          unitsRemaining: 6,
        }
      : undefined,

    wholesale: {
      enabled: true,
      moq: 4,
      packSize: 2,
      samplePrice: f.price,
      sampleLeadTimeDays: 4,
      tiers: [
        { minQty: 4, maxQty: 9, unitPrice: Math.round(f.price * 0.85), leadTimeDays: 7 },
        { minQty: 10, maxQty: undefined, unitPrice: Math.round(f.price * 0.75), leadTimeDays: 14 },
      ],
    },

    bundleOffer: f.bundleOffer,

    stock: 12,
    lowStockThreshold: 3,
    deliveryDays: f.deliveryDays || 3,
    freeDeliveryThresholdUsd: 100.0,
    whiteGloveAvailable: true,
    roomOfChoiceAvailable: true,
    pickupAvailable: true,
    handlingTimeDays: 1,

    warrantyYears: 10,
    warrantySummary: "10-Year Craftsmanship Guarantee covering structural joints and hardware.",
    returnPolicyDays: 30,
    returnPolicyDetails: "30-Day Hassle-Free Returns with home pickup.",

    faqs: [
      {
        id: "faq-1",
        question: "Does this product require assembly upon delivery?",
        answer: "This piece arrives fully assembled. Our delivery crew will position it in your chosen room and take away all packaging.",
      },
    ],

    rating: f.rating,
    reviewsCount: f.reviewsCount,
    reviews: [
      {
        id: "rev-f-1",
        author: "Verified Customer",
        rating: 5,
        date: "2026-11-20",
        verifiedPurchase: true,
        title: "Spectacular craftsmanship",
        comment: "Exceeded my expectations. The finish is smooth and the color is identical to the showroom photos.",
        helpfulCount: 12,
      },
    ],

    qaItems: [
      {
        id: "qa-f-1",
        question: "Can I customize the finish color?",
        askedBy: "Client Inquiry",
        date: "2026-11-10",
        answer: "Yes, you can choose from our standard swatch palette or contact our atelier for custom stain matching.",
        answeredBy: "Design Consultant",
      },
    ],

    relatedProductIds: ["irul-chair", "malik-chair", "white-fabric-sofa", "seto-chair"],
    sectionOrder: DEFAULT_SECTION_ORDER,
    hiddenSections: [],
  };
}

export function convertDesignItemToUnified(d: DesignItem): UnifiedProduct {
  const images = (d.Design_Image && d.Design_Image.length > 0) ? d.Design_Image : ["/public/assets/products/door.jpg"];
  const cover = images[0];

  const gallery: UnifiedMediaItem[] = images.map((img, idx) => ({
    id: `design-media-${idx}`,
    type: "photo",
    url: img,
    altText: `${d.Design_Name} - View ${idx + 1}`,
    caption: `${d.Design_Name} Architectural View`,
    isCover: idx === 0,
  }));

  const basePrice = Number(d.price || 850);

  const variants: UnifiedProductVariant[] = (d.Design_Sizes && d.Design_Sizes.length > 0
    ? d.Design_Sizes
    : ["Standard Configuration", "Custom Opening Suite"]
  ).map((sz, idx) => ({
    id: `var-d-${d.DesignID}-${idx}`,
    sku: `DES-${d.DesignID}-${idx + 1}`,
    name: `${d.Design_Name} — ${sz}`,
    size: sz,
    price: Math.round(basePrice * (1 + idx * 0.2)),
    comparePrice: Math.round(basePrice * (1.2 + idx * 0.2)),
    stock: 10,
    leadTimeDays: d.leadTimeDays || 14,
    image: images[idx % images.length],
    isAvailable: true,
  }));

  return {
    id: String(d.DesignID),
    slug: String(d.DesignID),
    sku: `ARCH-${d.DesignID}`,
    title: d.Design_Name,
    subtitle: d.Categories?.[0] || "Architectural Systems",
    brand: "Innovista Fabriconix",
    category: d.Categories?.[0] || "Architectural Systems",
    shortDescription: d.Design_Description || "Custom architectural aluminium and glazing system.",
    description: d.Design_Description || "Precision-crafted architectural aluminium system designed for tropical resilience and luxury aesthetics.",
    materials: ["Architectural 6063-T6 Aluminium", "Double / Triple Glazing", "European Multi-Point Hardware"],
    dimensions: { width: 2400, depth: 75, height: 2400, unit: "mm" },
    weightKg: 85,
    packageSpecs: {
      boxCount: 2,
      dimensions: "2600 × 400 × 250 mm",
      weight: "95 kg Total",
      doorwayAccessMin: "Site access inspection available",
    },
    whatIncluded: [
      "Precision-milled structural frame",
      "Glazed panel assemblies",
      "Full weatherseal and hardware suite",
    ],
    assemblyRequired: true,
    careInstructions: ["Clean with neutral detergent", "Inspect roller tracks annually"],
    seo: {
      title: `${d.Design_Name} — Architectural Systems`,
      description: d.Design_Description,
    },
    status: "published",

    coverImage: cover,
    mediaGallery: gallery,
    videoUrl: "/assets/homeslider/showcase-architectural.mp4",
    dimensionDiagrams: d.configurations?.map((c) => ({
      title: "Panel Configuration Diagram",
      image: cover,
      notes: c,
    })),
    downloads: d.downloads,

    variants,
    compatibleAddOns: [
      {
        id: `addon-arch-${d.DesignID}`,
        name: "Integrated Concertina Fly-Screen",
        price: 120.0,
        description: "Concealed magnetic insect mesh tailored to opening.",
      },
    ],

    customDimensions: {
      enabled: true,
      minWidth: 1200,
      maxWidth: 6000,
      minHeight: 1800,
      maxHeight: 3200,
      unit: "mm",
      basePricePerSqMeter: 150.0,
      customLeadTimeDays: 14,
      notesPrompt: "Enter opening dimensions and glass specification.",
    },

    primaryAction: "REQUEST_QUOTE",
    secondaryAction: "DOWNLOAD_SPEC",
    enabledActions: ["REQUEST_QUOTE", "ADD_TO_QUOTE_CART", "CUSTOM_DIMENSIONS", "ORDER_SAMPLE", "BOOK_SITE_VISIT"],

    price: basePrice,
    comparePrice: Math.round(basePrice * 1.2),
    isBestSeller: true,
    badges: ["Architectural Grade", "Custom Dimension Support", "10-Yr Guarantee"],

    wholesale: {
      enabled: true,
      moq: 2,
      packSize: 1,
      samplePrice: basePrice,
      sampleLeadTimeDays: 7,
      tiers: [
        { minQty: 2, maxQty: 5, unitPrice: Math.round(basePrice * 0.9), leadTimeDays: 14 },
        { minQty: 6, maxQty: undefined, unitPrice: Math.round(basePrice * 0.8), leadTimeDays: 21 },
      ],
    },

    stock: 10,
    lowStockThreshold: 2,
    deliveryDays: d.leadTimeDays || 14,
    freeDeliveryThresholdUsd: 300.0,
    whiteGloveAvailable: true,
    roomOfChoiceAvailable: true,
    pickupAvailable: true,
    handlingTimeDays: 2,

    warrantyYears: 10,
    warrantySummary: "10-Year Comprehensive Warranty on structural profiles and hardware.",
    returnPolicyDays: 14,
    returnPolicyDetails: "Custom fabrication warranty includes free site adjustment.",

    featureTable: d.featureTable,
    performance: d.performance,
    certifications: d.certifications,
    certificationImages: d.certificationImages,
    advantages: d.advantages,
    faqs: d.faqs || [
      {
        id: "faq-arch-1",
        question: "Can I request custom powder coat colors?",
        answer: "Yes, we support all standard international RAL color codes with AkzoNobel powder coating.",
      },
    ],

    rating: 4.8,
    reviewsCount: 34,
    reviews: [
      {
        id: "rev-arch-1",
        author: "Commercial Contractor",
        rating: 5,
        date: "2026-11-15",
        verifiedPurchase: true,
        title: "Superb tolerances",
        comment: "Profiles arrived neatly crated with all gaskets intact. Installed smoothly on site.",
        helpfulCount: 19,
      },
    ],

    qaItems: [
      {
        id: "qa-arch-1",
        question: "Is site measurement included before fabrication?",
        askedBy: "Architectural Lead",
        date: "2026-11-01",
        answer: "Yes, our technical team conducts laser site measurements before issuing cutting tickets.",
        answeredBy: "Engineering Desk",
      },
    ],

    relatedProductIds: ["irul-chair", "white-fabric-sofa", "malik-chair"],
    sectionOrder: DEFAULT_SECTION_ORDER,
    hiddenSections: [],
  };
}

// Local storage key for admin product customisations & deleted markers
export const UNIFIED_PRODUCT_OVERRIDE_KEY = "innovista_unified_product_overrides_v1";
export const UNIFIED_PRODUCT_DELETED_KEY = "innovista_unified_product_deleted_v1";

export function loadStoredProductOverrides(): Record<string, Partial<UnifiedProduct>> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(UNIFIED_PRODUCT_OVERRIDE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function loadDeletedUnifiedProductIds(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(UNIFIED_PRODUCT_DELETED_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

export function hydrateServerUnifiedOverrides(
  items: Array<Partial<UnifiedProduct> & { id: string }>,
  deletedIds: string[] = []
): void {
  if (typeof window === "undefined") return;
  try {
    const current = loadStoredProductOverrides();
    for (const item of items) {
      if (item && item.id) {
        current[String(item.id)] = { ...current[String(item.id)], ...item };
      }
    }
    localStorage.setItem(UNIFIED_PRODUCT_OVERRIDE_KEY, JSON.stringify(current));
    if (Array.isArray(deletedIds)) {
      localStorage.setItem(UNIFIED_PRODUCT_DELETED_KEY, JSON.stringify(deletedIds));
    }
    window.dispatchEvent(new CustomEvent("unified-product-updated", { detail: { productId: "*" } }));
  } catch {
    // ignore storage errors
  }
}

export function saveProductOverride(productId: string, override: Partial<UnifiedProduct>): void {
  if (typeof window === "undefined") return;
  try {
    const current = loadStoredProductOverrides();
    current[productId] = { ...current[productId], ...override, id: productId };
    localStorage.setItem(UNIFIED_PRODUCT_OVERRIDE_KEY, JSON.stringify(current));
    const deleted = loadDeletedUnifiedProductIds().filter((d) => d !== productId);
    localStorage.setItem(UNIFIED_PRODUCT_DELETED_KEY, JSON.stringify(deleted));
    window.dispatchEvent(new CustomEvent("unified-product-updated", { detail: { productId } }));
  } catch (err) {
    console.error("Failed to save product override:", err);
  }
}

export function removeStoredProduct(productId: string): void {
  if (typeof window === "undefined") return;
  try {
    const current = loadStoredProductOverrides();
    delete current[productId];
    localStorage.setItem(UNIFIED_PRODUCT_OVERRIDE_KEY, JSON.stringify(current));
    const deleted = Array.from(new Set([...loadDeletedUnifiedProductIds(), productId]));
    localStorage.setItem(UNIFIED_PRODUCT_DELETED_KEY, JSON.stringify(deleted));
    window.dispatchEvent(new CustomEvent("unified-product-updated", { detail: { productId } }));
  } catch (err) {
    console.error("Failed to delete product locally:", err);
  }
}

export function clearProductOverride(productId: string): void {
  if (typeof window === "undefined") return;
  try {
    const current = loadStoredProductOverrides();
    delete current[productId];
    localStorage.setItem(UNIFIED_PRODUCT_OVERRIDE_KEY, JSON.stringify(current));
    window.dispatchEvent(new CustomEvent("unified-product-updated", { detail: { productId } }));
  } catch (err) {
    console.error("Failed to clear product override:", err);
  }
}

/**
 * F14: All active, non-deleted products across every approved category (chairs, sofas,
 * tables, beds, wardrobes, cabinets, office, outdoor, lighting, decor, hardware, etc.)
 * are permitted. Kept exported for backwards compatibility with existing imports.
 */
export function isChairOrSofaProduct(
  p: Partial<Pick<UnifiedProduct, "id" | "category" | "title">> | { id?: string; category?: string; name?: string; status?: string }
): boolean {
  const id = String(p.id || "").trim();
  if (!id) return false;
  if ("status" in p && (p.status === "archived" || p.status === "deleted")) return false;
  return true;
}

export type ProductResolutionStatus = "found" | "missing" | "archived";

export interface ProductResolutionResult {
  status: ProductResolutionStatus;
  product: UnifiedProduct | null;
  matchedBy?: "id" | "slug" | "alias" | "legacyDesignId" | "override";
  reason?: string;
}

function slugifyProductKey(value: string): string {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Only products explicitly allowed for direct checkout can be added to the shopping cart
 * and purchased directly. Any product can always be added to Request for Quotation.
 */
export function canProductDirectCheckout(
  p?: Partial<Pick<UnifiedProduct, "allowDirectCheckout" | "primaryAction">> | null
): boolean {
  if (!p) return false;
  if (typeof p.allowDirectCheckout === "boolean") {
    return p.allowDirectCheckout;
  }
  return p.primaryAction !== "REQUEST_QUOTE" && p.primaryAction !== "ADD_TO_QUOTE_CART";
}

/** Any product can be added to a Request for Quotation. */
export function canProductRequestQuote(
  product?: Partial<Pick<UnifiedProduct, "allowQuoteRequest">> | null
): boolean {
  void product;
  return true;
}

export interface ListUnifiedProductsOptions {
  includeDrafts?: boolean;
  includeArchived?: boolean;
}

export function listAllUnifiedProducts(
  furnitureCatalog: FurnitureProduct[] = [],
  designCatalog: DesignItem[] = [],
  options: ListUnifiedProductsOptions = {}
): UnifiedProduct[] {
  const overrides = loadStoredProductOverrides();
  const deletedSet = new Set(loadDeletedUnifiedProductIds().map((d) => d.toLowerCase()));
  const map = new Map<string, UnifiedProduct>();

  const isVisible = (p: UnifiedProduct): boolean => {
    const status = String(p.status || "published").toLowerCase();
    if (!options.includeDrafts && status === "draft") return false;
    if (!options.includeArchived && (status === "archived" || status === "deleted")) return false;
    return true;
  };

  if (!deletedSet.has(DEMO_1_FURNITURE_3D.id.toLowerCase())) {
    map.set(DEMO_1_FURNITURE_3D.id.toLowerCase(), {
      ...DEMO_1_FURNITURE_3D,
      ...(overrides[DEMO_1_FURNITURE_3D.id] || {}),
    } as UnifiedProduct);
  }

  for (const f of furnitureCatalog) {
    if (!f?.id) continue;
    const lower = f.id.toLowerCase();
    if (deletedSet.has(lower)) continue;
    const u = convertFurnitureToUnified(f);
    map.set(lower, { ...u, ...(overrides[u.id] || {}) } as UnifiedProduct);
  }

  for (const d of designCatalog) {
    if (!d) continue;
    const idKey = String(d.DesignID ?? "").trim();
    if (!idKey) continue;
    const lower = idKey.toLowerCase();
    if (deletedSet.has(lower) || deletedSet.has(`arch-${lower}`)) continue;
    const u = convertDesignItemToUnified(d);
    const ov = overrides[u.id] || overrides[`arch-${u.id}`] || {};
    if (!map.has(u.id.toLowerCase())) {
      map.set(u.id.toLowerCase(), { ...u, ...ov } as UnifiedProduct);
    }
  }

  // Include any custom products created in unified overrides / DB across ALL categories
  for (const [key, val] of Object.entries(overrides)) {
    const lower = key.toLowerCase();
    if (deletedSet.has(lower)) continue;
    if (!map.has(lower) && val && val.title) {
      map.set(lower, {
        ...DEMO_1_FURNITURE_3D,
        id: key,
        slug: val.slug || slugifyProductKey(key),
        sku: val.sku || `SKU-${key.toUpperCase()}`,
        category: val.category || "Furniture",
        relatedProductIds: [],
        variants: Array.isArray(val.variants) ? val.variants : [],
        ...val,
      } as UnifiedProduct);
    }
  }

  return Array.from(map.values()).filter(isVisible);
}

export function resolveRelatedUnifiedProducts(
  target: UnifiedProduct,
  allProducts: UnifiedProduct[],
  mode: "related" | "similar" | "fbt" | "deals" | "bestsellers" = "related",
  limit = 12
): UnifiedProduct[] {
  const pool = allProducts.filter((p) => p.id !== target.id);
  const byId = new Map(pool.map((p) => [p.id.toLowerCase(), p]));

  const manualIds =
    mode === "fbt"
      ? target.frequentlyBoughtTogetherIds || []
      : mode === "similar"
      ? target.similarProductIds || target.relatedProductIds || []
      : target.relatedProductIds || [];

  const manualResolved: UnifiedProduct[] = [];
  const seen = new Set<string>();

  for (const id of manualIds) {
    const hit = byId.get(String(id).trim().toLowerCase());
    if (hit && !seen.has(hit.id)) {
      seen.add(hit.id);
      manualResolved.push(hit);
    }
  }

  if (manualResolved.length >= limit) {
    return manualResolved.slice(0, limit);
  }

  const targetTokens = new Set(
    [
      ...(target.keywords || []),
      ...(target.seo?.keywords || []),
      target.category,
      target.room || "",
      ...target.title.split(/\s+/),
    ]
      .map((s) => s.trim().toLowerCase())
      .filter((s) => s.length >= 3)
  );

  const scored = pool
    .filter((p) => !seen.has(p.id))
    .filter((p) => {
      if (mode === "deals") {
        return Boolean(p.flashSale) || Boolean(p.comparePrice && p.comparePrice > p.price) || Boolean(p.isSuperSale);
      }
      if (mode === "bestsellers") {
        return Boolean(p.isBestSeller) || p.rating >= 4.7;
      }
      return true;
    })
    .map((candidate) => {
      let score = 0;
      if (candidate.category.toLowerCase() === target.category.toLowerCase()) score += 5;
      if (target.room && candidate.room?.toLowerCase() === target.room.toLowerCase()) score += 4;
      const candText = [
        candidate.title,
        candidate.category,
        candidate.shortDescription,
        ...(candidate.keywords || []),
        ...(candidate.seo?.keywords || []),
      ]
        .join(" ")
        .toLowerCase();
      for (const token of targetTokens) {
        if (candText.includes(token)) score += 2;
      }
      if (candidate.isBestSeller) score += 1;
      return { candidate, score };
    })
    .sort((a, b) => b.score - a.score || b.candidate.rating - a.candidate.rating)
    .map((entry) => entry.candidate);

  const combined = [...manualResolved, ...scored];
  if (combined.length < limit && (mode === "deals" || mode === "bestsellers")) {
    for (const p of pool) {
      if (!combined.some((c) => c.id === p.id)) {
        combined.push(p);
      }
      if (combined.length >= limit) break;
    }
  }
  return combined.slice(0, limit);
}

/**
 * F06: Single canonical product resolver across all pages, cards, APIs, and carts.
 * Resolves exact ID, slug, legacyDesignId, and explicit furn-/arch- aliases.
 * NEVER substitutes an unknown ID with the Irul chair or first catalog item.
 */
export function resolveUnifiedProductById(
  idOrSlug: string | number | null | undefined,
  furnitureCatalog: FurnitureProduct[] = [],
  designCatalog: DesignItem[] = [],
  options: { includeDrafts?: boolean; includeArchived?: boolean } = {}
): ProductResolutionResult {
  const raw = String(idOrSlug ?? "").trim();
  if (!raw) {
    return { status: "missing", product: null, reason: "No product identifier provided." };
  }

  const cleanKey = raw.toLowerCase();
  const strippedFurn = cleanKey.startsWith("furn-") ? cleanKey.slice(5) : cleanKey;
  const strippedArch = cleanKey.startsWith("arch-") ? cleanKey.slice(5) : cleanKey;
  const overrides = loadStoredProductOverrides();
  const deletedSet = new Set(loadDeletedUnifiedProductIds().map((d) => d.toLowerCase()));

  if (
    deletedSet.has(cleanKey) ||
    deletedSet.has(strippedFurn) ||
    deletedSet.has(strippedArch)
  ) {
    return {
      status: "archived",
      product: null,
      reason: `Product "${raw}" has been removed or archived.`,
    };
  }

  const checkStatus = (product: UnifiedProduct, matchedBy: ProductResolutionResult["matchedBy"]): ProductResolutionResult => {
    const st = String(product.status || "published").toLowerCase();
    if (st === "archived" || st === "deleted") {
      if (!options.includeArchived) {
        return { status: "archived", product, matchedBy, reason: `Product "${raw}" is archived.` };
      }
    }
    if (st === "draft" && !options.includeDrafts) {
      return { status: "missing", product: null, matchedBy, reason: `Product "${raw}" is not published.` };
    }
    return { status: "found", product, matchedBy };
  };

  // 1. Flagship Irul chair explicit aliases
  if (
    cleanKey === "irul-chair" ||
    strippedFurn === "irul-chair" ||
    cleanKey === "demo-1" ||
    cleanKey === "irul-sculptural-lounge-chair"
  ) {
    const fSeed = furnitureCatalog.find((f) => f.id.toLowerCase() === "irul-chair");
    const base: UnifiedProduct = fSeed
      ? ({ ...DEMO_1_FURNITURE_3D, ...convertFurnitureToUnified(fSeed), id: DEMO_1_FURNITURE_3D.id } as UnifiedProduct)
      : ({ ...DEMO_1_FURNITURE_3D } as UnifiedProduct);
    // Preserve flagship media, variants, warranty & direct-checkout contract
    const merged: UnifiedProduct = {
      ...base,
      ...DEMO_1_FURNITURE_3D,
      ...(overrides[DEMO_1_FURNITURE_3D.id] || {}),
    } as UnifiedProduct;
    return checkStatus(merged, cleanKey === "irul-chair" ? "id" : "alias");
  }

  // 2. Unified overrides / DB records across ALL categories
  for (const [ovKey, ovVal] of Object.entries(overrides)) {
    const ovLower = ovKey.toLowerCase();
    const ovSlug = ovVal.slug ? ovVal.slug.toLowerCase() : "";
    if (
      ovLower === cleanKey ||
      ovLower === strippedFurn ||
      ovLower === strippedArch ||
      (ovSlug && (ovSlug === cleanKey || ovSlug === strippedFurn))
    ) {
      const fSeed = furnitureCatalog.find((f) => f.id.toLowerCase() === ovLower);
      if (fSeed) {
        return checkStatus({ ...convertFurnitureToUnified(fSeed), ...ovVal } as UnifiedProduct, "override");
      }
      const dSeed = designCatalog.find(
        (d) =>
          String(d.DesignID).toLowerCase() === ovLower ||
          String(d.DesignID).toLowerCase() === strippedArch
      );
      if (dSeed) {
        return checkStatus({ ...convertDesignItemToUnified(dSeed), ...ovVal } as UnifiedProduct, "override");
      }
      if (ovVal.title) {
        return checkStatus(
          {
            ...DEMO_1_FURNITURE_3D,
            id: ovKey,
            slug: ovVal.slug || slugifyProductKey(ovKey),
            sku: ovVal.sku || `SKU-${ovKey.toUpperCase()}`,
            category: ovVal.category || "Furniture",
            relatedProductIds: [],
            variants: Array.isArray(ovVal.variants) ? ovVal.variants : [],
            ...ovVal,
          } as UnifiedProduct,
          "override"
        );
      }
    }
  }

  // 3. Furniture catalog exact ID, furn- alias, or slug match
  const fMatch = furnitureCatalog.find((f) => {
    const fId = f.id.toLowerCase();
    const fSlug = slugifyProductKey(f.name);
    return (
      fId === cleanKey ||
      fId === strippedFurn ||
      fSlug === cleanKey ||
      fSlug === strippedFurn
    );
  });
  if (fMatch) {
    const unified = convertFurnitureToUnified(fMatch);
    const matchedBy = fMatch.id.toLowerCase() === cleanKey ? "id" : fMatch.id.toLowerCase() === strippedFurn ? "alias" : "slug";
    return checkStatus({ ...unified, ...(overrides[unified.id] || {}) } as UnifiedProduct, matchedBy);
  }

  // 4. Design catalog numeric ID, arch- alias, or slug match
  const dMatch = designCatalog.find((d) => {
    const dId = String(d.DesignID ?? "").trim().toLowerCase();
    const dSlug = slugifyProductKey(d.Design_Name);
    const dSlugWithId = `${dSlug}-${dId}`;
    return (
      dId === cleanKey ||
      dId === strippedArch ||
      dSlug === cleanKey ||
      dSlugWithId === cleanKey
    );
  });
  if (dMatch) {
    const unified = convertDesignItemToUnified(dMatch);
    const ov = overrides[unified.id] || overrides[`arch-${unified.id}`] || {};
    const matchedBy =
      String(dMatch.DesignID).toLowerCase() === cleanKey
        ? "legacyDesignId"
        : String(dMatch.DesignID).toLowerCase() === strippedArch
        ? "alias"
        : "slug";
    return checkStatus({ ...unified, ...ov } as UnifiedProduct, matchedBy);
  }

  return {
    status: "missing",
    product: null,
    reason: `No product matched identifier "${raw}".`,
  };
}

/**
 * Returns the resolved UnifiedProduct or null if missing/archived.
 * NEVER falls back to Irul chair for unknown IDs (F06).
 */
export function getUnifiedProductById(
  idOrSlug: string | number | null | undefined,
  furnitureCatalog: FurnitureProduct[] = [],
  designCatalog: DesignItem[] = []
): UnifiedProduct | null {
  const res = resolveUnifiedProductById(idOrSlug, furnitureCatalog, designCatalog);
  return res.status === "found" ? res.product : null;
}
