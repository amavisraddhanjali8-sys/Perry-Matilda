export type BusinessTier =
  | "REGULAR"
  | "CORPORATE"
  | "ARCHITECT"
  | "DESIGNER"
  | "CONTRACTOR"
  | "HOTEL"
  | "WHOLESALER";

export type TradeStatus = "NONE" | "PENDING_REVIEW" | "VERIFIED" | "APPROVED" | "REJECTED";

export interface ProductCustomizationPayload {
  finishId?: string;
  finishName?: string;
  finishPriceDelta?: number;
  fabricId?: string;
  fabricName?: string;
  fabricPriceDelta?: number;
  hardwareId?: string;
  hardwareName?: string;
  hardwarePriceDelta?: number;
  dimensionOptionId?: string;
  dimensionLabel?: string;
  dimensionPriceDelta?: number;
  customNotes?: string;
  totalCustomizationDelta: number;
}

export interface CustomizationOptionGroupItem {
  id: string;
  name: string;
  description: string;
  priceDelta: number;
  swatchHex?: string;
}

export interface CustomizationOptionGroup {
  category: "WOOD_FINISH" | "FABRIC" | "HARDWARE" | "DIMENSIONS";
  name: string;
  options: CustomizationOptionGroupItem[];
}

export interface CustomizationOption {
  code: string;
  group: "wood_finish" | "upholstery" | "metal_accent" | "dimensions" | "hardware";
  label: string;
  description: string;
  swatchHex?: string;
  previewImage?: string;
  priceAdjustment: number;
  leadTimeDaysAdjustment: number;
  isDefault?: boolean;
}

export interface SelectedCustomization {
  woodFinish?: string;
  upholstery?: string;
  metalAccent?: string;
  dimensionsTier?: string;
  customWidthCm?: number;
  customDepthCm?: number;
  customHeightCm?: number;
  hardwareTier?: string;
  specialInstructions?: string;
}

export interface RoomHotspot {
  id: string;
  x: number; // percentage 0-100
  y: number; // percentage 0-100
  productId: string;
  productName: string;
  price: number;
  category: string;
}

export interface InteriorShowcase {
  id: string;
  slug: string;
  title: string;
  roomType: "living" | "dining" | "bedroom" | "office" | "hospitality" | "outdoor";
  designerName: string;
  description: string;
  heroImage: string;
  panorama360Url?: string;
  roomPackagePrice: number;
  packageDiscountPercent: number;
  hotspots: RoomHotspot[];
  specifications: Record<string, string>;
  featured?: boolean;
}

export interface SupplierRecord {
  id: number;
  supplierCode: string;
  name: string;
  contactPerson: string;
  email: string;
  phone: string;
  category: "timber" | "fabrics" | "hardware" | "metal" | "glass" | "accessories";
  status: "ACTIVE" | "INACTIVE";
  address: string;
  paymentTerms: "ADVANCE" | "NET15" | "NET30" | "UPON_DELIVERY";
  rating: number;
  notes?: string;
  createdAt: string;
}

export interface PurchaseOrderItem {
  sku?: string;
  description: string;
  quantity: number;
  unitCost: number;
  subtotal: number;
}

export interface PurchaseOrderRecord {
  id: number;
  poNumber: string;
  supplierId: number;
  supplierName?: string;
  linkedOrderId?: number | null;
  status: "DRAFT" | "ISSUED" | "CONFIRMED" | "SHIPPED" | "RECEIVED" | "CANCELLED";
  totalAmount: number;
  currency: string;
  expectedDeliveryDate?: string | null;
  receivedAt?: string | null;
  notes?: string;
  items: PurchaseOrderItem[];
  createdAt: string;
  updatedAt: string;
}

