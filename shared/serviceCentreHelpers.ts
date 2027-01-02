import { z } from "zod";
import type { ServiceCardConfig } from "./serviceCardConfig.ts";

// ============================================================================
// SERVICE CENTRE — SHARED CONSTANTS, TYPES & VALIDATION SCHEMAS
// ============================================================================

export const SERVICE_CATEGORY_CODES = [
  "DESIGN_AND_SPACE",
  "CRAFT_AND_UPHOLSTERY",
  "DELIVERY_AND_INSTALL",
  "REPAIR_AND_CARE",
] as const;

export type ServiceCategoryCode = (typeof SERVICE_CATEGORY_CODES)[number];

export interface ServiceCategoryMeta {
  code: ServiceCategoryCode;
  label: string;
  shortDescription: string;
}

export const SERVICE_CATEGORY_META: Record<ServiceCategoryCode, ServiceCategoryMeta> = {
  DESIGN_AND_SPACE: {
    code: "DESIGN_AND_SPACE",
    label: "Space & Measuring",
    shortDescription: "Room layout advice and on-site laser measuring before you order.",
  },
  CRAFT_AND_UPHOLSTERY: {
    code: "CRAFT_AND_UPHOLSTERY",
    label: "Fabric & Custom Craft",
    shortDescription: "Re-upholstery, custom finishes, and made-to-fit seating updates.",
  },
  DELIVERY_AND_INSTALL: {
    code: "DELIVERY_AND_INSTALL",
    label: "Delivery & Setup",
    shortDescription: "Careful assembly, fitting, and room placement by our team.",
  },
  REPAIR_AND_CARE: {
    code: "REPAIR_AND_CARE",
    label: "Repair & After-Care",
    shortDescription: "Fixes, deep cleaning, polishing, and replacement parts.",
  },
};

export type ServiceFieldType = "text" | "textarea" | "select" | "date" | "number";

export interface ServiceFieldDefinition {
  name: string;
  label: string;
  type: ServiceFieldType;
  required: boolean;
  placeholder?: string;
  helpText?: string;
  options?: Array<{ value: string; label: string }>;
  min?: number;
  max?: number;
  colSpan?: "half" | "full";
}

export interface ServiceStepDefinition {
  step: number;
  key: "details" | "schedule" | "review";
  title: string;
  description: string;
}

export interface ServiceDefinitionRecord {
  id: number;
  slug: string;
  category: ServiceCategoryCode;
  title: string;
  summary: string;
  description: string;
  estimatedDurationLabel: string;
  startingPrice: number;
  currency: string;
  requiresSiteVisit: boolean;
  requiresEstimate: boolean;
  fields: ServiceFieldDefinition[];
  steps: ServiceStepDefinition[];
  isActive: boolean;
  cardConfig?: ServiceCardConfig;
  divisionCode?: "C" | "R" | "M" | "DQ" | "PL" | "A" | "E";
  hasDynamicForm?: boolean;
}

export const SERVICE_REQUEST_STATUSES = [
  "DRAFT",
  "SUBMITTED",
  "UNDER_REVIEW",
  "ESTIMATE_SENT",
  "ESTIMATE_ACCEPTED",
  "SCHEDULED",
  "IN_PROGRESS",
  "COMPLETED",
  "CANCELLED",
] as const;
export type ServiceRequestStatus = (typeof SERVICE_REQUEST_STATUSES)[number];

export const PAYMENT_STATUSES = [
  "INTENT_CREATED",
  "AWAITING_PAYMENT",
  "PAID",
  "FAILED",
  "REFUNDED",
] as const;
export type ServicePaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const PAYMENT_RECEIPT_STATUSES = [
  "NOT_REQUIRED",
  "UNPAID",
  "RECEIPT_SUBMITTED",
  "RECEIPT_VERIFIED",
  "REJECTED",
  "REFUNDED",
] as const;
export type PaymentReceiptStatus = (typeof PAYMENT_RECEIPT_STATUSES)[number];

export const BOOKING_CONFIRMATION_STATUSES = [
  "NOT_BOOKED",
  "PENDING_CONFIRMATION",
  "CONFIRMED",
  "RESCHEDULED",
  "CANCELLED",
  "COMPLETED",
] as const;
export type BookingConfirmationStatus = (typeof BOOKING_CONFIRMATION_STATUSES)[number];

export const ESTIMATE_VERSION_STATUSES = [
  "DRAFT",
  "SENT",
  "ACCEPTED",
  "SUPERSEDED",
  "DECLINED",
] as const;
export type EstimateVersionStatus = (typeof ESTIMATE_VERSION_STATUSES)[number];

export const CLAIM_TYPES = ["ISSUE", "DAMAGE", "WARRANTY", "BILLING", "GENERAL"] as const;
export type ServiceClaimType = (typeof CLAIM_TYPES)[number];

export const CLAIM_STATUSES = ["OPEN", "IN_REVIEW", "RESOLVED", "CLOSED"] as const;
export type ServiceClaimStatus = (typeof CLAIM_STATUSES)[number];

export const PAYMENT_METHODS = ["CARD", "BANK_TRANSFER", "CASH_ON_VISIT"] as const;
export type ServicePaymentMethod = (typeof PAYMENT_METHODS)[number];

export const TIME_WINDOWS = [
  "09:00 - 12:00",
  "12:00 - 15:00",
  "15:00 - 18:00",
] as const;

export const STANDARD_SERVICE_STEPS: ServiceStepDefinition[] = [
  {
    step: 1,
    key: "details",
    title: "Service details",
    description: "Share only the details needed for this service.",
  },
  {
    step: 2,
    key: "schedule",
    title: "Contact & location",
    description: "Tell us where to reach you and if a visit is needed.",
  },
  {
    step: 3,
    key: "review",
    title: "Review & send",
    description: "Check your summary and submit your request.",
  },
];

export const JOB_COMPLETION_STATUSES = [
  "NOT_STARTED",
  "ASSIGNED",
  "EN_ROUTE",
  "IN_PROGRESS",
  "AWAITING_SIGN_OFF",
  "COMPLETED",
  "ON_HOLD",
  "CANCELLED",
] as const;
export type JobCompletionStatus = (typeof JOB_COMPLETION_STATUSES)[number];

export const ESTIMATE_CHARGE_CATEGORIES = [
  "LABOR",
  "MATERIALS",
  "TRAVEL",
  "TAX",
  "OPTIONAL",
] as const;
export type EstimateChargeCategory = (typeof ESTIMATE_CHARGE_CATEGORIES)[number];

export const ESTIMATE_PRICE_KINDS = ["ESTIMATE", "FINAL_PRICE"] as const;
export type EstimatePriceKind = (typeof ESTIMATE_PRICE_KINDS)[number];

