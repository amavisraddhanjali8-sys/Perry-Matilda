import { useState, useMemo, useEffect, useRef } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { App as AntdApp } from "antd";
import {
  FiCheckCircle,
  FiTruck,
  FiCreditCard,
  FiShield,
  FiArrowRight,
  FiArrowLeft,
  FiLock,
  FiTag,
  FiCheck,
  FiPhone,
  FiMapPin,
  FiUser,
  FiMail,
  FiAlertCircle,
} from "react-icons/fi";
import { useFurniture } from "../Context/useFurniture";
import { useAuth } from "../Context/AuthContext";
import PageMetadata from "../components/PageMetadata";
import AxiosConfig from "../Context/AxiosConfig";
import { formatLkr, LKR_RATE_PER_USD } from "../../../shared/currencyHelpers";
import {
  canProductDirectCheckout,
  getUnifiedProductById,
} from "../../../shared/unifiedProductTypes";
import {
  APPLIED_COUPON_KEY,
  EXPRESS_DELIVERY_FEE_LKR,
  JUST_CLAIMED_PROMO_KEY,
  PENDING_CLAIM_CODE_KEY,
  PROMO_WALLET_EVENT,
  STANDARD_DELIVERY_FEE_LKR,
  evaluateCartPromotions,
  findPromoOfferByCode,
  normalizePromoCode,
  persistClaimedCouponCode,
  readClaimedCouponCodes,
} from "../../../shared/promoHelpers";

type Step = "shipping" | "payment" | "review";
type PaymentMethod = "card" | "paypal" | "applepay" | "bank" | "cod";

