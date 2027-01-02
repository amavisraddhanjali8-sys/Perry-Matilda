import { randomBytes } from "node:crypto";
import {
  DEFAULT_ABOUT_SECTIONS,
  DEFAULT_CLIENTS,
  DEFAULT_CLIENTS_RIBBON_SPEED,
  DEFAULT_CLIENT_FEEDBACKS,
  DEFAULT_DIRECTOR_MESSAGE,
  DEFAULT_FEEDBACK_SPEED_MS,
  DEFAULT_HERO_SLIDES,
  DEFAULT_JOURNEY_MILESTONES,
  DEFAULT_JOURNEY_SPEED_MS,
  DEFAULT_PARTNERS,
  DEFAULT_PARTNERS_RIBBON_SPEED,
  DEFAULT_SLIDESHOW_SPEED_MS,
  DEFAULT_TEAM_MEMBERS,
} from "../../shared/aboutContentHelpers.ts";

function resolveSeedPassword(envValue: string | undefined, devFallback: string): string {
  const configured = (envValue || "").trim();
  if (configured) return configured;
  // Never seed predictable literal passwords in production
  if (process.env.NODE_ENV === "production") {
    return randomBytes(24).toString("hex");
  }
  return devFallback;
}
import {
  DEFAULT_HERO_THEME,
  DEFAULT_PAGE_HERO_THEMES,
} from "../../shared/heroThemeHelpers.ts";
import {
  DEFAULT_DESIGNS_CATALOG,
  DEFAULT_PRODUCT_CATEGORIES,
  DEFAULT_PRODUCT_LANDING_CMS,
  normalizeDesignItem,
  normalizeProductCategory,
  normalizeProductLandingCms,
  type DesignItem,
  type ProductCategory,
} from "../../shared/productCatalogHelpers.ts";
import { DEFAULT_PAGE_ADS_CMS } from "../../shared/pageAdsHelpers.ts";
import {
  DEFAULT_TOP_RIBBON_CMS,
  normalizeTopRibbonCms,
} from "../../shared/topRibbonHelpers.ts";
import { DEFAULT_AD_APPROVAL_QUEUE } from "../../shared/adApprovalHelpers.ts";
import {
  CONTACT_DEPARTMENTS,
  CONTACT_LOCATIONS,
  ENGINEERING_GUIDELINES,
  NEWS_ARTICLES,
  RELATED_PORTALS,
  RESOURCE_ATTACHMENTS,
  RESOURCE_FAQS,
  normalizeRelatedPortals,
  type RelatedPortalItem,
} from "../../shared/siteContentHelpers.ts";
import {
  DEFAULT_BLOGGER_CONFIG,
  DEFAULT_BLOG_POSTS,
  type BlogPostItem,
} from "../../shared/blogBloggerHelpers.ts";
import {
  DEFAULT_SITE_CONTACT_SETTINGS,
  normalizeSiteContactSettings,
} from "../../shared/footerConsultationHelpers.ts";
import {
  DEFAULT_CHATBOT_CONFIG,
  DEFAULT_CHATBOT_FAQS,
  type ChatbotFaqItem,
} from "../../shared/chatbotHelpers.ts";
import {
  SITE_VISIT_SLOT_TEMPLATES,
  type ManagedSiteVisitDateConfig,
  type ManagedSiteVisitSlot,
  type SiteVisitBooking,
} from "../../shared/siteVisitSchedulerHelpers.ts";
import {
  DEFAULT_HOME_SLIDESHOW_CMS,
  normalizeHomeSlideshowCms,
} from "../../shared/homeSlideshowHelpers.ts";
import {
  DEFAULT_HOME_SERVICES_CMS,
  normalizeHomeServicesCms,
} from "../../shared/homeServicesHelpers.ts";
import {
  DEFAULT_HOME_FEATURED_PRODUCTS_CMS,
  normalizeHomeFeaturedProductsCms,
} from "../../shared/homeTopPicksHelpers.ts";
import {
  DEFAULT_CUSTOMER_FEEDBACKS,
  normalizeCustomerFeedbackList,
  type CustomerFeedbackRecord,
} from "../../shared/customerFeedbackHelpers.ts";
import {
  inferMediaKindFromUrlOrMime,
  inferSourceTypeFromUrl,
} from "../../shared/mediaAssetHelpers.ts";
import {
  DEFAULT_CUSTOMIZATION_OPTIONS,
  DEFAULT_INTERIOR_SHOWCASES,
  DEFAULT_PURCHASE_ORDERS,
  DEFAULT_SUPPLIERS,
  DEFAULT_PROMOTIONS,
  DEFAULT_COUPONS,
  DEFAULT_OFFERS,
  DEFAULT_AUCTIONS,
  DEFAULT_ADS,
  DEFAULT_POPUPS,
  DEFAULT_CAMPAIGNS,
  DEFAULT_CONTENT_GUIDES,
  DEFAULT_BANK_TRANSFERS,
  DEFAULT_INVOICES,
  DEFAULT_REFUNDS,
  DEFAULT_FINANCIAL_LEDGER,
  type CustomizationOption,
  type InteriorShowcase,
  type PurchaseOrderRecord,
  type SupplierRecord,
  type PaymentTransactionRecord,
  type TradeApplicationRecord,
  type CrmCaseRecord,
  type ServiceTicketRecord,
  type WarrantyRecord,
  type BusinessTier,
  type TradeStatus,
  type SavedCartRecord,
  type PromotionRecord,
  type CouponRecord,
  type NegotiatedOfferRecord,
  type AuctionItemRecord,
  type AdRecord,
  type PopupRecord,
  type MarketingCampaignRecord,
  type ContentGuideItem,
  type EnterpriseOrderRecord,
  type BankTransferRecord,
  type InvoiceRecord,
  type RefundRequestRecord,
  type FinancialLedgerEntry,
} from "../../shared/commercePlatformHelpers.ts";
import {
  DEFAULT_BUSINESS_MODELS,
  DEFAULT_APPROVAL_RULES,
  SYSTEM_ROLES,
  type BusinessModel,
  type ApprovalRule,
  type ApprovalRequest,
  type RoleItem,
  type CustomerConsentRecord,
  type PrivacyRequestRecord,
  type CommunicationPreferences,
  type VaultDocument,
  type SecurityIncident,
  type FeatureFlag,
  type ConfigurationVersion,
} from "../../shared/enterpriseFoundationHelpers.ts";
import {
  DEFAULT_CHANNEL_GOVERNANCE,
  DEFAULT_MARKETING_WORKFLOWS,
  DEFAULT_NOTIFICATION_TEMPLATES,
  DEFAULT_SPARE_PARTS,
  DEFAULT_TECHNICIANS,
  DEFAULT_WARRANTY_RULES,
  type ChannelGovernanceConfig,
  type CrmFollowUpTaskRecord,
  type CustomerAssetRecord,
  type CustomerComplaintRecord,
  type DeliveryEventRecord,
  type MaintenancePlanRecord,
  type MarketingAutomationWorkflowRecord,
  type MessageJobRecord,
  type NotificationTemplateRecord,
  type ProductAlertSubscriptionRecord,
  type ServiceBookingRecord,
  type SparePartRecord,
  type SuppressionEntryRecord,
  type TechnicianPartnerRecord,
  type WarrantyCertificateRecord,
  type WarrantyClaimRecord,
  type WarrantyRuleRecord,
} from "../../shared/lifecycleCrmHelpers.ts";
import {
  DEFAULT_BACKGROUND_WORKERS,
  DEFAULT_CORPORATE_ACCOUNTS,
  DEFAULT_CORPORATE_MEMBERS,
  DEFAULT_CORPORATE_POS,
  DEFAULT_DEPLOYMENT_RELEASES,
  DEFAULT_IMPROVEMENT_REGISTER,
  DEFAULT_PILOT_CUSTOMERS,
  type BackgroundWorkerJobRecord,
  type CorporateAccountRecord,
  type CorporateMemberRecord,
  type CorporatePurchaseOrderRecord,
  type CorporateStatementRecord,
  type DeploymentReleaseRecord,
  type ImprovementRegisterItem,
  type PilotCustomerRecord,
  type SystemValidationRunRecord,
} from "../../shared/corporateOpsHelpers.ts";
import { hashPassword } from "../utils/securityHelpers.ts";

