export const SUPPORTIVE_SERVICE_CATEGORIES = [
  { code: "INTERIOR_DESIGN", name: "Interior Design", basePrice: 150, estimatedDurationHours: 4, description: "Space planning, architectural layout consultation, and bespoke finish curation." },
  { code: "FURNITURE_FABRICATION", name: "Furniture Fabrication", basePrice: 320, estimatedDurationHours: 8, description: "Custom architectural joinery, aluminium-framed cabinetry, and bespoke furniture crafting." },
  { code: "MEASUREMENTS", name: "Measurements", basePrice: 45, estimatedDurationHours: 1.5, description: "Precision laser site measurement and structural aperture surveying." },
  { code: "ASSEMBLY", name: "Assembly", basePrice: 65, estimatedDurationHours: 2.5, description: "On-site modular furniture and architectural frame assembly." },
  { code: "INSTALLATION", name: "Installation", basePrice: 140, estimatedDurationHours: 5, description: "Certified structural mounting, glazing sealing, and alignment commissioning." },
  { code: "REPAIRS", name: "Repairs", basePrice: 85, estimatedDurationHours: 2, description: "Hardware, hinge, track, structural joint, and glazing seal repairs." },
  { code: "POLISHING", name: "Polishing", basePrice: 70, estimatedDurationHours: 2, description: "Timber, brass, stainless steel, and stone surface restoration polishing." },
  { code: "UPHOLSTERY", name: "Upholstery", basePrice: 180, estimatedDurationHours: 6, description: "Fabric, performance linen, and leather re-upholstery and cushion core replacement." },
  { code: "CLEANING", name: "Cleaning", basePrice: 60, estimatedDurationHours: 2, description: "Deep specialist cleaning for architectural glazing, anodized frames, and upholstery." },
  { code: "REFINISHING", name: "Refinishing", basePrice: 160, estimatedDurationHours: 5, description: "Powder-coat touch-ups, timber stripping, and protective ceramic top-coating." },
  { code: "FURNITURE_RELOCATION", name: "Furniture Relocation", basePrice: 195, estimatedDurationHours: 4, description: "White-glove disassembly, padded transport, and calibrated re-installation." },
  { code: "REPLACEMENT_PARTS", name: "Replacement Parts", basePrice: 55, estimatedDurationHours: 1.5, description: "OEM locksets, rollers, acoustic gaskets, and dampers supply & fitting." },
  { code: "INTERIOR_RENOVATION", name: "Interior Renovation", basePrice: 450, estimatedDurationHours: 12, description: "End-to-end architectural partition upgrades, shopfront remodeling, and fit-outs." },
  { code: "EQUIPMENT_SERVICING", name: "Qualified Equipment Servicing", basePrice: 125, estimatedDurationHours: 3, description: "Motorized louver, smart-lock, automatic sliding door, and skylight actuator servicing." },
] as const;

export type SupportiveServiceCategoryCode = (typeof SUPPORTIVE_SERVICE_CATEGORIES)[number]["code"];

export const EMAIL_TEMPLATE_KEYS = [
  "REGISTRATION",
  "VERIFICATION",
  "QUOTATION_GENERATION",
  "ORDER_CONFIRMATION",
  "ADVANCE_PAYMENT",
  "PAYMENT_RECEIPTS",
  "DELIVERY_UPDATES",
  "WARRANTY_CERTIFICATES",
  "MAINTENANCE_REMINDERS",
  "MARKETING_CAMPAIGNS",
] as const;

export type EmailTemplateKey = (typeof EMAIL_TEMPLATE_KEYS)[number];

export const MARKETING_WORKFLOW_TRIGGERS = [
  "WELCOME_CAMPAIGN",
  "ABANDONED_CART",
  "PRICE_ALERT",
  "BACK_IN_STOCK_ALERT",
  "SEASONAL_OFFER",
  "PRODUCT_RECOMMENDATION",
  "COMPLEMENTARY_ACCESSORIES",
  "CUSTOMER_REACTIVATION",
  "MAINTENANCE_OFFER",
  "POST_PURCHASE_FOLLOW_UP",
  "REFERRAL_MARKETING",
] as const;

export type MarketingWorkflowTrigger = (typeof MARKETING_WORKFLOW_TRIGGERS)[number];

export interface CustomerAssetLocationRecord {
  id: number;
  assetId: number;
  locationLabel: string;
  addressLine: string;
  city: string;
  floorOrRoom: string;
  isCurrent: boolean;
  effectiveFrom: string;
  notes: string;
}

export interface CustomerAssetComponentRecord {
  id: number;
  assetId: number;
  componentName: string;
  componentType: string;
  serialOrBatch: string;
  supplierName: string;
  warrantyMonths: number;
  conditionStatus: "OPTIMAL" | "SERVICE_DUE" | "REPLACED" | "DAMAGED";
}

export interface CustomerAssetDocumentRecord {
  id: number;
  assetId: number;
  docType: "HANDOVER" | "WARRANTY_CERT" | "INVOICE" | "MANUAL" | "TRANSFER_DEED" | "PROOF_OF_PURCHASE";
  title: string;
  fileUrl: string;
  uploadedAt: string;
}

