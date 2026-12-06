import express, { type Request, type Response } from "express";
import {
  validateCheckoutPayload,
  mergeGuestCartIntoUserCart,
  computeInstallmentPlans,
  buildOrderMilestoneSchedule,
} from "../../shared/commercePlatformHelpers.ts";
import {
  listSavedCarts,
  saveCartRecord,
  deleteSavedCart,
  listPromotions,
  createPromotion,
  updatePromotion,
  deletePromotion,
  listCoupons,
  createCoupon,
  updateCoupon,
  recordCouponRedemption,
  listNegotiatedOffers,
  createNegotiatedOffer,
  decideNegotiatedOffer,
  listAuctions,
  getAuctionById,
  placeAuctionBidAction,
  reviewAuctionWinnerAction,
  listAds,
  createAd,
  updateAd,
  deleteAd,
  recordAdInteraction,
  listPopups,
  createPopup,
  updatePopup,
  deletePopup,
  recordPopupInteraction,
  listCampaigns,
  getCampaignBySlug,
  createCampaign,
  updateCampaign,
  listContentGuides,
  getContentGuideBySlug,
  upsertContentGuide,
  listEnterpriseOrders,
  getEnterpriseOrderById,
  createEnterpriseOrder,
  updateEnterpriseOrderStatus,
  addOrderDocument,
  addOrderNote,
  initiatePaymentTransaction,
  processPaymentGatewayWebhook,
  listBankTransfers,
  submitBankTransferSlip,
  reviewBankTransfer,
  listInvoices,
  getInvoiceById,
  generateInvoiceForOrder,
  listRefundRequests,
  createRefundRequest,
  reviewRefundRequest,
  listFinancialLedger,
  appendFinancialLedgerEntry,
  getFinancialReconciliationReport,
} from "../db/advancedCommerceRepositories.ts";
import { requireAuth, requireAdminOrStaff, type AuthRequest } from "../middleware/auth.ts";

export const v1CommerceRouter = express.Router();

// ============================================================================
// PHASE 041 & 042: CARTS & CHECKOUT
// ============================================================================
v1CommerceRouter.get("/cart/saved", async (req: Request, res: Response) => {
  try {
    const userId = req.query.userId ? Number(req.query.userId) : undefined;
    const carts = await listSavedCarts(userId);
    return res.json({ data: carts });
  } catch (err) {
    return res.status(500).json({ message: (err as Error).message });
  }
});

v1CommerceRouter.post("/cart/save", async (req: Request, res: Response) => {
  try {
    const { userId, sessionId, title, items } = req.body;
    if (!items || !Array.isArray(items)) {
      return res.status(400).json({ message: "Cart items array is required." });
    }
    const saved = await saveCartRecord({ userId, sessionId, title, items });
    return res.status(201).json({ message: "Cart saved successfully", data: saved });
  } catch (err) {
    return res.status(500).json({ message: (err as Error).message });
  }
});

v1CommerceRouter.delete("/cart/saved/:id", async (req: Request, res: Response) => {
  try {
    const ok = await deleteSavedCart(req.params.id);
    if (!ok) return res.status(404).json({ message: "Saved cart not found" });
    return res.json({ message: "Saved cart removed" });
  } catch (err) {
    return res.status(500).json({ message: (err as Error).message });
  }
});

v1CommerceRouter.post("/cart/merge", (req: Request, res: Response) => {
  try {
    const { guestItems, userItems } = req.body;
    const merged = mergeGuestCartIntoUserCart(guestItems || [], userItems || []);
    return res.json({ data: merged });
  } catch (err) {
    return res.status(500).json({ message: (err as Error).message });
  }
});

v1CommerceRouter.post("/checkout/validate", async (req: Request, res: Response) => {
  try {
    const coupons = await listCoupons();
    const promotions = await listPromotions(true);
    const result = validateCheckoutPayload(req.body, coupons, promotions);
    return res.json({ data: result });
  } catch (err) {
    return res.status(500).json({ message: (err as Error).message });
  }
});

// ============================================================================
// PHASE 043 & 044: PROMOTIONS & COUPONS
// ============================================================================
v1CommerceRouter.get("/promotions", async (req: Request, res: Response) => {
  try {
    const activeOnly = req.query.activeOnly === "true";
    const promos = await listPromotions(activeOnly);
    return res.json({ data: promos });
  } catch (err) {
    return res.status(500).json({ message: (err as Error).message });
  }
});