export const DELIVERY_EVENT_STATUSES = [
  "SCHEDULED",
  "DISPATCHED",
  "IN_TRANSIT",
  "ARRIVED",
  "DELIVERED",
  "DELAYED",
  "EXCEPTION",
] as const;
export type DeliveryEventStatus = (typeof DELIVERY_EVENT_STATUSES)[number];

export const CONTACT_CHANNELS = ["email", "phone", "sms", "whatsapp"] as const;
export type ContactChannel = (typeof CONTACT_CHANNELS)[number];

export const DEFAULT_SERVICE_DEFINITIONS: ServiceDefinitionRecord[] = [
  {
    id: 1,
    slug: "site-measurement",
    category: "DESIGN_AND_SPACE",
    title: "Home surveys & measurements",
    summary: "Accurate room, doorway, stair, and lift measurements before ordering or installing.",
    description:
      "Share the rooms you want measured and our team will prepare a survey visit to confirm exact dimensions, clearances, and access notes.",
    estimatedDurationLabel: "60–90 mins",
    startingPrice: 0,
    currency: "LKR",
    requiresSiteVisit: true,
    requiresEstimate: true,
    fields: [
      {
        name: "roomCount",
        label: "How many rooms?",
        type: "number",
        required: true,
        min: 1,
        max: 30,
        placeholder: "1",
      },
      {
        name: "propertyType",
        label: "Property type",
        type: "select",
        required: true,
        options: [
          { value: "HOME", label: "Home / Apartment" },
          { value: "OFFICE", label: "Office / Studio" },
          { value: "HOSPITALITY", label: "Hotel / Restaurant" },
        ],
      },
      {
        name: "itemsPlanned",
        label: "What are you planning to place?",
        type: "textarea",
        required: false,
        placeholder: "For example: curved sofa and two lounge chairs in living room.",
      },
    ],
    steps: STANDARD_SERVICE_STEPS,
    isActive: true,
  },
  {
    id: 2,
    slug: "space-layout-consultation",
    category: "DESIGN_AND_SPACE",
    title: "Room layout advice",
    summary: "Practical help choosing sofa size, fabric tones, and seating arrangement.",
    description:
      "Meet a stylist at our showroom or by video to plan seating flow, palette, and finishes around your space.",
    estimatedDurationLabel: "60 mins",
    startingPrice: 0,
    currency: "LKR",
    requiresSiteVisit: false,
    requiresEstimate: true,
    fields: [
      {
        name: "consultationFormat",
        label: "How would you like to meet?",
        type: "select",
        required: true,
        options: [
          { value: "SHOWROOM", label: "In showroom" },
          { value: "VIDEO", label: "Video call" },
          { value: "ON_SITE", label: "At my property" },
        ],
      },
      {
        name: "roomSize",
        label: "Approximate room size",
        type: "text",
        required: false,
        placeholder: "e.g. 16 ft x 20 ft",
      },
      {
        name: "styleNotes",
        label: "What look or goal do you have in mind?",
        type: "textarea",
        required: true,
        placeholder: "Share colours, lighting, or seating needs.",
      },
    ],
    steps: STANDARD_SERVICE_STEPS,
    isActive: true,
  },
  {
    id: 3,
    slug: "re-upholstery",
    category: "CRAFT_AND_UPHOLSTERY",
    title: "Re-upholstery",
    summary: "Refresh an existing sofa or chair with new fabric, leather, or foam cushions.",
    description:
      "We inspect frame strength, help pick performance fabric or leather, and re-cover your piece in our workshop.",
    estimatedDurationLabel: "7–14 days",
    startingPrice: 0,
    currency: "LKR",
    requiresSiteVisit: false,
    requiresEstimate: true,
    fields: [
      {
        name: "pieceType",
        label: "Which piece needs new upholstery?",
        type: "select",
        required: true,
        options: [
          { value: "SOFA", label: "Sofa / Sectional" },
          { value: "ARMCHAIR", label: "Armchair / Lounge chair" },
          { value: "DINING_CHAIRS", label: "Dining chairs (set)" },
          { value: "HEADBOARD", label: "Headboard / Bench" },
        ],
      },
      {
        name: "fabricPreference",
        label: "Preferred material",
        type: "select",
        required: true,
        options: [
          { value: "LINEN_BLEND", label: "Linen / Bouclé" },
          { value: "PERFORMANCE_FABRIC", label: "Stain-resistant fabric" },
          { value: "LEATHER", label: "Leather / Faux leather" },
          { value: "UNDECIDED", label: "Help me choose" },
        ],
      },
      {
        name: "conditionNotes",
        label: "Current condition & cushion needs",
        type: "textarea",
        required: true,
        placeholder: "Tell us if foam feels flat or the frame needs tightening.",
      },
    ],
    steps: STANDARD_SERVICE_STEPS,
    isActive: true,
  },
  {
    id: 4,
    slug: "custom-furniture-build",
    category: "CRAFT_AND_UPHOLSTERY",
    title: "Custom seating build",
    summary: "Made-to-measure sofas, accent chairs, and commercial seating from your brief.",
    description:
      "Ideal for homes, studios, or hospitality teams needing specific dimensions, timber finishes, or fabrics.",
    estimatedDurationLabel: "3–5 weeks",
    startingPrice: 0,
    currency: "LKR",
    requiresSiteVisit: false,
    requiresEstimate: true,
    fields: [
      {
        name: "quantity",
        label: "Quantity",
        type: "number",
        required: true,
        min: 1,
        max: 200,
        placeholder: "1",
      },
      {
        name: "targetDate",
        label: "Target completion date (optional)",
        type: "date",
        required: false,
      },
      {
        name: "brief",
        label: "Dimensions, fabric, and finish notes",
        type: "textarea",
        required: true,
        placeholder: "Describe the seat count, rough width, and finish style.",
      },
    ],
    steps: STANDARD_SERVICE_STEPS,
    isActive: true,
  },
  {
    id: 5,
    slug: "delivery-and-assembly",
    category: "DELIVERY_AND_INSTALL",
    title: "Assembly & installation",
    summary: "On-site unpacking, assembly, leveling, and placement in your chosen room.",
    description:
      "Share item or order references and access details so our team can quote and schedule safe installation.",
    estimatedDurationLabel: "1–3 hours",
    startingPrice: 0,
    currency: "LKR",
    requiresSiteVisit: true,
    requiresEstimate: true,
    fields: [
      {
        name: "itemCount",
        label: "Number of items to assemble",
        type: "number",
        required: true,
        min: 1,
        max: 50,
        placeholder: "1",
      },
      {
        name: "floorAccess",
        label: "Floor & lift access",
        type: "select",
        required: true,
        options: [
          { value: "GROUND", label: "Ground floor" },
          { value: "LIFT", label: "Upper floor with lift" },
          { value: "STAIRS_ONLY", label: "Stairs only" },
        ],
      },
      {
        name: "itemDetails",
        label: "Item names or order reference",
        type: "text",
        required: false,
        placeholder: "e.g. Order #PM-2041 or 3-seater modular sofa",
      },
    ],
    steps: STANDARD_SERVICE_STEPS,
    isActive: true,
  },
  {
    id: 6,
    slug: "furniture-relocation",
    category: "DELIVERY_AND_INSTALL",
    title: "Furniture moves",
    summary: "Disassembly, padded transport, and re-setup when moving furniture between spaces.",
    description:
      "List the items, pickup and destination areas, and floor access so our team can prepare a written estimate.",
    estimatedDurationLabel: "2–5 hours",
    startingPrice: 0,
    currency: "LKR",
    requiresSiteVisit: true,
    requiresEstimate: true,
    fields: [
      {
        name: "moveDistance",
        label: "Move type",
        type: "select",
        required: true,
        options: [
          { value: "SAME_BUILDING", label: "Same building / different room" },
          { value: "SAME_CITY", label: "Within the same city" },
          { value: "INTERCITY", label: "Between cities" },
        ],
      },
      {
        name: "destinationAddress",
        label: "Destination area or address",
        type: "text",
        required: true,
        placeholder: "Where are the pieces going?",
      },
      {
        name: "moveItems",
        label: "Items to move",
        type: "textarea",
        required: true,
        placeholder: "List the sofas, chairs, or tables being moved.",
      },
    ],
    steps: STANDARD_SERVICE_STEPS,
    isActive: true,
  },
  {
    id: 7,
    slug: "repair-and-parts",
    category: "REPAIR_AND_CARE",
    title: "Repairs",
    summary: "Fix loose joints, worn legs, mechanisms, hinges, seams, or request replacement parts.",
    description:
      "Tell us the item or order reference and what needs fixing. Our team reviews the issue before sharing an estimate.",
    estimatedDurationLabel: "1–3 hours",
    startingPrice: 0,
    currency: "LKR",
    requiresSiteVisit: true,
    requiresEstimate: true,
    fields: [
      {
        name: "issueArea",
        label: "What needs fixing?",
        type: "select",
        required: true,
        options: [
          { value: "FRAME_OR_LEG", label: "Frame, joint, or leg" },
          { value: "MECHANISM", label: "Swivel, recliner, or hinge" },
          { value: "FABRIC_OR_ZIP", label: "Seam, tear, or zip" },
          { value: "MISSING_PART", label: "Replacement part" },
        ],
      },
      {
        name: "productName",
        label: "Piece name or model (if known)",
        type: "text",
        required: false,
        placeholder: "e.g. Seto Chair or living room sofa",
      },
      {
        name: "issueDescription",
        label: "What happened?",
        type: "textarea",
        required: true,
        placeholder: "Describe the issue briefly.",
      },
    ],
    steps: STANDARD_SERVICE_STEPS,
    isActive: true,
  },
  {
    id: 8,
    slug: "deep-cleaning-and-polish",
    category: "REPAIR_AND_CARE",
    title: "Cleaning & maintenance",
    summary: "Upholstery deep cleaning, stain care, routine inspection, and surface conditioning.",
    description:
      "Share piece counts, fabrics, and any delicate surfaces so our team can confirm the right care plan and quote.",
    estimatedDurationLabel: "2–3 hours",
    startingPrice: 0,
    currency: "LKR",
    requiresSiteVisit: true,
    requiresEstimate: true,
    fields: [
      {
        name: "careType",
        label: "Care service needed",
        type: "select",
        required: true,
        options: [
          { value: "FABRIC_CLEAN", label: "Sofa / chair deep cleaning" },
          { value: "WOOD_CARE", label: "Wood frame cleaning & conditioning" },
          { value: "PREVENTIVE_CHECK", label: "Routine joint & hardware maintenance" },
          { value: "BOTH", label: "Cleaning and maintenance" },
        ],
      },
      {
        name: "seatCount",
        label: "Total seats or pieces",
        type: "number",
        required: true,
        min: 1,
        max: 40,
        placeholder: "3",
      },
      {
        name: "stainNotes",
        label: "Any stains, odors, or delicate surfaces?",
        type: "text",
        required: false,
        placeholder: "Optional notes for our specialist.",
      },
    ],
    steps: STANDARD_SERVICE_STEPS,
    isActive: true,
  },
  {
    id: 9,
    slug: "restoration-and-refinishing",
    category: "CRAFT_AND_UPHOLSTERY",
    title: "Restoration & refinishing",
    summary: "Sanding, timber re-staining, lacquer renewal, and structural restoration for loved pieces.",
    description:
      "Describe the surface wear, dimensions, or damage so our workshop team can assess scope and issue an itemized estimate.",
    estimatedDurationLabel: "5–14 days",
    startingPrice: 0,
    currency: "LKR",
    requiresSiteVisit: true,
    requiresEstimate: true,
    fields: [
      {
        name: "itemReference",
        label: "Item name or order reference",
        type: "text",
        required: true,
        placeholder: "e.g. Teak dining table or Order #PM-...",
      },
      {
        name: "finishWork",
        label: "Work needed",
        type: "select",
        required: true,
        options: [
          { value: "REFINISH_WOOD", label: "Strip, sand, and refinish wood" },
          { value: "COLOR_MATCH", label: "Stain or color matching" },
          { value: "STRUCTURAL_RESTORE", label: "Frame & finish restoration" },
          { value: "SCRATCH_REPAIR", label: "Deep scratch or veneer repair" },
        ],
      },
      {
        name: "dimensionsOrQty",
        label: "Approximate dimensions or piece count",
        type: "text",
        required: false,
        placeholder: "e.g. 220 cm x 100 cm table + 6 chairs",
      },
      {
        name: "conditionNotes",
        label: "Surface condition and photo notes",
        type: "textarea",
        required: true,
        placeholder: "Describe scratches, water rings, fading, or cracks.",
      },
    ],
    steps: STANDARD_SERVICE_STEPS,
    isActive: true,
  },
  {
    id: 10,
    slug: "removal-and-disposal",
    category: "DELIVERY_AND_INSTALL",
    title: "Removal & disposal",
    summary: "Scheduled pickup and responsible removal of old furniture, crates, or packaging.",
    description:
      "Tell us what needs to be cleared and how our crew can reach it. Charges are quoted after reviewing volume and access.",
    estimatedDurationLabel: "1–3 hours",
    startingPrice: 0,
    currency: "LKR",
    requiresSiteVisit: true,
    requiresEstimate: true,
    fields: [
      {
        name: "removalItems",
        label: "Items to remove",
        type: "textarea",
        required: true,
        placeholder: "List pieces, approximate size, and quantity.",
      },
      {
        name: "floorAccess",
        label: "Floor & lift access",
        type: "select",
        required: true,
        options: [
          { value: "GROUND", label: "Ground floor" },
          { value: "LIFT", label: "Upper floor with lift" },
          { value: "STAIRS_ONLY", label: "Stairs only" },
        ],
      },
      {
        name: "disposalGoal",
        label: "Preferred handling",
        type: "select",
        required: true,
        options: [
          { value: "RESPONSIBLE_DISPOSAL", label: "Responsible disposal" },
          { value: "PACKAGING_ONLY", label: "Packaging / crate clear-out" },
          { value: "CLEAR_FOR_DELIVERY", label: "Clear room before new delivery" },
        ],
      },
    ],
    steps: STANDARD_SERVICE_STEPS,
    isActive: true,
  },
  {
    id: 11,
    slug: "delivery-coordination",
    category: "DELIVERY_AND_INSTALL",
    title: "Delivery coordination",
    summary: "Coordinate building access, lift booking, delivery timing, and recorded arrival updates.",
    description:
      "Share your order reference, site contact, and access requirements so we can schedule delivery and record real fulfillment updates.",
    estimatedDurationLabel: "Window confirmed after review",
    startingPrice: 0,
    currency: "LKR",
    requiresSiteVisit: true,
    requiresEstimate: true,
    fields: [
      {
        name: "orderReference",
        label: "Order or invoice reference",
        type: "text",
        required: true,
        placeholder: "e.g. Order #PM-...",
      },
      {
        name: "accessRequirements",
        label: "Building access, gate pass, or lift rules",
        type: "textarea",
        required: true,
        placeholder: "Loading bay hours, lift dimensions, parking height, or security rules.",
      },
      {
        name: "coordinationNotes",
        label: "Timing or handover instructions (optional)",
        type: "text",
        required: false,
        placeholder: "e.g. Call site contact 30 minutes before arrival.",
      },
    ],
    steps: STANDARD_SERVICE_STEPS,
    isActive: true,
  },
  {
    id: 12,
    slug: "pantry-solutions",
    category: "CRAFT_AND_UPHOLSTERY",
    divisionCode: "E",
    title: "Pantry solutions",
    summary: "Custom kitchen pantries, cabinets, countertops, and appliance integration.",
    description: "Custom kitchen cabinetry, countertop selection, plumbing/electrical planning, and installation.",
    estimatedDurationLabel: "Estimate in 48 hrs",
    startingPrice: 0,
    currency: "LKR",
    requiresSiteVisit: true,
    requiresEstimate: true,
    hasDynamicForm: true,
    fields: [
      {
        name: "kitchenLayout",
        label: "Kitchen layout",
        type: "select",
        required: true,
        options: [
          { value: "straight", label: "Straight" },
          { value: "l_shape", label: "L-Shape" },
          { value: "u_shape", label: "U-Shape" },
          { value: "island", label: "With Island" },
        ],
      },
    ],
    steps: STANDARD_SERVICE_STEPS,
    isActive: true,
  },
  {
    id: 13,
    slug: "wardrobes",
    category: "CRAFT_AND_UPHOLSTERY",
    divisionCode: "E",
    title: "Wardrobes & closets",
    summary: "Custom hinged, sliding, and walk-in wardrobes built to your wall dimensions.",
    description: "Tailored wardrobe design, internal organizers, core materials, and on-site installation.",
    estimatedDurationLabel: "Estimate in 48 hrs",
    startingPrice: 0,
    currency: "LKR",
    requiresSiteVisit: true,
    requiresEstimate: true,
    hasDynamicForm: true,
    fields: [
      {
        name: "wardrobeStyle",
        label: "Wardrobe style",
        type: "select",
        required: true,
        options: [
          { value: "hinged", label: "Hinged door" },
          { value: "sliding", label: "Sliding door" },
          { value: "walk_in", label: "Walk-in closet" },
        ],
      },
    ],
    steps: STANDARD_SERVICE_STEPS,
    isActive: true,
  },
  {
    id: 14,
    slug: "kitchen-cabinets",
    category: "CRAFT_AND_UPHOLSTERY",
    divisionCode: "E",
    title: "Kitchen cabinets",
    summary: "Modular base, wall, and tall kitchen cabinetry with soft-close hardware.",
    description: "New builds, door refacing, or cabinet extensions with approved material and hardware specs.",
    estimatedDurationLabel: "Estimate in 48 hrs",
    startingPrice: 0,
    currency: "LKR",
    requiresSiteVisit: true,
    requiresEstimate: true,
    hasDynamicForm: true,
    fields: [
      {
        name: "projectScope",
        label: "Project scope",
        type: "select",
        required: true,
        options: [
          { value: "new_build", label: "New modular build" },
          { value: "reface", label: "Replace shutters / doors" },
          { value: "extension", label: "Add extra cabinets" },
        ],
      },
    ],
    steps: STANDARD_SERVICE_STEPS,
    isActive: true,
  },
  {
    id: 15,
    slug: "office-furniture",
    category: "DESIGN_AND_SPACE",
    divisionCode: "PL",
    title: "Office furniture",
    summary: "Workstations, boardrooms, seating, and turnkey commercial floor fit-outs.",
    description: "Zone-by-zone workspace planning with seating counts, power management, and corporate PO support.",
    estimatedDurationLabel: "Proposal in 2–4 days",
    startingPrice: 0,
    currency: "LKR",
    requiresSiteVisit: true,
    requiresEstimate: true,
    hasDynamicForm: true,
    fields: [
      {
        name: "workspaceType",
        label: "Workspace type",
        type: "select",
        required: true,
        options: [
          { value: "corporate_hq", label: "Corporate office" },
          { value: "studio", label: "Design studio" },
          { value: "coworking", label: "Co-working floor" },
        ],
      },
    ],
    steps: STANDARD_SERVICE_STEPS,
    isActive: true,
  },
  {
    id: 16,
    slug: "interior-packages",
    category: "DESIGN_AND_SPACE",
    divisionCode: "PL",
    title: "Interior packages",
    summary: "Coordinated loose furniture, built-ins, and turnkey room-by-room packages.",
    description: "Full-home, villa, hospitality, or retail furnishing packages tailored to your drawings and budget.",
    estimatedDurationLabel: "Discovery in 3 days",
    startingPrice: 0,
    currency: "LKR",
    requiresSiteVisit: true,
    requiresEstimate: true,
    hasDynamicForm: true,
    fields: [
      {
        name: "propertyType",
        label: "Property type",
        type: "select",
        required: true,
        options: [
          { value: "apartment", label: "Apartment" },
          { value: "house", label: "House / Villa" },
          { value: "boutique_hotel", label: "Hospitality" },
        ],
      },
    ],
    steps: STANDARD_SERVICE_STEPS,
    isActive: true,
  },
  {
    id: 17,
    slug: "damaged-delivery",
    category: "DELIVERY_AND_INSTALL",
    divisionCode: "C",
    title: "Damaged delivery",
    summary: "Report transit damage, missing items, or wrong deliveries with photo evidence.",
    description: "Structured claim intake for policy-based review before any replacement, repair, or refund approval.",
    estimatedDurationLabel: "Priority review",
    startingPrice: 0,
    currency: "LKR",
    requiresSiteVisit: false,
    requiresEstimate: false,
    hasDynamicForm: true,
    fields: [
      {
        name: "orderReference",
        label: "Order reference",
        type: "text",
        required: true,
        placeholder: "e.g. PM-2026-1042",
      },
    ],
    steps: STANDARD_SERVICE_STEPS,
    isActive: true,
  },
  {
    id: 18,
    slug: "fault-diagnosis",
    category: "REPAIR_AND_CARE",
    divisionCode: "R",
    title: "Fault diagnosis",
    summary: "Technical inspection for electrical, motorized, structural, or finish faults.",
    description: "Share symptoms and close-up photos for remote triage or an on-site diagnostic inspection.",
    estimatedDurationLabel: "45–90 min",
    startingPrice: 0,
    currency: "LKR",
    requiresSiteVisit: true,
    requiresEstimate: true,
    hasDynamicForm: true,
    fields: [
      {
        name: "symptomType",
        label: "Primary symptom",
        type: "select",
        required: true,
        options: [
          { value: "electrical", label: "Electrical / motor / LED" },
          { value: "noise_wobble", label: "Noise or wobble" },
          { value: "mechanism_jam", label: "Jammed mechanism" },
        ],
      },
    ],
    steps: STANDARD_SERVICE_STEPS,
    isActive: true,
  },
  {
    id: 19,
    slug: "maintenance-agreements",
    category: "REPAIR_AND_CARE",
    divisionCode: "M",
    title: "Maintenance agreements",
    summary: "Scheduled residential, corporate, and hospitality furniture care contracts.",
    description: "Recurring cleaning, conditioning, hardware tune-ups, and optional SLA call-out coverage.",
    estimatedDurationLabel: "Plan quote in 48 hrs",
    startingPrice: 0,
    currency: "LKR",
    requiresSiteVisit: true,
    requiresEstimate: true,
    hasDynamicForm: true,
    fields: [
      {
        name: "planCategory",
        label: "Agreement type",
        type: "select",
        required: true,
        options: [
          { value: "residential", label: "Home care plan" },
          { value: "office", label: "Corporate office SLA" },
          { value: "hospitality", label: "Hotel / Villa SLA" },
        ],
      },
    ],
    steps: STANDARD_SERVICE_STEPS,
    isActive: true,
  },
];