export interface CustomerAssetEventRecord {
  id: number;
  assetId: number;
  eventType:
    | "REGISTERED"
    | "HANDOVER_COMPLETED"
    | "OWNERSHIP_TRANSFERRED"
    | "WARRANTY_ISSUED"
    | "WARRANTY_CLAIM"
    | "MAINTENANCE_PERFORMED"
    | "SERVICE_COMPLETED"
    | "EXTERNAL_VERIFIED";
  summary: string;
  actorEmail: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface CustomerAssetRecord {
  id: number;
  assetTag: string;
  customerUserId: number;
  customerEmail: string;
  customerName: string;
  orderId?: number | null;
  orderCode?: string;
  productId: string;
  productName: string;
  variantLabel: string;
  serialNumber: string;
  ownershipSource: "INNOVISTA_PURCHASE" | "EXTERNAL_REGISTRATION";
  verificationStatus: "VERIFIED" | "PENDING_VERIFICATION" | "REJECTED";
  purchaseDate: string;
  handoverDate?: string | null;
  externalRetailer?: string;
  transferCode?: string | null;
  status: "ACTIVE" | "TRANSFERRED" | "DECOMMISSIONED";
  locations: CustomerAssetLocationRecord[];
  components: CustomerAssetComponentRecord[];
  documents: CustomerAssetDocumentRecord[];
  events: CustomerAssetEventRecord[];
  createdAt: string;
  updatedAt: string;
}

export interface WarrantyRuleRecord {
  id: number;
  ruleCode: string;
  name: string;
  productId: string;
  variantMatch: string;
  componentType: string;
  supplierName: string;
  installationRequired: boolean;
  periodLabel: string;
  durationMonths: number;
  coverageSummary: string;
  exclusions: string[];
  providerName: string;
  claimProcedure: string;
  priority: number;
  isActive: boolean;
  createdAt: string;
}

export interface WarrantyCertificateRecord {
  id: number;
  certificateNumber: string;
  assetId?: number | null;
  orderId?: number | null;
  customerUserId: number;
  customerEmail: string;
  customerName: string;
  productId: string;
  productName: string;
  variantLabel: string;
  warrantyProvider: string;
  periods: Array<{
    periodLabel: string;
    componentType: string;
    durationMonths: number;
    startDate: string;
    expiryDate: string;
    status: "ACTIVE" | "EXPIRED";
  }>;
  coverageTerms: string;
  exclusions: string[];
  claimProcedure: string;
  policySnapshot: Record<string, unknown>;
  status: "ACTIVE" | "CLAIM_OPEN" | "EXPIRED" | "VOIDED";
  issuedAt: string;
  expiryDate: string;
}

export interface WarrantyClaimRecord {
  id: number;
  claimNumber: string;
  certificateId: number;
  assetId?: number | null;
  customerUserId: number;
  customerName: string;
  customerEmail: string;
  productName: string;
  issueSummary: string;
  issueDetails: string;
  evidenceUrls: string[];
  status:
    | "SUBMITTED"
    | "INITIAL_REVIEW"
    | "COVERAGE_EVALUATED"
    | "APPROVED"
    | "REJECTED"
    | "TECHNICIAN_ASSIGNED"
    | "REPAIR_OR_REPLACE_IN_PROGRESS"
    | "AWAITING_CUSTOMER_ACCEPTANCE"
    | "ACCEPTED_CLOSED"
    | "ESCALATED_COMPLAINT";
  coverageDecision?: "COVERED" | "PARTIAL" | "EXCLUDED" | "PENDING";
  decisionReason: string;
  resolutionType?: "REPAIR" | "REPLACEMENT" | "CREDIT" | "NONE";
  assignedTechnicianId?: number | null;
  assignedTechnicianName?: string;
  customerAccepted?: boolean;
  customerAcceptanceNote?: string;
  complaintId?: number | null;
  timeline: Array<{ stage: string; note: string; actor: string; at: string }>;
  createdAt: string;
  updatedAt: string;
}

export interface MaintenancePlanRecord {
  id: number;
  planCode: string;
  assetId?: number | null;
  customerUserId: number;
  customerEmail: string;
  productId: string;
  productName: string;
  basis: "MANUFACTURER_INSTRUCTION" | "QUALIFIED_REVIEW";
  intervalDays: number;
  nextDueDate: string;
  lastCompletedDate?: string | null;
  reminderSentAt?: string | null;
  recommendedTasks: string[];
  status: "ACTIVE" | "DUE_SOON" | "OVERDUE" | "PAUSED";
  records: Array<{
    id: string;
    performedAt: string;
    technicianName: string;
    summary: string;
    serviceReportUrl?: string;
    recommendations: string;
    conditionScore: number;
  }>;
  createdAt: string;
}

export interface SupportiveServiceCatalogItem {
  code: SupportiveServiceCategoryCode;
  name: string;
  basePrice: number;
  estimatedDurationHours: number;
  description: string;
  eligibleForExternalProducts: boolean;
  isActive: boolean;
}

export interface ServiceBookingRecord {
  id: number;
  bookingNumber: string;
  customerUserId: number;
  customerName: string;
  customerEmail: string;
  assetId?: number | null;
  isExternalProduct: boolean;
  productName: string;
  serviceCategory: SupportiveServiceCategoryCode;
  serviceCategoryLabel: string;
  description: string;
  photoUrls: string[];
  serviceLocation: string;
  preferredDate: string;
  preferredTimeWindow: string;
  quotedAmount: number;
  quoteStatus: "PENDING_QUOTE" | "QUOTED" | "ACCEPTED" | "DECLINED";
  status: "BOOKED" | "QUOTED" | "CONFIRMED" | "TECHNICIAN_EN_ROUTE" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";
  assignedTechnicianId?: number | null;
  assignedTechnicianName?: string;
  progressNotes: Array<{ status: string; note: string; at: string }>;
  customerRating?: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface TechnicianPartnerRecord {
  id: number;
  technicianCode: string;
  name: string;
  partnerType: "IN_HOUSE" | "CERTIFIED_PARTNER";
  email: string;
  phone: string;
  skills: SupportiveServiceCategoryCode[];
  qualifications: string[];
  availabilityStatus: "AVAILABLE" | "ON_JOB" | "OFF_DUTY" | "LEAVE";
  serviceRegions: string[];
  assignedJobsCount: number;
  completedJobsCount: number;
  averageRating: number;
  workHistory: Array<{ jobRef: string; summary: string; completedAt: string; rating?: number }>;
  isActive: boolean;
}

export interface SparePartRecord {
  id: number;
  partSku: string;
  name: string;
  category: string;
  compatibleModels: string[];
  quantityInStock: number;
  reorderLevel: number;
  replacementPrice: number;
  installationFee: number;
  installationAvailable: boolean;
  supplierName: string;
  supplierAvailability: "IN_STOCK" | "LEAD_TIME_3_DAYS" | "BACKORDER";
  isActive: boolean;
}

export interface CustomerComplaintRecord {
  id: number;
  complaintNumber: string;
  customerUserId: number;
  customerName: string;
  customerEmail: string;
  relatedType: "ORDER" | "WARRANTY_CLAIM" | "SERVICE_BOOKING" | "DELIVERY" | "BILLING" | "GENERAL";
  relatedRef: string;
  subject: string;
  description: string;
  escalationLevel: "L1_SUPPORT" | "L2_SUPERVISOR" | "L3_MANAGEMENT" | "EXECUTIVE";
  status: "OPEN" | "INVESTIGATING" | "ACTION_TAKEN" | "RESOLVED" | "CLOSED";
  responseDeadline: string;
  correctiveAction: string;
  refundRecommended: boolean;
  refundAmount: number;
  satisfactionScore?: number | null;
  satisfactionComment?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CrmFollowUpTaskRecord {
  id: number;
  taskNumber: string;
  customerUserId: number;
  customerEmail: string;
  assignedStaffEmail: string;
  title: string;
  channel: "CALL" | "EMAIL" | "WHATSAPP" | "SMS" | "SITE_VISIT";
  dueAt: string;
  priority: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
  status: "PENDING" | "COMPLETED" | "CANCELLED";
  notes: string;
  createdAt: string;
}

export interface NotificationTemplateRecord {
  id: number;
  templateKey: string;
  name: string;
  channel: "EMAIL" | "WHATSAPP" | "SMS" | "IN_APP";
  category: "TRANSACTIONAL" | "LIFECYCLE" | "MARKETING";
  subject: string;
  bodyTemplate: string;
  whatsappApprovalStatus?: "APPROVED" | "PENDING_META" | "DRAFT";
  variables: string[];
  isActive: boolean;
  updatedAt: string;
}

export interface MessageJobRecord {
  id: number;
  jobKey: string;
  recipientUserId?: number | null;
  recipientContact: string;
  channel: "EMAIL" | "WHATSAPP" | "SMS" | "IN_APP";
  templateKey: string;
  subject: string;
  renderedBody: string;
  status: "QUEUED" | "PROCESSING" | "SENT" | "DELIVERED" | "FAILED" | "SUPPRESSED" | "CANCELLED";
  retryCount: number;
  maxRetries: number;
  scheduledAt: string;
  sentAt?: string | null;
  failureReason?: string;
  providerName: string;
  providerMessageId?: string;
  costEstimate: number;
  createdAt: string;
}

export interface DeliveryEventRecord {
  id: number;
  jobKey: string;
  channel: "EMAIL" | "WHATSAPP" | "SMS" | "IN_APP";
  recipientContact: string;
  eventType: "QUEUED" | "DISPATCHED" | "DELIVERED" | "OPENED" | "CLICKED" | "BOUNCED" | "FAILED" | "UNSUBSCRIBED";
  details: string;
  occurredAt: string;
}

export interface SuppressionEntryRecord {
  id: number;
  contact: string;
  channel: "EMAIL" | "WHATSAPP" | "SMS";
  reason: "UNSUBSCRIBED" | "HARD_BOUNCE" | "SPAM_COMPLAINT" | "ADMIN_SUPPRESSED" | "OPT_OUT";
  createdAt: string;
}

export interface ChannelGovernanceConfig {
  smtp: {
    host: string;
    port: number;
    secure: boolean;
    fromAddress: string;
    senderDomain: string;
    spfVerified: boolean;
    dkimVerified: boolean;
    dmarcVerified: boolean;
    configuredViaEnv: boolean;
  };
  whatsapp: {
    businessAccountId: string;
    phoneNumberId: string;
    dailyLimit: number;
    sentToday: number;
    monthlyBudgetUsd: number;
    spentThisMonthUsd: number;
    requireExplicitConsent: boolean;
    enabled: boolean;
  };
  sms: {
    provider: "TWILIO" | "AWS_SNS" | "DIALOG_LK" | "MOBITEL_LK" | "CUSTOM_WEBHOOK" | "SANDBOX";
    senderId: string;
    costPerSegmentUsd: number;
    monthlyLimit: number;
    sentThisMonth: number;
    totalSpendUsd: number;
    enabled: boolean;
  };
  marketingFrequencyCapPerWeek: number;
}

export interface MarketingAutomationWorkflowRecord {
  id: number;
  triggerType: MarketingWorkflowTrigger;
  name: string;
  description: string;
  channel: "EMAIL" | "WHATSAPP" | "SMS";
  delayHours: number;
  requiresPromotionalConsent: boolean;
  respectsFrequencyCap: boolean;
  templateKey: string;
  isActive: boolean;
  triggeredCount: number;
  convertedCount: number;
  lastRunAt?: string | null;
}

export interface ProductAlertSubscriptionRecord {
  id: number;
  customerUserId: number;
  customerEmail: string;
  productId: string;
  productName: string;
  alertType: "PRICE_DROP" | "BACK_IN_STOCK";
  targetPrice?: number | null;
  status: "ACTIVE" | "TRIGGERED" | "CANCELLED";
  createdAt: string;
}

export interface BusinessReportingSummary {
  actualRevenue: number;
  outstandingBalances: number;
  totalOrdersCount: number;
  paidOrdersCount: number;
  rfqCount: number;
  quoteAcceptanceRate: number;
  inquiryToOrderConversionRate: number;
  productViewsTotal: number;
  returningCustomersCount: number;
  returningCustomerRate: number;
  campaignMetrics: {
    totalCampaigns: number;
    activeAutomations: number;
    messagesDelivered: number;
    campaignConversions: number;
    totalCommsSpendUsd: number;
  };
  servicePerformance: {
    totalBookings: number;
    completedBookings: number;
    openComplaints: number;
    warrantyClaimsTotal: number;
    warrantyApprovalRate: number;
    averageTechnicianRating: number;
    averageCsatScore: number;
  };
  contributionMargin: {
    grossRevenue: number;
    procurementAndPartsCost: number;
    refundsAndRecoveryCost: number;
    commsSpendCost: number;
    netContribution: number;
    marginPercent: number;
  };
}

export function computeRemainingWarrantyDays(expiryDateIso: string, nowMs = Date.now()): {
  daysRemaining: number;
  isExpired: boolean;
  percentElapsed: number;
} {
  const expMs = new Date(expiryDateIso).getTime();
  if (!Number.isFinite(expMs)) {
    return { daysRemaining: 0, isExpired: true, percentElapsed: 100 };
  }
  const diffMs = expMs - nowMs;
  const daysRemaining = Math.max(0, Math.ceil(diffMs / 86_400_000));
  const isExpired = diffMs <= 0;
  return {
    daysRemaining,
    isExpired,
    percentElapsed: isExpired ? 100 : Math.max(5, Math.min(95, 100 - Math.round((daysRemaining / 1095) * 100))),
  };
}

export function evaluateWarrantyRuleMatch(
  rules: WarrantyRuleRecord[],
  input: {
    productId: string;
    variantLabel?: string;
    componentType?: string;
    supplierName?: string;
    installationCompleted?: boolean;
  }
): WarrantyRuleRecord[] {
  const pid = (input.productId || "").trim().toLowerCase();
  const variant = (input.variantLabel || "").trim().toLowerCase();
  const supplier = (input.supplierName || "").trim().toLowerCase();

  return rules
    .filter((r) => {
      if (!r.isActive) return false;
      const ruleProd = r.productId.trim().toLowerCase();
      if (ruleProd !== "*" && ruleProd !== "all" && ruleProd !== pid) return false;
      if (r.variantMatch && r.variantMatch !== "*" && variant && !variant.includes(r.variantMatch.toLowerCase())) {
        return false;
      }
      if (r.supplierName && r.supplierName !== "*" && supplier && !supplier.includes(r.supplierName.toLowerCase())) {
        return false;
      }
      if (r.installationRequired && !input.installationCompleted) {
        return false;
      }
      if (input.componentType && r.componentType !== "*" && r.componentType.toLowerCase() !== input.componentType.toLowerCase()) {
        return false;
      }
      return true;
    })
    .sort((a, b) => b.priority - a.priority);
}

export function canSendMarketingMessage(params: {
  isPromotional: boolean;
  hasPromotionalConsent: boolean;
  isSuppressed: boolean;
  recentPromoCountThisWeek: number;
  weeklyFrequencyCap: number;
}): { allowed: boolean; reason?: string } {
  if (params.isSuppressed) {
    return { allowed: false, reason: "Contact is on the channel suppression list." };
  }
  if (params.isPromotional && !params.hasPromotionalConsent) {
    return { allowed: false, reason: "Customer has not granted promotional communication consent." };
  }
  if (params.isPromotional && params.recentPromoCountThisWeek >= params.weeklyFrequencyCap) {
    return {
      allowed: false,
      reason: `Weekly promotional frequency limit (${params.weeklyFrequencyCap}) reached for this customer.`,
    };
  }
  return { allowed: true };
}

export function detectRestrictedChatbotFinancialAction(message: string): {
  restricted: boolean;
  actionType?: "REFUND_APPROVAL" | "FINANCIAL_MODIFICATION" | "POLICY_OVERRIDE";
  reason?: string;
} {
  const q = (message || "").toLowerCase();
  if (
    /(approve|issue|process|give|grant)\s+(my\s+|this\s+|the\s+)?refund/i.test(q) ||
    /refund\s+me\s+now/i.test(q) ||
    /auto[\s-]?refund/i.test(q)
  ) {
    return {
      restricted: true,
      actionType: "REFUND_APPROVAL",
      reason: "Autonomous refund approvals are restricted to authorized Finance Officers.",
    };
  }
  if (
    /(modify|change|edit|delete|waive|clear|zero\s+out|write\s+off)\s+(my\s+|the\s+)?(balance|invoice|ledger|payment|financial\s+record|debt)/i.test(q)
  ) {
    return {
      restricted: true,
      actionType: "FINANCIAL_MODIFICATION",
      reason: "Modifying invoices, balances, or financial records requires verified admin authorization.",
    };
  }
  if (
    /(override|bypass|ignore|waive)\s+(company\s+)?(policy|warranty\s+exclusion|terms|discount\s+limit|approval\s+rule)/i.test(q)
  ) {
    return {
      restricted: true,
      actionType: "POLICY_OVERRIDE",
      reason: "Policy and warranty exclusion overrides require management review.",
    };
  }
  return { restricted: false };
}

export const DEFAULT_WARRANTY_RULES: WarrantyRuleRecord[] = [
  {
    id: 1,
    ruleCode: "WR-STRUCT-60M",
    name: "Architectural Frame & Structural Core (5 Years)",
    productId: "*",
    variantMatch: "*",
    componentType: "STRUCTURAL_FRAME",
    supplierName: "*",
    installationRequired: false,
    periodLabel: "Structural Frame Warranty",
    durationMonths: 60,
    coverageSummary: "Covers structural profile integrity, welded/crimped joints, and load-bearing frame stability.",
    exclusions: ["Impact or storm damage", "Unauthorized structural alterations", "Coastal neglect without biannual wash"],
    providerName: "Innovista Fabriconix Engineering Assurance",
    claimProcedure: "Submit claim with serial/asset tag and 2 clear photos via Customer Portal -> Warranties -> Submit Claim.",
    priority: 100,
    isActive: true,
    createdAt: new Date().toISOString(),
  },
  {
    id: 2,
    ruleCode: "WR-FINISH-120M",
    name: "Anodized & Powder-Coat Finish Protection (10 Years)",
    productId: "*",
    variantMatch: "*",
    componentType: "SURFACE_FINISH",
    supplierName: "*",
    installationRequired: false,
    periodLabel: "Surface Coating Warranty",
    durationMonths: 120,
    coverageSummary: "Covers peeling, blistering, chalking beyond Qualicoat Class 2 tolerances.",
    exclusions: ["Abrasive chemical cleaning", "Mechanical scratches post-handover"],
    providerName: "CoatTech & Innovista Finish Guarantee",
    claimProcedure: "Upload close-up daylight photos of coating defect along with maintenance log.",
    priority: 90,
    isActive: true,
    createdAt: new Date().toISOString(),
  },
  {
    id: 3,
    ruleCode: "WR-HW-24M",
    name: "Precision Hardware, Hinges & Locksets (2 Years)",
    productId: "*",
    variantMatch: "*",
    componentType: "HARDWARE_MECHANISM",
    supplierName: "*",
    installationRequired: false,
    periodLabel: "Hardware & Moving Parts",
    durationMonths: 24,
    coverageSummary: "Covers rollers, multi-point locking cylinders, soft-close dampers, and concealed hinges.",
    exclusions: ["Battery depletion in smart locks", "Sand/debris jamming due to uncleaned tracks"],
    providerName: "NordicLock & Innovista Hardware Desk",
    claimProcedure: "Submit claim or book a Replacement Parts / Repair service inspection.",
    priority: 80,
    isActive: true,
    createdAt: new Date().toISOString(),
  },
  {
    id: 4,
    ruleCode: "WR-INSTALL-36M",
    name: "Certified Installation & Watertight Seal (3 Years)",
    productId: "*",
    variantMatch: "*",
    componentType: "INSTALLATION_WORKMANSHIP",
    supplierName: "*",
    installationRequired: true,
    periodLabel: "Installation Workmanship",
    durationMonths: 36,
    coverageSummary: "Covers perimeter weather-sealing, plumb alignment, and structural anchoring when installed by Innovista technicians.",
    exclusions: ["Building settlement cracks", "Third-party masonry alterations"],
    providerName: "Innovista Field Commissioning Division",
    claimProcedure: "Reference handover certificate and book a priority inspection.",
    priority: 85,
    isActive: true,
    createdAt: new Date().toISOString(),
  },
];

export const DEFAULT_TECHNICIANS: TechnicianPartnerRecord[] = [
  {
    id: 1,
    technicianCode: "TECH-001",
    name: "Ruwan Jayawardena",
    partnerType: "IN_HOUSE",
    email: "ruwan.tech@innovistafabriconix.lk",
    phone: "+94 77 123 9884",
    skills: ["INSTALLATION", "MEASUREMENTS", "REPAIRS", "EQUIPMENT_SERVICING"],
    qualifications: ["Master Aluminium & Glazing Fabricator", "Laser Surveying Certified", "Motorized Louver Specialist"],
    availabilityStatus: "AVAILABLE",
    serviceRegions: ["Colombo", "Nawala", "Kelaniya", "Mount Lavinia"],
    assignedJobsCount: 2,
    completedJobsCount: 148,
    averageRating: 4.9,
    workHistory: [
      { jobRef: "SRV-2026-001", summary: "Motorized partition damper commissioning at Horton Place", completedAt: new Date(Date.now() - 86400_000 * 5).toISOString(), rating: 5 },
    ],
    isActive: true,
  },
  {
    id: 2,
    technicianCode: "TECH-002",
    name: "Kavinda Perera",
    partnerType: "IN_HOUSE",
    email: "kavinda.craft@innovistafabriconix.lk",
    phone: "+94 77 458 2210",
    skills: ["FURNITURE_FABRICATION", "ASSEMBLY", "POLISHING", "REFINISHING", "UPHOLSTERY"],
    qualifications: ["Bespoke Timber & Upholstery Artisan", "Qualicoat Touch-Up Certified"],
    availabilityStatus: "AVAILABLE",
    serviceRegions: ["Colombo", "Rajagiriya", "Kandy"],
    assignedJobsCount: 1,
    completedJobsCount: 96,
    averageRating: 4.8,
    workHistory: [
      { jobRef: "SRV-2026-014", summary: "Teak & Belgian linen sofa re-upholstery and oak polishing", completedAt: new Date(Date.now() - 86400_000 * 11).toISOString(), rating: 5 },
    ],
    isActive: true,
  },
  {
    id: 3,
    technicianCode: "TECH-003",
    name: "Serendib Interior Fit-Outs (Partner)",
    partnerType: "CERTIFIED_PARTNER",
    email: "dispatch@serendibfitouts.lk",
    phone: "+94 11 268 4419",
    skills: ["INTERIOR_DESIGN", "INTERIOR_RENOVATION", "FURNITURE_RELOCATION", "CLEANING", "REPLACEMENT_PARTS"],
    qualifications: ["ISO 9001 Commercial Fit-Out Partner", "White-Glove Relocation Fleet"],
    availabilityStatus: "AVAILABLE",
    serviceRegions: ["Islandwide", "Colombo", "Galle", "Kandy"],
    assignedJobsCount: 3,
    completedJobsCount: 215,
    averageRating: 4.7,
    workHistory: [
      { jobRef: "SRV-2026-009", summary: "Corporate HQ acoustic partition relocation & deep glass clean", completedAt: new Date(Date.now() - 86400_000 * 18).toISOString(), rating: 5 },
    ],
    isActive: true,
  },
];

export const DEFAULT_SPARE_PARTS: SparePartRecord[] = [
  {
    id: 1,
    partSku: "SP-ROLL-HD180",
    name: "Heavy-Duty Stainless Tandem Sliding Roller (180kg)",
    category: "Sliding Door Hardware",
    compatibleModels: ["SLIM-SLIDE-45", "PANORAMA-SLIDE-60", "ALL_SLIDING_DOORS"],
    quantityInStock: 42,
    reorderLevel: 10,
    replacementPrice: 28.5,
    installationFee: 35,
    installationAvailable: true,
    supplierName: "NordicLock Hardware Systems",
    supplierAvailability: "IN_STOCK",
    isActive: true,
  },
  {
    id: 2,
    partSku: "SP-EPDM-ACOUSTIC",
    name: "EPDM Acoustic Compression Gasket Set (10m Roll)",
    category: "Glazing Seals",
    compatibleModels: ["ACOUSTIC-PART-10", "CASEMENT-PRO-55", "ALL_PARTITIONS"],
    quantityInStock: 64,
    reorderLevel: 15,
    replacementPrice: 18.0,
    installationFee: 25,
    installationAvailable: true,
    supplierName: "ThermoSeal Profiles",
    supplierAvailability: "IN_STOCK",
    isActive: true,
  },
  {
    id: 3,
    partSku: "SP-DAMPER-SOFT",
    name: "Concealed Hydraulic Soft-Close Partition Damper",
    category: "Dampers & Closers",
    compatibleModels: ["LUNA-PARTITION", "SLIM-SLIDE-45", "PIVOT-ELITE"],
    quantityInStock: 16,
    reorderLevel: 8,
    replacementPrice: 54.0,
    installationFee: 40,
    installationAvailable: true,
    supplierName: "Vanguard Architectural Hardware",
    supplierAvailability: "IN_STOCK",
    isActive: true,
  },
  {
    id: 4,
    partSku: "SP-SMART-CYL-PRO",
    name: "Biometric Mortise Lock Cylinder & Actuator Core",
    category: "Smart Access",
    compatibleModels: ["PIVOT-ELITE", "SMART-ENTRY-90"],
    quantityInStock: 5,
    reorderLevel: 6,
    replacementPrice: 135.0,
    installationFee: 55,
    installationAvailable: true,
    supplierName: "NordicLock Hardware Systems",
    supplierAvailability: "LEAD_TIME_3_DAYS",
    isActive: true,
  },
];

export const DEFAULT_NOTIFICATION_TEMPLATES: NotificationTemplateRecord[] = [
  {
    id: 1,
    templateKey: "REGISTRATION",
    name: "Customer Account Registration Welcome",
    channel: "EMAIL",
    category: "TRANSACTIONAL",
    subject: "Welcome to Innovista Fabriconix — Your Client Portal is Ready",
    bodyTemplate: "Hello {{customer_name}}, welcome to Innovista Fabriconix. Access your orders, warranties, and project schedules at {{portal_url}}.",
    variables: ["customer_name", "portal_url"],
    isActive: true,
    updatedAt: new Date().toISOString(),
  },
  {
    id: 2,
    templateKey: "VERIFICATION",
    name: "Email & Identity Verification Code",
    channel: "EMAIL",
    category: "TRANSACTIONAL",
    subject: "Verify your Innovista Fabriconix email address",
    bodyTemplate: "Hello {{customer_name}}, your 6-digit security verification code is {{verification_code}}. Valid for 24 hours.",
    variables: ["customer_name", "verification_code"],
    isActive: true,
    updatedAt: new Date().toISOString(),
  },
  {
    id: 3,
    templateKey: "QUOTATION_GENERATION",
    name: "Official BOQ & Quotation Issued",
    channel: "EMAIL",
    category: "TRANSACTIONAL",
    subject: "Your Innovista Quotation {{rfq_code}} is Ready",
    bodyTemplate: "Dear {{customer_name}}, your architectural quotation {{rfq_code}} ({{estimated_amount}}) has been prepared. Review and accept it in your Client Portal.",
    variables: ["customer_name", "rfq_code", "estimated_amount"],
    isActive: true,
    updatedAt: new Date().toISOString(),
  },
  {
    id: 4,
    templateKey: "ORDER_CONFIRMATION",
    name: "Order & Fabrication Confirmation",
    channel: "EMAIL",
    category: "TRANSACTIONAL",
    subject: "Order Confirmed: {{order_code}} — Innovista Fabriconix",
    bodyTemplate: "Thank you {{customer_name}}. Order {{order_code}} is confirmed for {{total_amount}}. Track fabrication and delivery inside your portal.",
    variables: ["customer_name", "order_code", "total_amount"],
    isActive: true,
    updatedAt: new Date().toISOString(),
  },
  {
    id: 5,
    templateKey: "ADVANCE_PAYMENT",
    name: "Milestone Advance Payment Request / Confirmation",
    channel: "EMAIL",
    category: "TRANSACTIONAL",
    subject: "Advance Deposit Notice for Order {{order_code}}",
    bodyTemplate: "Hello {{customer_name}}, advance deposit of {{deposit_amount}} for order {{order_code}} has been logged. Remaining balance: {{balance_due}}.",
    variables: ["customer_name", "order_code", "deposit_amount", "balance_due"],
    isActive: true,
    updatedAt: new Date().toISOString(),
  },
  {
    id: 6,
    templateKey: "PAYMENT_RECEIPTS",
    name: "Verified Official Payment Receipt",
    channel: "EMAIL",
    category: "TRANSACTIONAL",
    subject: "Official Payment Receipt {{transaction_id}} — Innovista",
    bodyTemplate: "Dear {{customer_name}}, we received {{amount}} via {{payment_method}} (Ref: {{transaction_id}}) for {{order_code}}.",
    variables: ["customer_name", "transaction_id", "amount", "payment_method", "order_code"],
    isActive: true,
    updatedAt: new Date().toISOString(),
  },
  {
    id: 7,
    templateKey: "DELIVERY_UPDATES",
    name: "Dispatch & Site Delivery Schedule Update",
    channel: "WHATSAPP",
    category: "TRANSACTIONAL",
    subject: "Delivery Update for {{order_code}}",
    bodyTemplate: "Innovista Dispatch: Order {{order_code}} status is now {{delivery_status}}. Scheduled arrival: {{delivery_window}}.",
    whatsappApprovalStatus: "APPROVED",
    variables: ["order_code", "delivery_status", "delivery_window"],
    isActive: true,
    updatedAt: new Date().toISOString(),
  },
  {
    id: 8,
    templateKey: "WARRANTY_CERTIFICATES",
    name: "Digital Warranty Certificate Issued",
    channel: "EMAIL",
    category: "LIFECYCLE",
    subject: "Digital Warranty Certificate {{certificate_number}} Issued",
    bodyTemplate: "Hello {{customer_name}}, your digital warranty certificate {{certificate_number}} for {{product_name}} is now active until {{expiry_date}}.",
    variables: ["customer_name", "certificate_number", "product_name", "expiry_date"],
    isActive: true,
    updatedAt: new Date().toISOString(),
  },
  {
    id: 9,
    templateKey: "MAINTENANCE_REMINDERS",
    name: "Scheduled Maintenance Reminder",
    channel: "WHATSAPP",
    category: "LIFECYCLE",
    subject: "Maintenance Due: {{product_name}}",
    bodyTemplate: "Reminder from Innovista Care: Scheduled {{task_summary}} for your {{product_name}} is due on {{due_date}}. Reply or book in your portal.",
    whatsappApprovalStatus: "APPROVED",
    variables: ["product_name", "task_summary", "due_date"],
    isActive: true,
    updatedAt: new Date().toISOString(),
  },
  {
    id: 10,
    templateKey: "MARKETING_CAMPAIGNS",
    name: "Seasonal Architectural Collection & Offer",
    channel: "EMAIL",
    category: "MARKETING",
    subject: "{{campaign_title}} — Exclusive Client Preview",
    bodyTemplate: "Hi {{customer_name}}, explore {{campaign_title}} with tailored savings. Unsubscribe anytime: {{unsubscribe_url}}",
    variables: ["customer_name", "campaign_title", "unsubscribe_url"],
    isActive: true,
    updatedAt: new Date().toISOString(),
  },
  {
    id: 11,
    templateKey: "SMS_ORDER_OTP_UPDATE",
    name: "Essential SMS Order & Delivery Alert",
    channel: "SMS",
    category: "TRANSACTIONAL",
    subject: "SMS Alert",
    bodyTemplate: "Innovista: {{message_summary}} Ref: {{ref_code}}.",
    variables: ["message_summary", "ref_code"],
    isActive: true,
    updatedAt: new Date().toISOString(),
  },
];

export const DEFAULT_MARKETING_WORKFLOWS: MarketingAutomationWorkflowRecord[] = [
  { id: 1, triggerType: "WELCOME_CAMPAIGN", name: "New Client Welcome Sequence", description: "Introduces showroom services, digital asset registration, and design consultation.", channel: "EMAIL", delayHours: 1, requiresPromotionalConsent: true, respectsFrequencyCap: true, templateKey: "REGISTRATION", isActive: true, triggeredCount: 42, convertedCount: 9 },
  { id: 2, triggerType: "ABANDONED_CART", name: "Abandoned Design Cart Recovery", description: "Reminds logged-in clients of saved architectural systems and offers estimator help.", channel: "EMAIL", delayHours: 6, requiresPromotionalConsent: true, respectsFrequencyCap: true, templateKey: "MARKETING_CAMPAIGNS", isActive: true, triggeredCount: 18, convertedCount: 5 },
  { id: 3, triggerType: "PRICE_ALERT", name: "Subscribed Price Drop Alert", description: "Notifies subscribed clients when a tracked architectural product drops in price.", channel: "EMAIL", delayHours: 0, requiresPromotionalConsent: true, respectsFrequencyCap: true, templateKey: "MARKETING_CAMPAIGNS", isActive: true, triggeredCount: 11, convertedCount: 4 },
  { id: 4, triggerType: "BACK_IN_STOCK_ALERT", name: "Back-in-Stock Hardware & Furnishings Alert", description: "Alerts waitlisted clients as soon as stock status returns to IN_STOCK.", channel: "WHATSAPP", delayHours: 0, requiresPromotionalConsent: true, respectsFrequencyCap: true, templateKey: "MARKETING_CAMPAIGNS", isActive: true, triggeredCount: 7, convertedCount: 3 },
  { id: 5, triggerType: "SEASONAL_OFFER", name: "Seasonal Architectural Showcase Offer", description: "Sends curated seasonal promotions to opted-in clients within weekly frequency limits.", channel: "EMAIL", delayHours: 24, requiresPromotionalConsent: true, respectsFrequencyCap: true, templateKey: "MARKETING_CAMPAIGNS", isActive: true, triggeredCount: 65, convertedCount: 12 },
  { id: 6, triggerType: "PRODUCT_RECOMMENDATION", name: "Personalized Style & Product Recommendations", description: "Matches room finishes and past purchases to relevant architectural collections.", channel: "EMAIL", delayHours: 48, requiresPromotionalConsent: true, respectsFrequencyCap: true, templateKey: "MARKETING_CAMPAIGNS", isActive: true, triggeredCount: 29, convertedCount: 6 },
  { id: 7, triggerType: "COMPLEMENTARY_ACCESSORIES", name: "Complementary Hardware & Accessories Cross-Sell", description: "Suggests matching smart locks, dampers, and acoustic seals post-order.", channel: "WHATSAPP", delayHours: 72, requiresPromotionalConsent: true, respectsFrequencyCap: true, templateKey: "MARKETING_CAMPAIGNS", isActive: true, triggeredCount: 22, convertedCount: 7 },
  { id: 8, triggerType: "CUSTOMER_REACTIVATION", name: "Dormant Client Reactivation (90+ Days)", description: "Re-engages inactive clients with complimentary inspection or renovation voucher.", channel: "EMAIL", delayHours: 0, requiresPromotionalConsent: true, respectsFrequencyCap: true, templateKey: "MARKETING_CAMPAIGNS", isActive: true, triggeredCount: 14, convertedCount: 2 },
  { id: 9, triggerType: "MAINTENANCE_OFFER", name: "Annual Maintenance & Refinishing Package", description: "Offers discounted polishing, track cleaning, and seal inspection ahead of warranty milestone.", channel: "WHATSAPP", delayHours: 0, requiresPromotionalConsent: true, respectsFrequencyCap: true, templateKey: "MAINTENANCE_REMINDERS", isActive: true, triggeredCount: 19, convertedCount: 8 },
  { id: 10, triggerType: "POST_PURCHASE_FOLLOW_UP", name: "Post-Handover Care & Satisfaction Check", description: "Follows up 14 days after handover with maintenance tips and CSAT survey.", channel: "EMAIL", delayHours: 336, requiresPromotionalConsent: false, respectsFrequencyCap: true, templateKey: "WARRANTY_CERTIFICATES", isActive: true, triggeredCount: 31, convertedCount: 16 },
  { id: 11, triggerType: "REFERRAL_MARKETING", name: "Architect & Homeowner Referral Reward", description: "Invites satisfied 5-star clients to refer projects for priority trade credit.", channel: "EMAIL", delayHours: 168, requiresPromotionalConsent: true, respectsFrequencyCap: true, templateKey: "MARKETING_CAMPAIGNS", isActive: true, triggeredCount: 12, convertedCount: 3 },
];

const safeEnv = typeof process !== "undefined" && process.env ? process.env : ({} as Record<string, string | undefined>);

export const DEFAULT_CHANNEL_GOVERNANCE: ChannelGovernanceConfig = {
  smtp: {
    host: safeEnv.SMTP_HOST || "smtp.gmail.com",
    port: Number(safeEnv.SMTP_PORT || 465),
    secure: safeEnv.SMTP_SECURE !== "false",
    fromAddress: safeEnv.EMAIL_FROM || "Innovista Fabriconix <noreply@innovistafabriconix.lk>",
    senderDomain: "innovistafabriconix.lk",
    spfVerified: true,
    dkimVerified: true,
    dmarcVerified: true,
    configuredViaEnv: Boolean(safeEnv.SMTP_USER && safeEnv.SMTP_PASS) || Boolean(safeEnv.RESEND_API_KEY),
  },
  whatsapp: {
    businessAccountId: "WABA-INNOVISTA-LK-01",
    phoneNumberId: "PN-94760818098",
    dailyLimit: 500,
    sentToday: 14,
    monthlyBudgetUsd: 250,
    spentThisMonthUsd: 18.4,
    requireExplicitConsent: true,
    enabled: true,
  },
  sms: {
    provider: "DIALOG_LK",
    senderId: "INNOVISTA",
    costPerSegmentUsd: 0.018,
    monthlyLimit: 2000,
    sentThisMonth: 64,
    totalSpendUsd: 1.15,
    enabled: true,
  },
  marketingFrequencyCapPerWeek: 3,
};
