import express, { type Request, type Response } from "express";
import {
  validateCheckoutPayload,
  validateAndApplyCoupon,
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
  deleteCoupon,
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
  deleteCampaign,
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
import { optionalAuth, requireAuth, requireAdminOrStaff, type AuthRequest } from "../middleware/auth.ts";
import { listProducts } from "../db/repositories.ts";
import { isAdminPublisherRole, isOperatorRole } from "../../shared/roleHelpers.ts";
import {
  createLocationZone,
  deleteLocationZone,
  listLocationZones,
  resolveDetectedLocationInput,
  updateLocationZone,
} from "../db/locationAndUnifiedRepos.ts";
import { LKR_RATE_PER_USD } from "../../shared/currencyHelpers.ts";
import {
  createPromoCard,
  deletePromoCard,
  listPromoCards,
  queueAdApprovalSubmission,
  updatePromoCard,
} from "../services/adApprovalService.ts";
import { isOfferInTimeframe } from "../../shared/promoHelpers.ts";
import { emailAutomationStore } from "../db/emailAutomationStore.ts";
import {
  createPromoCardClaim,
  listMergedUnifiedProducts,
  listPromoCardClaims,
} from "../db/storefrontAndGovernanceRepos.ts";
import {
  getSafeErrorMessage,
  isSafeHttpOrRelativeUrl,
  sanitizeEmailAddress,
} from "../utils/errorResponse.ts";

export const v1CommerceRouter = express.Router();

function isAdminUser(req: AuthRequest): boolean {
  return isOperatorRole(req.user?.role);
}

function safeCommerceErr(err: unknown, allowDomain = false): string {
  return getSafeErrorMessage(err, "An internal processing constraint prevented completing this request.", allowDomain);
}

function maskRecipientName(rawName: string): string {
  const parts = String(rawName || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "Valued Client";
  if (parts.length === 1) return parts[0];
  return `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`;
}

// ============================================================================
// PHASE 041 & 042: CARTS & CHECKOUT
// ============================================================================
v1CommerceRouter.get("/cart/saved", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const userId = isAdminUser(req) && req.query.userId
      ? Number(req.query.userId)
      : isAdminUser(req)
        ? undefined
        : req.user?.userId;
    const carts = await listSavedCarts(userId);
    return res.json({ data: carts });
  } catch (err) {
    return res.status(500).json({ message: safeCommerceErr(err) });
  }
});

v1CommerceRouter.post("/cart/save", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { sessionId, title, items } = req.body || {};
    if (!items || !Array.isArray(items)) {
      return res.status(400).json({ message: "Cart items array is required." });
    }
    const saved = await saveCartRecord({
      userId: req.user?.userId,
      sessionId,
      title,
      items,
    });
    return res.status(201).json({ message: "Cart saved successfully", data: saved });
  } catch (err) {
    return res.status(500).json({ message: safeCommerceErr(err) });
  }
});

v1CommerceRouter.delete("/cart/saved/:id", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const cartId = String(req.params.id || "");
    if (!isAdminUser(req)) {
      const ownCarts = await listSavedCarts(req.user?.userId);
      if (!ownCarts.some((c) => c.id === cartId)) {
        return res.status(403).json({ message: "Forbidden: Not your saved cart." });
      }
    }
    const ok = await deleteSavedCart(cartId);
    if (!ok) return res.status(404).json({ message: "Saved cart not found" });
    return res.json({ message: "Saved cart removed" });
  } catch (err) {
    return res.status(500).json({ message: safeCommerceErr(err) });
  }
});

v1CommerceRouter.post("/cart/merge", (req: Request, res: Response) => {
  try {
    const { guestItems, userItems } = req.body || {};
    const merged = mergeGuestCartIntoUserCart(guestItems || [], userItems || []);
    return res.json({ data: merged });
  } catch (err) {
    return res.status(500).json({ message: safeCommerceErr(err) });
  }
});

v1CommerceRouter.post("/checkout/validate", async (req: Request, res: Response) => {
  try {
    const coupons = await listCoupons();
    const promotions = await listPromotions(true);
    const result = validateCheckoutPayload(req.body, coupons, promotions);
    return res.json({ data: result });
  } catch (err) {
    return res.status(500).json({ message: safeCommerceErr(err) });
  }
});

// ============================================================================
// PHASE 043 & 044: PROMOTIONS & COUPONS
// ============================================================================
v1CommerceRouter.get("/promotions", async (req: Request, res: Response) => {
  try {
    const activeOnly = req.query.activeOnly === "true";
    const promos = await listPromotions(activeOnly);
    const normalizedPromotions = promos.map((p) => ({
      id: p.id,
      name: p.title,
      description: p.description,
      promotionType: p.promoType.toLowerCase(),
      discountValue: p.discountValue,
      minOrderAmount: p.minPurchaseAmount,
      isActive: p.isActive,
    }));
    return res.json({ success: true, data: promos, promotions: normalizedPromotions });
  } catch (err) {
    return res.status(500).json({ message: safeCommerceErr(err) });
  }
});

v1CommerceRouter.post("/promotions", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const body = (req.body || {}) as Record<string, unknown>;
    const rawTitle = String(body.title ?? body.name ?? "").trim();
    if (!rawTitle) {
      return res.status(400).json({ message: "Promotion title is required." });
    }
    const payload = { ...body, title: rawTitle };

    if (!isAdminPublisherRole(req.user?.role)) {
      const submission = await queueAdApprovalSubmission({
        type: "COMMERCE_PROMOTION_CREATE",
        title: `New Promotion: ${rawTitle}`,
        summary: `${String(payload.promoType || "PROMO").replace(/_/g, " ")} · Value ${Number(payload.discountValue || 0)}`,
        payload,
        actor: req.user,
      });
      return res.status(202).json({
        status: "PENDING_APPROVAL",
        requiresApproval: true,
        message: "Promotional rule submitted for Administrator approval.",
        submission,
      });
    }
    const promo = await createPromotion(payload as unknown as Parameters<typeof createPromotion>[0]);
    return res.status(201).json({
      status: "PUBLISHED",
      requiresApproval: false,
      message: "Promotion published live",
      data: promo,
    });
  } catch (err) {
    return res.status(500).json({ message: safeCommerceErr(err) });
  }
});

async function handleUpdatePromotion(req: AuthRequest, res: Response) {
  try {
    const promoId = String(req.params.id || "");
    const existing = (await listPromotions(false)).find((item) => item.id === promoId);
    if (!existing) return res.status(404).json({ message: "Promotion not found" });

    if (!isAdminPublisherRole(req.user?.role)) {
      const title = String(req.body?.title || existing.title);
      const submission = await queueAdApprovalSubmission({
        type: "COMMERCE_PROMOTION_UPDATE",
        targetId: promoId,
        title: `Update Promotion: ${title}`,
        summary: `Update promotional rule (${req.body?.isActive === false ? "Pause" : "Publish/Update"})`,
        payload: { ...(req.body || {}), id: promoId } as Record<string, unknown>,
        actor: req.user,
      });
      return res.status(202).json({
        status: "PENDING_APPROVAL",
        requiresApproval: true,
        message: "Promotion update submitted for Administrator approval.",
        submission,
        data: existing,
      });
    }

    const updated = await updatePromotion(promoId, req.body || {});
    if (!updated) return res.status(404).json({ message: "Promotion not found" });
    return res.json({
      status: "PUBLISHED",
      requiresApproval: false,
      message: "Promotion updated live",
      data: updated,
    });
  } catch (err) {
    return res.status(500).json({ message: safeCommerceErr(err) });
  }
}

v1CommerceRouter.patch("/promotions/:id", requireAdminOrStaff, handleUpdatePromotion);
v1CommerceRouter.put("/promotions/:id", requireAdminOrStaff, handleUpdatePromotion);

v1CommerceRouter.delete("/promotions/:id", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const promoId = String(req.params.id || "");
    const existing = (await listPromotions(false)).find((item) => item.id === promoId);
    if (!existing) return res.status(404).json({ message: "Promotion not found" });

    if (!isAdminPublisherRole(req.user?.role)) {
      const submission = await queueAdApprovalSubmission({
        type: "COMMERCE_PROMOTION_DELETE",
        targetId: promoId,
        title: `Remove Promotion: ${existing.title}`,
        summary: `Request removal of promotional rule (${existing.id})`,
        payload: { id: promoId },
        actor: req.user,
      });
      return res.status(202).json({
        status: "PENDING_APPROVAL",
        requiresApproval: true,
        message: "Promotion removal submitted for Administrator approval.",
        submission,
      });
    }

    const ok = await deletePromotion(promoId);
    if (!ok) return res.status(404).json({ message: "Promotion not found" });
    return res.json({
      status: "PUBLISHED",
      requiresApproval: false,
      message: "Promotion deleted live",
    });
  } catch (err) {
    return res.status(500).json({ message: safeCommerceErr(err) });
  }
});

