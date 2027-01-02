import express, { type NextFunction, type Request, type Response } from "express";
import { requireAuth, requireAdminOrStaff, type AuthRequest } from "../middleware/auth.ts";
import {
  listAuditLogs,
  listCategories,
  listInteriorShowcases,
  listNotifications,
  listProducts,
  listSuppliers,
  createRfqRecord,
  createContactInquiryRecord,
  createPurchaseOrder,
} from "../db/repositories.ts";
import {
  calculateCheckoutOrder,
  computeInstallmentPlans,
  validateCheckoutPayload,
  DEFAULT_CUSTOMIZATION_OPTIONS,
  type PaymentGatewayProvider,
} from "../../shared/commercePlatformHelpers.ts";
import { FURNITURE_CATALOG } from "../../frontend/src/data/furnitureCatalog.ts";
import {
  createAd,
  createCampaign,
  createEnterpriseOrder,
  getEnterpriseOrderById,
  listAds,
  listCoupons,
  listEnterpriseOrders,
  listPromotions,
  listSavedCarts,
  processPaymentGatewayWebhook,
  saveCartRecord,
  updateCartRecord,
  updateEnterpriseOrderStatus,
} from "../db/advancedCommerceRepositories.ts";
import {
  addWishlistItem,
  createDeliverySlotReservation,
  listDeliverySlotReservations,
  listUserWishlist,
  removeWishlistItem,
  syncUserWishlist,
} from "../db/storefrontAndGovernanceRepos.ts";
import {
  computeBusinessReportingSummary,
  createComplaint,
  createServiceBooking,
  listMaintenancePlans,
  listNotificationTemplates,
  listCustomerAssets,
  listSupportiveServiceCatalog,
  listWarrantyCertificates,
  registerCustomerAsset,
  submitWarrantyClaim,
  upsertNotificationTemplate,
} from "../db/lifecycleCrmRepositories.ts";
import { getPilotMetricsSummary } from "../db/corporateOpsRepositories.ts";
import { SUPPORTIVE_SERVICE_CATEGORIES } from "../../shared/lifecycleCrmHelpers.ts";
import { isOperatorRole } from "../../shared/roleHelpers.ts";
import { getSafeErrorMessage } from "../utils/errorResponse.ts";

// ============================================================================
// PART 06: UNIFIED MASTER API REQUIREMENTS (/api/v1/* CANONICAL CONTRACTS)
// ============================================================================

export const v1MasterApiRouter = express.Router();

function isAdmin(req: AuthRequest): boolean {
  return isOperatorRole(req.user?.role);
}

function safeErr(err: unknown, allowDomain = false): string {
  return getSafeErrorMessage(err, "An internal processing constraint prevented completing this request.", allowDomain);
}

// --- Customer & Storefront ---
v1MasterApiRouter.get("/products", async (req: Request, res: Response) => {
  try {
    const category = String(req.query.category || "").toLowerCase();
    const q = String(req.query.q || "").toLowerCase();
    const limit = Math.min(100, Math.max(1, Number(req.query.limit || 50)));
    const page = Math.max(1, Number(req.query.page || 1));
    let items = await listProducts();
    if (category) {
      items = items.filter((p) => {
        const cats = Array.isArray(p.Categories) ? p.Categories : [];
        return cats.some((c) => String(c).toLowerCase().includes(category));
      });
    }
    if (q) {
      items = items.filter(
        (p) =>
          p.Design_Name.toLowerCase().includes(q) ||
          (p.Design_Description || "").toLowerCase().includes(q)
      );
    }
    const start = (page - 1) * limit;
    return res.json({
      data: items.slice(start, start + limit),
      pagination: { page, limit, total: items.length },
    });
  } catch (err) {
    return res.status(500).json({ message: safeErr(err) });
  }
});

