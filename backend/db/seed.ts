import { count, sql } from "drizzle-orm";
import { db } from "./index.ts";
import {
  adminSecretConfigs,
  appointmentSlots,
  auctions,
  blogPosts,
  categories,
  chatbotFaqs,
  chatbotWorkflows,
  cmsDocuments,
  contentGuides,
  coupons,
  customerFeedbacks,
  marketingAutomations,
  marketingCampaigns,
  mediaAssets,
  negotiatedOffers,
  notificationTemplates,
  productCategories,
  productImages,
  products,
  projectImages,
  projects,
  promoCards,
  promotions,
  relatedPortals,
  spareParts,
  storefrontAds,
  storefrontPopups,
  technicians,
  users,
  warrantyRules,
} from "./schema.ts";
import {
  DEFAULT_ADMIN_SECRET_KEY,
  encryptSecret,
  hashPassword,
  sha256Hex,
} from "../utils/securityHelpers.ts";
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
} from "../../shared/productCatalogHelpers.ts";
import { DEFAULT_PAGE_ADS_CMS } from "../../shared/pageAdsHelpers.ts";
import {
  DEFAULT_TOP_RIBBON_CMS,
  normalizeTopRibbonCms,
} from "../../shared/topRibbonHelpers.ts";
import { DEFAULT_AD_APPROVAL_QUEUE } from "../../shared/adApprovalHelpers.ts";
import { DEFAULT_PROMO_CARDS_DOC } from "../../shared/promoHelpers.ts";
import {
  DEFAULT_ADS,
  DEFAULT_AUCTIONS,
  DEFAULT_CAMPAIGNS,
  DEFAULT_CONTENT_GUIDES,
  DEFAULT_COUPONS,
  DEFAULT_OFFERS,
  DEFAULT_POPUPS,
  DEFAULT_PROMOTIONS,
} from "../../shared/commercePlatformHelpers.ts";
import {
  RELATED_PORTALS,
  NEWS_ARTICLES,
  RESOURCE_ATTACHMENTS,
  ENGINEERING_GUIDELINES,
  RESOURCE_FAQS,
  CONTACT_DEPARTMENTS,
  CONTACT_LOCATIONS,
  normalizeRelatedPortals,
} from "../../shared/siteContentHelpers.ts";
import { DEFAULT_BLOGGER_CONFIG, DEFAULT_BLOG_POSTS } from "../../shared/blogBloggerHelpers.ts";
import { DEFAULT_SITE_CONTACT_SETTINGS, normalizeSiteContactSettings } from "../../shared/footerConsultationHelpers.ts";
import {
  DEFAULT_CHATBOT_CONFIG,
  DEFAULT_CHATBOT_FAQS,
  DEFAULT_CHATBOT_WORKFLOWS,
  DEFAULT_KNOWLEDGE_META,
} from "../../shared/chatbotHelpers.ts";
import { SITE_VISIT_SLOT_TEMPLATES } from "../../shared/siteVisitSchedulerHelpers.ts";
import { DEFAULT_HOME_SLIDESHOW_CMS, normalizeHomeSlideshowCms } from "../../shared/homeSlideshowHelpers.ts";
import { DEFAULT_HOME_SERVICES_CMS, normalizeHomeServicesCms } from "../../shared/homeServicesHelpers.ts";
import {
  DEFAULT_HOME_FEATURED_PRODUCTS_CMS,
  normalizeHomeFeaturedProductsCms,
} from "../../shared/homeTopPicksHelpers.ts";
import { DEFAULT_CUSTOMER_FEEDBACKS, normalizeCustomerFeedbackList } from "../../shared/customerFeedbackHelpers.ts";
import {
  inferMediaKindFromUrlOrMime,
  inferSourceTypeFromUrl,
} from "../../shared/mediaAssetHelpers.ts";
import {
  DEFAULT_MARKETING_WORKFLOWS,
  DEFAULT_NOTIFICATION_TEMPLATES,
  DEFAULT_SPARE_PARTS,
  DEFAULT_TECHNICIANS,
  DEFAULT_WARRANTY_RULES,
} from "../../shared/lifecycleCrmHelpers.ts";

let seedPromise: Promise<void> | null = null;