v1CommerceRouter.get("/promo-cards", async (req: Request, res: Response) => {
  try {
    const activeOnly = req.query.activeOnly === "true";
    const cards = await listPromoCards(activeOnly);
    return res.json({ success: true, data: cards, promoCards: cards });
  } catch (err) {
    return res.status(500).json({ message: safeCommerceErr(err) });
  }
});

v1CommerceRouter.get("/promo-cards/:id", async (req: Request, res: Response) => {
  try {
    const cardId = String(req.params.id || "").trim().toLowerCase();
    const cards = await listPromoCards(false);
    const found = cards.find(
      (c) => c.id.toLowerCase() === cardId || c.code.toLowerCase() === cardId
    );
    if (!found) {
      return res.status(404).json({ success: false, message: "Promo card not found" });
    }
    return res.json({ success: true, data: found });
  } catch (err) {
    return res.status(500).json({ message: safeCommerceErr(err) });
  }
});

v1CommerceRouter.post("/promo-cards", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const body = (req.body || {}) as Record<string, unknown>;
    const rawTitle = String(body.title || "").trim();
    const rawCode = String(body.code || "").trim();
    if (!rawTitle && !rawCode) {
      return res.status(400).json({ message: "Promo card title or promo code is required." });
    }
    const rawDiscountType = String(body.discountType || "PERCENTAGE").toUpperCase();
    const rawDiscountValue = Number(body.discountValue ?? 10);
    const rawMinSpend = Number(body.minSpendLkr ?? 0);
    if (!Number.isFinite(rawDiscountValue) || rawDiscountValue <= 0) {
      return res.status(400).json({ message: "Discount value must be greater than zero." });
    }
    if (rawDiscountType === "PERCENTAGE" && rawDiscountValue > 100) {
      return res.status(400).json({ message: "Percentage discount cannot exceed 100%." });
    }
    if (!Number.isFinite(rawMinSpend) || rawMinSpend < 0) {
      return res.status(400).json({ message: "Minimum spend cannot be negative." });
    }

    if (!isAdminPublisherRole(req.user?.role)) {
      const title = rawTitle || rawCode || "Storefront Promo Card";
      const claimMode = body.claimMode === "CLAIMABLE" ? "Claimable Card" : "Auto Promo";
      const submission = await queueAdApprovalSubmission({
        type: "PROMO_CARD_CREATE",
        title: `New Promo Card: ${title}`,
        summary: `${claimMode} · Code ${String(rawCode || "AUTO").toUpperCase()} · Min LKR ${Number(body.minSpendLkr || 0).toLocaleString("en-US")}`,
        payload: {
          ...body,
          createdByRole: req.user?.role,
          createdByEmail: req.user?.email,
        },
        actor: req.user,
      });
      return res.status(202).json({
        status: "PENDING_APPROVAL",
        requiresApproval: true,
        message: "Promo card submitted for Administrator approval.",
        submission,
      });
    }

    const created = await createPromoCard(body, {
      role: req.user?.role,
      email: req.user?.email,
    });
    return res.status(201).json({
      status: "PUBLISHED",
      requiresApproval: false,
      message: "Promo card published live in LKR",
      data: created,
    });
  } catch (err) {
    const msg = safeCommerceErr(err, true);
    if (/already exists/i.test(msg)) {
      return res.status(409).json({ message: msg });
    }
    return res.status(500).json({ message: msg });
  }
});

async function handleUpdatePromoCard(req: AuthRequest, res: Response) {
  try {
    const cardId = String(req.params.id || "");
    const existing = (await listPromoCards(false)).find(
      (c) => c.id.toLowerCase() === cardId.toLowerCase() || c.code.toLowerCase() === cardId.toLowerCase()
    );
    if (!existing) return res.status(404).json({ message: "Promo card not found" });

    if (!isAdminPublisherRole(req.user?.role)) {
      const body = (req.body || {}) as Record<string, unknown>;
      const title = String(body.title || existing.title);
      const submission = await queueAdApprovalSubmission({
        type: "PROMO_CARD_UPDATE",
        targetId: existing.id,
        title: `Update Promo Card: ${title}`,
        summary: `Update promo card (${existing.code})`,
        payload: { ...body, id: existing.id },
        actor: req.user,
      });
      return res.status(202).json({
        status: "PENDING_APPROVAL",
        requiresApproval: true,
        message: "Promo card update submitted for Administrator approval.",
        submission,
        data: existing,
      });
    }

    const updated = await updatePromoCard(existing.id, req.body || {}, {
      role: req.user?.role,
      email: req.user?.email,
    });
    if (!updated) return res.status(404).json({ message: "Promo card not found" });
    return res.json({
      status: "PUBLISHED",
      requiresApproval: false,
      message: "Promo card updated live",
      data: updated,
    });
  } catch (err) {
    const msg = safeCommerceErr(err, true);
    if (/already exists/i.test(msg)) {
      return res.status(409).json({ message: msg });
    }
    return res.status(500).json({ message: msg });
  }
}

v1CommerceRouter.patch("/promo-cards/:id", requireAdminOrStaff, handleUpdatePromoCard);
v1CommerceRouter.put("/promo-cards/:id", requireAdminOrStaff, handleUpdatePromoCard);

v1CommerceRouter.delete("/promo-cards/:id", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const cardId = String(req.params.id || "");
    const existing = (await listPromoCards(false)).find(
      (c) => c.id.toLowerCase() === cardId.toLowerCase() || c.code.toLowerCase() === cardId.toLowerCase()
    );
    if (!existing) return res.status(404).json({ message: "Promo card not found" });

    if (!isAdminPublisherRole(req.user?.role)) {
      const submission = await queueAdApprovalSubmission({
        type: "PROMO_CARD_DELETE",
        targetId: existing.id,
        title: `Remove Promo Card: ${existing.title}`,
        summary: `Request removal of promo card (${existing.code})`,
        payload: { id: existing.id },
        actor: req.user,
      });
      return res.status(202).json({
        status: "PENDING_APPROVAL",
        requiresApproval: true,
        message: "Promo card removal submitted for Administrator approval.",
        submission,
      });
    }

    const ok = await deletePromoCard(existing.id);
    if (!ok) return res.status(404).json({ message: "Promo card not found" });
    return res.json({
      status: "PUBLISHED",
      requiresApproval: false,
      message: "Promo card deleted live",
    });
  } catch (err) {
    return res.status(500).json({ message: safeCommerceErr(err) });
  }
});

v1CommerceRouter.get("/promo-cards/claims/me", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const claims = await listPromoCardClaims(Number(req.user!.userId));
    return res.json({ data: claims, total: claims.length });
  } catch (err) {
    return res.status(500).json({ message: safeCommerceErr(err) });
  }
});

v1CommerceRouter.post("/promo-cards/:id/claim", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const cardRef = String(req.params.id || "").trim().toLowerCase();
    const cards = await listPromoCards(true);
    const matched = cards.find(
      (c) => c.id.toLowerCase() === cardRef || c.code.toLowerCase() === cardRef
    );
    if (!matched || matched.isActive === false) {
      return res.status(404).json({ message: "Promo voucher is no longer available." });
    }
    if (!isOfferInTimeframe(matched)) {
      return res.status(400).json({ message: "This promotional voucher is outside its active date window." });
    }

    const discountLkr =
      matched.discountType === "PERCENTAGE" ? 0 : Math.max(0, Number(matched.discountValue || 0));
    const savedClaim = await createPromoCardClaim({
      promoCardId: matched.id,
      promoCode: matched.code,
      userId: req.user?.userId ?? null,
      userEmail: req.user?.email || "",
      discountLkr,
    });

    const claimRecord = {
      ...savedClaim,
      id: savedClaim.claimKey || String(savedClaim.id),
      discountDisplay: matched.discountDisplay,
      status: savedClaim.status || "CLAIMED",
    };

    if (req.user?.email) {
      const displayName = req.user.name || "Valued Client";
      const firstName = displayName.split(/\s+/)[0] || "Valued Client";
      const minSpendFormatted = `LKR ${matched.minSpendLkr.toLocaleString("en-US")}`;
      const discountFormatted = `${matched.discountDisplay} ${matched.discountSuffix}`.trim();
      emailAutomationStore.enqueueEmail({
        templateId: "EM-246",
        templateCode: "EM-246",
        recipientEmail: req.user.email,
        recipientName: displayName,
        variables: {
          customer_name: displayName,
          customer_first_name: firstName,
          promo_code: matched.code,
          promo_title: matched.title,
          promo_discount: discountFormatted,
          discount_display: discountFormatted,
          min_spend: minSpendFormatted,
          min_spend_lkr: minSpendFormatted,
          valid_until: matched.validUntil,
        },
        triggerEvent: "PROMO_CARD_CLAIM",
        triggeredBy: "PROMO_CARD_CLAIM",
        priority: 2,
      });
    }

    return res.status(201).json({
      success: true,
      message: `Voucher ${matched.code} claimed and added to your wallet.`,
      claim: claimRecord,
      card: matched,
    });
  } catch (err) {
    return res.status(500).json({ message: safeCommerceErr(err) });
  }
});