v1CommerceRouter.post("/promotions", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const promo = await createPromotion(req.body);
    return res.status(201).json({ message: "Promotion created", data: promo });
  } catch (err) {
    return res.status(500).json({ message: (err as Error).message });
  }
});

v1CommerceRouter.patch("/promotions/:id", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const updated = await updatePromotion(req.params.id, req.body);
    if (!updated) return res.status(404).json({ message: "Promotion not found" });
    return res.json({ message: "Promotion updated", data: updated });
  } catch (err) {
    return res.status(500).json({ message: (err as Error).message });
  }
});

v1CommerceRouter.delete("/promotions/:id", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const ok = await deletePromotion(req.params.id);
    if (!ok) return res.status(404).json({ message: "Promotion not found" });
    return res.json({ message: "Promotion deleted" });
  } catch (err) {
    return res.status(500).json({ message: (err as Error).message });
  }
});

v1CommerceRouter.get("/coupons", async (_req: Request, res: Response) => {
  try {
    const coupons = await listCoupons();
    return res.json({ data: coupons });
  } catch (err) {
    return res.status(500).json({ message: (err as Error).message });
  }
});

v1CommerceRouter.post("/coupons", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const coupon = await createCoupon(req.body);
    return res.status(201).json({ message: "Coupon created", data: coupon });
  } catch (err) {
    return res.status(500).json({ message: (err as Error).message });
  }
});

v1CommerceRouter.patch("/coupons/:code", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const updated = await updateCoupon(req.params.code, req.body);
    if (!updated) return res.status(404).json({ message: "Coupon not found" });
    return res.json({ message: "Coupon updated", data: updated });
  } catch (err) {
    return res.status(500).json({ message: (err as Error).message });
  }
});

v1CommerceRouter.post("/coupons/:code/redeem", async (req: Request, res: Response) => {
  try {
    const { userId, orderNumber, discountAmount } = req.body;
    const ok = await recordCouponRedemption(
      req.params.code,
      userId ? Number(userId) : 1,
      orderNumber || `ORD-${Date.now()}`,
      Number(discountAmount || 0)
    );
    if (!ok) return res.status(400).json({ message: "Coupon cannot be redeemed (limit reached or expired)" });
    return res.json({ message: "Coupon redeemed successfully", data: ok });
  } catch (err) {
    return res.status(500).json({ message: (err as Error).message });
  }
});

// ============================================================================
// PHASE 045: NEGOTIATED OFFERS
// ============================================================================
v1CommerceRouter.get("/offers", async (req: Request, res: Response) => {
  try {
    const userId = req.query.userId ? Number(req.query.userId) : undefined;
    const offers = await listNegotiatedOffers(userId);
    return res.json({ data: offers });
  } catch (err) {
    return res.status(500).json({ message: (err as Error).message });
  }
});

v1CommerceRouter.post("/offers", async (req: Request, res: Response) => {
  try {
    const offer = await createNegotiatedOffer(req.body);
    return res.status(201).json({ message: "Offer submitted for architectural review", data: offer });
  } catch (err) {
    return res.status(500).json({ message: (err as Error).message });
  }
});

v1CommerceRouter.patch("/offers/:id/decide", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const decided = await decideNegotiatedOffer(req.params.id, {
      ...req.body,
      adminUserId: req.user?.userId,
    });
    if (!decided) return res.status(404).json({ message: "Offer not found" });
    return res.json({ message: `Offer marked as ${decided.status}`, data: decided });
  } catch (err) {
    return res.status(500).json({ message: (err as Error).message });
  }
});

// ============================================================================
// PHASE 046: CONTROLLED BIDDING & AUCTIONS
// ============================================================================
v1CommerceRouter.get("/auctions", async (req: Request, res: Response) => {
  try {
    const status = req.query.status as string | undefined;
    const items = await listAuctions(status);
    return res.json({ data: items });
  } catch (err) {
    return res.status(500).json({ message: (err as Error).message });
  }
});

v1CommerceRouter.get("/auctions/:id", async (req: Request, res: Response) => {
  try {
    const item = await getAuctionById(req.params.id);
    if (!item) return res.status(404).json({ message: "Auction item not found" });
    return res.json({ data: item });
  } catch (err) {
    return res.status(500).json({ message: (err as Error).message });
  }
});

