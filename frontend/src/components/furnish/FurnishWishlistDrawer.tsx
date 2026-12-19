import { useState, useMemo, useRef } from "react";
import { useNavigate } from "react-router-dom";
import {
  FiX,
  FiHeart,
  FiTrash2,
  FiShoppingBag,
  FiArrowRight,
  FiBookmark,
  FiCheck,
  FiTruck,
  FiCreditCard,
  FiDollarSign,
  FiShield,
  FiPackage,
  FiArrowLeft,
  FiPrinter,
  FiAlertCircle,
} from "react-icons/fi";
import AxiosConfig from "../../Context/AxiosConfig";
import { useFurniture } from "../../Context/useFurniture";
import { useAuth } from "../../Context/AuthContext";
import { sanitizeDesignImages } from "../../../../shared/productCatalogHelpers";
import { SUPPORTED_CURRENCY_CODES, LKR_RATE_PER_USD } from "../../../../shared/currencyHelpers";

type CheckoutStep = "wishlist" | "delivery" | "payment" | "confirmed";

export default function FurnishWishlistDrawer() {
  const navigate = useNavigate();
  const { user, isLoggedIn } = useAuth();
  const {
    wishlist,
    products,
    designProducts,
    toggleWishlist,
    addToCart,
    addDesignToQuoteCart,
    moveAllWishlistToCart,
    isWishlistOpen,
    setIsWishlistOpen,
    currency,
    setCurrency,
    formatPrice,
  } = useFurniture();

  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState("");
  const [currentStep, setCurrentStep] = useState<CheckoutStep>("wishlist");
  const [isSubmittingOrder, setIsSubmittingOrder] = useState(false);
  const [confirmedOrderId, setConfirmedOrderId] = useState<string>("");
  const [orderError, setOrderError] = useState<string | null>(null);
  const idempotencyKeyRef = useRef<string>("");

  // Checkout Form State (never prefill fake addresses or raw card data)
  const [fullName, setFullName] = useState(user?.name || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [email, setEmail] = useState(user?.email || "");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [deliveryNotes, setDeliveryNotes] = useState("");

  // Payment Selection
  const [paymentMethod, setPaymentMethod] = useState<"CARD" | "BANK_TRANSFER" | "INSTALLMENTS" | "COD">("COD");

  const wishlistFurnish = useMemo(
    () => products.filter((p) => wishlist.includes(p.id)),
    [products, wishlist]
  );
  const wishlistDesigns = useMemo(
    () => designProducts.filter((d) => wishlist.includes(String(d.DesignID))),
    [designProducts, wishlist]
  );
  const totalCount = wishlistFurnish.length + wishlistDesigns.length;

  // Cumulative Calculations in base USD (formatted using active currency, default LKR)
  const cumulativeOriginal = useMemo(() => {
    const furnishOrig = wishlistFurnish.reduce(
      (acc, p) => acc + (p.originalPrice || p.price),
      0
    );
    const designsOrig = wishlistDesigns.reduce(
      (acc, d) => acc + Number(d.price || 0),
      0
    );
    return furnishOrig + designsOrig;
  }, [wishlistFurnish, wishlistDesigns]);

  const cumulativeSubtotal = useMemo(() => {
    const furnishSub = wishlistFurnish.reduce((acc, p) => acc + p.price, 0);
    const designsSub = wishlistDesigns.reduce(
      (acc, d) => acc + Number(d.price || 0),
      0
    );
    return furnishSub + designsSub;
  }, [wishlistFurnish, wishlistDesigns]);

  const cumulativeSavings = Math.max(0, cumulativeOriginal - cumulativeSubtotal);
  const estimatedShippingUsd = cumulativeSubtotal > 150 ? 0 : 12; // Free over LKR 46,200
  const estimatedVatUsd = cumulativeSubtotal * 0.08; // 8% VAT
  const cumulativeTotal = cumulativeSubtotal + estimatedShippingUsd + estimatedVatUsd;

  if (!isWishlistOpen) return null;

  const handleSaveSnapshot = async () => {
    if (!isLoggedIn) {
      setIsWishlistOpen(false);
      navigate("/profile-login");
      return;
    }
    setSaving(true);
    setSavedNotice("");
    try {
      const items = [
        ...wishlistFurnish.map((p) => ({
          productId: p.id,
          productName: p.name,
          quantity: 1,
          unitPrice: p.price,
          image: p.image,
        })),
        ...wishlistDesigns.map((d) => ({
          productId: String(d.DesignID),
          productName: d.Design_Name,
          quantity: 1,
          unitPrice: Number(d.price || 0),
          image: sanitizeDesignImages(d.Design_Image)[0],
        })),
      ];
      await AxiosConfig.post("/api/v1/commerce/cart/save", {
        title: `Saved Favorites (${items.length} items)`,
        items,
      });
      setSavedNotice("Favorites synced to your account!");
      setTimeout(() => setSavedNotice(""), 3000);
    } catch {
      setSavedNotice("Could not sync favorites right now.");
    } finally {
      setSaving(false);
    }
  };

  const handlePlaceOrder = async () => {
    if (!fullName.trim() || !phone.trim() || !email.trim() || !address.trim() || !city.trim()) {
      setOrderError("Please fill in your name, phone, email, street address, and city first.");
      setCurrentStep("delivery");
      return;
    }

    setIsSubmittingOrder(true);
    setOrderError(null);
    if (!idempotencyKeyRef.current) {
      idempotencyKeyRef.current = `pm-wish-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    }
    const idempotencyKey = idempotencyKeyRef.current;

    try {
      const toLkr = (usd: number) => Math.round((Number(usd) || 0) * LKR_RATE_PER_USD);
      const items = [
        ...wishlistFurnish.map((p) => ({
          productId: p.id,
          productName: p.name,
          quantity: 1,
          unitPrice: toLkr(p.price),
          totalPrice: toLkr(p.price),
          selectedColor: p.colors[0]?.name || "Default",
        })),
        ...wishlistDesigns.map((d) => ({
          productId: String(d.DesignID),
          productName: d.Design_Name,
          quantity: 1,
          unitPrice: toLkr(Number(d.price || 0)),
          totalPrice: toLkr(Number(d.price || 0)),
        })),
      ];

      const subtotalLkr = toLkr(cumulativeSubtotal);
      const shippingLkr = toLkr(estimatedShippingUsd);
      const taxLkr = toLkr(estimatedVatUsd);
      const totalLkr = subtotalLkr + shippingLkr + taxLkr;

      const res = await AxiosConfig.post<{
        success?: boolean;
        orderNumber?: string;
        data?: { orderNumber?: string };
        order?: { orderNumber?: string };
        message?: string;
      }>(
        "/api/v1/commerce/orders",
        {
          idempotencyKey,
          customerName: fullName.trim(),
          customerEmail: email.trim(),
          customerPhone: phone.trim(),
          items,
          currency: "LKR",
          subtotal: subtotalLkr,
          deliveryFee: shippingLkr,
          taxAmount: taxLkr,
          totalAmount: totalLkr,
          paymentMethod,
          shippingAddress: [address.trim(), city.trim(), postalCode.trim()].filter(Boolean).join(", "),
          notes: deliveryNotes.trim() || undefined,
        },
        { headers: { "x-idempotency-key": idempotencyKey } }
      );

      const serverOrderNumber =
        res.data?.orderNumber || res.data?.data?.orderNumber || res.data?.order?.orderNumber;

      if (!res.data?.success || !serverOrderNumber) {
        setOrderError(
          res.data?.message || "Order could not be confirmed. Your favorites were kept — please retry."
        );
        return;
      }

      idempotencyKeyRef.current = "";
      setConfirmedOrderId(serverOrderNumber);
      setCurrentStep("confirmed");
    } catch (err: unknown) {
      const apiMsg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        "Order service is currently unavailable. Your favorites have been kept — please retry.";
      setOrderError(apiMsg);
    } finally {
      setIsSubmittingOrder(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex justify-end"
      onClick={() => setIsWishlistOpen(false)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-white h-full shadow-2xl flex flex-col justify-between overflow-hidden animate-slideInRight"
      >
        {/* Top Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-white z-10">
          <div className="flex items-center gap-2">
            {currentStep !== "wishlist" && currentStep !== "confirmed" && (
              <button
                type="button"
                onClick={() => {
                  if (currentStep === "payment") setCurrentStep("delivery");
                  else if (currentStep === "delivery") setCurrentStep("wishlist");
                }}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center mr-1 cursor-pointer transition-colors"
              >
                <FiArrowLeft className="text-sm" />
              </button>
            )}
            <FiHeart className="text-xl text-[#c85a32] fill-current" />
            <div>
              <h3 className="text-base sm:text-lg font-extrabold text-slate-900 leading-tight">
                {currentStep === "wishlist"
                  ? `Saved Favorites (${totalCount})`
                  : currentStep === "delivery"
                    ? "Delivery & Contact"
                    : currentStep === "payment"
                      ? "Payment Method"
                      : "Order Confirmed!"}
              </h3>
              <span className="text-[10px] font-bold text-teal-800 uppercase tracking-widest block">
                Currency: {currency} (Default LKR)
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Currency Selector in Wishlist Drawer */}
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value as typeof currency)}
              className="text-xs font-black text-[#0e4b5d] bg-slate-100 border border-slate-200 rounded-lg px-2 py-1 cursor-pointer focus:outline-none"
              aria-label="Wishlist Currency"
            >
              {SUPPORTED_CURRENCY_CODES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setIsWishlistOpen(false)}
              className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center transition-colors cursor-pointer"
              aria-label="Close wishlist"
            >
              <FiX className="text-base" />
            </button>
          </div>
        </div>

        {/* STEP 1: WISHLIST VIEW WITH CUMULATIVE AMOUNTS */}
        {currentStep === "wishlist" && (
          <>
            <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
              {totalCount === 0 ? (
                <div className="py-20 text-center text-slate-400 space-y-3">
                  <FiHeart className="text-5xl mx-auto text-slate-300" />
                  <p className="text-sm font-semibold text-slate-600">
                    Your favorites list is currently empty.
                  </p>
                  <p className="text-xs text-slate-400 max-w-xs mx-auto">
                    Explore showroom pieces and save items to view cumulative pricing and complete fast checkout.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setIsWishlistOpen(false);
                      navigate("/shop");
                    }}
                    className="mt-2 px-5 py-2.5 rounded-full bg-[#0e4b5d] text-white text-xs font-bold cursor-pointer"
                  >
                    Browse Showroom Catalog
                  </button>
                </div>
              ) : (
                <>
                  {/* Action Bar: Move All to Bag */}
                  <div className="flex items-center justify-between pb-1">
                    <span className="text-xs font-bold text-slate-500">
                      {totalCount} {totalCount === 1 ? "Piece" : "Pieces"} Curated
                    </span>
                    <button
                      type="button"
                      onClick={moveAllWishlistToCart}
                      className="text-xs font-bold text-[#0e4b5d] hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <FiShoppingBag className="text-xs" />
                      <span>Move All to Shopping Bag</span>
                    </button>
                  </div>

                  {/* List of Furnish Products */}
                  {wishlistFurnish.map((prod) => (
                    <div
                      key={prod.id}
                      className="flex items-center gap-3.5 p-3.5 bg-slate-50 rounded-2xl border border-slate-100 hover:border-slate-200 transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setIsWishlistOpen(false);
                          navigate(`/product/${prod.id}`);
                        }}
                        className="w-16 h-16 rounded-xl bg-white p-1 border border-slate-200 shrink-0 overflow-hidden flex items-center justify-center cursor-pointer"
                      >
                        <img
                          src={prod.image}
                          alt={prod.name}
                          className="w-full h-full object-cover rounded-lg"
                          referrerPolicy="no-referrer"
                        />
                      </button>

                      <div className="flex-1 min-w-0">
                        <button
                          type="button"
                          onClick={() => {
                            setIsWishlistOpen(false);
                            navigate(`/product/${prod.id}`);
                          }}
                          className="text-left text-xs sm:text-sm font-bold text-slate-900 hover:text-[#0e4b5d] truncate block w-full cursor-pointer"
                        >
                          {prod.name}
                        </button>
                        <p className="text-[11px] text-slate-400 font-medium">
                          {prod.designer} · {prod.colors[0]?.name || "Standard"}
                        </p>
                        {prod.bundleOffer?.enabled && (
                          <span className="inline-block mt-0.5 text-[9px] font-bold text-amber-900 bg-amber-100 px-1.5 py-0.2 rounded">
                            Bundle Available
                          </span>
                        )}
                        <p className="text-xs sm:text-sm font-black text-[#0e4b5d] tabular-nums mt-0.5">
                          {formatPrice(prod.price)}
                          {prod.originalPrice && prod.originalPrice > prod.price && (
                            <span className="ml-1.5 text-[10px] text-slate-400 line-through font-normal">
                              {formatPrice(prod.originalPrice)}
                            </span>
                          )}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            addToCart(prod, 1);
                            toggleWishlist(prod.id);
                          }}
                          className="p-2 rounded-xl bg-[#0e4b5d] text-white hover:bg-[#09323e] transition-colors cursor-pointer"
                          title="Move to Bag"
                        >
                          <FiShoppingBag className="text-sm" />
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleWishlist(prod.id)}
                          className="p-2 rounded-xl text-slate-400 hover:text-red-500 hover:bg-red-50 transition-colors cursor-pointer"
                          title="Remove from favorites"
                        >
                          <FiTrash2 className="text-sm" />
                        </button>
                      </div>
                    </div>
                  ))}

                  {/* List of Architectural Systems */}
                  {wishlistDesigns.map((design) => {
                    const imgs = sanitizeDesignImages(design.Design_Image);
                    const designPrice = Number(design.price || 0);
                    return (
                      <div
                        key={design.DesignID}
                        className="flex items-center gap-3.5 p-3.5 bg-slate-50 rounded-2xl border border-slate-100"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setIsWishlistOpen(false);
                            navigate(`/product/${design.DesignID}`);
                          }}
                          className="w-16 h-16 rounded-xl bg-white p-1 border border-slate-200 shrink-0 overflow-hidden flex items-center justify-center cursor-pointer"
                        >
                          <img
                            src={imgs[0]}
                            alt={design.Design_Name}
                            className="w-full h-full object-cover rounded-lg"
                            referrerPolicy="no-referrer"
                          />
                        </button>

                        <div className="flex-1 min-w-0">
                          <button
                            type="button"
                            onClick={() => {
                              setIsWishlistOpen(false);
                              navigate(`/product/${design.DesignID}`);
                            }}
                            className="text-left text-xs sm:text-sm font-bold text-slate-900 hover:text-[#0e4b5d] truncate block w-full cursor-pointer"
                          >
                            {design.Design_Name}
                          </button>
                          <p className="text-[11px] text-slate-400 font-medium truncate">
                            Architectural System · {design.Categories?.[0] || "Custom"}
                          </p>
                          <p className="text-xs sm:text-sm font-black text-[#0e4b5d] tabular-nums mt-0.5">
                            {designPrice > 0 ? formatPrice(designPrice) : "Trade Quotation"}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              addDesignToQuoteCart(design.DesignID);
                              setIsWishlistOpen(false);
                              navigate("/OrderCart");
                            }}
                            className="p-2 rounded-xl bg-[#0e4b5d] text-white hover:bg-[#09323e] transition-colors cursor-pointer"
                            title="Add to Quote Cart"
                          >
                            <FiArrowRight className="text-sm" />
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleWishlist(design.DesignID)}
                            className="p-2 rounded-xl text-slate-400 hover:text-red-500 hover:bg-red-50 transition-colors cursor-pointer"
                            title="Remove"
                          >
                            <FiTrash2 className="text-sm" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </>
              )}
            </div>

            {/* CUMULATIVE AMOUNTS BREAKDOWN & PROCEED TO CHECKOUT */}
            {totalCount > 0 && (
              <div className="p-5 border-t border-slate-100 bg-[#f9fafb] space-y-3">
                <div className="space-y-1.5 text-xs text-slate-600">
                  <div className="flex items-center justify-between">
                    <span>Cumulative Catalog Value:</span>
                    <span className="font-semibold text-slate-900 tabular-nums">
                      {formatPrice(cumulativeOriginal)}
                    </span>
                  </div>

                  {cumulativeSavings > 0 && (
                    <div className="flex items-center justify-between text-emerald-700 font-semibold">
                      <span>Cumulative Savings &amp; Discounts:</span>
                      <span className="tabular-nums">-{formatPrice(cumulativeSavings)}</span>
                    </div>
                  )}

                  <div className="flex items-center justify-between">
                    <span>Estimated White-Glove Delivery:</span>
                    <span className="font-semibold text-slate-900 tabular-nums">
                      {estimatedShippingUsd === 0 ? "FREE (Showroom Tier)" : formatPrice(estimatedShippingUsd)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between">
                    <span>Estimated Tax / VAT (8%):</span>
                    <span className="font-semibold text-slate-900 tabular-nums">
                      {formatPrice(estimatedVatUsd)}
                    </span>
                  </div>

                  <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-sm sm:text-base font-extrabold text-slate-900">
                    <span>Cumulative Total:</span>
                    <span className="text-lg sm:text-xl font-black text-[#0e4b5d] tabular-nums">
                      {formatPrice(cumulativeTotal)}
                    </span>
                  </div>
                </div>

                <div className="pt-2 space-y-2">
                  <button
                    type="button"
                    onClick={() => setCurrentStep("delivery")}
                    className="w-full py-3.5 px-4 rounded-2xl bg-[#0e4b5d] hover:bg-[#09323e] text-white text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer shadow-lg transition-all"
                  >
                    <span>Proceed to Checkout</span>
                    <FiArrowRight />
                  </button>

                  <div className="flex items-center justify-between text-xs">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={handleSaveSnapshot}
                      className="text-slate-500 hover:text-slate-800 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      {savedNotice ? <FiCheck className="text-teal-600" /> : <FiBookmark />}
                      <span>{saving ? "Syncing..." : "Sync to Profile"}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setIsWishlistOpen(false);
                        navigate("/shop");
                      }}
                      className="text-[11px] font-bold text-[#0e4b5d] hover:underline cursor-pointer"
                    >
                      Continue Browsing
                    </button>
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        {/* STEP 2: DELIVERY & CONTACT DETAILS */}
        {currentStep === "delivery" && (
          <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
            <div className="p-3 bg-teal-50/80 rounded-2xl border border-teal-200/70 text-xs text-teal-950 flex items-center gap-2">
              <FiTruck className="text-teal-700 text-lg shrink-0" />
              <span>
                White-glove delivery across Sri Lanka and international freight export available.
              </span>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Full Name</label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Ruwan Jayawardena"
                  className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0e4b5d]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Phone / WhatsApp</label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+94 77 123 4567"
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0e4b5d]"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Email Address</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@domain.com"
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0e4b5d]"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Street Address</label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="e.g. 42 Alfred House Gardens"
                  className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0e4b5d]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">City / District</label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Colombo 03"
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0e4b5d]"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Postal Code</label>
                  <input
                    type="text"
                    value={postalCode}
                    onChange={(e) => setPostalCode(e.target.value)}
                    placeholder="00300"
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0e4b5d]"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  Delivery Notes &amp; Installation Instructions
                </label>
                <textarea
                  rows={2}
                  value={deliveryNotes}
                  onChange={(e) => setDeliveryNotes(e.target.value)}
                  placeholder="Elevator dimension, preferred installation window..."
                  className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0e4b5d]"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
              <div>
                <span className="text-[11px] text-slate-400 block">Order Total:</span>
                <span className="text-lg font-black text-[#0e4b5d] tabular-nums">
                  {formatPrice(cumulativeTotal)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setCurrentStep("payment")}
                className="py-3 px-6 rounded-xl bg-[#0e4b5d] hover:bg-[#09323e] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-md transition-colors"
              >
                <span>Continue to Payment</span>
                <FiArrowRight />
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: PAYMENT METHOD */}
        {currentStep === "payment" && (
          <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Select Preferred Payment Method:
            </h4>

            <div className="space-y-2.5">
              {[
                {
                  id: "CARD" as const,
                  title: "Credit / Debit Card (Visa, MasterCard, Amex)",
                  desc: "Instant encrypted card authorization with 3D Secure verification.",
                  icon: <FiCreditCard className="text-teal-700" />,
                },
                {
                  id: "BANK_TRANSFER" as const,
                  title: "Direct Bank Transfer / Wire Deposit",
                  desc: "Commercial Bank of Ceylon / HNB Sri Lanka corporate accounts.",
                  icon: <FiDollarSign className="text-teal-700" />,
                },
                {
                  id: "INSTALLMENTS" as const,
                  title: "Koko / Mintpay (3 Interest-Free Installments)",
                  desc: `Pay 3 monthly installments of ${formatPrice(cumulativeTotal / 3)} with 0% interest.`,
                  icon: <FiPackage className="text-teal-700" />,
                },
                {
                  id: "COD" as const,
                  title: "Cash on Delivery / Showroom Collection",
                  desc: "Pay upon safe white-glove arrival (Western Province locations).",
                  icon: <FiTruck className="text-teal-700" />,
                },
              ].map((opt) => (
                <label
                  key={opt.id}
                  onClick={() => setPaymentMethod(opt.id)}
                  className={`p-3.5 rounded-2xl border cursor-pointer transition-all flex items-start gap-3 ${
                    paymentMethod === opt.id
                      ? "border-[#0e4b5d] bg-cyan-50/50 ring-2 ring-[#0e4b5d]/10"
                      : "border-slate-200 hover:border-slate-300 bg-white"
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    checked={paymentMethod === opt.id}
                    onChange={() => setPaymentMethod(opt.id)}
                    className="mt-1 accent-[#0e4b5d]"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      {opt.icon}
                      <span className="text-xs font-bold text-slate-900">{opt.title}</span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed m-0">
                      {opt.desc}
                    </p>
                  </div>
                </label>
              ))}
            </div>

            {/* Card notice — never collect raw card numbers without a hosted provider */}
            {paymentMethod === "CARD" && (
              <div className="p-4 rounded-2xl bg-sky-50 border border-sky-200 text-xs text-sky-950">
                Your order will be saved as <strong>Unpaid (Awaiting Payment Verification)</strong>. Card details are never collected or stored on this form.
              </div>
            )}

            {/* Bank details notice if BANK_TRANSFER */}
            {paymentMethod === "BANK_TRANSFER" && (
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-1">
                <span className="font-bold text-slate-900 block">Bank Transfer (Perry Matilda):</span>
                <div>Transfer instructions will be confirmed after order registration. Order remains <strong>Unpaid</strong> until funds are verified.</div>
              </div>
            )}

            {orderError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs flex items-start gap-2">
                <FiAlertCircle className="shrink-0 mt-0.5" />
                <span>{orderError}</span>
              </div>
            )}

            <div className="p-3 rounded-xl bg-slate-100/70 border border-slate-200 flex items-center justify-between text-xs">
              <span className="text-slate-600 flex items-center gap-1.5">
                <FiShield className="text-emerald-700 text-sm" />
                <span>Server-confirmed order reference</span>
              </span>
              <span className="font-black text-slate-900 tabular-nums">
                Total: {formatPrice(cumulativeTotal)}
              </span>
            </div>

            <button
              type="button"
              disabled={isSubmittingOrder}
              onClick={handlePlaceOrder}
              className="w-full py-3.5 px-4 rounded-2xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer shadow-lg disabled:opacity-60 transition-all"
            >
              {isSubmittingOrder ? (
                <span>Saving Order...</span>
              ) : (
                <>
                  <FiCheck className="text-base" />
                  <span>Place Order ({formatPrice(cumulativeTotal)} Due)</span>
                </>
              )}
            </button>
          </div>
        )}

        {/* STEP 4: ORDER CONFIRMED */}
        {currentStep === "confirmed" && (
          <div className="flex-1 overflow-y-auto p-6 text-center space-y-5 flex flex-col items-center justify-center">
            <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center text-3xl mx-auto shadow-inner">
              <FiCheck />
            </div>

            <div>
              <span className="text-[10px] font-extrabold uppercase tracking-widest text-emerald-800 bg-emerald-50 px-3 py-1 rounded-full">
                Order Received Successfully
              </span>
              <h3 className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-2">
                Thank You For Your Order!
              </h3>
              <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                We have registered your order. Our master artisan coordinator will contact you via WhatsApp / phone for dispatch scheduling.
              </p>
            </div>

            <div className="w-full p-4 rounded-2xl bg-slate-50 border border-slate-200 text-left text-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Order Reference:</span>
                <span className="font-mono font-bold text-slate-900">{confirmedOrderId}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Customer Name:</span>
                <span className="font-semibold text-slate-900">{fullName || "Valued Patron"}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Payment Mode:</span>
                <span className="font-semibold text-slate-900">{paymentMethod}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Delivery To:</span>
                <span className="font-semibold text-slate-900">{city}</span>
              </div>
              <div className="pt-2 border-t border-slate-200 flex items-center justify-between font-bold text-sm">
                <span>Cumulative Net Amount:</span>
                <span className="text-[#0e4b5d]">{formatPrice(cumulativeTotal)}</span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5 w-full pt-2">
              <button
                type="button"
                onClick={() => {
                  const ref = confirmedOrderId;
                  setIsWishlistOpen(false);
                  setCurrentStep("wishlist");
                  navigate(`/track-order/${encodeURIComponent(ref)}`);
                }}
                className="flex-1 py-2.5 px-4 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <FiPrinter />
                <span>Track Order</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsWishlistOpen(false);
                  setCurrentStep("wishlist");
                  navigate("/shop");
                }}
                className="flex-1 py-2.5 px-4 rounded-xl bg-[#0e4b5d] hover:bg-[#09323e] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>Continue Shopping</span>
                <FiArrowRight />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