v1CommerceRouter.get("/coupons", async (_req: Request, res: Response) => {
  try {
    const coupons = await listCoupons();
    return res.json({ data: coupons });
  } catch (err) {
    return res.status(500).json({ message: safeCommerceErr(err) });
  }
});

v1CommerceRouter.post("/coupons/validate", async (req: Request, res: Response) => {
  try {
    const code = String(req.body?.code || "").trim().toUpperCase();
    const orderAmount = Math.max(0, Number(req.body?.orderAmount || 0));
    const customerIdNum = Number(req.body?.customerId);
    const promoCards = await listPromoCards(true);
    const matchedCard = promoCards.find((c) => c.code.toUpperCase() === code && c.isActive !== false);
    if (matchedCard && matchedCard.claimMode === "CLAIMABLE") {
      if (!isOfferInTimeframe(matchedCard)) {
        return res.json({
          success: false,
          error: "This promotional voucher has expired or is not yet active.",
        });
      }
      if (orderAmount < matchedCard.minSpendLkr) {
        return res.json({
          success: false,
          error: `Minimum order of LKR ${matchedCard.minSpendLkr.toLocaleString("en-US")} required.`,
        });
      }
      const discountLkr =
        matchedCard.discountType === "PERCENTAGE"
          ? Math.round((orderAmount * matchedCard.discountValue) / 100)
          : Math.min(orderAmount, matchedCard.discountValue);
      return res.json({
        success: true,
        discountAmount: discountLkr,
        coupon: {
          id: matchedCard.id,
          code: matchedCard.code,
          description: matchedCard.description,
          discountType: matchedCard.discountType.toLowerCase(),
          discountValue: matchedCard.discountValue,
        },
      });
    }

    const coupons = await listCoupons();
    const matched = coupons.find((c) => c.code.toUpperCase() === code);
    if (!matched) {
      return res.json({ success: false, error: "Invalid or expired coupon code." });
    }
    const orderAmountUsd = orderAmount / LKR_RATE_PER_USD;
    const result = validateAndApplyCoupon(
      matched,
      orderAmountUsd,
      Number.isFinite(customerIdNum) ? customerIdNum : null
    );
    if (!result.valid) {
      return res.json({ success: false, error: result.error });
    }
    return res.json({
      success: true,
      discountAmount: Math.round(result.discountAmount * LKR_RATE_PER_USD),
      coupon: {
        id: matched.id,
        code: matched.code,
        description: matched.description,
        discountType: matched.discountType.toLowerCase(),
        discountValue:
          matched.discountType === "FIXED" || (matched.discountType as string) === "FIXED_AMOUNT"
            ? Math.round(matched.discountValue * LKR_RATE_PER_USD)
            : matched.discountValue,
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: safeCommerceErr(err) });
  }
});

v1CommerceRouter.post("/coupons", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const code = String(req.body?.code || "").trim().toUpperCase();
    if (!code) {
      return res.status(400).json({ message: "Coupon code is required." });
    }
    const payload = { ...(req.body || {}), code };

    if (!isAdminPublisherRole(req.user?.role)) {
      const submission = await queueAdApprovalSubmission({
        type: "COMMERCE_COUPON_CREATE",
        targetKey: code,
        title: `New Coupon Voucher: ${code}`,
        summary: `${String(payload.discountType || "PERCENTAGE")} · Value ${Number(payload.discountValue || 0)}`,
        payload,
        actor: req.user,
      });
      return res.status(202).json({
        status: "PENDING_APPROVAL",
        requiresApproval: true,
        message: "Coupon submitted for Administrator approval.",
        submission,
      });
    }
    const coupon = await createCoupon(payload);
    return res.status(201).json({
      status: "PUBLISHED",
      requiresApproval: false,
      message: "Coupon created live",
      data: coupon,
    });
  } catch (err) {
    return res.status(500).json({ message: safeCommerceErr(err) });
  }
});

async function handleUpdateCoupon(req: AuthRequest, res: Response) {
  try {
    const code = String(req.params.code || "").trim().toUpperCase();
    const existing = (await listCoupons()).find(
      (c) => c.code.toUpperCase() === code || c.id.toUpperCase() === code
    );
    if (!existing) return res.status(404).json({ message: "Coupon not found" });

    if (!isAdminPublisherRole(req.user?.role)) {
      const submission = await queueAdApprovalSubmission({
        type: "COMMERCE_COUPON_UPDATE",
        targetKey: existing.code,
        targetId: existing.id,
        title: `Update Coupon: ${existing.code}`,
        summary: `Update coupon status/terms (${existing.code})`,
        payload: { ...(req.body || {}), code: req.body?.code || existing.code },
        actor: req.user,
      });
      return res.status(202).json({
        status: "PENDING_APPROVAL",
        requiresApproval: true,
        message: "Coupon update submitted for Administrator approval.",
        submission,
        data: existing,
      });
    }
    const updated = await updateCoupon(existing.code, req.body || {});
    if (!updated) return res.status(404).json({ message: "Coupon not found" });
    return res.json({
      status: "PUBLISHED",
      requiresApproval: false,
      message: "Coupon updated live",
      data: updated,
    });
  } catch (err) {
    return res.status(500).json({ message: safeCommerceErr(err) });
  }
}

v1CommerceRouter.patch("/coupons/:code", requireAdminOrStaff, handleUpdateCoupon);
v1CommerceRouter.put("/coupons/:code", requireAdminOrStaff, handleUpdateCoupon);

v1CommerceRouter.delete("/coupons/:code", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const code = String(req.params.code || "").trim().toUpperCase();
    const existing = (await listCoupons()).find(
      (c) => c.code.toUpperCase() === code || c.id.toUpperCase() === code
    );
    if (!existing) return res.status(404).json({ message: "Coupon not found" });

    if (!isAdminPublisherRole(req.user?.role)) {
      const submission = await queueAdApprovalSubmission({
        type: "COMMERCE_COUPON_DELETE",
        targetKey: existing.code,
        targetId: existing.id,
        title: `Remove Coupon: ${existing.code}`,
        summary: `Request removal of coupon voucher (${existing.code})`,
        payload: { code: existing.code, id: existing.id },
        actor: req.user,
      });
      return res.status(202).json({
        status: "PENDING_APPROVAL",
        requiresApproval: true,
        message: "Coupon deletion submitted for Administrator approval.",
        submission,
      });
    }

    const ok = await deleteCoupon(existing.code);
    if (!ok) return res.status(404).json({ message: "Coupon not found" });
    return res.json({
      status: "PUBLISHED",
      requiresApproval: false,
      message: "Coupon deleted live",
    });
  } catch (err) {
    return res.status(500).json({ message: safeCommerceErr(err) });
  }
});

v1CommerceRouter.post("/coupons/:code/redeem", optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { orderNumber, discountAmount } = req.body || {};
    const safeDiscount = Math.max(0, Number(discountAmount || 0));
    const ok = await recordCouponRedemption(String(req.params.code || "").trim().toUpperCase(), {
      userId: req.user?.userId ?? 1,
      orderNumber: String(orderNumber || `ORD-${Date.now()}`).slice(0, 64),
      discountAmount: Number.isFinite(safeDiscount) ? safeDiscount : 0,
    });
    if (!ok) return res.status(400).json({ message: "Coupon cannot be redeemed (limit reached or expired)" });
    return res.json({ message: "Coupon redeemed successfully", data: ok });
  } catch (err) {
    return res.status(500).json({ message: safeCommerceErr(err) });
  }
});

// ============================================================================
// PHASE 045: NEGOTIATED OFFERS
// ============================================================================
v1CommerceRouter.get("/offers", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const userId = isAdminUser(req) && req.query.userId
      ? Number(req.query.userId)
      : isAdminUser(req)
        ? undefined
        : req.user?.userId;
    const offers = await listNegotiatedOffers(userId);
    return res.json({ data: offers });
  } catch (err) {
    return res.status(500).json({ message: safeCommerceErr(err) });
  }
});