v1MasterApiRouter.get("/products/:slug", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const slug = String(req.params.slug || "").toLowerCase();
    if (["unified", "designs", "search", "approvals"].includes(slug)) {
      return next();
    }
    const items = await listProducts();
    const found = items.find(
      (p) =>
        String(p.DesignID) === slug ||
        p.Design_Name.toLowerCase().replace(/[^a-z0-9]+/g, "-") === slug
    );
    if (!found) return res.status(404).json({ message: "Product not found." });
    return res.json({ data: found });
  } catch (err) {
    return res.status(500).json({ message: safeErr(err) });
  }
});

v1MasterApiRouter.get("/categories", async (_req: Request, res: Response) => {
  return res.json({ data: await listCategories() });
});

v1MasterApiRouter.get("/scenes", async (_req: Request, res: Response) => {
  return res.json({ data: await listInteriorShowcases() });
});

// Unified GET /api/v1/search is handled centrally in server.ts so results include
// unified products, promo cards, campaigns, guides, categories, and scenes without shadowing.

v1MasterApiRouter.post("/comparisons", async (req: Request, res: Response) => {
  const ids = Array.isArray(req.body?.productIds) ? req.body.productIds.map(String) : [];
  if (ids.length === 0) return res.status(400).json({ message: "productIds array is required." });
  const products = await listProducts();
  const matched = products.filter((p) => ids.includes(String(p.DesignID)));
  return res.json({ data: matched, comparedCount: matched.length });
});

v1MasterApiRouter.get("/recommendations", async (_req: Request, res: Response) => {
  const products = await listProducts();
  return res.json({ data: products.slice(0, 6) });
});

v1MasterApiRouter.post("/configurations/estimate", async (req: Request, res: Response) => {
  const basePrice = Math.max(0, Number(req.body?.basePrice || 0));
  const quantity = Math.max(1, Number(req.body?.quantity || 1));
  const selectedCodes = Array.isArray(req.body?.optionCodes) ? req.body.optionCodes.map(String) : [];
  let adjustment = 0;
  let extraLeadDays = 0;
  for (const code of selectedCodes) {
    const opt = DEFAULT_CUSTOMIZATION_OPTIONS.find((o) => o.code === code);
    if (opt) {
      adjustment += opt.priceAdjustment;
      extraLeadDays = Math.max(extraLeadDays, opt.leadTimeDaysAdjustment);
    }
  }
  const unitPrice = Math.round((basePrice + adjustment) * 100) / 100;
  return res.json({
    data: {
      unitPrice,
      quantity,
      estimatedTotal: Math.round(unitPrice * quantity * 100) / 100,
      estimatedLeadTimeDays: 7 + extraLeadDays,
    },
  });
});

v1MasterApiRouter.post("/surveys", requireAuth, async (req: AuthRequest, res: Response) => {
  const rfq = await createRfqRecord(
    {
      customerUserId: String(req.user?.userId || ""),
      clientName: String(req.user?.name || req.body?.customerName || "Client"),
      email: String(req.user?.email || req.body?.customerEmail || ""),
      phone: String(req.body?.customerPhone || ""),
      projectTitle: String(req.body?.projectName || "Site Measurement Survey Request"),
      location: String(req.body?.siteLocation || ""),
      proposedVisitDates: String(req.body?.preferredDate || ""),
      projectDescription: String(req.body?.notes || "Site survey requested via Master API"),
    },
    []
  );
  return res.status(201).json({ message: "Site measurement survey logged", data: rfq });
});

v1MasterApiRouter.post("/quotes", async (req: Request, res: Response) => {
  const body = req.body || {};
  if (!body.customerEmail || !body.customerName) {
    return res.status(400).json({ message: "customerName and customerEmail are required." });
  }
  const created = await createRfqRecord(
    {
      clientName: String(body.companyName || body.customerName),
      contactPerson: String(body.customerName),
      email: String(body.customerEmail),
      phone: String(body.customerPhone || ""),
      projectTitle: String(body.projectName || "Architectural Quotation"),
      location: String(body.siteLocation || ""),
      projectDescription: String(body.notes || ""),
    },
    []
  );
  return res.status(201).json({ message: "Quotation request submitted", data: created });
});