export interface PaymentTransactionRecord {
  id: number;
  transactionId: string;
  orderId: number;
  amount: number;
  currency: string;
  paymentType: "ADVANCE_DEPOSIT" | "BALANCE_PAYMENT" | "FULL_PAYMENT" | "REFUND";
  paymentMethod: "BANK_TRANSFER" | "CARD_ONLINE" | "TRADE_CREDIT" | "CORPORATE_INVOICE";
  status: "PENDING_VERIFICATION" | "SUCCEEDED" | "FAILED" | "REFUNDED";
  referenceNumber: string;
  idempotencyKey?: string;
  receiptUrl?: string;
  verifiedByAdminId?: number | null;
  verifiedAt?: string | null;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

export interface TradeApplicationRecord {
  id: number;
  applicationNumber: string;
  userId: number;
  businessName: string;
  businessType: BusinessTier;
  taxNumber: string;
  portfolioUrl?: string;
  annualVolumeEstimate?: string;
  contactPerson: string;
  email: string;
  phone: string;
  status: TradeStatus;
  approvedDiscountPercent: number;
  reviewedByAdminId?: number | null;
  reviewNotes?: string;
  reviewedAt?: string | null;
  createdAt: string;
}

export interface CrmCaseRecord {
  id: number;
  caseNumber: string;
  customerUserId: number;
  customerName?: string;
  customerEmail?: string;
  title: string;
  caseType: "PROJECT_CONSULTATION" | "CUSTOM_DESIGN" | "TRADE_APPLICATION" | "WARRANTY" | "SUPPORT";
  priority: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
  status: "OPEN" | "IN_REVIEW" | "RESOLVED" | "CLOSED";
  assignedStaffId?: number | null;
  notes?: string;
  messages: Array<{
    senderId: number;
    senderName: string;
    senderRole: string;
    message: string;
    timestamp: string;
  }>;
  createdAt: string;
  updatedAt: string;
}

export interface ServiceTicketRecord {
  id: number;
  ticketNumber: string;
  orderId?: number | null;
  customerUserId: number;
  customerName?: string;
  customerEmail?: string;
  serviceType: "INSTALLATION" | "WARRANTY_CLAIM" | "PREVENTATIVE_MAINTENANCE" | "INSPECTION";
  status: "REQUESTED" | "SCHEDULED" | "TECHNICIAN_ASSIGNED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";
  priority: "NORMAL" | "HIGH" | "EMERGENCY";
  siteAddress: string;
  preferredDate?: string | null;
  scheduledDate?: string | null;
  assignedTechnicianName?: string;
  assignedTechnicianPhone?: string;
  issueDescription: string;
  resolutionNotes?: string;
  signoffCustomerName?: string;
  signoffAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface WarrantyRecord {
  id: number;
  warrantyCode: string;
  orderId: number;
  customerUserId: number;
  productId: string;
  productName: string;
  durationMonths: number;
  startDate: string;
  expiryDate: string;
  coverageTerms: string;
  status: "ACTIVE" | "EXPIRED" | "CLAIM_SUBMITTED" | "VOIDED";
  createdAt: string;
}

// ============================================================================
// DEFAULT CATALOG OF CUSTOMIZATION OPTIONS
// ============================================================================
export const DEFAULT_CUSTOMIZATION_OPTIONS: CustomizationOption[] = [
  // Wood finishes
  {
    code: "wood_white_oak",
    group: "wood_finish",
    label: "Natural White Oak",
    description: "Sustainably harvested FSC European white oak with ultra-matte protective coat.",
    swatchHex: "#d4b895",
    priceAdjustment: 0,
    leadTimeDaysAdjustment: 0,
    isDefault: true,
  },
  {
    code: "wood_smoked_walnut",
    group: "wood_finish",
    label: "Smoked American Walnut",
    description: "Deep roasted walnut timber with subtle straight grain and rich warm undertones.",
    swatchHex: "#5c4033",
    priceAdjustment: 45,
    leadTimeDaysAdjustment: 2,
  },
  {
    code: "wood_ebonized_ash",
    group: "wood_finish",
    label: "Ebonized Ash",
    description: "Architectural satin black stain highlighting open ash wood pores.",
    swatchHex: "#222224",
    priceAdjustment: 55,
    leadTimeDaysAdjustment: 3,
  },
  {
    code: "wood_bleached_maple",
    group: "wood_finish",
    label: "Bleached Scandinavian Maple",
    description: "Bright minimalist pale timber with zero-yellowing non-toxic ceramic finish.",
    swatchHex: "#f3e7d3",
    priceAdjustment: 35,
    leadTimeDaysAdjustment: 1,
  },

  // Upholstery
  {
    code: "uph_belgian_linen",
    group: "upholstery",
    label: "Belgian Organic Linen (Oatmeal)",
    description: "Breathable heavy-weight stone-washed flax linen, hypoallergenic & soft-hand.",
    swatchHex: "#e3dac9",
    priceAdjustment: 0,
    leadTimeDaysAdjustment: 0,
    isDefault: true,
  },
  {
    code: "uph_terracotta_velvet",
    group: "upholstery",
    label: "Heritage Terracotta Velvet",
    description: "Stain-resistant high-pile velvet with 80,000 Martindale rub durability.",
    swatchHex: "#c85a32",
    priceAdjustment: 60,
    leadTimeDaysAdjustment: 2,
  },
  {
    code: "uph_cream_boucle",
    group: "upholstery",
    label: "Alpine Wool Bouclé",
    description: "Tactile looped yarn with plush textural depth and acoustic dampening.",
    swatchHex: "#ede8df",
    priceAdjustment: 85,
    leadTimeDaysAdjustment: 3,
  },
  {
    code: "uph_cognac_leather",
    group: "upholstery",
    label: "Full-Grain Italian Cognac Leather",
    description: "Semi-aniline vegetable-tanned hide that develops an authentic natural patina.",
    swatchHex: "#8b4513",
    priceAdjustment: 180,
    leadTimeDaysAdjustment: 5,
  },

  // Metal Accents
  {
    code: "metal_charcoal_steel",
    group: "metal_accent",
    label: "Matte Charcoal Powder Steel",
    description: "Industrial powder-coated steel with scratch-resistant micro-texture.",
    swatchHex: "#2b2f33",
    priceAdjustment: 0,
    leadTimeDaysAdjustment: 0,
    isDefault: true,
  },
  {
    code: "metal_champagne_brass",
    group: "metal_accent",
    label: "Brushed Champagne Brass",
    description: "Solid brass accents hand-finished with brushed directional grain.",
    swatchHex: "#d4af37",
    priceAdjustment: 40,
    leadTimeDaysAdjustment: 2,
  },
  {
    code: "metal_chrome_mirror",
    group: "metal_accent",
    label: "Mirror Polished Chrome",
    description: "High-reflection triple-plated chrome with Bauhaus architectural pedigree.",
    swatchHex: "#dcdfe4",
    priceAdjustment: 30,
    leadTimeDaysAdjustment: 1,
  },

  // Dimensions
  {
    code: "dim_standard",
    group: "dimensions",
    label: "Standard Proportions",
    description: "Engineered ergonomic baseline calibrated for modern interior architecture.",
    priceAdjustment: 0,
    leadTimeDaysAdjustment: 0,
    isDefault: true,
  },
  {
    code: "dim_compact",
    group: "dimensions",
    label: "Compact Studio (-10% width)",
    description: "Optimized footprint for luxury apartments, boutique hotel suites, and studios.",
    priceAdjustment: -20,
    leadTimeDaysAdjustment: 0,
  },
  {
    code: "dim_grand",
    group: "dimensions",
    label: "Grand Residence (+15% scale)",
    description: "Expanded proportions for double-height living halls and executive penthouses.",
    priceAdjustment: 90,
    leadTimeDaysAdjustment: 4,
  },

  // Hardware
  {
    code: "hw_concealed_soft",
    group: "hardware",
    label: "Concealed Soft-Close Dampers",
    description: "Austrian engineered soft-closing hidden glides and 110° hinges.",
    priceAdjustment: 0,
    leadTimeDaysAdjustment: 0,
    isDefault: true,
  },
  {
    code: "hw_heavy_pivot",
    group: "hardware",
    label: "Architectural Heavy Pivot",
    description: "360-degree precision bearing pivot with magnetic return-to-center.",
    priceAdjustment: 50,
    leadTimeDaysAdjustment: 2,
  },
];

export const DEFAULT_CUSTOMIZATION_OPTION_GROUPS: CustomizationOptionGroup[] = [
  {
    category: "WOOD_FINISH",
    name: "Architectural Wood Finish",
    options: DEFAULT_CUSTOMIZATION_OPTIONS.filter((o) => o.group === "wood_finish").map((o) => ({
      id: o.code,
      name: o.label,
      description: o.description,
      priceDelta: o.priceAdjustment,
      swatchHex: o.swatchHex,
    })),
  },
  {
    category: "FABRIC",
    name: "Fabric & Upholstery",
    options: DEFAULT_CUSTOMIZATION_OPTIONS.filter((o) => o.group === "upholstery").map((o) => ({
      id: o.code,
      name: o.label,
      description: o.description,
      priceDelta: o.priceAdjustment,
      swatchHex: o.swatchHex,
    })),
  },
  {
    category: "HARDWARE",
    name: "Hardware & Trim",
    options: DEFAULT_CUSTOMIZATION_OPTIONS.filter(
      (o) => o.group === "hardware" || o.group === "metal_accent"
    ).map((o) => ({
      id: o.code,
      name: o.label,
      description: o.description,
      priceDelta: o.priceAdjustment,
      swatchHex: o.swatchHex,
    })),
  },
  {
    category: "DIMENSIONS",
    name: "Dimensions & Scale",
    options: DEFAULT_CUSTOMIZATION_OPTIONS.filter((o) => o.group === "dimensions").map((o) => ({
      id: o.code,
      name: o.label,
      description: o.description,
      priceDelta: o.priceAdjustment,
      swatchHex: o.swatchHex,
    })),
  },
];

// ============================================================================
// DEFAULT INTERIOR DESIGN SHOWCASES
// ============================================================================
export const DEFAULT_INTERIOR_SHOWCASES: InteriorShowcase[] = [
  {
    id: "showcase-minimalist-living",
    slug: "serene-minimalist-drawing-room",
    title: "Serene Minimalist Drawing Pavilion",
    roomType: "living",
    designerName: "Studio Seto & Perry Matilda Atelier",
    description:
      "A harmonious blend of organic linen sofas, sculpted leather swivel chairs, and tactile bouclé lounges creating tranquil spatial luxury.",
    heroImage: "/assets/furnish/furnish_interior_vignette_1796498690440.jpg",
    panorama360Url: "/assets/furnish/furnish_interior_vignette_1796498690440.jpg",
    roomPackagePrice: 890.0,
    packageDiscountPercent: 15,
    featured: true,
    hotspots: [
      {
        id: "hs-1",
        x: 42,
        y: 64,
        productId: "white-fabric-sofa",
        productName: "White Fabric Sofa",
        price: 112.0,
        category: "sofa",
      },
      {
        id: "hs-2",
        x: 24,
        y: 72,
        productId: "irul-chair",
        productName: "Irul Chair",
        price: 102.0,
        category: "chair",
      },
      {
        id: "hs-3",
        x: 74,
        y: 68,
        productId: "deep-blue-sofa-set",
        productName: "Deep Blue Sofa Set",
        price: 142.0,
        category: "sofa",
      },
    ],
    specifications: {
      "Room Area": "450 sq ft",
      "Ceiling Height": "3.4 meters",
      "Seating Ensemble": "3-Seater Linen Sofa + Swivel Lounge Chairs",
      "Primary Palette": "Oatmeal Flax, Terracotta Cognac, Deep Navy",
    },
  },
  {
    id: "showcase-executive-penthouse",
    slug: "executive-penthouse-lounge-suite",
    title: "Executive Penthouse Lounge Suite",
    roomType: "living",
    designerName: "Elena Rostova, Architect",
    description:
      "Curated for private living and hospitality hosting. Hand-stretched bouclé chairs paired with deep feather-cushion sofas.",
    heroImage: "/assets/furnish/hero_furnish_teal_sofa_1796498688500.jpg",
    panorama360Url: "/assets/furnish/hero_furnish_teal_sofa_1796498688500.jpg",
    roomPackagePrice: 1240.0,
    packageDiscountPercent: 18,
    featured: true,
    hotspots: [
      {
        id: "hs-5",
        x: 50,
        y: 60,
        productId: "gray-fabric-sofa",
        productName: "Gray Fabric Sofa",
        price: 200.0,
        category: "sofa",
      },
      {
        id: "hs-6",
        x: 32,
        y: 65,
        productId: "malik-chair",
        productName: "Malik Chair",
        price: 221.0,
        category: "chair",
      },
      {
        id: "hs-7",
        x: 68,
        y: 58,
        productId: "seto-chair",
        productName: "Seto Chair",
        price: 165.0,
        category: "chair",
      },
    ],
    specifications: {
      "Seating Capacity": "6-8 Guests",
      "Acoustic Rating": "NRC 0.85 Upholstery Damping",
      "Finish Standard": "Commercial Hospitality Grade",
    },
  },
  {
    id: "showcase-boutique-hotel-suite",
    slug: "boutique-hotel-executive-lounge",
    title: "Boutique Hotel Signature Lounge",
    roomType: "hospitality",
    designerName: "Kaelen Voss Hospitality Design",
    description:
      "Custom hospitality seating package featuring high-traffic certified velvet sofas and sculpted bouclé armchairs tailored for resort guest suites.",
    heroImage: "/assets/furnish/furnish_cyan_lounge_chair_1796498689396.jpg",
    panorama360Url: "/assets/furnish/furnish_cyan_lounge_chair_1796498689396.jpg",
    roomPackagePrice: 1560.0,
    packageDiscountPercent: 20,
    featured: true,
    hotspots: [
      {
        id: "hs-8",
        x: 48,
        y: 62,
        productId: "malik-chair",
        productName: "Malik Chair",
        price: 221.0,
        category: "chair",
      },
      {
        id: "hs-9",
        x: 75,
        y: 55,
        productId: "white-fabric-sofa",
        productName: "White Fabric Sofa",
        price: 112.0,
        category: "sofa",
      },
    ],
    specifications: {
      "Target Environment": "5-Star Hotel Suites & VIP Lounges",
      "Durability Standard": "CAL 133 Flame Retardant & Stain Repel",
      "Procurement Model": "Direct Factory Volume Supply",
    },
  },
];

// ============================================================================
// DEFAULT SUPPLIERS SEED
// ============================================================================
export const DEFAULT_SUPPLIERS: SupplierRecord[] = [
  {
    id: 1,
    supplierCode: "SUP-TIMBER-01",
    name: "Alps Timber & FSC Hardwoods Ltd",
    contactPerson: "Matthias Weber",
    email: "procurement@alpstimber.com",
    phone: "+41 22 819 4001",
    category: "timber",
    status: "ACTIVE",
    address: "Route de Montagne 14, Zurich, Switzerland",
    paymentTerms: "NET30",
    rating: 4.9,
    notes: "Primary supplier for kiln-dried European white oak, smoked walnut, and sustainable beech frames.",
    createdAt: "2024-01-15T08:00:00.000Z",
  },
  {
    id: 2,
    supplierCode: "SUP-FABRICS-02",
    name: "Bruges Heritage Weaving Mill",
    contactPerson: "Claire Van Der Bilt",
    email: "b2b@brugesweavers.be",
    phone: "+32 50 442 119",
    category: "fabrics",
    status: "ACTIVE",
    address: "Weverskaai 88, Bruges, Belgium",
    paymentTerms: "NET30",
    rating: 4.8,
    notes: "Oeko-Tex Standard 100 certified heavy linen, alpine bouclé, and performance velvet textiles.",
    createdAt: "2024-02-10T10:00:00.000Z",
  },
  {
    id: 3,
    supplierCode: "SUP-HARDWARE-03",
    name: "Vanguard Precision Architectural Hardware",
    contactPerson: "Johannes Lindqvist",
    email: "supply@vanguardhardware.de",
    phone: "+49 711 908 221",
    category: "hardware",
    status: "ACTIVE",
    address: "Industriestrasse 42, Stuttgart, Germany",
    paymentTerms: "NET15",
    rating: 5.0,
    notes: "Supplies soft-close damper mechanisms, 360-degree heavy pivot bearings, and brass fittings.",
    createdAt: "2024-03-01T09:30:00.000Z",
  },
  {
    id: 4,
    supplierCode: "SUP-METAL-04",
    name: "AeroForm Extrusions & Coating Works",
    contactPerson: "Dinesh Perera",
    email: "commercial@aeroformmetal.lk",
    phone: "+94 11 289 9120",
    category: "metal",
    status: "ACTIVE",
    address: "Biyagama Export Processing Zone, Sri Lanka",
    paymentTerms: "NET30",
    rating: 4.7,
    notes: "Thermally broken structural aluminium profiles and architectural Qualicoat powder finishes.",
    createdAt: "2024-03-20T11:15:00.000Z",
  },
];

// ============================================================================
// DEFAULT PURCHASE ORDERS SEED
// ============================================================================
export const DEFAULT_PURCHASE_ORDERS: PurchaseOrderRecord[] = [
  {
    id: 1,
    poNumber: "PO-2026-001",
    supplierId: 1,
    supplierName: "Alps Timber & FSC Hardwoods Ltd",
    linkedOrderId: null,
    status: "CONFIRMED",
    totalAmount: 14200.0,
    currency: "USD",
    expectedDeliveryDate: "2026-12-28T00:00:00.000Z",
    receivedAt: null,
    notes: "Quarterly stock replenishment: Kiln-dried FSC white oak planks and smoked walnut billets.",
    items: [
      { sku: "TIM-OAK-01", description: "FSC Certified White Oak Planks (50mm x 200mm)", quantity: 120, unitCost: 65.0, subtotal: 7800.0 },
      { sku: "TIM-WAL-02", description: "Smoked American Walnut Structural Slabs", quantity: 40, unitCost: 160.0, subtotal: 6400.0 },
    ],
    createdAt: "2026-12-01T09:00:00.000Z",
    updatedAt: "2026-12-02T14:30:00.000Z",
  },
  {
    id: 2,
    poNumber: "PO-2026-002",
    supplierId: 2,
    supplierName: "Bruges Heritage Weaving Mill",
    linkedOrderId: null,
    status: "SHIPPED",
    totalAmount: 8900.0,
    currency: "USD",
    expectedDeliveryDate: "2026-12-18T00:00:00.000Z",
    receivedAt: null,
    notes: "Custom batch: Belgian oatmeal flax linen rolls and cognac upholstery hides.",
    items: [
      { sku: "FAB-LIN-88", description: "Heavy Belgian Oatmeal Linen (50m rolls)", quantity: 15, unitCost: 320.0, subtotal: 4800.0 },
      { sku: "FAB-VEL-12", description: "Terracotta Velvet 80k Martindale (30m rolls)", quantity: 10, unitCost: 410.0, subtotal: 4100.0 },
    ],
    createdAt: "2026-11-28T11:00:00.000Z",
    updatedAt: "2026-12-04T16:00:00.000Z",
  },
];

// ============================================================================
// COMMERCE PRICING & PAYMENT CALCULATOR (Server-Side Authoritative)
// ============================================================================
export interface CheckoutCalculationInput {
  items: Array<{
    productId: string;
    productName: string;
    quantity: number;
    basePrice: number;
    selectedColor?: string;
    customization?: SelectedCustomization;
  }>;
  customerBusinessTier?: BusinessTier;
  tradeDiscountPercent?: number;
  paymentPlan: "FULL" | "ADVANCE_30" | "ADVANCE_50" | "TRADE_NET30";
  whiteGloveInstallation?: boolean;
}

export interface CheckoutCalculationResult {
  currency?: string;
  exchangeRateAtOrder?: number;
  amountPaid?: number;
  subtotal: number;
  customizationAdjustmentsTotal: number;
  tradeDiscountPercent: number;
  tradeDiscountAmount: number;
  installationFee: number;
  deliveryFee?: number;
  taxAmount: number;
  totalOrderAmount: number;
  depositPercent: number;
  depositRequired: number;
  balanceRemaining: number;
  estimatedLeadTimeDays: number;
}

export function calculateCheckoutOrder(
  input: CheckoutCalculationInput,
  optionsCatalog: CustomizationOption[] = DEFAULT_CUSTOMIZATION_OPTIONS
): CheckoutCalculationResult {
  const optionsMap = new Map(optionsCatalog.map((o) => [o.code, o]));

  let rawItemsSubtotal = 0;
  let customAdjustments = 0;
  let maxLeadTimeDays = 3;

  for (const item of input.items) {
    const qty = Math.max(1, Math.round(item.quantity || 1));
    rawItemsSubtotal += (item.basePrice || 0) * qty;

    if (item.customization) {
      const c = item.customization;
      const codesToCheck = [
        c.woodFinish,
        c.upholstery,
        c.metalAccent,
        c.dimensionsTier,
        c.hardwareTier,
      ].filter(Boolean) as string[];

      for (const code of codesToCheck) {
        const opt = optionsMap.get(code);
        if (opt) {
          customAdjustments += opt.priceAdjustment * qty;
          if (opt.leadTimeDaysAdjustment > 0) {
            maxLeadTimeDays = Math.max(maxLeadTimeDays, 3 + opt.leadTimeDaysAdjustment);
          }
        }
      }
    }
  }

  const subtotalBeforeDiscounts = rawItemsSubtotal + customAdjustments;

  // Trade discount calculation
  let appliedTradeDiscountPercent = 0;
  if (input.tradeDiscountPercent && input.tradeDiscountPercent > 0) {
    appliedTradeDiscountPercent = Math.min(35, Math.max(0, input.tradeDiscountPercent));
  } else if (input.customerBusinessTier) {
    switch (input.customerBusinessTier) {
      case "ARCHITECT":
      case "DESIGNER":
        appliedTradeDiscountPercent = 15;
        break;
      case "CONTRACTOR":
      case "HOTEL":
        appliedTradeDiscountPercent = 18;
        break;
      case "WHOLESALER":
        appliedTradeDiscountPercent = 22;
        break;
      case "CORPORATE":
        appliedTradeDiscountPercent = 10;
        break;
      default:
        appliedTradeDiscountPercent = 0;
    }
  }

  const tradeDiscountAmount = Math.round(
    ((subtotalBeforeDiscounts * appliedTradeDiscountPercent) / 100) * 100
  ) / 100;

  const discountedSubtotal = Math.max(0, subtotalBeforeDiscounts - tradeDiscountAmount);

  // White glove delivery and on-site assembly
  const installationFee = input.whiteGloveInstallation ? 85.0 : 0.0;

  // Sales tax / VAT (e.g. 0% for B2B tax-exempt or standard 5%)
  const taxRate = input.customerBusinessTier === "WHOLESALER" || input.customerBusinessTier === "HOTEL" ? 0.0 : 0.05;
  const taxAmount = Math.round(discountedSubtotal * taxRate * 100) / 100;

  const totalOrderAmount = Math.round((discountedSubtotal + installationFee + taxAmount) * 100) / 100;

  // Deposit requirements
  let depositPercent = 100;
  if (input.paymentPlan === "ADVANCE_30") {
    depositPercent = 30;
  } else if (input.paymentPlan === "ADVANCE_50") {
    depositPercent = 50;
  } else if (input.paymentPlan === "TRADE_NET30") {
    depositPercent = 0;
  }

  const depositRequired = Math.round(((totalOrderAmount * depositPercent) / 100) * 100) / 100;
  const balanceRemaining = Math.max(0, Math.round((totalOrderAmount - depositRequired) * 100) / 100);

  return {
    subtotal: Math.round(rawItemsSubtotal * 100) / 100,
    customizationAdjustmentsTotal: Math.round(customAdjustments * 100) / 100,
    tradeDiscountPercent: appliedTradeDiscountPercent,
    tradeDiscountAmount,
    installationFee,
    taxAmount,
    totalOrderAmount,
    depositPercent,
    depositRequired,
    balanceRemaining,
    estimatedLeadTimeDays: maxLeadTimeDays,
  };
}

export function formatCurrencyUsd(amount: number | string | undefined): string {
  const num = typeof amount === "number" ? amount : parseFloat(String(amount || 0));
  if (isNaN(num)) return "$0.00";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
}

// ============================================================================
// PHASE 041: ADVANCED SHOPPING CART & SAVED CARTS
// ============================================================================
export type CartItemType =
  | "REGULAR"
  | "CUSTOMIZED"
  | "ROOM_PACKAGE"
  | "SERVICE"
  | "PREORDER";

export interface CartItem {
  id: string;
  productId: string;
  productName: string;
  productImage?: string;
  itemType: CartItemType;
  quantity: number;
  unitPrice: number;
  originalPrice?: number;
  selectedColor?: string;
  customization?: SelectedCustomization;
  roomPackageSlug?: string;
  serviceDetails?: {
    serviceName: string;
    siteRequired?: boolean;
    scheduledDate?: string;
  };
  preorderDetails?: {
    expectedAvailabilityDate: string;
    requiredDepositPercent: number;
  };
  isPreorder?: boolean;
  substitutionSuggested?: {
    productId: string;
    productName: string;
    price: number;
    reason: string;
  };
  availableStock?: number;
  category?: string;
  addedAt: string;
}

export interface SavedCartRecord {
  id: string;
  userId?: number | null;
  sessionId?: string;
  title: string;
  items: CartItem[];
  subtotal: number;
  createdAt: string;
  updatedAt: string;
}

export function mergeGuestCartIntoUserCart(guestItems: CartItem[], userItems: CartItem[]): CartItem[] {
  const merged: CartItem[] = [...userItems];
  for (const guestItem of guestItems) {
    const existingIndex = merged.findIndex(
      (m) =>
        m.productId === guestItem.productId &&
        m.itemType === guestItem.itemType &&
        JSON.stringify(m.customization || {}) === JSON.stringify(guestItem.customization || {})
    );
    if (existingIndex >= 0) {
      merged[existingIndex].quantity += guestItem.quantity;
    } else {
      merged.push({ ...guestItem });
    }
  }
  return merged;
}

// ============================================================================
// PHASE 043: PROMOTIONS ENGINE
// ============================================================================
export type PromotionType =
  | "PERCENTAGE_DISCOUNT"
  | "FIXED_DISCOUNT"
  | "FREE_DELIVERY"
  | "QUANTITY_DISCOUNT"
  | "BUNDLE_DISCOUNT"
  | "CLEARANCE_DISCOUNT"
  | "FIRST_ORDER"
  | "SEASONAL"
  | "CUSTOMER_SPECIFIC"
  | "CATEGORY_DISCOUNT";

export interface Promotion {
  id: string;
  name: string;
  description: string;
  promotionType: string;
  discountValue: number;
  discountPercent?: number;
  minOrderAmount?: number;
  priority?: number;
  isActive: boolean;
  active?: boolean;
}

export interface PromotionRecord {
  id: string;
  title: string;
  code?: string;
  description: string;
  promoType: PromotionType;
  discountValue: number; // percentage or fixed USD
  minPurchaseAmount?: number;
  minQuantity?: number;
  eligibleCategoryIds?: string[];
  eligibleProductIds?: string[];
  eligibleBusinessTiers?: BusinessTier[];
  eligibleTiers?: BusinessTier[];
  targetUserIds?: number[];
  bundleProductIds?: string[];
  priority: number; // Higher numbers apply first
  allowStacking: boolean;
  isExclusive: boolean;
  startDate: string;
  endDate: string;
  isActive: boolean;
}

export const DEFAULT_PROMOTIONS: PromotionRecord[] = [
  {
    id: "PROMO-FIRST-10",
    title: "New Client Welcome Offer",
    code: "WELCOME10",
    description: "10% off your initial architectural furniture order.",
    promoType: "FIRST_ORDER",
    discountValue: 10,
    minPurchaseAmount: 100,
    priority: 10,
    allowStacking: false,
    isExclusive: false,
    startDate: "2026-01-01T00:00:00.000Z",
    endDate: "2027-12-31T23:59:59.000Z",
    isActive: true,
  },
  {
    id: "PROMO-BULK-15",
    title: "Commercial Volume Discount",
    description: "15% off orders of 5 or more units of dining or lounge seating.",
    promoType: "QUANTITY_DISCOUNT",
    discountValue: 15,
    minQuantity: 5,
    eligibleCategoryIds: ["chair", "table", "sofa"],
    priority: 8,
    allowStacking: true,
    isExclusive: false,
    startDate: "2026-01-01T00:00:00.000Z",
    endDate: "2027-12-31T23:59:59.000Z",
    isActive: true,
  },
  {
    id: "PROMO-FREESHIP-500",
    title: "Free Islandwide Freight Over $500",
    description: "Complimentary regional logistics and delivery on orders exceeding $500.",
    promoType: "FREE_DELIVERY",
    discountValue: 85,
    minPurchaseAmount: 500,
    priority: 5,
    allowStacking: true,
    isExclusive: false,
    startDate: "2026-01-01T00:00:00.000Z",
    endDate: "2027-12-31T23:59:59.000Z",
    isActive: true,
  },
  {
    id: "PROMO-SUITE-BUNDLE",
    title: "Signature Suite Bundle Privilege",
    description: "$120 off when purchasing any dining table along with 2 or more chairs.",
    promoType: "BUNDLE_DISCOUNT",
    discountValue: 120,
    bundleProductIds: ["luna-dining-table", "malik-chair"],
    priority: 7,
    allowStacking: false,
    isExclusive: false,
    startDate: "2026-01-01T00:00:00.000Z",
    endDate: "2027-12-31T23:59:59.000Z",
    isActive: true,
  },
];

// ============================================================================
// PHASE 044: COUPON MANAGEMENT
// ============================================================================
export interface CouponUsageRecord {
  userId: number | null;
  orderNumber: string;
  discountAmount: number;
  usedAt: string;
}

export interface Coupon {
  id?: string;
  code: string;
  description: string;
  discountType: "percentage" | "fixed" | "free_delivery";
  discountValue: number;
}

export interface CouponRecord {
  id: string;
  code: string;
  description: string;
  discountType: "PERCENTAGE" | "FIXED";
  discountValue: number;
  validFrom: string;
  validUntil: string;
  maxRedemptions: number;
  currentRedemptions: number;
  perUserLimit: number;
  minPurchaseAmount: number;
  eligibleCustomerTiers?: BusinessTier[];
  restrictedProductIds?: string[];
  isActive: boolean;
  usageHistory: CouponUsageRecord[];
}

export const DEFAULT_COUPONS: CouponRecord[] = [
  {
    id: "COUPON-INNO20",
    code: "INNO20",
    description: "Special 20% privilege code for registered architects and trade studios.",
    discountType: "PERCENTAGE",
    discountValue: 20,
    validFrom: "2026-01-01T00:00:00.000Z",
    validUntil: "2027-12-31T23:59:59.000Z",
    maxRedemptions: 100,
    currentRedemptions: 14,
    perUserLimit: 2,
    minPurchaseAmount: 250,
    eligibleCustomerTiers: ["ARCHITECT", "DESIGNER", "CONTRACTOR", "CORPORATE"],
    isActive: true,
    usageHistory: [
      {
        userId: 1,
        orderNumber: "ORD-2026-8801",
        discountAmount: 78.5,
        usedAt: "2026-11-20T10:15:00.000Z",
      },
    ],
  },
  {
    id: "COUPON-FABRIC50",
    code: "FABRIC50",
    description: "$50 flat discount on customized upholstery orders.",
    discountType: "FIXED",
    discountValue: 50,
    validFrom: "2026-01-01T00:00:00.000Z",
    validUntil: "2027-12-31T23:59:59.000Z",
    maxRedemptions: 250,
    currentRedemptions: 32,
    perUserLimit: 1,
    minPurchaseAmount: 300,
    isActive: true,
    usageHistory: [],
  },
  {
    id: "COUPON-FURNISH30",
    code: "FURNISH30",
    description: "30% off seasonal showroom orders over $100.",
    discountType: "PERCENTAGE",
    discountValue: 30,
    validFrom: "2026-01-01T00:00:00.000Z",
    validUntil: "2027-12-31T23:59:59.000Z",
    maxRedemptions: 500,
    currentRedemptions: 18,
    perUserLimit: 5,
    minPurchaseAmount: 100,
    isActive: true,
    usageHistory: [],
  },
  {
    id: "COUPON-FREESHIP",
    code: "FREESHIP",
    description: "Complimentary white-glove islandwide logistics and room delivery on orders over $150.",
    discountType: "FIXED",
    discountValue: 25,
    validFrom: "2026-01-01T00:00:00.000Z",
    validUntil: "2027-12-31T23:59:59.000Z",
    maxRedemptions: 500,
    currentRedemptions: 21,
    perUserLimit: 3,
    minPurchaseAmount: 150,
    isActive: true,
    usageHistory: [],
  },
  {
    id: "COUPON-SUITE120",
    code: "SUITE120",
    description: "$120 flat discount when ordering complete dining or living room ensemble suites.",
    discountType: "FIXED",
    discountValue: 120,
    validFrom: "2026-01-01T00:00:00.000Z",
    validUntil: "2027-12-31T23:59:59.000Z",
    maxRedemptions: 200,
    currentRedemptions: 9,
    perUserLimit: 2,
    minPurchaseAmount: 400,
    isActive: true,
    usageHistory: [],
  },
  {
    id: "COUPON-WELCOME10",
    code: "WELCOME10",
    description: "10% privilege discount on first order for registered client accounts.",
    discountType: "PERCENTAGE",
    discountValue: 10,
    validFrom: "2026-01-01T00:00:00.000Z",
    validUntil: "2027-12-31T23:59:59.000Z",
    maxRedemptions: 1000,
    currentRedemptions: 43,
    perUserLimit: 1,
    minPurchaseAmount: 50,
    isActive: true,
    usageHistory: [],
  },
];

export function validateAndApplyCoupon(
  coupon: CouponRecord,
  cartSubtotal: number,
  userId: number | null,
  userTier: BusinessTier = "REGULAR"
): { valid: boolean; error?: string; discountAmount: number } {
  if (!coupon.isActive) {
    return { valid: false, error: "This coupon is currently inactive.", discountAmount: 0 };
  }
  const now = new Date();
  if (now < new Date(coupon.validFrom) || now > new Date(coupon.validUntil)) {
    return { valid: false, error: "This coupon code has expired or is not yet valid.", discountAmount: 0 };
  }
  if (coupon.currentRedemptions >= coupon.maxRedemptions) {
    return { valid: false, error: "This coupon code has reached its maximum global redemptions.", discountAmount: 0 };
  }
  if (cartSubtotal < coupon.minPurchaseAmount) {
    return {
      valid: false,
      error: `Minimum order amount of ${formatCurrencyUsd(coupon.minPurchaseAmount)} required to apply this coupon.`,
      discountAmount: 0,
    };
  }
  if (coupon.eligibleCustomerTiers && coupon.eligibleCustomerTiers.length > 0) {
    if (!coupon.eligibleCustomerTiers.includes(userTier)) {
      return {
        valid: false,
        error: `This coupon is exclusively reserved for ${coupon.eligibleCustomerTiers.join(", ")} client accounts.`,
        discountAmount: 0,
      };
    }
  }
  if (userId) {
    const userUses = coupon.usageHistory.filter((u) => u.userId === userId).length;
    if (userUses >= coupon.perUserLimit) {
      return { valid: false, error: `You have reached the redemption limit (${coupon.perUserLimit}) for this coupon.`, discountAmount: 0 };
    }
  }

  let discount = 0;
  if (coupon.discountType === "PERCENTAGE") {
    discount = Math.round(((cartSubtotal * coupon.discountValue) / 100) * 100) / 100;
  } else {
    discount = Math.min(cartSubtotal, coupon.discountValue);
  }

  return { valid: true, discountAmount: discount };
}

// ============================================================================
// PHASE 042: CHECKOUT ENGINE & COMPREHENSIVE VALIDATION
// ============================================================================
export interface DeliveryAddressInput {
  street: string;
  city: string;
  stateOrProvince: string;
  postalCode: string;
  country: string;
  deliveryZone: "COLOMBO_METRO" | "GREATER_WESTERN" | "ISLANDWIDE" | "INTERNATIONAL";
  specialAccessInstructions?: string;
}

export interface CheckoutCustomerInput {
  name: string;
  email: string;
  phone: string;
  businessTier?: BusinessTier;
  companyName?: string;
  taxRegistrationNumber?: string;
}

export interface CheckoutValidationInput {
  items: CartItem[];
  shippingAddress: DeliveryAddressInput;
  customer: CheckoutCustomerInput;
  acceptedTerms: boolean;
  termsVersion: string;
  promotionsApplied?: string[];
  couponCode?: string;
  paymentPlan: "FULL" | "ADVANCE_30" | "ADVANCE_50" | "TRADE_NET30";
  paymentMethod: "CARD_ONLINE" | "BANK_TRANSFER" | "INSTALLMENTS" | "TRADE_CREDIT";
  whiteGloveInstallation?: boolean;
}

export interface CheckoutValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
  pricing: CheckoutCalculationResult;
  freeDeliveryApplied: boolean;
  couponDiscountApplied: number;
  deliveryFee: number;
  termsAcceptedAt?: string;
  substitutionsRecommended: Array<{
    originalProductId: string;
    suggestedProductId: string;
    suggestedName: string;
    price: number;
    reason: string;
  }>;
}

export function validateCheckoutPayload(
  input: CheckoutValidationInput,
  activeCoupons: CouponRecord[] = DEFAULT_COUPONS,
  activePromotions: PromotionRecord[] = DEFAULT_PROMOTIONS
): CheckoutValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const substitutionsRecommended: CheckoutValidationResult["substitutionsRecommended"] = [];