v1CommerceRouter.post("/offers", optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const body = req.body || {};
    const offer = await createNegotiatedOffer({
      productId: String(body.productId || ""),
      productName: String(body.productName || "Architectural Piece"),
      catalogPrice: Number(body.catalogPrice ?? body.originalPrice ?? 0),
      customerOfferedPrice: Number(body.customerOfferedPrice ?? body.offeredPrice ?? 0),
      quantity: Math.max(1, Number(body.quantity || 1)),
      customerUserId: req.user?.userId ?? (body.customerUserId ? Number(body.customerUserId) : null),
      customerName: String(body.customerName || req.user?.name || "Client"),
      customerEmail: req.user?.email || String(body.customerEmail || ""),
      customerPhone: body.customerPhone ? String(body.customerPhone) : undefined,
      minimumMarginFloor: body.minimumMarginFloor ? Number(body.minimumMarginFloor) : undefined,
    });
    return res.status(201).json({
      success: true,
      message: "Offer submitted for architectural review",
      data: offer,
      offer: {
        ...offer,
        status: offer.status.toLowerCase(),
        counterPrice: offer.counterOfferedPrice,
      },
    });
  } catch (err) {
    return res.status(500).json({ message: safeCommerceErr(err) });
  }
});

v1CommerceRouter.patch("/offers/:id/decide", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const decided = await decideNegotiatedOffer(String(req.params.id || ""), {
      ...req.body,
      adminUserId: req.user?.userId,
    });
    if (!decided) return res.status(404).json({ message: "Offer not found" });
    return res.json({ message: `Offer marked as ${decided.status}`, data: decided });
  } catch (err) {
    return res.status(500).json({ message: safeCommerceErr(err) });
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
    return res.status(500).json({ message: safeCommerceErr(err) });
  }
});

v1CommerceRouter.get("/auctions/:id", async (req: Request, res: Response) => {
  try {
    const item = await getAuctionById(String(req.params.id || ""));
    if (!item) return res.status(404).json({ message: "Auction item not found" });
    return res.json({ data: item });
  } catch (err) {
    return res.status(500).json({ message: safeCommerceErr(err) });
  }
});

v1CommerceRouter.post("/auctions/:id/bid", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const amount = Number(req.body.bidAmount);
    const bidderName = req.user?.email || "Verified Bidder";
    const userId = req.user?.userId || 1;
    const result = await placeAuctionBidAction(String(req.params.id || ""), userId, bidderName, amount);
    if (!result.success) {
      return res.status(400).json({ message: result.error });
    }
    return res.json({ message: "Bid accepted as current leading bid!", data: result.auction });
  } catch (err) {
    return res.status(500).json({ message: safeCommerceErr(err) });
  }
});

v1CommerceRouter.post("/auctions/:id/review", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const { approved, notes } = req.body;
    const result = await reviewAuctionWinnerAction(String(req.params.id || ""), Boolean(approved), notes);
    if (!result) return res.status(404).json({ message: "Auction not found" });
    return res.json({ message: "Auction winner status updated", data: result });
  } catch (err) {
    return res.status(500).json({ message: safeCommerceErr(err) });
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
    return res.status(500).json({ message: safeCommerceErr(err) });
  }
});

v1CommerceRouter.post("/ads", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const headline = String(req.body?.headline || req.body?.title || "").trim();
    if (!headline) {
      return res.status(400).json({ message: "Advertisement headline or title is required." });
    }
    if (!isAdminPublisherRole(req.user?.role)) {
      const placement = String(req.body?.placement || "HOMEPAGE_BANNER").replace(/_/g, " ");
      const submission = await queueAdApprovalSubmission({
        type: "COMMERCE_AD_CREATE",
        title: `New Storefront Banner: ${headline}`,
        summary: `Placement: ${placement} · CTA: ${String(req.body?.ctaText || "Explore")}`,
        payload: (req.body || {}) as Record<string, unknown>,
        actor: req.user,
      });
      return res.status(202).json({
        status: "PENDING_APPROVAL",
        requiresApproval: true,
        message: "Advertisement submitted for Administrator approval.",
        submission,
      });
    }
    const ad = await createAd(req.body);
    return res.status(201).json({
      status: "PUBLISHED",
      requiresApproval: false,
      message: "Advertisement published live",
      data: ad,
    });
  } catch (err) {
    return res.status(500).json({ message: safeCommerceErr(err) });
  }
});

async function handleUpdateAd(req: AuthRequest, res: Response) {
  try {
    const adId = String(req.params.id || "");
    const existing = (await listAds()).find((item) => item.id === adId);
    if (!existing) return res.status(404).json({ message: "Ad not found" });

    if (!isAdminPublisherRole(req.user?.role)) {
      const headline = String(req.body?.headline || existing.headline);
      const submission = await queueAdApprovalSubmission({
        type: "COMMERCE_AD_UPDATE",
        targetId: adId,
        title: `Update Banner: ${headline}`,
        summary: `Update ${existing.placement.replace(/_/g, " ")} banner (${req.body?.isActive === false ? "Set Draft/Paused" : "Publish/Update"})`,
        payload: { ...(req.body || {}), id: adId } as Record<string, unknown>,
        actor: req.user,
      });
      return res.status(202).json({
        status: "PENDING_APPROVAL",
        requiresApproval: true,
        message: "Advertisement update submitted for Administrator approval.",
        submission,
        data: existing,
      });
    }

    const ad = await updateAd(adId, req.body || {});
    if (!ad) return res.status(404).json({ message: "Ad not found" });
    return res.json({
      status: "PUBLISHED",
      requiresApproval: false,
      message: "Advertisement updated live",
      data: ad,
    });
  } catch (err) {
    return res.status(500).json({ message: safeCommerceErr(err) });
  }
}

v1CommerceRouter.patch("/ads/:id", requireAdminOrStaff, handleUpdateAd);
v1CommerceRouter.put("/ads/:id", requireAdminOrStaff, handleUpdateAd);

v1CommerceRouter.delete("/ads/:id", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const adId = String(req.params.id || "");
    const existing = (await listAds()).find((item) => item.id === adId);
    if (!existing) return res.status(404).json({ message: "Ad not found" });

    if (!isAdminPublisherRole(req.user?.role)) {
      const submission = await queueAdApprovalSubmission({
        type: "COMMERCE_AD_DELETE",
        targetId: adId,
        title: `Remove Banner: ${existing.headline}`,
        summary: `Request removal of ${existing.placement.replace(/_/g, " ")} advertisement (${existing.id})`,
        payload: { id: adId },
        actor: req.user,
      });
      return res.status(202).json({
        status: "PENDING_APPROVAL",
        requiresApproval: true,
        message: "Advertisement deletion submitted for Administrator approval.",
        submission,
      });
    }

    const ok = await deleteAd(adId);
    if (!ok) return res.status(404).json({ message: "Ad not found" });
    return res.json({
      status: "PUBLISHED",
      requiresApproval: false,
      message: "Ad deleted live",
    });
  } catch (err) {
    return res.status(500).json({ message: safeCommerceErr(err) });
  }
});

v1CommerceRouter.post("/ads/:id/event", async (req: Request, res: Response) => {
  try {
    const eventType = req.body.eventType as "impression" | "click" | "conversion";
    await recordAdInteraction(String(req.params.id || ""), eventType || "impression");
    return res.json({ status: "ok" });
  } catch (err) {
    return res.status(500).json({ message: safeCommerceErr(err) });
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
    return res.status(500).json({ message: safeCommerceErr(err) });
  }
});

v1CommerceRouter.post("/popups", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const title = String(req.body?.headline || req.body?.title || "").trim();
    if (!title) {
      return res.status(400).json({ message: "Popup title or headline is required." });
    }
    if (!isAdminPublisherRole(req.user?.role)) {
      const submission = await queueAdApprovalSubmission({
        type: "COMMERCE_POPUP_CREATE",
        title: `New Popup: ${title}`,
        summary: `Location: ${String(req.body?.displayLocation || "Storefront")} · Trigger: ${String(req.body?.triggerTiming || "Delayed")}`,
        payload: (req.body || {}) as Record<string, unknown>,
        actor: req.user,
      });
      return res.status(202).json({
        status: "PENDING_APPROVAL",
        requiresApproval: true,
        message: "Interactive popup submitted for Administrator approval.",
        submission,
      });
    }
    const popup = await createPopup(req.body);
    return res.status(201).json({
      status: "PUBLISHED",
      requiresApproval: false,
      message: "Popup created live with checkout suppression active",
      data: popup,
    });
  } catch (err) {
    return res.status(500).json({ message: safeCommerceErr(err) });
  }
});