// ============================================================================
// RESPONSE & RECORD INTERFACES
// ============================================================================

export interface ServiceApiResponse<T> {
  data: T | null;
  error: string | null;
  requestId: string;
}

export interface ServiceEstimateLineItemRecord {
  id: number;
  estimateVersionId: number;
  chargeCategory?: EstimateChargeCategory;
  label: string;
  description: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  sortOrder: number;
}

export interface ServiceEstimateVersionRecord {
  id: number;
  requestId: number;
  versionNumber: number;
  status: EstimateVersionStatus;
  priceKind?: EstimatePriceKind;
  currency: string;
  subtotalAmount: number;
  taxAmount: number;
  totalAmount: number;
  depositAmount?: number;
  validUntil: string | null;
  exclusions?: string;
  corporatePoRequired?: boolean;
  corporatePoRule?: string;
  notes: string;
  createdByUserId: number | null;
  acceptedAt: string | null;
  acceptedByUserId: number | null;
  lineItems: ServiceEstimateLineItemRecord[];
  createdAt: string;
}

export interface ServiceCentreBookingRecord {
  id: number;
  bookingRef: string;
  requestId: number;
  userId: number | null;
  companyId: number | null;
  preferredDate: string;
  timeWindow: string;
  serviceAddress: string;
  confirmationStatus: BookingConfirmationStatus;
  paymentReceiptStatus: PaymentReceiptStatus;
  cancellationReason: string;
  rescheduleCount: number;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface ServicePaymentRecord {
  id: number;
  paymentRef: string;
  requestId: number;
  estimateVersionId: number | null;
  bookingId: number | null;
  userId: number | null;
  companyId: number | null;
  method: ServicePaymentMethod;
  currency: string;
  amount: number;
  paymentStatus: ServicePaymentStatus;
  receiptStatus: Exclude<PaymentReceiptStatus, "NOT_REQUIRED" | "UNPAID"> | "NOT_SUBMITTED";
  receiptUploadId: number | null;
  providerRef: string;
  createdAt: string;
  updatedAt: string;
}

export interface ServiceClaimRecord {
  id: number;
  claimRef: string;
  requestId: number | null;
  bookingId: number | null;
  userId: number | null;
  companyId: number | null;
  claimType: ServiceClaimType;
  subject: string;
  description: string;
  status: ServiceClaimStatus;
  resolutionNote: string;
  createdAt: string;
  updatedAt: string;
}

export interface ServicePrivateUploadRecord {
  id: number;
  uploadRef: string;
  requestId: number | null;
  claimId: number | null;
  userId: number | null;
  companyId: number | null;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  storageScope:
    | "PRIVATE_REQUEST"
    | "PRIVATE_RECEIPT"
    | "PRIVATE_CLAIM"
    | "PRIVATE_SUPPLIER"
    | "PRIVATE_CUSTOMER";
  storageKey: string;
  checksumSha256: string;
  createdAt: string;
}

export interface ServiceAuditEventRecord {
  id: number;
  eventRef: string;
  entityType: string;
  entityId: string;
  requestId: number | null;
  companyId: number | null;
  actorUserId: number | null;
  actorEmail: string;
  actorRole: string;
  action: string;
  summary: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface ServiceContactPreferences {
  email: boolean;
  phone: boolean;
  sms: boolean;
  whatsapp: boolean;
}

export interface ServiceContactConsent {
  consentGiven: boolean;
  consentTimestamp: string | null;
  shareOnSiteContactWithCrew: boolean;
}

export interface ServiceChecklistItem {
  id: string;
  label: string;
  done: boolean;
  note: string;
  updatedAt: string | null;
}

export interface ServiceCompletionEvidenceItem {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  note: string;
  storageAvailable: boolean;
  recordedAt: string;
}

export interface ServiceWorkOrderRecord {
  id: number;
  requestId: number;
  onSiteContactName: string;
  onSiteContactPhone: string;
  onSiteContactRelation: string;
  contactConsent: ServiceContactConsent;
  contactPreferences: ServiceContactPreferences;
  corporatePoNumber: string;
  jobStatus: JobCompletionStatus;
  assignedStaffUserId: number | null;
  assignedStaffName: string;
  assignedStaffContact: string;
  visitNotes: string;
  checklist: ServiceChecklistItem[];
  completionEvidence: ServiceCompletionEvidenceItem[];
  completionSummary: string;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ServiceAppointmentSlotRecord {
  id: number;
  slotDate: string;
  timeWindow: string;
  serviceCategory: string;
  capacity: number;
  bookedCount: number;
  assignedStaffName: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ServiceDeliveryEventRecord {
  id: number;
  eventRef: string;
  requestId: number;
  bookingId: number | null;
  eventStatus: DeliveryEventStatus;
  summary: string;
  locationNote: string;
  recordedByEmail: string;
  recordedAt: string;
}

export interface ServicePrivateStorageStatus {
  configured: boolean;
  message: string;
}

export interface ServiceRequestRecord {
  id: number;
  referenceCode: string;
  userId: number | null;
  companyId: number | null;
  serviceId: number;
  serviceSlug: string;
  serviceTitle: string;
  serviceCategory: ServiceCategoryCode;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  location: string;
  summary: string;
  formData: Record<string, unknown>;
  currentStep: number;
  totalSteps: number;
  status: ServiceRequestStatus;
  paymentReceiptStatus: PaymentReceiptStatus;
  bookingConfirmationStatus: BookingConfirmationStatus;
  jobStatus?: JobCompletionStatus;
  assignedStaffName?: string;
  createdAt: string;
  updatedAt: string;
  /** Returned only once when creating a guest draft for save-and-resume */
  resumeToken?: string;
}

export interface ServiceRequestDetail extends ServiceRequestRecord {
  service: ServiceDefinitionRecord | null;
  estimates: ServiceEstimateVersionRecord[];
  bookings: ServiceCentreBookingRecord[];
  payments: ServicePaymentRecord[];
  claims: ServiceClaimRecord[];
  uploads: ServicePrivateUploadRecord[];
  auditEvents: ServiceAuditEventRecord[];
  workOrder: ServiceWorkOrderRecord | null;
  deliveryEvents: ServiceDeliveryEventRecord[];
  privateStorageStatus: ServicePrivateStorageStatus;
}

export interface NotificationPreferenceSummary {
  emailTransactional: boolean;
  emailMarketing: boolean;
  whatsappTransactional: boolean;
  whatsappMarketing: boolean;
  smsTransactional: boolean;
  smsMarketing: boolean;
}

// ============================================================================
// ZOD VALIDATION SCHEMAS (USED BY BOTH SERVER & REACT-HOOK-FORM)
// ============================================================================

export const createServiceRequestSchema = z.object({
  serviceSlug: z.string().trim().min(1, "Please choose a service.").max(120),
  status: z.enum(["DRAFT", "SUBMITTED"]).optional().default("DRAFT"),
  currentStep: z.number().int().min(1).max(7).optional().default(1),
  companyId: z.number().int().positive().nullable().optional(),
  contactName: z.string().trim().min(1, "Please enter your name.").max(160).optional().default(""),
  contactEmail: z
    .string()
    .trim()
    .max(254)
    .refine((v) => v === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), {
      message: "Please enter a valid email address.",
    })
    .optional()
    .default(""),
  contactPhone: z.string().trim().max(40).optional().default(""),
  location: z.string().trim().max(400).optional().default(""),
  summary: z.string().trim().max(500).optional().default(""),
  formData: z.record(z.string(), z.unknown()).optional().default({}),
});

export const updateServiceRequestSchema = z.object({
  status: z.enum(["DRAFT", "SUBMITTED", "CANCELLED"]).optional(),
  currentStep: z.number().int().min(1).max(7).optional(),
  contactName: z.string().trim().max(160).optional(),
  contactEmail: z
    .string()
    .trim()
    .max(254)
    .refine((v) => v === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), {
      message: "Please enter a valid email address.",
    })
    .optional(),
  contactPhone: z.string().trim().max(40).optional(),
  location: z.string().trim().max(400).optional(),
  summary: z.string().trim().max(500).optional(),
  formData: z.record(z.string(), z.unknown()).optional(),
});

export const createEstimateSchema = z.object({
  currency: z.string().trim().min(3).max(8).optional().default("LKR"),
  priceKind: z.enum(ESTIMATE_PRICE_KINDS).optional().default("ESTIMATE"),
  taxRatePercent: z.number().min(0).max(50).optional().default(0),
  depositAmount: z.number().min(0).max(100_000_000).optional().default(0),
  validUntil: z.string().trim().max(40).nullable().optional(),
  exclusions: z.string().trim().max(1000).optional().default(""),
  corporatePoRequired: z.boolean().optional().default(false),
  corporatePoRule: z.string().trim().max(500).optional().default(""),
  notes: z.string().trim().max(1000).optional().default(""),
  lineItems: z
    .array(
      z.object({
        chargeCategory: z.enum(ESTIMATE_CHARGE_CATEGORIES).optional().default("LABOR"),
        label: z.string().trim().min(1, "Line item name is required.").max(160),
        description: z.string().trim().max(400).optional().default(""),
        quantity: z.number().positive("Quantity must be above zero.").max(10000),
        unitPrice: z.number().min(0, "Price cannot be negative.").max(100_000_000),
      })
    )
    .min(1, "Add at least one estimate line item.")
    .max(50),
});

export const updateContactsConsentSchema = z.object({
  onSiteContactName: z.string().trim().max(160).optional().default(""),
  onSiteContactPhone: z.string().trim().max(40).optional().default(""),
  onSiteContactRelation: z.string().trim().max(80).optional().default(""),
  corporatePoNumber: z.string().trim().max(80).optional().default(""),
  consentGiven: z.boolean().optional().default(false),
  shareOnSiteContactWithCrew: z.boolean().optional().default(false),
  contactPreferences: z
    .object({
      email: z.boolean().optional(),
      phone: z.boolean().optional(),
      sms: z.boolean().optional(),
      whatsapp: z.boolean().optional(),
    })
    .optional(),
});

export const createAppointmentSlotSchema = z.object({
  slotDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, "Use date format YYYY-MM-DD."),
  timeWindow: z.string().trim().min(3).max(60),
  serviceCategory: z.string().trim().min(2).max(60).optional().default("ALL"),
  capacity: z.number().int().min(1).max(20).optional().default(1),
  assignedStaffName: z.string().trim().max(120).optional().default(""),
});

export const updateAppointmentSlotSchema = z.object({
  isActive: z.boolean().optional(),
  capacity: z.number().int().min(1).max(20).optional(),
  assignedStaffName: z.string().trim().max(120).optional(),
});

export const assignWorkOrderSchema = z.object({
  assignedStaffName: z.string().trim().min(1, "Enter the assigned staff contact name.").max(120),
  assignedStaffContact: z.string().trim().max(120).optional().default(""),
  assignedStaffUserId: z.number().int().positive().nullable().optional(),
  jobStatus: z.enum(JOB_COMPLETION_STATUSES).optional(),
  visitNotes: z.string().trim().max(1500).optional(),
});

export const checklistItemSchema = z.object({
  id: z.string().trim().min(1).max(60),
  label: z.string().trim().min(1).max(200),
  done: z.boolean(),
  note: z.string().trim().max(500).optional().default(""),
  updatedAt: z.string().trim().max(60).nullable().optional(),
});

export const completionEvidenceItemSchema = z.object({
  id: z.string().trim().min(1).max(60),
  fileName: z.string().trim().min(1).max(200),
  mimeType: z.string().trim().max(120).optional().default("image/jpeg"),
  sizeBytes: z.number().int().min(1).max(20_000_000).optional().default(1),
  note: z.string().trim().max(500).optional().default(""),
  storageAvailable: z.boolean().optional().default(false),
  recordedAt: z.string().trim().max(60).optional(),
});

export const updateWorkOrderSchema = z.object({
  jobStatus: z.enum(JOB_COMPLETION_STATUSES).optional(),
  visitNotes: z.string().trim().max(2000).optional(),
  checklist: z.array(checklistItemSchema).max(40).optional(),
  completionEvidence: z.array(completionEvidenceItemSchema).max(20).optional(),
  completionSummary: z.string().trim().max(1500).optional(),
});

export const createDeliveryEventSchema = z.object({
  bookingId: z.number().int().positive().nullable().optional(),
  eventStatus: z.enum(DELIVERY_EVENT_STATUSES),
  summary: z.string().trim().min(2, "Enter a clear update summary.").max(500),
  locationNote: z.string().trim().max(240).optional().default(""),
});

export const createPaymentIntentSchema = z.object({
  requestId: z.union([z.number().int().positive(), z.string().trim().min(1).max(80)]),
  estimateVersionId: z.number().int().positive().nullable().optional(),
  bookingId: z.number().int().positive().nullable().optional(),
  method: z.enum(PAYMENT_METHODS).optional().default("BANK_TRANSFER"),
  receiptFileName: z.string().trim().max(200).optional(),
  receiptMimeType: z.string().trim().max(120).optional(),
  receiptSizeBytes: z.number().int().min(1).max(10_485_760).optional(),
  markReceiptSubmitted: z.boolean().optional().default(false),
});

export const createBookingSchema = z.object({
  requestId: z.union([z.number().int().positive(), z.string().trim().min(1).max(80)]),
  preferredDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Please pick a valid date (YYYY-MM-DD)."),
  timeWindow: z.string().trim().min(3, "Please choose a time slot.").max(60),
  serviceAddress: z.string().trim().min(3, "Please enter the service address.").max(400),
  notes: z.string().trim().max(600).optional().default(""),
});

export const rescheduleBookingSchema = z.object({
  preferredDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Please pick a valid date (YYYY-MM-DD)."),
  timeWindow: z.string().trim().min(3, "Please choose a time slot.").max(60),
  notes: z.string().trim().max(600).optional().default(""),
});

export const cancelBookingSchema = z.object({
  reason: z.string().trim().min(2, "Please tell us why you are cancelling.").max(500),
});

export const createClaimSchema = z.object({
  requestId: z.union([z.number().int().positive(), z.string().trim().min(1).max(80)]).nullable().optional(),
  bookingId: z.number().int().positive().nullable().optional(),
  claimType: z.enum(CLAIM_TYPES).optional().default("ISSUE"),
  subject: z.string().trim().min(3, "Please enter a short subject.").max(180),
  description: z.string().trim().min(8, "Please describe the issue briefly.").max(2000),
});

export const updateNotificationPrefsSchema = z.object({
  emailTransactional: z.boolean().optional(),
  emailMarketing: z.boolean().optional(),
  whatsappTransactional: z.boolean().optional(),
  whatsappMarketing: z.boolean().optional(),
  smsTransactional: z.boolean().optional(),
  smsMarketing: z.boolean().optional(),
});

export const adminUpdateRequestStatusSchema = z.object({
  status: z.enum(SERVICE_REQUEST_STATUSES),
  note: z.string().trim().max(500).optional().default(""),
});

export const adminCreateCompanySchema = z.object({
  companyName: z.string().trim().min(2).max(160),
  sector: z.string().trim().max(60).optional().default("CORPORATE"),
  primaryContactName: z.string().trim().min(2).max(120),
  primaryContactEmail: z.string().trim().email().max(254),
  primaryContactPhone: z.string().trim().max(40).optional().default(""),
  billingAddress: z.string().trim().max(400).optional().default(""),
});

export const adminAddCompanyMemberSchema = z.object({
  userId: z.number().int().positive().nullable().optional(),
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254),
  role: z.string().trim().max(60).optional().default("MEMBER"),
});

