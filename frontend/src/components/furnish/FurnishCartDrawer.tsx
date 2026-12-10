import { useEffect, useState, type FormEvent } from "react";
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
} from "react-icons/fi";
import AxiosConfig from "../../Context/AxiosConfig";
import { useFurniture } from "../../Context/useFurniture";
import { useAuth } from "../../Context/AuthContext";

export default function FurnishCartDrawer() {
  const navigate = useNavigate();
  const { user, isLoggedIn } = useAuth();
  const {
    cart,
    cartCount,
    cartSubtotal,
    promotions,
    removeFromCart,
    updateCartQuantity,
    clearCart,
    isCartOpen,
    setIsCartOpen,
  } = useFurniture();

  const [promoCode, setPromoCode] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discountAmount: number } | null>(null);
  const [promoFeedback, setPromoFeedback] = useState("");
  const [validatingCoupon, setValidatingCoupon] = useState(false);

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
    total: number;
    depositDue: number;
  } | null>(null);

  useEffect(() => {
    if (user?.name && !clientName) setClientName(user.name);
    if (user?.email && !clientEmail) setClientEmail(user.email);
    if (user?.phone && !clientPhone) setClientPhone(user.phone);
  }, [user, clientName, clientEmail, clientPhone]);

  useEffect(() => {
    if (!isCartOpen) return;
    const storedCoupon = localStorage.getItem("applied_coupon");
    if (storedCoupon && !appliedCoupon && !promoCode) {
      setPromoCode(storedCoupon);
      if (cartSubtotal > 0) {
        setValidatingCoupon(true);
        AxiosConfig.post<{
          success: boolean;
          discountAmount?: number;
          error?: string;
          coupon?: { code: string };
        }>("/api/v1/commerce/coupons/validate", {
          code: storedCoupon,
          orderAmount: cartSubtotal,
          customerId: user?.id || null,
        })
          .then((res) => {
            if (res.data?.success && res.data.coupon) {
              setAppliedCoupon({
                code: res.data.coupon.code,
                discountAmount: Number(res.data.discountAmount || 0),
              });
              setPromoFeedback(
                `Claimed voucher applied: ${res.data.coupon.code} (-$${Number(res.data.discountAmount || 0).toFixed(2)})`
              );
            }
          })
          .catch(() => {})
          .finally(() => setValidatingCoupon(false));
      }
    }
  }, [isCartOpen, cartSubtotal, user?.id, appliedCoupon, promoCode]);

  if (!isCartOpen) return null;

  const freeShippingThreshold = 150;
  const progressPercent = Math.min(100, Math.round((cartSubtotal / freeShippingThreshold) * 100));
  const remainingForFree = Math.max(0, freeShippingThreshold - cartSubtotal);
  const shippingFee = remainingForFree === 0 || cartSubtotal === 0 ? 0 : 25;
  const discountAmount = appliedCoupon ? Math.min(cartSubtotal, appliedCoupon.discountAmount) : 0;
  const estimatedTotal = Math.max(0, cartSubtotal - discountAmount + shippingFee);

  const handleApplyCoupon = async () => {
    const code = promoCode.trim().toUpperCase();
    if (!code) return;
    setValidatingCoupon(true);
    setPromoFeedback("");
    try {
      const res = await AxiosConfig.post<{
        success: boolean;
        discountAmount?: number;
        error?: string;
        coupon?: { code: string };
      }>("/api/v1/commerce/coupons/validate", {
        code,
        orderAmount: cartSubtotal,
        customerId: user?.id || null,
      });
      if (res.data?.success && res.data.coupon) {
        setAppliedCoupon({
          code: res.data.coupon.code,
          discountAmount: Number(res.data.discountAmount || 0),
        });
        setPromoFeedback(`Applied ${res.data.coupon.code} (-$${Number(res.data.discountAmount || 0).toFixed(2)})`);
      } else {
        setAppliedCoupon(null);
        setPromoFeedback(res.data?.error || "Coupon not eligible for this bag.");
      }
    } catch {
      setPromoFeedback("Could not validate promo code right now.");
    } finally {
      setValidatingCoupon(false);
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
          unitPrice: c.product.price,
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
    if (!clientName.trim() || !clientEmail.trim()) {
      setCheckoutError("Please enter your full name and email address.");
      return;
    }
    setSubmitting(true);
    try {
      const payloadItems = cart.map((item) => ({
        productId: item.product.id,
        productName: item.product.name,
        image: item.product.image,
        selectedColor: item.selectedColor,
        quantity: item.quantity,
        basePrice: item.product.price,
        customization: item.customization,
      }));

      const res = await AxiosConfig.post<{
        order?: { OrderID: string; depositAmount?: number; totalAmount?: number };
        calculation?: { totalOrderAmount: number; depositRequired: number };
      }>("/api/commerce/checkout", {
        clientName: clientName.trim(),
        clientEmail: clientEmail.trim(),
        clientPhone: clientPhone.trim(),
        items: payloadItems,
        paymentPlan,
        paymentMethod,
        whiteGloveInstallation: whiteGlove,
        shippingAddress: {
          street: shippingStreet.trim() || "Showroom Delivery Address",
          city: shippingCity.trim() || "Colombo",
        },
        notes: appliedCoupon
          ? `Applied Promo Code: ${appliedCoupon.code} (-$${discountAmount.toFixed(2)})`
          : "Ordered via Furnish Shopping Bag",
      });

      if (appliedCoupon) {
        await AxiosConfig.post(`/api/v1/commerce/coupons/${appliedCoupon.code}/redeem`, {
          userId: user?.id || 1,
          orderNumber: res.data?.order?.OrderID,
          discountAmount,
        }).catch(() => null);
      }

      setConfirmedOrder({
        orderId: res.data?.order?.OrderID || `ORD-${Date.now().toString().slice(-6)}`,
        total: Number(res.data?.calculation?.totalOrderAmount ?? estimatedTotal),
        depositDue: Number(res.data?.calculation?.depositRequired ?? estimatedTotal),
      });
      setStep("confirmed");
      clearCart();
      setAppliedCoupon(null);
      setPromoCode("");
      setPromoFeedback("");
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        "Checkout failed. Please check your details and try again.";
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
        <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FiShoppingBag className="text-xl text-[#0e4b5d]" />
            <h3 className="text-lg font-bold text-slate-900">
              {step === "confirmed"
                ? "Order Confirmed"
                : step === "checkout"
                  ? "Express Checkout"
                  : `Shopping Bag (${cartCount})`}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => {
              setStep("bag");
              setIsCartOpen(false);
            }}
            className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center transition-colors cursor-pointer"
            aria-label="Close cart"
          >
            <FiX className="text-lg" />
          </button>
        </div>

        {/* Free Shipping Progress Bar */}
        {step !== "confirmed" && (
          <div className="bg-[#f8fafc] px-6 py-3 border-b border-slate-100">
            <div className="flex items-center justify-between text-xs font-semibold mb-1.5">
              {remainingForFree > 0 ? (
                <span className="text-slate-600">
                  Add <strong className="text-[#0e4b5d]">${remainingForFree.toFixed(2)}</strong> more for Free White Glove Shipping
                </span>
              ) : (
                <span className="text-emerald-700 font-bold flex items-center gap-1">
                  <FiCheck /> You unlocked Free White Glove Shipping!
                </span>
              )}
              <span className="text-slate-400 tabular-nums">{progressPercent}%</span>
            </div>
            <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-teal-500 to-[#0e4b5d] transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        )}

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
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
                  Confirmation receipt and studio schedule have been sent to {clientEmail}.
                </p>
              </div>
              <div className="bg-[#f6f7f9] rounded-2xl p-4 text-left space-y-2 text-xs border border-slate-100">
                <div className="flex justify-between">
                  <span className="text-slate-500">Order Total</span>
                  <span className="font-bold text-slate-900 tabular-nums">${confirmedOrder.total.toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Deposit / Payable Now</span>
                  <span className="font-extrabold text-[#0e4b5d] tabular-nums">${confirmedOrder.depositDue.toFixed(2)}</span>
                </div>
              </div>
              <div className="flex flex-col gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setStep("bag");
                    setIsCartOpen(false);
                    navigate(isLoggedIn ? "/profile" : "/shop");
                  }}
                  className="w-full py-3 rounded-xl bg-[#0e4b5d] hover:bg-[#09323e] text-white text-xs font-bold cursor-pointer"
                >
                  {isLoggedIn ? "Track in My Orders" : "Continue Shopping"}
                </button>
              </div>
            </div>
          ) : step === "checkout" ? (
            <form id="furnish-drawer-checkout-form" onSubmit={handlePlaceOrder} className="space-y-3.5">
              <button
                type="button"
                onClick={() => setStep("bag")}
                className="text-xs font-bold text-[#0e4b5d] hover:underline cursor-pointer"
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
            <div className="py-16 text-center text-slate-400 space-y-3">
              <FiShoppingBag className="text-5xl mx-auto text-slate-300" />
              <p className="text-sm font-medium">Your shopping bag is empty.</p>
              <button
                type="button"
                onClick={() => {
                  setIsCartOpen(false);
                  navigate("/shop");
                }}
                className="text-xs font-bold text-[#0e4b5d] hover:underline cursor-pointer"
              >
                Explore Shop Collection
              </button>
            </div>
          ) : (
            <>
              {cart.map((item) => (
                <div
                  key={`${item.product.id}-${item.selectedColor}`}
                  className="flex items-center gap-4 p-3 bg-[#f6f7f9] rounded-2xl border border-slate-100"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setIsCartOpen(false);
                      navigate(`/product/${item.product.id}`);
                    }}
                    className="w-16 h-16 rounded-xl bg-white p-1 border border-slate-200 shrink-0 overflow-hidden flex items-center justify-center cursor-pointer"
                  >
                    <img
                      src={item.product.image}
                      alt={item.product.name}
                      className="w-full h-full object-contain"
                      referrerPolicy="no-referrer"
                    />
                  </button>

                  <div className="flex-1 min-w-0">
                    <h4 className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                      {item.product.name}
                    </h4>
                    <p className="text-[11px] text-slate-500 font-medium">
                      {item.selectedColor}
                    </p>
                    <p className="text-xs font-extrabold text-[#0e4b5d] tabular-nums mt-0.5">
                      ${(item.product.price * item.quantity).toFixed(2)}
                    </p>
                  </div>

                  {/* Quantity Stepper */}
                  <div className="flex items-center gap-1.5 bg-white rounded-lg border border-slate-200 px-2 py-1">
                    <button
                      type="button"
                      onClick={() =>
                        updateCartQuantity(
                          item.product.id,
                          item.selectedColor,
                          item.quantity - 1
                        )
                      }
                      className="text-slate-500 hover:text-slate-900 p-0.5 cursor-pointer"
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
                        updateCartQuantity(
                          item.product.id,
                          item.selectedColor,
                          item.quantity + 1
                        )
                      }
                      className="text-slate-500 hover:text-slate-900 p-0.5 cursor-pointer"
                      aria-label="Increase quantity"
                    >
                      <FiPlus className="text-xs" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      removeFromCart(item.product.id, item.selectedColor)
                    }
                    className="text-slate-400 hover:text-red-500 p-1 cursor-pointer"
                    aria-label="Remove item"
                  >
                    <FiTrash2 className="text-sm" />
                  </button>
                </div>
              ))}

              {/* Promo Code Box */}
              <div className="pt-2 space-y-2">
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <FiTag className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs" />
                    <input
                      type="text"
                      value={promoCode}
                      onChange={(e) => setPromoCode(e.target.value)}
                      placeholder="Promo code (e.g. FURNISH30)"
                      className="w-full pl-8 pr-3 py-2 rounded-xl bg-[#f6f7f9] border border-slate-200 text-xs font-semibold uppercase focus:bg-white focus:border-[#0e4b5d] focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={validatingCoupon}
                    onClick={handleApplyCoupon}
                    className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-[#0e4b5d] text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {validatingCoupon ? "..." : "Apply"}
                  </button>
                </div>
                {promoFeedback && (
                  <p className={`text-[11px] font-semibold ${appliedCoupon ? "text-emerald-700" : "text-rose-600"}`}>
                    {promoFeedback}
                  </p>
                )}
                {promotions.length > 0 && !appliedCoupon && (
                  <div className="text-[11px] text-teal-800 bg-teal-50/70 border border-teal-100 rounded-xl px-3 py-2">
                    Active Privilege: <strong>{promotions[0].name}</strong>
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Checkout Summary & Actions */}
        {cart.length > 0 && step !== "confirmed" && (
          <div className="p-6 border-t border-slate-100 bg-white space-y-3">
            <div className="flex items-center justify-between text-xs sm:text-sm">
              <span className="text-slate-500">Subtotal</span>
              <span className="font-bold text-slate-900 tabular-nums">
                ${cartSubtotal.toFixed(2)}
              </span>
            </div>
            {discountAmount > 0 && (
              <div className="flex items-center justify-between text-xs sm:text-sm text-emerald-700 font-semibold">
                <span>Promo ({appliedCoupon?.code})</span>
                <span className="tabular-nums">-${discountAmount.toFixed(2)}</span>
              </div>
            )}
            <div className="flex items-center justify-between text-xs sm:text-sm">
              <span className="text-slate-500">Estimated Delivery</span>
              <span className="font-semibold text-emerald-700 tabular-nums">
                {shippingFee === 0 ? "FREE" : `$${shippingFee.toFixed(2)}`}
              </span>
            </div>
            <div className="flex items-center justify-between text-base font-extrabold text-slate-900 pt-2 border-t border-slate-100">
              <span>Total</span>
              <span className="text-xl text-[#0e4b5d] tabular-nums">
                ${estimatedTotal.toFixed(2)}
              </span>
            </div>

            {step === "bag" ? (
              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setIsCartOpen(false);
                    navigate("/checkout");
                  }}
                  className="w-full py-3.5 px-4 rounded-xl bg-[#0e4b5d] hover:bg-[#09323e] text-white font-bold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer shadow-md"
                >
                  <span>Proceed to Checkout</span>
                  <FiArrowRight className="text-base" />
                </button>
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    disabled={savingBag}
                    onClick={handleSaveBag}
                    className="flex-1 py-2 px-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <FiBookmark className="text-xs text-[#0e4b5d]" />
                    <span>{savingBag ? "Saving..." : isLoggedIn ? "Save" : "Sign In to Save"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep("checkout")}
                    className="flex-1 py-2 px-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold flex items-center justify-center cursor-pointer"
                  >
                    <span>Express</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsCartOpen(false);
                      navigate("/OrderCart");
                    }}
                    className="flex-1 py-2 px-2.5 rounded-xl border border-teal-200 bg-teal-50/60 hover:bg-teal-100/70 text-[#0e4b5d] text-xs font-bold cursor-pointer"
                  >
                    <span>Trade Cart →</span>
                  </button>
                </div>
                {savedNotice && (
                  <p className="text-[11px] text-center font-semibold text-teal-800">{savedNotice}</p>
                )}
              </div>
            ) : (
              <button
                type="submit"
                form="furnish-drawer-checkout-form"
                disabled={submitting}
                className="w-full py-3.5 px-4 rounded-xl bg-[#0e4b5d] hover:bg-[#09323e] text-white font-bold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer shadow-md disabled:opacity-65"
              >
                <FiShield className="text-base" />
                <span>{submitting ? "Processing Order..." : "Confirm & Place Order"}</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