  if (!input.items || input.items.length === 0) {
    errors.push("Shopping cart is empty. Please add products or custom furniture before checkout.");
  }

  // Validate quantities and mock stock
  for (const item of input.items) {
    if (!item.quantity || item.quantity <= 0) {
      errors.push(`Invalid quantity (${item.quantity}) for product "${item.productName}".`);
    }
    if (item.quantity > 50 && input.customer.businessTier !== "WHOLESALER") {
      warnings.push(`Volume order of ${item.quantity} units for "${item.productName}" may require extended fabrication lead time.`);
    }
    // Made to order / preorders check
    if (item.itemType === "PREORDER" && !item.preorderDetails?.expectedAvailabilityDate) {
      errors.push(`Preorder item "${item.productName}" lacks a valid availability delivery date.`);
    }
  }

  // Delivery location validation
  if (!input.shippingAddress?.street?.trim()) {
    errors.push("Delivery street address is required.");
  }
  if (!input.shippingAddress?.city?.trim()) {
    errors.push("Delivery city/suburb is required.");
  }
  if (!input.shippingAddress?.postalCode?.trim()) {
    errors.push("Postal / ZIP code is required.");
  }

  // Customer acceptance of terms (MANDATORY)
  if (!input.acceptedTerms) {
    errors.push("You must accept the Innovista Fabriconix Terms of Sale and Custom Fabrication Agreement.");
  }