v1MasterApiRouter.post("/inquiries", async (req: Request, res: Response) => {
  const body = req.body || {};
  if (!body.name || !body.email || !body.message) {
    return res.status(400).json({ message: "name, email, and message are required." });
  }
  const saved = await createContactInquiryRecord({
    name: String(body.name),
    email: String(body.email),
    phone: String(body.phone || ""),
    subject: String(body.subject || "General Inquiry"),
    message: String(body.message),
  });
  return res.status(201).json({ message: "Inquiry recorded", data: saved });
});

v1MasterApiRouter.get("/carts", requireAuth, async (req: AuthRequest, res: Response) => {
  const carts = await listSavedCarts(isAdmin(req) ? undefined : req.user?.userId);
  return res.json({ data: carts });
});

v1MasterApiRouter.post("/carts/items", requireAuth, async (req: AuthRequest, res: Response) => {
  const items = Array.isArray(req.body?.items) ? req.body.items : req.body?.item ? [req.body.item] : [];
  if (items.length === 0) return res.status(400).json({ message: "Cart item(s) required." });
  const saved = await saveCartRecord({
    userId: req.user?.userId,
    title: String(req.body?.title || "Active Project Cart"),
    items,
  });
  return res.status(201).json({ message: "Cart updated", data: saved });
});

v1MasterApiRouter.patch("/carts/items/:id", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const updated = await updateCartRecord(
      String(req.params.id),
      isAdmin(req) ? undefined : req.user?.userId,
      {
        title: typeof req.body?.title === "string" ? req.body.title : undefined,
        items: Array.isArray(req.body?.items) ? req.body.items : undefined,
      }
    );
    if (!updated) return res.status(404).json({ message: "Cart not found for current user." });
    return res.json({ message: "Cart items updated", data: updated });
  } catch (err) {
    return res.status(400).json({ message: safeErr(err, true) });
  }
});

v1MasterApiRouter.post("/checkout/preview", async (req: Request, res: Response) => {
  try {
    const [coupons, promotions] = await Promise.all([listCoupons(), listPromotions(true)]);
    const preview = validateCheckoutPayload(req.body, coupons, promotions);
    return res.json({ data: preview });
  } catch (err) {
    return res.status(400).json({ message: safeErr(err) });
  }
});