v1CommerceRouter.post("/auctions/:id/bid", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const amount = Number(req.body.bidAmount);
    const bidderName = req.user?.email || "Verified Bidder";
    const userId = req.user?.userId || 1;
    const result = await placeAuctionBidAction(req.params.id, userId, bidderName, amount);
    if (!result.success) {
      return res.status(400).json({ message: result.error });
    }
    return res.json({ message: "Bid accepted as current leading bid!", data: result.auction });
  } catch (err) {
    return res.status(500).json({ message: (err as Error).message });
  }
});

v1CommerceRouter.post("/auctions/:id/review", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const { approved, notes } = req.body;
    const result = await reviewAuctionWinnerAction(req.params.id, Boolean(approved), notes);
    if (!result) return res.status(404).json({ message: "Auction not found" });
    return res.json({ message: "Auction winner status updated", data: result });
  } catch (err) {
    return res.status(500).json({ message: (err as Error).message });
  }
});

// ============================================================================
// PHASE 047: ADVERTISEMENTS
// ============================================================================
v1CommerceRouter.get("/ads", async (req: Request, res: Response) => {
  try {
    const placement = req.query.placement as string | undefined;
    const activeOnly = req.query.activeOnly === "true";
    const ads = await listAds(placement, activeOnly);
    return res.json({ data: ads });
  } catch (err) {
    return res.status(500).json({ message: (err as Error).message });
  }
});

v1CommerceRouter.post("/ads", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const ad = await createAd(req.body);
    return res.status(201).json({ message: "Advertisement created", data: ad });
  } catch (err) {
    return res.status(500).json({ message: (err as Error).message });
  }
});

v1CommerceRouter.patch("/ads/:id", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const ad = await updateAd(req.params.id, req.body);
    if (!ad) return res.status(404).json({ message: "Ad not found" });
    return res.json({ message: "Ad updated", data: ad });
  } catch (err) {
    return res.status(500).json({ message: (err as Error).message });
  }
});

v1CommerceRouter.delete("/ads/:id", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const ok = await deleteAd(req.params.id);
    if (!ok) return res.status(404).json({ message: "Ad not found" });
    return res.json({ message: "Ad deleted" });
  } catch (err) {
    return res.status(500).json({ message: (err as Error).message });
  }
});

v1CommerceRouter.post("/ads/:id/event", async (req: Request, res: Response) => {
  try {
    const eventType = req.body.eventType as "impression" | "click" | "conversion";
    await recordAdInteraction(req.params.id, eventType || "impression");
    return res.json({ status: "ok" });
  } catch (err) {
    return res.status(500).json({ message: (err as Error).message });
  }
});

// ============================================================================
// PHASE 048: INTERACTIVE POPUPS (CHECKOUT SUPPRESSION RULE)
// ============================================================================
v1CommerceRouter.get("/popups", async (req: Request, res: Response) => {
  try {
    const activeOnly = req.query.activeOnly !== "false";
    const popups = await listPopups(activeOnly);
    return res.json({ data: popups });
  } catch (err) {
    return res.status(500).json({ message: (err as Error).message });
  }
});

v1CommerceRouter.post("/popups", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const popup = await createPopup(req.body);
    return res.status(201).json({ message: "Popup created with checkout suppression active", data: popup });
  } catch (err) {
    return res.status(500).json({ message: (err as Error).message });
  }
});

v1CommerceRouter.patch("/popups/:id", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const popup = await updatePopup(req.params.id, req.body);
    if (!popup) return res.status(404).json({ message: "Popup not found" });
    return res.json({ message: "Popup updated", data: popup });
  } catch (err) {
    return res.status(500).json({ message: (err as Error).message });
  }
});

v1CommerceRouter.delete("/popups/:id", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const ok = await deletePopup(req.params.id);
    if (!ok) return res.status(404).json({ message: "Popup not found" });
    return res.json({ message: "Popup deleted" });
  } catch (err) {
    return res.status(500).json({ message: (err as Error).message });
  }
});

v1CommerceRouter.post("/popups/:id/event", async (req: Request, res: Response) => {
  try {
    const eventType = req.body.eventType as "impression" | "dismiss" | "click";
    await recordPopupInteraction(req.params.id, eventType || "impression");
    return res.json({ status: "ok" });
  } catch (err) {
    return res.status(500).json({ message: (err as Error).message });
  }
});