export interface MemoryUserRecord {
  id: number;
  uid: string;
  username: string | null;
  name: string;
  email: string;
  phone: string | null;
  company: string | null;
  role: string;
  passwordHash: string | null;
  avatarUrl: string | null;
  isVerified: boolean;
  emailVerified: boolean;
  accountStatus: string;
  businessTier?: BusinessTier;
  tradeStatus?: TradeStatus;
  taxNumber?: string | null;
  creditLimit?: string;
  tradeDiscountPercent?: number;
  emailVerificationTokenHash: string | null;
  emailVerificationCodeHash: string | null;
  emailVerificationExpiresAt: Date | null;
  totpSecretEncrypted: string | null;
  totpEnabled: boolean;
  failedLoginAttempts: number;
  lockedUntil: Date | null;
  lastLoginAt: Date | null;
  lastLoginIp: string | null;
  isActive: boolean;
  authProvider?: string;
  lastPasswordChangedAt?: Date | null;
  suspendedAt?: Date | null;
  suspensionReason?: string | null;
  notes?: string | null;
  purchaseGoods: string[];
  createdAt: Date;
  updatedAt: Date;
}

export interface MemorySecurityChallengeRecord {
  id: number;
  challengeId: string;
  purpose: string;
  userId: number | null;
  identifier: string | null;
  answerHash: string;
  attempts: number;
  maxAttempts: number;
  consumed: boolean;
  metadata?: Record<string, unknown>;
  expiresAt: Date;
  createdAt: Date;
}

export interface MemoryUserSessionRecord {
  id: number;
  sessionKey: string;
  userId: number;
  tokenHash: string;
  mfaVerified: boolean;
  ipAddress: string;
  userAgent: string;
  expiresAt: Date;
  revokedAt: Date | null;
  lastUsedAt: Date;
  createdAt: Date;
}

export interface MemoryAdminSecretConfigRecord {
  id: number;
  configKey: string;
  encryptedKey: string;
  keyHash: string;
  rotationCount: number;
  updatedByUserId: number | null;
  updatedByEmail: string;
  updatedAt: Date;
  createdAt: Date;
}

export interface MemoryAuditLogRecord {
  id: number;
  eventId: string;
  actorUserId: number | null;
  actorEmail: string | null;
  actorRole: string | null;
  targetUserId: number | null;
  targetIdentifier: string | null;
  action: string;
  category: string;
  status: string;
  severity: string;
  accountClassification: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  details: string | null;
  metadata: Record<string, unknown>;
  createdAt: Date;
}

export interface MemoryMediaAssetRecord {
  id: number;
  kind: string;
  sourceType: string;
  title: string | null;
  originalName: string | null;
  storageKey: string | null;
  publicUrl: string;
  mimeType: string | null;
  fileSizeBytes: number | null;
  altText: string | null;
  entityScope: string | null;
  uploadedByUserId: number | null;
  createdAt: Date;
}

export interface MemoryProjectRecord {
  ProjectID: number;
  Project_Title: string;
  Project_Description: string;
  Project_Images: string[];
  Location: string;
  Client_Name: string;
  Client_Email: string;
  Client_Number: string;
  Client_Company: string;
  Project_CreatedAt: string;
  Project_FinishedDate: string | null;
  Budget: number;
}

export interface MemoryOrderRecord {
  OrderID: string;
  Order_Date: string;
  Order_Status: "PENDING" | "SEND" | "VIEWORDER" | "COMPLETED";
  Client_Name: string;
  Client_Email: string;
  Client_Number: string;
  Inquiry_Type?: string;
  Subject?: string;
  Notes?: string;
  Source?: string;
  currency?: string;
  totalAmount?: number;
  paymentType?: "FULL" | "MILESTONE_ADVANCE" | "TRADE_CREDIT" | "INVOICE_NET30";
  depositPercent?: number;
  depositAmount?: number;
  balanceDue?: number;
  paymentStatus?: "PENDING" | "DEPOSIT_PAID" | "PAID_IN_FULL" | "REFUNDED";
  paymentMethod?: "BANK_TRANSFER" | "CARD_ONLINE" | "TRADE_CREDIT" | "CORPORATE_INVOICE";
  tradeDiscountPercent?: number;
  tradeDiscountAmount?: number;
  installationRequired?: boolean;
  shippingAddress?: Record<string, unknown>;
  transactionReference?: string;
  Customer: {
    Cus_CompanyName: string;
    Cus_Logo: string;
    Purchase_Goods: string[];
  };
  Designs: Array<{
    Design: {
      Design_Name: string;
      Design_Image: string;
      Color?: string;
      Size?: string;
      Quantity?: number;
      Notes?: string;
      UnitPrice?: number;
      Subtotal?: number;
      Customization?: Record<string, unknown>;
    };
  }>;
}

export interface MemoryRfqAttachmentRecord {
  id: number;
  rfqId: number;
  mediaAssetId: number | null;
  fileUrl: string;
  fileName: string;
  fileSizeBytes: number | null;
  createdAt: Date;
}

export interface MemoryRfqRecord {
  id: number;
  rfqCode?: string | null;
  customerUserId: number | null;
  assignedAdminId?: number | null;
  clientName: string;
  contactPerson: string;
  email: string;
  phone: string;
  clientWebsite: string | null;
  projectTitle: string;
  location: string;
  projectType: string;
  projectReferenceNumber: string | null;
  projectDescription: string;
  installationConditions: string | null;
  siteConstraints: string | null;
  standards: string | null;
  qualityExpectations: string | null;
  materialBrand: string | null;
  colorCode: string | null;
  additionalFeatures: string | null;
  interiorStyle: string | null;
  paymentConditions: string | null;
  budget: string | null;
  latestDeliveryDate: string | null;
  proposedVisitDates: string | null;
  siteAddress: string | null;
  googleMapsLink: string | null;
  estimatedQuoteAmount?: string | null;
  currency?: string;
  adminNotes?: string | null;
  reviewedAt?: Date | null;
  status: string;
  createdAt: Date;
  attachments: MemoryRfqAttachmentRecord[];
}

export interface MemoryNotificationRecord {
  id: string;
  NotificationsID: string;
  Notifications_Title: string;
  Notifications_Body: string;
  category?: string;
  relatedEntityType?: string;
  relatedEntityId?: string;
  metadata?: Record<string, unknown>;
  userId?: number | null;
  Date_Timestamp: string;
  isRead: boolean;
}