v1MasterApiRouter.post("/checkout/confirm", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const body = req.body || {};
    const rawItems = Array.isArray(body.items) ? body.items : [];
    if (rawItems.length === 0) {
      return res.status(400).json({ message: "Order items are required." });
    }

    // Build authoritative server-side product price index so buyers cannot tamper with unit prices
    const dbProducts = await listProducts().catch(() => []);
    const authoritativeCatalog = new Map<string, { name: string; price: number }>();
    for (const p of dbProducts) {
      const price = Number(p.price ?? 0);
      if (price > 0) {
        if (p.DesignID !== undefined && p.DesignID !== null) {
          authoritativeCatalog.set(String(p.DesignID).trim().toLowerCase(), {
            name: String(p.Design_Name || "Architectural Item"),
            price,
          });
        }
        if (p.Design_Name) {
          authoritativeCatalog.set(String(p.Design_Name).trim().toLowerCase(), {
            name: String(p.Design_Name),
            price,
          });
        }
      }
    }
    for (const f of FURNITURE_CATALOG) {
      const price = Number(f.price ?? 0);
      if (price > 0) {
        authoritativeCatalog.set(String(f.id).trim().toLowerCase(), {
          name: f.name,
          price,
        });
        authoritativeCatalog.set(String(f.slug).trim().toLowerCase(), {
          name: f.name,
          price,
        });
      }
    }

    const verifiedItems: Array<{
      productId: string;
      productName: string;
      quantity: number;
      unitPrice: number;
      basePrice: number;
      lineTotal: number;
    }> = [];

    for (const raw of rawItems as Array<{
      productId?: string;
      productName?: string;
      quantity?: number;
      unitPrice?: number;
      basePrice?: number;
    }>) {
      const productId = String(raw.productId || "").trim();
      const quantity = Math.floor(Number(raw.quantity || 0));
      if (!productId || !Number.isFinite(quantity) || quantity < 1 || quantity > 500) {
        return res.status(400).json({ message: "Each order item requires a valid productId and quantity (1-500)." });
      }
      const catalogMatch =
        authoritativeCatalog.get(productId.toLowerCase()) ||
        (raw.productName ? authoritativeCatalog.get(String(raw.productName).trim().toLowerCase()) : undefined);

      if (!catalogMatch) {
        return res.status(400).json({
          message: `Product "${productId}" was not found in the verified server catalog.`,
        });
      }

      const unitPrice = catalogMatch.price;
      verifiedItems.push({
        productId,
        productName: catalogMatch.name,
        quantity,
        unitPrice,
        basePrice: unitPrice,
        lineTotal: unitPrice * quantity,
      });
    }

    const financials = calculateCheckoutOrder({
      items: verifiedItems.map((it) => ({
        productId: it.productId,
        productName: it.productName,
        quantity: it.quantity,
        basePrice: it.basePrice,
      })),
      paymentPlan: body.paymentPlan || "FULL",
      whiteGloveInstallation: Boolean(body.whiteGloveInstallation),
    });
    const order = await createEnterpriseOrder({
      orderType: body.orderType || "READY_STOCK",
      customerUserId: req.user?.userId ?? null,
      customerName: String(req.user?.name || body.customerName || "Customer"),
      customerEmail: String(req.user?.email || body.customerEmail || "customer@innovista.lk"),
      customerPhone: String(body.customerPhone || ""),
      items: verifiedItems,
      financials,
      paymentMethod: String(body.paymentMethod || "CARD"),
      shippingAddress: body.shippingAddress || { addressLine: "Colombo" },
      notes: body.notes ? String(body.notes) : "",
    });
    return res.status(201).json({ message: "Order confirmed", data: order });
  } catch (err) {
    return res.status(400).json({ message: safeErr(err) });
  }
});

v1MasterApiRouter.get("/orders", requireAuth, async (req: AuthRequest, res: Response) => {
  const orders = await listEnterpriseOrders({
    customerUserId: isAdmin(req) ? undefined : req.user?.userId,
  });
  return res.json({ data: orders });
});

v1MasterApiRouter.get("/orders/:id", requireAuth, async (req: AuthRequest, res: Response) => {
  const order = await getEnterpriseOrderById(String(req.params.id));
  if (!order) return res.status(404).json({ message: "Order not found." });
  if (!isAdmin(req) && order.customerUserId !== req.user?.userId) {
    return res.status(403).json({ message: "Forbidden: Not your order record." });
  }
  return res.json({ data: order });
});

v1MasterApiRouter.post("/orders/:id/cancel", requireAuth, async (req: AuthRequest, res: Response) => {
  const order = await getEnterpriseOrderById(String(req.params.id));
  if (!order) return res.status(404).json({ message: "Order not found." });
  if (!isAdmin(req) && order.customerUserId !== req.user?.userId) {
    return res.status(403).json({ message: "Forbidden: Not your order record." });
  }
  const updated = await updateEnterpriseOrderStatus(
    order.id,
    "CANCELLED",
    String(req.user?.email || "customer"),
    "Order cancellation requested via API"
  );
  return res.json({ message: "Order cancellation logged", data: updated || order });
});

v1MasterApiRouter.get("/installments/eligibility", (req: Request, res: Response) => {
  const amount = Math.max(0, Number(req.query.amount || 1000));
  return res.json({ data: { eligible: amount >= 250, plans: computeInstallmentPlans(amount) } });
});