  // Payment eligibility
  if (input.paymentMethod === "TRADE_CREDIT") {
    const eligibleTiers: BusinessTier[] = ["ARCHITECT", "DESIGNER", "CONTRACTOR", "HOTEL", "WHOLESALER"];
    if (!input.customer.businessTier || !eligibleTiers.includes(input.customer.businessTier)) {
      errors.push("Trade Credit (Net 30) is restricted to verified commercial trade accounts. Please select Card or Bank Transfer.");
    }
  }

  // Coupon evaluation
  let couponDiscount = 0;
  if (input.couponCode?.trim()) {
    const couponMatch = activeCoupons.find((c) => c.code.toUpperCase() === input.couponCode?.trim().toUpperCase());
    if (!couponMatch) {
      errors.push(`Coupon code "${input.couponCode}" is invalid.`);
    } else {
      const rawSubtotal = input.items.reduce((acc, it) => acc + (it.unitPrice || 0) * it.quantity, 0);
      const res = validateAndApplyCoupon(couponMatch, rawSubtotal, null, input.customer.businessTier || "REGULAR");
      if (!res.valid) {
        errors.push(res.error || "Coupon could not be applied.");
      } else {
        couponDiscount = res.discountAmount;
      }
    }
  }

  // Delivery fee by zone
  let deliveryFee = 35.0;
  if (input.shippingAddress.deliveryZone === "COLOMBO_METRO") deliveryFee = 25.0;
  else if (input.shippingAddress.deliveryZone === "GREATER_WESTERN") deliveryFee = 45.0;
  else if (input.shippingAddress.deliveryZone === "ISLANDWIDE") deliveryFee = 65.0;
  else if (input.shippingAddress.deliveryZone === "INTERNATIONAL") deliveryFee = 180.0;