// ============================================================================
// PHASE 049 & 050: CAMPAIGNS, GUIDES & SITEMAP
// ============================================================================
v1CommerceRouter.get("/campaigns", async (_req: Request, res: Response) => {
  try {
    const campaigns = await listCampaigns();
    return res.json({ data: campaigns });
  } catch (err) {
    return res.status(500).json({ message: (err as Error).message });
  }
});

v1CommerceRouter.get("/campaigns/:slug", async (req: Request, res: Response) => {
  try {
    const campaign = await getCampaignBySlug(req.params.slug);
    if (!campaign) return res.status(404).json({ message: "Campaign not found" });
    return res.json({ data: campaign });
  } catch (err) {
    return res.status(500).json({ message: (err as Error).message });
  }
});

v1CommerceRouter.post("/campaigns", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const camp = await createCampaign(req.body);
    return res.status(201).json({ message: "Campaign launched", data: camp });
  } catch (err) {
    return res.status(500).json({ message: (err as Error).message });
  }
});

v1CommerceRouter.patch("/campaigns/:id", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const camp = await updateCampaign(req.params.id, req.body);
    if (!camp) return res.status(404).json({ message: "Campaign not found" });
    return res.json({ message: "Campaign updated", data: camp });
  } catch (err) {
    return res.status(500).json({ message: (err as Error).message });
  }
});

v1CommerceRouter.get("/guides", async (req: Request, res: Response) => {
  try {
    const type = req.query.type as string | undefined;
    const guides = await listContentGuides(type);
    return res.json({ data: guides });
  } catch (err) {
    return res.status(500).json({ message: (err as Error).message });
  }
});

v1CommerceRouter.get("/guides/:slug", async (req: Request, res: Response) => {
  try {
    const guide = await getContentGuideBySlug(req.params.slug);
    if (!guide) return res.status(404).json({ message: "Guide not found" });
    return res.json({ data: guide });
  } catch (err) {
    return res.status(500).json({ message: (err as Error).message });
  }
});

v1CommerceRouter.post("/guides", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const guide = await upsertContentGuide(req.body);
    return res.json({ message: "Content guide saved", data: guide });
  } catch (err) {
    return res.status(500).json({ message: (err as Error).message });
  }
});

v1CommerceRouter.get("/sitemap", async (_req: Request, res: Response) => {
  try {
    const guides = await listContentGuides();
    const campaigns = await listCampaigns();
    const staticRoutes = [
      "/",
      "/About",
      "/Products",
      "/Projects",
      "/Blogs",
      "/News",
      "/Resources",
      "/Contact",
      "/OrderCart",
    ];

    const urls = [
      ...staticRoutes.map((r) => ({ loc: `https://www.innovistafabriconix.lk#${r}`, priority: 1.0, changefreq: "weekly" })),
      ...campaigns.map((c) => ({ loc: `https://www.innovistafabriconix.lk#/campaign/${c.slug}`, priority: 0.8, changefreq: "daily" })),
      ...guides.map((g) => ({ loc: `https://www.innovistafabriconix.lk#/guides/${g.slug}`, priority: 0.85, changefreq: "monthly" })),
    ];

    return res.json({ data: urls, generatedAt: new Date().toISOString() });
  } catch (err) {
    return res.status(500).json({ message: (err as Error).message });
  }
});

// ============================================================================
// PHASE 051: ENTERPRISE ORDERS
// ============================================================================
v1CommerceRouter.get("/orders", async (req: Request, res: Response) => {
  try {
    const customerUserId = req.query.customerUserId ? Number(req.query.customerUserId) : undefined;
    const status = req.query.status as string | undefined;
    const orderType = req.query.orderType as string | undefined;
    const orders = await listEnterpriseOrders({ customerUserId, status, orderType });
    return res.json({ data: orders });
  } catch (err) {
    return res.status(500).json({ message: (err as Error).message });
  }
});

v1CommerceRouter.get("/orders/:id", async (req: Request, res: Response) => {
  try {
    const order = await getEnterpriseOrderById(req.params.id);
    if (!order) return res.status(404).json({ message: "Order not found" });
    return res.json({ data: order });
  } catch (err) {
    return res.status(500).json({ message: (err as Error).message });
  }
});

v1CommerceRouter.post("/orders", async (req: Request, res: Response) => {
  try {
    const order = await createEnterpriseOrder(req.body);
    return res.status(201).json({ message: "Enterprise Order Placed", data: order });
  } catch (err) {
    return res.status(500).json({ message: (err as Error).message });
  }
});