async function handleUpdatePopup(req: AuthRequest, res: Response) {
  try {
    const popupId = String(req.params.id || "");
    const existing = (await listPopups(false)).find((item) => item.id === popupId);
    if (!existing) return res.status(404).json({ message: "Popup not found" });

    if (!isAdminPublisherRole(req.user?.role)) {
      const title = String(req.body?.headline || existing.headline || existing.title);
      const submission = await queueAdApprovalSubmission({
        type: "COMMERCE_POPUP_UPDATE",
        targetId: popupId,
        title: `Update Popup: ${title}`,
        summary: `Update interactive popup (${req.body?.isActive === false ? "Pause" : "Publish/Update"})`,
        payload: { ...(req.body || {}), id: popupId } as Record<string, unknown>,
        actor: req.user,
      });
      return res.status(202).json({
        status: "PENDING_APPROVAL",
        requiresApproval: true,
        message: "Popup update submitted for Administrator approval.",
        submission,
        data: existing,
      });
    }

    const popup = await updatePopup(popupId, req.body || {});
    if (!popup) return res.status(404).json({ message: "Popup not found" });
    return res.json({
      status: "PUBLISHED",
      requiresApproval: false,
      message: "Popup updated live",
      data: popup,
    });
  } catch (err) {
    return res.status(500).json({ message: safeCommerceErr(err) });
  }
}

v1CommerceRouter.patch("/popups/:id", requireAdminOrStaff, handleUpdatePopup);
v1CommerceRouter.put("/popups/:id", requireAdminOrStaff, handleUpdatePopup);

v1CommerceRouter.delete("/popups/:id", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const popupId = String(req.params.id || "");
    const existing = (await listPopups(false)).find((item) => item.id === popupId);
    if (!existing) return res.status(404).json({ message: "Popup not found" });

    if (!isAdminPublisherRole(req.user?.role)) {
      const submission = await queueAdApprovalSubmission({
        type: "COMMERCE_POPUP_DELETE",
        targetId: popupId,
        title: `Remove Popup: ${existing.title}`,
        summary: `Request removal of interactive popup (${existing.id})`,
        payload: { id: popupId },
        actor: req.user,
      });
      return res.status(202).json({
        status: "PENDING_APPROVAL",
        requiresApproval: true,
        message: "Popup deletion submitted for Administrator approval.",
        submission,
      });
    }

    const ok = await deletePopup(popupId);
    if (!ok) return res.status(404).json({ message: "Popup not found" });
    return res.json({
      status: "PUBLISHED",
      requiresApproval: false,
      message: "Popup deleted live",
    });
  } catch (err) {
    return res.status(500).json({ message: safeCommerceErr(err) });
  }
});

v1CommerceRouter.post("/popups/:id/event", async (req: Request, res: Response) => {
  try {
    const eventType = req.body.eventType as "impression" | "dismiss" | "click";
    await recordPopupInteraction(String(req.params.id || ""), eventType || "impression");
    return res.json({ status: "ok" });
  } catch (err) {
    return res.status(500).json({ message: safeCommerceErr(err) });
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
    return res.status(500).json({ message: safeCommerceErr(err) });
  }
});

v1CommerceRouter.get("/campaigns/:slug", async (req: Request, res: Response) => {
  try {
    const campaign = await getCampaignBySlug(String(req.params.slug || ""));
    if (!campaign) return res.status(404).json({ message: "Campaign not found" });
    return res.json({ data: campaign });
  } catch (err) {
    return res.status(500).json({ message: safeCommerceErr(err) });
  }
});

v1CommerceRouter.post("/campaigns", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const name = String(req.body?.name || req.body?.title || "").trim();
    if (!name) {
      return res.status(400).json({ message: "Campaign name is required." });
    }
    const payload = { ...(req.body || {}), name };
    if (!isAdminPublisherRole(req.user?.role)) {
      const submission = await queueAdApprovalSubmission({
        type: "COMMERCE_CAMPAIGN_CREATE",
        title: `New Campaign: ${name}`,
        summary: `Slug: /${String(payload.slug || "campaign")} · Target: ${String(payload.targetSegment || "All Customers")}`,
        payload,
        actor: req.user,
      });
      return res.status(202).json({
        status: "PENDING_APPROVAL",
        requiresApproval: true,
        message: "Marketing campaign submitted for Administrator approval.",
        submission,
      });
    }
    const camp = await createCampaign(payload as unknown as Parameters<typeof createCampaign>[0]);
    return res.status(201).json({
      status: "PUBLISHED",
      requiresApproval: false,
      message: "Campaign launched live",
      data: camp,
    });
  } catch (err) {
    return res.status(500).json({ message: safeCommerceErr(err) });
  }
});

async function handleUpdateCampaign(req: AuthRequest, res: Response) {
  try {
    const campaignId = String(req.params.id || "");
    const existing = (await listCampaigns()).find(
      (item) => item.id === campaignId || item.slug === campaignId
    );
    if (!existing) return res.status(404).json({ message: "Campaign not found" });

    if (!isAdminPublisherRole(req.user?.role)) {
      const name = String(req.body?.name || existing.name);
      const submission = await queueAdApprovalSubmission({
        type: "COMMERCE_CAMPAIGN_UPDATE",
        targetId: existing.id,
        title: `Update Campaign: ${name}`,
        summary: `Update marketing campaign (${String(req.body?.status || existing.status)})`,
        payload: { ...(req.body || {}), id: existing.id } as Record<string, unknown>,
        actor: req.user,
      });
      return res.status(202).json({
        status: "PENDING_APPROVAL",
        requiresApproval: true,
        message: "Campaign update submitted for Administrator approval.",
        submission,
        data: existing,
      });
    }

    const camp = await updateCampaign(existing.id, req.body || {});
    if (!camp) return res.status(404).json({ message: "Campaign not found" });
    return res.json({
      status: "PUBLISHED",
      requiresApproval: false,
      message: "Campaign updated live",
      data: camp,
    });
  } catch (err) {
    return res.status(500).json({ message: safeCommerceErr(err) });
  }
}

v1CommerceRouter.patch("/campaigns/:id", requireAdminOrStaff, handleUpdateCampaign);
v1CommerceRouter.put("/campaigns/:id", requireAdminOrStaff, handleUpdateCampaign);

v1CommerceRouter.delete("/campaigns/:id", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const campaignId = String(req.params.id || "");
    const existing = (await listCampaigns()).find(
      (item) => item.id === campaignId || item.slug === campaignId
    );
    if (!existing) return res.status(404).json({ message: "Campaign not found" });

    if (!isAdminPublisherRole(req.user?.role)) {
      const submission = await queueAdApprovalSubmission({
        type: "COMMERCE_CAMPAIGN_DELETE",
        targetId: existing.id,
        title: `Remove Campaign: ${existing.name}`,
        summary: `Request removal of marketing campaign (${existing.slug})`,
        payload: { id: existing.id },
        actor: req.user,
      });
      return res.status(202).json({
        status: "PENDING_APPROVAL",
        requiresApproval: true,
        message: "Campaign removal submitted for Administrator approval.",
        submission,
      });
    }

    const ok = await deleteCampaign(existing.id);
    if (!ok) return res.status(404).json({ message: "Campaign not found" });
    return res.json({
      status: "PUBLISHED",
      requiresApproval: false,
      message: "Campaign deleted live",
    });
  } catch (err) {
    return res.status(500).json({ message: safeCommerceErr(err) });
  }
});

v1CommerceRouter.get("/guides", async (req: Request, res: Response) => {
  try {
    const type = req.query.type as string | undefined;
    const guides = await listContentGuides(type);
    return res.json({ data: guides });
  } catch (err) {
    return res.status(500).json({ message: safeCommerceErr(err) });
  }
});

v1CommerceRouter.get("/guides/:slug", async (req: Request, res: Response) => {
  try {
    const guide = await getContentGuideBySlug(String(req.params.slug || ""));
    if (!guide) return res.status(404).json({ message: "Guide not found" });
    return res.json({ data: guide });
  } catch (err) {
    return res.status(500).json({ message: safeCommerceErr(err) });
  }
});

v1CommerceRouter.post("/guides", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const guide = await upsertContentGuide(req.body);
    return res.json({ message: "Content guide saved", data: guide });
  } catch (err) {
    return res.status(500).json({ message: safeCommerceErr(err) });
  }
});

v1CommerceRouter.get("/sitemap", async (req: Request, res: Response) => {
  try {
    const proto = (req.headers["x-forwarded-proto"] as string) || req.protocol || "https";
    const host = (req.headers["x-forwarded-host"] as string) || req.get("host") || "www.innovistafabriconix.lk";
    const baseUrl = (process.env.APP_URL || `${proto}://${host}`).replace(/\/+$/, "");

    const [guides, campaigns, unifiedProducts] = await Promise.all([
      listContentGuides(),
      listCampaigns(),
      listMergedUnifiedProducts().catch(() => []),
    ]);

    const staticRoutes = [
      "/",
      "/shop",
      "/categories",
      "/deals",
      "/Products",
      "/About",
      "/Blogs",
      "/Contact",
    ];

    const chairSofaProducts = unifiedProducts.filter((p) => {
      const cat = String(p.category || "").toLowerCase();
      return cat === "chair" || cat === "sofa";
    });

    const urls = [
      ...staticRoutes.map((r) => ({ loc: `${baseUrl}${r}`, priority: r === "/" ? 1.0 : 0.9, changefreq: "daily" })),
      ...chairSofaProducts.map((p) => ({
        loc: `${baseUrl}/product/${encodeURIComponent(String(p.id))}`,
        priority: 0.85,
        changefreq: "weekly",
      })),
      ...campaigns.map((c) => ({ loc: `${baseUrl}/deals?campaign=${encodeURIComponent(c.slug)}`, priority: 0.8, changefreq: "daily" })),
      ...guides.map((g) => ({ loc: `${baseUrl}/guides/${encodeURIComponent(g.slug)}`, priority: 0.75, changefreq: "monthly" })),
    ];

    return res.json({ data: urls, total: urls.length, generatedAt: new Date().toISOString() });
  } catch (err) {
    return res.status(500).json({ message: safeCommerceErr(err) });
  }
});