async function runSeed(): Promise<void> {
  const seedAdminUid = (process.env.ADMIN_SEED_UID || "EMP-001").trim();
  const seedAdminPassword = process.env.ADMIN_SEED_PASSWORD || "admin29";

  // Ensure primary administrator, product manager, catalogue manager, and advertising manager accounts exist
  const seedPmUid = (process.env.PM_SEED_UID || "PM-001").trim();
  const seedPmPassword = process.env.PM_SEED_PASSWORD || "pm2026pass";
  const seedCmUid = (process.env.CM_SEED_UID || "CM-001").trim();
  const seedCmPassword = process.env.CM_SEED_PASSWORD || "cm2026pass";
  const seedAdUid = (process.env.AD_SEED_UID || "ADV-001").trim();
  const seedAdPassword = process.env.AD_SEED_PASSWORD || "ads2026pass";

  try {
    await db.execute(sql`ALTER TABLE users DROP CONSTRAINT IF EXISTS chk_users_role`);
    await db.execute(
      sql`ALTER TABLE users ADD CONSTRAINT chk_users_role CHECK (role IN ('admin', 'staff', 'product_manager', 'catalogue_manager', 'advertising_manager', 'customer'))`
    );
  } catch {
    // Non-fatal if database doesn't need constraint migration
  }

  await db
    .insert(users)
    .values([
      {
        uid: seedAdminUid,
        username: seedAdminUid.toLowerCase(),
        name: `Administrator (${seedAdminUid})`,
        email: `${seedAdminUid.toLowerCase()}@innovistafabriconix.lk`,
        phone: "",
        company: "Innovista Fabriconix HQ",
        role: "admin",
        passwordHash: hashPassword(seedAdminPassword),
        avatarUrl: "/assets/about/director.jpg",
        isVerified: true,
        emailVerified: true,
        accountStatus: "ACTIVE",
        totpEnabled: false,
        isActive: true,
      },
      {
        uid: seedPmUid,
        username: seedPmUid.toLowerCase(),
        name: `Product Manager (${seedPmUid})`,
        email: "pm@innovistafabriconix.lk",
        phone: "",
        company: "Innovista Fabriconix Studio",
        role: "product_manager",
        passwordHash: hashPassword(seedPmPassword),
        avatarUrl: "/assets/about/director.jpg",
        isVerified: true,
        emailVerified: true,
        accountStatus: "ACTIVE",
        totpEnabled: false,
        isActive: true,
      },
      {
        uid: seedCmUid,
        username: seedCmUid.toLowerCase(),
        name: `Catalogue Manager (${seedCmUid})`,
        email: "catalogue@innovistafabriconix.lk",
        phone: "",
        company: "Innovista Fabriconix Studio",
        role: "catalogue_manager",
        passwordHash: hashPassword(seedCmPassword),
        avatarUrl: "/assets/about/director.jpg",
        isVerified: true,
        emailVerified: true,
        accountStatus: "ACTIVE",
        totpEnabled: false,
        isActive: true,
      },
      {
        uid: seedAdUid,
        username: seedAdUid.toLowerCase(),
        name: `Advertising Manager (${seedAdUid})`,
        email: "ads@innovistafabriconix.lk",
        phone: "",
        company: "Innovista Fabriconix Studio",
        role: "advertising_manager",
        passwordHash: hashPassword(seedAdPassword),
        avatarUrl: "/assets/about/director.jpg",
        isVerified: true,
        emailVerified: true,
        accountStatus: "ACTIVE",
        totpEnabled: false,
        isActive: true,
      },
    ])
    .onConflictDoNothing();

  // 1. Seed Media Assets helper
  const mediaAssetMap = new Map<string, number>();
  const existingAssets = await db.select().from(mediaAssets);
  for (const row of existingAssets) {
    mediaAssetMap.set(row.publicUrl, row.id);
  }

  async function ensurePresetAsset(url: string, title: string, entityScope: string): Promise<number | null> {
    const cleanUrl = (url || "").trim();
    if (!cleanUrl) return null;
    if (mediaAssetMap.has(cleanUrl)) return mediaAssetMap.get(cleanUrl)!;
    const [inserted] = await db
      .insert(mediaAssets)
      .values({
        kind: inferMediaKindFromUrlOrMime(cleanUrl),
        sourceType: inferSourceTypeFromUrl(cleanUrl),
        title,
        originalName: cleanUrl.split("/").pop() || "asset",
        storageKey: cleanUrl.startsWith("/uploads/") ? cleanUrl.replace(/^\/+/, "") : "",
        publicUrl: cleanUrl,
        altText: title,
        entityScope,
        uploadedByUserId: null,
      })
      .returning();
    mediaAssetMap.set(cleanUrl, inserted.id);
    return inserted.id;
  }

  // 2. Seed Categories (Chairs & Sofas only)
  const existingCats = await db.select().from(categories);
  const allowedCategoryKeys = new Set(["cat-chairs", "cat-sofas"]);
  for (const catRow of existingCats) {
    if (!allowedCategoryKeys.has(catRow.categoryKey)) {
      await db.delete(categories).where(eq(categories.id, catRow.id));
    }
  }

  for (let i = 0; i < DEFAULT_PRODUCT_CATEGORIES.length; i++) {
    const cat = normalizeProductCategory(DEFAULT_PRODUCT_CATEGORIES[i], i);
    const coverAssetId = await ensurePresetAsset(cat.coverImage, cat.name, "category");
    await db
      .insert(categories)
      .values({
        categoryKey: cat.CategoryID,
        name: cat.name,
        slug: cat.slug,
        tagline: cat.tagline,
        description: cat.description,
        coverAssetId,
        coverImage: cat.coverImage,
        featured: cat.featured,
        displayOrder: cat.displayOrder,
        slideshowSpeedMs: cat.slideshowSpeedMs,
        heroSlides: cat.heroSlides,
        specHighlights: cat.specHighlights,
        heroTheme: cat.heroTheme as unknown as Record<string, unknown>,
        isActive: true,
      })
      .onConflictDoNothing();
  }

  const allCategories = await db.select().from(categories);
  const categoryBySlugOrName = new Map<string, number>();
  for (const c of allCategories) {
    categoryBySlugOrName.set(c.slug.toLowerCase(), c.id);
    categoryBySlugOrName.set(c.name.toLowerCase(), c.id);
    categoryBySlugOrName.set(c.categoryKey.toLowerCase(), c.id);
  }

  // 3. Remove legacy non-chair/sofa architectural products from products table
  const existingProductRows = await db.select().from(products);
  for (const row of existingProductRows) {
    const nameLower = String(row.name || "").toLowerCase();
    if (!nameLower.includes("chair") && !nameLower.includes("sofa")) {
      await db.delete(products).where(eq(products.id, row.id));
    }
  }
  const [{ value: existingProductsCount }] = await db.select({ value: count() }).from(products);
  if (Number(existingProductsCount) === 0 && DEFAULT_DESIGNS_CATALOG.length > 0) {
    for (const rawItem of DEFAULT_DESIGNS_CATALOG) {
      const item = normalizeDesignItem(rawItem);
      const firstImage = item.Design_Image[0] || "/assets/products/door.jpg";
      const coverAssetId = await ensurePresetAsset(firstImage, item.Design_Name, "product");
      const bannerAssetId = item.partnerServiceBannerImage
        ? await ensurePresetAsset(item.partnerServiceBannerImage, `${item.Design_Name} Banner`, "product")
        : null;

      const matchedCatIds: number[] = [];
      for (const catLabel of item.Categories) {
        const key = catLabel.toLowerCase().trim();
        const found = categoryBySlugOrName.get(key);
        if (found && !matchedCatIds.includes(found)) matchedCatIds.push(found);
      }

      const slug = item.Design_Name.toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");

      const [insertedProduct] = await db
        .insert(products)
        .values({
          legacyDesignId: String(item.DesignID),
          name: item.Design_Name,
          slug: `${slug}-${item.DesignID}`,
          description: item.Design_Description,
          price: item.price !== undefined ? String(item.price) : null,
          primaryCategoryId: matchedCatIds[0] ?? null,
          coverAssetId,
          colors: item.Design_Colors,
          sizes: item.Design_Sizes,
          blogPostRefs: item.Design_BlogPosts,
          features: item.features || [],
          configurations: item.configurations || [],
          featureTable: item.featureTable || null,
          performance: (item.performance as unknown as Record<string, string>) || null,
          downloads: item.downloads || [],
          certifications: (item.certifications as unknown as Array<Record<string, string>>) || [],
          certificationImages: item.certificationImages || [],
          accessoriesHeading: item.accessoriesHeading || "",
          accessoriesTagline: item.accessoriesTagline || "",
          accessoriesSlideshowSpeedMs: item.accessoriesSlideshowSpeedMs ?? 4000,
          accessoriesRibbonSpeed: item.accessoriesRibbonSpeed ?? 45,
          accessories: (item.accessories as unknown as Array<Record<string, unknown>>) || [],
          faqs: item.faqs || [],
          advantages: item.advantages || [],
          customizations: (item.customizations as unknown as Array<{
            id: string;
            category: string;
            title: string;
            description: string;
          }>) || [],
          partnerServices: item.partnerServices || [],
          partnerServiceBannerAssetId: bannerAssetId,
          partnerServiceBannerImage: item.partnerServiceBannerImage || "",
          clientShowcases: item.clientShowcases || [],
          relatedProductIds: item.relatedProductIds || [],
          createdByUserId: null,
        })
        .returning();

      for (const cid of matchedCatIds) {
        await db
          .insert(productCategories)
          .values({ productId: insertedProduct.id, categoryId: cid })
          .onConflictDoNothing();
      }

      for (let idx = 0; idx < item.Design_Image.length; idx++) {
        const imgUrl = item.Design_Image[idx];
        const imgAssetId = await ensurePresetAsset(imgUrl, `${item.Design_Name} #${idx + 1}`, "product");
        await db.insert(productImages).values({
          productId: insertedProduct.id,
          mediaAssetId: imgAssetId,
          imageUrl: imgUrl,
          sortOrder: idx,
        });
      }
    }
  }

  // 4. Seed Appointment Slot Templates (configuration only, no demo appointments)
  const [{ value: existingSlotsCount }] = await db.select({ value: count() }).from(appointmentSlots);
  if (Number(existingSlotsCount) === 0) {
    for (let i = 0; i < SITE_VISIT_SLOT_TEMPLATES.length; i++) {
      const slot = SITE_VISIT_SLOT_TEMPLATES[i];
      await db
        .insert(appointmentSlots)
        .values({
          slotKey: slot.id,
          slotTime: slot.time,
          endTime: slot.endTime,
          label: slot.label,
          available: slot.available,
          sortOrder: i,
        })
        .onConflictDoNothing();
    }
  }

  // 5. Seed Blog Posts
  const [{ value: existingBlogsCount }] = await db.select({ value: count() }).from(blogPosts);
  if (Number(existingBlogsCount) === 0) {
    for (const post of DEFAULT_BLOG_POSTS) {
      const coverAssetId = await ensurePresetAsset(post.coverImage, post.title, "blog");
      await db
        .insert(blogPosts)
        .values({
          slugKey: post.id,
          externalId: post.externalId || null,
          title: post.title,
          excerpt: post.excerpt,
          contentHtml: post.contentHtml,
          displayDate: post.date,
          publishedAt: post.publishedAt,
          readTime: post.readTime,
          category: post.category,
          labels: post.labels,
          authorName: post.author,
          authorUserId: null,
          coverAssetId,
          coverImage: post.coverImage,
          source: post.source,
          bloggerUrl: post.bloggerUrl || "",
          featured: post.featured,
          showOnHome: post.showOnHome,
          homeOrder: post.homeOrder,
        })
        .onConflictDoNothing();
    }
  }

  // 6. Seed Architectural Showcase Projects (without personal client emails/numbers)
  const [{ value: existingProjectsCount }] = await db.select({ value: count() }).from(projects);
  if (Number(existingProjectsCount) === 0) {
    const showcaseProjects = [
      {
        title: "Oceanview Villa Glass Cantilever & Sliding Facade",
        description:
          "Complete architectural exterior glazing featuring heavy-duty thermally broken aluminium profiles, motorized slim-line sliding glass doors, and structural frameless glass balustrades.",
        images: ["/assets/about/terrace.jpg", "/assets/products/door.jpg", "/assets/products/hero-showroom.jpg"],
        location: "Colombo 07, Sri Lanka",
        clientName: "Zenith Capital Residencies",
        clientEmail: "",
        clientNumber: "",
        clientCompany: "Zenith Capital Residencies",
        finishedDate: "2024-09-30T17:00:00.000Z",
        budget: "8500000",
      },
      {
        title: "Apex Commercial Tower Curtain Wall System",
        description:
          "Supply, fabrication, and structural installation of 12-storey unitized aluminium curtain walling with solar-reflective low-E double glazing and integrated ventilation louvers.",
        images: ["/assets/about/facade.jpg", "/assets/products/facade-detail.jpg", "/assets/products/shopfront.jpg"],
        location: "Kollupitiya, Colombo",
        clientName: "Apex Skyline Towers",
        clientEmail: "",
        clientNumber: "",
        clientCompany: "Apex Skyline Towers",
        finishedDate: "2024-04-12T18:00:00.000Z",
        budget: "24500000",
      },
      {
        title: "Modernist Residence Aluminium Bi-Fold & Skylight",
        description:
          "Ultra-slim multi-panel bi-fold doors creating seamless indoor-outdoor transition, custom acoustic interior partitions, and motorized architectural roof skylights.",
        images: ["/assets/about/pavilion.jpg", "/assets/products/roof-skylight.jpg", "/assets/products/window.jpg"],
        location: "Kandy, Sri Lanka",
        clientName: "ArcVision Design Studio",
        clientEmail: "",
        clientNumber: "",
        clientCompany: "ArcVision Design Studio",
        finishedDate: "2024-08-15T15:00:00.000Z",
        budget: "6200000",
      },
      {
        title: "Corporate HQ Acoustic Glass Partitions & Pivot Doors",
        description:
          "Frameless acoustic tempered glass partition suites with matte-black powder-coated aluminium perimeter channels, pivot entrance doors, and privacy smart glass integration.",
        images: ["/assets/products/partition.jpg", "/assets/products/showroom.jpg", "/assets/products/louvers.jpg"],
        location: "Rajagiriya, Colombo",
        clientName: "NovaTech Corporate Park",
        clientEmail: "",
        clientNumber: "",
        clientCompany: "NovaTech Corporate Park",
        finishedDate: "2024-07-20T17:00:00.000Z",
        budget: "4800000",
      },
    ];

    for (const p of showcaseProjects) {
      const [insertedProj] = await db
        .insert(projects)
        .values({
          title: p.title,
          description: p.description,
          location: p.location,
          clientName: p.clientName,
          clientEmail: p.clientEmail,
          clientNumber: p.clientNumber,
          clientCompany: p.clientCompany,
          budget: p.budget,
          finishedDate: p.finishedDate,
          createdByUserId: null,
        })
        .returning();

      for (let i = 0; i < p.images.length; i++) {
        const assetId = await ensurePresetAsset(p.images[i], `${p.title} #${i + 1}`, "project");
        await db.insert(projectImages).values({
          projectId: insertedProj.id,
          mediaAssetId: assetId,
          imageUrl: p.images[i],
          sortOrder: i,
        });
      }
    }
  }

  // 7. Seed Public Customer Feedbacks
  const [{ value: existingFeedbackCount }] = await db
    .select({ value: count() })
    .from(customerFeedbacks);
  if (Number(existingFeedbackCount) === 0) {
    const normalizedFeedbacks = normalizeCustomerFeedbackList(DEFAULT_CUSTOMER_FEEDBACKS);
    for (const fb of normalizedFeedbacks) {
      const avatarAssetId = fb.Customer.Cus_Avatar
        ? await ensurePresetAsset(fb.Customer.Cus_Avatar, fb.Customer.Cus_Name, "cms")
        : null;
      await db.insert(customerFeedbacks).values({
        customerUserId: null,
        customerName: fb.Customer.Cus_Name,
        companyName: fb.Customer.Cus_CompanyName,
        customerRole: fb.Customer.Cus_Role || "",
        avatarAssetId,
        avatarUrl: fb.Customer.Cus_Avatar || "/assets/about/director.jpg",
        designName: fb.Design.Design_Name,
        designRefId: fb.Design.DesignID || "",
        rating: fb.Rating,
        comment: fb.Feed_back_comment,
        images: fb.Feed_Back_Images,
        showOnHome: fb.showOnHome,
        displayOrder: fb.displayOrder,
      });
    }
  }

  // 8. Seed Chatbot FAQs (including normalized multilingual & synonym metadata)
  const [{ value: existingFaqsCount }] = await db.select({ value: count() }).from(chatbotFaqs);
  if (Number(existingFaqsCount) === 0) {
    for (const faq of DEFAULT_CHATBOT_FAQS) {
      const meta = DEFAULT_KNOWLEDGE_META[faq.id];
      await db
        .insert(chatbotFaqs)
        .values({
          faqKey: faq.id,
          question: faq.question,
          answer: faq.answer,
          category: faq.category,
          subcategory: meta?.subcategory || "",
          keywords: faq.keywords,
          alternativeQuestions: meta?.alternativeQuestions || [],
          synonyms: meta?.synonyms || [],
          relatedTopics: meta?.relatedTopics || [],
          status: meta?.status || "published",
          translations: meta?.translations || {},
          attachments: meta?.attachments || [],
          enabled: faq.enabled,
          priority: faq.priority,
          createdByUserId: null,
        })
        .onConflictDoNothing();
    }
  }

  // 8B. Seed Default INNOASSIST Workflows
  const [{ value: existingWorkflowsCount }] = await db
    .select({ value: count() })
    .from(chatbotWorkflows);
  if (Number(existingWorkflowsCount) === 0) {
    for (const wf of DEFAULT_CHATBOT_WORKFLOWS) {
      await db
        .insert(chatbotWorkflows)
        .values({
          workflowKey: wf.id,
          name: wf.name,
          intent: wf.intent,
          category: wf.category,
          description: wf.description,
          enabled: wf.enabled,
          priority: wf.priority,
          triggerKeywords: wf.triggerKeywords,
          steps: wf.steps as unknown as Array<Record<string, unknown>>,
          completionAction: wf.completionAction,
          completionMessage: wf.completionMessage,
          localizedCompletionMessages: wf.localizedCompletionMessages || {},
        })
        .onConflictDoNothing();
    }
  }

  // 8C. Seed Initial Admin Secret Config (isolated security table)
  const [{ value: existingSecretCount }] = await db
    .select({ value: count() })
    .from(adminSecretConfigs);
  if (Number(existingSecretCount) === 0) {
    await db
      .insert(adminSecretConfigs)
      .values({
        configKey: "primary",
        encryptedKey: encryptSecret(DEFAULT_ADMIN_SECRET_KEY),
        keyHash: sha256Hex(DEFAULT_ADMIN_SECRET_KEY),
        rotationCount: 0,
        updatedByEmail: "system",
      })
      .onConflictDoNothing();
  }

  // 9. Seed Related Portals
  const [{ value: existingPortalsCount }] = await db
    .select({ value: count() })
    .from(relatedPortals);
  if (Number(existingPortalsCount) === 0) {
    const portals = normalizeRelatedPortals(RELATED_PORTALS);
    for (let i = 0; i < portals.length; i++) {
      const p = portals[i];
      const imageAssetId = await ensurePresetAsset(p.image, p.name, "cms");
      await db
        .insert(relatedPortals)
        .values({
          portalKey: p.id,
          name: p.name,
          category: p.category,
          summary: p.summary,
          url: p.url,
          imageAssetId,
          imageUrl: p.image,
          isExternal: p.isExternal,
          sortOrder: i,
        })
        .onConflictDoNothing();
    }
  }

  // 10. Seed Structured CMS Documents
  const defaultSiteSettings = normalizeSiteContactSettings({
    phone: process.env.CONTACT_PHONE || DEFAULT_SITE_CONTACT_SETTINGS.phone,
    whatsapp: process.env.WHATSAPP_NUMBER || DEFAULT_SITE_CONTACT_SETTINGS.whatsapp,
    email: process.env.CONTACT_EMAIL || DEFAULT_SITE_CONTACT_SETTINGS.email,
  });

  const cmsSeedEntries: Array<{ key: string; payload: Record<string, unknown> }> = [
    {
      key: "about_cms",
      payload: {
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
      },
    },
    {
      key: "product_landing_cms",
      payload: normalizeProductLandingCms(DEFAULT_PRODUCT_LANDING_CMS) as unknown as Record<string, unknown>,
    },
    {
      key: "page_hero_themes",
      payload: DEFAULT_PAGE_HERO_THEMES as unknown as Record<string, unknown>,
    },
    {
      key: "category_hero_themes",
      payload: {},
    },
    {
      key: "page_ads_cms",
      payload: DEFAULT_PAGE_ADS_CMS as unknown as Record<string, unknown>,
    },
    {
      key: "blogger_config",
      payload: DEFAULT_BLOGGER_CONFIG as unknown as Record<string, unknown>,
    },
    {
      key: "site_settings",
      payload: defaultSiteSettings as unknown as Record<string, unknown>,
    },
    {
      key: "chatbot_config",
      payload: DEFAULT_CHATBOT_CONFIG as unknown as Record<string, unknown>,
    },
    {
      key: "site_visit_blocked_keys",
      payload: { blockedKeys: [] },
    },
    {
      key: "home_slideshow",
      payload: normalizeHomeSlideshowCms(DEFAULT_HOME_SLIDESHOW_CMS) as unknown as Record<string, unknown>,
    },
    {
      key: "home_services",
      payload: normalizeHomeServicesCms(DEFAULT_HOME_SERVICES_CMS) as unknown as Record<string, unknown>,
    },
    {
      key: "home_featured_products",
      payload: normalizeHomeFeaturedProductsCms(
        DEFAULT_HOME_FEATURED_PRODUCTS_CMS
      ) as unknown as Record<string, unknown>,
    },
    {
      key: "news_articles",
      payload: { articles: NEWS_ARTICLES },
    },
    {
      key: "resources_content",
      payload: {
        attachments: RESOURCE_ATTACHMENTS,
        guidelines: ENGINEERING_GUIDELINES,
        faqs: RESOURCE_FAQS,
      },
    },
    {
      key: "contact_directory",
      payload: {
        departments: CONTACT_DEPARTMENTS,
        locations: CONTACT_LOCATIONS,
      },
    },
    {
      key: "top_ribbon_cms",
      payload: normalizeTopRibbonCms(DEFAULT_TOP_RIBBON_CMS) as unknown as Record<string, unknown>,
    },
    {
      key: "ad_approval_queue",
      payload: DEFAULT_AD_APPROVAL_QUEUE as unknown as Record<string, unknown>,
    },
    {
      key: "promo_cards_cms",
      payload: DEFAULT_PROMO_CARDS_DOC as unknown as Record<string, unknown>,
    },
  ];

  for (const entry of cmsSeedEntries) {
    await db
      .insert(cmsDocuments)
      .values({
        key: entry.key,
        payload: entry.payload,
        updatedByUserId: null,
      })
      .onConflictDoNothing();
  }

  // Upgrade untouched legacy home_slideshow doc (no furnish slides & no hotspots) once
  try {
    const { eq } = await import("drizzle-orm");
    const existingHomeRows = await db
      .select()
      .from(cmsDocuments)
      .where(eq(cmsDocuments.key, "home_slideshow"))
      .limit(1);
    const existingPayload = existingHomeRows[0]?.payload as
      | { slides?: Array<{ mediaUrl?: string; hotspots?: unknown[] }> }
      | undefined;
    const slidesArr = Array.isArray(existingPayload?.slides) ? existingPayload.slides : [];
    const hasFurnishOrHotspots = slidesArr.some(
      (s) =>
        (typeof s.mediaUrl === "string" && s.mediaUrl.includes("/assets/furnish/")) ||
        (Array.isArray(s.hotspots) && s.hotspots.length > 0)
    );
    if (slidesArr.length > 0 && !hasFurnishOrHotspots) {
      await db
        .update(cmsDocuments)
        .set({
          payload: normalizeHomeSlideshowCms(
            DEFAULT_HOME_SLIDESHOW_CMS
          ) as unknown as Record<string, unknown>,
          updatedAt: new Date(),
        })
        .where(eq(cmsDocuments.key, "home_slideshow"));
    }
  } catch {
    // Ignore non-fatal legacy upgrade error
  }

  // 11. Seed Lifecycle & CRM Defaults (Phases 078-095)
  const [{ value: existingRulesCount }] = await db.select({ value: count() }).from(warrantyRules);
  if (Number(existingRulesCount) === 0) {
    for (const r of DEFAULT_WARRANTY_RULES) {
      await db
        .insert(warrantyRules)
        .values({
          ruleCode: r.ruleCode,
          name: r.name,
          productId: r.productId,
          variantMatch: r.variantMatch,
          componentType: r.componentType,
          supplierName: r.supplierName,
          installationRequired: r.installationRequired,
          periodLabel: r.periodLabel,
          durationMonths: r.durationMonths,
          coverageSummary: r.coverageSummary,
          exclusions: r.exclusions,
          providerName: r.providerName,
          claimProcedure: r.claimProcedure,
          priority: r.priority,
          isActive: r.isActive,
        })
        .onConflictDoNothing();
    }
  }

  const [{ value: existingTechCount }] = await db.select({ value: count() }).from(technicians);
  if (Number(existingTechCount) === 0) {
    for (const t of DEFAULT_TECHNICIANS) {
      await db
        .insert(technicians)
        .values({
          technicianCode: t.technicianCode,
          name: t.name,
          partnerType: t.partnerType,
          email: t.email,
          phone: t.phone,
          skills: t.skills,
          qualifications: t.qualifications,
          availabilityStatus: t.availabilityStatus,
          serviceRegions: t.serviceRegions,
          assignedJobsCount: t.assignedJobsCount,
          completedJobsCount: t.completedJobsCount,
          averageRating: String(t.averageRating),
          workHistory: t.workHistory,
          isActive: t.isActive,
        })
        .onConflictDoNothing();
    }
  }

  const [{ value: existingPartsCount }] = await db.select({ value: count() }).from(spareParts);
  if (Number(existingPartsCount) === 0) {
    for (const sp of DEFAULT_SPARE_PARTS) {
      await db
        .insert(spareParts)
        .values({
          partSku: sp.partSku,
          name: sp.name,
          category: sp.category,
          compatibleModels: sp.compatibleModels,
          quantityInStock: sp.quantityInStock,
          reorderLevel: sp.reorderLevel,
          replacementPrice: String(sp.replacementPrice),
          installationFee: String(sp.installationFee),
          installationAvailable: sp.installationAvailable,
          supplierName: sp.supplierName,
          supplierAvailability: sp.supplierAvailability,
          isActive: sp.isActive,
        })
        .onConflictDoNothing();
    }
  }

  const [{ value: existingTplCount }] = await db.select({ value: count() }).from(notificationTemplates);
  if (Number(existingTplCount) === 0) {
    for (const tpl of DEFAULT_NOTIFICATION_TEMPLATES) {
      await db
        .insert(notificationTemplates)
        .values({
          templateKey: tpl.templateKey,
          name: tpl.name,
          channel: tpl.channel,
          category: tpl.category,
          subject: tpl.subject,
          bodyTemplate: tpl.bodyTemplate,
          whatsappApprovalStatus: tpl.whatsappApprovalStatus || "APPROVED",
          variables: tpl.variables,
          isActive: tpl.isActive,
        })
        .onConflictDoNothing();
    }
  }

  const [{ value: existingAutoCount }] = await db.select({ value: count() }).from(marketingAutomations);
  if (Number(existingAutoCount) === 0) {
    for (const wf of DEFAULT_MARKETING_WORKFLOWS) {
      await db
        .insert(marketingAutomations)
        .values({
          triggerType: wf.triggerType,
          name: wf.name,
          description: wf.description,
          channel: wf.channel,
          delayHours: wf.delayHours,
          requiresPromotionalConsent: wf.requiresPromotionalConsent,
          respectsFrequencyCap: wf.respectsFrequencyCap,
          templateKey: wf.templateKey,
          isActive: wf.isActive,
          triggeredCount: wf.triggeredCount,
          convertedCount: wf.convertedCount,
        })
        .onConflictDoNothing();
    }
  }

  // 12. Seed Commerce Promo Cards, Promotions, Coupons, Ads, Popups & Campaigns
  const [{ value: existingPromoCardsCount }] = await db.select({ value: count() }).from(promoCards);
  if (Number(existingPromoCardsCount) === 0) {
    for (const [idx, c] of DEFAULT_PROMO_CARDS_DOC.items.entries()) {
      await db
        .insert(promoCards)
        .values({
          cardKey: c.id,
          code: c.code,
          claimMode: c.claimMode,
          ruleType: c.ruleType,
          badge: c.badge,
          badgeType: c.badgeType,
          title: c.title,
          discountDisplay: c.discountDisplay,
          discountSuffix: c.discountSuffix,
          discountType: c.discountType,
          discountValue: c.discountValue,
          conditionSnippet: c.conditionSnippet,
          description: c.description,
          minSpendLkr: c.minSpendLkr,
          validFrom: c.validFrom,
          validUntil: c.validUntil,
          eligibleCategory: c.eligibleCategory,
          eligibleItemCategories: c.eligibleItemCategories || [],
          eligibleProductIds: c.eligibleProductIds || [],
          eligibleAccountRoles: c.eligibleAccountRoles || [],
          barcodeNumber: c.barcodeNumber,
          dealRoute: c.dealRoute,
          dealLabel: c.dealLabel,
          perUserLimit: c.perUserLimit,
          tradeOnly: Boolean(c.tradeOnly),
          isActive: c.isActive !== false,
          createdByRole: c.createdByRole || "admin",
          createdByEmail: c.createdByEmail || "admin@innovistafabriconix.lk",
          terms: c.terms || [],
          palette: c.palette as unknown as Record<string, string>,
          sortOrder: idx,
        })
        .onConflictDoNothing();
    }
  }

  const [{ value: existingPromotionsCount }] = await db.select({ value: count() }).from(promotions);
  if (Number(existingPromotionsCount) === 0) {
    for (const p of DEFAULT_PROMOTIONS) {
      await db
        .insert(promotions)
        .values({
          promoKey: p.id,
          code: p.code || "",
          title: p.title,
          description: p.description,
          promoType: p.promoType,
          discountValue: String(p.discountValue),
          minPurchaseAmount: String(p.minPurchaseAmount ?? 0),
          minQuantity: p.minQuantity ?? 1,
          eligibleCategoryIds: p.eligibleCategoryIds || [],
          eligibleProductIds: p.eligibleProductIds || [],
          eligibleTiers: p.eligibleTiers || [],
          bundleProductIds: p.bundleProductIds || [],
          priority: p.priority,
          allowStacking: p.allowStacking,
          isExclusive: p.isExclusive,
          startDate: p.startDate,
          endDate: p.endDate,
          isActive: p.isActive,
        })
        .onConflictDoNothing();
    }
  }

  const [{ value: existingCouponsCount }] = await db.select({ value: count() }).from(coupons);
  if (Number(existingCouponsCount) === 0) {
    for (const c of DEFAULT_COUPONS) {
      await db
        .insert(coupons)
        .values({
          couponKey: c.id,
          code: c.code,
          description: c.description,
          discountType: c.discountType,
          discountValue: String(c.discountValue),
          validFrom: c.validFrom,
          validUntil: c.validUntil,
          maxRedemptions: c.maxRedemptions,
          currentRedemptions: c.currentRedemptions,
          perUserLimit: c.perUserLimit,
          minPurchaseAmount: String(c.minPurchaseAmount),
          eligibleCustomerTiers: c.eligibleCustomerTiers || [],
          restrictedProductIds: c.restrictedProductIds || [],
          isActive: c.isActive,
          usageHistory: c.usageHistory as unknown as Array<Record<string, unknown>>,
        })
        .onConflictDoNothing();
    }
  }

  const [{ value: existingOffersCount }] = await db.select({ value: count() }).from(negotiatedOffers);
  if (Number(existingOffersCount) === 0) {
    for (const o of DEFAULT_OFFERS) {
      await db
        .insert(negotiatedOffers)
        .values({
          offerKey: o.id,
          offerNumber: o.offerNumber,
          productId: o.productId,
          productName: o.productName,
          catalogPrice: String(o.catalogPrice),
          customerOfferedPrice: String(o.customerOfferedPrice),
          quantity: o.quantity,
          customerUserId: o.customerUserId ?? null,
          customerName: o.customerName,
          customerEmail: o.customerEmail,
          customerPhone: o.customerPhone || "",
          minimumMarginFloor: String(o.minimumMarginFloor),
          counterOfferedPrice: o.counterOfferedPrice != null ? String(o.counterOfferedPrice) : null,
          status: o.status,
          adminNotes: o.adminNotes || "",
          requiresSeniorApproval: o.requiresSeniorApproval,
          expiresAt: o.expiresAt,
        })
        .onConflictDoNothing();
    }
  }

  const [{ value: existingAuctionsCount }] = await db.select({ value: count() }).from(auctions);
  if (Number(existingAuctionsCount) === 0) {
    for (const a of DEFAULT_AUCTIONS) {
      await db
        .insert(auctions)
        .values({
          auctionKey: a.id,
          auctionCode: a.auctionCode,
          productId: a.productId,
          productName: a.productName,
          productImage: a.productImage,
          conditionDescription: a.conditionDescription,
          startingBid: String(a.startingBid),
          reservePrice: String(a.reservePrice),
          currentLeadingBid: String(a.currentLeadingBid),
          minimumBidIncrement: String(a.minimumBidIncrement),
          totalBidsCount: a.totalBidsCount,
          leadingBidderId: a.leadingBidderId ?? null,
          leadingBidderName: a.leadingBidderName ?? null,
          openingTime: a.openingTime,
          closingTime: a.closingTime,
          status: a.status,
          publishedConditions: a.publishedConditions as unknown as Record<string, unknown>,
          reviewNotes: a.reviewNotes || "",
          bidHistory: a.bidHistory as unknown as Array<Record<string, unknown>>,
        })
        .onConflictDoNothing();
    }
  }

  const [{ value: existingAdsCount }] = await db.select({ value: count() }).from(storefrontAds);
  if (Number(existingAdsCount) === 0) {
    for (const ad of DEFAULT_ADS) {
      await db
        .insert(storefrontAds)
        .values({
          adKey: ad.id,
          title: ad.title,
          campaignId: ad.campaignId || "",
          placement: ad.placement,
          headline: ad.headline,
          subheadline: ad.subheadline || "",
          ctaText: ad.ctaText,
          ctaUrl: ad.ctaUrl,
          mediaUrl: ad.mediaUrl,
          mediaType: ad.mediaType,
          backgroundColor: ad.backgroundColor || "#22577a",
          textColor: ad.textColor || "#ffffff",
          isActive: ad.isActive,
          startAt: ad.startAt,
          endAt: ad.endAt,
          impressions: ad.impressions,
          clicks: ad.clicks,
          conversions: ad.conversions,
          priority: ad.priority,
        })
        .onConflictDoNothing();
    }
  }

  const [{ value: existingPopupsCount }] = await db.select({ value: count() }).from(storefrontPopups);
  if (Number(existingPopupsCount) === 0) {
    for (const pop of DEFAULT_POPUPS) {
      await db
        .insert(storefrontPopups)
        .values({
          popupKey: pop.id,
          title: pop.title,
          headline: pop.headline,
          bodyText: pop.bodyText,
          imageUrl: pop.imageUrl || "",
          displayLocation: pop.displayLocation,
          triggerTiming: pop.triggerTiming,
          customerSegment: pop.customerSegment,
          frequency: pop.frequency,
          dismissalBehavior: pop.dismissalBehavior,
          promotionCode: pop.promotionCode || "",
          actionUrl: pop.actionUrl || "/shop",
          actionButtonText: pop.actionButtonText,
          expiresAt: pop.expiresAt,
          isActive: pop.isActive,
          isCheckoutSuppressed: true,
          impressionsCount: pop.impressionsCount,
          dismissalsCount: pop.dismissalsCount,
          clicksCount: pop.clicksCount,
        })
        .onConflictDoNothing();
    }
  }

  const [{ value: existingCampaignsCount }] = await db.select({ value: count() }).from(marketingCampaigns);
  if (Number(existingCampaignsCount) === 0) {
    for (const camp of DEFAULT_CAMPAIGNS) {
      await db
        .insert(marketingCampaigns)
        .values({
          campaignKey: camp.id,
          slug: camp.slug,
          name: camp.name,
          tagline: camp.tagline,
          heroBannerUrl: camp.heroBannerUrl,
          description: camp.description,
          targetSegment: camp.targetSegment,
          promotionalProductIds: camp.promotionalProductIds,
          discountBadgeText: camp.discountBadgeText || "",
          highlightColor: camp.highlightColor || "#0d9488",
          trackingParameters: camp.trackingParameters,
          inquiriesCount: camp.inquiriesCount,
          ordersCount: camp.ordersCount,
          conversions: camp.conversions ?? 0,
          totalRevenue: String(camp.totalRevenue),
          budget: String(camp.budget),
          startDate: camp.startDate,
          endDate: camp.endDate,
          status: camp.status,
        })
        .onConflictDoNothing();
    }
  }

  const [{ value: existingGuidesCount }] = await db.select({ value: count() }).from(contentGuides);
  if (Number(existingGuidesCount) === 0) {
    for (const g of DEFAULT_CONTENT_GUIDES) {
      await db
        .insert(contentGuides)
        .values({
          guideKey: g.id,
          slug: g.slug,
          guideType: g.guideType,
          title: g.title,
          subtitle: g.subtitle,
          heroImage: g.heroImage,
          author: g.author,
          readTimeMinutes: g.readTimeMinutes,
          tags: g.tags,
          canonicalUrl: g.canonicalUrl,
          metaDescription: g.metaDescription,
          sections: g.sections as unknown as Array<Record<string, unknown>>,
          linkedProductIds: g.linkedProductIds || [],
        })
        .onConflictDoNothing();
    }
  }
}

export async function ensureDatabaseSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = runSeed().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  return seedPromise;
}