  // Promotions evaluation
  let freeDeliveryApplied = false;
  const rawSubtotal = input.items.reduce((acc, it) => acc + (it.unitPrice || 0) * it.quantity, 0);
  const freeShipPromo = activePromotions.find((p) => p.promoType === "FREE_DELIVERY" && p.isActive);
  if (freeShipPromo && rawSubtotal >= (freeShipPromo.minPurchaseAmount || 500)) {
    freeDeliveryApplied = true;
    deliveryFee = 0.0;
  }

  // Base calculation
  const calc = calculateCheckoutOrder({
    items: input.items.map((it) => ({
      productId: it.productId,
      productName: it.productName,
      quantity: it.quantity,
      basePrice: it.unitPrice,
      selectedColor: it.selectedColor,
      customization: it.customization,
    })),
    customerBusinessTier: input.customer.businessTier || "REGULAR",
    paymentPlan: input.paymentPlan,
    whiteGloveInstallation: input.whiteGloveInstallation,
  });

  // Adjust for coupon
  const finalTotal = Math.max(0, Math.round((calc.totalOrderAmount + deliveryFee - couponDiscount) * 100) / 100);
  const depositReq = Math.round(((finalTotal * calc.depositPercent) / 100) * 100) / 100;
  const balanceRem = Math.max(0, Math.round((finalTotal - depositReq) * 100) / 100);

  const finalCalc: CheckoutCalculationResult = {
    ...calc,
    totalOrderAmount: finalTotal,
    depositRequired: depositReq,
    balanceRemaining: balanceRem,
  };

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    pricing: finalCalc,
    freeDeliveryApplied,
    couponDiscountApplied: couponDiscount,
    deliveryFee,
    termsAcceptedAt: input.acceptedTerms ? new Date().toISOString() : undefined,
    substitutionsRecommended,
  };
}

// ============================================================================
// PHASE 045: NEGOTIATED PRODUCT OFFERS
// ============================================================================
export interface NegotiatedOfferRecord {
  id: string;
  offerNumber: string;
  productId: string;
  productName: string;
  catalogPrice: number;
  customerOfferedPrice: number;
  quantity: number;
  customerUserId?: number | null;
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  minimumMarginFloor: number; // Lowest price acceptable
  counterOfferedPrice?: number | null;
  status: "PENDING_REVIEW" | "ACCEPTED" | "COUNTER_OFFERED" | "REJECTED" | "EXPIRED" | "CONVERTED_TO_ORDER";
  adminNotes?: string;
  requiresSeniorApproval: boolean;
  expiresAt: string;
  createdAt: string;
  updatedAt: string;
}

export function evaluateProductOffer(
  catalogPrice: number,
  offeredPrice: number,
  costFloor: number
): {
  autoAccept: boolean;
  counterPrice?: number;
  autoReject: boolean;
  requiresSeniorApproval: boolean;
  reason: string;
} {
  const discountDelta = catalogPrice - offeredPrice;
  const discountPercent = Math.round(((discountDelta) / catalogPrice) * 100);

  if (offeredPrice < costFloor) {
    return {
      autoAccept: false,
      autoReject: true,
      requiresSeniorApproval: false,
      reason: `Offered price of ${formatCurrencyUsd(offeredPrice)} is below strict production margin baseline.`,
    };
  }

  // If discount is <= 5%, automatic acceptance
  if (discountPercent <= 5) {
    return {
      autoAccept: true,
      autoReject: false,
      requiresSeniorApproval: false,
      reason: "Within instant-approval margin threshold (<= 5% discount).",
    };
  }

  // If discount is <= 15%, suggest a balanced counteroffer
  if (discountPercent <= 18) {
    const counter = Math.round((offeredPrice + (catalogPrice - offeredPrice) * 0.45) * 100) / 100;
    return {
      autoAccept: false,
      autoReject: false,
      counterPrice: counter,
      requiresSeniorApproval: discountDelta > 500,
      reason: "Proposed counter-offer within commercial negotiation limits.",
    };
  }

  return {
    autoAccept: false,
    autoReject: false,
    requiresSeniorApproval: true,
    reason: `Deep discount request (${discountPercent}%) flagged for Senior Director review.`,
  };
}

export const DEFAULT_OFFERS: NegotiatedOfferRecord[] = [
  {
    id: "OFF-2026-001",
    offerNumber: "OFF-2026-001",
    productId: "luna-dining-table",
    productName: "Luna Fluted Pedestal Table",
    catalogPrice: 245.0,
    customerOfferedPrice: 215.0,
    quantity: 4,
    customerUserId: 1,
    customerName: "Suren Abeywickrama",
    customerEmail: "suren@apexdesign.lk",
    customerPhone: "+94 77 123 4567",
    minimumMarginFloor: 180.0,
    counterOfferedPrice: 225.0,
    status: "COUNTER_OFFERED",
    adminNotes: "Counter-proposed $225 for batch of 4 units including free surface sealant.",
    requiresSeniorApproval: false,
    expiresAt: new Date(Date.now() + 36 * 3600_000).toISOString(),
    createdAt: new Date(Date.now() - 12 * 3600_000).toISOString(),
    updatedAt: new Date(Date.now() - 4 * 3600_000).toISOString(),
  },
];

// ============================================================================
// PHASE 046: CONTROLLED BIDDING & AUCTION ENGINE
// ============================================================================
export interface AuctionBidRecord {
  bidId: string;
  userId: number;
  bidderMaskedName: string;
  bidAmount: number;
  bidTime: string;
}

export interface AuctionItemRecord {
  id: string;
  auctionCode: string;
  productId: string;
  productName: string;
  productImage: string;
  conditionDescription: string;
  startingBid: number;
  reservePrice: number;
  currentLeadingBid: number;
  minimumBidIncrement: number;
  totalBidsCount: number;
  leadingBidderId?: number | null;
  leadingBidderName?: string | null;
  openingTime: string;
  closingTime: string;
  status: "UPCOMING" | "LIVE" | "CLOSED" | "WINNER_APPROVED" | "UNSOLD";
  publishedConditions: {
    buyersPremiumPercent: number;
    inspectionPeriodDays: number;
    asIsClause: string;
    depositRequiredOnWinPercent: number;
  };
  reviewNotes?: string;
  bidHistory: AuctionBidRecord[];
}

export const DEFAULT_AUCTIONS: AuctionItemRecord[] = [
  {
    id: "AUC-2026-01",
    auctionCode: "AUC-CLEAR-01",
    productId: "malik-chair",
    productName: "Malik Sculptural Lounge Chair (Showroom Display Sample)",
    productImage: "/assets/furnish/furnish_cyan_lounge_chair_1796498689396.jpg",
    conditionDescription: "Showroom floor model in pristine Belgian linen oatmeal. Zero structural flaws.",
    startingBid: 95.0,
    reservePrice: 150.0,
    currentLeadingBid: 165.0,
    minimumBidIncrement: 10.0,
    totalBidsCount: 6,
    leadingBidderId: 2,
    leadingBidderName: "K. Fernando (Arch.)",
    openingTime: new Date(Date.now() - 48 * 3600_000).toISOString(),
    closingTime: new Date(Date.now() + 48 * 3600_000).toISOString(),
    status: "LIVE",
    publishedConditions: {
      buyersPremiumPercent: 5,
      inspectionPeriodDays: 3,
      asIsClause: "Sold as inspected from Colombo Design Experience Centre with full warranty intact.",
      depositRequiredOnWinPercent: 50,
    },
    bidHistory: [
      { bidId: "b-1", userId: 3, bidderMaskedName: "R*** P.", bidAmount: 110.0, bidTime: new Date(Date.now() - 36 * 3600_000).toISOString() },
      { bidId: "b-2", userId: 4, bidderMaskedName: "D*** M.", bidAmount: 135.0, bidTime: new Date(Date.now() - 24 * 3600_000).toISOString() },
      { bidId: "b-3", userId: 2, bidderMaskedName: "K. Fernando (Arch.)", bidAmount: 165.0, bidTime: new Date(Date.now() - 6 * 3600_000).toISOString() },
    ],
  },
];

export function placeAuctionBid(
  auction: AuctionItemRecord,
  userId: number,
  bidderName: string,
  bidAmount: number
): { success: boolean; error?: string; updatedAuction?: AuctionItemRecord } {
  const now = new Date();
  if (now < new Date(auction.openingTime)) {
    return { success: false, error: "This auction has not opened for bidding yet." };
  }
  if (now > new Date(auction.closingTime) || auction.status !== "LIVE") {
    return { success: false, error: "This auction is closed." };
  }

  const minRequired = auction.currentLeadingBid > 0
    ? auction.currentLeadingBid + auction.minimumBidIncrement
    : auction.startingBid;

  if (bidAmount < minRequired) {
    return {
      success: false,
      error: `Bid must be at least ${formatCurrencyUsd(minRequired)} (increment of ${formatCurrencyUsd(auction.minimumBidIncrement)}).`,
    };
  }

  const masked = bidderName.slice(0, 1) + "*** " + bidderName.split(" ").slice(1).join(" ");
  const newBid: AuctionBidRecord = {
    bidId: `bid-${Date.now()}`,
    userId,
    bidderMaskedName: masked.trim() || "Verified Bidder",
    bidAmount,
    bidTime: new Date().toISOString(),
  };

  const updated: AuctionItemRecord = {
    ...auction,
    currentLeadingBid: bidAmount,
    leadingBidderId: userId,
    leadingBidderName: bidderName,
    totalBidsCount: (auction.totalBidsCount || 0) + 1,
    bidHistory: [newBid, ...(auction.bidHistory || [])],
  };

  return { success: true, updatedAuction: updated };
}

// ============================================================================
// PHASE 047: ADVERTISEMENT MANAGEMENT
// ============================================================================
export type AdPlacement =
  | "HOMEPAGE_BANNER"
  | "CATEGORY_BANNER"
  | "PRODUCT_RIBBON"
  | "ANNOUNCEMENT_BAR"
  | "PROMOTIONAL_SLIDER"
  | "PRODUCT_CARD"
  | "FLOATING_AD"
  | "SPONSORED_COLLECTION"
  | "INTERIOR_GALLERY_AD";

export interface AdRecord {
  id: string;
  title: string;
  campaignId?: string;
  placement: AdPlacement;
  headline: string;
  subheadline?: string;
  ctaText: string;
  ctaUrl: string;
  mediaUrl: string;
  mediaType: "IMAGE" | "VIDEO";
  backgroundColor?: string;
  textColor?: string;
  isActive: boolean;
  startAt: string;
  endAt: string;
  impressions: number;
  clicks: number;
  conversions: number;
  priority: number;
}

