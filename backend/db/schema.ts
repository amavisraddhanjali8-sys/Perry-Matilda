import { relations, sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

// ============================================================================
// 1. USERS (Admin, Staff, and Customer Accounts linked with Firebase Auth)
// ============================================================================
export const users = pgTable(
  "users",
  {
    id: serial("id").primaryKey(),
    uid: text("uid").notNull().unique(), // Firebase Auth UID or deterministic internal UID
    username: text("username").unique(), // Optional unique username for login & status recognition
    name: text("name").notNull(),
    email: text("email").notNull().unique(),
    phone: text("phone").default(""),
    company: text("company").default(""),
    role: text("role").notNull().default("customer"), // 'admin' | 'staff' | 'product_manager' | 'catalogue_manager' | 'advertising_manager' | 'customer'
    passwordHash: text("password_hash"),
    avatarUrl: text("avatar_url").default(""),
    isVerified: boolean("is_verified").notNull().default(false), // Admin verification state
    emailVerified: boolean("email_verified").notNull().default(false),
    accountStatus: text("account_status").notNull().default("ACTIVE"), // 'ACTIVE' | 'SUSPENDED'
    emailVerificationTokenHash: text("email_verification_token_hash"),
    emailVerificationCodeHash: text("email_verification_code_hash"),
    emailVerificationExpiresAt: timestamp("email_verification_expires_at", {
      withTimezone: true,
    }),
    totpSecretEncrypted: text("totp_secret_encrypted"),
    totpEnabled: boolean("totp_enabled").notNull().default(false),
    failedLoginAttempts: integer("failed_login_attempts").notNull().default(0),
    lockedUntil: timestamp("locked_until", { withTimezone: true }),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
    lastLoginIp: text("last_login_ip").default(""),
    isActive: boolean("is_active").notNull().default(true),
    authProvider: text("auth_provider").notNull().default("local"), // 'local' | 'firebase'
    lastPasswordChangedAt: timestamp("last_password_changed_at", { withTimezone: true }),
    suspendedAt: timestamp("suspended_at", { withTimezone: true }),
    suspensionReason: text("suspension_reason").default(""),
    notes: text("notes").default(""),
    businessTier: text("business_tier").notNull().default("REGULAR"), // 'REGULAR' | 'CORPORATE' | 'ARCHITECT' | 'DESIGNER' | 'CONTRACTOR' | 'HOTEL' | 'WHOLESALER'
    tradeStatus: text("trade_status").notNull().default("NONE"), // 'NONE' | 'PENDING_REVIEW' | 'VERIFIED' | 'REJECTED'
    taxNumber: text("tax_number").default(""),
    creditLimit: numeric("credit_limit", { precision: 12, scale: 2 }).default("0.00"),
    tradeDiscountPercent: integer("trade_discount_percent").default(0),
    purchaseGoods: jsonb("purchase_goods").$type<string[]>().notNull().default([]),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_users_role").on(table.role),
    index("idx_users_account_status").on(table.accountStatus),
    index("idx_users_email_verified").on(table.emailVerified),
    index("idx_users_email_verify_token").on(table.emailVerificationTokenHash),
    index("idx_users_created_at").on(table.createdAt),
    check(
      "chk_users_role",
      sql`${table.role} IN ('admin', 'staff', 'product_manager', 'catalogue_manager', 'advertising_manager', 'customer')`
    ),
    check("chk_users_account_status", sql`${table.accountStatus} IN ('ACTIVE', 'SUSPENDED')`),
    check("chk_users_failed_attempts", sql`${table.failedLoginAttempts} >= 0`),
  ]
);

// ============================================================================
// 1B. USER SESSIONS (Tracked & Revocable Refresh Tokens + Device Audit)
// ============================================================================
export const userSessions = pgTable(
  "user_sessions",
  {
    id: serial("id").primaryKey(),
    sessionKey: text("session_key").notNull().unique(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull().unique(),
    mfaVerified: boolean("mfa_verified").notNull().default(false),
    ipAddress: text("ip_address").default(""),
    userAgent: text("user_agent").default(""),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_user_sessions_user_id").on(table.userId),
    index("idx_user_sessions_expires_at").on(table.expiresAt),
  ]
);

// ============================================================================
// 1C. ADMIN SECRET CONFIGS (Encrypted Admin Step-3 Key Config, Isolated from CMS)
// ============================================================================
export const adminSecretConfigs = pgTable("admin_secret_configs", {
  id: serial("id").primaryKey(),
  configKey: text("config_key").notNull().unique().default("primary"),
  encryptedKey: text("encrypted_key").notNull(),
  keyHash: text("key_hash").notNull(),
  rotationCount: integer("rotation_count").notNull().default(0),
  updatedByUserId: integer("updated_by_user_id").references(() => users.id, {
    onDelete: "set null",
  }),
  updatedByEmail: text("updated_by_email").notNull().default("system"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ============================================================================
// 1D. SECURITY CHALLENGES (CAPTCHA, Admin MFA Step-Up, Email/Reset Tokens)
// ============================================================================
export const securityChallenges = pgTable(
  "security_challenges",
  {
    id: serial("id").primaryKey(),
    challengeId: text("challenge_id").notNull().unique(),
    purpose: text("purpose").notNull(), // 'CAPTCHA' | 'ADMIN_MFA' | 'ADMIN_SECRET_KEY' | 'EMAIL_VERIFY' | 'PASSWORD_RESET'
    userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
    identifier: text("identifier").default(""),
    answerHash: text("answer_hash").notNull(),
    attempts: integer("attempts").notNull().default(0),
    maxAttempts: integer("max_attempts").notNull().default(5),
    consumed: boolean("consumed").notNull().default(false),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_security_challenges_purpose_exp").on(table.purpose, table.expiresAt),
    index("idx_security_challenges_user_id").on(table.userId),
    index("idx_security_challenges_consumed").on(table.consumed),
  ]
);

// ============================================================================
// 1E. WEB AUDIT LOGS (Comprehensive Security & Operations Trail for CSV Export)
// ============================================================================
export const auditLogs = pgTable(
  "audit_logs",
  {
    id: serial("id").primaryKey(),
    eventId: text("event_id").notNull().unique(),
    actorUserId: integer("actor_user_id").references(() => users.id, { onDelete: "set null" }),
    actorEmail: text("actor_email").default(""),
    actorRole: text("actor_role").default("anonymous"),
    targetUserId: integer("target_user_id").references(() => users.id, { onDelete: "set null" }),
    targetIdentifier: text("target_identifier").default(""),
    action: text("action").notNull(),
    category: text("category").notNull().default("AUTH"), // 'AUTH' | 'SECURITY' | 'ACCOUNT' | 'ADMIN' | 'COMMERCE' | 'CHATBOT' | 'SYSTEM'
    status: text("status").notNull().default("SUCCESS"), // 'SUCCESS' | 'FAILURE' | 'BLOCKED' | 'INFO' | 'PENDING'
    severity: text("severity").notNull().default("INFO"), // 'INFO' | 'LOW' | 'MEDIUM' | 'WARNING' | 'HIGH' | 'CRITICAL'
    accountClassification: text("account_classification").default(""),
    ipAddress: text("ip_address").default(""),
    userAgent: text("user_agent").default(""),
    details: text("details").default(""),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_audit_logs_cat_created").on(table.category, table.createdAt),
    index("idx_audit_logs_action").on(table.action),
    index("idx_audit_logs_actor_user_id").on(table.actorUserId),
    index("idx_audit_logs_target_user").on(table.targetUserId),
    index("idx_audit_logs_status").on(table.status),
    index("idx_audit_logs_severity").on(table.severity),
    index("idx_audit_logs_created_at").on(table.createdAt),
  ]
);

// ============================================================================
// 2. MEDIA ASSETS (Unified Uploaded Files + External Links + Local Presets)
// ============================================================================
export const mediaAssets = pgTable(
  "media_assets",
  {
    id: serial("id").primaryKey(),
    kind: text("kind").notNull().default("IMAGE"), // 'IMAGE' | 'VIDEO' | 'DOCUMENT'
    sourceType: text("source_type").notNull().default("UPLOAD"), // 'UPLOAD' | 'EXTERNAL_URL' | 'PRESET'
    title: text("title").default(""),
    originalName: text("original_name").default(""),
    storageKey: text("storage_key").default(""),
    publicUrl: text("public_url").notNull(),
    mimeType: text("mime_type").default(""),
    fileSizeBytes: integer("file_size_bytes"),
    altText: text("alt_text").default(""),
    entityScope: text("entity_scope").default("general"), // 'product' | 'category' | 'blog' | 'project' | 'cms' | 'chatbot' | 'rfq' | 'general'
    uploadedByUserId: integer("uploaded_by_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_media_assets_public_url").on(table.publicUrl),
    index("idx_media_assets_scope").on(table.entityScope),
    index("idx_media_assets_kind").on(table.kind),
    index("idx_media_assets_uploaded_by").on(table.uploadedByUserId),
  ]
);

// ============================================================================
// 3. CATEGORIES (Architectural Aluminium & Glazing System Categories)
// ============================================================================
export const categories = pgTable(
  "categories",
  {
    id: serial("id").primaryKey(),
    categoryKey: text("category_key").notNull().unique(), // Matches legacy CategoryID ('doors', 'windows', etc.)
    name: text("name").notNull(),
    slug: text("slug").notNull().unique(),
    tagline: text("tagline").notNull().default(""),
    description: text("description").notNull().default(""),
    coverAssetId: integer("cover_asset_id").references(() => mediaAssets.id, {
      onDelete: "set null",
    }),
    coverImage: text("cover_image").notNull().default(""),
    featured: boolean("featured").notNull().default(false),
    displayOrder: integer("display_order").notNull().default(0),
    slideshowSpeedMs: integer("slideshow_speed_ms").notNull().default(5500),
    heroSlides: jsonb("hero_slides")
      .$type<Array<{ id: string; headline: string; subheadline: string; image: string }>>()
      .notNull()
      .default([]),
    specHighlights: jsonb("spec_highlights").$type<string[]>().notNull().default([]),
    heroTheme: jsonb("hero_theme").$type<Record<string, unknown> | null>(),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_categories_featured_order").on(table.featured, table.displayOrder),
    index("idx_categories_is_active").on(table.isActive),
  ]
);

// ============================================================================
// 4. PRODUCTS (Architectural Designs, Specs, Accessories, FAQs & Related)
// ============================================================================
export const products = pgTable(
  "products",
  {
    id: serial("id").primaryKey(),
    legacyDesignId: text("legacy_design_id").unique(),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    description: text("description").notNull().default(""),
    price: numeric("price", { precision: 12, scale: 2 }),
    primaryCategoryId: integer("primary_category_id").references(() => categories.id, {
      onDelete: "set null",
    }),
    coverAssetId: integer("cover_asset_id").references(() => mediaAssets.id, {
      onDelete: "set null",
    }),
    colors: jsonb("colors").$type<string[]>().notNull().default([]),
    sizes: jsonb("sizes").$type<string[]>().notNull().default([]),
    blogPostRefs: jsonb("blog_post_refs").$type<string[]>().notNull().default([]),
    features: jsonb("features").$type<string[]>().notNull().default([]),
    configurations: jsonb("configurations").$type<string[]>().notNull().default([]),
    featureTable: jsonb("feature_table").$type<{
      title: string;
      headers: string[];
      rows: string[][];
    } | null>(),
    performance: jsonb("performance").$type<Record<string, string> | null>(),
    downloads: jsonb("downloads")
      .$type<Array<{ id: string; title: string; fileType: "PDF" | "CAD"; url: string }>>()
      .notNull()
      .default([]),
    certifications: jsonb("certifications")
      .$type<Array<Record<string, string>>>()
      .notNull()
      .default([]),
    certificationImages: jsonb("certification_images")
      .$type<Array<{ id: string; title: string; image: string }>>()
      .notNull()
      .default([]),
    accessoriesHeading: text("accessories_heading").default(""),
    accessoriesTagline: text("accessories_tagline").default(""),
    accessoriesSlideshowSpeedMs: integer("accessories_slideshow_speed_ms").default(4000),
    accessoriesRibbonSpeed: integer("accessories_ribbon_speed").default(45),
    accessories: jsonb("accessories").$type<Array<Record<string, unknown>>>().notNull().default([]),
    faqs: jsonb("faqs")
      .$type<Array<{ id: string; question: string; answer: string }>>()
      .notNull()
      .default([]),
    advantages: jsonb("advantages")
      .$type<Array<{ id: string; title: string; description: string; image: string }>>()
      .notNull()
      .default([]),
    customizations: jsonb("customizations")
      .$type<Array<{ id: string; category: string; title: string; description: string }>>()
      .notNull()
      .default([]),
    partnerServices: jsonb("partner_services")
      .$type<Array<{ id: string; step: string; title: string; description: string }>>()
      .notNull()
      .default([]),
    partnerServiceBannerAssetId: integer("partner_service_banner_asset_id").references(
      () => mediaAssets.id,
      { onDelete: "set null" }
    ),
    partnerServiceBannerImage: text("partner_service_banner_image").default(""),
    clientShowcases: jsonb("client_showcases")
      .$type<Array<{ id: string; location: string; title: string; image: string }>>()
      .notNull()
      .default([]),
    relatedProductIds: jsonb("related_product_ids").$type<Array<string | number>>().notNull().default([]),
    keywords: jsonb("keywords").$type<string[]>().notNull().default([]),
    similarProductIds: jsonb("similar_product_ids").$type<Array<string | number>>().notNull().default([]),
    frequentlyBoughtTogetherIds: jsonb("frequently_bought_together_ids").$type<Array<string | number>>().notNull().default([]),
    locationPrices: jsonb("location_prices").$type<Array<Record<string, unknown>>>().notNull().default([]),
    giftConfig: jsonb("gift_config").$type<Record<string, unknown> | null>(),
    bundleConfig: jsonb("bundle_config").$type<Record<string, unknown> | null>(),
    vouchers: jsonb("vouchers").$type<Array<Record<string, unknown>>>().notNull().default([]),
    videos: jsonb("videos").$type<Array<Record<string, unknown>>>().notNull().default([]),
    itemDetails: jsonb("item_details").$type<Record<string, string>>().notNull().default({}),
    measurements: jsonb("measurements").$type<Record<string, string>>().notNull().default({}),
    additionalDetails: jsonb("additional_details").$type<Record<string, string>>().notNull().default({}),
    whatInBox: jsonb("what_in_box").$type<string[]>().notNull().default([]),
    sustainabilityFeatures: jsonb("sustainability_features").$type<string[]>().notNull().default([]),
    compatibilityNotice: jsonb("compatibility_notice").$type<Record<string, string> | null>(),
    boughtCountLabel: text("bought_count_label").default(""),
    sku: text("sku").default(""),
    isFeatured: boolean("is_featured").notNull().default(false),
    isActive: boolean("is_active").notNull().default(true),
    stockStatus: text("stock_status").notNull().default("IN_STOCK"),
    leadTimeDays: integer("lead_time_days"),
    warrantySummary: text("warranty_summary").default(""),
    sortOrder: integer("sort_order").notNull().default(0),
    createdByUserId: integer("created_by_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_products_slug").on(table.slug),
    index("idx_products_primary_category").on(table.primaryCategoryId),
    index("idx_products_active_sort").on(table.isActive, table.sortOrder),
    index("idx_products_featured").on(table.isFeatured),
    index("idx_products_updated_at").on(table.updatedAt),
  ]
);

export const productCategories = pgTable(
  "product_categories",
  {
    productId: integer("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    categoryId: integer("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "cascade" }),
  },
  (table) => [
    primaryKey({ columns: [table.productId, table.categoryId] }),
    index("idx_product_categories_cat").on(table.categoryId),
  ]
);

export const productImages = pgTable(
  "product_images",
  {
    id: serial("id").primaryKey(),
    productId: integer("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    mediaAssetId: integer("media_asset_id").references(() => mediaAssets.id, {
      onDelete: "set null",
    }),
    imageUrl: text("image_url").notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("idx_product_images_prod_order").on(table.productId, table.sortOrder)]
);

// ============================================================================
// 5. APPOINTMENTS, TIME SLOTS, DATES, BLOCKS & MONTHLY TEMPLATES (Site Visits)
// ============================================================================
export const appointmentSlots = pgTable("appointment_slots", {
  id: serial("id").primaryKey(),
  slotKey: text("slot_key").notNull().unique(), // e.g. 'slot-0930'
  slotTime: text("slot_time").notNull(), // HH:mm (24h)
  endTime: text("end_time").notNull(), // HH:mm (24h)
  label: text("label").notNull(), // e.g. '09:30 AM'
  available: boolean("available").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const appointmentDates = pgTable("appointment_dates", {
  visitDate: text("visit_date").primaryKey(), // YYYY-MM-DD
  available: boolean("available").notNull().default(true),
  note: text("note").notNull().default(""),
  isCustom: boolean("is_custom").notNull().default(false),
  customSlots: jsonb("custom_slots")
    .$type<Array<{ id: string; time: string; endTime: string; label: string; available: boolean }>>()
    .default([]),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const appointmentSlotBlocks = pgTable(
  "appointment_slot_blocks",
  {
    id: serial("id").primaryKey(),
    blockKey: text("block_key").notNull().unique(), // '${visitDate}|${slotTime}'
    visitDate: text("visit_date").notNull(),
    slotTime: text("slot_time").notNull(),
    reason: text("reason").notNull().default(""),
    blockedByUserId: integer("blocked_by_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("idx_appointment_slot_blocks_date").on(table.visitDate)]
);

export const appointmentMonthlyTemplates = pgTable("appointment_monthly_templates", {
  monthKey: text("month_key").primaryKey(), // YYYY-MM
  activeWeekdays: jsonb("active_weekdays").$type<number[]>().notNull().default([1, 2, 3, 4, 5, 6]),
  closedDates: jsonb("closed_dates").$type<string[]>().notNull().default([]),
  slots: jsonb("slots")
    .$type<Array<{ id: string; time: string; endTime: string; label: string; available: boolean }>>()
    .notNull()
    .default([]),
  note: text("note").notNull().default(""),
  updatedByUserId: integer("updated_by_user_id").references(() => users.id, {
    onDelete: "set null",
  }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const appointments = pgTable(
  "appointments",
  {
    id: serial("id").primaryKey(),
    bookingCode: text("booking_code").notNull().unique(), // e.g. 'SV-2041'
    slotId: integer("slot_id").references(() => appointmentSlots.id, {
      onDelete: "set null",
    }),
    visitDate: text("visit_date").notNull(), // YYYY-MM-DD
    slotTime: text("slot_time").notNull(), // HH:mm
    slotLabel: text("slot_label").notNull(),
    locationName: text("location_name").notNull(),
    visitorName: text("visitor_name").notNull(),
    visitorEmail: text("visitor_email").notNull(),
    visitorPhone: text("visitor_phone").notNull(),
    notes: text("notes").notNull().default(""),
    status: text("status").notNull().default("CONFIRMED"), // 'CONFIRMED' | 'COMPLETED' | 'CANCELLED' | 'PENDING'
    userId: integer("user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    assignedStaffId: integer("assigned_staff_id").references(() => users.id, {
      onDelete: "set null",
    }),
    calendarEventId: text("calendar_event_id").default(""),
    emailSent: boolean("email_sent").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    // Partial unique index: only active ('CONFIRMED' / 'PENDING') bookings lock a date+slot
    // so multiple historical CANCELLED or COMPLETED rows never trigger constraint collisions.
    uniqueIndex("uniq_appointment_date_slot_active")
      .on(table.visitDate, table.slotTime)
      .where(sql`${table.status} IN ('CONFIRMED', 'PENDING')`),
    index("idx_appointments_visit_date").on(table.visitDate),
    index("idx_appointments_status").on(table.status),
    index("idx_appointments_user_id").on(table.userId),
    index("idx_appointments_visitor_email").on(table.visitorEmail),
  ]
);

// ============================================================================
// 6. BLOG POSTS (Local + Blogger.com Sync)
// ============================================================================
export const blogPosts = pgTable(
  "blog_posts",
  {
    id: serial("id").primaryKey(),
    slugKey: text("slug_key").notNull().unique(),
    externalId: text("external_id"),
    title: text("title").notNull(),
    excerpt: text("excerpt").notNull().default(""),
    contentHtml: text("content_html").notNull().default(""),
    displayDate: text("display_date").notNull().default(""),
    publishedAt: text("published_at").notNull(),
    readTime: text("read_time").notNull().default("4 min read"),
    category: text("category").notNull().default("Engineering"),
    labels: jsonb("labels").$type<string[]>().notNull().default([]),
    authorName: text("author_name").notNull().default("Innovista Editorial"),
    authorUserId: integer("author_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    coverAssetId: integer("cover_asset_id").references(() => mediaAssets.id, {
      onDelete: "set null",
    }),
    coverImage: text("cover_image").notNull().default(""),
    source: text("source").notNull().default("local"), // 'local' | 'blogger'
    bloggerUrl: text("blogger_url").default(""),
    featured: boolean("featured").notNull().default(false),
    showOnHome: boolean("show_on_home").notNull().default(false),
    homeOrder: integer("home_order").notNull().default(0),
    seoTitle: text("seo_title").default(""),
    seoDescription: text("seo_description").default(""),
    isPublished: boolean("is_published").notNull().default(true),
    viewCount: integer("view_count").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_blog_posts_home").on(table.showOnHome, table.homeOrder),
    index("idx_blog_posts_category").on(table.category),
    index("idx_blog_posts_source").on(table.source),
    index("idx_blog_posts_published").on(table.publishedAt),
  ]
);

// ============================================================================
// 7. PROJECTS & PROJECT IMAGES
// ============================================================================
export const projects = pgTable(
  "projects",
  {
    id: serial("id").primaryKey(),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    location: text("location").notNull().default(""),
    clientName: text("client_name").notNull(),
    clientEmail: text("client_email").default(""),
    clientNumber: text("client_number").default(""),
    clientCompany: text("client_company").default(""),
    budget: numeric("budget", { precision: 14, scale: 2 }).notNull().default("0"),
    status: text("status").notNull().default("COMPLETED"),
    category: text("category").notNull().default("Residential"),
    isFeatured: boolean("is_featured").notNull().default(false),
    sortOrder: integer("sort_order").notNull().default(0),
    areaSqFt: integer("area_sq_ft"),
    finishedDate: text("finished_date"),
    createdByUserId: integer("created_by_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_projects_created_at").on(table.createdAt),
    index("idx_projects_status").on(table.status),
    index("idx_projects_featured").on(table.isFeatured),
  ]
);

export const projectImages = pgTable(
  "project_images",
  {
    id: serial("id").primaryKey(),
    projectId: integer("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    mediaAssetId: integer("media_asset_id").references(() => mediaAssets.id, {
      onDelete: "set null",
    }),
    imageUrl: text("image_url").notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (table) => [index("idx_project_images_proj_order").on(table.projectId, table.sortOrder)]
);

// ============================================================================
// 8. ORDERS, ORDER ITEMS & CUSTOM RFQs (RequestQuotePage)
// ============================================================================
export const orders = pgTable(
  "orders",
  {
    id: serial("id").primaryKey(),
    orderCode: text("order_code").notNull().unique(), // e.g. 'ORD-9201'
    customerUserId: integer("customer_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    orderStatus: text("order_status").notNull().default("PENDING"), // 'PENDING' | 'SEND' | 'VIEWORDER' | 'COMPLETED'
    clientName: text("client_name").notNull(),
    clientEmail: text("client_email").notNull(),
    clientNumber: text("client_number").default(""),
    customerCompany: text("customer_company").default(""),
    customerLogo: text("customer_logo").default(""),
    purchaseGoods: jsonb("purchase_goods").$type<string[]>().notNull().default([]),
    inquiryType: text("inquiry_type").notNull().default("Product Quote"),
    subject: text("subject").default(""),
    source: text("source").notNull().default("web"),
    assignedAdminId: integer("assigned_admin_id").references(() => users.id, {
      onDelete: "set null",
    }),
    notes: text("notes").default(""),
    currency: text("currency").notNull().default("LKR"),
    totalEstimatedAmount: numeric("total_estimated_amount", { precision: 14, scale: 2 }),
    paymentType: text("payment_type").notNull().default("FULL"), // 'FULL' | 'MILESTONE_ADVANCE' | 'TRADE_CREDIT' | 'INVOICE_NET30'
    depositPercent: integer("deposit_percent").notNull().default(100),
    depositAmount: numeric("deposit_amount", { precision: 14, scale: 2 }).default("0.00"),
    balanceDue: numeric("balance_due", { precision: 14, scale: 2 }).default("0.00"),
    paymentStatus: text("payment_status").notNull().default("PENDING"), // 'PENDING' | 'DEPOSIT_PAID' | 'PAID_IN_FULL' | 'REFUNDED'
    paymentMethod: text("payment_method").notNull().default("BANK_TRANSFER"), // 'BANK_TRANSFER' | 'CARD_ONLINE' | 'TRADE_CREDIT' | 'CORPORATE_INVOICE'
    tradeDiscountPercent: integer("trade_discount_percent").default(0),
    tradeDiscountAmount: numeric("trade_discount_amount", { precision: 14, scale: 2 }).default("0.00"),
    installationRequired: boolean("installation_required").notNull().default(false),
    shippingAddress: jsonb("shipping_address").$type<Record<string, unknown>>().notNull().default({}),
    orderDate: timestamp("order_date", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_orders_customer_user_id").on(table.customerUserId),
    index("idx_orders_assigned_admin").on(table.assignedAdminId),
    index("idx_orders_client_email").on(table.clientEmail),
    index("idx_orders_status").on(table.orderStatus),
    index("idx_orders_payment_status").on(table.paymentStatus),
    index("idx_orders_date").on(table.orderDate),
  ]
);

export const orderItems = pgTable(
  "order_items",
  {
    id: serial("id").primaryKey(),
    orderId: integer("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    productId: integer("product_id").references(() => products.id, {
      onDelete: "set null",
    }),
    designName: text("design_name").notNull(),
    designImage: text("design_image").default(""),
    productSlug: text("product_slug").default(""),
    selectedColor: text("selected_color").default(""),
    selectedSize: text("selected_size").default(""),
    customizationDetails: jsonb("customization_details").$type<Record<string, unknown>>().notNull().default({}),
    quantity: integer("quantity").notNull().default(1),
    unitPrice: numeric("unit_price", { precision: 12, scale: 2 }),
    subtotal: numeric("subtotal", { precision: 14, scale: 2 }),
    notes: text("notes").default(""),
  },
  (table) => [
    index("idx_order_items_order_id").on(table.orderId),
    index("idx_order_items_product_id").on(table.productId),
    check("chk_order_items_qty", sql`${table.quantity} > 0`),
  ]
);

export const rfqRequests = pgTable(
  "rfq_requests",
  {
    id: serial("id").primaryKey(),
    rfqCode: text("rfq_code").unique(),
    customerUserId: integer("customer_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    assignedAdminId: integer("assigned_admin_id").references(() => users.id, {
      onDelete: "set null",
    }),
    sourceSessionId: text("source_session_id").default(""),
    clientName: text("client_name").notNull(),
    contactPerson: text("contact_person").notNull(),
    email: text("email").notNull(),
    phone: text("phone").notNull(),
    clientWebsite: text("client_website").default(""),
    projectTitle: text("project_title").notNull(),
    location: text("location").notNull(),
    projectType: text("project_type").notNull(),
    projectReferenceNumber: text("project_reference_number").default(""),
    projectDescription: text("project_description").notNull(),
    installationConditions: text("installation_conditions").default(""),
    siteConstraints: text("site_constraints").default(""),
    standards: text("standards").default(""),
    qualityExpectations: text("quality_expectations").default(""),
    materialBrand: text("material_brand").default(""),
    colorCode: text("color_code").default(""),
    additionalFeatures: text("additional_features").default(""),
    interiorStyle: text("interior_style").default("Modern"),
    paymentConditions: text("payment_conditions").default(""),
    budget: text("budget").default(""),
    latestDeliveryDate: text("latest_delivery_date").default(""),
    proposedVisitDates: text("proposed_visit_dates").default(""),
    siteAddress: text("site_address").default(""),
    googleMapsLink: text("google_maps_link").default(""),
    estimatedQuoteAmount: numeric("estimated_quote_amount", { precision: 14, scale: 2 }),
    currency: text("currency").notNull().default("LKR"),
    adminNotes: text("admin_notes").default(""),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    status: text("status").notNull().default("NEW"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_rfq_requests_customer_user_id").on(table.customerUserId),
    index("idx_rfq_requests_assigned_admin").on(table.assignedAdminId),
    index("idx_rfq_requests_email").on(table.email),
    index("idx_rfq_requests_status").on(table.status),
    index("idx_rfq_requests_created_at").on(table.createdAt),
  ]
);

export const rfqAttachments = pgTable(
  "rfq_attachments",
  {
    id: serial("id").primaryKey(),
    rfqId: integer("rfq_id")
      .notNull()
      .references(() => rfqRequests.id, { onDelete: "cascade" }),
    mediaAssetId: integer("media_asset_id").references(() => mediaAssets.id, {
      onDelete: "set null",
    }),
    fileUrl: text("file_url").notNull(),
    fileName: text("file_name").notNull(),
    fileSizeBytes: integer("file_size_bytes"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("idx_rfq_attachments_rfq_id").on(table.rfqId)]
);

// ============================================================================
// 9. CUSTOMER FEEDBACKS, PORTALS, NOTIFICATIONS & CMS STORE
// ============================================================================
export const customerFeedbacks = pgTable(
  "customer_feedbacks",
  {
    id: serial("id").primaryKey(),
    customerUserId: integer("customer_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    productId: integer("product_id").references(() => products.id, {
      onDelete: "set null",
    }),
    customerName: text("customer_name").notNull(),
    companyName: text("company_name").notNull().default(""),
    customerRole: text("customer_role").notNull().default(""),
    avatarAssetId: integer("avatar_asset_id").references(() => mediaAssets.id, {
      onDelete: "set null",
    }),
    avatarUrl: text("avatar_url").notNull().default(""),
    designName: text("design_name").notNull().default(""),
    designRefId: text("design_ref_id").default(""),
    rating: integer("rating").notNull().default(5),
    comment: text("comment").notNull(),
    images: jsonb("images").$type<string[]>().notNull().default([]),
    showOnHome: boolean("show_on_home").notNull().default(true),
    displayOrder: integer("display_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_customer_feedbacks_product_id").on(table.productId),
    index("idx_customer_feedbacks_user_id").on(table.customerUserId),
    index("idx_customer_feedbacks_design_ref_id").on(table.designRefId),
    index("idx_customer_feedbacks_home_order").on(table.showOnHome, table.displayOrder),
    check("chk_customer_feedbacks_rating", sql`${table.rating} >= 1 AND ${table.rating} <= 5`),
  ]
);

export const relatedPortals = pgTable(
  "related_portals",
  {
    id: serial("id").primaryKey(),
    portalKey: text("portal_key").notNull().unique(),
    name: text("name").notNull(),
    category: text("category").notNull().default(""),
    summary: text("summary").notNull().default(""),
    url: text("url").notNull(),
    imageAssetId: integer("image_asset_id").references(() => mediaAssets.id, {
      onDelete: "set null",
    }),
    imageUrl: text("image_url").notNull(),
    isExternal: boolean("is_external").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (table) => [index("idx_related_portals_sort").on(table.sortOrder)]
);

export const notifications = pgTable(
  "notifications",
  {
    id: serial("id").primaryKey(),
    notifKey: text("notif_key").notNull().unique(),
    title: text("title").notNull(),
    body: text("body").notNull(),
    category: text("category").notNull().default("GENERAL"),
    relatedEntityType: text("related_entity_type").default(""),
    relatedEntityId: text("related_entity_id").default(""),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    userId: integer("user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    isRead: boolean("is_read").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_notifications_read_created").on(table.isRead, table.createdAt),
    index("idx_notifications_user_id").on(table.userId),
  ]
);

export const cmsDocuments = pgTable(
  "cms_documents",
  {
    key: text("key").primaryKey(), // Public/admin CMS payloads ('home_slideshow', 'about_cms', 'site_settings', 'chatbot_config', etc.)
    docType: text("doc_type").notNull().default("cms"), // 'cms' | 'config' | 'theme'
    isPublic: boolean("is_public").notNull().default(true),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
    updatedByUserId: integer("updated_by_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("idx_cms_documents_doc_type").on(table.docType)]
);

// ============================================================================
// 9B. CONTACT INQUIRIES (Normalized Consultation, Support & Callback Inquiries)
// ============================================================================
export const contactInquiries = pgTable(
  "contact_inquiries",
  {
    id: serial("id").primaryKey(),
    inquiryCode: text("inquiry_code").notNull().unique(),
    customerUserId: integer("customer_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    assignedAdminId: integer("assigned_admin_id").references(() => users.id, {
      onDelete: "set null",
    }),
    name: text("name").notNull(),
    email: text("email").notNull(),
    phone: text("phone").notNull().default(""),
    department: text("department").notNull().default("General Consultation"),
    intent: text("intent").notNull().default("General Consultation"),
    subject: text("subject").notNull().default(""),
    message: text("message").notNull().default(""),
    source: text("source").notNull().default("web"),
    status: text("status").notNull().default("NEW"), // 'NEW' | 'IN_PROGRESS' | 'RESOLVED' | 'ARCHIVED'
    ipAddress: text("ip_address").default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_contact_inquiries_status").on(table.status),
    index("idx_contact_inquiries_email").on(table.email),
    index("idx_contact_inquiries_created_at").on(table.createdAt),
    check(
      "chk_contact_inquiries_status",
      sql`${table.status} IN ('NEW', 'IN_PROGRESS', 'RESOLVED', 'ARCHIVED')`
    ),
  ]
);

// ============================================================================
// 10. INNOASSIST AI KNOWLEDGE BASE, WORKFLOWS, SESSIONS, LEADS & ANALYTICS
// ============================================================================
export const chatbotFaqs = pgTable(
  "chatbot_faqs",
  {
    id: serial("id").primaryKey(),
    faqKey: text("faq_key").notNull().unique(),
    question: text("question").notNull(),
    answer: text("answer").notNull(),
    category: text("category").notNull().default("General"),
    subcategory: text("subcategory").notNull().default(""),
    keywords: jsonb("keywords").$type<string[]>().notNull().default([]),
    alternativeQuestions: jsonb("alternative_questions").$type<string[]>().notNull().default([]),
    synonyms: jsonb("synonyms").$type<string[]>().notNull().default([]),
    relatedTopics: jsonb("related_topics").$type<string[]>().notNull().default([]),
    status: text("status").notNull().default("published"), // 'draft' | 'review' | 'approved' | 'published' | 'archived'
    translations: jsonb("translations")
      .$type<Partial<Record<"en" | "si" | "ta", { question?: string; answer?: string }>>>()
      .notNull()
      .default({}),
    attachments: jsonb("attachments")
      .$type<
        Array<{ id: string; fileName: string; fileUrl: string; mimeType?: string; sizeBytes?: number }>
      >()
      .notNull()
      .default([]),
    usageCount: integer("usage_count").notNull().default(0),
    helpfulCount: integer("helpful_count").notNull().default(0),
    lastMatchedAt: timestamp("last_matched_at", { withTimezone: true }),
    enabled: boolean("enabled").notNull().default(true),
    priority: integer("priority").notNull().default(5),
    createdByUserId: integer("created_by_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_chatbot_faqs_status_enabled_prio").on(table.status, table.enabled, table.priority),
    index("idx_chatbot_faqs_category").on(table.category),
  ]
);

export const chatbotKnowledgeRevisions = pgTable(
  "chatbot_knowledge_revisions",
  {
    id: serial("id").primaryKey(),
    faqId: integer("faq_id")
      .notNull()
      .references(() => chatbotFaqs.id, { onDelete: "cascade" }),
    faqKey: text("faq_key").notNull(),
    version: integer("version").notNull().default(1),
    status: text("status").notNull().default("published"),
    summary: text("summary").notNull().default("Updated knowledge entry"),
    editedByUserId: integer("edited_by_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    editedByName: text("edited_by_name").notNull().default("Admin"),
    editedAt: timestamp("edited_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_chatbot_kb_revisions_faq_id").on(table.faqId),
    index("idx_chatbot_kb_revisions_faq_key").on(table.faqKey),
  ]
);

export const chatbotDocuments = pgTable(
  "chatbot_documents",
  {
    id: serial("id").primaryKey(),
    docKey: text("doc_key").notNull().unique(),
    title: text("title").notNull(),
    category: text("category").notNull().default("Technical Catalogue"),
    subcategory: text("subcategory").notNull().default(""),
    language: text("language").notNull().default("all"), // 'all' | 'en' | 'si' | 'ta'
    mediaAssetId: integer("media_asset_id").references(() => mediaAssets.id, {
      onDelete: "set null",
    }),
    fileUrl: text("file_url").notNull(),
    fileName: text("file_name").notNull(),
    mimeType: text("mime_type").notNull().default("application/pdf"),
    fileSizeBytes: integer("file_size_bytes").notNull().default(0),
    summary: text("summary").notNull().default(""),
    extractedText: text("extracted_text").notNull().default(""),
    keywords: jsonb("keywords").$type<string[]>().notNull().default([]),
    status: text("status").notNull().default("published"),
    uploadedByUserId: integer("uploaded_by_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    uploadedBy: text("uploaded_by").notNull().default("Admin"),
    uploadedAt: timestamp("uploaded_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_chatbot_documents_status_lang").on(table.status, table.language),
    index("idx_chatbot_documents_category").on(table.category),
  ]
);

export const chatbotWorkflows = pgTable(
  "chatbot_workflows",
  {
    id: serial("id").primaryKey(),
    workflowKey: text("workflow_key").notNull().unique(),
    name: text("name").notNull(),
    intent: text("intent").notNull().default("general_inquiry"),
    category: text("category").notNull().default("General"),
    description: text("description").notNull().default(""),
    enabled: boolean("enabled").notNull().default(true),
    priority: integer("priority").notNull().default(5),
    triggerKeywords: jsonb("trigger_keywords").$type<string[]>().notNull().default([]),
    steps: jsonb("steps").$type<Array<Record<string, unknown>>>().notNull().default([]),
    completionAction: text("completion_action").notNull().default("create_lead"),
    completionMessage: text("completion_message").notNull().default(""),
    localizedCompletionMessages: jsonb("localized_completion_messages")
      .$type<Partial<Record<"en" | "si" | "ta", string>>>()
      .default({}),
    updatedByUserId: integer("updated_by_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_chatbot_workflows_enabled_prio").on(table.enabled, table.priority),
    index("idx_chatbot_workflows_intent").on(table.intent),
  ]
);

export const chatbotSessions = pgTable(
  "chatbot_sessions",
  {
    id: serial("id").primaryKey(),
    sessionId: text("session_id").notNull().unique(),
    sessionToken: text("session_token").notNull(),
    customerUserId: integer("customer_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    customerName: text("customer_name").notNull().default(""),
    customerEmail: text("customer_email").notNull().default(""),
    customerPhone: text("customer_phone").notNull().default(""),
    customerCompany: text("customer_company").notNull().default(""),
    language: text("language").notNull().default("en"),
    detectedIntent: text("detected_intent").notNull().default("general_inquiry"),
    activeWorkflowId: text("active_workflow_id"),
    activeWorkflowStepIndex: integer("active_workflow_step_index").notNull().default(0),
    collectedLead: jsonb("collected_lead").$type<Record<string, unknown>>().notNull().default({}),
    attachments: jsonb("attachments").$type<Array<Record<string, unknown>>>().notNull().default([]),
    mode: text("mode").notNull().default("ai"), // 'ai' | 'waiting_human' | 'human' | 'resolved'
    status: text("status").notNull().default("OPEN"), // 'OPEN' | 'WAITING_HUMAN' | 'IN_HUMAN_SUPPORT' | 'ESCALATED' | 'CLOSED'
    assignedAdminId: integer("assigned_admin_id").references(() => users.id, {
      onDelete: "set null",
    }),
    assignedAdminName: text("assigned_admin_name").default(""),
    assignedAdminEmail: text("assigned_admin_email").default(""),
    consecutiveFallbacks: integer("consecutive_fallbacks").notNull().default(0),
    leadCode: text("lead_code"),
    rating: integer("rating"),
    feedbackComment: text("feedback_comment").default(""),
    handoverCount: integer("handover_count").notNull().default(0),
    avgResponseTimeMs: integer("avg_response_time_ms").notNull().default(0),
    ipAddress: text("ip_address").default(""),
    userAgent: text("user_agent").default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    lastActivityAt: timestamp("last_activity_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_chatbot_sessions_status").on(table.status),
    index("idx_chatbot_sessions_mode").on(table.mode),
    index("idx_chatbot_sessions_last_activity").on(table.lastActivityAt),
    index("idx_chatbot_sessions_customer_email").on(table.customerEmail),
    index("idx_chatbot_sessions_customer_phone").on(table.customerPhone),
    index("idx_chatbot_sessions_customer_user_id").on(table.customerUserId),
    check(
      "chk_chatbot_sessions_rating",
      sql`${table.rating} IS NULL OR (${table.rating} >= 1 AND ${table.rating} <= 5)`
    ),
    check("chk_chatbot_sessions_fallbacks", sql`${table.consecutiveFallbacks} >= 0`),
  ]
);

export const chatbotMessages = pgTable(
  "chatbot_messages",
  {
    id: serial("id").primaryKey(),
    sessionRefId: integer("session_ref_id")
      .notNull()
      .references(() => chatbotSessions.id, { onDelete: "cascade" }),
    messageKey: text("message_key").notNull().unique(),
    role: text("role").notNull(), // 'user' | 'assistant' | 'admin' | 'system'
    senderName: text("sender_name").default(""),
    text: text("text").notNull(),
    language: text("language").default("en"),
    intent: text("intent").default(""),
    source: text("source").default(""),
    confidence: numeric("confidence", { precision: 5, scale: 4 }),
    responseTimeMs: integer("response_time_ms"),
    quickReplies: jsonb("quick_replies").$type<string[]>().notNull().default([]),
    followUpSuggestions: jsonb("follow_up_suggestions").$type<string[]>().notNull().default([]),
    attachments: jsonb("attachments").$type<Array<Record<string, unknown>>>().notNull().default([]),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("idx_chatbot_messages_session_created").on(table.sessionRefId, table.createdAt)]
);

export const chatbotSessionNotes = pgTable(
  "chatbot_session_notes",
  {
    id: serial("id").primaryKey(),
    sessionRefId: integer("session_ref_id")
      .notNull()
      .references(() => chatbotSessions.id, { onDelete: "cascade" }),
    noteKey: text("note_key").notNull().unique(),
    authorUserId: integer("author_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    authorName: text("author_name").notNull(),
    authorEmail: text("author_email").notNull().default(""),
    note: text("note").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("idx_chatbot_session_notes_session_ref").on(table.sessionRefId)]
);

export const chatbotUnansweredQuestions = pgTable(
  "chatbot_unanswered_questions",
  {
    id: serial("id").primaryKey(),
    questionKey: text("question_key").notNull().unique(),
    normalizedKey: text("normalized_key").notNull(),
    question: text("question").notNull(),
    sessionRefId: integer("session_ref_id").references(() => chatbotSessions.id, {
      onDelete: "set null",
    }),
    sessionId: text("session_id").notNull(),
    language: text("language").notNull().default("en"),
    suggestedCategory: text("suggested_category").notNull().default("General"),
    reason: text("reason").notNull().default(""),
    occurrenceCount: integer("occurrence_count").notNull().default(1),
    status: text("status").notNull().default("PENDING"), // 'PENDING' | 'CONVERTED' | 'DISMISSED'
    convertedFaqId: integer("converted_faq_id").references(() => chatbotFaqs.id, {
      onDelete: "set null",
    }),
    convertedFaqKey: text("converted_faq_key"),
    sampleContexts: jsonb("sample_contexts").$type<string[]>().notNull().default([]),
    firstSeenAt: timestamp("first_seen_at", { withTimezone: true }).notNull().defaultNow(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_chatbot_unanswered_status_occ").on(table.status, table.occurrenceCount),
    index("idx_chatbot_unanswered_norm_key").on(table.normalizedKey),
    index("idx_chatbot_unanswered_lang").on(table.language),
  ]
);

export const chatbotLeads = pgTable(
  "chatbot_leads",
  {
    id: serial("id").primaryKey(),
    leadCode: text("lead_code").notNull().unique(),
    sessionRefId: integer("session_ref_id").references(() => chatbotSessions.id, {
      onDelete: "set null",
    }),
    sessionId: text("session_id").notNull(),
    sourceIntent: text("source_intent").notNull().default("general_inquiry"),
    language: text("language").notNull().default("en"),
    status: text("status").notNull().default("POTENTIAL"), // 'POTENTIAL' | 'QUALIFIED' | 'RFQ_SYNCED' | 'CONTACTED' | 'WON' | 'CLOSED'
    isQualified: boolean("is_qualified").notNull().default(false),
    rfqId: integer("rfq_id").references(() => rfqRequests.id, {
      onDelete: "set null",
    }),
    customerName: text("customer_name").notNull().default(""),
    customerEmail: text("customer_email").notNull().default(""),
    customerPhone: text("customer_phone").notNull().default(""),
    requiredService: text("required_service").notNull().default(""),
    fields: jsonb("fields").$type<Record<string, unknown>>().notNull().default({}),
    attachments: jsonb("attachments").$type<Array<Record<string, unknown>>>().notNull().default([]),
    notes: text("notes").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_chatbot_leads_session_id").on(table.sessionId),
    index("idx_chatbot_leads_status").on(table.status),
    index("idx_chatbot_leads_qualified").on(table.isQualified),
    index("idx_chatbot_leads_updated_at").on(table.updatedAt),
  ]
);

export const chatbotAiCache = pgTable(
  "chatbot_ai_cache",
  {
    id: serial("id").primaryKey(),
    cacheKey: text("cache_key").notNull().unique(),
    querySample: text("query_sample").notNull(),
    language: text("language").notNull().default("en"),
    reply: text("reply").notNull(),
    followUpSuggestions: jsonb("follow_up_suggestions").$type<string[]>().notNull().default([]),
    detectedService: text("detected_service").default(""),
    confidence: numeric("confidence", { precision: 5, scale: 4 }).notNull().default("0.85"),
    hits: integer("hits").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (table) => [index("idx_chatbot_ai_cache_expires").on(table.expiresAt)]
);

export const chatbotAiUsage = pgTable("chatbot_ai_usage", {
  id: serial("id").primaryKey(),
  dateKey: text("date_key").notNull().unique(), // YYYY-MM-DD
  geminiCallsToday: integer("gemini_calls_today").notNull().default(0),
  cacheHitsToday: integer("cache_hits_today").notNull().default(0),
  localZeroCreditHitsToday: integer("local_zero_credit_hits_today").notNull().default(0),
  totalCallsAllTime: integer("total_calls_all_time").notNull().default(0),
  totalCreditsSavedAllTime: integer("total_credits_saved_all_time").notNull().default(0),
  lastGeminiError: text("last_gemini_error"),
  lastGeminiErrorAt: timestamp("last_gemini_error_at", { withTimezone: true }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const chatbotConfigHistory = pgTable(
  "chatbot_config_history",
  {
    id: serial("id").primaryKey(),
    historyKey: text("history_key").notNull().unique(),
    changedByUserId: integer("changed_by_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    changedBy: text("changed_by").notNull(),
    summary: text("summary").notNull().default("Updated chatbot configuration"),
    snapshot: jsonb("snapshot").$type<Record<string, unknown>>().notNull().default({}),
    changedAt: timestamp("changed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("idx_chatbot_config_history_changed_at").on(table.changedAt)]
);

// ============================================================================
// COMMERCE PLATFORM & LIFECYCLE EXTENSIONS
// ============================================================================

export const suppliers = pgTable(
  "suppliers",
  {
    id: serial("id").primaryKey(),
    supplierCode: text("supplier_code").notNull().unique(), // e.g. 'SUP-TIMBER-01'
    name: text("name").notNull(),
    contactPerson: text("contact_person").default(""),
    email: text("email").notNull(),
    phone: text("phone").default(""),
    category: text("category").notNull().default("timber"), // 'timber' | 'fabrics' | 'hardware' | 'metal' | 'glass' | 'accessories'
    status: text("status").notNull().default("ACTIVE"), // 'ACTIVE' | 'INACTIVE'
    address: text("address").default(""),
    paymentTerms: text("payment_terms").notNull().default("NET30"), // 'ADVANCE' | 'NET15' | 'NET30' | 'UPON_DELIVERY'
    rating: numeric("rating", { precision: 3, scale: 1 }).default("5.0"),
    notes: text("notes").default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_suppliers_category").on(table.category),
    index("idx_suppliers_status").on(table.status),
  ]
);

export const purchaseOrders = pgTable(
  "purchase_orders",
  {
    id: serial("id").primaryKey(),
    poNumber: text("po_number").notNull().unique(), // e.g. 'PO-2026-001'
    supplierId: integer("supplier_id")
      .notNull()
      .references(() => suppliers.id, { onDelete: "cascade" }),
    linkedOrderId: integer("linked_order_id").references(() => orders.id, {
      onDelete: "set null",
    }),
    status: text("status").notNull().default("DRAFT"), // 'DRAFT' | 'ISSUED' | 'CONFIRMED' | 'SHIPPED' | 'RECEIVED' | 'CANCELLED'
    totalAmount: numeric("total_amount", { precision: 14, scale: 2 }).notNull().default("0.00"),
    currency: text("currency").notNull().default("USD"),
    expectedDeliveryDate: timestamp("expected_delivery_date", { withTimezone: true }),
    receivedAt: timestamp("received_at", { withTimezone: true }),
    notes: text("notes").default(""),
    items: jsonb("items")
      .$type<
        Array<{
          sku?: string;
          description: string;
          quantity: number;
          unitCost: number;
          subtotal: number;
        }>
      >()
      .notNull()
      .default([]),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_po_supplier_id").on(table.supplierId),
    index("idx_po_status").on(table.status),
  ]
);

export const paymentTransactions = pgTable(
  "payment_transactions",
  {
    id: serial("id").primaryKey(),
    transactionId: text("transaction_id").notNull().unique(), // e.g. 'TXN-9482-AD3'
    orderId: integer("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    amount: numeric("amount", { precision: 14, scale: 2 }).notNull(),
    currency: text("currency").notNull().default("USD"),
    paymentType: text("payment_type").notNull().default("ADVANCE_DEPOSIT"), // 'ADVANCE_DEPOSIT' | 'BALANCE_PAYMENT' | 'FULL_PAYMENT' | 'REFUND'
    paymentMethod: text("payment_method").notNull().default("BANK_TRANSFER"), // 'BANK_TRANSFER' | 'CARD_ONLINE' | 'TRADE_CREDIT' | 'CORPORATE_INVOICE'
    status: text("status").notNull().default("PENDING_VERIFICATION"), // 'PENDING_VERIFICATION' | 'SUCCEEDED' | 'FAILED' | 'REFUNDED'
    referenceNumber: text("reference_number").default(""),
    idempotencyKey: text("idempotency_key").unique(),
    receiptUrl: text("receipt_url").default(""),
    verifiedByAdminId: integer("verified_by_admin_id").references(() => users.id, {
      onDelete: "set null",
    }),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_txn_order_id").on(table.orderId),
    index("idx_txn_status").on(table.status),
    index("idx_txn_idempotency").on(table.idempotencyKey),
  ]
);

export const interiorShowcases = pgTable(
  "interior_showcases",
  {
    id: serial("id").primaryKey(),
    slug: text("slug").notNull().unique(),
    title: text("title").notNull(),
    roomType: text("room_type").notNull().default("living"), // 'living' | 'dining' | 'bedroom' | 'office' | 'hospitality' | 'outdoor'
    designerName: text("designer_name").notNull(),
    description: text("description").notNull(),
    heroImage: text("hero_image").notNull(),
    panorama360Url: text("panorama_360_url").default(""),
    roomPackagePrice: numeric("room_package_price", { precision: 12, scale: 2 }).default("0.00"),
    packageDiscountPercent: integer("package_discount_percent").default(15),
    isActive: boolean("is_active").notNull().default(true),
    featured: boolean("featured").notNull().default(false),
    hotspots: jsonb("hotspots")
      .$type<
        Array<{
          id: string;
          x: number;
          y: number;
          productId: string;
          productName: string;
          price: number;
          category: string;
        }>
      >()
      .notNull()
      .default([]),
    specifications: jsonb("specifications")
      .$type<Record<string, string>>()
      .notNull()
      .default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_showcases_room_type").on(table.roomType),
    index("idx_showcases_featured").on(table.featured),
  ]
);

export const customizationOptions = pgTable(
  "customization_options",
  {
    id: serial("id").primaryKey(),
    code: text("code").notNull().unique(),
    group: text("group").notNull(), // 'wood_finish' | 'upholstery' | 'metal_accent' | 'dimensions' | 'hardware'
    label: text("label").notNull(),
    description: text("description").default(""),
    previewImage: text("preview_image").default(""),
    swatchHex: text("swatch_hex").default(""),
    priceAdjustment: numeric("price_adjustment", { precision: 10, scale: 2 })
      .notNull()
      .default("0.00"),
    leadTimeDaysAdjustment: integer("lead_time_days_adjustment").notNull().default(0),
    isDefault: boolean("is_default").notNull().default(false),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("idx_custom_opts_group").on(table.group)]
);

export const tradeApplications = pgTable(
  "trade_applications",
  {
    id: serial("id").primaryKey(),
    applicationNumber: text("application_number").notNull().unique(), // e.g. 'TRD-2026-081'
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    businessName: text("business_name").notNull(),
    businessType: text("business_type").notNull(), // 'ARCHITECT' | 'INTERIOR_DESIGNER' | 'CONTRACTOR' | 'PROPERTY_DEVELOPER' | 'HOTELIER' | 'RETAILER'
    taxNumber: text("tax_number").notNull(),
    portfolioUrl: text("portfolio_url").default(""),
    annualVolumeEstimate: text("annual_volume_estimate").default(""),
    contactPerson: text("contact_person").notNull(),
    email: text("email").notNull(),
    phone: text("phone").notNull(),
    status: text("status").notNull().default("PENDING_REVIEW"), // 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED'
    approvedDiscountPercent: integer("approved_discount_percent").default(0),
    reviewedByAdminId: integer("reviewed_by_admin_id").references(() => users.id, {
      onDelete: "set null",
    }),
    reviewNotes: text("review_notes").default(""),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_trade_apps_user").on(table.userId),
    index("idx_trade_apps_status").on(table.status),
  ]
);

export const crmCases = pgTable(
  "crm_cases",
  {
    id: serial("id").primaryKey(),
    caseNumber: text("case_number").notNull().unique(), // e.g. 'CASE-9021'
    customerUserId: integer("customer_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    caseType: text("case_type").notNull().default("SUPPORT"), // 'PROJECT_CONSULTATION' | 'CUSTOM_DESIGN' | 'TRADE_APPLICATION' | 'WARRANTY' | 'SUPPORT'
    priority: text("priority").notNull().default("MEDIUM"), // 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT'
    status: text("status").notNull().default("OPEN"), // 'OPEN' | 'IN_REVIEW' | 'RESOLVED' | 'CLOSED'
    assignedStaffId: integer("assigned_staff_id").references(() => users.id, {
      onDelete: "set null",
    }),
    notes: text("notes").default(""),
    messages: jsonb("messages")
      .$type<
        Array<{
          senderId: number;
          senderName: string;
          senderRole: string;
          message: string;
          timestamp: string;
        }>
      >()
      .notNull()
      .default([]),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_crm_cases_user").on(table.customerUserId),
    index("idx_crm_cases_status").on(table.status),
  ]
);

export const serviceTickets = pgTable(
  "service_tickets",
  {
    id: serial("id").primaryKey(),
    ticketNumber: text("ticket_number").notNull().unique(), // e.g. 'SRV-4812'
    orderId: integer("order_id").references(() => orders.id, { onDelete: "set null" }),
    customerUserId: integer("customer_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    serviceType: text("service_type").notNull().default("INSTALLATION"), // 'INSTALLATION' | 'WARRANTY_CLAIM' | 'PREVENTATIVE_MAINTENANCE' | 'INSPECTION'
    status: text("status").notNull().default("REQUESTED"), // 'REQUESTED' | 'SCHEDULED' | 'TECHNICIAN_ASSIGNED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED'
    priority: text("priority").notNull().default("NORMAL"), // 'NORMAL' | 'HIGH' | 'EMERGENCY'
    siteAddress: text("site_address").notNull(),
    preferredDate: timestamp("preferred_date", { withTimezone: true }),
    scheduledDate: timestamp("scheduled_date", { withTimezone: true }),
    assignedTechnicianName: text("assigned_technician_name").default(""),
    assignedTechnicianPhone: text("assigned_technician_phone").default(""),
    issueDescription: text("issue_description").notNull(),
    resolutionNotes: text("resolution_notes").default(""),
    signoffCustomerName: text("signoff_customer_name").default(""),
    signoffAt: timestamp("signoff_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_srv_tickets_user").on(table.customerUserId),
    index("idx_srv_tickets_status").on(table.status),
    index("idx_srv_tickets_order").on(table.orderId),
  ]
);

export const warranties = pgTable(
  "warranties",
  {
    id: serial("id").primaryKey(),
    warrantyCode: text("warranty_code").notNull().unique(), // e.g. 'WAR-FURN-2026-9041'
    orderId: integer("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    customerUserId: integer("customer_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    productId: text("product_id").notNull(),
    productName: text("product_name").notNull(),
    durationMonths: integer("duration_months").notNull().default(36), // e.g. 36 months / 3 years
    startDate: timestamp("start_date", { withTimezone: true }).notNull().defaultNow(),
    expiryDate: timestamp("expiry_date", { withTimezone: true }).notNull(),
    coverageTerms: text("coverage_terms").notNull(),
    status: text("status").notNull().default("ACTIVE"), // 'ACTIVE' | 'EXPIRED' | 'CLAIM_SUBMITTED' | 'VOIDED'
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_warranties_user").on(table.customerUserId),
    index("idx_warranties_order").on(table.orderId),
    index("idx_warranties_status").on(table.status),
  ]
);

// ============================================================================
// DRIZZLE RELATIONS
// ============================================================================
export const usersRelations = relations(users, ({ many }) => ({
  userSessions: many(userSessions),
  securityChallenges: many(securityChallenges),
  mediaAssets: many(mediaAssets),
  blogPosts: many(blogPosts),
  appointments: many(appointments, { relationName: "visitorAppointments" }),
  assignedAppointments: many(appointments, { relationName: "staffAppointments" }),
  orders: many(orders, { relationName: "customerOrders" }),
  assignedOrders: many(orders, { relationName: "assignedAdminOrders" }),
  rfqRequests: many(rfqRequests, { relationName: "customerRfqs" }),
  assignedRfqs: many(rfqRequests, { relationName: "assignedAdminRfqs" }),
  contactInquiries: many(contactInquiries, { relationName: "customerInquiries" }),
  assignedInquiries: many(contactInquiries, { relationName: "assignedAdminInquiries" }),
  projects: many(projects),
  notifications: many(notifications),
  chatbotSessions: many(chatbotSessions, { relationName: "customerChatSessions" }),
  assignedChatSessions: many(chatbotSessions, { relationName: "adminChatSessions" }),
}));

export const userSessionsRelations = relations(userSessions, ({ one }) => ({
  user: one(users, {
    fields: [userSessions.userId],
    references: [users.id],
  }),
}));

export const adminSecretConfigsRelations = relations(adminSecretConfigs, ({ one }) => ({
  updatedBy: one(users, {
    fields: [adminSecretConfigs.updatedByUserId],
    references: [users.id],
  }),
}));

export const securityChallengesRelations = relations(securityChallenges, ({ one }) => ({
  user: one(users, {
    fields: [securityChallenges.userId],
    references: [users.id],
  }),
}));

export const auditLogsRelations = relations(auditLogs, ({ one }) => ({
  actor: one(users, {
    fields: [auditLogs.actorUserId],
    references: [users.id],
    relationName: "auditActor",
  }),
  target: one(users, {
    fields: [auditLogs.targetUserId],
    references: [users.id],
    relationName: "auditTarget",
  }),
}));

export const mediaAssetsRelations = relations(mediaAssets, ({ one }) => ({
  uploadedBy: one(users, {
    fields: [mediaAssets.uploadedByUserId],
    references: [users.id],
  }),
}));

export const categoriesRelations = relations(categories, ({ one, many }) => ({
  coverAsset: one(mediaAssets, {
    fields: [categories.coverAssetId],
    references: [mediaAssets.id],
  }),
  productLinks: many(productCategories),
  primaryProducts: many(products),
}));

export const productsRelations = relations(products, ({ one, many }) => ({
  primaryCategory: one(categories, {
    fields: [products.primaryCategoryId],
    references: [categories.id],
  }),
  coverAsset: one(mediaAssets, {
    fields: [products.coverAssetId],
    references: [mediaAssets.id],
  }),
  createdBy: one(users, {
    fields: [products.createdByUserId],
    references: [users.id],
  }),
  categoryLinks: many(productCategories),
  images: many(productImages),
  feedbacks: many(customerFeedbacks),
}));

export const productCategoriesRelations = relations(productCategories, ({ one }) => ({
  product: one(products, {
    fields: [productCategories.productId],
    references: [products.id],
  }),
  category: one(categories, {
    fields: [productCategories.categoryId],
    references: [categories.id],
  }),
}));

export const productImagesRelations = relations(productImages, ({ one }) => ({
  product: one(products, {
    fields: [productImages.productId],
    references: [products.id],
  }),
  mediaAsset: one(mediaAssets, {
    fields: [productImages.mediaAssetId],
    references: [mediaAssets.id],
  }),
}));

export const appointmentSlotsRelations = relations(appointmentSlots, ({ many }) => ({
  appointments: many(appointments),
}));

export const appointmentSlotBlocksRelations = relations(appointmentSlotBlocks, ({ one }) => ({
  blockedBy: one(users, {
    fields: [appointmentSlotBlocks.blockedByUserId],
    references: [users.id],
  }),
}));

export const appointmentMonthlyTemplatesRelations = relations(
  appointmentMonthlyTemplates,
  ({ one }) => ({
    updatedBy: one(users, {
      fields: [appointmentMonthlyTemplates.updatedByUserId],
      references: [users.id],
    }),
  })
);

export const appointmentsRelations = relations(appointments, ({ one }) => ({
  slot: one(appointmentSlots, {
    fields: [appointments.slotId],
    references: [appointmentSlots.id],
  }),
  user: one(users, {
    fields: [appointments.userId],
    references: [users.id],
    relationName: "visitorAppointments",
  }),
  assignedStaff: one(users, {
    fields: [appointments.assignedStaffId],
    references: [users.id],
    relationName: "staffAppointments",
  }),
}));

export const blogPostsRelations = relations(blogPosts, ({ one }) => ({
  author: one(users, {
    fields: [blogPosts.authorUserId],
    references: [users.id],
  }),
  coverAsset: one(mediaAssets, {
    fields: [blogPosts.coverAssetId],
    references: [mediaAssets.id],
  }),
}));

export const projectsRelations = relations(projects, ({ one, many }) => ({
  createdBy: one(users, {
    fields: [projects.createdByUserId],
    references: [users.id],
  }),
  images: many(projectImages),
}));

export const projectImagesRelations = relations(projectImages, ({ one }) => ({
  project: one(projects, {
    fields: [projectImages.projectId],
    references: [projects.id],
  }),
  mediaAsset: one(mediaAssets, {
    fields: [projectImages.mediaAssetId],
    references: [mediaAssets.id],
  }),
}));

export const ordersRelations = relations(orders, ({ one, many }) => ({
  customer: one(users, {
    fields: [orders.customerUserId],
    references: [users.id],
    relationName: "customerOrders",
  }),
  assignedAdmin: one(users, {
    fields: [orders.assignedAdminId],
    references: [users.id],
    relationName: "assignedAdminOrders",
  }),
  items: many(orderItems),
}));

export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, {
    fields: [orderItems.orderId],
    references: [orders.id],
  }),
  product: one(products, {
    fields: [orderItems.productId],
    references: [products.id],
  }),
}));

export const rfqRequestsRelations = relations(rfqRequests, ({ one, many }) => ({
  customer: one(users, {
    fields: [rfqRequests.customerUserId],
    references: [users.id],
    relationName: "customerRfqs",
  }),
  assignedAdmin: one(users, {
    fields: [rfqRequests.assignedAdminId],
    references: [users.id],
    relationName: "assignedAdminRfqs",
  }),
  attachments: many(rfqAttachments),
  chatbotLeads: many(chatbotLeads),
}));

export const rfqAttachmentsRelations = relations(rfqAttachments, ({ one }) => ({
  rfq: one(rfqRequests, {
    fields: [rfqAttachments.rfqId],
    references: [rfqRequests.id],
  }),
  mediaAsset: one(mediaAssets, {
    fields: [rfqAttachments.mediaAssetId],
    references: [mediaAssets.id],
  }),
}));

export const customerFeedbacksRelations = relations(customerFeedbacks, ({ one }) => ({
  customer: one(users, {
    fields: [customerFeedbacks.customerUserId],
    references: [users.id],
  }),
  product: one(products, {
    fields: [customerFeedbacks.productId],
    references: [products.id],
  }),
  avatarAsset: one(mediaAssets, {
    fields: [customerFeedbacks.avatarAssetId],
    references: [mediaAssets.id],
  }),
}));

export const notificationsRelations = relations(notifications, ({ one }) => ({
  user: one(users, {
    fields: [notifications.userId],
    references: [users.id],
  }),
}));

export const contactInquiriesRelations = relations(contactInquiries, ({ one }) => ({
  customer: one(users, {
    fields: [contactInquiries.customerUserId],
    references: [users.id],
    relationName: "customerInquiries",
  }),
  assignedAdmin: one(users, {
    fields: [contactInquiries.assignedAdminId],
    references: [users.id],
    relationName: "assignedAdminInquiries",
  }),
}));

export const chatbotFaqsRelations = relations(chatbotFaqs, ({ one, many }) => ({
  createdBy: one(users, {
    fields: [chatbotFaqs.createdByUserId],
    references: [users.id],
  }),
  revisions: many(chatbotKnowledgeRevisions),
  convertedFromQuestions: many(chatbotUnansweredQuestions),
}));

export const chatbotKnowledgeRevisionsRelations = relations(
  chatbotKnowledgeRevisions,
  ({ one }) => ({
    faq: one(chatbotFaqs, {
      fields: [chatbotKnowledgeRevisions.faqId],
      references: [chatbotFaqs.id],
    }),
    editedBy: one(users, {
      fields: [chatbotKnowledgeRevisions.editedByUserId],
      references: [users.id],
    }),
  })
);

export const chatbotDocumentsRelations = relations(chatbotDocuments, ({ one }) => ({
  mediaAsset: one(mediaAssets, {
    fields: [chatbotDocuments.mediaAssetId],
    references: [mediaAssets.id],
  }),
  uploadedByUser: one(users, {
    fields: [chatbotDocuments.uploadedByUserId],
    references: [users.id],
  }),
}));

export const chatbotWorkflowsRelations = relations(chatbotWorkflows, ({ one }) => ({
  updatedBy: one(users, {
    fields: [chatbotWorkflows.updatedByUserId],
    references: [users.id],
  }),
}));

export const chatbotSessionsRelations = relations(chatbotSessions, ({ one, many }) => ({
  customerUser: one(users, {
    fields: [chatbotSessions.customerUserId],
    references: [users.id],
    relationName: "customerChatSessions",
  }),
  assignedAdmin: one(users, {
    fields: [chatbotSessions.assignedAdminId],
    references: [users.id],
    relationName: "adminChatSessions",
  }),
  messages: many(chatbotMessages),
  notes: many(chatbotSessionNotes),
  leads: many(chatbotLeads),
  unansweredQuestions: many(chatbotUnansweredQuestions),
}));

export const chatbotMessagesRelations = relations(chatbotMessages, ({ one }) => ({
  session: one(chatbotSessions, {
    fields: [chatbotMessages.sessionRefId],
    references: [chatbotSessions.id],
  }),
}));

export const chatbotSessionNotesRelations = relations(chatbotSessionNotes, ({ one }) => ({
  session: one(chatbotSessions, {
    fields: [chatbotSessionNotes.sessionRefId],
    references: [chatbotSessions.id],
  }),
  author: one(users, {
    fields: [chatbotSessionNotes.authorUserId],
    references: [users.id],
  }),
}));

export const chatbotUnansweredQuestionsRelations = relations(
  chatbotUnansweredQuestions,
  ({ one }) => ({
    session: one(chatbotSessions, {
      fields: [chatbotUnansweredQuestions.sessionRefId],
      references: [chatbotSessions.id],
    }),
    convertedFaq: one(chatbotFaqs, {
      fields: [chatbotUnansweredQuestions.convertedFaqId],
      references: [chatbotFaqs.id],
    }),
  })
);

export const chatbotLeadsRelations = relations(chatbotLeads, ({ one }) => ({
  session: one(chatbotSessions, {
    fields: [chatbotLeads.sessionRefId],
    references: [chatbotSessions.id],
  }),
  rfq: one(rfqRequests, {
    fields: [chatbotLeads.rfqId],
    references: [rfqRequests.id],
  }),
}));

export const chatbotConfigHistoryRelations = relations(chatbotConfigHistory, ({ one }) => ({
  changedByUser: one(users, {
    fields: [chatbotConfigHistory.changedByUserId],
    references: [users.id],
  }),
}));

// ============================================================================
// ENTERPRISE FOUNDATION SCHEMAS (Phases 002-010 & Sections 3.5, 3.6)
// ============================================================================

export const businessModels = pgTable("business_models", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  category: text("category").notNull(),
  isActive: boolean("is_active").notNull().default(true),
  description: text("description").notNull(),
  minOrderValue: numeric("min_order_value", { precision: 12, scale: 2 }).notNull().default("0.00"),
  depositPercentDefault: integer("deposit_percent_default").notNull().default(100),
  allowedPaymentPlans: jsonb("allowed_payment_plans").$type<string[]>().notNull().default([]),
  discountTierMax: integer("discount_tier_max").notNull().default(0),
  requiresSecondaryApproval: boolean("requires_secondary_approval").notNull().default(false),
  approvalThreshold: numeric("approval_threshold", { precision: 12, scale: 2 }).notNull().default("0.00"),
  configuration: jsonb("configuration").$type<Record<string, unknown>>().notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const businessRules = pgTable("business_rules", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  ruleType: text("rule_type").notNull(),
  parameters: jsonb("parameters").$type<Record<string, unknown>>().notNull().default({}),
  isActive: boolean("is_active").notNull().default(true),
  priority: integer("priority").notNull().default(0),
  description: text("description").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const systemSettings = pgTable("system_settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  category: text("category").notNull().default("SECURITY"),
  isPublic: boolean("is_public").notNull().default(false),
  description: text("description").notNull().default(""),
  updatedByUserId: integer("updated_by_user_id").references(() => users.id, { onDelete: "set null" }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const featureFlags = pgTable("feature_flags", {
  key: text("key").primaryKey(),
  name: text("name").notNull(),
  isEnabled: boolean("is_enabled").notNull().default(false),
  rolloutPercentage: integer("rollout_percentage").notNull().default(100),
  targetRoles: jsonb("target_roles").$type<string[]>().notNull().default([]),
  description: text("description").notNull().default(""),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const configurationVersions = pgTable("configuration_versions", {
  id: serial("id").primaryKey(),
  versionNumber: text("version_number").notNull().unique(),
  authorUserId: integer("author_user_id").references(() => users.id, { onDelete: "set null" }),
  authorEmail: text("author_email").notNull().default("system"),
  changeSummary: text("change_summary").notNull(),
  snapshot: jsonb("snapshot").$type<Record<string, unknown>>().notNull().default({}),
  status: text("status").notNull().default("ACTIVE"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const approvalRules = pgTable("approval_rules", {
  id: serial("id").primaryKey(),
  actionType: text("action_type").notNull().unique(),
  title: text("title").notNull(),
  thresholdAmount: numeric("threshold_amount", { precision: 12, scale: 2 }).notNull().default("0.00"),
  requiredApproverRoles: jsonb("required_approver_roles").$type<string[]>().notNull().default([]),
  minApproverLevel: integer("min_approver_level").notNull().default(2),
  autoExpireHours: integer("auto_expire_hours").notNull().default(48),
  isActive: boolean("is_active").notNull().default(true),
  description: text("description").notNull().default(""),
});

export const approvalRequests = pgTable("approval_requests", {
  id: serial("id").primaryKey(),
  requestNumber: text("request_number").notNull().unique(),
  actionType: text("action_type").notNull(),
  title: text("title").notNull(),
  requestedByUserId: integer("requested_by_user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  requestedByEmail: text("requested_by_email").notNull(),
  status: text("status").notNull().default("PENDING_APPROVAL"),
  thresholdAmount: numeric("threshold_amount", { precision: 12, scale: 2 }).notNull().default("0.00"),
  payload: jsonb("payload").$type<Record<string, unknown>>().notNull().default({}),
  businessReason: text("business_reason").notNull().default(""),
  targetEntityId: text("target_entity_id").notNull().default(""),
  targetEntityType: text("target_entity_type").notNull().default(""),
  approvedByUserId: integer("approved_by_user_id").references(() => users.id, { onDelete: "set null" }),
  approvedByEmail: text("approved_by_email"),
  approvalComment: text("approval_comment"),
  rejectionReason: text("rejection_reason"),
  decisionAt: timestamp("decision_at", { withTimezone: true }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("idx_approval_req_status").on(table.status),
  index("idx_approval_req_action").on(table.actionType),
]);

export const roles = pgTable("roles", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  isSystem: boolean("is_system").notNull().default(false),
  priority: integer("priority").notNull().default(10),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const permissions = pgTable("permissions", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  module: text("module").notNull(),
  verb: text("verb").notNull(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
});

export const rolePermissions = pgTable(
  "role_permissions",
  {
    id: serial("id").primaryKey(),
    roleId: integer("role_id").notNull().references(() => roles.id, { onDelete: "cascade" }),
    permissionId: integer("permission_id").notNull().references(() => permissions.id, { onDelete: "cascade" }),
  },
  (table) => [
    uniqueIndex("uq_role_permissions_pair").on(table.roleId, table.permissionId),
  ]
);

export const userRoles = pgTable(
  "user_roles",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    roleId: integer("role_id").notNull().references(() => roles.id, { onDelete: "cascade" }),
    assignedByUserId: integer("assigned_by_user_id").references(() => users.id, { onDelete: "set null" }),
    assignedAt: timestamp("assigned_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("uq_user_roles_pair").on(table.userId, table.roleId),
    index("idx_user_roles_role_id").on(table.roleId),
  ]
);

export const customerConsents = pgTable("customer_consents", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  userEmail: text("user_email").notNull(),
  consentType: text("consent_type").notNull(),
  isGranted: boolean("is_granted").notNull().default(true),
  versionNumber: text("version_number").notNull().default("1.0"),
  ipAddress: text("ip_address").notNull().default(""),
  userAgent: text("user_agent").notNull().default(""),
  grantedAt: timestamp("granted_at", { withTimezone: true }),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const privacyRequests = pgTable("privacy_requests", {
  id: serial("id").primaryKey(),
  requestNumber: text("request_number").notNull().unique(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  userEmail: text("user_email").notNull(),
  requestType: text("request_type").notNull(),
  status: text("status").notNull().default("PENDING"),
  reason: text("reason").default(""),
  requestedAt: timestamp("requested_at", { withTimezone: true }).notNull().defaultNow(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  responseNotes: text("response_notes").default(""),
  downloadToken: text("download_token"),
});

export const communicationPreferences = pgTable("communication_preferences", {
  userId: integer("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  emailMarketing: boolean("email_marketing").notNull().default(true),
  smsMarketing: boolean("sms_marketing").notNull().default(false),
  whatsappUpdates: boolean("whatsapp_updates").notNull().default(true),
  orderUpdatesOnly: boolean("order_updates_only").notNull().default(false),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const vaultDocuments = pgTable("vault_documents", {
  id: serial("id").primaryKey(),
  documentNumber: text("document_number").notNull().unique(),
  title: text("title").notNull(),
  documentCategory: text("document_category").notNull(),
  visibility: text("visibility").notNull().default("PUBLIC"),
  fileUrl: text("file_url").notNull(),
  storageKey: text("storage_key").notNull().default(""),
  originalFilename: text("original_filename").notNull(),
  mimeType: text("mime_type").notNull().default("application/octet-stream"),
  fileSizeBytes: integer("file_size_bytes").notNull().default(0),
  checksumSha256: text("checksum_sha256").notNull().default(""),
  uploadedByUserId: integer("uploaded_by_user_id").references(() => users.id, { onDelete: "set null" }),
  relatedEntityType: text("related_entity_type").default(""),
  relatedEntityId: text("related_entity_id").default(""),
  tags: jsonb("tags").$type<string[]>().notNull().default([]),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const securityIncidents = pgTable("security_incidents", {
  id: serial("id").primaryKey(),
  incidentNumber: text("incident_number").notNull().unique(),
  title: text("title").notNull(),
  severity: text("severity").notNull().default("MEDIUM"),
  incidentType: text("incident_type").notNull(),
  status: text("status").notNull().default("OPEN"),
  description: text("description").notNull(),
  attackerIp: text("attacker_ip").notNull().default(""),
  userAgent: text("user_agent").notNull().default(""),
  affectedResources: jsonb("affected_resources").$type<string[]>().notNull().default([]),
  assignedToEmail: text("assigned_to_email").default(""),
  resolutionNotes: text("resolution_notes").default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  resolvedAt: timestamp("resolved_at", { withTimezone: true }),
});

export const refunds = pgTable(
  "refunds",
  {
    id: serial("id").primaryKey(),
    refundNumber: text("refund_number").notNull().unique(),
    orderId: integer("order_id")
      .notNull()
      .references(() => enterpriseOrders.id, { onDelete: "cascade" }),
    orderNumber: text("order_number").notNull().default(""),
    customerEmail: text("customer_email").notNull().default(""),
    amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
    approvedAmount: numeric("approved_amount", { precision: 12, scale: 2 }),
    restockingFeeDeduction: numeric("restocking_fee_deduction", { precision: 12, scale: 2 }).default("0.00"),
    currency: text("currency").notNull().default("USD"),
    reason: text("reason").notNull(),
    status: text("status").notNull().default("PENDING_APPROVAL"),
    creditNoteNumber: text("credit_note_number"),
    reviewNotes: text("review_notes").default(""),
    requestedByUserId: integer("requested_by_user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    approvedByUserId: integer("approved_by_user_id").references(() => users.id, { onDelete: "set null" }),
    approvalRequestId: integer("approval_request_id").references(() => approvalRequests.id, { onDelete: "set null" }),
    processedAt: timestamp("processed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_refunds_order_id").on(table.orderId),
    index("idx_refunds_status").on(table.status),
    check("chk_refunds_amount_non_neg", sql`${table.amount} >= 0`),
  ]
);

export const supplierBankAccounts = pgTable("supplier_bank_accounts", {
  id: serial("id").primaryKey(),
  supplierId: integer("supplier_id").notNull().references(() => suppliers.id, { onDelete: "cascade" }),
  bankName: text("bank_name").notNull(),
  accountName: text("account_name").notNull(),
  accountNumberMasked: text("account_number_masked").notNull(),
  accountNumberEncrypted: text("account_number_encrypted").notNull(),
  routingNumber: text("routing_number").default(""),
  swiftCode: text("swift_code").default(""),
  status: text("status").notNull().default("PENDING_APPROVAL"),
  requestedByUserId: integer("requested_by_user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  approvedByUserId: integer("approved_by_user_id").references(() => users.id, { onDelete: "set null" }),
  approvalRequestId: integer("approval_request_id").references(() => approvalRequests.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const inventoryWriteOffs = pgTable("inventory_write_offs", {
  id: serial("id").primaryKey(),
  writeOffNumber: text("write_off_number").notNull().unique(),
  sku: text("sku").notNull(),
  itemName: text("item_name").notNull(),
  quantity: integer("quantity").notNull(),
  estimatedValue: numeric("estimated_value", { precision: 12, scale: 2 }).notNull(),
  reason: text("reason").notNull(),
  status: text("status").notNull().default("PENDING_APPROVAL"),
  requestedByUserId: integer("requested_by_user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  approvedByUserId: integer("approved_by_user_id").references(() => users.id, { onDelete: "set null" }),
  approvalRequestId: integer("approval_request_id").references(() => approvalRequests.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const warrantyExceptions = pgTable(
  "warranty_exceptions",
  {
    id: serial("id").primaryKey(),
    exceptionNumber: text("exception_number").notNull().unique(),
    warrantyId: integer("warranty_id")
      .notNull()
      .references(() => warrantyCertificates.id, { onDelete: "cascade" }),
    customerName: text("customer_name").notNull(),
    reason: text("reason").notNull(),
    overrideCoverage: text("override_coverage").notNull(),
    estimatedCost: numeric("estimated_cost", { precision: 12, scale: 2 }).notNull().default("0.00"),
    status: text("status").notNull().default("PENDING_APPROVAL"),
    requestedByUserId: integer("requested_by_user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    approvedByUserId: integer("approved_by_user_id").references(() => users.id, { onDelete: "set null" }),
    approvalRequestId: integer("approval_request_id").references(() => approvalRequests.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("idx_warranty_exceptions_warranty_id").on(table.warrantyId)]
);

export const financialRecordCorrections = pgTable("financial_record_corrections", {
  id: serial("id").primaryKey(),
  correctionNumber: text("correction_number").notNull().unique(),
  referenceType: text("reference_type").notNull(),
  referenceId: text("reference_id").notNull(),
  originalAmount: numeric("original_amount", { precision: 12, scale: 2 }).notNull(),
  correctedAmount: numeric("corrected_amount", { precision: 12, scale: 2 }).notNull(),
  reason: text("reason").notNull(),
  status: text("status").notNull().default("PENDING_APPROVAL"),
  requestedByUserId: integer("requested_by_user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  approvedByUserId: integer("approved_by_user_id").references(() => users.id, { onDelete: "set null" }),
  approvalRequestId: integer("approval_request_id").references(() => approvalRequests.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ============================================================================
// PRODUCT LIFECYCLE & AFTER-SALES MANAGEMENT (PHASES 077-087)
// ============================================================================

export const customerAssets = pgTable(
  "customer_assets",
  {
    id: serial("id").primaryKey(),
    assetTag: text("asset_tag").notNull().unique(),
    customerUserId: integer("customer_user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    customerEmail: text("customer_email").notNull(),
    customerName: text("customer_name").notNull(),
    orderId: integer("order_id").references(() => orders.id, { onDelete: "set null" }),
    orderCode: text("order_code").default(""),
    productId: text("product_id").notNull(),
    productName: text("product_name").notNull(),
    variantLabel: text("variant_label").default(""),
    serialNumber: text("serial_number").notNull(),
    ownershipSource: text("ownership_source").notNull().default("INNOVISTA_PURCHASE"),
    verificationStatus: text("verification_status").notNull().default("VERIFIED"),
    purchaseDate: timestamp("purchase_date", { withTimezone: true }).notNull().defaultNow(),
    handoverDate: timestamp("handover_date", { withTimezone: true }),
    externalRetailer: text("external_retailer").default(""),
    transferCode: text("transfer_code"),
    status: text("status").notNull().default("ACTIVE"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_customer_assets_user").on(table.customerUserId),
    index("idx_customer_assets_serial").on(table.serialNumber),
  ]
);

export const assetLocations = pgTable("asset_locations", {
  id: serial("id").primaryKey(),
  assetId: integer("asset_id").notNull().references(() => customerAssets.id, { onDelete: "cascade" }),
  locationLabel: text("location_label").notNull(),
  addressLine: text("address_line").notNull(),
  city: text("city").default(""),
  floorOrRoom: text("floor_or_room").default(""),
  isCurrent: boolean("is_current").notNull().default(true),
  effectiveFrom: timestamp("effective_from", { withTimezone: true }).notNull().defaultNow(),
  notes: text("notes").default(""),
});

export const assetComponents = pgTable("asset_components", {
  id: serial("id").primaryKey(),
  assetId: integer("asset_id").notNull().references(() => customerAssets.id, { onDelete: "cascade" }),
  componentName: text("component_name").notNull(),
  componentType: text("component_type").notNull(),
  serialOrBatch: text("serial_or_batch").default(""),
  supplierName: text("supplier_name").default(""),
  warrantyMonths: integer("warranty_months").notNull().default(24),
  conditionStatus: text("condition_status").notNull().default("OPTIMAL"),
});

export const assetDocuments = pgTable("asset_documents", {
  id: serial("id").primaryKey(),
  assetId: integer("asset_id").notNull().references(() => customerAssets.id, { onDelete: "cascade" }),
  docType: text("doc_type").notNull().default("HANDOVER"),
  title: text("title").notNull(),
  fileUrl: text("file_url").notNull(),
  uploadedAt: timestamp("uploaded_at", { withTimezone: true }).notNull().defaultNow(),
});

export const assetEvents = pgTable("asset_events", {
  id: serial("id").primaryKey(),
  assetId: integer("asset_id").notNull().references(() => customerAssets.id, { onDelete: "cascade" }),
  eventType: text("event_type").notNull(),
  summary: text("summary").notNull(),
  actorEmail: text("actor_email").default("system"),
  metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const warrantyRules = pgTable("warranty_rules", {
  id: serial("id").primaryKey(),
  ruleCode: text("rule_code").notNull().unique(),
  name: text("name").notNull(),
  productId: text("product_id").notNull().default("*"),
  variantMatch: text("variant_match").notNull().default("*"),
  componentType: text("component_type").notNull().default("STRUCTURAL_FRAME"),
  supplierName: text("supplier_name").notNull().default("*"),
  installationRequired: boolean("installation_required").notNull().default(false),
  periodLabel: text("period_label").notNull(),
  durationMonths: integer("duration_months").notNull().default(36),
  coverageSummary: text("coverage_summary").notNull(),
  exclusions: jsonb("exclusions").$type<string[]>().notNull().default([]),
  providerName: text("provider_name").notNull(),
  claimProcedure: text("claim_procedure").notNull(),
  priority: integer("priority").notNull().default(50),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const warrantyCertificates = pgTable("warranty_certificates", {
  id: serial("id").primaryKey(),
  certificateNumber: text("certificate_number").notNull().unique(),
  assetId: integer("asset_id").references(() => customerAssets.id, { onDelete: "set null" }),
  orderId: integer("order_id").references(() => orders.id, { onDelete: "set null" }),
  customerUserId: integer("customer_user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  customerEmail: text("customer_email").notNull(),
  customerName: text("customer_name").notNull(),
  productId: text("product_id").notNull(),
  productName: text("product_name").notNull(),
  variantLabel: text("variant_label").default(""),
  warrantyProvider: text("warranty_provider").notNull(),
  periods: jsonb("periods").$type<Array<Record<string, unknown>>>().notNull().default([]),
  coverageTerms: text("coverage_terms").notNull(),
  exclusions: jsonb("exclusions").$type<string[]>().notNull().default([]),
  claimProcedure: text("claim_procedure").notNull(),
  policySnapshot: jsonb("policy_snapshot").$type<Record<string, unknown>>().notNull().default({}),
  status: text("status").notNull().default("ACTIVE"),
  issuedAt: timestamp("issued_at", { withTimezone: true }).notNull().defaultNow(),
  expiryDate: timestamp("expiry_date", { withTimezone: true }).notNull(),
});

export const warrantyClaims = pgTable("warranty_claims", {
  id: serial("id").primaryKey(),
  claimNumber: text("claim_number").notNull().unique(),
  certificateId: integer("certificate_id").notNull().references(() => warrantyCertificates.id, { onDelete: "cascade" }),
  assetId: integer("asset_id").references(() => customerAssets.id, { onDelete: "set null" }),
  customerUserId: integer("customer_user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  customerName: text("customer_name").notNull(),
  customerEmail: text("customer_email").notNull(),
  productName: text("product_name").notNull(),
  issueSummary: text("issue_summary").notNull(),
  issueDetails: text("issue_details").notNull(),
  evidenceUrls: jsonb("evidence_urls").$type<string[]>().notNull().default([]),
  status: text("status").notNull().default("SUBMITTED"),
  coverageDecision: text("coverage_decision").default("PENDING"),
  decisionReason: text("decision_reason").default(""),
  resolutionType: text("resolution_type").default("NONE"),
  assignedTechnicianId: integer("assigned_technician_id").references(() => technicians.id, { onDelete: "set null" }),
  assignedTechnicianName: text("assigned_technician_name").default(""),
  customerAccepted: boolean("customer_accepted"),
  customerAcceptanceNote: text("customer_acceptance_note").default(""),
  complaintId: integer("complaint_id").references(() => customerComplaints.id, { onDelete: "set null" }),
  timeline: jsonb("timeline").$type<Array<Record<string, unknown>>>().notNull().default([]),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("idx_warranty_claims_customer").on(table.customerUserId),
  index("idx_warranty_claims_status").on(table.status),
  index("idx_warranty_claims_technician").on(table.assignedTechnicianId),
]);

export const maintenancePlans = pgTable("maintenance_plans", {
  id: serial("id").primaryKey(),
  planCode: text("plan_code").notNull().unique(),
  assetId: integer("asset_id").references(() => customerAssets.id, { onDelete: "set null" }),
  customerUserId: integer("customer_user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  customerEmail: text("customer_email").notNull(),
  productId: text("product_id").notNull(),
  productName: text("product_name").notNull(),
  basis: text("basis").notNull().default("MANUFACTURER_INSTRUCTION"),
  intervalDays: integer("interval_days").notNull().default(180),
  nextDueDate: timestamp("next_due_date", { withTimezone: true }).notNull(),
  lastCompletedDate: timestamp("last_completed_date", { withTimezone: true }),
  reminderSentAt: timestamp("reminder_sent_at", { withTimezone: true }),
  recommendedTasks: jsonb("recommended_tasks").$type<string[]>().notNull().default([]),
  status: text("status").notNull().default("ACTIVE"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const maintenanceRecords = pgTable("maintenance_records", {
  id: serial("id").primaryKey(),
  planId: integer("plan_id").notNull().references(() => maintenancePlans.id, { onDelete: "cascade" }),
  recordKey: text("record_key").notNull().unique(),
  technicianName: text("technician_name").notNull(),
  summary: text("summary").notNull(),
  serviceReportUrl: text("service_report_url").default(""),
  recommendations: text("recommendations").default(""),
  conditionScore: integer("condition_score").notNull().default(5),
  performedAt: timestamp("performed_at", { withTimezone: true }).notNull().defaultNow(),
});

export const technicians = pgTable("technicians", {
  id: serial("id").primaryKey(),
  technicianCode: text("technician_code").notNull().unique(),
  name: text("name").notNull(),
  partnerType: text("partner_type").notNull().default("IN_HOUSE"),
  email: text("email").notNull(),
  phone: text("phone").notNull(),
  skills: jsonb("skills").$type<string[]>().notNull().default([]),
  qualifications: jsonb("qualifications").$type<string[]>().notNull().default([]),
  availabilityStatus: text("availability_status").notNull().default("AVAILABLE"),
  serviceRegions: jsonb("service_regions").$type<string[]>().notNull().default([]),
  assignedJobsCount: integer("assigned_jobs_count").notNull().default(0),
  completedJobsCount: integer("completed_jobs_count").notNull().default(0),
  averageRating: numeric("average_rating", { precision: 3, scale: 2 }).default("5.00"),
  workHistory: jsonb("work_history").$type<Array<Record<string, unknown>>>().notNull().default([]),
  isActive: boolean("is_active").notNull().default(true),
});

export const serviceBookings = pgTable("service_bookings", {
  id: serial("id").primaryKey(),
  bookingNumber: text("booking_number").notNull().unique(),
  customerUserId: integer("customer_user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  customerName: text("customer_name").notNull(),
  customerEmail: text("customer_email").notNull(),
  assetId: integer("asset_id").references(() => customerAssets.id, { onDelete: "set null" }),
  isExternalProduct: boolean("is_external_product").notNull().default(false),
  productName: text("product_name").notNull(),
  serviceCategory: text("service_category").notNull(),
  serviceCategoryLabel: text("service_category_label").notNull(),
  description: text("description").notNull(),
  photoUrls: jsonb("photo_urls").$type<string[]>().notNull().default([]),
  serviceLocation: text("service_location").notNull(),
  preferredDate: text("preferred_date").notNull(),
  preferredTimeWindow: text("preferred_time_window").default("09:00 - 12:00"),
  quotedAmount: numeric("quoted_amount", { precision: 12, scale: 2 }).default("0.00"),
  quoteStatus: text("quote_status").notNull().default("PENDING_QUOTE"),
  status: text("status").notNull().default("BOOKED"),
  assignedTechnicianId: integer("assigned_technician_id").references(() => technicians.id, { onDelete: "set null" }),
  assignedTechnicianName: text("assigned_technician_name").default(""),
  progressNotes: jsonb("progress_notes").$type<Array<Record<string, unknown>>>().notNull().default([]),
  customerRating: integer("customer_rating"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const spareParts = pgTable("spare_parts", {
  id: serial("id").primaryKey(),
  partSku: text("part_sku").notNull().unique(),
  name: text("name").notNull(),
  category: text("category").notNull(),
  compatibleModels: jsonb("compatible_models").$type<string[]>().notNull().default([]),
  quantityInStock: integer("quantity_in_stock").notNull().default(0),
  reorderLevel: integer("reorder_level").notNull().default(5),
  replacementPrice: numeric("replacement_price", { precision: 12, scale: 2 }).notNull().default("0.00"),
  installationFee: numeric("installation_fee", { precision: 12, scale: 2 }).notNull().default("0.00"),
  installationAvailable: boolean("installation_available").notNull().default(true),
  supplierName: text("supplier_name").notNull(),
  supplierAvailability: text("supplier_availability").notNull().default("IN_STOCK"),
  isActive: boolean("is_active").notNull().default(true),
});

export const customerComplaints = pgTable("customer_complaints", {
  id: serial("id").primaryKey(),
  complaintNumber: text("complaint_number").notNull().unique(),
  customerUserId: integer("customer_user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  customerName: text("customer_name").notNull(),
  customerEmail: text("customer_email").notNull(),
  relatedType: text("related_type").notNull().default("GENERAL"),
  relatedRef: text("related_ref").default(""),
  subject: text("subject").notNull(),
  description: text("description").notNull(),
  escalationLevel: text("escalation_level").notNull().default("L1_SUPPORT"),
  status: text("status").notNull().default("OPEN"),
  responseDeadline: timestamp("response_deadline", { withTimezone: true }).notNull(),
  correctiveAction: text("corrective_action").default(""),
  refundRecommended: boolean("refund_recommended").notNull().default(false),
  refundAmount: numeric("refund_amount", { precision: 12, scale: 2 }).default("0.00"),
  satisfactionScore: integer("satisfaction_score"),
  satisfactionComment: text("satisfaction_comment").default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// ============================================================================
// STAGE I: CRM, COMMUNICATIONS & SALES AUTOMATION (PHASES 088-095)
// ============================================================================

export const crmFollowUpTasks = pgTable("crm_follow_up_tasks", {
  id: serial("id").primaryKey(),
  taskNumber: text("task_number").notNull().unique(),
  customerUserId: integer("customer_user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  customerEmail: text("customer_email").notNull(),
  assignedStaffEmail: text("assigned_staff_email").notNull(),
  title: text("title").notNull(),
  channel: text("channel").notNull().default("CALL"),
  dueAt: timestamp("due_at", { withTimezone: true }).notNull(),
  priority: text("priority").notNull().default("MEDIUM"),
  status: text("status").notNull().default("PENDING"),
  notes: text("notes").default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const notificationTemplates = pgTable("notification_templates", {
  id: serial("id").primaryKey(),
  templateKey: text("template_key").notNull().unique(),
  name: text("name").notNull(),
  channel: text("channel").notNull().default("EMAIL"),
  category: text("category").notNull().default("TRANSACTIONAL"),
  subject: text("subject").notNull(),
  bodyTemplate: text("body_template").notNull(),
  whatsappApprovalStatus: text("whatsapp_approval_status").default("APPROVED"),
  variables: jsonb("variables").$type<string[]>().notNull().default([]),
  isActive: boolean("is_active").notNull().default(true),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const notificationPreferences = pgTable("notification_preferences", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
  contactEmail: text("contact_email").notNull().unique(),
  contactPhone: text("contact_phone").default(""),
  emailTransactional: boolean("email_transactional").notNull().default(true),
  emailMarketing: boolean("email_marketing").notNull().default(true),
  whatsappTransactional: boolean("whatsapp_transactional").notNull().default(true),
  whatsappMarketing: boolean("whatsapp_marketing").notNull().default(false),
  smsTransactional: boolean("sms_transactional").notNull().default(true),
  smsMarketing: boolean("sms_marketing").notNull().default(false),
  unsubscribeToken: text("unsubscribe_token").notNull().unique(),
  weeklyCapOverride: integer("weekly_cap_override"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const messageJobs = pgTable(
  "message_jobs",
  {
    id: serial("id").primaryKey(),
    jobKey: text("job_key").notNull().unique(),
    recipientUserId: integer("recipient_user_id").references(() => users.id, { onDelete: "set null" }),
    recipientContact: text("recipient_contact").notNull(),
    channel: text("channel").notNull().default("EMAIL"),
    templateKey: text("template_key").notNull(),
    subject: text("subject").default(""),
    renderedBody: text("rendered_body").notNull(),
    status: text("status").notNull().default("QUEUED"),
    retryCount: integer("retry_count").notNull().default(0),
    maxRetries: integer("max_retries").notNull().default(3),
    scheduledAt: timestamp("scheduled_at", { withTimezone: true }).notNull().defaultNow(),
    sentAt: timestamp("sent_at", { withTimezone: true }),
    failureReason: text("failure_reason").default(""),
    providerName: text("provider_name").default("INNOVISTA_ORCHESTRATOR"),
    providerMessageId: text("provider_message_id").default(""),
    costEstimate: numeric("cost_estimate", { precision: 10, scale: 4 }).default("0.0000"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_message_jobs_status").on(table.status),
    index("idx_message_jobs_channel").on(table.channel),
  ]
);

export const deliveryEvents = pgTable(
  "delivery_events",
  {
    id: serial("id").primaryKey(),
    jobKey: text("job_key").notNull(),
    channel: text("channel").notNull(),
    recipientContact: text("recipient_contact").notNull(),
    eventType: text("event_type").notNull(),
    details: text("details").default(""),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("idx_delivery_events_job_key").on(table.jobKey)]
);

export const suppressionLists = pgTable(
  "suppression_lists",
  {
    id: serial("id").primaryKey(),
    contact: text("contact").notNull(),
    channel: text("channel").notNull().default("EMAIL"),
    reason: text("reason").notNull().default("UNSUBSCRIBED"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("uq_suppression_lists_contact_channel").on(table.contact, table.channel)]
);

export const marketingAutomations = pgTable("marketing_automations", {
  id: serial("id").primaryKey(),
  triggerType: text("trigger_type").notNull().unique(),
  name: text("name").notNull(),
  description: text("description").notNull(),
  channel: text("channel").notNull().default("EMAIL"),
  delayHours: integer("delay_hours").notNull().default(0),
  requiresPromotionalConsent: boolean("requires_promotional_consent").notNull().default(true),
  respectsFrequencyCap: boolean("respects_frequency_cap").notNull().default(true),
  templateKey: text("template_key").notNull(),
  isActive: boolean("is_active").notNull().default(true),
  triggeredCount: integer("triggered_count").notNull().default(0),
  convertedCount: integer("converted_count").notNull().default(0),
  lastRunAt: timestamp("last_run_at", { withTimezone: true }),
});

export const productAlerts = pgTable(
  "product_alerts",
  {
    id: serial("id").primaryKey(),
    customerUserId: integer("customer_user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    customerEmail: text("customer_email").notNull(),
    productId: text("product_id").notNull(),
    productName: text("product_name").notNull(),
    alertType: text("alert_type").notNull().default("PRICE_DROP"),
    targetPrice: numeric("target_price", { precision: 12, scale: 2 }),
    status: text("status").notNull().default("ACTIVE"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_product_alerts_user").on(table.customerUserId),
    index("idx_product_alerts_product").on(table.productId),
  ]
);

// ============================================================================
// EXPORTED TYPES
// ============================================================================
export type UserRow = typeof users.$inferSelect;
export type NewUserRow = typeof users.$inferInsert;
export type UserSessionRow = typeof userSessions.$inferSelect;
export type AdminSecretConfigRow = typeof adminSecretConfigs.$inferSelect;
export type SecurityChallengeRow = typeof securityChallenges.$inferSelect;
export type AuditLogRow = typeof auditLogs.$inferSelect;
export type MediaAssetRow = typeof mediaAssets.$inferSelect;
export type CategoryRow = typeof categories.$inferSelect;
export type ProductRow = typeof products.$inferSelect;
export type AppointmentRow = typeof appointments.$inferSelect;
export type BlogPostRow = typeof blogPosts.$inferSelect;
export type ProjectRow = typeof projects.$inferSelect;
export type OrderRow = typeof orders.$inferSelect;
export type RfqRequestRow = typeof rfqRequests.$inferSelect;
export type CustomerFeedbackRow = typeof customerFeedbacks.$inferSelect;
export type ContactInquiryRow = typeof contactInquiries.$inferSelect;
export type ChatbotFaqRow = typeof chatbotFaqs.$inferSelect;
export type ChatbotKnowledgeRevisionRow = typeof chatbotKnowledgeRevisions.$inferSelect;
export type ChatbotDocumentRow = typeof chatbotDocuments.$inferSelect;
export type ChatbotWorkflowRow = typeof chatbotWorkflows.$inferSelect;
export type ChatbotSessionRow = typeof chatbotSessions.$inferSelect;
export type ChatbotMessageRow = typeof chatbotMessages.$inferSelect;
export type ChatbotSessionNoteRow = typeof chatbotSessionNotes.$inferSelect;
export type ChatbotUnansweredQuestionRow = typeof chatbotUnansweredQuestions.$inferSelect;
export type ChatbotLeadRow = typeof chatbotLeads.$inferSelect;
export type ChatbotAiCacheRow = typeof chatbotAiCache.$inferSelect;
export type ChatbotAiUsageRow = typeof chatbotAiUsage.$inferSelect;
export type ChatbotConfigHistoryRow = typeof chatbotConfigHistory.$inferSelect;
export type BusinessModelRow = typeof businessModels.$inferSelect;
export type ApprovalRuleRow = typeof approvalRules.$inferSelect;
export type ApprovalRequestRow = typeof approvalRequests.$inferSelect;
export type RoleRow = typeof roles.$inferSelect;
export type PermissionRow = typeof permissions.$inferSelect;
export type CustomerConsentRow = typeof customerConsents.$inferSelect;
export type PrivacyRequestRow = typeof privacyRequests.$inferSelect;
export type VaultDocumentRow = typeof vaultDocuments.$inferSelect;
export type SecurityIncidentRow = typeof securityIncidents.$inferSelect;
export type RefundRow = typeof refunds.$inferSelect;
export type SupplierBankAccountRow = typeof supplierBankAccounts.$inferSelect;
export type InventoryWriteOffRow = typeof inventoryWriteOffs.$inferSelect;
export type WarrantyExceptionRow = typeof warrantyExceptions.$inferSelect;
export type FinancialRecordCorrectionRow = typeof financialRecordCorrections.$inferSelect;
export type CustomerAssetRow = typeof customerAssets.$inferSelect;
export type WarrantyRuleRow = typeof warrantyRules.$inferSelect;
export type WarrantyCertificateRow = typeof warrantyCertificates.$inferSelect;
export type WarrantyClaimRow = typeof warrantyClaims.$inferSelect;
export type MaintenancePlanRow = typeof maintenancePlans.$inferSelect;
export type ServiceBookingRow = typeof serviceBookings.$inferSelect;
export type TechnicianRow = typeof technicians.$inferSelect;
export type SparePartRow = typeof spareParts.$inferSelect;
export type CustomerComplaintRow = typeof customerComplaints.$inferSelect;
export type NotificationTemplateRow = typeof notificationTemplates.$inferSelect;
export type MessageJobRow = typeof messageJobs.$inferSelect;
export type DeliveryEventRow = typeof deliveryEvents.$inferSelect;
export type SuppressionListRow = typeof suppressionLists.$inferSelect;

// ============================================================================
// CORPORATE EXPANSION, VALIDATION, DEPLOYMENT & PILOT (PHASES 096-100)
// ============================================================================

export const corporateAccounts = pgTable("corporate_accounts", {
  id: serial("id").primaryKey(),
  accountCode: text("account_code").notNull().unique(),
  companyName: text("company_name").notNull(),
  sector: text("sector").notNull().default("CORPORATE"),
  registrationNumber: text("registration_number").default(""),
  taxId: text("tax_id").default(""),
  primaryContactName: text("primary_contact_name").notNull(),
  primaryContactEmail: text("primary_contact_email").notNull(),
  primaryContactPhone: text("primary_contact_phone").default(""),
  billingAddress: text("billing_address").default(""),
  creditLimit: numeric("credit_limit", { precision: 12, scale: 2 }).notNull().default("15000.00"),
  creditUsed: numeric("credit_used", { precision: 12, scale: 2 }).notNull().default("0.00"),
  paymentTerms: text("payment_terms").notNull().default("NET30"),
  tradeDiscountPercent: integer("trade_discount_percent").notNull().default(15),
  status: text("status").notNull().default("PENDING_APPROVAL"),
  accountManagerEmail: text("account_manager_email").default("b2b@innovistafabriconix.lk"),
  notes: text("notes").default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const corporateMembers = pgTable("corporate_members", {
  id: serial("id").primaryKey(),
  corporateAccountId: integer("corporate_account_id")
    .notNull()
    .references(() => corporateAccounts.id, { onDelete: "cascade" }),
  userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
  name: text("name").notNull(),
  email: text("email").notNull(),
  role: text("role").notNull().default("PROCUREMENT_OFFICER"),
  approvalLimitAmount: numeric("approval_limit_amount", { precision: 12, scale: 2 }).notNull().default("5000.00"),
  canIssuePo: boolean("can_issue_po").notNull().default(true),
  isActive: boolean("is_active").notNull().default(true),
  addedAt: timestamp("added_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("idx_corporate_members_account").on(table.corporateAccountId),
  index("idx_corporate_members_email").on(table.email),
]);

export const corporatePurchaseOrders = pgTable("corporate_purchase_orders", {
  id: serial("id").primaryKey(),
  poNumber: text("po_number").notNull().unique(),
  corporateAccountId: integer("corporate_account_id")
    .notNull()
    .references(() => corporateAccounts.id, { onDelete: "cascade" }),
  companyName: text("company_name").notNull(),
  clientPoReference: text("client_po_reference").notNull(),
  submittedByUserId: integer("submitted_by_user_id").references(() => users.id, { onDelete: "set null" }),
  submittedByEmail: text("submitted_by_email").notNull(),
  grossSubtotal: numeric("gross_subtotal", { precision: 12, scale: 2 }).notNull().default("0.00"),
  tradeDiscountPercent: integer("trade_discount_percent").notNull().default(0),
  tradeDiscountAmount: numeric("trade_discount_amount", { precision: 12, scale: 2 }).notNull().default("0.00"),
  taxAmount: numeric("tax_amount", { precision: 12, scale: 2 }).notNull().default("0.00"),
  netPayableAmount: numeric("net_payable_amount", { precision: 12, scale: 2 }).notNull().default("0.00"),
  currency: text("currency").notNull().default("USD"),
  status: text("status").notNull().default("PENDING_HIERARCHY_APPROVAL"),
  approvalTierRequired: text("approval_tier_required").notNull().default("FINANCE_APPROVER_SIGN_OFF"),
  approverEmail: text("approver_email"),
  approvedAt: timestamp("approved_at", { withTimezone: true }),
  rejectionReason: text("rejection_reason").default(""),
  items: jsonb("items").$type<Array<Record<string, unknown>>>().notNull().default([]),
  deliverySiteAddress: text("delivery_site_address").notNull(),
  notes: text("notes").default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("idx_corporate_pos_account").on(table.corporateAccountId),
  index("idx_corporate_pos_status").on(table.status),
]);

export const corporateStatements = pgTable("corporate_statements", {
  id: serial("id").primaryKey(),
  statementNumber: text("statement_number").notNull().unique(),
  corporateAccountId: integer("corporate_account_id")
    .notNull()
    .references(() => corporateAccounts.id, { onDelete: "cascade" }),
  companyName: text("company_name").notNull(),
  periodLabel: text("period_label").notNull(),
  openingBalance: numeric("opening_balance", { precision: 12, scale: 2 }).notNull().default("0.00"),
  chargesTotal: numeric("charges_total", { precision: 12, scale: 2 }).notNull().default("0.00"),
  paymentsTotal: numeric("payments_total", { precision: 12, scale: 2 }).notNull().default("0.00"),
  closingBalance: numeric("closing_balance", { precision: 12, scale: 2 }).notNull().default("0.00"),
  overdueAmount: numeric("overdue_amount", { precision: 12, scale: 2 }).notNull().default("0.00"),
  dueDate: text("due_date").notNull(),
  status: text("status").notNull().default("OPEN"),
  lineItems: jsonb("line_items").$type<Array<Record<string, unknown>>>().notNull().default([]),
  generatedAt: timestamp("generated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("idx_corporate_statements_account").on(table.corporateAccountId),
]);

export const systemValidationRuns = pgTable("system_validation_runs", {
  id: serial("id").primaryKey(),
  runId: text("run_id").notNull().unique(),
  triggeredBy: text("triggered_by").notNull(),
  environment: text("environment").notNull().default("STAGING"),
  overallStatus: text("overall_status").notNull(),
  criticalCount: integer("critical_count").notNull().default(0),
  passCount: integer("pass_count").notNull().default(0),
  totalChecks: integer("total_checks").notNull().default(13),
  checks: jsonb("checks").$type<Array<Record<string, unknown>>>().notNull().default([]),
  executedAt: timestamp("executed_at", { withTimezone: true }).notNull().defaultNow(),
});

export const deploymentReleases = pgTable("deployment_releases", {
  id: serial("id").primaryKey(),
  releaseTag: text("release_tag").notNull().unique(),
  environment: text("environment").notNull().default("STAGING"),
  gitCommitRef: text("git_commit_ref").notNull(),
  tlsEnforced: boolean("tls_enforced").notNull().default(true),
  privateDbNetwork: boolean("private_db_network").notNull().default(true),
  dbMigrationVersion: text("db_migration_version").notNull(),
  approvalStatus: text("approval_status").notNull().default("PENDING_FOUR_EYES"),
  requestedByEmail: text("requested_by_email").notNull(),
  approvedByEmail: text("approved_by_email"),
  deployedByEmail: text("deployed_by_email"),
  backupSnapshotId: text("backup_snapshot_id").notNull(),
  rollbackTargetTag: text("rollback_target_tag").notNull(),
  healthStatus: text("health_status").notNull().default("HEALTHY"),
  alertsConfigured: boolean("alerts_configured").notNull().default(true),
  logRetentionDays: integer("log_retention_days").notNull().default(90),
  notes: text("notes").default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  deployedAt: timestamp("deployed_at", { withTimezone: true }),
});

export const backgroundWorkerJobs = pgTable("background_worker_jobs", {
  id: serial("id").primaryKey(),
  jobKey: text("job_key").notNull().unique(),
  name: text("name").notNull(),
  scheduleCron: text("schedule_cron").notNull(),
  lastRunAt: timestamp("last_run_at", { withTimezone: true }),
  nextRunAt: timestamp("next_run_at", { withTimezone: true }).notNull().defaultNow(),
  status: text("status").notNull().default("SUCCEEDED"),
  lastProcessedCount: integer("last_processed_count").notNull().default(0),
  lastDurationMs: integer("last_duration_ms").notNull().default(0),
  description: text("description").default(""),
});

export const pilotCustomers = pgTable("pilot_customers", {
  id: serial("id").primaryKey(),
  cohortNumber: integer("cohort_number").notNull(),
  customerName: text("customer_name").notNull(),
  customerEmail: text("customer_email").notNull(),
  segment: text("segment").notNull().default("RESIDENTIAL"),
  orderNumber: text("order_number").notNull(),
  orderType: text("order_type").notNull().default("CUSTOM_MADE"),
  advancePaymentVerified: boolean("advance_payment_verified").notNull().default(false),
  warrantyIssued: boolean("warranty_issued").notNull().default(false),
  cancellationTested: boolean("cancellation_tested").notNull().default(false),
  installationCompleted: boolean("installation_completed").notNull().default(false),
  notificationDelivered: boolean("notification_delivered").notNull().default(false),
  maintenanceRequested: boolean("maintenance_requested").notNull().default(false),
  revenueAmount: numeric("revenue_amount", { precision: 12, scale: 2 }).notNull().default("0.00"),
  actualCostAmount: numeric("actual_cost_amount", { precision: 12, scale: 2 }).notNull().default("0.00"),
  contributionMarginPercent: numeric("contribution_margin_percent", { precision: 5, scale: 2 }).notNull().default("0.00"),
  onTimeDelivery: boolean("on_time_delivery").notNull().default(true),
  csatScore: numeric("csat_score", { precision: 3, scale: 2 }).notNull().default("5.00"),
  status: text("status").notNull().default("IN_FLIGHT"),
  reviewNotes: text("review_notes").default(""),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const improvementRegister = pgTable("improvement_register", {
  id: serial("id").primaryKey(),
  itemCode: text("item_code").notNull().unique(),
  title: text("title").notNull(),
  category: text("category").notNull().default("COMMERCE"),
  releasePhase: text("release_phase").notNull().default("RELEASE_4"),
  commercialImpact: text("commercial_impact").notNull().default("HIGH"),
  complexityScore: integer("complexity_score").notNull().default(2),
  priorityScore: integer("priority_score").notNull().default(80),
  status: text("status").notNull().default("PROPOSED"),
  ownerEmail: text("owner_email").notNull(),
  measuredOutcome: text("measured_outcome").default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type CorporateAccountRow = typeof corporateAccounts.$inferSelect;
export type CorporateMemberRow = typeof corporateMembers.$inferSelect;
export type CorporatePurchaseOrderRow = typeof corporatePurchaseOrders.$inferSelect;
export type CorporateStatementRow = typeof corporateStatements.$inferSelect;
export type PilotCustomerRow = typeof pilotCustomers.$inferSelect;
export type ImprovementRegisterRow = typeof improvementRegister.$inferSelect;
export type DeploymentReleaseRow = typeof deploymentReleases.$inferSelect;

// ============================================================================
// STOREFRONT COMMERCE, PROMO CARDS, COUPONS, ADS & APPROVALS (PHASES 041-050)
// ============================================================================

export const promoCards = pgTable(
  "promo_cards",
  {
    id: serial("id").primaryKey(),
    cardKey: text("card_key").notNull().unique(),
    code: text("code").notNull().unique(),
    claimMode: text("claim_mode").notNull().default("AUTOMATIC"), // 'AUTOMATIC' | 'CLAIMABLE'
    ruleType: text("rule_type").notNull().default("TIMEFRAME"), // 'ITEM' | 'TIMEFRAME' | 'ACCOUNT_TYPE' | 'SPEND_THRESHOLD' | 'WALLET_VOUCHER'
    badge: text("badge").notNull().default("Promo"),
    badgeType: text("badge_type").notNull().default("featured"), // 'featured' | 'trade' | 'shipping' | 'bundle' | 'welcome'
    title: text("title").notNull(),
    discountDisplay: text("discount_display").notNull(),
    discountSuffix: text("discount_suffix").notNull().default("OFF"),
    discountType: text("discount_type").notNull().default("PERCENTAGE"), // 'PERCENTAGE' | 'FIXED' | 'FREE_DELIVERY'
    discountValue: integer("discount_value").notNull().default(10),
    conditionSnippet: text("condition_snippet").notNull().default(""),
    description: text("description").notNull().default(""),
    minSpendLkr: integer("min_spend_lkr").notNull().default(0),
    validFrom: text("valid_from").notNull().default("2026-01-01T00:00:00.000Z"),
    validUntil: text("valid_until").notNull().default("2027-12-31T23:59:59.000Z"),
    eligibleCategory: text("eligible_category").notNull().default("All Collections"),
    eligibleItemCategories: jsonb("eligible_item_categories").$type<string[]>().notNull().default([]),
    eligibleProductIds: jsonb("eligible_product_ids").$type<string[]>().notNull().default([]),
    eligibleAccountRoles: jsonb("eligible_account_roles").$type<string[]>().notNull().default([]),
    barcodeNumber: text("barcode_number").notNull().default("9102847500"),
    dealRoute: text("deal_route").notNull().default("/shop"),
    dealLabel: text("deal_label").notNull().default(""),
    perUserLimit: integer("per_user_limit").notNull().default(5),
    tradeOnly: boolean("trade_only").notNull().default(false),
    isActive: boolean("is_active").notNull().default(true),
    createdByRole: text("created_by_role").default(""),
    createdByEmail: text("created_by_email").default(""),
    terms: jsonb("terms").$type<string[]>().notNull().default([]),
    palette: jsonb("palette").$type<Record<string, unknown>>().notNull().default({}),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_promo_cards_claim_mode").on(table.claimMode),
    index("idx_promo_cards_rule_type").on(table.ruleType),
    index("idx_promo_cards_active").on(table.isActive),
    check("chk_promo_cards_claim_mode", sql`${table.claimMode} IN ('AUTOMATIC', 'CLAIMABLE')`),
    check(
      "chk_promo_cards_discount_type",
      sql`${table.discountType} IN ('PERCENTAGE', 'FIXED', 'FREE_DELIVERY')`
    ),
    check("chk_promo_cards_min_spend", sql`${table.minSpendLkr} >= 0`),
  ]
);

export const promotions = pgTable(
  "promotions",
  {
    id: serial("id").primaryKey(),
    promoKey: text("promo_key").notNull().unique(),
    code: text("code").default(""),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    promoType: text("promo_type").notNull().default("PERCENTAGE_DISCOUNT"),
    discountValue: numeric("discount_value", { precision: 12, scale: 2 }).notNull().default("10.00"),
    minPurchaseAmount: numeric("min_purchase_amount", { precision: 12, scale: 2 }).default("0.00"),
    minQuantity: integer("min_quantity").default(1),
    eligibleCategoryIds: jsonb("eligible_category_ids").$type<string[]>().notNull().default([]),
    eligibleProductIds: jsonb("eligible_product_ids").$type<string[]>().notNull().default([]),
    eligibleTiers: jsonb("eligible_tiers").$type<string[]>().notNull().default([]),
    bundleProductIds: jsonb("bundle_product_ids").$type<string[]>().notNull().default([]),
    priority: integer("priority").notNull().default(5),
    allowStacking: boolean("allow_stacking").notNull().default(true),
    isExclusive: boolean("is_exclusive").notNull().default(false),
    startDate: text("start_date").notNull(),
    endDate: text("end_date").notNull(),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_promotions_active").on(table.isActive),
    index("idx_promotions_type").on(table.promoType),
    check("chk_promotions_priority", sql`${table.priority} >= 0`),
  ]
);

export const coupons = pgTable(
  "coupons",
  {
    id: serial("id").primaryKey(),
    couponKey: text("coupon_key").notNull().unique(),
    code: text("code").notNull().unique(),
    description: text("description").notNull().default(""),
    discountType: text("discount_type").notNull().default("PERCENTAGE"), // 'PERCENTAGE' | 'FIXED'
    discountValue: numeric("discount_value", { precision: 12, scale: 2 }).notNull().default("10.00"),
    validFrom: text("valid_from").notNull(),
    validUntil: text("valid_until").notNull(),
    maxRedemptions: integer("max_redemptions").notNull().default(100),
    currentRedemptions: integer("current_redemptions").notNull().default(0),
    perUserLimit: integer("per_user_limit").notNull().default(2),
    minPurchaseAmount: numeric("min_purchase_amount", { precision: 12, scale: 2 }).notNull().default("0.00"),
    eligibleCustomerTiers: jsonb("eligible_customer_tiers").$type<string[]>().notNull().default([]),
    restrictedProductIds: jsonb("restricted_product_ids").$type<string[]>().notNull().default([]),
    isActive: boolean("is_active").notNull().default(true),
    usageHistory: jsonb("usage_history").$type<Array<Record<string, unknown>>>().notNull().default([]),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_coupons_active").on(table.isActive),
    check("chk_coupons_discount_type", sql`${table.discountType} IN ('PERCENTAGE', 'FIXED')`),
    check("chk_coupons_max_redemptions", sql`${table.maxRedemptions} >= 1`),
  ]
);

export const negotiatedOffers = pgTable(
  "negotiated_offers",
  {
    id: serial("id").primaryKey(),
    offerKey: text("offer_key").notNull().unique(),
    offerNumber: text("offer_number").notNull().unique(),
    productId: text("product_id").notNull(),
    productName: text("product_name").notNull(),
    catalogPrice: numeric("catalog_price", { precision: 12, scale: 2 }).notNull(),
    customerOfferedPrice: numeric("customer_offered_price", { precision: 12, scale: 2 }).notNull(),
    quantity: integer("quantity").notNull().default(1),
    customerUserId: integer("customer_user_id").references(() => users.id, { onDelete: "set null" }),
    customerName: text("customer_name").notNull(),
    customerEmail: text("customer_email").notNull(),
    customerPhone: text("customer_phone").default(""),
    minimumMarginFloor: numeric("minimum_margin_floor", { precision: 12, scale: 2 }).notNull(),
    counterOfferedPrice: numeric("counter_offered_price", { precision: 12, scale: 2 }),
    status: text("status").notNull().default("PENDING_REVIEW"),
    adminNotes: text("admin_notes").default(""),
    requiresSeniorApproval: boolean("requires_senior_approval").notNull().default(false),
    expiresAt: text("expires_at").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_negotiated_offers_status").on(table.status),
    index("idx_negotiated_offers_user").on(table.customerUserId),
  ]
);

export const auctions = pgTable(
  "auctions",
  {
    id: serial("id").primaryKey(),
    auctionKey: text("auction_key").notNull().unique(),
    auctionCode: text("auction_code").notNull().unique(),
    productId: text("product_id").notNull(),
    productName: text("product_name").notNull(),
    productImage: text("product_image").notNull().default(""),
    conditionDescription: text("condition_description").notNull().default(""),
    startingBid: numeric("starting_bid", { precision: 12, scale: 2 }).notNull(),
    reservePrice: numeric("reserve_price", { precision: 12, scale: 2 }).notNull(),
    currentLeadingBid: numeric("current_leading_bid", { precision: 12, scale: 2 }).notNull(),
    minimumBidIncrement: numeric("minimum_bid_increment", { precision: 12, scale: 2 }).notNull(),
    totalBidsCount: integer("total_bids_count").notNull().default(0),
    leadingBidderId: integer("leading_bidder_id").references(() => users.id, { onDelete: "set null" }),
    leadingBidderName: text("leading_bidder_name"),
    openingTime: text("opening_time").notNull(),
    closingTime: text("closing_time").notNull(),
    status: text("status").notNull().default("LIVE"),
    publishedConditions: jsonb("published_conditions").$type<Record<string, unknown>>().notNull().default({}),
    reviewNotes: text("review_notes").default(""),
    bidHistory: jsonb("bid_history").$type<Array<Record<string, unknown>>>().notNull().default([]),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_auctions_status").on(table.status),
    index("idx_auctions_leading_bidder").on(table.leadingBidderId),
  ]
);

export const storefrontAds = pgTable(
  "storefront_ads",
  {
    id: serial("id").primaryKey(),
    adKey: text("ad_key").notNull().unique(),
    title: text("title").notNull(),
    campaignId: text("campaign_id").default(""),
    placement: text("placement").notNull().default("HOMEPAGE_BANNER"),
    headline: text("headline").notNull(),
    subheadline: text("subheadline").default(""),
    ctaText: text("cta_text").notNull().default("Explore Offer"),
    ctaUrl: text("cta_url").notNull().default("/shop"),
    mediaUrl: text("media_url").notNull().default(""),
    mediaType: text("media_type").notNull().default("IMAGE"),
    backgroundColor: text("background_color").default("#22577a"),
    textColor: text("text_color").default("#ffffff"),
    isActive: boolean("is_active").notNull().default(true),
    startAt: text("start_at").notNull(),
    endAt: text("end_at").notNull(),
    impressions: integer("impressions").notNull().default(0),
    clicks: integer("clicks").notNull().default(0),
    conversions: integer("conversions").notNull().default(0),
    priority: integer("priority").notNull().default(5),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_storefront_ads_placement").on(table.placement),
    index("idx_storefront_ads_active").on(table.isActive),
  ]
);

export const storefrontPopups = pgTable(
  "storefront_popups",
  {
    id: serial("id").primaryKey(),
    popupKey: text("popup_key").notNull().unique(),
    title: text("title").notNull(),
    headline: text("headline").notNull(),
    bodyText: text("body_text").notNull().default(""),
    imageUrl: text("image_url").default(""),
    displayLocation: text("display_location").notNull().default("HOMEPAGE_ONLY"),
    triggerTiming: text("trigger_timing").notNull().default("DELAY_10S"),
    customerSegment: text("customer_segment").notNull().default("ALL"),
    frequency: text("frequency").notNull().default("ONCE_PER_SESSION"),
    dismissalBehavior: text("dismissal_behavior").notNull().default("DISMISS_7D"),
    promotionCode: text("promotion_code").default(""),
    actionUrl: text("action_url").default("/shop"),
    actionButtonText: text("action_button_text").notNull().default("Claim Offer"),
    expiresAt: text("expires_at").notNull(),
    isActive: boolean("is_active").notNull().default(true),
    isCheckoutSuppressed: boolean("is_checkout_suppressed").notNull().default(true),
    impressionsCount: integer("impressions_count").notNull().default(0),
    dismissalsCount: integer("dismissals_count").notNull().default(0),
    clicksCount: integer("clicks_count").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("idx_storefront_popups_active").on(table.isActive)]
);

export const marketingCampaigns = pgTable(
  "marketing_campaigns",
  {
    id: serial("id").primaryKey(),
    campaignKey: text("campaign_key").notNull().unique(),
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
    tagline: text("tagline").notNull().default(""),
    heroBannerUrl: text("hero_banner_url").notNull().default(""),
    description: text("description").notNull().default(""),
    targetSegment: text("target_segment").notNull().default("All Customers"),
    promotionalProductIds: jsonb("promotional_product_ids").$type<string[]>().notNull().default([]),
    discountBadgeText: text("discount_badge_text").default(""),
    highlightColor: text("highlight_color").notNull().default("#0d9488"),
    trackingParameters: jsonb("tracking_parameters").$type<Record<string, string>>().notNull().default({}),
    inquiriesCount: integer("inquiries_count").notNull().default(0),
    ordersCount: integer("orders_count").notNull().default(0),
    conversions: integer("conversions").notNull().default(0),
    totalRevenue: numeric("total_revenue", { precision: 12, scale: 2 }).notNull().default("0.00"),
    budget: numeric("budget", { precision: 12, scale: 2 }).notNull().default("0.00"),
    startDate: text("start_date").notNull(),
    endDate: text("end_date").notNull(),
    status: text("status").notNull().default("ACTIVE"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("idx_marketing_campaigns_status").on(table.status)]
);

export const contentGuides = pgTable(
  "content_guides",
  {
    id: serial("id").primaryKey(),
    guideKey: text("guide_key").notNull().unique(),
    slug: text("slug").notNull().unique(),
    guideType: text("guide_type").notNull().default("STYLE_GUIDE"),
    title: text("title").notNull(),
    subtitle: text("subtitle").notNull().default(""),
    heroImage: text("hero_image").notNull().default(""),
    author: text("author").notNull().default("Innovista Studio"),
    readTimeMinutes: integer("read_time_minutes").notNull().default(5),
    tags: jsonb("tags").$type<string[]>().notNull().default([]),
    canonicalUrl: text("canonical_url").notNull().default(""),
    metaDescription: text("meta_description").notNull().default(""),
    sections: jsonb("sections").$type<Array<Record<string, unknown>>>().notNull().default([]),
    linkedProductIds: jsonb("linked_product_ids").$type<string[]>().notNull().default([]),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("idx_content_guides_type").on(table.guideType)]
);

export const savedCarts = pgTable(
  "saved_carts",
  {
    id: serial("id").primaryKey(),
    cartKey: text("cart_key").notNull().unique(),
    userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
    sessionId: text("session_id").default(""),
    title: text("title").notNull(),
    items: jsonb("items").$type<Array<Record<string, unknown>>>().notNull().default([]),
    subtotal: numeric("subtotal", { precision: 12, scale: 2 }).notNull().default("0.00"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("idx_saved_carts_user_id").on(table.userId)]
);

export const adApprovalSubmissions = pgTable(
  "ad_approval_submissions",
  {
    id: serial("id").primaryKey(),
    submissionKey: text("submission_key").notNull().unique(),
    submissionNumber: text("submission_number").notNull().unique(),
    type: text("type").notNull(),
    title: text("title").notNull(),
    summary: text("summary").notNull().default(""),
    targetKey: text("target_key").default(""),
    targetId: text("target_id").default(""),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull().default({}),
    status: text("status").notNull().default("PENDING_APPROVAL"),
    submittedByUserId: integer("submitted_by_user_id").references(() => users.id, { onDelete: "set null" }),
    submittedByEmail: text("submitted_by_email").notNull(),
    submittedByName: text("submitted_by_name").notNull(),
    submittedByRole: text("submitted_by_role").notNull(),
    submittedAt: timestamp("submitted_at", { withTimezone: true }).notNull().defaultNow(),
    reviewedByUserId: integer("reviewed_by_user_id").references(() => users.id, { onDelete: "set null" }),
    reviewedByEmail: text("reviewed_by_email").default(""),
    reviewedByName: text("reviewed_by_name").default(""),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    reviewComment: text("review_comment").default(""),
  },
  (table) => [
    index("idx_ad_approval_status").on(table.status),
    index("idx_ad_approval_submitter").on(table.submittedByEmail),
    check(
      "chk_ad_approval_status",
      sql`${table.status} IN ('PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'WITHDRAWN')`
    ),
  ]
);

export const enterpriseOrders = pgTable(
  "enterprise_orders",
  {
    id: serial("id").primaryKey(),
    orderNumber: text("order_number").notNull().unique(),
    orderType: text("order_type").notNull().default("READY_STOCK"),
    customerUserId: integer("customer_user_id").references(() => users.id, { onDelete: "set null" }),
    customerName: text("customer_name").notNull(),
    customerEmail: text("customer_email").notNull(),
    customerPhone: text("customer_phone").default(""),
    customerBusinessTier: text("customer_business_tier").notNull().default("REGULAR"),
    items: jsonb("items").$type<Array<Record<string, unknown>>>().notNull().default([]),
    financials: jsonb("financials").$type<Record<string, unknown>>().notNull().default({}),
    orderStatus: text("order_status").notNull().default("PENDING_PAYMENT"),
    paymentStatus: text("payment_status").notNull().default("UNPAID"),
    paymentMethod: text("payment_method").notNull().default("BANK_TRANSFER"),
    shippingAddress: jsonb("shipping_address").$type<Record<string, string>>().notNull().default({}),
    documents: jsonb("documents").$type<Array<Record<string, unknown>>>().notNull().default([]),
    notes: jsonb("notes").$type<Array<Record<string, unknown>>>().notNull().default([]),
    events: jsonb("events").$type<Array<Record<string, unknown>>>().notNull().default([]),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_enterprise_orders_status").on(table.orderStatus),
    index("idx_enterprise_orders_customer").on(table.customerUserId),
    index("idx_enterprise_orders_email").on(table.customerEmail),
  ]
);

export const bankTransfers = pgTable(
  "bank_transfers",
  {
    id: serial("id").primaryKey(),
    transferNumber: text("transfer_number").notNull().unique(),
    orderNumber: text("order_number").notNull(),
    depositorName: text("depositor_name").notNull(),
    bankName: text("bank_name").notNull(),
    transactionReference: text("transaction_reference").notNull(),
    transferAmount: numeric("transfer_amount", { precision: 12, scale: 2 }).notNull().default("0.00"),
    currency: text("currency").notNull().default("USD"),
    slipImageUrl: text("slip_image_url").default(""),
    status: text("status").notNull().default("PENDING_VERIFICATION"),
    verifiedByUserId: integer("verified_by_user_id").references(() => users.id, { onDelete: "set null" }),
    verificationNotes: text("verification_notes").default(""),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_bank_transfers_status").on(table.status),
    index("idx_bank_transfers_order_number").on(table.orderNumber),
  ]
);

export const invoices = pgTable(
  "invoices",
  {
    id: serial("id").primaryKey(),
    invoiceNumber: text("invoice_number").notNull().unique(),
    orderId: integer("order_id")
      .notNull()
      .references(() => enterpriseOrders.id, { onDelete: "cascade" }),
    orderNumber: text("order_number").notNull(),
    invoiceType: text("invoice_type").notNull().default("PROFORMA"),
    version: integer("version").notNull().default(1),
    issueDate: text("issue_date").notNull(),
    dueDate: text("due_date").notNull(),
    currency: text("currency").notNull().default("USD"),
    customerDetails: jsonb("customer_details").$type<Record<string, string>>().notNull().default({}),
    companyDetails: jsonb("company_details").$type<Record<string, string>>().notNull().default({}),
    lineItems: jsonb("line_items").$type<Array<Record<string, unknown>>>().notNull().default([]),
    subtotal: numeric("subtotal", { precision: 12, scale: 2 }).notNull().default("0.00"),
    taxAmount: numeric("tax_amount", { precision: 12, scale: 2 }).notNull().default("0.00"),
    discountAmount: numeric("discount_amount", { precision: 12, scale: 2 }).notNull().default("0.00"),
    totalAmount: numeric("total_amount", { precision: 12, scale: 2 }).notNull().default("0.00"),
    paidAmount: numeric("paid_amount", { precision: 12, scale: 2 }).notNull().default("0.00"),
    balanceDue: numeric("balance_due", { precision: 12, scale: 2 }).notNull().default("0.00"),
    status: text("status").notNull().default("ISSUED"),
    previousVersions: jsonb("previous_versions").$type<Array<Record<string, unknown>>>().notNull().default([]),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_invoices_order_id").on(table.orderId),
    index("idx_invoices_order_number").on(table.orderNumber),
    index("idx_invoices_status").on(table.status),
  ]
);

export const financialLedger = pgTable(
  "financial_ledger",
  {
    id: serial("id").primaryKey(),
    entryNumber: text("entry_number").notNull().unique(),
    entryType: text("entry_type").notNull(),
    orderId: integer("order_id")
      .notNull()
      .references(() => enterpriseOrders.id, { onDelete: "cascade" }),
    orderNumber: text("order_number").notNull(),
    amount: numeric("amount", { precision: 12, scale: 2 }).notNull().default("0.00"),
    currency: text("currency").notNull().default("USD"),
    referenceId: text("reference_id").notNull().default(""),
    notes: text("notes").default(""),
    authorizedBy: text("authorized_by").notNull().default("system"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_financial_ledger_type").on(table.entryType),
    index("idx_financial_ledger_order_id").on(table.orderId),
    index("idx_financial_ledger_order_number").on(table.orderNumber),
  ]
);

export const locationPricingZones = pgTable(
  "location_pricing_zones",
  {
    id: serial("id").primaryKey(),
    zoneKey: text("zone_key").notNull().unique(),
    name: text("name").notNull(),
    country: text("country").notNull().default("Sri Lanka"),
    region: text("region").notNull().default(""),
    cities: jsonb("cities").$type<string[]>().notNull().default([]),
    postalPrefixes: jsonb("postal_prefixes").$type<string[]>().notNull().default([]),
    priceMultiplier: numeric("price_multiplier", { precision: 6, scale: 3 }).notNull().default("1.000"),
    fixedAdjustmentUsd: numeric("fixed_adjustment_usd", { precision: 10, scale: 2 }).notNull().default("0.00"),
    shippingFeeUsd: numeric("shipping_fee_usd", { precision: 10, scale: 2 }).notNull().default("0.00"),
    estimatedDays: integer("estimated_days").notNull().default(3),
    currencyCode: text("currency_code").notNull().default("LKR"),
    isDefault: boolean("is_default").notNull().default(false),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_location_zones_active").on(table.isActive),
    index("idx_location_zones_country").on(table.country),
  ]
);

export const unifiedProducts = pgTable(
  "unified_products",
  {
    id: serial("id").primaryKey(),
    productKey: text("product_key").notNull().unique(),
    slug: text("slug").notNull(),
    sku: text("sku").default(""),
    title: text("title").notNull(),
    category: text("category").default(""),
    brand: text("brand").default(""),
    basePriceUsd: numeric("base_price_usd", { precision: 12, scale: 2 }).notNull().default("0.00"),
    comparePriceUsd: numeric("compare_price_usd", { precision: 12, scale: 2 }),
    keywords: jsonb("keywords").$type<string[]>().notNull().default([]),
    relatedProductIds: jsonb("related_product_ids").$type<string[]>().notNull().default([]),
    similarProductIds: jsonb("similar_product_ids").$type<string[]>().notNull().default([]),
    frequentlyBoughtTogetherIds: jsonb("frequently_bought_together_ids").$type<string[]>().notNull().default([]),
    locationPrices: jsonb("location_prices").$type<Array<Record<string, unknown>>>().notNull().default([]),
    giftOffer: jsonb("gift_offer").$type<Record<string, unknown> | null>(),
    bundleOffer: jsonb("bundle_offer").$type<Record<string, unknown> | null>(),
    vouchers: jsonb("vouchers").$type<Array<Record<string, unknown>>>().notNull().default([]),
    videos: jsonb("videos").$type<Array<Record<string, unknown>>>().notNull().default([]),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull().default({}),
    status: text("status").notNull().default("published"),
    isDeleted: boolean("is_deleted").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_unified_products_slug").on(table.slug),
    index("idx_unified_products_status").on(table.status, table.isDeleted),
  ]
);

export const seasonalEffectsRules = pgTable(
  "seasonal_effects_rules",
  {
    id: serial("id").primaryKey(),
    ruleKey: text("rule_key").notNull().unique(),
    name: text("name").notNull(),
    seasonType: text("season_type").notNull().default("christmas"),
    description: text("description").notNull().default(""),
    enabled: boolean("enabled").notNull().default(true),
    activationMode: text("activation_mode").notNull().default("SCHEDULED"),
    startAt: timestamp("start_at", { withTimezone: true }).notNull().defaultNow(),
    endAt: timestamp("end_at", { withTimezone: true }).notNull().defaultNow(),
    dailyStartTime: text("daily_start_time").notNull().default(""),
    dailyEndTime: text("daily_end_time").notNull().default(""),
    priority: integer("priority").notNull().default(10),
    motionConfig: jsonb("motion_config").$type<Record<string, unknown>>().notNull().default({}),
    headerRibbon: jsonb("header_ribbon").$type<Record<string, unknown>>().notNull().default({}),
    footerRibbon: jsonb("footer_ribbon").$type<Record<string, unknown>>().notNull().default({}),
    updatedByUserId: integer("updated_by_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_seasonal_rules_active").on(table.enabled, table.activationMode),
    index("idx_seasonal_rules_window").on(table.startAt, table.endAt),
  ]
);

export const promoCardClaims = pgTable(
  "promo_card_claims",
  {
    id: serial("id").primaryKey(),
    claimKey: text("claim_key").notNull().unique(),
    promoCardId: text("promo_card_id").notNull(),
    promoCode: text("promo_code").notNull(),
    userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
    userEmail: text("user_email").notNull().default(""),
    status: text("status").notNull().default("CLAIMED"), // 'CLAIMED' | 'REDEEMED' | 'EXPIRED'
    redeemedOrderNumber: text("redeemed_order_number"),
    discountLkr: numeric("discount_lkr", { precision: 12, scale: 2 }).notNull().default("0.00"),
    claimedAt: timestamp("claimed_at", { withTimezone: true }).notNull().defaultNow(),
    redeemedAt: timestamp("redeemed_at", { withTimezone: true }),
  },
  (table) => [
    index("idx_promo_claims_user").on(table.userId, table.promoCode),
    index("idx_promo_claims_code").on(table.promoCode, table.status),
  ]
);

export type PromoCardRow = typeof promoCards.$inferSelect;
export type PromotionRow = typeof promotions.$inferSelect;
export type CouponRow = typeof coupons.$inferSelect;
export type NegotiatedOfferRow = typeof negotiatedOffers.$inferSelect;
export type AuctionRow = typeof auctions.$inferSelect;
export type StorefrontAdRow = typeof storefrontAds.$inferSelect;
export type StorefrontPopupRow = typeof storefrontPopups.$inferSelect;
export type MarketingCampaignRow = typeof marketingCampaigns.$inferSelect;
export type ContentGuideRow = typeof contentGuides.$inferSelect;
export type SavedCartRow = typeof savedCarts.$inferSelect;
export type AdApprovalSubmissionRow = typeof adApprovalSubmissions.$inferSelect;
export type EnterpriseOrderRow = typeof enterpriseOrders.$inferSelect;
export type BankTransferRow = typeof bankTransfers.$inferSelect;
export type InvoiceRow = typeof invoices.$inferSelect;
export type FinancialLedgerRow = typeof financialLedger.$inferSelect;
export type LocationPricingZoneRow = typeof locationPricingZones.$inferSelect;
export type UnifiedProductRow = typeof unifiedProducts.$inferSelect;
export type SeasonalEffectRuleRow = typeof seasonalEffectsRules.$inferSelect;
export type PromoCardClaimRow = typeof promoCardClaims.$inferSelect;

// ============================================================================
// EMAIL AUTOMATION ENGINE, PAYMENT IDEMPOTENCY & STOREFRONT PERSISTENCE
// ============================================================================

export const emailTemplates = pgTable(
  "email_templates",
  {
    id: serial("id").primaryKey(),
    templateKey: text("template_key").notNull().unique(),
    code: text("code").notNull(),
    name: text("name").notNull(),
    category: text("category").notNull().default("G"),
    type: text("type").notNull().default("TRANSACTIONAL"),
    triggerEvent: text("trigger_event").notNull().default("MANUAL_TRIGGER"),
    departmentKey: text("department_key").notNull().default("marketing"),
    subject: text("subject").notNull(),
    preheader: text("preheader").notNull().default(""),
    heading: text("heading").notNull().default(""),
    bodyHtml: text("body_html").notNull(),
    bodyText: text("body_text").notNull().default(""),
    ctaText: text("cta_text").notNull().default(""),
    ctaUrl: text("cta_url").notNull().default(""),
    variables: jsonb("variables").$type<string[]>().notNull().default([]),
    isActive: boolean("is_active").notNull().default(true),
    version: integer("version").notNull().default(1),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_email_templates_category").on(table.category),
    index("idx_email_templates_trigger").on(table.triggerEvent),
    index("idx_email_templates_active").on(table.isActive),
    check("chk_email_templates_type", sql`${table.type} IN ('TRANSACTIONAL', 'MARKETING', 'SYSTEM')`),
  ]
);

export const emailTemplateVersions = pgTable(
  "email_template_versions",
  {
    id: serial("id").primaryKey(),
    versionKey: text("version_key").notNull().unique(),
    templateKey: text("template_key")
      .notNull()
      .references(() => emailTemplates.templateKey, { onDelete: "cascade" }),
    version: integer("version").notNull(),
    subject: text("subject").notNull(),
    preheader: text("preheader").notNull().default(""),
    heading: text("heading").notNull().default(""),
    bodyHtml: text("body_html").notNull(),
    bodyText: text("body_text").notNull().default(""),
    ctaText: text("cta_text").notNull().default(""),
    ctaUrl: text("cta_url").notNull().default(""),
    departmentKey: text("department_key").notNull().default("marketing"),
    updatedBy: text("updated_by").notNull().default("system"),
    changeSummary: text("change_summary").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("uq_email_template_versions_pair").on(table.templateKey, table.version),
  ]
);

export const emailSignatures = pgTable("email_signatures", {
  departmentKey: text("department_key").primaryKey(),
  departmentName: text("department_name").notNull(),
  payload: jsonb("payload").$type<Record<string, unknown>>().notNull().default({}),
  updatedBy: text("updated_by").notNull().default("system"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const emailAutomationRules = pgTable(
  "email_automation_rules",
  {
    id: serial("id").primaryKey(),
    ruleKey: text("rule_key").notNull().unique(),
    name: text("name").notNull(),
    isEnabled: boolean("is_enabled").notNull().default(true),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull().default({}),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("idx_email_automation_rules_enabled").on(table.isEnabled)]
);

export const emailQueue = pgTable(
  "email_queue",
  {
    id: serial("id").primaryKey(),
    queueKey: text("queue_key").notNull().unique(),
    templateKey: text("template_key").notNull(),
    recipientEmail: text("recipient_email").notNull(),
    recipientName: text("recipient_name").notNull().default(""),
    subject: text("subject").notNull(),
    renderedHtml: text("rendered_html").notNull().default(""),
    renderedText: text("rendered_text").notNull().default(""),
    status: text("status").notNull().default("QUEUED"),
    attempts: integer("attempts").notNull().default(0),
    maxAttempts: integer("max_attempts").notNull().default(5),
    lastAttemptAt: timestamp("last_attempt_at", { withTimezone: true }),
    errorMessage: text("error_message"),
    triggerEvent: text("trigger_event").notNull().default(""),
    idempotencyKey: text("idempotency_key"),
    scheduledFor: timestamp("scheduled_for", { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_email_queue_status").on(table.status),
    index("idx_email_queue_idempotency").on(table.idempotencyKey),
    index("idx_email_queue_recipient").on(table.recipientEmail),
    check("chk_email_queue_status", sql`${table.status} IN ('QUEUED', 'PROCESSING', 'DELIVERED', 'FAILED', 'SUPPRESSED')`),
  ]
);

export const emailDeliveryLogs = pgTable(
  "email_delivery_logs",
  {
    id: serial("id").primaryKey(),
    logKey: text("log_key").notNull().unique(),
    queueKey: text("queue_key"),
    templateKey: text("template_key").notNull(),
    templateName: text("template_name").notNull().default(""),
    recipientEmail: text("recipient_email").notNull(),
    subject: text("subject").notNull().default(""),
    triggerEvent: text("trigger_event").notNull().default(""),
    deliveryStatus: text("delivery_status").notNull().default("DELIVERED"),
    providerMessageId: text("provider_message_id"),
    openedAt: timestamp("opened_at", { withTimezone: true }),
    clickedAt: timestamp("clicked_at", { withTimezone: true }),
    bounceType: text("bounce_type"),
    ipAddress: text("ip_address"),
    sentAt: timestamp("sent_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_email_delivery_logs_recipient").on(table.recipientEmail),
    index("idx_email_delivery_logs_template").on(table.templateKey),
    index("idx_email_delivery_logs_status").on(table.deliveryStatus),
    check("chk_email_delivery_status", sql`${table.deliveryStatus} IN ('DELIVERED', 'BOUNCED', 'SUPPRESSED', 'DROPPED')`),
  ]
);

export const emailSuppressionList = pgTable("email_suppression_list", {
  id: serial("id").primaryKey(),
  entryKey: text("entry_key").notNull().unique(),
  email: text("email").notNull().unique(),
  reason: text("reason").notNull().default("ADMIN_SUPPRESSED"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const emailAuditLogs = pgTable(
  "email_audit_logs",
  {
    id: serial("id").primaryKey(),
    auditKey: text("audit_key").notNull().unique(),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id").notNull(),
    action: text("action").notNull(),
    operator: text("operator").notNull().default("system"),
    details: text("details").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("idx_email_audit_logs_entity").on(table.entityType, table.entityId)]
);

export const emailSettings = pgTable("email_settings", {
  settingKey: text("setting_key").primaryKey(),
  payload: jsonb("payload").$type<Record<string, unknown>>().notNull().default({}),
  updatedBy: text("updated_by").notNull().default("system"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const paymentWebhookEvents = pgTable(
  "payment_webhook_events",
  {
    id: serial("id").primaryKey(),
    eventId: text("event_id").notNull().unique(),
    provider: text("provider").notNull(),
    transactionReference: text("transaction_reference").notNull(),
    orderNumber: text("order_number").notNull().default(""),
    amount: numeric("amount", { precision: 12, scale: 2 }).notNull().default("0.00"),
    status: text("status").notNull().default("RECEIVED"),
    signatureValid: boolean("signature_valid").notNull().default(false),
    processedAt: timestamp("processed_at", { withTimezone: true }).notNull().defaultNow(),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull().default({}),
  },
  (table) => [
    index("idx_payment_webhook_provider").on(table.provider),
    index("idx_payment_webhook_order").on(table.orderNumber),
  ]
);

export const productViewEvents = pgTable(
  "product_view_events",
  {
    id: serial("id").primaryKey(),
    productId: text("product_id").notNull(),
    productName: text("product_name").notNull().default(""),
    userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
    sessionId: text("session_id").default(""),
    viewedAt: timestamp("viewed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_product_view_events_product").on(table.productId),
    index("idx_product_view_events_viewed_at").on(table.viewedAt),
  ]
);

export const deliverySlotReservations = pgTable(
  "delivery_slot_reservations",
  {
    id: serial("id").primaryKey(),
    reservationCode: text("reservation_code").notNull().unique(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    customerEmail: text("customer_email").notNull(),
    orderNumber: text("order_number").default(""),
    preferredDate: text("preferred_date").notNull(),
    timeWindow: text("time_window").notNull().default("09:00 - 12:00"),
    zone: text("zone").notNull().default("COLOMBO_METRO"),
    notes: text("notes").default(""),
    status: text("status").notNull().default("RESERVED"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_delivery_slots_user").on(table.userId),
    index("idx_delivery_slots_date_zone").on(table.preferredDate, table.zone),
  ]
);

export const userWishlists = pgTable(
  "user_wishlists",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    productId: text("product_id").notNull(),
    productTitle: text("product_title").default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("uq_user_wishlists_pair").on(table.userId, table.productId),
    index("idx_user_wishlists_user").on(table.userId),
  ]
);

export const feedbackHelpfulVotes = pgTable(
  "feedback_helpful_votes",
  {
    id: serial("id").primaryKey(),
    feedbackId: integer("feedback_id")
      .notNull()
      .references(() => customerFeedbacks.id, { onDelete: "cascade" }),
    voterKey: text("voter_key").notNull(),
    userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("uq_feedback_helpful_voter").on(table.feedbackId, table.voterKey),
    index("idx_feedback_helpful_feedback").on(table.feedbackId),
  ]
);

export const brands = pgTable(
  "brands",
  {
    id: serial("id").primaryKey(),
    brandKey: text("brand_key").notNull().unique(),
    name: text("name").notNull(),
    slug: text("slug").notNull().unique(),
    logoUrl: text("logo_url").notNull().default(""),
    websiteUrl: text("website_url").notNull().default(""),
    description: text("description").notNull().default(""),
    country: text("country").notNull().default(""),
    displayOrder: integer("display_order").notNull().default(0),
    isFeatured: boolean("is_featured").notNull().default(true),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_brands_active_order").on(table.isActive, table.displayOrder),
  ]
);

// ============================================================================
// EXTENDED DRIZZLE RELATIONS (ENTERPRISE, CORPORATE, COMMERCE & EMAIL)
// ============================================================================
export const rolesRelations = relations(roles, ({ many }) => ({
  rolePermissions: many(rolePermissions),
  userRoles: many(userRoles),
}));

export const permissionsRelations = relations(permissions, ({ many }) => ({
  rolePermissions: many(rolePermissions),
}));

export const rolePermissionsRelations = relations(rolePermissions, ({ one }) => ({
  role: one(roles, { fields: [rolePermissions.roleId], references: [roles.id] }),
  permission: one(permissions, { fields: [rolePermissions.permissionId], references: [permissions.id] }),
}));

export const userRolesRelations = relations(userRoles, ({ one }) => ({
  user: one(users, { fields: [userRoles.userId], references: [users.id] }),
  role: one(roles, { fields: [userRoles.roleId], references: [roles.id] }),
}));

export const corporateAccountsRelations = relations(corporateAccounts, ({ many }) => ({
  members: many(corporateMembers),
  purchaseOrders: many(corporatePurchaseOrders),
  statements: many(corporateStatements),
}));

export const corporateMembersRelations = relations(corporateMembers, ({ one }) => ({
  account: one(corporateAccounts, {
    fields: [corporateMembers.corporateAccountId],
    references: [corporateAccounts.id],
  }),
  user: one(users, { fields: [corporateMembers.userId], references: [users.id] }),
}));

export const enterpriseOrdersRelations = relations(enterpriseOrders, ({ one, many }) => ({
  customer: one(users, { fields: [enterpriseOrders.customerUserId], references: [users.id] }),
  invoices: many(invoices),
  ledgerEntries: many(financialLedger),
  refunds: many(refunds),
}));

export const invoicesRelations = relations(invoices, ({ one }) => ({
  order: one(enterpriseOrders, { fields: [invoices.orderId], references: [enterpriseOrders.id] }),
}));

export const financialLedgerRelations = relations(financialLedger, ({ one }) => ({
  order: one(enterpriseOrders, { fields: [financialLedger.orderId], references: [enterpriseOrders.id] }),
}));

export const refundsRelations = relations(refunds, ({ one }) => ({
  order: one(enterpriseOrders, { fields: [refunds.orderId], references: [enterpriseOrders.id] }),
}));

export const emailTemplatesRelations = relations(emailTemplates, ({ many }) => ({
  versions: many(emailTemplateVersions),
}));

export const emailTemplateVersionsRelations = relations(emailTemplateVersions, ({ one }) => ({
  template: one(emailTemplates, {
    fields: [emailTemplateVersions.templateKey],
    references: [emailTemplates.templateKey],
  }),
}));

export const userWishlistsRelations = relations(userWishlists, ({ one }) => ({
  user: one(users, { fields: [userWishlists.userId], references: [users.id] }),
}));

export const deliverySlotReservationsRelations = relations(deliverySlotReservations, ({ one }) => ({
  user: one(users, { fields: [deliverySlotReservations.userId], references: [users.id] }),
}));

export const feedbackHelpfulVotesRelations = relations(feedbackHelpfulVotes, ({ one }) => ({
  feedback: one(customerFeedbacks, {
    fields: [feedbackHelpfulVotes.feedbackId],
    references: [customerFeedbacks.id],
  }),
  user: one(users, { fields: [feedbackHelpfulVotes.userId], references: [users.id] }),
}));

export type EmailTemplateRow = typeof emailTemplates.$inferSelect;
export type EmailTemplateVersionRow = typeof emailTemplateVersions.$inferSelect;
export type EmailSignatureRow = typeof emailSignatures.$inferSelect;
export type EmailAutomationRuleRow = typeof emailAutomationRules.$inferSelect;
export type EmailQueueRow = typeof emailQueue.$inferSelect;
export type EmailDeliveryLogRow = typeof emailDeliveryLogs.$inferSelect;
export type EmailSuppressionRow = typeof emailSuppressionList.$inferSelect;
export type EmailAuditLogRow = typeof emailAuditLogs.$inferSelect;
export type EmailSettingRow = typeof emailSettings.$inferSelect;
export type PaymentWebhookEventRow = typeof paymentWebhookEvents.$inferSelect;
export type ProductViewEventRow = typeof productViewEvents.$inferSelect;
export type DeliverySlotReservationRow = typeof deliverySlotReservations.$inferSelect;
export type UserWishlistRow = typeof userWishlists.$inferSelect;
export type FeedbackHelpfulVoteRow = typeof feedbackHelpfulVotes.$inferSelect;
export type BrandRow = typeof brands.$inferSelect;

// ============================================================================
// SERVICE CENTRE FOUNDATION TABLES
// (Reuses users, corporate_accounts, corporate_members, notification_preferences)
// ============================================================================

export const serviceDefinitions = pgTable(
  "service_definitions",
  {
    id: serial("id").primaryKey(),
    slug: text("slug").notNull().unique(),
    category: text("category").notNull(),
    title: text("title").notNull(),
    summary: text("summary").notNull().default(""),
    description: text("description").notNull().default(""),
    estimatedDurationLabel: text("estimated_duration_label").notNull().default(""),
    startingPrice: numeric("starting_price", { precision: 12, scale: 2 }).notNull().default("0.00"),
    currency: text("currency").notNull().default("LKR"),
    requiresSiteVisit: boolean("requires_site_visit").notNull().default(false),
    requiresEstimate: boolean("requires_estimate").notNull().default(false),
    fields: jsonb("fields").$type<Array<Record<string, unknown>>>().notNull().default([]),
    steps: jsonb("steps").$type<Array<Record<string, unknown>>>().notNull().default([]),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_service_definitions_category").on(table.category),
    index("idx_service_definitions_active").on(table.isActive),
  ]
);

export const serviceRequests = pgTable(
  "service_requests",
  {
    id: serial("id").primaryKey(),
    referenceCode: text("reference_code").notNull().unique(),
    userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
    companyId: integer("company_id").references(() => corporateAccounts.id, { onDelete: "set null" }),
    serviceId: integer("service_id").notNull().references(() => serviceDefinitions.id, { onDelete: "restrict" }),
    serviceSlug: text("service_slug").notNull(),
    serviceTitle: text("service_title").notNull(),
    serviceCategory: text("service_category").notNull(),
    contactName: text("contact_name").notNull().default(""),
    contactEmail: text("contact_email").notNull().default(""),
    contactPhone: text("contact_phone").notNull().default(""),
    location: text("location").notNull().default(""),
    summary: text("summary").notNull().default(""),
    formData: jsonb("form_data").$type<Record<string, unknown>>().notNull().default({}),
    currentStep: integer("current_step").notNull().default(1),
    totalSteps: integer("total_steps").notNull().default(3),
    status: text("status").notNull().default("DRAFT"),
    paymentReceiptStatus: text("payment_receipt_status").notNull().default("NOT_REQUIRED"),
    bookingConfirmationStatus: text("booking_confirmation_status").notNull().default("NOT_BOOKED"),
    resumeTokenHash: text("resume_token_hash").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_service_requests_user").on(table.userId),
    index("idx_service_requests_company").on(table.companyId),
    index("idx_service_requests_status").on(table.status),
    index("idx_service_requests_service").on(table.serviceId),
  ]
);

export const serviceEstimateVersions = pgTable(
  "service_estimate_versions",
  {
    id: serial("id").primaryKey(),
    requestId: integer("request_id").notNull().references(() => serviceRequests.id, { onDelete: "cascade" }),
    versionNumber: integer("version_number").notNull(),
    status: text("status").notNull().default("SENT"),
    priceKind: text("price_kind").notNull().default("ESTIMATE"),
    currency: text("currency").notNull().default("LKR"),
    subtotalAmount: numeric("subtotal_amount", { precision: 12, scale: 2 }).notNull().default("0.00"),
    taxAmount: numeric("tax_amount", { precision: 12, scale: 2 }).notNull().default("0.00"),
    totalAmount: numeric("total_amount", { precision: 12, scale: 2 }).notNull().default("0.00"),
    depositAmount: numeric("deposit_amount", { precision: 12, scale: 2 }).notNull().default("0.00"),
    validUntil: text("valid_until"),
    exclusions: text("exclusions").notNull().default(""),
    corporatePoRequired: boolean("corporate_po_required").notNull().default(false),
    corporatePoRule: text("corporate_po_rule").notNull().default(""),
    notes: text("notes").notNull().default(""),
    createdByUserId: integer("created_by_user_id").references(() => users.id, { onDelete: "set null" }),
    acceptedAt: timestamp("accepted_at", { withTimezone: true }),
    acceptedByUserId: integer("accepted_by_user_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("uq_service_estimate_request_version").on(table.requestId, table.versionNumber),
    index("idx_service_estimates_request").on(table.requestId),
  ]
);

export const serviceEstimateLineItems = pgTable(
  "service_estimate_line_items",
  {
    id: serial("id").primaryKey(),
    estimateVersionId: integer("estimate_version_id")
      .notNull()
      .references(() => serviceEstimateVersions.id, { onDelete: "cascade" }),
    chargeCategory: text("charge_category").notNull().default("LABOR"),
    label: text("label").notNull(),
    description: text("description").notNull().default(""),
    quantity: numeric("quantity", { precision: 12, scale: 2 }).notNull().default("1.00"),
    unitPrice: numeric("unit_price", { precision: 12, scale: 2 }).notNull().default("0.00"),
    lineTotal: numeric("line_total", { precision: 12, scale: 2 }).notNull().default("0.00"),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (table) => [index("idx_service_estimate_lines_version").on(table.estimateVersionId)]
);

export const serviceCentreBookings = pgTable(
  "service_centre_bookings",
  {
    id: serial("id").primaryKey(),
    bookingRef: text("booking_ref").notNull().unique(),
    requestId: integer("request_id").notNull().references(() => serviceRequests.id, { onDelete: "cascade" }),
    userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
    companyId: integer("company_id").references(() => corporateAccounts.id, { onDelete: "set null" }),
    preferredDate: text("preferred_date").notNull(),
    timeWindow: text("time_window").notNull(),
    serviceAddress: text("service_address").notNull(),
    confirmationStatus: text("confirmation_status").notNull().default("PENDING_CONFIRMATION"),
    paymentReceiptStatus: text("payment_receipt_status").notNull().default("NOT_REQUIRED"),
    cancellationReason: text("cancellation_reason").notNull().default(""),
    rescheduleCount: integer("reschedule_count").notNull().default(0),
    notes: text("notes").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_sc_bookings_request").on(table.requestId),
    index("idx_sc_bookings_company").on(table.companyId),
    index("idx_sc_bookings_date").on(table.preferredDate),
  ]
);

export const servicePrivateUploads = pgTable(
  "service_private_uploads",
  {
    id: serial("id").primaryKey(),
    uploadRef: text("upload_ref").notNull().unique(),
    requestId: integer("request_id").references(() => serviceRequests.id, { onDelete: "set null" }),
    claimId: integer("claim_id"),
    userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
    companyId: integer("company_id").references(() => corporateAccounts.id, { onDelete: "set null" }),
    fileName: text("file_name").notNull(),
    mimeType: text("mime_type").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    storageScope: text("storage_scope").notNull().default("PRIVATE_REQUEST"),
    storageKey: text("storage_key").notNull(),
    checksumSha256: text("checksum_sha256").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_sc_uploads_request").on(table.requestId),
    index("idx_sc_uploads_company").on(table.companyId),
  ]
);

export const servicePayments = pgTable(
  "service_payments",
  {
    id: serial("id").primaryKey(),
    paymentRef: text("payment_ref").notNull().unique(),
    requestId: integer("request_id").notNull().references(() => serviceRequests.id, { onDelete: "cascade" }),
    estimateVersionId: integer("estimate_version_id").references(() => serviceEstimateVersions.id, { onDelete: "set null" }),
    bookingId: integer("booking_id").references(() => serviceCentreBookings.id, { onDelete: "set null" }),
    userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
    companyId: integer("company_id").references(() => corporateAccounts.id, { onDelete: "set null" }),
    method: text("method").notNull().default("BANK_TRANSFER"),
    currency: text("currency").notNull().default("LKR"),
    amount: numeric("amount", { precision: 12, scale: 2 }).notNull().default("0.00"),
    paymentStatus: text("payment_status").notNull().default("INTENT_CREATED"),
    receiptStatus: text("receipt_status").notNull().default("NOT_SUBMITTED"),
    receiptUploadId: integer("receipt_upload_id").references(() => servicePrivateUploads.id, { onDelete: "set null" }),
    providerRef: text("provider_ref").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_sc_payments_request").on(table.requestId),
    index("idx_sc_payments_company").on(table.companyId),
    index("idx_sc_payments_status").on(table.paymentStatus),
  ]
);

export const serviceClaims = pgTable(
  "service_claims",
  {
    id: serial("id").primaryKey(),
    claimRef: text("claim_ref").notNull().unique(),
    requestId: integer("request_id").references(() => serviceRequests.id, { onDelete: "set null" }),
    bookingId: integer("booking_id").references(() => serviceCentreBookings.id, { onDelete: "set null" }),
    userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
    companyId: integer("company_id").references(() => corporateAccounts.id, { onDelete: "set null" }),
    claimType: text("claim_type").notNull().default("ISSUE"),
    subject: text("subject").notNull(),
    description: text("description").notNull(),
    status: text("status").notNull().default("OPEN"),
    resolutionNote: text("resolution_note").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_sc_claims_request").on(table.requestId),
    index("idx_sc_claims_company").on(table.companyId),
    index("idx_sc_claims_status").on(table.status),
  ]
);

export const serviceAuditEvents = pgTable(
  "service_audit_events",
  {
    id: serial("id").primaryKey(),
    eventRef: text("event_ref").notNull().unique(),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id").notNull(),
    requestId: integer("request_id").references(() => serviceRequests.id, { onDelete: "set null" }),
    companyId: integer("company_id").references(() => corporateAccounts.id, { onDelete: "set null" }),
    actorUserId: integer("actor_user_id").references(() => users.id, { onDelete: "set null" }),
    actorEmail: text("actor_email").notNull().default(""),
    actorRole: text("actor_role").notNull().default("guest"),
    action: text("action").notNull(),
    summary: text("summary").notNull().default(""),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_sc_audit_request").on(table.requestId),
    index("idx_sc_audit_company").on(table.companyId),
    index("idx_sc_audit_entity").on(table.entityType, table.entityId),
  ]
);

export const serviceRequestsRelations = relations(serviceRequests, ({ one, many }) => ({
  service: one(serviceDefinitions, {
    fields: [serviceRequests.serviceId],
    references: [serviceDefinitions.id],
  }),
  user: one(users, {
    fields: [serviceRequests.userId],
    references: [users.id],
  }),
  company: one(corporateAccounts, {
    fields: [serviceRequests.companyId],
    references: [corporateAccounts.id],
  }),
  estimates: many(serviceEstimateVersions),
  bookings: many(serviceCentreBookings),
  payments: many(servicePayments),
  claims: many(serviceClaims),
  uploads: many(servicePrivateUploads),
  auditEvents: many(serviceAuditEvents),
}));

export const serviceEstimateVersionsRelations = relations(serviceEstimateVersions, ({ one, many }) => ({
  request: one(serviceRequests, {
    fields: [serviceEstimateVersions.requestId],
    references: [serviceRequests.id],
  }),
  lineItems: many(serviceEstimateLineItems),
}));

export const serviceEstimateLineItemsRelations = relations(serviceEstimateLineItems, ({ one }) => ({
  estimateVersion: one(serviceEstimateVersions, {
    fields: [serviceEstimateLineItems.estimateVersionId],
    references: [serviceEstimateVersions.id],
  }),
}));

export type ServiceDefinitionRow = typeof serviceDefinitions.$inferSelect;
export type ServiceRequestRow = typeof serviceRequests.$inferSelect;
export type ServiceEstimateVersionRow = typeof serviceEstimateVersions.$inferSelect;
export type ServiceEstimateLineItemRow = typeof serviceEstimateLineItems.$inferSelect;
export type ServiceCentreBookingRow = typeof serviceCentreBookings.$inferSelect;
export type ServicePaymentRow = typeof servicePayments.$inferSelect;
export type ServiceClaimRow = typeof serviceClaims.$inferSelect;
export type ServicePrivateUploadRow = typeof servicePrivateUploads.$inferSelect;
export type ServiceAuditEventRow = typeof serviceAuditEvents.$inferSelect;

export const serviceAppointmentSlots = pgTable(
  "service_appointment_slots",
  {
    id: serial("id").primaryKey(),
    slotDate: text("slot_date").notNull(),
    timeWindow: text("time_window").notNull(),
    serviceCategory: text("service_category").notNull().default("ALL"),
    capacity: integer("capacity").notNull().default(1),
    bookedCount: integer("booked_count").notNull().default(0),
    assignedStaffName: text("assigned_staff_name").notNull().default(""),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_sc_slots_date").on(table.slotDate),
    index("idx_sc_slots_active").on(table.isActive),
  ]
);

export const serviceWorkOrders = pgTable(
  "service_work_orders",
  {
    id: serial("id").primaryKey(),
    requestId: integer("request_id")
      .notNull()
      .unique()
      .references(() => serviceRequests.id, { onDelete: "cascade" }),
    onSiteContactName: text("on_site_contact_name").notNull().default(""),
    onSiteContactPhone: text("on_site_contact_phone").notNull().default(""),
    onSiteContactRelation: text("on_site_contact_relation").notNull().default(""),
    contactConsent: jsonb("contact_consent")
      .$type<{ consentGiven: boolean; consentTimestamp: string | null; shareOnSiteContactWithCrew: boolean }>()
      .notNull()
      .default({ consentGiven: false, consentTimestamp: null, shareOnSiteContactWithCrew: false }),
    contactPreferences: jsonb("contact_preferences")
      .$type<{ email: boolean; phone: boolean; sms: boolean; whatsapp: boolean }>()
      .notNull()
      .default({ email: true, phone: false, sms: false, whatsapp: false }),
    corporatePoNumber: text("corporate_po_number").notNull().default(""),
    jobStatus: text("job_status").notNull().default("NOT_STARTED"),
    assignedStaffUserId: integer("assigned_staff_user_id").references(() => users.id, { onDelete: "set null" }),
    assignedStaffName: text("assigned_staff_name").notNull().default(""),
    assignedStaffContact: text("assigned_staff_contact").notNull().default(""),
    visitNotes: text("visit_notes").notNull().default(""),
    checklist: jsonb("checklist")
      .$type<Array<{ id: string; label: string; done: boolean; note: string; updatedAt: string | null }>>()
      .notNull()
      .default([]),
    completionEvidence: jsonb("completion_evidence")
      .$type<Array<{ id: string; fileName: string; mimeType: string; sizeBytes: number; note: string; storageAvailable: boolean; recordedAt: string }>>()
      .notNull()
      .default([]),
    completionSummary: text("completion_summary").notNull().default(""),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_sc_work_orders_job_status").on(table.jobStatus),
    index("idx_sc_work_orders_staff").on(table.assignedStaffUserId),
  ]
);

export const serviceDeliveryEvents = pgTable(
  "service_delivery_events",
  {
    id: serial("id").primaryKey(),
    eventRef: text("event_ref").notNull().unique(),
    requestId: integer("request_id").notNull().references(() => serviceRequests.id, { onDelete: "cascade" }),
    bookingId: integer("booking_id").references(() => serviceCentreBookings.id, { onDelete: "set null" }),
    eventStatus: text("event_status").notNull(),
    summary: text("summary").notNull(),
    locationNote: text("location_note").notNull().default(""),
    recordedByEmail: text("recorded_by_email").notNull().default(""),
    recordedAt: timestamp("recorded_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_sc_delivery_events_request").on(table.requestId),
    index("idx_sc_delivery_events_recorded").on(table.recordedAt),
  ]
);

export const serviceIdempotencyKeys = pgTable(
  "service_idempotency_keys",
  {
    id: serial("id").primaryKey(),
    scope: text("scope").notNull(),
    idempotencyKey: text("idempotency_key").notNull(),
    requestId: integer("request_id").references(() => serviceRequests.id, { onDelete: "cascade" }),
    responsePayload: jsonb("response_payload").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("uq_sc_idempotency_scope_key").on(table.scope, table.idempotencyKey),
  ]
);

export type ServiceAppointmentSlotRow = typeof serviceAppointmentSlots.$inferSelect;
export type ServiceWorkOrderRow = typeof serviceWorkOrders.$inferSelect;
export type ServiceDeliveryEventRow = typeof serviceDeliveryEvents.$inferSelect;
export type ServiceIdempotencyKeyRow = typeof serviceIdempotencyKeys.$inferSelect;

// ============================================================================
// PRODUCT ADVICE, DISCOVERY, SOURCING & TRADE TABLES
// (Reuses users, corporate_accounts, suppliers, purchase_orders)
// ============================================================================

export const productAdviceRequests = pgTable(
  "product_advice_requests",
  {
    id: serial("id").primaryKey(),
    referenceCode: text("reference_code").notNull().unique(),
    workflowType: text("workflow_type").notNull(),
    userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
    companyId: integer("company_id").references(() => corporateAccounts.id, { onDelete: "set null" }),
    status: text("status").notNull().default("SUBMITTED"),
    title: text("title").notNull(),
    contactName: text("contact_name").notNull().default(""),
    contactEmail: text("contact_email").notNull().default(""),
    contactPhone: text("contact_phone").notNull().default(""),
    budgetAmount: numeric("budget_amount", { precision: 14, scale: 2 }),
    currency: text("currency").notNull().default("USD"),
    preferredStyle: text("preferred_style").notNull().default(""),
    roomType: text("room_type").notNull().default(""),
    photoUrl: text("photo_url").notNull().default(""),
    notes: text("notes").notNull().default(""),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull().default({}),
    nextAction: text("next_action").notNull().default("Advisor review scheduled"),
    resumeTokenHash: text("resume_token_hash").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_advice_req_user").on(table.userId),
    index("idx_advice_req_company").on(table.companyId),
    index("idx_advice_req_workflow").on(table.workflowType),
    index("idx_advice_req_status").on(table.status),
  ]
);

export const productComparisons = pgTable(
  "product_comparisons",
  {
    id: serial("id").primaryKey(),
    referenceCode: text("reference_code").notNull().unique(),
    userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
    companyId: integer("company_id").references(() => corporateAccounts.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    comparisonType: text("comparison_type").notNull().default("PRODUCT_SKU"),
    items: jsonb("items").$type<Array<Record<string, unknown>>>().notNull().default([]),
    notes: text("notes").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_comparisons_user").on(table.userId),
    index("idx_comparisons_company").on(table.companyId),
  ]
);

export const productConfigurations = pgTable(
  "product_configurations",
  {
    id: serial("id").primaryKey(),
    referenceCode: text("reference_code").notNull().unique(),
    userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
    companyId: integer("company_id").references(() => corporateAccounts.id, { onDelete: "set null" }),
    productId: text("product_id").notNull(),
    sku: text("sku").notNull().default(""),
    productName: text("product_name").notNull(),
    selectedFinish: text("selected_finish").notNull().default("Standard"),
    selectedMaterial: text("selected_material").notNull().default("Standard"),
    selectedSize: text("selected_size").notNull().default("Standard"),
    hardwareOption: text("hardware_option").notNull().default("Standard"),
    customWidthMm: integer("custom_width_mm"),
    customDepthMm: integer("custom_depth_mm"),
    customHeightMm: integer("custom_height_mm"),
    roomWidthMm: integer("room_width_mm"),
    roomDepthMm: integer("room_depth_mm"),
    bundleItems: jsonb("bundle_items").$type<Array<Record<string, unknown>>>().notNull().default([]),
    bundleFitResult: text("bundle_fit_result").notNull().default("CHECK_REQUIRED"),
    bundleFitNotes: jsonb("bundle_fit_notes").$type<string[]>().notNull().default([]),
    unitPriceUsd: numeric("unit_price_usd", { precision: 12, scale: 2 }),
    priceSource: text("price_source").notNull().default("Catalog"),
    availabilityLabel: text("availability_label").notNull().default("Confirm availability"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_configs_user").on(table.userId),
    index("idx_configs_company").on(table.companyId),
    index("idx_configs_product").on(table.productId),
  ]
);

export const materialSampleReservations = pgTable(
  "material_sample_reservations",
  {
    id: serial("id").primaryKey(),
    reservationRef: text("reservation_ref").notNull().unique(),
    userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
    companyId: integer("company_id").references(() => corporateAccounts.id, { onDelete: "set null" }),
    contactName: text("contact_name").notNull(),
    contactEmail: text("contact_email").notNull(),
    contactPhone: text("contact_phone").notNull().default(""),
    deliveryAddress: text("delivery_address").notNull(),
    returnDate: text("return_date").notNull(),
    items: jsonb("items").$type<Array<Record<string, unknown>>>().notNull().default([]),
    status: text("status").notNull().default("REQUESTED"),
    sourceLabel: text("source_label").notNull().default("Showroom Sample Library"),
    notes: text("notes").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_sample_res_user").on(table.userId),
    index("idx_sample_res_company").on(table.companyId),
    index("idx_sample_res_status").on(table.status),
  ]
);

export const roomPlanVersions = pgTable(
  "room_plan_versions",
  {
    id: serial("id").primaryKey(),
    planRef: text("plan_ref").notNull(),
    versionNumber: integer("version_number").notNull(),
    userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
    companyId: integer("company_id").references(() => corporateAccounts.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    roomType: text("room_type").notNull(),
    lengthMm: integer("length_mm").notNull(),
    widthMm: integer("width_mm").notNull(),
    ceilingHeightMm: integer("ceiling_height_mm").notNull().default(2800),
    placements: jsonb("placements").$type<Array<Record<string, unknown>>>().notNull().default([]),
    status: text("status").notNull().default("READY_FOR_APPROVAL"),
    approvedByUserId: integer("approved_by_user_id").references(() => users.id, { onDelete: "set null" }),
    approvedByEmail: text("approved_by_email").notNull().default(""),
    approvalNote: text("approval_note").notNull().default(""),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("uq_room_plan_ref_version").on(table.planRef, table.versionNumber),
    index("idx_room_plans_user").on(table.userId),
    index("idx_room_plans_company").on(table.companyId),
  ]
);

export const compatibilityChecks = pgTable(
  "compatibility_checks",
  {
    id: serial("id").primaryKey(),
    checkRef: text("check_ref").notNull().unique(),
    userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
    companyId: integer("company_id").references(() => corporateAccounts.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    inputs: jsonb("inputs").$type<Record<string, unknown>>().notNull().default({}),
    overallResult: text("overall_result").notNull(),
    checks: jsonb("checks").$type<Array<Record<string, unknown>>>().notNull().default([]),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_compat_user").on(table.userId),
    index("idx_compat_company").on(table.companyId),
  ]
);

export const studioVisitRequests = pgTable(
  "studio_visit_requests",
  {
    id: serial("id").primaryKey(),
    visitRef: text("visit_ref").notNull().unique(),
    userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
    companyId: integer("company_id").references(() => corporateAccounts.id, { onDelete: "set null" }),
    purpose: text("purpose").notNull(),
    locationName: text("location_name").notNull(),
    preferredDate: text("preferred_date").notNull(),
    timeWindow: text("time_window").notNull(),
    contactName: text("contact_name").notNull(),
    contactEmail: text("contact_email").notNull(),
    contactPhone: text("contact_phone").notNull().default(""),
    requestedSamples: jsonb("requested_samples").$type<string[]>().notNull().default([]),
    notes: text("notes").notNull().default(""),
    status: text("status").notNull().default("REQUESTED"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_studio_visits_user").on(table.userId),
    index("idx_studio_visits_company").on(table.companyId),
    index("idx_studio_visits_date").on(table.preferredDate),
  ]
);

export const sourcingRequests = pgTable(
  "sourcing_requests",
  {
    id: serial("id").primaryKey(),
    referenceCode: text("reference_code").notNull().unique(),
    requestType: text("request_type").notNull(),
    userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
    companyId: integer("company_id").references(() => corporateAccounts.id, { onDelete: "set null" }),
    supplierId: integer("supplier_id").references(() => suppliers.id, { onDelete: "set null" }),
    status: text("status").notNull().default("SUBMITTED"),
    title: text("title").notNull(),
    contactName: text("contact_name").notNull(),
    contactEmail: text("contact_email").notNull(),
    contactPhone: text("contact_phone").notNull().default(""),
    projectSite: text("project_site").notNull().default(""),
    requiredByDate: text("required_by_date").notNull().default(""),
    currency: text("currency").notNull().default("USD"),
    sourceLabel: text("source_label").notNull().default("Sourcing desk enquiry"),
    availabilityNote: text("availability_note").notNull().default("Availability and pricing pending supplier confirmation."),
    boqItems: jsonb("boq_items").$type<Array<Record<string, unknown>>>().notNull().default([]),
    details: jsonb("details").$type<Record<string, unknown>>().notNull().default({}),
    nextAction: text("next_action").notNull().default("Pending sourcing desk review"),
    resumeTokenHash: text("resume_token_hash").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_sourcing_req_user").on(table.userId),
    index("idx_sourcing_req_company").on(table.companyId),
    index("idx_sourcing_req_type").on(table.requestType),
    index("idx_sourcing_req_status").on(table.status),
  ]
);

export const sourcingQuoteVersions = pgTable(
  "sourcing_quote_versions",
  {
    id: serial("id").primaryKey(),
    sourcingRequestId: integer("sourcing_request_id")
      .notNull()
      .references(() => sourcingRequests.id, { onDelete: "cascade" }),
    versionNumber: integer("version_number").notNull(),
    status: text("status").notNull().default("ISSUED"),
    currency: text("currency").notNull().default("USD"),
    subtotalAmount: numeric("subtotal_amount", { precision: 14, scale: 2 }).notNull().default("0.00"),
    taxAmount: numeric("tax_amount", { precision: 14, scale: 2 }).notNull().default("0.00"),
    totalAmount: numeric("total_amount", { precision: 14, scale: 2 }).notNull().default("0.00"),
    sourceLabel: text("source_label").notNull(),
    leadTimeSummary: text("lead_time_summary").notNull(),
    expiresAt: text("expires_at").notNull(),
    notes: text("notes").notNull().default(""),
    lineItems: jsonb("line_items").$type<Array<Record<string, unknown>>>().notNull().default([]),
    issuedByEmail: text("issued_by_email").notNull().default(""),
    acceptedByUserId: integer("accepted_by_user_id").references(() => users.id, { onDelete: "set null" }),
    acceptedByEmail: text("accepted_by_email").notNull().default(""),
    acceptedAt: timestamp("accepted_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("uq_sourcing_quote_req_ver").on(table.sourcingRequestId, table.versionNumber),
    index("idx_sourcing_quotes_req").on(table.sourcingRequestId),
  ]
);

export const skuSubstitutionReviews = pgTable(
  "sku_substitution_reviews",
  {
    id: serial("id").primaryKey(),
    reviewRef: text("review_ref").notNull().unique(),
    sourcingRequestId: integer("sourcing_request_id")
      .notNull()
      .references(() => sourcingRequests.id, { onDelete: "cascade" }),
    companyId: integer("company_id").references(() => corporateAccounts.id, { onDelete: "set null" }),
    originalSku: text("original_sku").notNull(),
    originalName: text("original_name").notNull(),
    originalPriceUsd: numeric("original_price_usd", { precision: 12, scale: 2 }),
    originalLeadTimeDays: integer("original_lead_time_days"),
    originalAvailability: text("original_availability").notNull(),
    alternativeSku: text("alternative_sku").notNull(),
    alternativeName: text("alternative_name").notNull(),
    alternativePriceUsd: numeric("alternative_price_usd", { precision: 12, scale: 2 }),
    alternativeLeadTimeDays: integer("alternative_lead_time_days"),
    alternativeAvailability: text("alternative_availability").notNull(),
    sourceLabel: text("source_label").notNull(),
    quoteExpiresAt: text("quote_expires_at").notNull(),
    reason: text("reason").notNull(),
    specDeltaNotes: text("spec_delta_notes").notNull().default(""),
    decision: text("decision").notNull().default("PENDING_CUSTOMER_DECISION"),
    decidedByUserId: integer("decided_by_user_id").references(() => users.id, { onDelete: "set null" }),
    decidedByEmail: text("decided_by_email").notNull().default(""),
    decisionNote: text("decision_note").notNull().default(""),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_sku_subs_req").on(table.sourcingRequestId),
    index("idx_sku_subs_company").on(table.companyId),
    index("idx_sku_subs_decision").on(table.decision),
  ]
);

export const stockHolds = pgTable(
  "stock_holds",
  {
    id: serial("id").primaryKey(),
    holdRef: text("hold_ref").notNull().unique(),
    userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
    companyId: integer("company_id").references(() => corporateAccounts.id, { onDelete: "set null" }),
    sourcingRequestId: integer("sourcing_request_id").references(() => sourcingRequests.id, { onDelete: "set null" }),
    productId: text("product_id").notNull(),
    sku: text("sku").notNull().default(""),
    productName: text("product_name").notNull(),
    requestedQty: integer("requested_qty").notNull(),
    confirmedAvailableQty: integer("confirmed_available_qty"),
    sourceLabel: text("source_label").notNull(),
    timingLabel: text("timing_label").notNull().default(""),
    unitPriceUsd: numeric("unit_price_usd", { precision: 12, scale: 2 }),
    status: text("status").notNull().default("PENDING_CONFIRMATION"),
    expiresAt: text("expires_at").notNull(),
    notes: text("notes").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_stock_holds_user").on(table.userId),
    index("idx_stock_holds_company").on(table.companyId),
    index("idx_stock_holds_status").on(table.status),
  ]
);

export const supplierOrderMilestones = pgTable(
  "supplier_order_milestones",
  {
    id: serial("id").primaryKey(),
    trackingRef: text("tracking_ref").notNull().unique(),
    purchaseOrderId: integer("purchase_order_id").references(() => purchaseOrders.id, { onDelete: "set null" }),
    sourcingRequestId: integer("sourcing_request_id").references(() => sourcingRequests.id, { onDelete: "set null" }),
    companyId: integer("company_id").references(() => corporateAccounts.id, { onDelete: "set null" }),
    supplierName: text("supplier_name").notNull(),
    poNumber: text("po_number").notNull(),
    milestoneCode: text("milestone_code").notNull(),
    status: text("status").notNull().default("PENDING"),
    expectedDate: text("expected_date").notNull().default(""),
    actualDate: text("actual_date").notNull().default(""),
    sourceLabel: text("source_label").notNull().default("Supplier production update"),
    notes: text("notes").notNull().default(""),
    updatedByEmail: text("updated_by_email").notNull().default(""),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_milestones_po").on(table.poNumber),
    index("idx_milestones_company").on(table.companyId),
    index("idx_milestones_req").on(table.sourcingRequestId),
  ]
);

export const commercialOffers = pgTable(
  "commercial_offers",
  {
    id: serial("id").primaryKey(),
    offerRef: text("offer_ref").notNull().unique(),
    offerType: text("offer_type").notNull(),
    companyId: integer("company_id").references(() => corporateAccounts.id, { onDelete: "set null" }),
    submittedByUserId: integer("submitted_by_user_id").references(() => users.id, { onDelete: "set null" }),
    submittedByEmail: text("submitted_by_email").notNull().default(""),
    supplierName: text("supplier_name").notNull(),
    title: text("title").notNull(),
    summary: text("summary").notNull(),
    skuList: jsonb("sku_list").$type<string[]>().notNull().default([]),
    currency: text("currency").notNull().default("USD"),
    offerPrice: numeric("offer_price", { precision: 14, scale: 2 }),
    moq: integer("moq"),
    availableQty: integer("available_qty"),
    sourceLabel: text("source_label").notNull(),
    timingLabel: text("timing_label").notNull().default("Confirm lead time on enquiry"),
    expiresAt: text("expires_at").notNull().default(""),
    terms: text("terms").notNull().default(""),
    reviewStatus: text("review_status").notNull().default("PENDING_COMMERCIAL_REVIEW"),
    reviewedByUserId: integer("reviewed_by_user_id").references(() => users.id, { onDelete: "set null" }),
    reviewedByEmail: text("reviewed_by_email").notNull().default(""),
    reviewNotes: text("review_notes").notNull().default(""),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_comm_offers_type").on(table.offerType),
    index("idx_comm_offers_status").on(table.reviewStatus),
    index("idx_comm_offers_company").on(table.companyId),
  ]
);

export const adviceSourcingAuditEvents = pgTable(
  "advice_sourcing_audit_events",
  {
    id: serial("id").primaryKey(),
    eventRef: text("event_ref").notNull().unique(),
    domain: text("domain").notNull(),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id").notNull(),
    companyId: integer("company_id").references(() => corporateAccounts.id, { onDelete: "set null" }),
    actorUserId: integer("actor_user_id").references(() => users.id, { onDelete: "set null" }),
    actorEmail: text("actor_email").notNull().default(""),
    actorRole: text("actor_role").notNull().default("guest"),
    action: text("action").notNull(),
    summary: text("summary").notNull().default(""),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_as_audit_domain").on(table.domain),
    index("idx_as_audit_company").on(table.companyId),
    index("idx_as_audit_entity").on(table.entityType, table.entityId),
  ]
);

export type ProductAdviceRequestRow = typeof productAdviceRequests.$inferSelect;
export type ProductComparisonRow = typeof productComparisons.$inferSelect;
export type ProductConfigurationRow = typeof productConfigurations.$inferSelect;
export type MaterialSampleReservationRow = typeof materialSampleReservations.$inferSelect;
export type RoomPlanVersionRow = typeof roomPlanVersions.$inferSelect;
export type CompatibilityCheckRow = typeof compatibilityChecks.$inferSelect;
export type StudioVisitRequestRow = typeof studioVisitRequests.$inferSelect;
export type SourcingRequestRow = typeof sourcingRequests.$inferSelect;
export type SourcingQuoteVersionRow = typeof sourcingQuoteVersions.$inferSelect;
export type SkuSubstitutionReviewRow = typeof skuSubstitutionReviews.$inferSelect;
export type StockHoldRow = typeof stockHolds.$inferSelect;
export type SupplierOrderMilestoneRow = typeof supplierOrderMilestones.$inferSelect;
export type CommercialOfferRow = typeof commercialOffers.$inferSelect;
export type AdviceSourcingAuditEventRow = typeof adviceSourcingAuditEvents.$inferSelect;

// ============================================================================
// CUSTOMER SELF-SERVICE CASES, CALLBACKS & ROOM/DESIGN PROJECT TRACKING
// All monetary values are integer minor units (*_minor) with explicit currency.
// ============================================================================

export const customerCareCases = pgTable(
  "customer_care_cases",
  {
    id: serial("id").primaryKey(),
    referenceCode: text("reference_code").notNull().unique(),
    userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
    companyId: integer("company_id").references(() => corporateAccounts.id, { onDelete: "set null" }),
    contactName: text("contact_name").notNull(),
    contactEmail: text("contact_email").notNull(),
    contactPhone: text("contact_phone").notNull().default(""),
    caseType: text("case_type").notNull(),
    linkedOrderRef: text("linked_order_ref").notNull().default(""),
    linkedProductRef: text("linked_product_ref").notNull().default(""),
    linkedServiceRequestRef: text("linked_service_request_ref").notNull().default(""),
    linkedAssetId: integer("linked_asset_id"),
    subject: text("subject").notNull(),
    description: text("description").notNull(),
    status: text("status").notNull().default("SUBMITTED"),
    policySourceLabel: text("policy_source_label").notNull(),
    policyEligibilityNote: text("policy_eligibility_note").notNull(),
    evidenceMetadata: jsonb("evidence_metadata")
      .$type<Array<{ id: string; fileName: string; mimeType: string; sizeBytes: number; note: string; storageAvailable: boolean; recordedAt: string }>>()
      .notNull()
      .default([]),
    requestRefund: boolean("request_refund").notNull().default(false),
    refundStatus: text("refund_status").notNull().default("NONE"),
    refundRequestedMinor: integer("refund_requested_minor").notNull().default(0),
    refundApprovedMinor: integer("refund_approved_minor").notNull().default(0),
    currency: text("currency").notNull().default("LKR"),
    refundGatewayRef: text("refund_gateway_ref").notNull().default(""),
    refundReceivedAt: timestamp("refund_received_at", { withTimezone: true }),
    staffReviewerEmail: text("staff_reviewer_email").notNull().default(""),
    evidenceReviewNote: text("evidence_review_note").notNull().default(""),
    decisionReason: text("decision_reason").notNull().default(""),
    approvedOutcome: text("approved_outcome").notNull().default(""),
    requiredNextStep: text("required_next_step").notNull().default(""),
    customerUpdate: text("customer_update").notNull().default(""),
    timeline: jsonb("timeline")
      .$type<Array<{ id: string; at: string; actorRole: string; label: string; detail: string }>>()
      .notNull()
      .default([]),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_care_cases_user").on(table.userId),
    index("idx_care_cases_company").on(table.companyId),
    index("idx_care_cases_status").on(table.status),
    index("idx_care_cases_type").on(table.caseType),
    index("idx_care_cases_refund_status").on(table.refundStatus),
  ]
);

export const customerCallbackRequests = pgTable(
  "customer_callback_requests",
  {
    id: serial("id").primaryKey(),
    callbackRef: text("callback_ref").notNull().unique(),
    userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
    companyId: integer("company_id").references(() => corporateAccounts.id, { onDelete: "set null" }),
    linkedType: text("linked_type").notNull().default("NONE"),
    linkedRef: text("linked_ref").notNull().default(""),
    contactName: text("contact_name").notNull(),
    contactEmail: text("contact_email").notNull(),
    contactPhone: text("contact_phone").notNull(),
    preferredChannel: text("preferred_channel").notNull().default("phone"),
    preferredWindow: text("preferred_window").notNull(),
    topic: text("topic").notNull(),
    consentGiven: boolean("consent_given").notNull().default(false),
    status: text("status").notNull().default("REQUESTED"),
    staffNote: text("staff_note").notNull().default(""),
    scheduledFor: text("scheduled_for"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_cb_req_user").on(table.userId),
    index("idx_cb_req_company").on(table.companyId),
    index("idx_cb_req_status").on(table.status),
  ]
);

export const customerProjects = pgTable(
  "customer_projects",
  {
    id: serial("id").primaryKey(),
    projectCode: text("project_code").notNull().unique(),
    title: text("title").notNull(),
    summary: text("summary").notNull(),
    userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
    companyId: integer("company_id").references(() => corporateAccounts.id, { onDelete: "set null" }),
    ownerEmail: text("owner_email").notNull(),
    status: text("status").notNull().default("ACTIVE"),
    currency: text("currency").notNull().default("LKR"),
    participants: jsonb("participants")
      .$type<Array<{ name: string; email: string; role: string; organization: string }>>()
      .notNull()
      .default([]),
    currentVersionNumber: integer("current_version_number").notNull().default(0),
    linkedAssetIds: jsonb("linked_asset_ids").$type<number[]>().notNull().default([]),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_cust_proj_user").on(table.userId),
    index("idx_cust_proj_company").on(table.companyId),
    index("idx_cust_proj_owner_email").on(table.ownerEmail),
    index("idx_cust_proj_status").on(table.status),
  ]
);

export const customerProjectVersions = pgTable(
  "customer_project_versions",
  {
    id: serial("id").primaryKey(),
    projectId: integer("project_id")
      .notNull()
      .references(() => customerProjects.id, { onDelete: "cascade" }),
    versionNumber: integer("version_number").notNull(),
    title: text("title").notNull(),
    notes: text("notes").notNull().default(""),
    drawingDocs: jsonb("drawing_docs")
      .$type<Array<{ id: string; title: string; fileName: string; revisionLabel: string; mimeType: string; sizeBytes: number; storageAvailable: boolean; uploadedAt: string }>>()
      .notNull()
      .default([]),
    boqItems: jsonb("boq_items")
      .$type<Array<{ id: string; category: string; itemCode: string; description: string; quantity: number; unit: string; unitPriceMinor: number; lineTotalMinor: number; note: string }>>()
      .notNull()
      .default([]),
    subtotalMinor: integer("subtotal_minor").notNull().default(0),
    taxMinor: integer("tax_minor").notNull().default(0),
    totalMinor: integer("total_minor").notNull().default(0),
    currency: text("currency").notNull().default("LKR"),
    status: text("status").notNull().default("SHARED_FOR_REVIEW"),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    approvedByUserId: integer("approved_by_user_id").references(() => users.id, { onDelete: "set null" }),
    approvedByEmail: text("approved_by_email").notNull().default(""),
    createdByEmail: text("created_by_email").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("uq_cust_proj_version").on(table.projectId, table.versionNumber),
    index("idx_cust_proj_versions_proj").on(table.projectId),
  ]
);

export const customerProjectChangeOrders = pgTable(
  "customer_project_change_orders",
  {
    id: serial("id").primaryKey(),
    projectId: integer("project_id")
      .notNull()
      .references(() => customerProjects.id, { onDelete: "cascade" }),
    baseVersionId: integer("base_version_id").references(() => customerProjectVersions.id, { onDelete: "set null" }),
    changeRef: text("change_ref").notNull().unique(),
    title: text("title").notNull(),
    reason: text("reason").notNull(),
    deltaMinor: integer("delta_minor").notNull().default(0),
    currency: text("currency").notNull().default("LKR"),
    status: text("status").notNull().default("REQUESTED"),
    requestedByRole: text("requested_by_role").notNull().default("CUSTOMER"),
    requestedByEmail: text("requested_by_email").notNull().default(""),
    decidedByEmail: text("decided_by_email").notNull().default(""),
    decisionNote: text("decision_note").notNull().default(""),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_cust_proj_co_proj").on(table.projectId),
    index("idx_cust_proj_co_status").on(table.status),
  ]
);

export const customerProjectMilestones = pgTable(
  "customer_project_milestones",
  {
    id: serial("id").primaryKey(),
    projectId: integer("project_id")
      .notNull()
      .references(() => customerProjects.id, { onDelete: "cascade" }),
    kind: text("kind").notNull().default("MILESTONE"),
    title: text("title").notNull(),
    dueDate: text("due_date").notNull().default(""),
    status: text("status").notNull().default("PLANNED"),
    notes: text("notes").notNull().default(""),
    recordedAt: timestamp("recorded_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("idx_cust_proj_ms_proj").on(table.projectId)]
);

export const customerProjectSnags = pgTable(
  "customer_project_snags",
  {
    id: serial("id").primaryKey(),
    projectId: integer("project_id")
      .notNull()
      .references(() => customerProjects.id, { onDelete: "cascade" }),
    snagRef: text("snag_ref").notNull().unique(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    ownerName: text("owner_name").notNull().default("Unassigned"),
    dueDate: text("due_date").notNull().default(""),
    status: text("status").notNull().default("OPEN"),
    resolutionNote: text("resolution_note").notNull().default(""),
    reportedByEmail: text("reported_by_email").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_cust_proj_snags_proj").on(table.projectId),
    index("idx_cust_proj_snags_status").on(table.status),
  ]
);

export type CustomerCareCaseRow = typeof customerCareCases.$inferSelect;
export type CustomerCallbackRequestRow = typeof customerCallbackRequests.$inferSelect;
export type CustomerProjectRow = typeof customerProjects.$inferSelect;
export type CustomerProjectVersionRow = typeof customerProjectVersions.$inferSelect;
export type CustomerProjectChangeOrderRow = typeof customerProjectChangeOrders.$inferSelect;
export type CustomerProjectMilestoneRow = typeof customerProjectMilestones.$inferSelect;
export type CustomerProjectSnagRow = typeof customerProjectSnags.$inferSelect;

// ============================================================================
// PARTNER OPERATIONS, COMMERCIAL REVIEW & NON-SECRET PORTAL CONFIGURATION
// All monetary fields are integer minor units (*_minor) with explicit currency.
// ============================================================================

export const partnerApplications = pgTable(
  "partner_applications",
  {
    id: serial("id").primaryKey(),
    applicationRef: text("application_ref").notNull().unique(),
    applicationType: text("application_type").notNull(),
    applicantUserId: integer("applicant_user_id").references(() => users.id, { onDelete: "set null" }),
    companyId: integer("company_id").references(() => corporateAccounts.id, { onDelete: "set null" }),
    companyName: text("company_name").notNull(),
    registrationNumber: text("registration_number").notNull().default(""),
    contactName: text("contact_name").notNull(),
    contactEmail: text("contact_email").notNull(),
    contactPhone: text("contact_phone").notNull(),
    serviceAreas: jsonb("service_areas").$type<string[]>().notNull().default([]),
    capabilities: jsonb("capabilities").$type<string[]>().notNull().default([]),
    notes: text("notes").notNull().default(""),
    documents: jsonb("documents")
      .$type<Array<{ id: string; label: string; fileName: string; mimeType: string; sizeBytes: number; storageAvailable: boolean; recordedAt: string }>>()
      .notNull()
      .default([]),
    status: text("status").notNull().default("PENDING_REVIEW"),
    reviewerEmail: text("reviewer_email").notNull().default(""),
    reviewReason: text("review_reason").notNull().default(""),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_partner_apps_user").on(table.applicantUserId),
    index("idx_partner_apps_company").on(table.companyId),
    index("idx_partner_apps_status").on(table.status),
    index("idx_partner_apps_type").on(table.applicationType),
  ]
);

export const partnerAssignments = pgTable(
  "partner_assignments",
  {
    id: serial("id").primaryKey(),
    assignmentRef: text("assignment_ref").notNull().unique(),
    partnerUserId: integer("partner_user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    partnerEmail: text("partner_email").notNull(),
    companyId: integer("company_id").references(() => corporateAccounts.id, { onDelete: "set null" }),
    assignmentKind: text("assignment_kind").notNull(),
    linkedRef: text("linked_ref").notNull().default(""),
    poNumber: text("po_number").notNull().default(""),
    title: text("title").notNull(),
    scopeSummary: text("scope_summary").notNull(),
    scheduledDate: text("scheduled_date").notNull().default(""),
    status: text("status").notNull().default("ASSIGNED"),
    currency: text("currency").notNull().default("LKR"),
    quoteAmountMinor: integer("quote_amount_minor"),
    quoteNotes: text("quote_notes").notNull().default(""),
    quoteStatus: text("quote_status").notNull().default("NONE"),
    milestones: jsonb("milestones")
      .$type<Array<{ id: string; label: string; status: "PENDING" | "IN_PROGRESS" | "DONE"; updatedAt: string }>>()
      .notNull()
      .default([]),
    customerSafeUpdate: text("customer_safe_update").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_partner_assign_user").on(table.partnerUserId),
    index("idx_partner_assign_company").on(table.companyId),
    index("idx_partner_assign_status").on(table.status),
  ]
);

export const partnerAvailability = pgTable(
  "partner_availability",
  {
    id: serial("id").primaryKey(),
    partnerUserId: integer("partner_user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    companyId: integer("company_id").references(() => corporateAccounts.id, { onDelete: "set null" }),
    dateIso: text("date_iso").notNull(),
    timeWindow: text("time_window").notNull(),
    region: text("region").notNull().default(""),
    isAvailable: boolean("is_available").notNull().default(true),
    note: text("note").notNull().default(""),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_partner_avail_user").on(table.partnerUserId),
    index("idx_partner_avail_date").on(table.dateIso),
  ]
);

export const partnerSampleRequests = pgTable(
  "partner_sample_requests",
  {
    id: serial("id").primaryKey(),
    sampleRef: text("sample_ref").notNull().unique(),
    partnerUserId: integer("partner_user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    companyId: integer("company_id").references(() => corporateAccounts.id, { onDelete: "set null" }),
    productRef: text("product_ref").notNull(),
    quantity: integer("quantity").notNull().default(1),
    deliveryAddress: text("delivery_address").notNull(),
    purpose: text("purpose").notNull(),
    status: text("status").notNull().default("REQUESTED"),
    staffNote: text("staff_note").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_partner_samples_user").on(table.partnerUserId),
    index("idx_partner_samples_status").on(table.status),
  ]
);

export const commercialReviewItems = pgTable(
  "commercial_review_items",
  {
    id: serial("id").primaryKey(),
    offerRef: text("offer_ref").notNull().unique(),
    itemType: text("item_type").notNull(),
    submittedByUserId: integer("submitted_by_user_id").references(() => users.id, { onDelete: "set null" }),
    submittedByEmail: text("submitted_by_email").notNull().default(""),
    companyId: integer("company_id").references(() => corporateAccounts.id, { onDelete: "set null" }),
    supplierName: text("supplier_name").notNull(),
    title: text("title").notNull(),
    publicSummary: text("public_summary").notNull(),
    isSponsored: boolean("is_sponsored").notNull().default(false),
    sponsorshipDisclosure: text("sponsorship_disclosure").notNull().default(""),
    currency: text("currency").notNull().default("LKR"),
    priceMinor: integer("price_minor"),
    moq: integer("moq"),
    effectiveFrom: text("effective_from").notNull().default(""),
    effectiveTo: text("effective_to").notNull().default(""),
    status: text("status").notNull().default("DRAFT"),
    internalNotes: text("internal_notes").notNull().default(""),
    reviewerEmail: text("reviewer_email").notNull().default(""),
    reviewReason: text("review_reason").notNull().default(""),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_comm_rev_status").on(table.status),
    index("idx_comm_rev_type").on(table.itemType),
    index("idx_comm_rev_company").on(table.companyId),
  ]
);

export const portalNonSecretSettings = pgTable(
  "portal_non_secret_settings",
  {
    id: serial("id").primaryKey(),
    configKey: text("config_key").notNull().unique(),
    serviceCategoriesNote: text("service_categories_note").notNull().default(""),
    eligibilityRulesNote: text("eligibility_rules_note").notNull().default(""),
    supportedRegions: jsonb("supported_regions").$type<string[]>().notNull().default([]),
    workingHours: text("working_hours").notNull().default(""),
    publicSupportNotice: text("public_support_notice").notNull().default(""),
    notificationTemplates: jsonb("notification_templates")
      .$type<Array<{ key: string; label: string; subject: string; body: string }>>()
      .notNull()
      .default([]),
    updatedByEmail: text("updated_by_email").notNull().default(""),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  }
);

export type PartnerApplicationRow = typeof partnerApplications.$inferSelect;
export type PartnerAssignmentRow = typeof partnerAssignments.$inferSelect;
export type PartnerAvailabilityRow = typeof partnerAvailability.$inferSelect;
export type PartnerSampleRequestRow = typeof partnerSampleRequests.$inferSelect;
export type CommercialReviewItemRow = typeof commercialReviewItems.$inferSelect;
export type PortalNonSecretSettingsRow = typeof portalNonSecretSettings.$inferSelect;

export const serviceCardConfigs = pgTable("service_card_configs", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  line1: text("line1").notNull(),
  line2: text("line2").notNull().default(""),
  ctaLabel: text("cta_label").notNull().default("LEARN MORE"),
  tagline: text("tagline").notNull().default(""),
  backgroundMode: text("background_mode").notNull().default("gradient"),
  bgColor: text("bg_color").notNull().default("#ffffff"),
  gradientFrom: text("gradient_from").notNull().default("#0c3c4b"),
  gradientTo: text("gradient_to").notNull().default("#00a88f"),
  gradientAngle: integer("gradient_angle").notNull().default(130),
  textColor: text("text_color").notNull().default("#0f172a"),
  line2Color: text("line2_color").notNull().default("#64748b"),
  buttonBgColor: text("button_bg_color").notNull().default("#0f172a"),
  buttonIconColor: text("button_icon_color").notNull().default("#ffffff"),
  buttonTextColor: text("button_text_color").notNull().default("#0f172a"),
  imageUrl: text("image_url").notNull().default(""),
  overlayColor: text("overlay_color").notNull().default("#0f172a"),
  overlayOpacity: numeric("overlay_opacity", { precision: 4, scale: 2 }).notNull().default("0.45"),
  effect: text("effect").notNull().default("none"),
  iconKey: text("icon_key").notNull().default("compass"),
  updatedByEmail: text("updated_by_email").notNull().default(""),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export type ServiceCardConfigRow = typeof serviceCardConfigs.$inferSelect;

export const departments = pgTable("departments", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  routingEmailEnvKey: text("routing_email_env_key").notNull().default("COMPANY_NOTIFICATION_EMAIL"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const formDefinitions = pgTable("form_definitions", {
  id: serial("id").primaryKey(),
  serviceSlug: text("service_slug").notNull().unique(),
  name: text("name").notNull(),
  divisionCode: text("division_code").notNull().default("R"),
  isActive: boolean("is_active").notNull().default(true),
  createdByEmail: text("created_by_email").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const formVersions = pgTable("form_versions", {
  id: serial("id").primaryKey(),
  formDefinitionId: integer("form_definition_id")
    .notNull()
    .references(() => formDefinitions.id, { onDelete: "cascade" }),
  versionNo: integer("version_no").notNull().default(1),
  status: text("status").notNull().default("PUBLISHED"),
  stagesJson: jsonb("stages_json").$type<unknown[]>().notNull().default([]),
  schemaJson: jsonb("schema_json").$type<Record<string, unknown>>().notNull().default({}),
  publishedByEmail: text("published_by_email").notNull().default(""),
  publishedAt: timestamp("published_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type DepartmentRow = typeof departments.$inferSelect;
export type FormDefinitionRow = typeof formDefinitions.$inferSelect;
export type FormVersionRow = typeof formVersions.$inferSelect;