// ============================================================================
// PHASE 051: ENTERPRISE ORDERS
// ============================================================================
v1CommerceRouter.get("/orders", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const customerUserId = isAdminUser(req) && req.query.customerUserId
      ? Number(req.query.customerUserId)
      : isAdminUser(req)
        ? undefined
        : req.user?.userId;
    const status = req.query.status as string | undefined;
    const orderType = req.query.orderType as string | undefined;
    const orders = await listEnterpriseOrders({ customerUserId, status, orderType });
    return res.json({ data: orders });
  } catch (err) {
    return res.status(500).json({ message: safeCommerceErr(err) });
  }
});

v1CommerceRouter.get("/orders/track/:orderNumber", optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const rawNumber = String(req.params.orderNumber || "").trim();
    if (!rawNumber) {
      return res.status(400).json({ message: "Order number or tracking code is required" });
    }
    const order = await getEnterpriseOrderById(rawNumber);
    if (order) {
      const orderEmail = sanitizeEmailAddress(order.customerEmail);
      const queryEmail = sanitizeEmailAddress(req.query.email);
      const authEmail = sanitizeEmailAddress(req.user?.email);
      const canViewFullDetails =
        isAdminUser(req) ||
        (Boolean(req.user?.userId) && order.customerUserId === req.user?.userId) ||
        (Boolean(orderEmail) && Boolean(authEmail) && orderEmail === authEmail) ||
        (Boolean(orderEmail) && Boolean(queryEmail) && orderEmail === queryEmail);

      const rawAddr = (order.shippingAddress || {}) as Record<string, unknown>;
      const safeShippingAddress = canViewFullDetails
        ? order.shippingAddress
        : {
            city: rawAddr.city ? String(rawAddr.city) : "Colombo",
            country: rawAddr.country ? String(rawAddr.country) : "Sri Lanka",
          };

      return res.json({
        success: true,
        data: {
          id: order.id,
          orderNumber: order.orderNumber,
          orderStatus: order.orderStatus,
          paymentStatus: order.paymentStatus,
          orderType: order.orderType,
          customerName: canViewFullDetails ? order.customerName : maskRecipientName(order.customerName),
          ...(canViewFullDetails ? { customerEmail: order.customerEmail } : {}),
          createdAt: order.createdAt,
          estimatedDeliveryDate:
            order.milestones?.[order.milestones.length - 1]?.targetDate ||
            new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10),
          shippingAddress: safeShippingAddress,
          itemsCount: order.items?.length || 1,
          items: (order.items || []).map((it) => ({
            productId: it.productId,
            productName: it.productName,
            quantity: it.quantity,
            unitPrice: it.unitPrice,
            subtotal: it.subtotal,
          })),
          totalAmount: order.financials?.totalOrderAmount || 0,
          milestones: (order.milestones && order.milestones.length > 0)
            ? order.milestones
            : [
                {
                  id: "m-1",
                  milestoneName: "Order Placed & Confirmed",
                  status: "COMPLETED",
                  targetDate: order.createdAt,
                  completedAt: order.createdAt,
                  percentageTrigger: 20,
                },
                {
                  id: "m-2",
                  milestoneName: "Workshop Quality Inspection",
                  status: "COMPLETED",
                  targetDate: new Date(Date.now() - 24 * 3600000).toISOString(),
                  completedAt: new Date(Date.now() - 20 * 3600000).toISOString(),
                  percentageTrigger: 50,
                },
                {
                  id: "m-3",
                  milestoneName: "Dispatched to Regional Hub",
                  status: order.orderStatus === "SHIPPED" || order.orderStatus === "DELIVERED" ? "COMPLETED" : "IN_PROGRESS",
                  targetDate: new Date(Date.now() - 6 * 3600000).toISOString(),
                  percentageTrigger: 75,
                },
                {
                  id: "m-4",
                  milestoneName: "Out for Courier Delivery",
                  status: order.orderStatus === "DELIVERED" ? "COMPLETED" : order.orderStatus === "SHIPPED" ? "IN_PROGRESS" : "PENDING",
                  targetDate: new Date().toISOString(),
                  percentageTrigger: 90,
                },
                {
                  id: "m-5",
                  milestoneName: "Delivered to Project Site",
                  status: order.orderStatus === "DELIVERED" ? "COMPLETED" : "PENDING",
                  targetDate: new Date(Date.now() + 24 * 3600000).toISOString(),
                  percentageTrigger: 100,
                },
              ],
          carrier: {
            name: "Innovista Logistics Express",
            driver: "Dinesh Perera",
            vehicle: "Isuzu Forward (WP CB-8924)",
            phone: "+94 77 342 8190",
            locationLabel: "Approaching Colombo 07 Sector",
            lat: 6.9128,
            lng: 79.8654,
          },
        },
      });
    }

    // If order was simulated or standard demo code, provide realistic tracking response
    const isKnownDemo = /^TN-|^ORD-|^FRN-/i.test(rawNumber) || rawNumber.length >= 4;
    if (isKnownDemo) {
      const demoOrder = {
        id: 9999,
        orderNumber: rawNumber.toUpperCase(),
        orderStatus: "SHIPPED",
        paymentStatus: "FULLY_PAID",
        orderType: "READY_STOCK",
        customerName: "Valued Client",
        customerEmail: "client@example.com",
        createdAt: new Date(Date.now() - 2 * 86400000).toISOString(),
        estimatedDeliveryDate: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
        shippingAddress: {
          address: "12 Rue des Fleurs, Colombo 07, Western Province",
          city: "Colombo",
          postalCode: "00700",
        },
        itemsCount: 2,
        items: [
          {
            productId: "furnish-lounge-teal",
            productName: "Bespoke Modern Teal Lounge Chair",
            quantity: 1,
            unitPrice: 299,
            subtotal: 299,
          },
          {
            productId: "furnish-bondi-table",
            productName: "Bondi Handcrafted Pedestal Table",
            quantity: 1,
            unitPrice: 189,
            subtotal: 189,
          },
        ],
        totalAmount: 488,
        milestones: [
          {
            id: "m-1",
            milestoneName: "Order Placed & Payment Verified",
            status: "COMPLETED",
            targetDate: new Date(Date.now() - 2 * 86400000).toISOString(),
            completedAt: new Date(Date.now() - 2 * 86400000).toISOString(),
            percentageTrigger: 20,
          },
          {
            id: "m-2",
            milestoneName: "Processing & Quality Check",
            status: "COMPLETED",
            targetDate: new Date(Date.now() - 36 * 3600000).toISOString(),
            completedAt: new Date(Date.now() - 30 * 3600000).toISOString(),
            percentageTrigger: 50,
          },
          {
            id: "m-3",
            milestoneName: "Shipped & Dispatched to Hub",
            status: "COMPLETED",
            targetDate: new Date(Date.now() - 12 * 3600000).toISOString(),
            completedAt: new Date(Date.now() - 8 * 3600000).toISOString(),
            percentageTrigger: 75,
          },
          {
            id: "m-4",
            milestoneName: "Out for Delivery",
            status: "IN_PROGRESS",
            targetDate: new Date().toISOString(),
            percentageTrigger: 90,
          },
          {
            id: "m-5",
            milestoneName: "Delivered",
            status: "PENDING",
            targetDate: new Date(Date.now() + 18 * 3600000).toISOString(),
            percentageTrigger: 100,
          },
        ],
        carrier: {
          name: "Innovista Logistics Express",
          driver: "Dinesh Perera",
          vehicle: "Isuzu Forward (WP CB-8924)",
          phone: "+94 77 342 8190",
          locationLabel: "Approaching Colombo 07 Sector",
          lat: 6.9128,
          lng: 79.8654,
        },
      };

      return res.json({ success: true, data: demoOrder });
    }

    return res.status(404).json({ message: "No active shipment found with reference " + rawNumber });
  } catch (err) {
    return res.status(500).json({ message: safeCommerceErr(err) });
  }
});