v1MasterApiRouter.post("/webhooks/payments/:provider", async (req: Request, res: Response) => {
  try {
    const provider = String(req.params.provider || "STRIPE").toUpperCase() as PaymentGatewayProvider;
    const body = req.body || {};
    if (!body.eventId || !body.transactionReference) {
      return res.status(400).json({ message: "eventId and transactionReference required." });
    }
    const result = await processPaymentGatewayWebhook(provider, {
      eventId: String(body.eventId),
      transactionReference: String(body.transactionReference),
      orderNumber: String(body.orderNumber || "ORD-WEBHOOK"),
      amount: Number(body.amount || 0),
      signature: String(body.signature || ""),
      status: String(body.status || "SUCCESS"),
    });
    if (!result.providerSignatureValid) {
      return res.status(401).json({
        message: result.error || "Invalid payment webhook signature.",
      });
    }
    return res.json({ data: result });
  } catch (err) {
    return res.status(400).json({ message: safeErr(err, true) });
  }
});

// --- Operations ---
v1MasterApiRouter.get("/admin/suppliers", requireAdminOrStaff, async (_req: AuthRequest, res: Response) => {
  return res.json({ data: await listSuppliers() });
});

v1MasterApiRouter.post("/admin/purchase-orders", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const body = req.body || {};
    if (!body.supplierId || !Array.isArray(body.items) || body.items.length === 0) {
      return res.status(400).json({ message: "supplierId and items array are required." });
    }
    const created = await createPurchaseOrder({
      supplierId: Number(body.supplierId),
      linkedOrderId: body.linkedOrderId ? Number(body.linkedOrderId) : null,
      currency: String(body.currency || "USD"),
      expectedDeliveryDate: body.expectedDeliveryDate ? String(body.expectedDeliveryDate) : null,
      notes: String(body.notes || ""),
      items: body.items,
    });
    return res.status(201).json({ message: "Purchase order issued", data: created });
  } catch (err) {
    return res.status(400).json({ message: safeErr(err) });
  }
});

v1MasterApiRouter.get("/admin/inventory/movements", requireAdminOrStaff, async (_req: AuthRequest, res: Response) => {
  return res.json({
    data: [],
    available: false,
    message: "Dedicated stock movement ledger is not yet connected. Use Suppliers & Purchase Orders for inbound stock.",
  });
});

v1MasterApiRouter.get("/admin/production-jobs", requireAdminOrStaff, async (_req: AuthRequest, res: Response) => {
  return res.json({
    data: [],
    available: false,
    message: "Dedicated custom-work job tracker is not yet connected. Use Quotation Requests (RFQs) for custom enquiries.",
  });
});

v1MasterApiRouter.post("/delivery/slots", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const saved = await createDeliverySlotReservation({
      userId: Number(req.user!.userId),
      customerEmail: String(req.user?.email || ""),
      orderNumber: req.body?.orderNumber ? String(req.body.orderNumber) : "",
      preferredDate: String(req.body?.preferredDate || new Date().toISOString().slice(0, 10)),
      timeWindow: req.body?.timeWindow ? String(req.body.timeWindow) : "09:00 - 12:00",
      zone: String(req.body?.zone || "COLOMBO_METRO"),
      notes: req.body?.notes ? String(req.body.notes) : "",
    });
    return res.status(201).json({
      message: "Delivery slot reserved",
      data: {
        ...saved,
        reservationId: saved.reservationCode,
      },
    });
  } catch (err) {
    return res.status(400).json({ message: safeErr(err, true) });
  }
});

v1MasterApiRouter.get("/me/delivery-slots", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const slots = await listDeliverySlotReservations(isAdmin(req) ? undefined : req.user?.userId);
    return res.json({ data: slots });
  } catch (err) {
    return res.status(500).json({ message: safeErr(err) });
  }
});

// --- Customer Wishlist ---
v1MasterApiRouter.get("/me/wishlist", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const items = await listUserWishlist(Number(req.user!.userId));
    return res.json({ data: items, productIds: items.map((i) => i.productId) });
  } catch (err) {
    return res.status(500).json({ message: safeErr(err) });
  }
});

v1MasterApiRouter.post("/me/wishlist", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const productId = String(req.body?.productId || "").trim();
    if (!productId) return res.status(400).json({ message: "productId is required." });
    const productTitle = req.body?.productTitle ? String(req.body.productTitle) : undefined;
    const item = await addWishlistItem(Number(req.user!.userId), productId, productTitle);
    return res.status(201).json({ data: item });
  } catch (err) {
    return res.status(400).json({ message: safeErr(err, true) });
  }
});