export const adminVerifyPaymentReceiptSchema = z.object({
  decision: z.enum(["VERIFIED", "REJECTED"]),
  note: z.string().trim().max(500).optional().default(""),
});

export const adminUpdateClaimSchema = z.object({
  status: z.enum(CLAIM_STATUSES),
  resolutionNote: z.string().trim().max(1000).optional().default(""),
});

// ============================================================================
// PLAIN-LANGUAGE STATUS LABELS & HELPERS
// ============================================================================

export function formatRequestStatusLabel(status: ServiceRequestStatus): string {
  switch (status) {
    case "DRAFT":
      return "Saved draft";
    case "SUBMITTED":
      return "Request received";
    case "UNDER_REVIEW":
      return "Being reviewed";
    case "ESTIMATE_SENT":
      return "Estimate ready";
    case "ESTIMATE_ACCEPTED":
      return "Estimate accepted";
    case "SCHEDULED":
      return "Visit scheduled";
    case "IN_PROGRESS":
      return "Work in progress";
    case "COMPLETED":
      return "Completed";
    case "CANCELLED":
      return "Cancelled";
  }
}

export function formatPaymentReceiptLabel(status: PaymentReceiptStatus): string {
  switch (status) {
    case "NOT_REQUIRED":
      return "Not needed yet";
    case "UNPAID":
      return "Payment pending";
    case "RECEIPT_SUBMITTED":
      return "Receipt received (checking)";
    case "RECEIPT_VERIFIED":
      return "Payment verified";
    case "REJECTED":
      return "Receipt needs re-upload";
    case "REFUNDED":
      return "Refunded";
  }
}