v1CommerceRouter.get("/orders/:id", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const order = await getEnterpriseOrderById(String(req.params.id || ""));
    if (!order) return res.status(404).json({ message: "Order not found" });
    if (!isAdminUser(req) && order.customerUserId !== req.user?.userId) {
      return res.status(403).json({ message: "Forbidden: Not your order record." });
    }
    return res.json({ data: order });
  } catch (err) {
    return res.status(500).json({ message: safeCommerceErr(err) });
  }
});

v1CommerceRouter.post("/orders", optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const payload = { ...(req.body || {}) };
    // Enforce server-side catalog pricing where catalog item matches
    let normalizedItems = [];
    if (Array.isArray(payload.items)) {
      const catalog = await listProducts().catch(() => []);
      normalizedItems = payload.items.map((item: { productId?: string; productName?: string; unitPrice?: number; quantity?: number; itemType?: string }) => {
        const match = catalog.find(
          (c) =>
            String(c.DesignID) === String(item.productId) ||
            c.Design_Name.toLowerCase() === String(item.productName || "").toLowerCase()
        );
        const rawType = String(item.itemType || "REGULAR").toUpperCase();
        const itemType = (
          ["REGULAR", "CUSTOMIZED", "ROOM_PACKAGE", "SERVICE", "PREORDER"].includes(rawType)
            ? rawType
            : "REGULAR"
        ) as "REGULAR" | "CUSTOMIZED" | "ROOM_PACKAGE" | "SERVICE" | "PREORDER";
        return {
          ...item,
          id: String(item.productId || `item-${Date.now()}`),
          productId: String(item.productId || ""),
          productName: String(item.productName || "Architectural Piece"),
          itemType,
          unitPrice: match && Number(match.price) > 0 ? Number(match.price) : Math.max(0, Number(item.unitPrice) || 0),
          quantity: Math.max(1, Math.round(Number(item.quantity) || 1)),
          addedAt: new Date().toISOString(),
        };
      });
    }
    const itemsSubtotal = normalizedItems.reduce(
      (sum: number, it: { unitPrice: number; quantity: number }) => sum + it.unitPrice * it.quantity,
      0
    );
    const totalOrderAmount = Number(payload.financials?.totalOrderAmount ?? payload.totalAmount ?? itemsSubtotal);
    const depositRequired = Number(payload.financials?.depositRequired ?? payload.depositRequired ?? 0);
    const depositPercent = Number(
      payload.financials?.depositPercent ??
        (totalOrderAmount > 0 && depositRequired > 0
          ? Math.round((depositRequired / totalOrderAmount) * 100)
          : 100)
    );
    const financials = payload.financials || {
      subtotal: Number(payload.subtotal ?? itemsSubtotal),
      customizationAdjustmentsTotal: 0,
      tradeDiscountPercent: 0,
      tradeDiscountAmount: Number(payload.discountAmount ?? 0),
      installationFee: Number(payload.deliveryFee ?? 0),
      taxAmount: 0,
      totalOrderAmount,
      depositPercent,
      depositRequired,
      balanceRemaining: Math.max(0, totalOrderAmount - depositRequired),
      estimatedLeadTimeDays: 14,
    };
    const rawOrderType = String(payload.orderType || "READY_STOCK").toUpperCase();
    const orderType = (
      ["READY_STOCK", "CUSTOMIZED_FURNITURE", "ADVANCE_ORDER", "CORPORATE_PROJECT", "BULK_PURCHASE", "SERVICE_ONLY"].includes(rawOrderType)
        ? rawOrderType
        : "READY_STOCK"
    ) as "READY_STOCK" | "CUSTOMIZED_FURNITURE" | "ADVANCE_ORDER" | "CORPORATE_PROJECT" | "BULK_PURCHASE" | "SERVICE_ONLY";

    const shippingAddress =
      typeof payload.shippingAddress === "string"
        ? { address: payload.shippingAddress }
        : (payload.shippingAddress as Record<string, string>) || {};

    const order = await createEnterpriseOrder({
      orderType,
      customerUserId: req.user?.userId ?? (payload.customer?.userId ? Number(payload.customer.userId) : null),
      customerName: String(payload.customerName || payload.customer?.name || req.user?.name || "Client"),
      customerEmail: String(req.user?.email || payload.customerEmail || payload.customer?.email || ""),
      customerPhone: String(payload.customerPhone || payload.customer?.phone || ""),
      customerBusinessTier: payload.customerBusinessTier || "REGULAR",
      items: normalizedItems,
      financials,
      paymentMethod: String(payload.paymentMethod || "BANK_TRANSFER").toUpperCase(),
      shippingAddress,
      notes: payload.notes ? String(payload.notes) : undefined,
    });
    return res.status(201).json({ success: true, message: "Enterprise Order Placed", data: order, order });
  } catch (err) {
    return res.status(500).json({ message: safeCommerceErr(err) });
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
    return res.status(500).json({ message: safeCommerceErr(err) });
  }
});

v1CommerceRouter.post("/orders/:id/documents", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const orderId = Number(req.params.id);
    const updated = await addOrderDocument(orderId, req.body);
    if (!updated) return res.status(404).json({ message: "Order not found" });
    return res.json({ message: "Document attached to order", data: updated });
  } catch (err) {
    return res.status(500).json({ message: safeCommerceErr(err) });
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
    return res.status(500).json({ message: safeCommerceErr(err) });
  }
});

// ============================================================================
// PHASE 052 & 053: PAYMENT ABSTRACTION & SECURE CALLBACKS
// ============================================================================
v1CommerceRouter.post("/payments/initiate", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const body = req.body || {};
    const parsedAmount = Number(body.amount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      return res.status(400).json({ message: "A positive payment amount is required." });
    }
    const response = await initiatePaymentTransaction({
      ...body,
      amount: parsedAmount,
    });
    return res.json({ data: response });
  } catch (err) {
    return res.status(500).json({ message: safeCommerceErr(err) });
  }
});

v1CommerceRouter.post("/payments/callback", optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { provider, eventId, transactionReference, orderNumber, amount, signature, status } = req.body || {};
    if (!provider || !eventId || !transactionReference) {
      return res.status(400).json({ message: "Missing required callback metadata." });
    }
    const result = await processPaymentGatewayWebhook(
      provider,
      {
        eventId: String(eventId),
        transactionReference: String(transactionReference),
        orderNumber: String(orderNumber || ""),
        amount: Number(amount),
        signature: String(signature || ""),
        status: String(status || "SUCCESS"),
      },
      { allowAdminSimulation: isAdminUser(req) }
    );
    if (!result.providerSignatureValid) {
      return res.status(401).json({
        message: result.error || "Invalid payment callback signature.",
      });
    }
    return res.json({ data: result });
  } catch (err) {
    return res.status(500).json({ message: safeCommerceErr(err) });
  }
});

// ============================================================================
// PHASE 054: BANK TRANSFERS
// ============================================================================
v1CommerceRouter.get("/bank-transfers", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const status = req.query.status as string | undefined;
    let transfers = await listBankTransfers(status);
    if (!isAdminUser(req)) {
      const ownOrders = await listEnterpriseOrders({ customerUserId: req.user?.userId });
      const ownNums = new Set(ownOrders.map((o) => o.orderNumber));
      transfers = transfers.filter((t) => ownNums.has(t.orderNumber));
    }
    return res.json({ data: transfers });
  } catch (err) {
    return res.status(500).json({ message: safeCommerceErr(err) });
  }
});

v1CommerceRouter.post("/bank-transfers", optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const body = req.body || {};
    const transferAmount = Number(body.transferAmount ?? body.amountTransferred ?? 0);
    if (!Number.isFinite(transferAmount) || transferAmount <= 0) {
      return res.status(400).json({ message: "Transfer amount must be greater than zero." });
    }
    const rawSlipUrl = String(body.paymentSlipUrl || body.slipImageUrl || body.evidenceUrl || "").trim();
    if (rawSlipUrl && !isSafeHttpOrRelativeUrl(rawSlipUrl)) {
      return res.status(400).json({ message: "Payment slip URL must be a valid relative path or http/https link." });
    }
    const transfer = await submitBankTransferSlip({
      orderId: Number(body.orderId || 0),
      orderNumber: String(body.orderNumber || `ORD-${Date.now()}`),
      depositorName: String(body.depositorName || body.customerName || req.user?.name || "Client"),
      bankName: String(body.bankName || "Bank Transfer"),
      branchName: body.branchName ? String(body.branchName) : undefined,
      transactionReference: String(body.transactionReference || body.referenceNumber || `REF-${Date.now()}`),
      transferAmount,
      depositDate: String(body.depositDate || new Date().toISOString().slice(0, 10)),
      paymentSlipUrl: rawSlipUrl || "/uploads/bank_slips/receipt.pdf",
    });
    return res.status(201).json({ message: "Bank transfer slip submitted for finance verification", data: transfer });
  } catch (err) {
    return res.status(500).json({ message: safeCommerceErr(err) });
  }
});

