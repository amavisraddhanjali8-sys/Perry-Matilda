import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import {
  FiX,
  FiShoppingBag,
  FiTrash2,
  FiMinus,
  FiPlus,
  FiArrowRight,
  FiCheck,
  FiTag,
  FiBookmark,
  FiShield,
  FiZap,
  FiLock,
} from "react-icons/fi";
import AxiosConfig from "../../Context/AxiosConfig";
import { useFurniture } from "../../Context/useFurniture";
import { useAuth } from "../../Context/AuthContext";
import { formatLkr, LKR_RATE_PER_USD } from "../../../../shared/currencyHelpers";
import {
  canProductDirectCheckout,
  getUnifiedProductById,
} from "../../../../shared/unifiedProductTypes";
import {
  APPLIED_COUPON_KEY,
  FREE_DELIVERY_THRESHOLD_LKR,
  JUST_CLAIMED_PROMO_KEY,
  PENDING_CLAIM_CODE_KEY,
  PROMO_WALLET_EVENT,
  STANDARD_DELIVERY_FEE_LKR,
  evaluateCartPromotions,
  findPromoOfferByCode,
  normalizePromoCode,
  persistClaimedCouponCode,
  readClaimedCouponCodes,
} from "../../../../shared/promoHelpers";

export default function FurnishCartDrawer() {
  const navigate = useNavigate();
  const { user, isLoggedIn } = useAuth();
  const {
    cart,
    cartCount,
    products,
    designProducts,
    formatPrice,
    removeFromCart,
    updateCartQuantity,
    addDesignToQuoteCart,
    clearCart,
    isCartOpen,
    setIsCartOpen,
    promoCards,
  } = useFurniture();

  const restrictedItems = useMemo(
    () =>
      cart.filter((item) => {
        const unified = getUnifiedProductById(item.product.id, products, designProducts);
        return !unified || !canProductDirectCheckout(unified);
      }),
    [cart, products, designProducts]
  );

  const handleMoveRestrictedToQuote = () => {
    restrictedItems.forEach((item) => {
      addDesignToQuoteCart(item.product.id);
      removeFromCart(item.product.id, item.selectedColor);
    });
  };

  const [promoCode, setPromoCode] = useState("");
  const [preferredClaimedCode, setPreferredClaimedCode] = useState<string | null>(() => {
    if (!isLoggedIn) return null;
    try {
      return localStorage.getItem(APPLIED_COUPON_KEY);
    } catch {
      return null;
    }
  });
  const [claimedCodes, setClaimedCodes] = useState<string[]>(() =>
    isLoggedIn ? readClaimedCouponCodes(user) : []
  );
  const [promoFeedback, setPromoFeedback] = useState("");
  const [promoFeedbackTone, setPromoFeedbackTone] = useState<"ok" | "err">("ok");

  const [step, setStep] = useState<"bag" | "checkout" | "confirmed">("bag");
  const [clientName, setClientName] = useState(user?.name || "");
  const [clientEmail, setClientEmail] = useState(user?.email || "");
  const [clientPhone, setClientPhone] = useState(user?.phone || "");
  const [shippingCity, setShippingCity] = useState("");
  const [shippingStreet, setShippingStreet] = useState("");
  const [paymentPlan, setPaymentPlan] = useState<"FULL" | "ADVANCE_30" | "ADVANCE_50">("FULL");
  const [paymentMethod, setPaymentMethod] = useState<"CARD_ONLINE" | "BANK_TRANSFER">("CARD_ONLINE");
  const [whiteGlove, setWhiteGlove] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [checkoutError, setCheckoutError] = useState("");
  const [savingBag, setSavingBag] = useState(false);
  const [savedNotice, setSavedNotice] = useState("");
  const [confirmedOrder, setConfirmedOrder] = useState<{
    orderId: string;
    totalLkr: number;
    depositDueLkr: number;
  } | null>(null);

  useEffect(() => {
    if (user?.name && !clientName) setClientName(user.name);
    if (user?.email && !clientEmail) setClientEmail(user.email);
    if (user?.phone && !clientPhone) setClientPhone(user.phone);
  }, [user, clientName, clientEmail, clientPhone]);

  // Keep claimed promo wallet synchronized with home shelf & post-login claims
  useEffect(() => {
    const syncWallet = () => {
      if (!isLoggedIn || !user) {
        setClaimedCodes([]);
        setPreferredClaimedCode(null);
        return;
      }
      const justClaimed = localStorage.getItem(JUST_CLAIMED_PROMO_KEY);
      const pending = localStorage.getItem(PENDING_CLAIM_CODE_KEY);
      if (pending) {
        persistClaimedCouponCode(pending, user);
        localStorage.removeItem(PENDING_CLAIM_CODE_KEY);
      }
      const newlyClaimed = justClaimed || pending;
      if (newlyClaimed) {
        const normalized = normalizePromoCode(newlyClaimed);
        if (justClaimed) {
          localStorage.removeItem(JUST_CLAIMED_PROMO_KEY);
        }
        setPreferredClaimedCode(normalized);
        setPromoFeedbackTone("ok");
        setPromoFeedback(`Claimed voucher ${normalized} active & deducted automatically!`);
      } else {
        try {
          const storedApplied = localStorage.getItem(APPLIED_COUPON_KEY);
          if (storedApplied) setPreferredClaimedCode(storedApplied);
        } catch {
          // ignore
        }
      }
      setClaimedCodes(readClaimedCouponCodes(user));
    };
    syncWallet();
    window.addEventListener(PROMO_WALLET_EVENT, syncWallet);
    return () => window.removeEventListener(PROMO_WALLET_EVENT, syncWallet);
  }, [isLoggedIn, user, isCartOpen]);

  const promoResult = useMemo(() => {
    return evaluateCartPromotions({
      cartItems: cart.map((item) => ({
        productId: item.product.id,
        category: item.product.category,
        priceUsd: item.product.price,
        customizationDeltaUsd: item.customization?.totalCustomizationDelta || 0,
        quantity: item.quantity,
      })),
      claimedCodes,
      preferredCode: preferredClaimedCode,
      user: user
        ? {
            id: user.id,
            email: user.email,
            role: user.role,
            company: user.company,
          }
        : null,
      offers: promoCards,
    });
  }, [cart, claimedCodes, preferredClaimedCode, user, promoCards]);

  if (!isCartOpen) return null;

  const progressPercent = Math.min(
    100,
    Math.round((promoResult.subtotalLkr / FREE_DELIVERY_THRESHOLD_LKR) * 100)
  );
  const remainingForFreeLkr = Math.max(0, FREE_DELIVERY_THRESHOLD_LKR - promoResult.subtotalLkr);
  const shippingFeeLkr =
    promoResult.subtotalLkr === 0 || promoResult.freeDeliveryUnlocked || remainingForFreeLkr === 0
      ? 0
      : STANDARD_DELIVERY_FEE_LKR;
  const estimatedTotalLkr = Math.max(
    0,
    promoResult.subtotalLkr - promoResult.totalPromoDiscountLkr + shippingFeeLkr
  );

  const handleApplyCoupon = () => {
    const raw = promoCode.trim();
    if (!raw) return;
    const normalized = normalizePromoCode(raw);
    const matched = findPromoOfferByCode(normalized, promoCards);

    if (!matched) {
      setPromoFeedbackTone("err");
      setPromoFeedback("Promo code not recognized. Try FURNISH30, FABRIC15K, SUITE36K, or WELCOME10.");
      return;
    }

    if (matched.claimMode === "AUTOMATIC") {
      setPromoFeedbackTone("ok");
      setPromoFeedback(
        `${matched.code} is an automatic promotion — it applies automatically whenever your bag meets the criteria.`
      );
      return;
    }

    if (!isLoggedIn || !user) {
      try {
        localStorage.setItem(PENDING_CLAIM_CODE_KEY, matched.code);
      } catch {
        // ignore
      }
      setIsCartOpen(false);
      navigate("/profile-login?redirect=%2Fordercart");
      return;
    }

    const updatedClaimed = persistClaimedCouponCode(matched.code, user);
    setClaimedCodes(updatedClaimed);
    setPreferredClaimedCode(matched.code);
    setPromoCode("");

    if (promoResult.subtotalLkr < matched.minSpendLkr) {
      setPromoFeedbackTone("ok");
      setPromoFeedback(
        `${matched.code} claimed! Add ${formatLkr(matched.minSpendLkr - promoResult.subtotalLkr)} more to activate.`
      );
    } else {
      setPromoFeedbackTone("ok");
      setPromoFeedback(`Claimed voucher ${matched.code} active & deducted automatically!`);
    }
  };

  const handleSaveBag = async () => {
    if (!isLoggedIn) {
      setIsCartOpen(false);
      navigate("/profile-login");
      return;
    }
    setSavingBag(true);
    setSavedNotice("");
    try {
      await AxiosConfig.post("/api/v1/commerce/cart/save", {
        title: `Showroom Bag (${cartCount} pcs)`,
        items: cart.map((c) => ({
          productId: c.product.id,
          productName: c.product.name,
          quantity: c.quantity,
          unitPrice: Math.round(c.product.price * LKR_RATE_PER_USD),
          selectedColor: c.selectedColor,
          image: c.product.image,
        })),
      });
      setSavedNotice("Bag saved to your account!");
      setTimeout(() => setSavedNotice(""), 3000);
    } catch {
      setSavedNotice("Unable to save bag snapshot.");
    } finally {
      setSavingBag(false);
    }
  };

  const handlePlaceOrder = async (e: FormEvent) => {
    e.preventDefault();
    setCheckoutError("");
    if (restrictedItems.length > 0) {
      setCheckoutError("Some items in your bag are quotation-only. Move them to Request for Quotation before checking out.");
      return;
    }
    if (!clientName.trim() || !clientEmail.trim()) {
      setCheckoutError("Please enter your full name and email address.");
      return;
    }
    setSubmitting(true);
    try {
      const idempotencyKey = `pm-bag-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      const payloadItems = cart.map((item) => ({
        productId: item.product.id,
        productName: item.product.name,
        quantity: item.quantity,
        unitPrice: Math.round(
          (item.product.price + (item.customization?.totalCustomizationDelta || 0)) *
            LKR_RATE_PER_USD
        ),
        selectedColor: item.selectedColor,
        itemType: "READY_STOCK",
      }));

      const promoSummaryParts = [
        ...promoResult.autoAppliedPromos.map(
          (p) => `${p.offer.code} (AUTO: -${formatLkr(p.discountLkr)})`
        ),
        ...(promoResult.activeClaimedPromo
          ? [
              `${promoResult.activeClaimedPromo.offer.code} (CLAIMED: -${formatLkr(
                promoResult.activeClaimedPromo.discountLkr
              )})`,
            ]
          : []),
      ];

      const res = await AxiosConfig.post<{
        success?: boolean;
        orderNumber?: string;
        data?: { orderNumber?: string };
        order?: { orderNumber?: string; OrderID?: string };
        message?: string;
      }>(
        "/api/v1/commerce/orders",
        {
          idempotencyKey,
          customerName: clientName.trim(),
          customerEmail: clientEmail.trim(),
          customerPhone: clientPhone.trim(),
          shippingAddress: [shippingStreet.trim(), shippingCity.trim()].filter(Boolean).join(", "),
          items: payloadItems,
          currency: "LKR",
          subtotal: promoResult.subtotalLkr,
          discountAmount: promoResult.totalPromoDiscountLkr,
          deliveryFee: shippingFeeLkr,
          totalAmount: estimatedTotalLkr,
          paymentPlan,
          paymentMethod,
          whiteGloveInstallation: whiteGlove,
          appliedCouponCode: promoResult.activeClaimedPromo?.offer.code,
          notes:
            promoSummaryParts.length > 0
              ? `Promotions Applied (LKR): ${promoSummaryParts.join(" + ")}`
              : "Ordered via Perry Matilda Shopping Bag (LKR)",
        },
        { headers: { "x-idempotency-key": idempotencyKey } }
      );

      const serverOrderId =
        res.data?.orderNumber ||
        res.data?.data?.orderNumber ||
        res.data?.order?.orderNumber ||
        res.data?.order?.OrderID;

      if (!res.data?.success || !serverOrderId) {
        setCheckoutError(
          res.data?.message || "Order could not be confirmed by the server. Your bag was preserved."
        );
        return;
      }

      if (promoResult.activeClaimedPromo) {
        await AxiosConfig.post(
          `/api/v1/commerce/coupons/${encodeURIComponent(promoResult.activeClaimedPromo.offer.code)}/redeem`,
          {
            userId: user?.id,
            orderNumber: serverOrderId,
            discountAmount: promoResult.claimedDiscountLkr,
          }
        ).catch(() => null);
      }

      const depositRatio = paymentPlan === "ADVANCE_30" ? 0.3 : paymentPlan === "ADVANCE_50" ? 0.5 : 1;
      setConfirmedOrder({
        orderId: serverOrderId,
        totalLkr: estimatedTotalLkr,
        depositDueLkr: Math.round(estimatedTotalLkr * depositRatio),
      });
      setStep("confirmed");
      clearCart();
      setPromoCode("");
      setPromoFeedback("");
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        "Order service is unavailable. Your bag was NOT cleared — please retry.";
      setCheckoutError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex justify-end"
      onClick={() => {
        setStep("bag");
        setIsCartOpen(false);
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-white h-full shadow-2xl flex flex-col justify-between overflow-hidden animate-slideInRight"
      >
        {/* Drawer Header */}
        <div className="px-6 py-4 border-b border-neutral-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FiShoppingBag className="text-lg text-neutral-950" />
            <h3 className="text-sm font-extrabold uppercase tracking-[0.08em] text-neutral-950 m-0">
              {step === "confirmed"
                ? "ORDER CONFIRMED"
                : step === "checkout"
                  ? "EXPRESS CHECKOUT"
                  : `SHOPPING BAG (${cartCount})`}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => {
              setStep("bag");
              setIsCartOpen(false);
            }}
            className="w-9 h-9 rounded-none border border-neutral-200 bg-white hover:bg-neutral-950 hover:text-white text-neutral-950 flex items-center justify-center transition-colors cursor-pointer"
            aria-label="Close cart"
          >
            <FiX className="text-lg" />
          </button>
        </div>

        {/* Free Shipping Progress Bar (LKR 45,000) */}
        {step !== "confirmed" && (
          <div className="bg-[#f8fafc] px-6 py-2.5 border-b border-slate-100">
            <div className="flex items-center justify-between text-xs font-semibold mb-1.5">
              {remainingForFreeLkr > 0 ? (
                <span className="text-slate-600">
                  Add <strong className="text-[#0e4b5d]">{formatLkr(remainingForFreeLkr)}</strong> more for Free Delivery
                </span>
              ) : (
                <span className="text-emerald-700 font-bold flex items-center gap-1">
                  <FiCheck /> Free Islandwide Delivery Unlocked!
                </span>
              )}
              <span className="text-slate-400 tabular-nums">{progressPercent}%</span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-slate-200 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-teal-500 to-[#0e4b5d] transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        )}

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
          {step === "confirmed" && confirmedOrder ? (
            <div className="py-10 text-center space-y-4">
              <div className="w-14 h-14 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto">
                <FiCheck className="text-2xl" />
              </div>
              <div>
                <span className="text-[11px] font-bold uppercase tracking-widest text-teal-800">
                  Showroom Reservation Confirmed
                </span>
                <h4 className="text-xl font-extrabold text-slate-900 mt-1">
                  Order {confirmedOrder.orderId}
                </h4>
                <p className="text-xs text-slate-500 mt-1">
                  Confirmation receipt has been sent to {clientEmail}.
                </p>
              </div>
              <div className="bg-[#f6f7f9] rounded-2xl p-4 text-left space-y-2 text-xs border border-slate-100">
                <div className="flex justify-between">
                  <span className="text-slate-500">Order Total</span>
                  <span className="font-bold text-slate-900 tabular-nums">
                    {formatLkr(confirmedOrder.totalLkr)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Payable Now</span>
                  <span className="font-extrabold text-[#0e4b5d] tabular-nums">
                    {formatLkr(confirmedOrder.depositDueLkr)}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  const id = confirmedOrder.orderId;
                  setStep("bag");
                  setIsCartOpen(false);
                  navigate(`/track-order/${encodeURIComponent(id)}`);
                }}
                className="w-full py-3 rounded-none bg-neutral-950 hover:bg-[#0e4b5d] text-white text-[11px] font-extrabold uppercase tracking-[0.14em] cursor-pointer transition-colors"
              >
                Track Order {confirmedOrder.orderId}
              </button>
            </div>
          ) : step === "checkout" ? (
            <form id="furnish-drawer-checkout-form" onSubmit={handlePlaceOrder} className="space-y-3.5">
              <button
                type="button"
                onClick={() => setStep("bag")}
                className="text-xs font-bold text-[#0e4b5d] hover:underline cursor-pointer bg-transparent border-0 p-0"
              >
                ← Back to Bag Items
              </button>

              <div className="space-y-2.5">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Contact &amp; Delivery Details
                </label>
                <input
                  type="text"
                  required
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder="Full Name"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#f6f7f9] border border-slate-200 text-xs sm:text-sm focus:bg-white focus:border-[#0e4b5d] focus:outline-none"
                />
                <input
                  type="email"
                  required
                  value={clientEmail}
                  onChange={(e) => setClientEmail(e.target.value)}
                  placeholder="Email Address"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#f6f7f9] border border-slate-200 text-xs sm:text-sm focus:bg-white focus:border-[#0e4b5d] focus:outline-none"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="tel"
                    value={clientPhone}
                    onChange={(e) => setClientPhone(e.target.value)}
                    placeholder="Phone Number"
                    className="w-full px-3 py-2.5 rounded-xl bg-[#f6f7f9] border border-slate-200 text-xs focus:bg-white focus:border-[#0e4b5d] focus:outline-none"
                  />
                  <input
                    type="text"
                    value={shippingCity}
                    onChange={(e) => setShippingCity(e.target.value)}
                    placeholder="City"
                    className="w-full px-3 py-2.5 rounded-xl bg-[#f6f7f9] border border-slate-200 text-xs focus:bg-white focus:border-[#0e4b5d] focus:outline-none"
                  />
                </div>
                <input
                  type="text"
                  value={shippingStreet}
                  onChange={(e) => setShippingStreet(e.target.value)}
                  placeholder="Street / Suite Delivery Address"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#f6f7f9] border border-slate-200 text-xs sm:text-sm focus:bg-white focus:border-[#0e4b5d] focus:outline-none"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Payment Schedule &amp; Method
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { id: "FULL" as const, label: "100% Full" },
                    { id: "ADVANCE_50" as const, label: "50% Deposit" },
                    { id: "ADVANCE_30" as const, label: "30% Deposit" },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setPaymentPlan(opt.id)}
                      className={`py-2 px-2 rounded-xl text-[11px] font-bold border transition-all cursor-pointer ${
                        paymentPlan === opt.id
                          ? "bg-[#0e4b5d] text-white border-[#0e4b5d]"
                          : "bg-slate-50 text-slate-700 border-slate-200"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {[
                    { id: "CARD_ONLINE" as const, label: "Card Payment" },
                    { id: "BANK_TRANSFER" as const, label: "Bank Transfer" },
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setPaymentMethod(m.id)}
                      className={`py-2 px-2 rounded-xl text-[11px] font-bold border transition-all cursor-pointer ${
                        paymentMethod === m.id
                          ? "bg-slate-900 text-white border-slate-900"
                          : "bg-slate-50 text-slate-700 border-slate-200"
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
                <label className="flex items-center gap-2 text-xs text-slate-600 pt-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={whiteGlove}
                    onChange={(e) => setWhiteGlove(e.target.checked)}
                    className="rounded border-slate-300 text-[#0e4b5d]"
                  />
                  <span>Include White-Glove Placement &amp; Assembly</span>
                </label>
              </div>

              {checkoutError && (
                <div role="alert" className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
                  {checkoutError}
                </div>
              )}
            </form>
          ) : cart.length === 0 ? (
            <div className="py-14 text-center text-slate-400 space-y-3">
              <FiShoppingBag className="text-5xl mx-auto text-slate-300" />
              <p className="text-sm font-medium">Your shopping bag is empty.</p>
              <button
                type="button"
                onClick={() => {
                  setIsCartOpen(false);
                  navigate("/shop");
                }}
                className="text-xs font-bold text-[#0e4b5d] hover:underline cursor-pointer bg-transparent border-0"
              >
                Explore Shop Collection
              </button>
            </div>
          ) : (
            <>
              {restrictedItems.length > 0 && (
                <div className="rounded-xl bg-amber-50 border border-amber-300 p-3 text-xs text-amber-950 space-y-2">
                  <div className="font-bold">
                    {restrictedItems.length} item{restrictedItems.length > 1 ? "s" : ""} require Quotation Request
                  </div>
                  <p className="text-[11px] text-amber-900 m-0">
                    Direct checkout is disabled for: {restrictedItems.map((r) => r.product.name).join(", ")}.
                  </p>
                  <button
                    type="button"
                    onClick={handleMoveRestrictedToQuote}
                    className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold cursor-pointer border-0"
                  >
                    Move to Request for Quotation
                  </button>
                </div>
              )}
              {cart.map((item) => {
                const unitUsd = item.product.price + (item.customization?.totalCustomizationDelta || 0);
                return (
                  <div
                    key={`${item.product.id}-${item.selectedColor}`}
                    className="flex items-center gap-3.5 p-3 bg-[#f6f7f9] rounded-2xl border border-slate-100"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setIsCartOpen(false);
                        navigate(`/product/${item.product.id}`);
                      }}
                      className="w-14 h-14 rounded-xl bg-white p-1 border border-slate-200 shrink-0 overflow-hidden flex items-center justify-center cursor-pointer"
                    >
                      <img
                        src={item.product.image}
                        alt={item.product.name}
                        className="w-full h-full object-contain"
                        referrerPolicy="no-referrer"
                      />
                    </button>

                    <div className="flex-1 min-w-0">
                      <h4 className="text-xs sm:text-sm font-bold text-slate-900 truncate m-0">
                        {item.product.name}
                      </h4>
                      <p className="text-[11px] text-slate-500 font-medium m-0">
                        {item.selectedColor}
                      </p>
                      <p className="text-xs font-extrabold text-[#0e4b5d] tabular-nums mt-0.5 m-0">
                        {formatPrice(unitUsd * item.quantity)}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 bg-white rounded-lg border border-slate-200 px-2 py-1">
                      <button
                        type="button"
                        onClick={() =>
                          updateCartQuantity(item.product.id, item.selectedColor, item.quantity - 1)
                        }
                        className="text-slate-500 hover:text-slate-900 p-0.5 cursor-pointer bg-transparent border-0"
                        aria-label="Decrease quantity"
                      >
                        <FiMinus className="text-xs" />
                      </button>
                      <span className="text-xs font-bold text-slate-800 w-4 text-center tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          updateCartQuantity(item.product.id, item.selectedColor, item.quantity + 1)
                        }
                        className="text-slate-500 hover:text-slate-900 p-0.5 cursor-pointer bg-transparent border-0"
                        aria-label="Increase quantity"
                      >
                        <FiPlus className="text-xs" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeFromCart(item.product.id, item.selectedColor)}
                      className="text-slate-400 hover:text-red-500 p-1 cursor-pointer bg-transparent border-0"
                      aria-label="Remove item"
                    >
                      <FiTrash2 className="text-sm" />
                    </button>
                  </div>
                );
              })}

              {/* Automatic Promotions & Claimed Wallet Section */}
              <div className="pt-2 space-y-2.5 border-t border-slate-100">
                {promoResult.autoAppliedPromos.length > 0 && (
                  <div className="rounded-xl bg-teal-50/80 border border-teal-200 p-2.5 space-y-1">
                    <div className="text-[10px] font-black uppercase tracking-wider text-teal-900 flex items-center gap-1">
                      <FiZap className="text-teal-600" />
                      <span>Automatic Promotions Applied</span>
                    </div>
                    {promoResult.autoAppliedPromos.map((ap) => (
                      <div
                        key={ap.offer.id}
                        className="flex items-center justify-between text-[11px] text-teal-900"
                      >
                        <span className="truncate pr-2">
                          <strong>{ap.offer.title}</strong> ({ap.offer.badge})
                        </span>
                        <span className="font-bold shrink-0">
                          {ap.offer.discountType === "FREE_DELIVERY"
                            ? "FREE SHIP"
                            : `-${formatLkr(ap.discountLkr)}`}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {promoResult.claimedWalletPromos.length > 0 && (
                  <div className="rounded-xl bg-indigo-50/70 border border-indigo-200 p-2.5 space-y-1.5">
                    <div className="text-[10px] font-black uppercase tracking-wider text-indigo-900 flex items-center gap-1">
                      <FiCheck className="text-indigo-600" />
                      <span>Claimed Wallet Vouchers</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {promoResult.claimedWalletPromos.map((cw) => {
                        const isSelected = promoResult.activeClaimedPromo?.offer.code === cw.offer.code;
                        return (
                          <button
                            key={cw.offer.code}
                            type="button"
                            disabled={!cw.eligible}
                            onClick={() => {
                              setPreferredClaimedCode(cw.offer.code);
                              try {
                                localStorage.setItem(APPLIED_COUPON_KEY, cw.offer.code);
                              } catch {
                                // ignore
                              }
                            }}
                            className={`px-2 py-1 rounded-lg text-[10px] font-bold border cursor-pointer transition-all ${
                              isSelected
                                ? "bg-indigo-700 text-white border-indigo-700"
                                : cw.eligible
                                ? "bg-white text-indigo-900 border-indigo-200 hover:bg-indigo-100"
                                : "bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed"
                            }`}
                            title={cw.ineligibleReason || `Save ${formatLkr(cw.discountLkr)}`}
                          >
                            {cw.offer.code} · {cw.eligible ? `-${formatLkr(cw.discountLkr)}` : cw.ineligibleReason}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {!isLoggedIn && (
                  <div className="flex items-center justify-between gap-2 rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-[11px] text-amber-900">
                    <span className="flex items-center gap-1.5">
                      <FiLock className="shrink-0 text-amber-700" />
                      <span>Sign in to claim &amp; apply wallet vouchers</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setIsCartOpen(false);
                        navigate("/profile-login?redirect=%2Fordercart");
                      }}
                      className="font-bold text-[#0e4b5d] underline bg-transparent border-0 cursor-pointer shrink-0"
                    >
                      Sign In
                    </button>
                  </div>
                )}

                {/* Manual Promo Entry */}
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <FiTag className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400 text-xs" />
                    <input
                      type="text"
                      value={promoCode}
                      onChange={(e) => setPromoCode(e.target.value)}
                      placeholder="Claim or apply code (e.g. FURNISH30)"
                      className="w-full pl-8 pr-3 py-2 rounded-none bg-white border border-neutral-300 text-xs font-semibold uppercase focus:border-neutral-950 focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleApplyCoupon}
                    className="px-4 py-2 rounded-none bg-neutral-950 hover:bg-[#0e4b5d] text-white text-[11px] font-extrabold uppercase tracking-[0.14em] transition-colors cursor-pointer"
                  >
                    Apply
                  </button>
                </div>
                {promoFeedback && (
                  <p
                    className={`text-[11px] font-semibold m-0 ${
                      promoFeedbackTone === "ok" ? "text-emerald-700" : "text-rose-600"
                    }`}
                  >
                    {promoFeedback}
                  </p>
                )}
              </div>
            </>
          )}
        </div>

        {/* Checkout Summary & Actions */}
        {cart.length > 0 && step !== "confirmed" && (
          <div className="p-5 sm:p-6 border-t border-slate-100 bg-white space-y-2.5">
            <div className="flex items-center justify-between text-xs sm:text-sm">
              <span className="text-slate-500">Subtotal</span>
              <span className="font-bold text-slate-900 tabular-nums">
                {formatLkr(promoResult.subtotalLkr)}
              </span>
            </div>
            {promoResult.autoDiscountLkr > 0 && (
              <div className="flex items-center justify-between text-xs text-teal-700 font-semibold">
                <span>Automatic Promos</span>
                <span className="tabular-nums">-{formatLkr(promoResult.autoDiscountLkr)}</span>
              </div>
            )}
            {promoResult.claimedDiscountLkr > 0 && promoResult.activeClaimedPromo && (
              <div className="flex items-center justify-between text-xs text-indigo-700 font-semibold">
                <span>Claimed ({promoResult.activeClaimedPromo.offer.code})</span>
                <span className="tabular-nums">-{formatLkr(promoResult.claimedDiscountLkr)}</span>
              </div>
            )}
            <div className="flex items-center justify-between text-xs sm:text-sm">
              <span className="text-slate-500">Delivery</span>
              <span className="font-semibold text-emerald-700 tabular-nums">
                {shippingFeeLkr === 0 ? "FREE" : formatLkr(shippingFeeLkr)}
              </span>
            </div>
            <div className="flex items-center justify-between text-base font-extrabold text-slate-900 pt-2 border-t border-slate-100">
              <span>Total</span>
              <span className="text-xl text-[#0e4b5d] tabular-nums">
                {formatLkr(estimatedTotalLkr)}
              </span>
            </div>

            {step === "bag" ? (
              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  disabled={restrictedItems.length > 0}
                  onClick={() => {
                    if (restrictedItems.length > 0) return;
                    if (promoResult.activeClaimedPromo) {
                      try {
                        localStorage.setItem(APPLIED_COUPON_KEY, promoResult.activeClaimedPromo.offer.code);
                      } catch {
                        // ignore
                      }
                    }
                    setIsCartOpen(false);
                    navigate("/checkout");
                  }}
                  className="w-full py-3.5 px-4 rounded-none bg-neutral-950 hover:bg-[#0e4b5d] disabled:opacity-50 disabled:cursor-not-allowed text-white font-extrabold text-[11px] uppercase tracking-[0.14em] flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <span>Proceed to Checkout</span>
                  <FiArrowRight className="text-sm" />
                </button>
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    disabled={savingBag}
                    onClick={handleSaveBag}
                    className="flex-1 py-2 px-2.5 rounded-none border border-neutral-300 bg-white hover:border-neutral-950 text-neutral-900 text-[10px] font-extrabold uppercase tracking-[0.1em] flex items-center justify-center gap-1 cursor-pointer transition-colors"
                  >
                    <FiBookmark className="text-xs" />
                    <span>{savingBag ? "Saving..." : isLoggedIn ? "Save" : "Sign In"}</span>
                  </button>
                  <button
                    type="button"
                    disabled={restrictedItems.length > 0}
                    onClick={() => setStep("checkout")}
                    className="flex-1 py-2 px-2.5 rounded-none border border-neutral-300 bg-white hover:border-neutral-950 disabled:opacity-50 disabled:cursor-not-allowed text-neutral-900 text-[10px] font-extrabold uppercase tracking-[0.1em] flex items-center justify-center cursor-pointer transition-colors"
                  >
                    <span>Express</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsCartOpen(false);
                      navigate("/OrderCart");
                    }}
                    className="flex-1 py-2 px-2.5 rounded-none border border-neutral-900 bg-white hover:bg-neutral-950 hover:text-white text-neutral-950 text-[10px] font-extrabold uppercase tracking-[0.1em] cursor-pointer transition-colors"
                  >
                    <span>Trade Cart →</span>
                  </button>
                </div>
                {savedNotice && (
                  <p className="text-[11px] text-center font-semibold text-teal-800 m-0">{savedNotice}</p>
                )}
              </div>
            ) : (
              <button
                type="submit"
                form="furnish-drawer-checkout-form"
                disabled={submitting}
                className="w-full py-3.5 px-4 rounded-none bg-neutral-950 hover:bg-[#0e4b5d] text-white font-extrabold text-[11px] uppercase tracking-[0.14em] flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-65"
              >
                <FiShield className="text-sm" />
                <span>
                  {submitting ? "Processing Order..." : `Confirm Order (${formatLkr(estimatedTotalLkr)})`}
                </span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