export const DEFAULT_ADS: AdRecord[] = [
  {
    id: "AD-HERO-01",
    title: "Signature Architectural Aluminium Pavilion",
    placement: "HOMEPAGE_BANNER",
    headline: "Precision Engineered Facades & Louvers",
    subheadline: "Direct factory fabrication with Swiss anodizing standards",
    ctaText: "Explore Architectural Collection",
    ctaUrl: "/#/Products",
    mediaUrl: "/assets/products/hero-showroom.jpg",
    mediaType: "IMAGE",
    backgroundColor: "#22577a",
    textColor: "#ffffff",
    isActive: true,
    startAt: "2026-01-01T00:00:00.000Z",
    endAt: "2027-12-31T23:59:59.000Z",
    impressions: 4210,
    clicks: 382,
    conversions: 28,
    priority: 10,
  },
  {
    id: "AD-BAR-01",
    title: "Trade Studio Welcome Privilege Bar",
    placement: "ANNOUNCEMENT_BAR",
    headline: "Trade Partners: Enjoy up to 22% B2B margin privilege on volume fabrication orders.",
    ctaText: "Apply for Trade Portal",
    ctaUrl: "/#/CustomerManager",
    mediaUrl: "",
    mediaType: "IMAGE",
    backgroundColor: "#0d9488",
    textColor: "#ffffff",
    isActive: true,
    startAt: "2026-01-01T00:00:00.000Z",
    endAt: "2027-12-31T23:59:59.000Z",
    impressions: 8940,
    clicks: 745,
    conversions: 64,
    priority: 9,
  },
  {
    id: "AD-RIBBON-01",
    title: "Clearance Vignette Float",
    placement: "PRODUCT_RIBBON",
    headline: "Seasonal Architectural Vignette Samples on Live Auction",
    ctaText: "Bid Now",
    ctaUrl: "/#/Products",
    mediaUrl: "/assets/furnish/furnish_irul_chair_1796498690100.jpg",
    mediaType: "IMAGE",
    backgroundColor: "#e60000",
    textColor: "#ffffff",
    isActive: true,
    startAt: "2026-01-01T00:00:00.000Z",
    endAt: "2027-12-31T23:59:59.000Z",
    impressions: 1250,
    clicks: 98,
    conversions: 12,
    priority: 8,
  },
];

// ============================================================================
// PHASE 048: INTERACTIVE POPUP MANAGEMENT (CHECKOUT SUPPRESSION RULE)
// ============================================================================
export interface PopupRecord {
  id: string;
  title: string;
  headline: string;
  bodyText: string;
  imageUrl?: string;
  displayLocation: "ALL_PAGES" | "HOMEPAGE_ONLY" | "CATALOG_ONLY" | "INTERIOR_SHOWROOM";
  triggerTiming: "ON_LOAD_3S" | "SCROLL_50" | "EXIT_INTENT" | "DELAY_10S";
  customerSegment: "ALL" | "FIRST_TIME_VISITOR" | "RETURNING_CUSTOMER" | "TRADE_PRO";
  frequency: "ONCE_PER_SESSION" | "ONCE_PER_DAY" | "EVERY_PAGE";
  dismissalBehavior: "DISMISS_7D" | "SNOOZE_24H" | "ALWAYS_ALLOW";
  promotionCode?: string;
  actionUrl?: string;
  actionButtonText: string;
  expiresAt: string;
  isActive: boolean;
  // CRITICAL RULE: Popups must NEVER obstruct checkout, payment, or order carts
  isCheckoutSuppressed: true;
  impressionsCount: number;
  dismissalsCount: number;
  clicksCount: number;
}

export const DEFAULT_POPUPS: PopupRecord[] = [
  {
    id: "POPUP-WELCOME-01",
    title: "Architectural Consultation Privilege",
    headline: "Book a Complimentary 3D Facade & Glazing Consultation",
    bodyText: "Connect with our Senior Structural Architects for a bespoke BIM walkthrough and material schedule review.",
    imageUrl: "/assets/products/hero-showroom.jpg",
    displayLocation: "HOMEPAGE_ONLY",
    triggerTiming: "DELAY_10S",
    customerSegment: "FIRST_TIME_VISITOR",
    frequency: "ONCE_PER_SESSION",
    dismissalBehavior: "DISMISS_7D",
    promotionCode: "CONSULT2026",
    actionUrl: "/#/Contact",
    actionButtonText: "Schedule Consultation",
    expiresAt: "2027-12-31T23:59:59.000Z",
    isActive: true,
    isCheckoutSuppressed: true,
    impressionsCount: 2340,
    dismissalsCount: 1890,
    clicksCount: 310,
  },
];

// ============================================================================
// PHASE 049: CAMPAIGN MANAGEMENT
// ============================================================================
export interface MarketingCampaignRecord {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  heroBannerUrl: string;
  description: string;
  targetSegment: string;
  promotionalProductIds: string[];
  discountBadgeText?: string;
  /** Hex highlight color automatically applied to all linked promotional products on storefront cards. */
  highlightColor?: string;
  trackingParameters: {
    utmSource: string;
    utmMedium: string;
    utmCampaign: string;
  };
  inquiriesCount: number;
  ordersCount: number;
  conversions?: number;
  totalRevenue: number;
  budget: number;
  startDate: string;
  endDate: string;
  status: "DRAFT" | "ACTIVE" | "PAUSED" | "COMPLETED";
}

export const CAMPAIGN_HIGHLIGHT_COLOR_PRESETS: Array<{ label: string; hex: string }> = [
  { label: "Ocean Teal", hex: "#0d9488" },
  { label: "Crimson Rose", hex: "#e11d48" },
  { label: "Warm Amber", hex: "#d97706" },
  { label: "Royal Violet", hex: "#7c3aed" },
  { label: "Cobalt Blue", hex: "#2563eb" },
  { label: "Emerald Leaf", hex: "#059669" },
  { label: "Sunset Coral", hex: "#ea580c" },
  { label: "Obsidian Gold", hex: "#b45309" },
];

export interface ResolvedPromoHighlight {
  active: boolean;
  source: "campaign" | "manual";
  color: string;
  label: string;
  campaignId?: string;
  campaignName?: string;
}