export function formatBookingConfirmationLabel(status: BookingConfirmationStatus): string {
  switch (status) {
    case "NOT_BOOKED":
      return "No visit booked yet";
    case "PENDING_CONFIRMATION":
      return "Waiting for team confirmation";
    case "CONFIRMED":
      return "Visit confirmed";
    case "RESCHEDULED":
      return "New date requested";
    case "CANCELLED":
      return "Booking cancelled";
    case "COMPLETED":
      return "Visit completed";
  }
}

export function formatJobStatusLabel(status: JobCompletionStatus): string {
  switch (status) {
    case "NOT_STARTED":
      return "Not started";
    case "ASSIGNED":
      return "Assigned";
    case "EN_ROUTE":
      return "Team on the way";
    case "IN_PROGRESS":
      return "Work in progress";
    case "AWAITING_SIGN_OFF":
      return "Waiting for sign-off";
    case "COMPLETED":
      return "Job completed";
    case "ON_HOLD":
      return "On hold";
    case "CANCELLED":
      return "Cancelled";
  }
}

export function formatChargeCategoryLabel(category: EstimateChargeCategory): string {
  switch (category) {
    case "LABOR":
      return "Labor";
    case "MATERIALS":
      return "Materials";
    case "TRAVEL":
      return "Travel";
    case "TAX":
      return "Taxes";
    case "OPTIONAL":
      return "Optional";
  }
}