v1CommerceRouter.patch("/orders/:id/status", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const orderId = Number(req.params.id);
    const { status, description } = req.body;
    const actor = req.user?.email || "Admin";
    const updated = await updateEnterpriseOrderStatus(orderId, status, actor, description || `Status updated to ${status}`);
    if (!updated) return res.status(404).json({ message: "Order not found" });
    return res.json({ message: `Order status set to ${status}`, data: updated });
  } catch (err) {
    return res.status(500).json({ message: (err as Error).message });
  }
});

v1CommerceRouter.post("/orders/:id/documents", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const orderId = Number(req.params.id);
    const updated = await addOrderDocument(orderId, req.body);
    if (!updated) return res.status(404).json({ message: "Order not found" });
    return res.json({ message: "Document attached to order", data: updated });
  } catch (err) {
    return res.status(500).json({ message: (err as Error).message });
  }
});

v1CommerceRouter.post("/orders/:id/notes", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const orderId = Number(req.params.id);
    const authorName = req.user?.email || "Staff Member";
    const authorRole = req.user?.role || "staff";
    const updated = await addOrderNote(orderId, {
      authorName,
      authorRole,
      text: req.body.text,
      isCustomerVisible: Boolean(req.body.isCustomerVisible),
    });
    if (!updated) return res.status(404).json({ message: "Order not found" });
    return res.json({ message: "Note added to order timeline", data: updated });
  } catch (err) {
    return res.status(500).json({ message: (err as Error).message });
  }
});

// ============================================================================
// PHASE 052 & 053: PAYMENT ABSTRACTION & SECURE CALLBACKS
// ============================================================================
v1CommerceRouter.post("/payments/initiate", async (req: Request, res: Response) => {
  try {
    const response = await initiatePaymentTransaction(req.body);
    return res.json({ data: response });
  } catch (err) {
    return res.status(500).json({ message: (err as Error).message });
  }
});

v1CommerceRouter.post("/payments/callback", async (req: Request, res: Response) => {
  try {
    const { provider, eventId, transactionReference, orderNumber, amount, signature, status } = req.body;
    if (!provider || !eventId || !transactionReference) {
      return res.status(400).json({ message: "Missing required callback metadata." });
    }
    const result = await processPaymentGatewayWebhook(provider, {
      eventId,
      transactionReference,
      orderNumber,
      amount: Number(amount),
      signature,
      status,
    });
    return res.json({ data: result });
  } catch (err) {
    return res.status(500).json({ message: (err as Error).message });
  }
});

// ============================================================================
// PHASE 054: BANK TRANSFERS
// ============================================================================
v1CommerceRouter.get("/bank-transfers", async (req: Request, res: Response) => {
  try {
    const status = req.query.status as string | undefined;
    const transfers = await listBankTransfers(status);
    return res.json({ data: transfers });
  } catch (err) {
    return res.status(500).json({ message: (err as Error).message });
  }
});

v1CommerceRouter.post("/bank-transfers", async (req: Request, res: Response) => {
  try {
    const transfer = await submitBankTransferSlip(req.body);
    return res.status(201).json({ message: "Bank transfer slip submitted for finance verification", data: transfer });
  } catch (err) {
    return res.status(500).json({ message: (err as Error).message });
  }
});

v1CommerceRouter.patch("/bank-transfers/:id/review", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const transfer = await reviewBankTransfer(req.params.id, {
      status: req.body.status,
      notes: req.body.notes || "Reviewed by Finance Department",
      verifiedByUserId: req.user?.userId || 1,
    });
    if (!transfer) return res.status(404).json({ message: "Transfer not found" });
    return res.json({ message: `Bank transfer marked as ${transfer.status}`, data: transfer });
  } catch (err) {
    return res.status(500).json({ message: (err as Error).message });
  }
});

// ============================================================================
// PHASE 056 & 057: INSTALLMENTS & MILESTONE SCHEDULES
// ============================================================================
v1CommerceRouter.get("/installments/calculate", (req: Request, res: Response) => {
  try {
    const amount = Number(req.query.amount || 0);
    const plans = computeInstallmentPlans(amount);
    return res.json({ data: plans });
  } catch (err) {
    return res.status(500).json({ message: (err as Error).message });
  }
});