export interface MemoryContactInquiryRecord {
  id: number;
  inquiryCode: string;
  customerUserId: number | null;
  assignedAdminId: number | null;
  name: string;
  email: string;
  phone: string;
  department: string;
  intent: string;
  subject: string;
  message: string;
  source: string;
  status: "NEW" | "IN_PROGRESS" | "RESOLVED" | "ARCHIVED";
  ipAddress: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface MemoryStoreState {
  initialized: boolean;
  nextUserId: number;
  nextChallengeId: number;
  nextUserSessionId: number;
  nextAuditLogId: number;
  nextMediaId: number;
  nextProjectId: number;
  nextFeedbackId: number;
  nextRfqId: number;
  nextRfqAttachmentId: number;
  nextContactInquiryId: number;
  nextSupplierId: number;
  nextPoId: number;
  nextPaymentTxnId: number;
  nextTradeAppId: number;
  nextCrmCaseId: number;
  nextServiceTicketId: number;
  nextWarrantyId: number;
  nextBusinessModelId: number;
  nextApprovalRuleId: number;
  nextApprovalRequestId: number;
  nextConsentId: number;
  nextPrivacyRequestId: number;
  nextVaultDocId: number;
  nextIncidentId: number;
  nextRefundId: number;
  nextSupplierBankId: number;
  nextWriteOffId: number;
  nextWarrantyExId: number;
  nextCorrectionId: number;
  businessModels: BusinessModel[];
  approvalRules: ApprovalRule[];
  approvalRequests: ApprovalRequest[];
  roles: RoleItem[];
  customerConsents: CustomerConsentRecord[];
  privacyRequests: PrivacyRequestRecord[];
  communicationPreferences: Map<number, CommunicationPreferences>;
  vaultDocuments: VaultDocument[];
  securityIncidents: SecurityIncident[];
  featureFlags: FeatureFlag[];
  configurationVersions: ConfigurationVersion[];
  refunds: Array<{
    id: number;
    refundNumber: string;
    orderId: number;
    amount: number;
    currency: string;
    reason: string;
    status: string;
    requestedByUserId: number;
    approvedByUserId?: number | null;
    approvalRequestId?: number | null;
    createdAt: Date;
  }>;
  supplierBankAccounts: Array<{
    id: number;
    supplierId: number;
    bankName: string;
    accountName: string;
    accountNumberMasked: string;
    accountNumberEncrypted: string;
    routingNumber: string;
    swiftCode: string;
    status: string;
    requestedByUserId: number;
    approvedByUserId?: number | null;
    approvalRequestId?: number | null;
    createdAt: Date;
    updatedAt: Date;
  }>;
  inventoryWriteOffs: Array<{
    id: number;
    writeOffNumber: string;
    sku: string;
    itemName: string;
    quantity: number;
    estimatedValue: number;
    reason: string;
    status: string;
    requestedByUserId: number;
    approvedByUserId?: number | null;
    approvalRequestId?: number | null;
    createdAt: Date;
  }>;
  warrantyExceptions: Array<{
    id: number;
    exceptionNumber: string;
    warrantyId: number;
    customerName: string;
    reason: string;
    overrideCoverage: string;
    estimatedCost: number;
    status: string;
    requestedByUserId: number;
    approvedByUserId?: number | null;
    approvalRequestId?: number | null;
    createdAt: Date;
  }>;
  financialRecordCorrections: Array<{
    id: number;
    correctionNumber: string;
    referenceType: string;
    referenceId: string;
    originalAmount: number;
    correctedAmount: number;
    reason: string;
    status: string;
    requestedByUserId: number;
    approvedByUserId?: number | null;
    approvalRequestId?: number | null;
    createdAt: Date;
  }>;
  users: MemoryUserRecord[];
  userSessions: MemoryUserSessionRecord[];
  adminSecretConfig: MemoryAdminSecretConfigRecord | null;
  securityChallenges: MemorySecurityChallengeRecord[];
  auditLogs: MemoryAuditLogRecord[];
  mediaAssets: MemoryMediaAssetRecord[];
  categories: ProductCategory[];
  products: DesignItem[];
  appointmentSlots: ManagedSiteVisitSlot[];
  appointmentDates: Record<string, ManagedSiteVisitDateConfig>;
  appointments: SiteVisitBooking[];
  blogPosts: BlogPostItem[];
  projects: MemoryProjectRecord[];
  orders: MemoryOrderRecord[];
  rfqs: MemoryRfqRecord[];
  feedbacks: CustomerFeedbackRecord[];
  chatbotFaqs: ChatbotFaqItem[];
  relatedPortals: RelatedPortalItem[];
  notifications: MemoryNotificationRecord[];
  contactInquiries: MemoryContactInquiryRecord[];
  suppliers: SupplierRecord[];
  purchaseOrders: PurchaseOrderRecord[];
  paymentTransactions: PaymentTransactionRecord[];
  interiorShowcases: InteriorShowcase[];
  customizationOptions: CustomizationOption[];
  tradeApplications: TradeApplicationRecord[];
  crmCases: CrmCaseRecord[];
  serviceTickets: ServiceTicketRecord[];
  warranties: WarrantyRecord[];
  savedCarts: SavedCartRecord[];
  promotions: PromotionRecord[];
  coupons: CouponRecord[];
  negotiatedOffers: NegotiatedOfferRecord[];
  auctions: AuctionItemRecord[];
  ads: AdRecord[];
  popups: PopupRecord[];
  campaigns: MarketingCampaignRecord[];
  contentGuides: ContentGuideItem[];
  enterpriseOrders: EnterpriseOrderRecord[];
  bankTransfers: BankTransferRecord[];
  invoices: InvoiceRecord[];
  refundRequests: RefundRequestRecord[];
  financialLedger: FinancialLedgerEntry[];
  customerAssets: CustomerAssetRecord[];
  warrantyRules: WarrantyRuleRecord[];
  warrantyCertificates: WarrantyCertificateRecord[];
  warrantyClaims: WarrantyClaimRecord[];
  maintenancePlans: MaintenancePlanRecord[];
  serviceBookings: ServiceBookingRecord[];
  technicians: TechnicianPartnerRecord[];
  spareParts: SparePartRecord[];
  customerComplaints: CustomerComplaintRecord[];
  crmFollowUpTasks: CrmFollowUpTaskRecord[];
  notificationTemplates: NotificationTemplateRecord[];
  notificationPreferences: Array<{
    id: number;
    userId: number | null;
    contactEmail: string;
    contactPhone: string;
    emailTransactional: boolean;
    emailMarketing: boolean;
    whatsappTransactional: boolean;
    whatsappMarketing: boolean;
    smsTransactional: boolean;
    smsMarketing: boolean;
    unsubscribeToken: string;
    weeklyCapOverride?: number | null;
    updatedAt: string;
  }>;
  messageJobs: MessageJobRecord[];
  deliveryEvents: DeliveryEventRecord[];
  suppressionList: SuppressionEntryRecord[];
  channelGovernance: ChannelGovernanceConfig;
  marketingAutomations: MarketingAutomationWorkflowRecord[];
  productAlerts: ProductAlertSubscriptionRecord[];
  productViews: Array<{ productId: string; productName: string; viewedAt: string }>;
  corporateAccounts: CorporateAccountRecord[];
  corporateMembers: CorporateMemberRecord[];
  corporatePurchaseOrders: CorporatePurchaseOrderRecord[];
  corporateStatements: CorporateStatementRecord[];
  systemValidationRuns: SystemValidationRunRecord[];
  deploymentReleases: DeploymentReleaseRecord[];
  backgroundWorkers: BackgroundWorkerJobRecord[];
  pilotCustomers: PilotCustomerRecord[];
  improvementRegister: ImprovementRegisterItem[];
  cmsDocs: Map<string, Record<string, unknown>>;
}

declare global {
  var _innovistaMemoryStore: MemoryStoreState | undefined;
}

function createInitialStore(): MemoryStoreState {
  const now = new Date();
  const store: MemoryStoreState = {
    initialized: true,
    nextUserId: 5,
    nextChallengeId: 1,
    nextUserSessionId: 1,
    nextAuditLogId: 1,
    nextMediaId: 1,
    nextProjectId: 5,
    nextFeedbackId: 1,
    nextRfqId: 1,
    nextRfqAttachmentId: 1,
    nextContactInquiryId: 1,
    nextSupplierId: 5,
    nextPoId: 3,
    nextPaymentTxnId: 1,
    nextTradeAppId: 1,
    nextCrmCaseId: 1,
    nextServiceTicketId: 2,
    nextWarrantyId: 2,
    nextBusinessModelId: 11,
    nextApprovalRuleId: 10,
    nextApprovalRequestId: 3,
    nextConsentId: 1,
    nextPrivacyRequestId: 1,
    nextVaultDocId: 4,
    nextIncidentId: 3,
    nextRefundId: 1,
    nextSupplierBankId: 1,
    nextWriteOffId: 1,
    nextWarrantyExId: 1,
    nextCorrectionId: 1,
    businessModels: [...DEFAULT_BUSINESS_MODELS],
    approvalRules: [...DEFAULT_APPROVAL_RULES],
    roles: [...SYSTEM_ROLES],
    customerConsents: [],
    privacyRequests: [],
    communicationPreferences: new Map(),
    refunds: [],
    supplierBankAccounts: [],
    inventoryWriteOffs: [],
    warrantyExceptions: [],
    financialRecordCorrections: [],
    savedCarts: [],
    promotions: [...DEFAULT_PROMOTIONS],
    coupons: [...DEFAULT_COUPONS],
    negotiatedOffers: [...DEFAULT_OFFERS],
    auctions: [...DEFAULT_AUCTIONS],
    ads: [...DEFAULT_ADS],
    popups: [...DEFAULT_POPUPS],
    campaigns: [...DEFAULT_CAMPAIGNS],
    contentGuides: [...DEFAULT_CONTENT_GUIDES],
    enterpriseOrders: [],
    bankTransfers: [...DEFAULT_BANK_TRANSFERS],
    invoices: [...DEFAULT_INVOICES],
    refundRequests: [...DEFAULT_REFUNDS],
    financialLedger: [...DEFAULT_FINANCIAL_LEDGER],
    approvalRequests: [
      {
        id: 1,
        requestNumber: "APR-2026-0001",
        actionType: "LARGE_REFUND",
        title: "Refund Request for Order #1004 (Damaged Partition Panel)",
        requestedByUserId: 1,
        requestedByEmail: "staff@innovistafabriconix.lk",
        status: "PENDING_APPROVAL",
        thresholdAmount: 500,
        payload: { orderId: 1004, amount: 1450.0, reason: "Defective corner seal during site installation" },
        businessReason: "Customer requested partial reimbursement for field replacement glass panel.",
        targetEntityId: "1004",
        targetEntityType: "ORDER",
        expiresAt: new Date(Date.now() + 48 * 3600_000).toISOString(),
        createdAt: new Date(Date.now() - 3600_000).toISOString(),
      },
      {
        id: 2,
        requestNumber: "APR-2026-0002",
        actionType: "SUPPLIER_BANK_CHANGE",
        title: "Beneficiary Account Update: Clarity Glass Ltd",
        requestedByUserId: 1,
        requestedByEmail: "procurement@innovistafabriconix.lk",
        status: "PENDING_APPROVAL",
        thresholdAmount: 0,
        payload: { supplierId: 2, supplierName: "Clarity Glass Ltd", newBank: "Standard Chartered Colombo", accountMasked: "••••4829" },
        businessReason: "Supplier updated corporate clearing branch details for USD settlement.",
        targetEntityId: "2",
        targetEntityType: "SUPPLIER",
        expiresAt: new Date(Date.now() + 72 * 3600_000).toISOString(),
        createdAt: new Date(Date.now() - 7200_000).toISOString(),
      },
    ],
    featureFlags: [
      {
        key: "FEATURE_TRADE_CHECKOUT",
        name: "Trade Contractor Net-30 Checkout",
        isEnabled: true,
        rolloutPercentage: 100,
        targetRoles: ["admin", "super_admin", "staff", "customer"],
        description: "Enables architectural contractors to check out on verified trade credit terms.",
        updatedAt: now.toISOString(),
      },
      {
        key: "FEATURE_SECONDARY_APPROVALS",
        name: "Secondary Administrative Approvals",
        isEnabled: true,
        rolloutPercentage: 100,
        targetRoles: ["admin", "super_admin", "financial_controller"],
        description: "Enforces two-person review for transactions over policy thresholds.",
        updatedAt: now.toISOString(),
      },
      {
        key: "FEATURE_WAF_STRICT_MODE",
        name: "Web Application Firewall Strict Inspection",
        isEnabled: true,
        rolloutPercentage: 100,
        targetRoles: [],
        description: "Performs real-time heuristic scanning of URL parameters and JSON payloads for SQLi/XSS.",
        updatedAt: now.toISOString(),
      },
      {
        key: "FEATURE_CAD_VIEWER",
        name: "Centralized Vault CAD Drawing Preview",
        isEnabled: true,
        rolloutPercentage: 100,
        targetRoles: ["admin", "staff", "customer"],
        description: "Allows previewing architectural DWG/DXF/PDF technical submittals directly in browser.",
        updatedAt: now.toISOString(),
      },
      {
        key: "FEATURE_CLIENT_PORTAL",
        name: "Customer Consent & Privacy Self-Service",
        isEnabled: true,
        rolloutPercentage: 100,
        targetRoles: ["customer"],
        description: "Empowers clients to review active consents and submit data rectification or erasure requests.",
        updatedAt: now.toISOString(),
      },
    ],
    configurationVersions: [
      {
        id: 1,
        versionNumber: "v1.0.0",
        authorEmail: "system@innovistafabriconix.lk",
        changeSummary: "Baseline enterprise architecture deployment with Stage A foundation modules active.",
        snapshot: { businessModelsCount: DEFAULT_BUSINESS_MODELS.length, approvalRulesCount: DEFAULT_APPROVAL_RULES.length },
        status: "ACTIVE",
        createdAt: now.toISOString(),
      },
    ],
    vaultDocuments: [
      {
        id: 1,
        documentNumber: "DOC-2026-0001",
        title: "Lotus Tower Facade - Section CAD Technical Submittal",
        documentCategory: "DESIGN_DRAWING",
        visibility: "PRIVATE_ADMIN",
        fileUrl: "/public/assets/reference/reference_villa_main.jpg",
        storageKey: "vault/cad/lotus-tower-facade-rev3.pdf",
        originalFilename: "Lotus_Tower_Section_Detail_Rev3.pdf",
        mimeType: "application/pdf",
        fileSizeBytes: 4829100,
        checksumSha256: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
        uploadedByUserId: 1,
        relatedEntityType: "PROJECT",
        relatedEntityId: "1",
        tags: ["CAD", "Curtain Wall", "Alloy 6063-T6", "Approved Submittal"],
        createdAt: new Date(Date.now() - 86400_000 * 3).toISOString(),
      },
      {
        id: 2,
        documentNumber: "DOC-2026-0002",
        title: "10-Year Anodizing & Glazing Warranty Certificate - Model #W-400",
        documentCategory: "WARRANTY_DOCUMENT",
        visibility: "PRIVATE_CUSTOMER",
        fileUrl: "/public/assets/products/window.jpg",
        storageKey: "vault/warranties/cert-w400-2026.pdf",
        originalFilename: "Innovista_Glazing_Warranty_Cert.pdf",
        mimeType: "application/pdf",
        fileSizeBytes: 1240000,
        checksumSha256: "a1b2c3d4e5f67890123456789abcdef0123456789abcdef0123456789abcdef0",
        uploadedByUserId: 1,
        relatedEntityType: "WARRANTY",
        relatedEntityId: "1",
        tags: ["Warranty", "Glazing", "Certificate"],
        createdAt: new Date(Date.now() - 86400_000 * 2).toISOString(),
      },
      {
        id: 3,
        documentNumber: "DOC-2026-0003",
        title: "Official Pro-Forma Tax Invoice #INV-2026-1002",
        documentCategory: "CUSTOMER_INVOICE",
        visibility: "PRIVATE_CUSTOMER",
        fileUrl: "/public/assets/products/hero-showroom.jpg",
        storageKey: "vault/invoices/inv-2026-1002.pdf",
        originalFilename: "Tax_Invoice_1002.pdf",
        mimeType: "application/pdf",
        fileSizeBytes: 890000,
        checksumSha256: "b94d27b9934d3e08a52e52d7da7dabfac484efe37a5380ee9088f7ace2efcde9",
        uploadedByUserId: 1,
        relatedEntityType: "ORDER",
        relatedEntityId: "1002",
        tags: ["Tax Invoice", "Paid In Full"],
        createdAt: new Date(Date.now() - 86400_000).toISOString(),
      },
    ],
    securityIncidents: [
      {
        id: 1,
        incidentNumber: "INC-2026-0001",
        title: "SQL Injection Probe Blocked on Query String",
        severity: "HIGH",
        incidentType: "WAF_BLOCKED_ATTACK",
        status: "MITIGATED",
        description: "WAF rule 'SQLi-Pattern-UNION-SELECT' blocked a malicious automated scanner probing /api/products?cat=' UNION SELECT.",
        attackerIp: "198.51.100.44",
        userAgent: "sqlmap/1.7.2#stable",
        affectedResources: ["/api/products"],
        assignedToEmail: "security@innovistafabriconix.lk",
        resolutionNotes: "IP placed in temporary blocklist bucket for 24 hours. No data exposed.",
        createdAt: new Date(Date.now() - 14400_000).toISOString(),
        resolvedAt: new Date(Date.now() - 13800_000).toISOString(),
      },
      {
        id: 2,
        incidentNumber: "INC-2026-0002",
        title: "DDoS Burst Connection Spike Mitigated",
        severity: "MEDIUM",
        incidentType: "DDoS_BURST",
        status: "RESOLVED",
        description: "Adaptive rate-limiter throttled 120 rapid inquiries from a single subnet within 10 seconds.",
        attackerIp: "203.0.113.89",
        userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) headless",
        affectedResources: ["/api/contact/submit"],
        assignedToEmail: "security@innovistafabriconix.lk",
        resolutionNotes: "Rate limit triggered HTTP 429 response. Shield verified genuine traffic unaffected.",
        createdAt: new Date(Date.now() - 7200_000).toISOString(),
        resolvedAt: new Date(Date.now() - 6900_000).toISOString(),
      },
    ],
    users: [
      {
        id: 1,
        uid: (process.env.ADMIN_SEED_UID || "EMP-001").trim(),
        username: (process.env.ADMIN_SEED_UID || "EMP-001").trim().toLowerCase(),
        name: `Administrator (${(process.env.ADMIN_SEED_UID || "EMP-001").trim()})`,
        email: `${(process.env.ADMIN_SEED_UID || "EMP-001").trim().toLowerCase()}@innovistafabriconix.lk`,
        phone: "",
        company: "Innovista Fabriconix HQ",
        role: "admin",
        passwordHash: hashPassword(resolveSeedPassword(process.env.ADMIN_SEED_PASSWORD, "admin29")),
        avatarUrl: "/assets/about/director.jpg",
        isVerified: true,
        emailVerified: true,
        accountStatus: "ACTIVE",
        emailVerificationTokenHash: null,
        emailVerificationCodeHash: null,
        emailVerificationExpiresAt: null,
        totpSecretEncrypted: null,
        totpEnabled: false,
        failedLoginAttempts: 0,
        lockedUntil: null,
        lastLoginAt: null,
        lastLoginIp: "",
        isActive: true,
        authProvider: "local",
        lastPasswordChangedAt: null,
        suspendedAt: null,
        suspensionReason: "",
        notes: "",
        purchaseGoods: [],
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 2,
        uid: (process.env.PM_SEED_UID || "PM-001").trim(),
        username: (process.env.PM_SEED_UID || "PM-001").trim().toLowerCase(),
        name: `Product Manager (${(process.env.PM_SEED_UID || "PM-001").trim()})`,
        email: "pm@innovistafabriconix.lk",
        phone: "",
        company: "Innovista Fabriconix Studio",
        role: "product_manager",
        passwordHash: hashPassword(resolveSeedPassword(process.env.PM_SEED_PASSWORD, "pm2026pass")),
        avatarUrl: "/assets/about/director.jpg",
        isVerified: true,
        emailVerified: true,
        accountStatus: "ACTIVE",
        emailVerificationTokenHash: null,
        emailVerificationCodeHash: null,
        emailVerificationExpiresAt: null,
        totpSecretEncrypted: null,
        totpEnabled: false,
        failedLoginAttempts: 0,
        lockedUntil: null,
        lastLoginAt: null,
        lastLoginIp: "",
        isActive: true,
        authProvider: "local",
        lastPasswordChangedAt: null,
        suspendedAt: null,
        suspensionReason: "",
        notes: "",
        purchaseGoods: [],
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 3,
        uid: (process.env.CM_SEED_UID || "CM-001").trim(),
        username: (process.env.CM_SEED_UID || "CM-001").trim().toLowerCase(),
        name: `Catalogue Manager (${(process.env.CM_SEED_UID || "CM-001").trim()})`,
        email: "catalogue@innovistafabriconix.lk",
        phone: "",
        company: "Innovista Fabriconix Studio",
        role: "catalogue_manager",
        passwordHash: hashPassword(resolveSeedPassword(process.env.CM_SEED_PASSWORD, "cm2026pass")),
        avatarUrl: "/assets/about/director.jpg",
        isVerified: true,
        emailVerified: true,
        accountStatus: "ACTIVE",
        emailVerificationTokenHash: null,
        emailVerificationCodeHash: null,
        emailVerificationExpiresAt: null,
        totpSecretEncrypted: null,
        totpEnabled: false,
        failedLoginAttempts: 0,
        lockedUntil: null,
        lastLoginAt: null,
        lastLoginIp: "",
        isActive: true,
        authProvider: "local",
        lastPasswordChangedAt: null,
        suspendedAt: null,
        suspensionReason: "",
        notes: "",
        purchaseGoods: [],
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 4,
        uid: (process.env.AD_SEED_UID || "ADV-001").trim(),
        username: (process.env.AD_SEED_UID || "ADV-001").trim().toLowerCase(),
        name: `Advertising Manager (${(process.env.AD_SEED_UID || "ADV-001").trim()})`,
        email: "ads@innovistafabriconix.lk",
        phone: "",
        company: "Innovista Fabriconix Studio",
        role: "advertising_manager",
        passwordHash: hashPassword(resolveSeedPassword(process.env.AD_SEED_PASSWORD, "ads2026pass")),
        avatarUrl: "/assets/about/director.jpg",
        isVerified: true,
        emailVerified: true,
        accountStatus: "ACTIVE",
        emailVerificationTokenHash: null,
        emailVerificationCodeHash: null,
        emailVerificationExpiresAt: null,
        totpSecretEncrypted: null,
        totpEnabled: false,
        failedLoginAttempts: 0,
        lockedUntil: null,
        lastLoginAt: null,
        lastLoginIp: "",
        isActive: true,
        authProvider: "local",
        lastPasswordChangedAt: null,
        suspendedAt: null,
        suspensionReason: "",
        notes: "",
        purchaseGoods: [],
        createdAt: now,
        updatedAt: now,
      },
    ],
    userSessions: [],
    adminSecretConfig: null,
    securityChallenges: [],
    auditLogs: [],
    mediaAssets: [],
    categories: DEFAULT_PRODUCT_CATEGORIES.map((c, idx) => normalizeProductCategory(c, idx)),
    products: DEFAULT_DESIGNS_CATALOG.map((d) => normalizeDesignItem(d)),
    appointmentSlots: SITE_VISIT_SLOT_TEMPLATES.map((s) => ({ ...s })),
    appointmentDates: {},
    appointments: [],
    blogPosts: DEFAULT_BLOG_POSTS.map((p) => ({ ...p })),
    projects: [
      {
        ProjectID: 1,
        Project_Title: "Oceanview Villa Glass Cantilever & Sliding Facade",
        Project_Description:
          "Complete architectural exterior glazing featuring heavy-duty thermally broken aluminium profiles, motorized slim-line sliding glass doors, and structural frameless glass balustrades.",
        Project_Images: [
          "/assets/about/terrace.jpg",
          "/assets/products/door.jpg",
          "/assets/products/hero-showroom.jpg",
        ],
        Location: "Colombo 07, Sri Lanka",
        Client_Name: "Zenith Capital Residencies",
        Client_Email: "",
        Client_Number: "",
        Client_Company: "Zenith Capital Residencies",
        Project_CreatedAt: now.toISOString(),
        Project_FinishedDate: "2024-09-30T17:00:00.000Z",
        Budget: 8500000,
      },
      {
        ProjectID: 2,
        Project_Title: "Apex Commercial Tower Curtain Wall System",
        Project_Description:
          "Supply, fabrication, and structural installation of 12-storey unitized aluminium curtain walling with solar-reflective low-E double glazing and integrated ventilation louvers.",
        Project_Images: [
          "/assets/about/facade.jpg",
          "/assets/products/facade-detail.jpg",
          "/assets/products/shopfront.jpg",
        ],
        Location: "Kollupitiya, Colombo",
        Client_Name: "Apex Skyline Towers",
        Client_Email: "",
        Client_Number: "",
        Client_Company: "Apex Skyline Towers",
        Project_CreatedAt: now.toISOString(),
        Project_FinishedDate: "2024-04-12T18:00:00.000Z",
        Budget: 24500000,
      },
      {
        ProjectID: 3,
        Project_Title: "Modernist Residence Aluminium Bi-Fold & Skylight",
        Project_Description:
          "Ultra-slim multi-panel bi-fold doors creating seamless indoor-outdoor transition, custom acoustic interior partitions, and motorized architectural roof skylights.",
        Project_Images: [
          "/assets/about/pavilion.jpg",
          "/assets/products/roof-skylight.jpg",
          "/assets/products/window.jpg",
        ],
        Location: "Kandy, Sri Lanka",
        Client_Name: "ArcVision Design Studio",
        Client_Email: "",
        Client_Number: "",
        Client_Company: "ArcVision Design Studio",
        Project_CreatedAt: now.toISOString(),
        Project_FinishedDate: "2024-08-15T15:00:00.000Z",
        Budget: 6200000,
      },
      {
        ProjectID: 4,
        Project_Title: "Corporate HQ Acoustic Glass Partitions & Pivot Doors",
        Project_Description:
          "Frameless acoustic tempered glass partition suites with matte-black powder-coated aluminium perimeter channels, pivot entrance doors, and privacy smart glass integration.",
        Project_Images: [
          "/assets/products/partition.jpg",
          "/assets/products/showroom.jpg",
          "/assets/products/louvers.jpg",
        ],
        Location: "Rajagiriya, Colombo",
        Client_Name: "NovaTech Corporate Park",
        Client_Email: "",
        Client_Number: "",
        Client_Company: "NovaTech Corporate Park",
        Project_CreatedAt: now.toISOString(),
        Project_FinishedDate: "2024-07-20T17:00:00.000Z",
        Budget: 4800000,
      },
    ],
    orders: [],
    rfqs: [],
    feedbacks: normalizeCustomerFeedbackList(DEFAULT_CUSTOMER_FEEDBACKS).map((fb, idx) => ({
      ...fb,
      Feed_backId: fb.Feed_backId || idx + 1,
    })),
    chatbotFaqs: DEFAULT_CHATBOT_FAQS.map((f) => ({ ...f })),
    relatedPortals: normalizeRelatedPortals(RELATED_PORTALS),
    notifications: [],
    contactInquiries: [],
    suppliers: DEFAULT_SUPPLIERS.map((s) => ({ ...s })),
    purchaseOrders: DEFAULT_PURCHASE_ORDERS.map((po) => ({ ...po, items: po.items.map((i) => ({ ...i })) })),
    paymentTransactions: [],
    interiorShowcases: DEFAULT_INTERIOR_SHOWCASES.map((sc) => ({ ...sc, hotspots: sc.hotspots.map((h) => ({ ...h })) })),
    customizationOptions: DEFAULT_CUSTOMIZATION_OPTIONS.map((co) => ({ ...co })),
    tradeApplications: [],
    crmCases: [],
    serviceTickets: [
      {
        id: 1,
        ticketNumber: "SRV-2026-001",
        orderId: null,
        customerUserId: 1,
        customerName: "Amari Silva (Director Residence)",
        customerEmail: "director@innovista.lk",
        serviceType: "INSTALLATION",
        status: "SCHEDULED",
        priority: "HIGH",
        siteAddress: "No. 45, Horton Place, Colombo 07",
        preferredDate: new Date(Date.now() + 48 * 3600_000).toISOString(),
        scheduledDate: new Date(Date.now() + 48 * 3600_000).toISOString(),
        assignedTechnicianName: "Ruwan Jayawardena (Senior Master Fabricator)",
        assignedTechnicianPhone: "+94 77 123 9884",
        issueDescription: "White-glove delivery, room placement, and structural anchoring of Luna dining suite and motorized partition dampers.",
        resolutionNotes: "Tools, laser levels, and anti-scratch floor pads prepared.",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ],
    warranties: [
      {
        id: 1,
        warrantyCode: "WAR-FURN-2026-001",
        orderId: 1,
        customerUserId: 1,
        productId: "white-fabric-sofa",
        productName: "White Fabric Sofa",
        durationMonths: 60,
        startDate: new Date().toISOString(),
        expiryDate: new Date(Date.now() + 60 * 30 * 24 * 3600_000).toISOString(),
        coverageTerms: "5-Year Structural Beechwood Frame & Upholstery Warranty with complimentary bi-annual inspection.",
        status: "ACTIVE",
        createdAt: new Date().toISOString(),
      },
    ],
    customerAssets: [
      {
        id: 1,
        assetTag: "AST-2026-0001",
        customerUserId: 1,
        customerEmail: `${(process.env.ADMIN_SEED_UID || "EMP-001").trim().toLowerCase()}@innovistafabriconix.lk`,
        customerName: `Administrator (${(process.env.ADMIN_SEED_UID || "EMP-001").trim()})`,
        orderId: 1,
        orderCode: "ORD-2026-1001",
        productId: "slim-slide-door-45",
        productName: "Slimline Thermal-Break Sliding Door System",
        variantLabel: "Matte Charcoal / Double Low-E 24mm",
        serialNumber: "SN-SLIM45-2026-8812",
        ownershipSource: "INNOVISTA_PURCHASE",
        verificationStatus: "VERIFIED",
        purchaseDate: new Date(Date.now() - 86400_000 * 45).toISOString(),
        handoverDate: new Date(Date.now() - 86400_000 * 30).toISOString(),
        externalRetailer: "",
        transferCode: null,
        status: "ACTIVE",
        locations: [
          {
            id: 1,
            assetId: 1,
            locationLabel: "Main Residence - Living Terrace",
            addressLine: "No. 45, Horton Place",
            city: "Colombo 07",
            floorOrRoom: "Ground Floor West Wing",
            isCurrent: true,
            effectiveFrom: new Date(Date.now() - 86400_000 * 30).toISOString(),
            notes: "Commissioned and laser-leveled at handover.",
          },
        ],
        components: [
          {
            id: 1,
            assetId: 1,
            componentName: "6063-T6 Thermal Break Aluminium Frame",
            componentType: "STRUCTURAL_FRAME",
            serialOrBatch: "BATCH-6063-09A",
            supplierName: "AluProfile Systems",
            warrantyMonths: 60,
            conditionStatus: "OPTIMAL",
          },
          {
            id: 2,
            assetId: 1,
            componentName: "Stainless Tandem Sliding Rollers & Multi-Point Lock",
            componentType: "HARDWARE_MECHANISM",
            serialOrBatch: "NL-ROLL-442",
            supplierName: "NordicLock Hardware Systems",
            warrantyMonths: 24,
            conditionStatus: "OPTIMAL",
          },
        ],
        documents: [
          {
            id: 1,
            assetId: 1,
            docType: "HANDOVER",
            title: "Signed Site Commissioning & Handover Report",
            fileUrl: "/assets/products/door.jpg",
            uploadedAt: new Date(Date.now() - 86400_000 * 30).toISOString(),
          },
        ],
        events: [
          {
            id: 1,
            assetId: 1,
            eventType: "HANDOVER_COMPLETED",
            summary: "Product commissioned and registered to customer ownership register.",
            actorEmail: "ruwan.tech@innovistafabriconix.lk",
            metadata: { orderCode: "ORD-2026-1001" },
            createdAt: new Date(Date.now() - 86400_000 * 30).toISOString(),
          },
        ],
        createdAt: new Date(Date.now() - 86400_000 * 30).toISOString(),
        updatedAt: new Date(Date.now() - 86400_000 * 30).toISOString(),
      },
    ],
    warrantyRules: DEFAULT_WARRANTY_RULES.map((r) => ({ ...r })),
    warrantyCertificates: [
      {
        id: 1,
        certificateNumber: "CERT-2026-0001",
        assetId: 1,
        orderId: 1,
        customerUserId: 1,
        customerEmail: `${(process.env.ADMIN_SEED_UID || "EMP-001").trim().toLowerCase()}@innovistafabriconix.lk`,
        customerName: `Administrator (${(process.env.ADMIN_SEED_UID || "EMP-001").trim()})`,
        productId: "slim-slide-door-45",
        productName: "Slimline Thermal-Break Sliding Door System",
        variantLabel: "Matte Charcoal / Double Low-E 24mm",
        warrantyProvider: "Innovista Fabriconix Engineering Assurance",
        periods: [
          {
            periodLabel: "Structural Frame Warranty",
            componentType: "STRUCTURAL_FRAME",
            durationMonths: 60,
            startDate: new Date(Date.now() - 86400_000 * 30).toISOString(),
            expiryDate: new Date(Date.now() + 86400_000 * 1795).toISOString(),
            status: "ACTIVE",
          },
          {
            periodLabel: "Surface Coating Warranty",
            componentType: "SURFACE_FINISH",
            durationMonths: 120,
            startDate: new Date(Date.now() - 86400_000 * 30).toISOString(),
            expiryDate: new Date(Date.now() + 86400_000 * 3620).toISOString(),
            status: "ACTIVE",
          },
          {
            periodLabel: "Hardware & Moving Parts",
            componentType: "HARDWARE_MECHANISM",
            durationMonths: 24,
            startDate: new Date(Date.now() - 86400_000 * 30).toISOString(),
            expiryDate: new Date(Date.now() + 86400_000 * 700).toISOString(),
            status: "ACTIVE",
          },
        ],
        coverageTerms: "Multi-tier architectural warranty covering structural alloy, Qualicoat finish, and precision rollers.",
        exclusions: ["Impact or storm damage", "Unauthorized structural alterations", "Abrasive chemical cleaning"],
        claimProcedure: "Submit claim with asset tag and daylight photos inside Customer Portal -> Warranties.",
        policySnapshot: {
          capturedAt: new Date(Date.now() - 86400_000 * 30).toISOString(),
          ruleCodes: ["WR-STRUCT-60M", "WR-FINISH-120M", "WR-HW-24M"],
          installationVerified: true,
        },
        status: "ACTIVE",
        issuedAt: new Date(Date.now() - 86400_000 * 30).toISOString(),
        expiryDate: new Date(Date.now() + 86400_000 * 3620).toISOString(),
      },
    ],
    warrantyClaims: [],
    maintenancePlans: [
      {
        id: 1,
        planCode: "MNT-2026-001",
        assetId: 1,
        customerUserId: 1,
        customerEmail: `${(process.env.ADMIN_SEED_UID || "EMP-001").trim().toLowerCase()}@innovistafabriconix.lk`,
        productId: "slim-slide-door-45",
        productName: "Slimline Thermal-Break Sliding Door System",
        basis: "MANUFACTURER_INSTRUCTION",
        intervalDays: 180,
        nextDueDate: new Date(Date.now() + 86400_000 * 21).toISOString(),
        lastCompletedDate: new Date(Date.now() - 86400_000 * 159).toISOString(),
        reminderSentAt: null,
        recommendedTasks: [
          "Vacuum bottom sliding drainage tracks and clear weep slots",
          "Inspect EPDM acoustic gaskets and apply silicone conditioner",
          "Lubricate multi-point locking cams with dry PTFE spray",
        ],
        status: "DUE_SOON",
        records: [
          {
            id: "MREC-101",
            performedAt: new Date(Date.now() - 86400_000 * 159).toISOString(),
            technicianName: "Ruwan Jayawardena",
            summary: "Initial 6-month post-handover track calibration and gasket conditioning.",
            serviceReportUrl: "/assets/products/door.jpg",
            recommendations: "Keep coastal salt buildup cleared every 3 months.",
            conditionScore: 5,
          },
        ],
        createdAt: new Date(Date.now() - 86400_000 * 160).toISOString(),
      },
    ],
    serviceBookings: [],
    technicians: DEFAULT_TECHNICIANS.map((t) => ({ ...t, skills: [...t.skills], qualifications: [...t.qualifications], serviceRegions: [...t.serviceRegions], workHistory: [...t.workHistory] })),
    spareParts: DEFAULT_SPARE_PARTS.map((p) => ({ ...p, compatibleModels: [...p.compatibleModels] })),
    customerComplaints: [],
    crmFollowUpTasks: [],
    notificationTemplates: DEFAULT_NOTIFICATION_TEMPLATES.map((t) => ({ ...t, variables: [...t.variables] })),
    notificationPreferences: [],
    messageJobs: [],
    deliveryEvents: [],
    suppressionList: [],
    channelGovernance: JSON.parse(JSON.stringify(DEFAULT_CHANNEL_GOVERNANCE)),
    marketingAutomations: DEFAULT_MARKETING_WORKFLOWS.map((w) => ({ ...w })),
    productAlerts: [],
    productViews: [],
    corporateAccounts: DEFAULT_CORPORATE_ACCOUNTS.map((a) => ({ ...a })),
    corporateMembers: DEFAULT_CORPORATE_MEMBERS.map((m) => ({ ...m })),
    corporatePurchaseOrders: DEFAULT_CORPORATE_POS.map((po) => ({ ...po, items: po.items.map((i) => ({ ...i })) })),
    corporateStatements: [],
    systemValidationRuns: [],
    deploymentReleases: DEFAULT_DEPLOYMENT_RELEASES.map((r) => ({ ...r })),
    backgroundWorkers: DEFAULT_BACKGROUND_WORKERS.map((w) => ({ ...w })),
    pilotCustomers: DEFAULT_PILOT_CUSTOMERS.map((p) => ({ ...p })),
    improvementRegister: DEFAULT_IMPROVEMENT_REGISTER.map((i) => ({ ...i })),
    cmsDocs: new Map<string, Record<string, unknown>>(),
  };

  store.nextFeedbackId =
    store.feedbacks.reduce((max, fb) => Math.max(max, Number(fb.Feed_backId || 0)), 0) + 1;

  const defaultSiteSettings = normalizeSiteContactSettings({
    phone: process.env.CONTACT_PHONE || DEFAULT_SITE_CONTACT_SETTINGS.phone,
    whatsapp: process.env.WHATSAPP_NUMBER || DEFAULT_SITE_CONTACT_SETTINGS.whatsapp,
    email: process.env.CONTACT_EMAIL || DEFAULT_SITE_CONTACT_SETTINGS.email,
  });

  store.cmsDocs.set("about_cms", {
    slideshowSpeedMs: DEFAULT_SLIDESHOW_SPEED_MS,
    journeySpeedMs: DEFAULT_JOURNEY_SPEED_MS,
    feedbackSpeedMs: DEFAULT_FEEDBACK_SPEED_MS,
    partnersRibbonSpeed: DEFAULT_PARTNERS_RIBBON_SPEED,
    clientsRibbonSpeed: DEFAULT_CLIENTS_RIBBON_SPEED,
    heroSlides: DEFAULT_HERO_SLIDES,
    vision: DEFAULT_ABOUT_SECTIONS.vision,
    mission: DEFAULT_ABOUT_SECTIONS.mission,
    directorMessage: DEFAULT_DIRECTOR_MESSAGE,
    teamMembers: DEFAULT_TEAM_MEMBERS,
    journeyMilestones: DEFAULT_JOURNEY_MILESTONES,
    partners: DEFAULT_PARTNERS,
    clients: DEFAULT_CLIENTS,
    clientFeedbacks: DEFAULT_CLIENT_FEEDBACKS,
    heroTheme: { ...DEFAULT_HERO_THEME },
  });
  store.cmsDocs.set(
    "product_landing_cms",
    normalizeProductLandingCms(DEFAULT_PRODUCT_LANDING_CMS) as unknown as Record<string, unknown>
  );
  store.cmsDocs.set("page_hero_themes", DEFAULT_PAGE_HERO_THEMES as unknown as Record<string, unknown>);
  store.cmsDocs.set("category_hero_themes", {});
  store.cmsDocs.set("page_ads_cms", DEFAULT_PAGE_ADS_CMS as unknown as Record<string, unknown>);
  store.cmsDocs.set(
    "top_ribbon_cms",
    normalizeTopRibbonCms(DEFAULT_TOP_RIBBON_CMS) as unknown as Record<string, unknown>
  );
  store.cmsDocs.set("ad_approval_queue", DEFAULT_AD_APPROVAL_QUEUE as unknown as Record<string, unknown>);
  store.cmsDocs.set("blogger_config", DEFAULT_BLOGGER_CONFIG as unknown as Record<string, unknown>);
  store.cmsDocs.set("site_settings", defaultSiteSettings as unknown as Record<string, unknown>);
  store.cmsDocs.set("chatbot_config", DEFAULT_CHATBOT_CONFIG as unknown as Record<string, unknown>);
  store.cmsDocs.set("site_visit_blocked_keys", { blockedKeys: [] });
  store.cmsDocs.set(
    "home_slideshow",
    normalizeHomeSlideshowCms(DEFAULT_HOME_SLIDESHOW_CMS) as unknown as Record<string, unknown>
  );
  store.cmsDocs.set(
    "home_services",
    normalizeHomeServicesCms(DEFAULT_HOME_SERVICES_CMS) as unknown as Record<string, unknown>
  );
  store.cmsDocs.set(
    "home_featured_products",
    normalizeHomeFeaturedProductsCms(
      DEFAULT_HOME_FEATURED_PRODUCTS_CMS
    ) as unknown as Record<string, unknown>
  );
  store.cmsDocs.set("news_articles", { articles: NEWS_ARTICLES });
  store.cmsDocs.set("resources_content", {
    attachments: RESOURCE_ATTACHMENTS,
    guidelines: ENGINEERING_GUIDELINES,
    faqs: RESOURCE_FAQS,
  });
  store.cmsDocs.set("contact_directory", {
    departments: CONTACT_DEPARTMENTS,
    locations: CONTACT_LOCATIONS,
  });

  const seenUrls = new Set<string>();
  const seedAsset = (url: string, title: string, scope: string) => {
    const clean = (url || "").trim();
    if (!clean || seenUrls.has(clean)) return;
    seenUrls.add(clean);
    store.mediaAssets.push({
      id: store.nextMediaId++,
      kind: inferMediaKindFromUrlOrMime(clean),
      sourceType: inferSourceTypeFromUrl(clean),
      title,
      originalName: clean.split("/").pop() || "asset",
      storageKey: clean.startsWith("/uploads/") ? clean.replace(/^\/+/, "") : "",
      publicUrl: clean,
      mimeType: "",
      fileSizeBytes: null,
      altText: title,
      entityScope: scope,
      uploadedByUserId: null,
      createdAt: now,
    });
  };

  store.categories.forEach((c) => seedAsset(c.coverImage, c.name, "category"));
  store.products.forEach((p) =>
    p.Design_Image.forEach((img, i) => seedAsset(img, `${p.Design_Name} #${i + 1}`, "product"))
  );
  store.projects.forEach((p) =>
    p.Project_Images.forEach((img, i) => seedAsset(img, `${p.Project_Title} #${i + 1}`, "project"))
  );
  store.blogPosts.forEach((b) => seedAsset(b.coverImage, b.title, "blog"));

  return store;
}

export function getMemoryStore(): MemoryStoreState {
  if (!global._innovistaMemoryStore) {
    global._innovistaMemoryStore = createInitialStore();
  }
  return global._innovistaMemoryStore;
}