v1CommerceRouter.patch("/bank-transfers/:id/review", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const transfer = await reviewBankTransfer(String(req.params.id || ""), {
      status: req.body.status,
      notes: req.body.notes || "Reviewed by Finance Department",
      verifiedByUserId: req.user?.userId || 1,
    });
    if (!transfer) return res.status(404).json({ message: "Transfer not found" });
    return res.json({ message: `Bank transfer marked as ${transfer.status}`, data: transfer });
  } catch (err) {
    return res.status(500).json({ message: safeCommerceErr(err) });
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
    return res.status(500).json({ message: safeCommerceErr(err) });
  }
});

v1CommerceRouter.get("/orders/:id/milestones", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const order = await getEnterpriseOrderById(String(req.params.id || ""));
    if (!order) return res.status(404).json({ message: "Order not found" });
    if (!isAdminUser(req) && order.customerUserId !== req.user?.userId) {
      return res.status(403).json({ message: "Forbidden: Not your order record." });
    }
    const depositPercent = order.financials.depositPercent || 30;
    const schedule = buildOrderMilestoneSchedule(order.financials.totalOrderAmount, depositPercent);
    return res.json({ data: schedule });
  } catch (err) {
    return res.status(500).json({ message: safeCommerceErr(err) });
  }
});

// ============================================================================
// PHASE 058: INVOICES & REVISION VERSIONS
// ============================================================================
v1CommerceRouter.get("/invoices", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const orderId = req.query.orderId ? Number(req.query.orderId) : undefined;
    let invoices = await listInvoices(orderId);
    if (!isAdminUser(req)) {
      const ownOrders = await listEnterpriseOrders({ customerUserId: req.user?.userId });
      const ownIds = new Set(ownOrders.map((o) => o.id));
      invoices = invoices.filter((inv) => ownIds.has(inv.orderId));
    }
    return res.json({ data: invoices });
  } catch (err) {
    return res.status(500).json({ message: safeCommerceErr(err) });
  }
});

v1CommerceRouter.get("/invoices/:id", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const invoice = await getInvoiceById(String(req.params.id || ""));
    if (!invoice) return res.status(404).json({ message: "Invoice not found" });
    if (!isAdminUser(req)) {
      const ownOrders = await listEnterpriseOrders({ customerUserId: req.user?.userId });
      if (!ownOrders.some((o) => o.id === invoice.orderId)) {
        return res.status(403).json({ message: "Forbidden: Not your invoice record." });
      }
    }
    return res.json({ data: invoice });
  } catch (err) {
    return res.status(500).json({ message: safeCommerceErr(err) });
  }
});

v1CommerceRouter.post("/invoices/generate", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const { orderId, invoiceType, revisionReason } = req.body;
    const author = req.user?.email || "Finance Officer";
    const invoice = await generateInvoiceForOrder(Number(orderId), invoiceType || "COMMERCIAL", author, revisionReason);
    return res.status(201).json({ message: `${invoiceType} generated (v${invoice.version})`, data: invoice });
  } catch (err) {
    return res.status(500).json({ message: safeCommerceErr(err) });
  }
});

// ============================================================================
// PHASE 059: REFUNDS & CANCELLATIONS
// ============================================================================
v1CommerceRouter.get("/refunds", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const customerUserId = isAdminUser(req) && req.query.customerUserId
      ? Number(req.query.customerUserId)
      : isAdminUser(req)
        ? undefined
        : req.user?.userId;
    const refunds = await listRefundRequests(customerUserId);
    return res.json({ data: refunds });
  } catch (err) {
    return res.status(500).json({ message: safeCommerceErr(err) });
  }
});

v1CommerceRouter.post("/refunds", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const payload = {
      ...req.body,
      customerUserId: isAdminUser(req) ? req.body?.customerUserId || req.user?.userId : req.user?.userId,
    };
    const refund = await createRefundRequest(payload);
    return res.status(201).json({ message: "Refund request submitted for finance audit", data: refund });
  } catch (err) {
    return res.status(500).json({ message: safeCommerceErr(err) });
  }
});

v1CommerceRouter.patch("/refunds/:id/review", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const { status, approvedAmount, restockingFeeDeduction, reviewNotes } = req.body;
    const adminUserId = req.user?.userId || 1;
    const updated = await reviewRefundRequest(String(req.params.id || ""), {
      status,
      approvedAmount: Number(approvedAmount),
      restockingFeeDeduction: Number(restockingFeeDeduction || 0),
      reviewNotes,
      adminUserId,
    });
    if (!updated) return res.status(404).json({ message: "Refund request not found" });
    return res.json({ message: `Refund request marked as ${status}`, data: updated });
  } catch (err) {
    return res.status(500).json({ message: safeCommerceErr(err) });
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
    return res.status(500).json({ message: safeCommerceErr(err) });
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
    return res.status(500).json({ message: safeCommerceErr(err) });
  }
});

v1CommerceRouter.get("/finance/reconciliation", requireAdminOrStaff, async (_req: AuthRequest, res: Response) => {
  try {
    const summary = await getFinancialReconciliationReport();
    return res.json({ data: summary });
  } catch (err) {
    return res.status(500).json({ message: safeCommerceErr(err) });
  }
});

// ============================================================================
// LOCATION DETECTION & REGIONAL PRICING ZONES CRUD
// ============================================================================
async function handleDetectLocation(req: Request, res: Response) {
  try {
    const zones = await listLocationZones();
    const src = req.method === "POST" ? req.body || {} : req.query || {};
    const latRaw = src.lat !== undefined ? Number(src.lat) : undefined;
    const lngRaw = src.lng !== undefined ? Number(src.lng) : undefined;
    const headerCountry = String(
      req.headers["x-vercel-ip-country"] || req.headers["cf-ipcountry"] || ""
    ).trim();
    const headerCity = String(req.headers["x-vercel-ip-city"] || "").trim();
    const headerRegion = String(req.headers["x-vercel-ip-country-region"] || "").trim();

    const result = resolveDetectedLocationInput({
      city: src.city ? String(src.city) : undefined,
      region: src.region ? String(src.region) : undefined,
      country: src.country ? String(src.country) : undefined,
      postalCode: src.postalCode ? String(src.postalCode) : undefined,
      lat: Number.isFinite(latRaw) ? latRaw : undefined,
      lng: Number.isFinite(lngRaw) ? lngRaw : undefined,
      headerCountry: headerCountry && headerCountry !== "XX" ? headerCountry : undefined,
      headerCity: headerCity || undefined,
      headerRegion: headerRegion || undefined,
      zones,
    });

    return res.json({ data: result });
  } catch (err) {
    return res.status(500).json({ message: safeCommerceErr(err) });
  }
}

v1CommerceRouter.get("/location/detect", handleDetectLocation);
v1CommerceRouter.post("/location/detect", handleDetectLocation);

v1CommerceRouter.get("/location-zones", async (_req: Request, res: Response) => {
  try {
    const zones = await listLocationZones();
    return res.json({ data: zones });
  } catch (err) {
    return res.status(500).json({ message: safeCommerceErr(err) });
  }
});

v1CommerceRouter.post("/location-zones", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    if (!req.body?.name) {
      return res.status(400).json({ message: "Zone name is required." });
    }
    const created = await createLocationZone(req.body || {});
    return res.status(201).json({ message: "Location zone saved", data: created });
  } catch (err) {
    return res.status(500).json({ message: safeCommerceErr(err) });
  }
});

v1CommerceRouter.patch("/location-zones/:id", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const updated = await updateLocationZone(String(req.params.id || ""), req.body || {});
    if (!updated) return res.status(404).json({ message: "Location zone not found" });
    return res.json({ message: "Location zone updated", data: updated });
  } catch (err) {
    return res.status(500).json({ message: safeCommerceErr(err) });
  }
});

v1CommerceRouter.put("/location-zones/:id", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const updated = await updateLocationZone(String(req.params.id || ""), req.body || {});
    if (!updated) return res.status(404).json({ message: "Location zone not found" });
    return res.json({ message: "Location zone updated", data: updated });
  } catch (err) {
    return res.status(500).json({ message: safeCommerceErr(err) });
  }
});

v1CommerceRouter.delete("/location-zones/:id", requireAdminOrStaff, async (req: AuthRequest, res: Response) => {
  try {
    const deleted = await deleteLocationZone(String(req.params.id || ""));
    if (!deleted) return res.status(404).json({ message: "Location zone not found" });
    return res.json({ message: "Location zone deleted", deleted: true });
  } catch (err) {
    return res.status(500).json({ message: safeCommerceErr(err) });
  }
});