export function normalizeHexColor(hex?: string, fallback = "#0d9488"): string {
  const clean = String(hex || "").trim();
  if (/^#[0-9a-fA-F]{6}$/.test(clean)) return clean;
  if (/^#[0-9a-fA-F]{3}$/.test(clean)) {
    const r = clean[1];
    const g = clean[2];
    const b = clean[3];
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  return fallback;
}

export function hexToRgba(hex: string, alpha: number): string {
  const clean = normalizeHexColor(hex);
  const r = parseInt(clean.slice(1, 3), 16);
  const g = parseInt(clean.slice(3, 5), 16);
  const b = parseInt(clean.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha))})`;
}

export function getContrastTextColor(hex: string): "#ffffff" | "#0f172a" {
  const clean = normalizeHexColor(hex);
  const r = parseInt(clean.slice(1, 3), 16);
  const g = parseInt(clean.slice(3, 5), 16);
  const b = parseInt(clean.slice(5, 7), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.62 ? "#0f172a" : "#ffffff";
}

/**
 * Resolves whether a product should be visually highlighted as a promotional item.
 * Priority:
 *  1) Active MarketingCampaignRecord linked to this product ID (uses campaign highlightColor).
 *  2) Manual per-product highlight (isPromotionalHighlight + promoHighlightColor).
 */
export function resolveProductPromoHighlight(
  productId: string,
  productMeta?: {
    isPromotionalHighlight?: boolean;
    promoHighlightColor?: string;
    promoHighlightLabel?: string;
  } | null,
  campaigns: MarketingCampaignRecord[] = []
): ResolvedPromoHighlight | null {
  const cleanId = String(productId || "").trim().toLowerCase();
  if (cleanId && Array.isArray(campaigns)) {
    const matchedCampaign = campaigns.find(
      (c) =>
        c.status === "ACTIVE" &&
        Array.isArray(c.promotionalProductIds) &&
        c.promotionalProductIds.some((pid) => String(pid).trim().toLowerCase() === cleanId)
    );
    if (matchedCampaign) {
      return {
        active: true,
        source: "campaign",
        color: normalizeHexColor(matchedCampaign.highlightColor, "#0d9488"),
        label: matchedCampaign.discountBadgeText?.trim() || matchedCampaign.name,
        campaignId: matchedCampaign.id,
        campaignName: matchedCampaign.name,
      };
    }
  }

  if (productMeta?.isPromotionalHighlight) {
    return {
      active: true,
      source: "manual",
      color: normalizeHexColor(productMeta.promoHighlightColor, "#d97706"),
      label: productMeta.promoHighlightLabel?.trim() || "Promotional Highlight",
    };
  }

  return null;
}

export const DEFAULT_CAMPAIGNS: MarketingCampaignRecord[] = [
  {
    id: "CAMP-LOUNGE-2026",
    slug: "signature-lounge-chairs-event",
    name: "Signature Lounge Chairs Showcase",
    tagline: "Ergonomic Sculpted Chairs with Seasonal Showroom Privileges",
    heroBannerUrl: "/assets/furnish/furnish_irul_chair_1796498690100.jpg",
    description: "Curated designer swivel and bouclé chairs with complimentary room-of-choice delivery.",
    targetSegment: "Residential Living & Executive Lounge Buyers",
    promotionalProductIds: ["irul-chair", "malik-chair"],
    discountBadgeText: "Lounge Event · Up to 25% Off",
    highlightColor: "#0d9488",
    trackingParameters: {
      utmSource: "showroom",
      utmMedium: "featured",
      utmCampaign: "lounge-chairs-2026",
    },
    inquiriesCount: 84,
    ordersCount: 19,
    totalRevenue: 34500.0,
    budget: 4500.0,
    startDate: "2026-05-01T00:00:00.000Z",
    endDate: "2026-12-31T23:59:59.000Z",
    status: "ACTIVE",
  },
  {
    id: "CAMP-SOFA-FEST",
    slug: "living-sofa-festival",
    name: "Living Room Sofa Festival",
    tagline: "Limited-Time Highlight Offers on Signature Fabric & Minimalist Sofas",
    heroBannerUrl: "/assets/furnish/hero_furnish_teal_sofa_1796498688500.jpg",
    description: "Handcrafted deep-seat linen and minimalist sofas featured in our seasonal promotional highlight.",
    targetSegment: "All Customers & Interior Designers",
    promotionalProductIds: ["super-sale-sofa", "white-fabric-sofa"],
    discountBadgeText: "Sofa Festival · Save 30%",
    highlightColor: "#e11d48",
    trackingParameters: {
      utmSource: "showroom",
      utmMedium: "campaign",
      utmCampaign: "sofa-festival-2026",
    },
    inquiriesCount: 62,
    ordersCount: 14,
    totalRevenue: 28900.0,
    budget: 3800.0,
    startDate: "2026-06-01T00:00:00.000Z",
    endDate: "2026-12-31T23:59:59.000Z",
    status: "ACTIVE",
  },
];

// ============================================================================
// PHASE 050: SEO & CONTENT GUIDES (STYLE, MATERIAL, MAINTENANCE)
// ============================================================================
export interface ContentGuideItem {
  id: string;
  slug: string;
  guideType: "STYLE_GUIDE" | "MATERIAL_GUIDE" | "BUYING_GUIDE" | "MAINTENANCE_ARTICLE";
  title: string;
  subtitle: string;
  heroImage: string;
  author: string;
  readTimeMinutes: number;
  tags: string[];
  canonicalUrl: string;
  metaDescription: string;
  sections: Array<{
    heading: string;
    content: string;
    keyPoints?: string[];
    imageUrl?: string;
  }>;
  linkedProductIds?: string[];
  updatedAt: string;
}

export const DEFAULT_CONTENT_GUIDES: ContentGuideItem[] = [
  {
    id: "GUIDE-MAT-01",
    slug: "thermally-broken-aluminium-glazing-guide",
    guideType: "MATERIAL_GUIDE",
    title: "Architectural Guide: Thermally-Broken Aluminium Systems",
    subtitle: "Eliminating condensation, optimizing acoustic isolation, and maximizing thermal U-values.",
    heroImage: "/assets/products/window.jpg",
    author: "Eng. R. Wickramasinghe (Structural Glazing Lead)",
    readTimeMinutes: 6,
    tags: ["Glazing", "Aluminium", "Acoustics", "Sustainability"],
    canonicalUrl: "https://www.innovistafabriconix.lk/guides/thermally-broken-aluminium-glazing-guide",
    metaDescription: "Comprehensive architectural guide to specifying thermally broken aluminium window and door systems in tropical and coastal climates.",
    sections: [
      {
        heading: "1. The Physics of Thermal Bridging",
        content: "Aluminium is renowned for exceptional structural strength and tensile rigidity, yet possesses high thermal conductivity. A thermal barrier—specifically extruded polyamide 6.6 reinforced with 25% glass fibre—mechanically isolates inner and outer profile chambers.",
        keyPoints: [
          "Reduces heat transfer coefficients (U-value down to 1.4 W/m²K)",
          "Prevents interior condensation and surface moisture accumulation",
          "Accommodates high thermal expansion coefficients in tropical sunlight",
        ],
      },
      {
        heading: "2. Coastal Anodizing vs. Fluoropolymer Powder Coating",
        content: "For marine and beachfront developments within 3km of breaking waves, Qualicoat Class 2 architectural powder coats or 25-micron architectural anodizing offer unparalleled corrosion defense against salt aerosol attack.",
        keyPoints: [
          "AAMA 2605 compliant finishes tested to 4,000+ hours salt spray",
          "UV-resistant inorganic pigments that resist chalking and color fade",
        ],
      },
    ],
    updatedAt: "2026-11-20T10:00:00.000Z",
  },
  {
    id: "GUIDE-BUY-02",
    slug: "bespoke-furniture-dimension-and-ergonomics-checklist",
    guideType: "BUYING_GUIDE",
    title: "Bespoke Furniture Dimension & Ergonomics Checklist",
    subtitle: "Precision clearance rules, doorway ingress planning, and seating pitch guidelines.",
    heroImage: "/assets/furnish/furnish_interior_vignette_1796498690440.jpg",
    author: "Elena Rostova (Lead Spatial Architect)",
    readTimeMinutes: 5,
    tags: ["Ergonomics", "Custom Furniture", "Space Planning"],
    canonicalUrl: "https://www.innovistafabriconix.lk/guides/bespoke-furniture-dimension-and-ergonomics-checklist",
    metaDescription: "Essential spatial clearance calculations and ingress checklists for architects specifying custom tables, sofas, and lounge suites.",
    sections: [
      {
        heading: "Clearance Zones Around Dining Tables",
        content: "A minimum of 90cm (36 inches) perimeter clearance from table edge to perimeter walls or casework is mandatory for chair push-back and server traversal. For commercial hospitality venues, widen to 120cm.",
      },
    ],
    updatedAt: "2026-11-15T09:00:00.000Z",
  },
];

// ============================================================================
// STAGE F — PHASE 051: ORDER MANAGEMENT ENGINE
// ============================================================================
export type OrderType =
  | "READY_STOCK"
  | "CUSTOMIZED_FURNITURE"
  | "ADVANCE_ORDER"
  | "CORPORATE_PROJECT"
  | "BULK_PURCHASE"
  | "SERVICE_ONLY";

export type OrderStatus =
  | "DRAFT"
  | "PENDING_PAYMENT"
  | "ADVANCE_PAID"
  | "IN_PRODUCTION"
  | "QUALITY_INSPECTION"
  | "READY_FOR_DISPATCH"
  | "DISPATCHED"
  | "DELIVERED"
  | "COMPLETED"
  | "CANCELLED"
  | "REFUNDED";

export interface OrderItemRecord {
  id: string;
  productId: string;
  productName: string;
  itemType: CartItemType;
  quantity: number;
  unitPrice: number;
  subtotal: number;
  customization?: SelectedCustomization;
  productionStatus?: "NOT_STARTED" | "FABRICATION" | "FINISHING" | "INSPECTION_PASSED";
}

export interface OrderDocumentRecord {
  docId: string;
  docType: "PROFORMA" | "COMMERCIAL_INVOICE" | "ADVANCE_RECEIPT" | "DELIVERY_NOTE" | "QUALITY_CERT";
  docNumber: string;
  fileUrl: string;
  issuedAt: string;
  version: number;
}

export interface OrderNoteRecord {
  noteId: string;
  authorName: string;
  authorRole: string;
  text: string;
  isCustomerVisible: boolean;
  createdAt: string;
}

export interface OrderEventRecord {
  eventId: string;
  status: OrderStatus;
  description: string;
  actor: string;
  timestamp: string;
}

export interface EnterpriseOrderRecord {
  id: number;
  orderNumber: string;
  idempotencyKey?: string;
  orderType: OrderType;
  customerUserId: number | null;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  customerBusinessTier: BusinessTier;
  items: OrderItemRecord[];
  financials: CheckoutCalculationResult;
  orderStatus: OrderStatus;
  paymentStatus: "UNPAID" | "PARTIALLY_PAID" | "PAID_IN_FULL" | "REFUNDED";
  paymentMethod: string;
  shippingAddress: Record<string, string>;
  documents: OrderDocumentRecord[];
  notes: OrderNoteRecord[];
  events: OrderEventRecord[];
  milestones?: Array<{
    id?: string;
    milestoneName: string;
    status: "PENDING" | "IN_PROGRESS" | "COMPLETED";
    completedAt?: string | null;
    targetDate?: string | null;
    percentageTrigger?: number;
  }>;
  createdAt: string;
  updatedAt: string;
}

// ============================================================================
// PHASE 052 & 053: PAYMENT PROVIDER ABSTRACTION & SECURE PAYMENT EVENTS
// ============================================================================
export type PaymentGatewayProvider =
  | "STRIPE"
  | "COMMERCIAL_BANK_IPG"
  | "PAYHERE"
  | "BANK_TRANSFER"
  | "TRADE_CREDIT";

export interface PaymentInitiationRequest {
  orderId: number;
  orderNumber: string;
  amount: number;
  currency: string;
  provider: PaymentGatewayProvider;
  customerEmail: string;
  returnUrl: string;
  idempotencyKey: string;
}

export interface PaymentInitiationResponse {
  transactionReference: string;
  gatewayCheckoutUrl?: string;
  provider: PaymentGatewayProvider;
  amount: number;
  currency: string;
  status: "INITIATED" | "PENDING_CUSTOMER_ACTION" | "SUCCEEDED";
  expiresAt: string;
}

export interface PaymentVerificationResult {
  verified: boolean;
  transactionReference: string;
  provider: PaymentGatewayProvider;
  amountPaid: number;
  financialStatus: "SUCCEEDED" | "FAILED" | "PENDING_SETTLEMENT";
  providerSignatureValid: boolean;
  eventDeduplicated: boolean;
  error?: string;
}

// ============================================================================
// PHASE 054: BANK TRANSFER PROCESSING
// ============================================================================
export interface BankTransferRecord {
  id: string;
  transferNumber: string;
  orderId: number;
  orderNumber: string;
  depositorName: string;
  bankName: string;
  branchName?: string;
  transactionReference: string;
  transferAmount: number;
  currency?: string;
  depositDate: string;
  paymentSlipUrl: string;
  status: "PENDING_VERIFICATION" | "VERIFIED_APPROVED" | "REJECTED";
  verifiedByUserId?: number | null;
  verificationNotes?: string;
  createdAt: string;
  reviewedAt?: string | null;
}

export const DEFAULT_BANK_TRANSFERS: BankTransferRecord[] = [
  {
    id: "BT-2026-001",
    transferNumber: "BT-2026-001",
    orderId: 101,
    orderNumber: "ORD-2026-9001",
    depositorName: "Horizon Properties Ltd",
    bankName: "Commercial Bank of Ceylon",
    branchName: "Kollupitiya Branch",
    transactionReference: "CBC-FT-984210",
    transferAmount: 735.0,
    depositDate: "2026-12-04",
    paymentSlipUrl: "/uploads/bank_slips/sample_slip.png",
    status: "PENDING_VERIFICATION",
    createdAt: new Date(Date.now() - 14 * 3600_000).toISOString(),
  },
];

// ============================================================================
// PHASE 055: ADVANCE PAYMENT SYSTEM & PREORDER TERMS
// ============================================================================
export interface PreorderTermsRecord {
  requiredDepositPercent: number; // e.g. 30%, 50%
  supplierConfirmed: boolean;
  supplierConfirmationReference?: string;
  orderValidityDays: number;
  expectedAvailabilityDate: string;
  cancellationPolicy: "FULL_REFUND_WITHIN_48H" | "RESTOCKING_FEE_15" | "NON_REFUNDABLE_CUSTOM";
  refundConditionsDescription: string;
  balanceDueDate: string;
}

// ============================================================================
// PHASE 056 & 057: INSTALLMENT ELIGIBILITY & PAYMENT SCHEDULING
// ============================================================================
export interface InstallmentOption {
  provider: string;
  tenureMonths: number;
  monthlyAmount: number;
  interestRatePercent: number;
  processingFee: number;
  eligibleMinOrder: number;
  eligibleMaxOrder: number;
  status: "ELIGIBLE" | "INELIGIBLE";
  reason?: string;
}

export function computeInstallmentPlans(totalAmount: number): InstallmentOption[] {
  const plans = [
    { provider: "Commercial Bank 0% Easy Payment", tenureMonths: 3, interestRate: 0, processingFee: 15 },
    { provider: "Commercial Bank 0% Easy Payment", tenureMonths: 6, interestRate: 0, processingFee: 25 },
    { provider: "Sampath Bank Sanhinda Easy Pay", tenureMonths: 12, interestRate: 1.5, processingFee: 30 },
    { provider: "Koko Buy Now Pay Later (3-Splits)", tenureMonths: 3, interestRate: 0, processingFee: 0 },
  ];

  return plans.map((p) => {
    const isEligible = totalAmount >= 150 && totalAmount <= 5000;
    const totalWithInterest = totalAmount * (1 + (p.interestRate * p.tenureMonths) / 100) + p.processingFee;
    const monthly = Math.round((totalWithInterest / p.tenureMonths) * 100) / 100;
    return {
      provider: p.provider,
      tenureMonths: p.tenureMonths,
      monthlyAmount: monthly,
      interestRatePercent: p.interestRate,
      processingFee: p.processingFee,
      eligibleMinOrder: 150,
      eligibleMaxOrder: 5000,
      status: isEligible ? "ELIGIBLE" : "INELIGIBLE",
      reason: isEligible ? undefined : "Order amount must be between $150 and $5,000 to qualify for installment plans.",
    };
  });
}

export interface PaymentMilestone {
  milestoneIndex: number;
  label: string;
  amount: number;
  percentage: number;
  dueDate: string;
  status: "PENDING" | "PAID" | "OVERDUE";
  paidAt?: string;
  paymentTransactionId?: string;
}

export function buildOrderMilestoneSchedule(
  totalAmount: number,
  depositPercent = 30,
  leadTimeDays = 21
): PaymentMilestone[] {
  const deposit = Math.round(((totalAmount * depositPercent) / 100) * 100) / 100;
  const midPhase = depositPercent < 50 ? 40 : 0;
  const midAmount = Math.round(((totalAmount * midPhase) / 100) * 100) / 100;
  const balance = Math.max(0, Math.round((totalAmount - deposit - midAmount) * 100) / 100);

  const now = Date.now();
  const schedule: PaymentMilestone[] = [
    {
      milestoneIndex: 1,
      label: `Initial Advance Deposit (${depositPercent}%)`,
      amount: deposit,
      percentage: depositPercent,
      dueDate: new Date(now + 2 * 24 * 3600_000).toISOString(),
      status: "PENDING",
    },
  ];

  if (midPhase > 0) {
    schedule.push({
      milestoneIndex: 2,
      label: `Fabrication Progress Milestone (${midPhase}%)`,
      amount: midAmount,
      percentage: midPhase,
      dueDate: new Date(now + Math.round(leadTimeDays * 0.6) * 24 * 3600_000).toISOString(),
      status: "PENDING",
    });
  }

  schedule.push({
    milestoneIndex: schedule.length + 1,
    label: `Final Balance Upon Pre-Dispatch Sign-Off`,
    amount: balance,
    percentage: 100 - depositPercent - midPhase,
    dueDate: new Date(now + leadTimeDays * 24 * 3600_000).toISOString(),
    status: "PENDING",
  });

  return schedule;
}

// ============================================================================
// PHASE 058: INVOICE GENERATION & HISTORICAL VERSIONS
// ============================================================================
export type InvoiceType =
  | "PROFORMA"
  | "COMMERCIAL"
  | "ADVANCE_RECEIPT"
  | "PAYMENT_RECEIPT"
  | "BALANCE_INVOICE"
  | "SERVICE_INVOICE"
  | "CREDIT_NOTE";

export interface InvoiceRecord {
  id: string;
  invoiceNumber: string;
  orderId: number;
  orderNumber: string;
  invoiceType: InvoiceType;
  version: number;
  issueDate: string;
  dueDate?: string;
  currency: string;
  customerDetails: {
    name: string;
    email: string;
    phone: string;
    address: string;
    taxId?: string;
  };
  companyDetails: {
    name: string;
    address: string;
    taxId: string;
    bankDetails: string;
  };
  lineItems: Array<{
    description: string;
    quantity: number;
    unitPrice: number;
    total: number;
  }>;
  subtotal: number;
  taxAmount: number;
  discountAmount: number;
  totalAmount: number;
  paidAmount: number;
  balanceDue: number;
  status: "ISSUED" | "PAID" | "VOIDED" | "CREDITED";
  previousVersions?: Array<{
    version: number;
    issuedAt: string;
    totalAmount: number;
    reasonForRevision: string;
  }>;
}

export const DEFAULT_INVOICES: InvoiceRecord[] = [
  {
    id: "INV-2026-001",
    invoiceNumber: "INV-2026-0042",
    orderId: 101,
    orderNumber: "ORD-2026-9001",
    invoiceType: "PROFORMA",
    version: 1,
    issueDate: "2026-12-01T10:00:00.000Z",
    dueDate: "2026-12-15T00:00:00.000Z",
    currency: "USD",
    customerDetails: {
      name: "Suren Abeywickrama",
      email: "suren@apexdesign.lk",
      phone: "+94 77 123 4567",
      address: "42 Ward Place, Colombo 07, Sri Lanka",
      taxId: "VAT-109283-LK",
    },
    companyDetails: {
      name: "Innovista Fabriconix (Pvt) Ltd",
      address: "No. 42, Nawala Road, Colombo 05, Sri Lanka",
      taxId: "VAT-9920192-LK",
      bankDetails: "Commercial Bank of Ceylon, Kollupitiya Br, Acc: 1000928381",
    },
    lineItems: [
      { description: "Luna Fluted Pedestal Dining Table (Smoked Walnut)", quantity: 2, unitPrice: 290.0, total: 580.0 },
      { description: "Malik Lounge Chair (Belgian Oatmeal Linen)", quantity: 4, unitPrice: 221.0, total: 884.0 },
    ],
    subtotal: 1464.0,
    taxAmount: 73.2,
    discountAmount: 146.4,
    totalAmount: 1390.8,
    paidAmount: 417.24,
    balanceDue: 973.56,
    status: "ISSUED",
    previousVersions: [],
  },
];

// ============================================================================
// PHASE 059: REFUND AND CANCELLATION ENGINE
// ============================================================================
export interface RefundRequestRecord {
  id: string;
  requestNumber: string;
  orderId: number;
  orderNumber: string;
  customerUserId: number;
  customerEmail: string;
  reason: string;
  requestedAmount: number;
  approvedAmount?: number;
  currency?: string;
  restockingFeeDeduction?: number;
  status: "PENDING_APPROVAL" | "APPROVED" | "REJECTED" | "PROCESSED_BY_GATEWAY";
  gatewayRefundReference?: string;
  reviewedByUserId?: number | null;
  reviewNotes?: string;
  creditNoteNumber?: string;
  requestedAt: string;
  processedAt?: string;
}

export const DEFAULT_REFUNDS: RefundRequestRecord[] = [
  {
    id: "REF-2026-001",
    requestNumber: "REF-2026-001",
    orderId: 98,
    orderNumber: "ORD-2026-8801",
    customerUserId: 1,
    customerEmail: "client@serendibresorts.com",
    reason: "Project scope revised by client architect; cancelled 2 surplus auxiliary side tables prior to lumber cutting.",
    requestedAmount: 180.0,
    approvedAmount: 180.0,
    restockingFeeDeduction: 0,
    status: "APPROVED",
    reviewNotes: "Cancellation requested within 24h window; approved with full credit note issued.",
    creditNoteNumber: "CRN-2026-0012",
    requestedAt: new Date(Date.now() - 48 * 3600_000).toISOString(),
    processedAt: new Date(Date.now() - 24 * 3600_000).toISOString(),
  },
];

// ============================================================================
// PHASE 060: FINANCIAL CONTROLS & APPEND-ONLY RECONCILIATION LEDGER
// ============================================================================
export type LedgerEntryType =
  | "DEPOSIT_RECEIVED"
  | "BALANCE_RECEIVED"
  | "GATEWAY_FEE_DEDUCTED"
  | "REFUND_ISSUED"
  | "SUPPLIER_PAYOUT"
  | "DISCREPANCY_ADJUSTMENT"
  | "CREDIT_ISSUED";

export interface FinancialLedgerEntry {
  id: string;
  entryNumber: string;
  entryType: LedgerEntryType;
  orderId?: number | null;
  orderNumber?: string;
  amount: number; // positive = inflow, negative = outflow
  currency: string;
  referenceId: string;
  discrepancyAmount?: number;
  notes: string;
  authorizedBy: string;
  createdAt: string;
}

export const DEFAULT_FINANCIAL_LEDGER: FinancialLedgerEntry[] = [
  {
    id: "LED-001",
    entryNumber: "LED-2026-001",
    entryType: "DEPOSIT_RECEIVED",
    orderId: 101,
    orderNumber: "ORD-2026-9001",
    amount: 417.24,
    currency: "USD",
    referenceId: "CBC-FT-984210",
    notes: "30% Advance deposit verified for Apex Design penthouse project.",
    authorizedBy: "finance_auditor",
    createdAt: new Date(Date.now() - 72 * 3600_000).toISOString(),
  },
  {
    id: "LED-002",
    entryNumber: "LED-2026-002",
    entryType: "GATEWAY_FEE_DEDUCTED",
    orderId: 101,
    orderNumber: "ORD-2026-9001",
    amount: -10.43,
    currency: "USD",
    referenceId: "IPG-FEE-4421",
    notes: "Commercial Bank merchant discount fee (2.5%).",
    authorizedBy: "system_gateway_reconciliation",
    createdAt: new Date(Date.now() - 72 * 3600_000).toISOString(),
  },
  {
    id: "LED-003",
    entryNumber: "LED-2026-003",
    entryType: "SUPPLIER_PAYOUT",
    orderId: null,
    orderNumber: "PO-2026-001",
    amount: -7800.0,
    currency: "USD",
    referenceId: "WIRE-SWISS-0091",
    notes: "Alps Timber FSC kiln-dried white oak batch payment.",
    authorizedBy: "head_of_procurement",
    createdAt: new Date(Date.now() - 48 * 3600_000).toISOString(),
  },
  {
    id: "LED-004",
    entryNumber: "LED-2026-004",
    entryType: "REFUND_ISSUED",
    orderId: 98,
    orderNumber: "ORD-2026-8801",
    amount: -180.0,
    currency: "USD",
    referenceId: "CRN-2026-0012",
    notes: "Approved refund for cancelled side table units.",
    authorizedBy: "finance_auditor",
    createdAt: new Date(Date.now() - 24 * 3600_000).toISOString(),
  },
];

export interface FinancialReconciliationSummary {
  totalCollected: number;
  totalDeposits: number;
  totalOutstandingBalances: number;
  totalGatewayFees: number;
  totalRefunds: number;
  totalSupplierPayouts: number;
  netCashFlow: number;
  discrepancyCount: number;
  entriesCount: number;
}

export function computeFinancialReconciliation(
  entries: FinancialLedgerEntry[],
  outstandingOrdersTotal = 0
): FinancialReconciliationSummary {
  let totalCollected = 0;
  let totalDeposits = 0;
  let totalGatewayFees = 0;
  let totalRefunds = 0;
  let totalSupplierPayouts = 0;
  let discrepancies = 0;

  for (const e of entries) {
    if (e.entryType === "DEPOSIT_RECEIVED") {
      totalDeposits += e.amount;
      totalCollected += e.amount;
    } else if (e.entryType === "BALANCE_RECEIVED") {
      totalCollected += e.amount;
    } else if (e.entryType === "GATEWAY_FEE_DEDUCTED") {
      totalGatewayFees += Math.abs(e.amount);
    } else if (e.entryType === "REFUND_ISSUED") {
      totalRefunds += Math.abs(e.amount);
    } else if (e.entryType === "SUPPLIER_PAYOUT") {
      totalSupplierPayouts += Math.abs(e.amount);
    }
    if (e.discrepancyAmount && Math.abs(e.discrepancyAmount) > 0) {
      discrepancies++;
    }
  }

  const netCashFlow =
    totalCollected - totalGatewayFees - totalRefunds - totalSupplierPayouts;

  return {
    totalCollected: Math.round(totalCollected * 100) / 100,
    totalDeposits: Math.round(totalDeposits * 100) / 100,
    totalOutstandingBalances: Math.round(outstandingOrdersTotal * 100) / 100,
    totalGatewayFees: Math.round(totalGatewayFees * 100) / 100,
    totalRefunds: Math.round(totalRefunds * 100) / 100,
    totalSupplierPayouts: Math.round(totalSupplierPayouts * 100) / 100,
    netCashFlow: Math.round(netCashFlow * 100) / 100,
    discrepancyCount: discrepancies,
    entriesCount: entries.length,
  };
}