v1CommerceRouter.get("/orders/:id/milestones", async (req: Request, res: Response) => {
  try {
    const order = await getEnterpriseOrderById(req.params.id);
    if (!order) return res.status(404).json({ message: "Order not found" });
    const depositPercent = order.financials.depositPercent || 30;
    const schedule = buildOrderMilestoneSchedule(order.financials.totalOrderAmount, depositPercent);
    return res.json({ data: schedule });
  } catch (err) {
    return res.status(500).json({ message: (err as Error).message });
  }
});

// ============================================================================
// PHASE 058: INVOICES & REVISION VERSIONS
// ============================================================================
v1CommerceRouter.get("/invoices", async (req: Request, res: Response) => {
  try {
    const orderId = req.query.orderId ? Number(req.query.orderId) : undefined;
    const invoices = await listInvoices(orderId);
    return res.json({ data: invoices });
  } catch (err) {
    return res.status(500).json({ message: (err as Error).message });
  }
});

v1CommerceRouter.get("/invoices/:id", async (req: Request, res: Response) => {
  try {
    const invoice = await getInvoiceById(req.params.id);
    if (!invoice) return res.status(404).json({ message: "Invoice not found" });
    return res.json({ data: invoice });
  } catch (err) {
    return res.status(500).json({ message: (err as Error).message });
  }
});

v1CommerceRouter.post("/invoices/generate", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const { orderId, invoiceType, revisionReason } = req.body;
    const author = req.user?.email || "Finance Officer";
    const invoice = await generateInvoiceForOrder(Number(orderId), invoiceType || "COMMERCIAL", author, revisionReason);
    return res.status(201).json({ message: `${invoiceType} generated (v${invoice.version})`, data: invoice });
  } catch (err) {
    return res.status(500).json({ message: (err as Error).message });
  }
});

// ============================================================================
// PHASE 059: REFUNDS & CANCELLATIONS
// ============================================================================
v1CommerceRouter.get("/refunds", async (req: Request, res: Response) => {
  try {
    const customerUserId = req.query.customerUserId ? Number(req.query.customerUserId) : undefined;
    const refunds = await listRefundRequests(customerUserId);
    return res.json({ data: refunds });
  } catch (err) {
    return res.status(500).json({ message: (err as Error).message });
  }
});

v1CommerceRouter.post("/refunds", async (req: Request, res: Response) => {
  try {
    const refund = await createRefundRequest(req.body);
    return res.status(201).json({ message: "Refund request submitted for finance audit", data: refund });
  } catch (err) {
    return res.status(500).json({ message: (err as Error).message });
  }
});

v1CommerceRouter.patch("/refunds/:id/review", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const { status, approvedAmount, restockingFeeDeduction, reviewNotes } = req.body;
    const adminUserId = req.user?.userId || 1;
    const updated = await reviewRefundRequest(req.params.id, {
      status,
      approvedAmount: Number(approvedAmount),
      restockingFeeDeduction: Number(restockingFeeDeduction || 0),
      reviewNotes,
      adminUserId,
    });
    if (!updated) return res.status(404).json({ message: "Refund request not found" });
    return res.json({ message: `Refund request marked as ${status}`, data: updated });
  } catch (err) {
    return res.status(500).json({ message: (err as Error).message });
  }
});

// ============================================================================
// PHASE 060: FINANCIAL CONTROLS & RECONCILIATION LEDGER
// ============================================================================
v1CommerceRouter.get("/finance/ledger", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const entryType = req.query.entryType as string | undefined;
    const orderNumber = req.query.orderNumber as string | undefined;
    const entries = await listFinancialLedger({ entryType, orderNumber });
    return res.json({ data: entries });
  } catch (err) {
    return res.status(500).json({ message: (err as Error).message });
  }
});

v1CommerceRouter.post("/finance/ledger", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const entry = await appendFinancialLedgerEntry({
      ...req.body,
      authorizedBy: req.user?.email || "finance_director",
    });
    return res.status(201).json({ message: "Append-only ledger entry recorded", data: entry });
  } catch (err) {
    return res.status(500).json({ message: (err as Error).message });
  }
});

v1CommerceRouter.get("/finance/reconciliation", requireAdminOrStaff, async (_req: AuthRequest, res: Response) => {
  try {
    const summary = await getFinancialReconciliationReport();
    return res.json({ data: summary });
  } catch (err) {
    return res.status(500).json({ message: (err as Error).message });
  }
});