v1MasterApiRouter.post("/me/wishlist/:productId", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const productId = String(req.params.productId || "").trim();
    if (!productId) return res.status(400).json({ message: "productId is required." });
    const productTitle = req.body?.productTitle ? String(req.body.productTitle) : undefined;
    const item = await addWishlistItem(Number(req.user!.userId), productId, productTitle);
    return res.status(201).json({ data: item });
  } catch (err) {
    return res.status(400).json({ message: safeErr(err, true) });
  }
});

v1MasterApiRouter.put("/me/wishlist", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    if (!Array.isArray(req.body?.productIds)) {
      return res.status(400).json({ message: "productIds array is required." });
    }
    const productIds = req.body.productIds.map((id: unknown) => String(id || "").trim()).filter(Boolean);
    const items = await syncUserWishlist(Number(req.user!.userId), productIds);
    return res.json({ data: items, productIds: items.map((i) => i.productId) });
  } catch (err) {
    return res.status(400).json({ message: safeErr(err, true) });
  }
});

v1MasterApiRouter.delete("/me/wishlist/:productId", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const productId = String(req.params.productId || "").trim();
    const removed = await removeWishlistItem(Number(req.user!.userId), productId);
    return res.json({ removed, productId });
  } catch (err) {
    return res.status(500).json({ message: safeErr(err) });
  }
});

// --- After-Sales & Support ---
v1MasterApiRouter.get("/me/assets", requireAuth, async (req: AuthRequest, res: Response) => {
  return res.json({ data: await listCustomerAssets(req.user?.userId) });
});

v1MasterApiRouter.post("/me/assets/register", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const body = req.body || {};
    if (!body.productName) return res.status(400).json({ message: "productName is required." });
    const created = await registerCustomerAsset({
      customerUserId: Number(req.user?.userId || 0),
      customerEmail: String(req.user?.email || ""),
      customerName: String(req.user?.name || req.user?.email || "Client"),
      productId: String(body.productId || `EXT-${Date.now().toString(36).toUpperCase()}`),
      productName: String(body.productName),
      serialNumber: String(body.serialNumber || `SN-${Date.now().toString(36).toUpperCase()}`),
      ownershipSource: "EXTERNAL_REGISTRATION",
      externalRetailer: body.externalRetailer ? String(body.externalRetailer) : undefined,
      addressLine: body.addressLine ? String(body.addressLine) : undefined,
    });
    return res.status(201).json({ data: created });
  } catch (err) {
    return res.status(400).json({ message: safeErr(err) });
  }
});

v1MasterApiRouter.get("/me/warranties", requireAuth, async (req: AuthRequest, res: Response) => {
  return res.json({ data: await listWarrantyCertificates(req.user?.userId) });
});

v1MasterApiRouter.post("/warranty-claims", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const body = req.body || {};
    const certId = Number(body.certificateId);
    const ownCerts = await listWarrantyCertificates(isAdmin(req) ? undefined : req.user?.userId);
    if (!ownCerts.some((c) => c.id === certId)) {
      return res.status(403).json({ message: "Forbidden: Warranty certificate does not belong to you." });
    }
    const created = await submitWarrantyClaim({
      certificateId: certId,
      customerUserId: Number(req.user?.userId || 0),
      customerName: String(req.user?.name || req.user?.email || "Client"),
      customerEmail: String(req.user?.email || ""),
      issueSummary: String(body.issueSummary || "Warranty inspection request"),
      issueDetails: String(body.issueDetails || body.issueSummary || ""),
      evidenceUrls: Array.isArray(body.evidenceUrls) ? body.evidenceUrls.map(String) : [],
    });
    return res.status(201).json({ data: created });
  } catch (err) {
    return res.status(400).json({ message: safeErr(err) });
  }
});

v1MasterApiRouter.get("/me/maintenance", requireAuth, async (req: AuthRequest, res: Response) => {
  return res.json({ data: await listMaintenancePlans(req.user?.userId) });
});