export function formatEstimatePriceKindLabel(kind: EstimatePriceKind): string {
  return kind === "FINAL_PRICE" ? "Final price" : "Estimate";
}

export function formatDeliveryEventLabel(status: DeliveryEventStatus): string {
  switch (status) {
    case "SCHEDULED":
      return "Scheduled";
    case "DISPATCHED":
      return "Dispatched";
    case "IN_TRANSIT":
      return "In transit";
    case "ARRIVED":
      return "Arrived on site";
    case "DELIVERED":
      return "Delivered";
    case "DELAYED":
      return "Delayed";
    case "EXCEPTION":
      return "Needs attention";
  }
}

export function formatServicePrice(amount: number, currency = "LKR"): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `${currency} ${new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 0,
  }).format(safe)}`;
}

export function formatServicePricingHint(service: Pick<ServiceDefinitionRecord, "startingPrice" | "currency">): string {
  if (service.startingPrice > 0) {
    return `Approved price list from ${formatServicePrice(service.startingPrice, service.currency)}`;
  }
  return "Estimate after review";
}

export function filterServiceDefinitions(
  services: ServiceDefinitionRecord[],
  options: { q?: string; category?: string }
): ServiceDefinitionRecord[] {
  const query = (options.q || "").trim().toLowerCase();
  const category = (options.category || "").trim().toUpperCase();
  return services.filter((svc) => {
    if (!svc.isActive) return false;
    if (category && category !== "ALL" && svc.category !== category) return false;
    if (!query) return true;
    const catMeta = SERVICE_CATEGORY_META[svc.category];
    const haystack = [
      svc.title,
      svc.summary,
      svc.description,
      svc.slug,
      catMeta?.label || "",
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(query);
  });
}

export function isValidServiceSubmission(
  service: ServiceDefinitionRecord,
  payload: { contactName?: string; contactEmail?: string; location?: string; formData?: Record<string, unknown> }
): { valid: boolean; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  if (!payload.contactName?.trim()) {
    errors.contactName = "Please enter your name.";
  }
  const email = payload.contactEmail?.trim() || "";
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.contactEmail = "Please enter a valid email address.";
  }
  if (service.requiresSiteVisit && !payload.location?.trim()) {
    errors.location = "Please enter the address or area for this visit.";
  }
  const data = payload.formData || {};
  for (const field of service.fields) {
    if (!field.required) continue;
    const val = data[field.name];
    if (val === undefined || val === null || String(val).trim() === "") {
      errors[field.name] = `Please complete "${field.label}".`;
    }
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

export function getNextActionForRequest(request: ServiceRequestDetail): {
  kind: "RESUME_DRAFT" | "ACCEPT_ESTIMATE" | "BOOK_VISIT" | "SUBMIT_PAYMENT" | "WAIT" | "DONE";
  label: string;
  description: string;
} {
  if (request.status === "DRAFT") {
    return {
      kind: "RESUME_DRAFT",
      label: "Continue draft",
      description: "Pick up where you left off and submit when you are ready.",
    };
  }
  const pendingEstimate = request.estimates.find((e) => e.status === "SENT");
  if (pendingEstimate) {
    return {
      kind: "ACCEPT_ESTIMATE",
      label: "Accept estimate",
      description: `Review estimate v${pendingEstimate.versionNumber} for ${formatServicePrice(pendingEstimate.totalAmount, pendingEstimate.currency)}.`,
    };
  }
  if (request.status === "COMPLETED" || request.status === "CANCELLED") {
    return {
      kind: "DONE",
      label: "Browse services",
      description:
        request.status === "COMPLETED"
          ? "This service is complete. You can raise a follow-up question anytime."
          : "This request was cancelled. Start a new request whenever you need help.",
    };
  }
  if (
    request.service?.requiresSiteVisit &&
    (request.bookingConfirmationStatus === "NOT_BOOKED" ||
      request.bookingConfirmationStatus === "CANCELLED")
  ) {
    return {
      kind: "BOOK_VISIT",
      label: "Book a visit slot",
      description: "Choose a preferred date and time window for our team.",
    };
  }
  if (
    request.paymentReceiptStatus === "UNPAID" ||
    request.paymentReceiptStatus === "REJECTED"
  ) {
    return {
      kind: "SUBMIT_PAYMENT",
      label: "Start payment",
      description:
        request.paymentReceiptStatus === "REJECTED"
          ? "Your previous receipt needs to be re-submitted."
          : "Create a payment intent or send your transfer receipt separately from booking confirmation.",
    };
  }
  if (request.workOrder?.jobStatus === "AWAITING_SIGN_OFF") {
    return {
      kind: "WAIT",
      label: "Review completed work",
      description:
        "Our team marked the work ready for sign-off. Review notes and completion details below.",
    };
  }
  return {
    kind: "WAIT",
    label: "Check status later",
    description:
      "Our team is reviewing your request. Save your reference number to return anytime.",
  };
}