export default function Checkout() {
  const { message } = AntdApp.useApp();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user, isLoggedIn } = useAuth();
  const {
    cart,
    products,
    designProducts,
    formatPrice,
    clearCart,
    removeFromCart,
    addDesignToQuoteCart,
    promoCards,
  } = useFurniture();

  const restrictedCartItems = useMemo(
    () =>
      cart.filter((item) => {
        const unified = getUnifiedProductById(item.product.id, products, designProducts);
        return !unified || !canProductDirectCheckout(unified);
      }),
    [cart, products, designProducts]
  );

  const handleMoveRestrictedToQuotation = () => {
    restrictedCartItems.forEach((item) => {
      addDesignToQuoteCart(item.product.id);
      removeFromCart(item.product.id, item.selectedColor);
    });
    message.info("Quote-only items moved to your Request for Quotation list.");
    if (restrictedCartItems.length === cart.length) {
      navigate("/OrderCart");
    }
  };

  const [step, setStep] = useState<Step>("shipping");
  const retryOrderRef = searchParams.get("order")?.trim() || "";
  const queryCouponParam = searchParams.get("coupon")?.trim() || "";

  // Shipping Form State (populated only from signed-in user or manual input)
  const [shippingData, setShippingData] = useState({
    fullName: user?.name || "",
    email: user?.email || "",
    phone: user?.phone || "",
    address: "",
    city: "",
    state: "",
    postalCode: "",
    deliverySpeed: "standard" as "standard" | "whiteglove" | "express",
    notes: "",
  });

  // Payment Form State (never store or transmit raw card numbers / CVV)
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cod");
  const [bankRef, setBankRef] = useState("");

  // Coupon & Promo Wallet state (auto + claimed; claimable gated by auth)
  const [couponCode, setCouponCode] = useState(queryCouponParam ? normalizePromoCode(queryCouponParam) : "");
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
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [shippingError, setShippingError] = useState<string | null>(null);
  const idempotencyKeyRef = useRef<string>("");

  const getOrCreateIdempotencyKey = () => {
    if (!idempotencyKeyRef.current) {
      const rand =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      idempotencyKeyRef.current = `pm-chk-${rand}`;
    }
    return idempotencyKeyRef.current;
  };

  useEffect(() => {
    if (user?.name || user?.email || user?.phone) {
      setShippingData((prev) => ({
        ...prev,
        fullName: prev.fullName || user.name || "",
        email: prev.email || user.email || "",
        phone: prev.phone || user.phone || "",
      }));
    }
  }, [user]);

  // Honor ?coupon= query parameter (e.g. EM-019 email link)
  useEffect(() => {
    if (!queryCouponParam) return;
    const normalized = normalizePromoCode(queryCouponParam);
    setCouponCode(normalized);
    if (isLoggedIn && user) {
      const matched = findPromoOfferByCode(normalized, promoCards);
      if (matched && matched.claimMode !== "AUTOMATIC") {
        const next = persistClaimedCouponCode(matched.code, user);
        setClaimedCodes(next);
        setPreferredClaimedCode(matched.code);
      }
    }
  }, [queryCouponParam, isLoggedIn, user, promoCards]);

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
        message.success(`Claimed voucher "${normalized}" linked to your Checkout!`);
      } else {
        try {
          const stored = localStorage.getItem(APPLIED_COUPON_KEY);
          if (stored) setPreferredClaimedCode(stored);
        } catch {
          // ignore
        }
      }
      setClaimedCodes(readClaimedCouponCodes(user));
    };
    syncWallet();
    window.addEventListener(PROMO_WALLET_EVENT, syncWallet);
    return () => window.removeEventListener(PROMO_WALLET_EVENT, syncWallet);
  }, [isLoggedIn, user, message]);

  // Evaluate Automatic Promotions & Claimed Vouchers in LKR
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

  // LKR Calculations
  const deliveryFeeLkr = useMemo(() => {
    if (shippingData.deliverySpeed === "express") return EXPRESS_DELIVERY_FEE_LKR;
    if (shippingData.deliverySpeed === "whiteglove") {
      return promoResult.freeDeliveryUnlocked ? 0 : STANDARD_DELIVERY_FEE_LKR;
    }
    return 0; // Standard delivery is FREE
  }, [shippingData.deliverySpeed, promoResult.freeDeliveryUnlocked]);

  const subtotalLkr = promoResult.subtotalLkr;
  const discountAmountLkr = promoResult.totalPromoDiscountLkr;

  const totalAmountLkr = useMemo(() => {
    return Math.max(0, subtotalLkr - discountAmountLkr + deliveryFeeLkr);
  }, [subtotalLkr, discountAmountLkr, deliveryFeeLkr]);

  const handleApplyCoupon = () => {
    const clean = couponCode.trim();
    if (!clean) {
      message.warning("Please enter a promo code");
      return;
    }
    const normalized = normalizePromoCode(clean);
    const matched = findPromoOfferByCode(normalized, promoCards);

    if (!matched) {
      message.error("Invalid promo code. Try FURNISH30, FABRIC15K, SUITE36K, or WELCOME10.");
      return;
    }

    if (matched.claimMode === "AUTOMATIC") {
      message.info(`${matched.code} applies automatically whenever eligible — no code entry needed.`);
      return;
    }

    if (!isLoggedIn || !user) {
      try {
        localStorage.setItem(PENDING_CLAIM_CODE_KEY, matched.code);
      } catch {
        // ignore
      }
      message.warning(`Sign in first to claim "${matched.code}".`);
      navigate(`/profile-login?redirect=${encodeURIComponent("/checkout")}`);
      return;
    }

    const next = persistClaimedCouponCode(matched.code, user);
    setClaimedCodes(next);
    setPreferredClaimedCode(matched.code);
    setCouponCode("");
    if (subtotalLkr < matched.minSpendLkr) {
      message.info(
        `Voucher ${matched.code} claimed! Minimum order of ${formatLkr(matched.minSpendLkr)} required to activate.`
      );
    } else {
      message.success(`Voucher ${matched.code} claimed & auto-applied!`);
    }
  };

  const validateShipping = (): boolean => {
    if (!shippingData.fullName.trim() || !shippingData.email.trim() || !shippingData.phone.trim() || !shippingData.address.trim() || !shippingData.city.trim()) {
      setShippingError("Please complete recipient name, email, phone, street address, and city before continuing.");
      return false;
    }
    setShippingError(null);
    return true;
  };

  const handlePlaceOrder = async () => {
    if (cart.length === 0) {
      setSubmitError("Your shopping bag is empty. Add at least one item before placing an order.");
      return;
    }
    if (restrictedCartItems.length > 0) {
      message.warning(
        "Some items in your bag are quotation-only. Move them to Request for Quotation before checking out."
      );
      return;
    }
    if (!validateShipping()) {
      setStep("shipping");
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);
    const idempotencyKey = getOrCreateIdempotencyKey();

    try {
      const response = await AxiosConfig.post<{
        success?: boolean;
        orderNumber?: string;
        data?: { orderNumber?: string };
        order?: { orderNumber?: string };
        message?: string;
      }>(
        "/api/v1/commerce/orders",
        {
          idempotencyKey,
          customerName: shippingData.fullName.trim(),
          customerEmail: shippingData.email.trim(),
          customerPhone: shippingData.phone.trim(),
          shippingAddress: [
            shippingData.address.trim(),
            shippingData.city.trim(),
            shippingData.state.trim(),
            shippingData.postalCode.trim(),
          ]
            .filter(Boolean)
            .join(", "),
          deliverySpeed: shippingData.deliverySpeed,
          paymentMethod: paymentMethod.toUpperCase(),
          paymentReference: paymentMethod === "bank" ? bankRef.trim() || undefined : undefined,
          currency: "LKR",
          subtotal: subtotalLkr,
          discountAmount: discountAmountLkr,
          deliveryFee: deliveryFeeLkr,
          totalAmount: totalAmountLkr,
          items: cart.map((item) => ({
            productId: item.product.id,
            productName: item.product.name,
            quantity: item.quantity,
            unitPrice: Math.round(
              (item.product.price + (item.customization?.totalCustomizationDelta || 0)) *
                LKR_RATE_PER_USD
            ),
            itemType: "READY_STOCK",
          })),
          appliedCouponCode: promoResult.activeClaimedPromo?.offer.code,
          notes: shippingData.notes.trim() || undefined,
        },
        {
          headers: {
            "x-idempotency-key": idempotencyKey,
          },
        }
      );

      const serverOrderNumber =
        response.data?.orderNumber ||
        response.data?.data?.orderNumber ||
        response.data?.order?.orderNumber;

      if (!response.data?.success || !serverOrderNumber) {
        setSubmitError(
          response.data?.message ||
            "Your order could not be confirmed by the server. Your bag has been preserved — please retry."
        );
        return;
      }

      if (promoResult.activeClaimedPromo) {
        await AxiosConfig.post(
          `/api/v1/commerce/coupons/${encodeURIComponent(promoResult.activeClaimedPromo.offer.code)}/redeem`,
          {
            userId: user?.id,
            orderNumber: serverOrderNumber,
            discountAmount: promoResult.claimedDiscountLkr,
          }
        ).catch(() => null);
      }

      idempotencyKeyRef.current = "";
      clearCart();
      message.success(`Order ${serverOrderNumber} saved successfully.`);
      navigate(`/order-success/${encodeURIComponent(serverOrderNumber)}`);
    } catch (err: unknown) {
      const apiMessage =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        "Order service is currently unavailable. Your bag and entered details were NOT cleared — please retry.";
      setSubmitError(apiMessage);
      message.error(apiMessage);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="w-full min-h-screen bg-[#fafbfc] text-slate-900 pb-20">
      <PageMetadata
        title="Secure Checkout – Perry Matilda"
        description="Complete your order securely with clear payment status, custom delivery preferences, and order tracking."
        canonicalPath="/checkout"
        noIndex
      />

      {/* Checkout Header */}
      <div className="bg-white border-b border-slate-100 py-4 px-4 sm:px-8 relative z-30 shadow-xs">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link
              to="/OrderCart"
              className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700 transition-colors no-underline"
              aria-label="Back to Cart"
            >
              <FiArrowLeft />
            </Link>
            <div>
              <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 m-0">
                Checkout
              </h1>
              <span className="text-xs text-slate-500">
                Safe 256-bit SSL Encrypted Transaction
              </span>
            </div>
          </div>

          {/* Stepper Indicator */}
          <div className="flex items-center gap-2 sm:gap-6 text-xs sm:text-sm font-semibold">
            <div
              className={`flex items-center gap-2 ${
                step === "shipping"
                  ? "text-[#0e4b5d] font-bold"
                  : "text-slate-400"
              }`}
            >
              <span
                className={`w-6 h-6 rounded-full flex items-center justify-center text-xs ${
                  step === "shipping"
                    ? "bg-[#0e4b5d] text-white"
                    : "bg-slate-200 text-slate-600"
                }`}
              >
                1
              </span>
              <span className="hidden sm:inline">Shipping</span>
            </div>
            <div className="w-6 h-px bg-slate-200" />
            <div
              className={`flex items-center gap-2 ${
                step === "payment"
                  ? "text-[#0e4b5d] font-bold"
                  : "text-slate-400"
              }`}
            >
              <span
                className={`w-6 h-6 rounded-full flex items-center justify-center text-xs ${
                  step === "payment"
                    ? "bg-[#0e4b5d] text-white"
                    : "bg-slate-200 text-slate-600"
                }`}
              >
                2
              </span>
              <span className="hidden sm:inline">Payment</span>
            </div>
            <div className="w-6 h-px bg-slate-200" />
            <div
              className={`flex items-center gap-2 ${
                step === "review"
                  ? "text-[#0e4b5d] font-bold"
                  : "text-slate-400"
              }`}
            >
              <span
                className={`w-6 h-6 rounded-full flex items-center justify-center text-xs ${
                  step === "review"
                    ? "bg-[#0e4b5d] text-white"
                    : "bg-slate-200 text-slate-600"
                }`}
              >
                3
              </span>
              <span className="hidden sm:inline">Confirmation</span>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {retryOrderRef && (
          <div className="mb-6 rounded-2xl border border-sky-200 bg-sky-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-sky-950">
            <div>
              <strong className="block text-sm">Referenced Order: {retryOrderRef}</strong>
              <span>
                Online payment settlement is pending verification. Review the saved order status or continue with a new order below.
              </span>
            </div>
            <Link
              to={`/track-order/${encodeURIComponent(retryOrderRef)}`}
              className="px-4 py-2 rounded-xl bg-[#0e4b5d] text-white font-bold no-underline shrink-0"
            >
              View Order Status
            </Link>
          </div>
        )}
        {restrictedCartItems.length > 0 && (
          <div className="mb-6 rounded-2xl border border-amber-300 bg-amber-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs text-amber-950 space-y-1">
              <div className="font-extrabold text-sm">
                Direct Checkout Not Allowed for {restrictedCartItems.length} Item
                {restrictedCartItems.length > 1 ? "s" : ""}
              </div>
              <p className="m-0 text-amber-900">
                The following products can only be requested for quotation:{" "}
                <strong>{restrictedCartItems.map((i) => i.product.name).join(", ")}</strong>.
              </p>
            </div>
            <button
              type="button"
              onClick={handleMoveRestrictedToQuotation}
              className="px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer border-0 shrink-0"
            >
              Move to Request for Quotation
            </button>
          </div>
        )}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Main Checkout Form Column */}
          <div className="lg:col-span-7 space-y-6">
            {/* STEP 1: SHIPPING ADDRESS */}
            {step === "shipping" && (
              <div className="bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-8 shadow-sm space-y-6">
                <div>
                  <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">
                    Shipping &amp; Delivery Details
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-500 mt-1">
                    Please specify the installation or drop-off destination.
                  </p>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                      Full Recipient Name
                    </label>
                    <div className="relative">
                      <FiUser className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        value={shippingData.fullName}
                        onChange={(e) =>
                          setShippingData({ ...shippingData, fullName: e.target.value })
                        }
                        className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0e4b5d]/30"
                        placeholder="e.g. Sarah Ahmed"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                        Email Address
                      </label>
                      <div className="relative">
                        <FiMail className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          type="email"
                          value={shippingData.email}
                          onChange={(e) =>
                            setShippingData({ ...shippingData, email: e.target.value })
                          }
                          className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0e4b5d]/30"
                          placeholder="client@domain.com"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                        Phone Number
                      </label>
                      <div className="relative">
                        <FiPhone className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          type="tel"
                          value={shippingData.phone}
                          onChange={(e) =>
                            setShippingData({ ...shippingData, phone: e.target.value })
                          }
                          className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0e4b5d]/30"
                          placeholder="+94 77 123 4567"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                      Delivery Street Address
                    </label>
                    <div className="relative">
                      <FiMapPin className="absolute left-3.5 top-3 text-slate-400" />
                      <textarea
                        rows={2}
                        value={shippingData.address}
                        onChange={(e) =>
                          setShippingData({ ...shippingData, address: e.target.value })
                        }
                        className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0e4b5d]/30"
                        placeholder="Street number, building, floor, apartment"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                        City
                      </label>
                      <input
                        type="text"
                        value={shippingData.city}
                        onChange={(e) =>
                          setShippingData({ ...shippingData, city: e.target.value })
                        }
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0e4b5d]/30"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                        State / Province
                      </label>
                      <input
                        type="text"
                        value={shippingData.state}
                        onChange={(e) =>
                          setShippingData({ ...shippingData, state: e.target.value })
                        }
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0e4b5d]/30"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                        Postal Code
                      </label>
                      <input
                        type="text"
                        value={shippingData.postalCode}
                        onChange={(e) =>
                          setShippingData({ ...shippingData, postalCode: e.target.value })
                        }
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0e4b5d]/30"
                      />
                    </div>
                  </div>
                </div>

                {/* Delivery Method Options */}
                <div className="pt-4 border-t border-slate-100 space-y-3">
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                    Select Delivery Experience
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        setShippingData({ ...shippingData, deliverySpeed: "standard" })
                      }
                      className={`p-4 rounded-2xl border text-left cursor-pointer transition-all ${
                        shippingData.deliverySpeed === "standard"
                          ? "border-[#0e4b5d] bg-[#0e4b5d]/5 ring-1 ring-[#0e4b5d]"
                          : "border-slate-200 hover:border-slate-300 bg-white"
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-bold text-sm text-slate-900">Standard</span>
                        <span className="text-xs font-bold text-emerald-600">FREE</span>
                      </div>
                      <p className="text-[11px] text-slate-500 m-0">3–5 business days</p>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setShippingData({ ...shippingData, deliverySpeed: "whiteglove" })
                      }
                      className={`p-4 rounded-2xl border text-left cursor-pointer transition-all ${
                        shippingData.deliverySpeed === "whiteglove"
                          ? "border-[#0e4b5d] bg-[#0e4b5d]/5 ring-1 ring-[#0e4b5d]"
                          : "border-slate-200 hover:border-slate-300 bg-white"
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-bold text-sm text-slate-900">White-Glove</span>
                        <span className="text-xs font-bold text-[#0e4b5d]">
                          {promoResult.freeDeliveryUnlocked ? "FREE" : formatLkr(STANDARD_DELIVERY_FEE_LKR)}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 m-0">
                        Room placement &amp; assembly
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setShippingData({ ...shippingData, deliverySpeed: "express" })
                      }
                      className={`p-4 rounded-2xl border text-left cursor-pointer transition-all ${
                        shippingData.deliverySpeed === "express"
                          ? "border-[#0e4b5d] bg-[#0e4b5d]/5 ring-1 ring-[#0e4b5d]"
                          : "border-slate-200 hover:border-slate-300 bg-white"
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-bold text-sm text-slate-900">Express Priority</span>
                        <span className="text-xs font-bold text-[#0e4b5d]">{formatLkr(EXPRESS_DELIVERY_FEE_LKR)}</span>
                      </div>
                      <p className="text-[11px] text-slate-500 m-0">48-hour delivery</p>
                    </button>
                  </div>
                </div>

                {shippingError && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
                    <FiAlertCircle className="shrink-0" />
                    <span>{shippingError}</span>
                  </div>
                )}

                <div className="pt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      if (validateShipping()) setStep("payment");
                    }}
                    className="px-8 py-3 rounded-xl bg-[#0e4b5d] hover:bg-[#09323e] text-white font-bold text-sm flex items-center gap-2 cursor-pointer transition-colors shadow-sm"
                  >
                    <span>Continue to Payment</span>
                    <FiArrowRight />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 2: PAYMENT METHOD */}
            {step === "payment" && (
              <div className="bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-8 shadow-sm space-y-6">
                <div>
                  <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">
                    Payment Method
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-500 mt-1">
                    Select your preferred payment gateway. All transactions are PCI-DSS certified.
                  </p>
                </div>

                {/* Gateway Selector Tabs */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    { id: "card" as const, label: "Credit/Debit Card", icon: FiCreditCard },
                    { id: "applepay" as const, label: "Apple / G-Pay", icon: FiLock },
                    { id: "bank" as const, label: "Direct Wire", icon: FiShield },
                    { id: "cod" as const, label: "Pay on Delivery", icon: FiTruck },
                  ].map((m) => {
                    const Icon = m.icon;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setPaymentMethod(m.id)}
                        className={`p-3.5 rounded-2xl border text-center flex flex-col items-center justify-center gap-2 cursor-pointer transition-all ${
                          paymentMethod === m.id
                            ? "border-[#0e4b5d] bg-[#0e4b5d]/5 text-[#0e4b5d] font-bold shadow-xs"
                            : "border-slate-200 text-slate-600 hover:border-slate-300 bg-white"
                        }`}
                      >
                        <Icon className="text-xl" />
                        <span className="text-xs">{m.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Card / Wallet notice (never collect raw card numbers without a hosted provider) */}
                {paymentMethod === "card" && (
                  <div className="p-4 rounded-2xl bg-sky-50 border border-sky-200 text-xs text-sky-950 space-y-1.5">
                    <p className="font-bold m-0">Card Payment (Pending Hosted Verification)</p>
                    <p className="m-0 text-sky-900">
                      For your security, Perry Matilda does not collect or store card numbers or CVV codes directly on this form. Your order will be placed as <strong>Unpaid / Awaiting Payment Verification</strong> until confirmed via our payment gateway or finance desk.
                    </p>
                  </div>
                )}

                {paymentMethod === "bank" && (
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-2">
                    <p className="font-bold text-slate-900 m-0">Bank Transfer (Remains Unpaid Until Verified)</p>
                    <p className="m-0 text-slate-500 text-[11px]">
                      Enter your bank transfer reference below if you have already remitted payment. Our finance team will verify funds before marking the order paid.
                    </p>
                    <input
                      type="text"
                      placeholder="Optional bank transfer reference"
                      value={bankRef}
                      onChange={(e) => setBankRef(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-xs"
                    />
                  </div>
                )}

                {paymentMethod === "applepay" && (
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-800 space-y-1">
                    <p className="font-bold m-0">Digital Wallet (Awaiting Provider Verification)</p>
                    <p className="text-slate-600 m-0">
                      Your order will remain unpaid until wallet authorization is verified by the payment provider.
                    </p>
                  </div>
                )}

                {paymentMethod === "cod" && (
                  <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1">
                    <p className="font-bold m-0">Pay Upon Delivery &amp; Inspection</p>
                    <p className="m-0">
                      Your order will be recorded as <strong>Unpaid (Pay on Delivery)</strong>. Payment is collected when your order arrives{shippingData.phone ? ` (contact: ${shippingData.phone})` : ""}.
                    </p>
                  </div>
                )}

                <div className="pt-4 flex items-center justify-between border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setStep("shipping")}
                    className="px-5 py-2.5 rounded-xl border border-slate-200 text-slate-700 font-semibold text-xs hover:bg-slate-50 cursor-pointer"
                  >
                    Back to Shipping
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep("review")}
                    className="px-8 py-3 rounded-xl bg-[#0e4b5d] hover:bg-[#09323e] text-white font-bold text-sm flex items-center gap-2 cursor-pointer transition-colors shadow-sm"
                  >
                    <span>Review Order</span>
                    <FiArrowRight />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 3: ORDER REVIEW & CONFIRM */}
            {step === "review" && (
              <div className="bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-8 shadow-sm space-y-6">
                <div>
                  <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">
                    Review &amp; Place Order
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-500 mt-1">
                    Verify recipient, destination, and selected pieces before confirming.
                  </p>
                </div>

                {/* Recap Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 text-xs space-y-1">
                    <span className="font-bold text-slate-800 uppercase tracking-wider text-[10px] block">
                      Deliver To:
                    </span>
                    <p className="font-bold text-slate-900 text-sm m-0">{shippingData.fullName}</p>
                    <p className="text-slate-600 m-0">{shippingData.address}</p>
                    <p className="text-slate-600 m-0">
                      {shippingData.city}, {shippingData.state} {shippingData.postalCode}
                    </p>
                    <p className="text-slate-500 m-0 pt-1">{shippingData.phone}</p>
                  </div>

                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 text-xs space-y-1">
                    <span className="font-bold text-slate-800 uppercase tracking-wider text-[10px] block">
                      Payment &amp; Delivery Speed:
                    </span>
                    <p className="font-bold text-slate-900 text-sm m-0 uppercase">
                      {paymentMethod === "card"
                        ? "Card (Awaiting Verification)"
                        : paymentMethod === "applepay"
                        ? "Digital Wallet (Awaiting Verification)"
                        : paymentMethod === "bank"
                        ? "Bank Transfer (Pending Verification)"
                        : "Pay on Delivery (Unpaid)"}
                    </p>
                    <p className="text-slate-600 m-0 capitalize">
                      Speed: {shippingData.deliverySpeed} Delivery
                    </p>
                    <div className="pt-2 flex items-center gap-1.5 text-amber-700 font-semibold text-[11px]">
                      <FiCheckCircle />
                      <span>Payment status remains Unpaid until verified</span>
                    </div>
                  </div>
                </div>

                {submitError && (
                  <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 text-xs flex items-start gap-2">
                    <FiAlertCircle className="text-base shrink-0 mt-0.5" />
                    <div>
                      <strong className="block">Order not confirmed</strong>
                      <span>{submitError}</span>
                    </div>
                  </div>
                )}

                <div className="pt-4 flex items-center justify-between border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setStep("payment")}
                    className="px-5 py-2.5 rounded-xl border border-slate-200 text-slate-700 font-semibold text-xs hover:bg-slate-50 cursor-pointer"
                  >
                    Back to Payment
                  </button>
                  <button
                    type="button"
                    disabled={isSubmitting || restrictedCartItems.length > 0 || cart.length === 0}
                    onClick={handlePlaceOrder}
                    className="px-8 py-3.5 rounded-xl bg-gradient-to-r from-[#0e4b5d] to-[#00A88F] hover:opacity-95 text-white font-extrabold text-sm flex items-center gap-2 cursor-pointer transition-all shadow-md disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <FiLock />
                    <span>
                      {isSubmitting
                        ? "Saving Order..."
                        : paymentMethod === "cod"
                        ? `Confirm Order (${formatLkr(totalAmountLkr)})`
                        : `Place Order (${formatLkr(totalAmountLkr)} Due)`}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Right Summary Column */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-sm space-y-5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="font-extrabold text-base text-slate-900 m-0">
                  Order Summary ({cart.reduce((a, b) => a + b.quantity, 0)} items)
                </h3>
                <Link
                  to="/shop"
                  className="text-xs font-semibold text-[#0e4b5d] hover:underline no-underline"
                >
                  Edit Bag
                </Link>
              </div>

              {/* Items List */}
              <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
                {cart.length === 0 ? (
                  <div className="text-xs text-slate-500 py-3 text-center">
                    No items in bag. Add pieces from the showroom to proceed.
                  </div>
                ) : (
                  cart.map((item) => (
                    <div
                      key={`${item.product.id}-${item.selectedColor}`}
                      className="flex items-center gap-3 py-2 border-b border-slate-50 last:border-0"
                    >
                      <img
                        src={item.product.image}
                        alt={item.product.name}
                        className="w-14 h-14 rounded-xl object-cover bg-slate-100 shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <h4 className="text-xs font-bold text-slate-900 truncate m-0">
                          {item.product.name}
                        </h4>
                        <p className="text-[11px] text-slate-500 m-0 capitalize">
                          {item.selectedColor} · Qty {item.quantity}
                        </p>
                      </div>
                      <div className="text-right">
                        <span className="text-xs font-extrabold text-slate-900 tabular-nums">
                          {formatPrice((item.product.price + (item.customization?.totalCustomizationDelta || 0)) * item.quantity)}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Automatic Promotions & Claimed Voucher Summary */}
              {promoResult.autoAppliedPromos.length > 0 && (
                <div className="rounded-xl bg-teal-50/80 border border-teal-200 p-3 space-y-1 text-xs">
                  <span className="text-[10px] font-black uppercase tracking-wider text-teal-900 block">
                    Automatic Promotions Applied
                  </span>
                  {promoResult.autoAppliedPromos.map((ap) => (
                    <div key={ap.offer.id} className="flex items-center justify-between text-teal-900">
                      <span>{ap.offer.title}</span>
                      <span className="font-bold">
                        {ap.offer.discountType === "FREE_DELIVERY" ? "FREE SHIP" : `-${formatLkr(ap.discountLkr)}`}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* Claimed Wallet Vouchers */}
              {promoResult.claimedWalletPromos.length > 0 && (
                <div className="rounded-xl bg-indigo-50/70 border border-indigo-200 p-3 space-y-1.5">
                  <span className="text-[10px] font-black uppercase tracking-wider text-indigo-900 block">
                    Claimed Wallet Vouchers
                  </span>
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
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer transition-all ${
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
                    onClick={() => navigate("/profile-login?redirect=%2Fcheckout")}
                    className="font-bold text-[#0e4b5d] underline bg-transparent border-0 cursor-pointer shrink-0"
                  >
                    Sign In
                  </button>
                </div>
              )}

              {/* Voucher Input */}
              <div className="pt-2 border-t border-slate-100">
                <label className="text-xs font-bold text-slate-700 block mb-1.5">
                  Claimed Wallet Voucher
                </label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <FiTag className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={couponCode}
                      onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                      placeholder="e.g. FURNISH30"
                      className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs font-mono font-bold uppercase focus:outline-none focus:ring-1 focus:ring-[#0e4b5d]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleApplyCoupon}
                    className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
                  >
                    {isLoggedIn ? "Apply" : "Claim"}
                  </button>
                </div>

                {promoResult.activeClaimedPromo && (
                  <div className="mt-2 flex items-center justify-between text-xs text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-xl border border-emerald-200">
                    <span className="inline-flex items-center gap-1 font-semibold">
                      <FiCheck />
                      <span>
                        {promoResult.activeClaimedPromo.offer.code} applied (-
                        {formatLkr(promoResult.claimedDiscountLkr)})
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setPreferredClaimedCode(null)}
                      className="text-red-500 hover:text-red-700 border-0 bg-transparent cursor-pointer font-bold"
                    >
                      ✕
                    </button>
                  </div>
                )}
              </div>

              {/* Financial Calculation Lines (Strictly LKR) */}
              <div className="pt-3 border-t border-slate-100 space-y-2 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal:</span>
                  <span className="font-bold text-slate-900 tabular-nums">
                    {formatLkr(subtotalLkr)}
                  </span>
                </div>
                {promoResult.autoDiscountLkr > 0 && (
                  <div className="flex justify-between text-teal-700 font-semibold">
                    <span>Auto Promotions:</span>
                    <span className="tabular-nums">-{formatLkr(promoResult.autoDiscountLkr)}</span>
                  </div>
                )}
                {promoResult.claimedDiscountLkr > 0 && promoResult.activeClaimedPromo && (
                  <div className="flex justify-between text-emerald-700 font-semibold">
                    <span>Claimed ({promoResult.activeClaimedPromo.offer.code}):</span>
                    <span className="tabular-nums">-{formatLkr(promoResult.claimedDiscountLkr)}</span>
                  </div>
                )}
                <div className="flex justify-between text-slate-600">
                  <span>Estimated Delivery:</span>
                  <span className="font-bold text-slate-900 tabular-nums">
                    {deliveryFeeLkr === 0 ? "FREE" : formatLkr(deliveryFeeLkr)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Taxes &amp; Duties:</span>
                  <span className="font-bold text-slate-900 tabular-nums">Included</span>
                </div>
                <div className="pt-3 border-t border-slate-200 flex justify-between items-baseline">
                  <span className="text-sm font-extrabold text-slate-900">Total Due:</span>
                  <span className="text-2xl font-black text-[#0e4b5d] tabular-nums">
                    {formatLkr(totalAmountLkr)}
                  </span>
                </div>
              </div>

              {/* Guarantee badges */}
              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 text-[11px] text-slate-500">
                <div className="flex items-center gap-1.5">
                  <FiShield className="text-teal-600" />
                  <span>30-Day Money Back</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <FiTruck className="text-teal-600" />
                  <span>Free White-Glove Support</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