v1MasterApiRouter.get("/services", (_req: Request, res: Response) => {
  return res.json({ data: listSupportiveServiceCatalog() });
});

v1MasterApiRouter.post("/service-requests", requireAuth, async (req: AuthRequest, res: Response) => {
  const body = req.body || {};
  const cat = SUPPORTIVE_SERVICE_CATEGORIES.find((c) => c.code === body.serviceCategory);
  if (!cat || !body.productName || !body.serviceLocation) {
    return res.status(400).json({ message: "Valid serviceCategory, productName, and serviceLocation are required." });
  }
  const booking = await createServiceBooking({
    customerUserId: Number(req.user?.userId || 0),
    customerName: String(req.user?.name || req.user?.email || "Client"),
    customerEmail: String(req.user?.email || ""),
    productName: String(body.productName),
    serviceCategory: cat.code,
    description: String(body.description || cat.description),
    serviceLocation: String(body.serviceLocation),
    preferredDate: String(body.preferredDate || new Date(Date.now() + 86400_000 * 3).toISOString().slice(0, 10)),
  });
  return res.status(201).json({ data: booking });
});

v1MasterApiRouter.post("/tickets", requireAuth, async (req: AuthRequest, res: Response) => {
  const body = req.body || {};
  if (!body.subject || !body.description) {
    return res.status(400).json({ message: "subject and description are required." });
  }
  const created = await createComplaint({
    customerUserId: Number(req.user?.userId || 0),
    customerName: String(req.user?.name || req.user?.email || "Client"),
    customerEmail: String(req.user?.email || ""),
    relatedType: body.relatedType || "GENERAL",
    relatedRef: String(body.relatedRef || ""),
    subject: String(body.subject),
    description: String(body.description),
  });
  return res.status(201).json({ data: created });
});

// --- Marketing & Communications ---
v1MasterApiRouter.get("/placements", async (req: Request, res: Response) => {
  const placement = req.query.placement ? String(req.query.placement) : undefined;
  return res.json({ data: await listAds(placement, true) });
});

v1MasterApiRouter.post("/admin/advertisements", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const body = req.body || {};
    if (!String(body.title || body.name || "").trim()) {
      return res.status(400).json({ message: "Advertisement title or name is required." });
    }
    return res.status(201).json({ data: await createAd(body) });
  } catch (err) {
    return res.status(400).json({ message: safeErr(err, true) });
  }
});

v1MasterApiRouter.post("/admin/campaigns", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const body = req.body || {};
    if (!String(body.name || body.title || "").trim()) {
      return res.status(400).json({ message: "Campaign name or title is required." });
    }
    return res.status(201).json({ data: await createCampaign(body) });
  } catch (err) {
    return res.status(400).json({ message: safeErr(err, true) });
  }
});

v1MasterApiRouter.get("/me/notifications", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    return res.json({ data: await listNotifications(isAdmin(req) ? undefined : req.user?.userId) });
  } catch (err) {
    return res.status(500).json({ message: safeErr(err) });
  }
});

v1MasterApiRouter.get("/admin/templates", requireAdminOrStaff, async (_req: AuthRequest, res: Response) => {
  return res.json({ data: await listNotificationTemplates() });
});

v1MasterApiRouter.post("/admin/templates", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  const saved = await upsertNotificationTemplate(req.body || {});
  return res.status(201).json({ data: saved });
});

// --- Governance & Reporting ---
v1MasterApiRouter.get("/admin/audit-events", requireAdminOrStaff, async (_req: AuthRequest, res: Response) => {
  const logs = await listAuditLogs({ limit: 100 });
  return res.json({ data: logs });
});

v1MasterApiRouter.get("/admin/reports", requireAdminOrStaff, async (_req: AuthRequest, res: Response) => {
  const [bi, pilot] = await Promise.all([
    computeBusinessReportingSummary(),
    getPilotMetricsSummary(),
  ]);
  return res.json({ data: { businessIntelligence: bi, pilotCohort20: pilot.metrics } });
});
