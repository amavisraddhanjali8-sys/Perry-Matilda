export type BusinessTier =
  | "REGULAR"
  | "CORPORATE"
  | "ARCHITECT"
  | "DESIGNER"
  | "CONTRACTOR"
  | "HOTEL"
  | "WHOLESALER";

export type TradeStatus = "NONE" | "PENDING_REVIEW" | "VERIFIED" | "REJECTED";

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

// ============================================================================
// DEFAULT INTERIOR DESIGN SHOWCASES
// ============================================================================
export const DEFAULT_INTERIOR_SHOWCASES: InteriorShowcase[] = [
  {
    id: "showcase-minimalist-living",
    slug: "serene-minimalist-drawing-room",
    title: "Serene Minimalist Drawing Pavilion",
    roomType: "living",
    designerName: "Studio Seto & Fabriconix Atelier",
    description:
      "A harmonious blend of organic linen upholstery, brushed champagne brass structural joints, and floor-to-ceiling slimline glass integration creating tranquil spatial luxury.",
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
        productName: "Irul Ergonomic Swivel Chair",
        price: 102.0,
        category: "chair",
      },
      {
        id: "hs-3",
        x: 74,
        y: 68,
        productId: "luna-dining-table",
        productName: "Luna Fluted Pedestal Table",
        price: 245.0,
        category: "table",
      },
      {
        id: "hs-4",
        x: 58,
        y: 32,
        productId: "nordic-pendant-light",
        productName: "Nordic Minimalist Dome Lamp",
        price: 68.0,
        category: "lamp",
      },
    ],
    specifications: {
      "Room Area": "450 sq ft",
      "Ceiling Height": "3.4 meters",
      "Natural Light": "South-Facing Panoramic Glazing",
      "Primary Palette": "Oatmeal Flax, Smoked Walnut, Matte Brass",
    },
  },
  {
    id: "showcase-executive-penthouse",
    slug: "executive-penthouse-dining-suite",
    title: "Executive Penthouse Dining Suite",
    roomType: "dining",
    designerName: "Elena Rostova, Architect",
    description:
      "Curated for private dining and high-level hospitality hosting. Sculptural fluted terrazzo pedestals meet hand-stretched bouclé dining chairs under precision acoustic lighting.",
    heroImage: "/assets/furnish/furnish_pedestal_table_1796498689119.jpg",
    panorama360Url: "/assets/furnish/furnish_pedestal_table_1796498689119.jpg",
    roomPackagePrice: 1240.0,
    packageDiscountPercent: 18,
    featured: true,
    hotspots: [
      {
        id: "hs-5",
        x: 50,
        y: 60,
        productId: "luna-dining-table",
        productName: "Luna Fluted Pedestal Table",
        price: 245.0,
        category: "table",
      },
      {
        id: "hs-6",
        x: 32,
        y: 65,
        productId: "malik-chair",
        productName: "Malik Sculptural Lounge Chair",
        price: 221.0,
        category: "chair",
      },
      {
        id: "hs-7",
        x: 52,
        y: 28,
        productId: "nordic-pendant-light",
        productName: "Nordic Pendant Chandelier",
        price: 68.0,
        category: "lamp",
      },
    ],
    specifications: {
      "Seating Capacity": "8-10 Guests",
      "Acoustic Rating": "NRC 0.85 Fabric Damping",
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
      "Custom hospitality FF&E package featuring high-traffic certified velvet lounges, motorized partition screens, and tactile ambient lighting tailored for premier resort guest suites.",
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
        productName: "Malik Lounge Chair",
        price: 221.0,
        category: "chair",
      },
      {
        id: "hs-9",
        x: 75,
        y: 55,
        productId: "white-fabric-sofa",
        productName: "Modular Fabric Sofa",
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
  subtotal: number;
  customizationAdjustmentsTotal: number;
  tradeDiscountPercent: number;
  tradeDiscountAmount: number;
  installationFee: number;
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
