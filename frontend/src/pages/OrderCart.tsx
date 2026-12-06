import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { App as AntdApp, Empty, Form, Input, Modal, Select, Tag } from "antd";
import {
  FiArrowRight,
  FiCheckCircle,
  FiClock,
  FiCreditCard,
  FiDollarSign,
  FiMinus,
  FiPercent,
  FiPlus,
  FiSave,
  FiShield,
  FiShoppingBag,
  FiTag,
  FiTrash2,
} from "react-icons/fi";
import AxiosConfig from "../Context/AxiosConfig";
import { useAuth } from "../Context/AuthContext";
import PageMetadata from "../components/PageMetadata";
import { buildSignupRedirectUrl } from "../utils/authHelpers";
import { formatCurrencyLkr } from "../utils/adminPortalHelpers";
import type { Coupon, Promotion } from "../../../shared/commercePlatformHelpers";

interface DesignDetails {
  DesignID: number;
  Design_Name: string;
  Design_Image: string[];
  Design_Description: string;
  price?: number;
}

type ItemType = "regular" | "customized" | "room_package" | "service" | "preorder";

interface ItemConfig {
  itemType: ItemType;
  quantity: number;
  glazing: string;
  finish: string;
  notes?: string;
}

interface SavedCartEntry {
  id: string;
  name: string;
  savedAt: string;
  items: { id: number; config: ItemConfig }[];
}

const GLAZING_OPTIONS = [
  { label: "Standard 6mm Clear Float Glass", value: "standard_clear", priceMultiplier: 1.0 },
  { label: "8mm Acoustic Double Glazed Low-E (+15%)", value: "acoustic_low_e", priceMultiplier: 1.15 },
  { label: "10mm Toughened Solar Control Tint (+25%)", value: "solar_tint", priceMultiplier: 1.25 },
  { label: "12mm Triple Laminated Acoustic Security (+35%)", value: "triple_laminated", priceMultiplier: 1.35 },
];

const FINISH_OPTIONS = [
  { label: "Architectural Matte Black (Powdercoat)", value: "matte_black" },
  { label: "Natural Anodized Champagne Silver", value: "anodized_silver" },
  { label: "Italian Walnut Woodgrain Sublimation (+10%)", value: "woodgrain" },
  { label: "Custom RAL Architectural Color Match (+12%)", value: "custom_ral" },
];

const DELIVERY_ZONES = [
  { label: "Colombo Metropolitan Area (Free Delivery)", value: "colombo_metro", fee: 0 },
  { label: "Western Province Suburbs (LKR 7,500)", value: "western_province", fee: 7500 },
  { label: "Central & Kandy Hill District (LKR 15,000)", value: "central_province", fee: 15000 },
  { label: "Southern Province & Coastal Belt (LKR 18,500)", value: "southern_province", fee: 18500 },
  { label: "Islandwide Regional Delivery (LKR 25,000)", value: "islandwide", fee: 25000 },
];

function OrderCart() {
  const { message } = AntdApp.useApp();
  const navigate = useNavigate();
  const { isLoggedIn, user } = useAuth();

  // Cart state
  const [cartIds, setCartIds] = useState<number[]>([]);
  const [cartConfigs, setCartConfigs] = useState<Record<number, ItemConfig>>({});
  const [cardDetails, setCardDetails] = useState<DesignDetails[]>([]);

  // Checkout dialog & financial state
  const [isCheckoutModalOpen, setIsCheckoutModalOpen] = useState(false);
  const [isOfferModalOpen, setIsOfferModalOpen] = useState(false);
  const [isSavedCartsModalOpen, setIsSavedCartsModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Selected item for offer
  const [activeOfferItem, setActiveOfferItem] = useState<DesignDetails | null>(null);
  const [offerPriceInput, setOfferPriceInput] = useState<string>("");
  const [offerNotesInput, setOfferNotesInput] = useState<string>("");

  // Saved carts in storage
  const [savedCarts, setSavedCarts] = useState<SavedCartEntry[]>([]);

  // Checkout inputs
  const [deliveryZone, setDeliveryZone] = useState("colombo_metro");
  const [paymentMode, setPaymentMode] = useState<"full" | "deposit_30" | "trade_credit">("deposit_30");
  const [paymentMethod, setPaymentMethod] = useState<"card" | "bank_transfer" | "credit">("bank_transfer");
  const [bankReference, setBankReference] = useState("");
  const [termsAccepted, setTermsAccepted] = useState(false);

  // Coupons & Promotions
  const [couponCode, setCouponCode] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);
  const [couponLoading, setCouponLoading] = useState(false);
  const [activePromotions, setActivePromotions] = useState<Promotion[]>([]);

  // Form for checkout
  const [form] = Form.useForm();

  // Suppress popups on checkout pages (Phase 048 compliance)
  useEffect(() => {
    sessionStorage.setItem("innovista_in_checkout", "true");
    return () => {
      sessionStorage.removeItem("innovista_in_checkout");
    };
  }, []);

  // Auth gate check
  useEffect(() => {
    if (!isLoggedIn && !sessionStorage.getItem("accessToken")) {
      navigate(buildSignupRedirectUrl("/OrderCart", "cart"), { replace: true });
    }
  }, [isLoggedIn, navigate]);

  // Load saved carts
  const loadSavedCarts = useCallback(() => {
    try {
      const data = JSON.parse(localStorage.getItem("innovista_saved_carts") || "[]");
      setSavedCarts(Array.isArray(data) ? data : []);
    } catch {
      setSavedCarts([]);
    }
  }, []);

  // Load cart configs
  const loadCart = useCallback(() => {
    try {
      const stored = JSON.parse(localStorage.getItem("cart") || "[]");
      const ids: number[] = Array.isArray(stored)
        ? stored.map((item) => (typeof item === "object" && item !== null ? Number(item.id) : Number(item))).filter((n) => !isNaN(n) && n > 0)
        : [];
      setCartIds(ids);

      const configsRaw = JSON.parse(localStorage.getItem("innovista_cart_configs") || "{}");
      const nextConfigs: Record<number, ItemConfig> = {};
      ids.forEach((id) => {
        nextConfigs[id] = configsRaw[id] || {
          itemType: "regular",
          quantity: 1,
          glazing: "standard_clear",
          finish: "matte_black",
        };
      });
      setCartConfigs(nextConfigs);
    } catch {
      setCartIds([]);
      setCartConfigs({});
    }
  }, []);

  // Sync state to localStorage
  const persistCart = (ids: number[], configs: Record<number, ItemConfig>) => {
    localStorage.setItem("cart", JSON.stringify(ids));
    localStorage.setItem("innovista_cart_configs", JSON.stringify(configs));
    setCartIds(ids);
    setCartConfigs(configs);
    window.dispatchEvent(new Event("innovista-cart-updated"));
  };

  const fetchPromotions = useCallback(async () => {
    try {
      const res = await AxiosConfig.get("/api/v1/commerce/promotions?activeOnly=true");
      const rawPromos = Array.isArray(res.data?.promotions)
        ? res.data.promotions
        : Array.isArray(res.data?.data)
        ? res.data.data
        : [];
      if (rawPromos.length > 0) {
        setActivePromotions(
          rawPromos.map((p: Record<string, unknown>) => ({
            id: String(p.id || ""),
            name: String(p.name || p.title || "Seasonal Offer"),
            description: String(p.description || ""),
            promotionType: String(p.promotionType || p.promoType || "SEASONAL"),
            discountValue: Number(p.discountValue ?? p.discountPercent ?? 0),
            discountPercent: Number(p.discountPercent ?? p.discountValue ?? 0),
            minOrderAmount:
              p.minOrderAmount !== undefined
                ? Number(p.minOrderAmount)
                : p.minPurchaseAmount !== undefined
                ? Number(p.minPurchaseAmount)
                : undefined,
            priority: p.priority !== undefined ? Number(p.priority) : 1,
            isActive:
              p.isActive !== undefined
                ? Boolean(p.isActive)
                : p.active !== undefined
                ? Boolean(p.active)
                : true,
            active:
              p.active !== undefined
                ? Boolean(p.active)
                : p.isActive !== undefined
                ? Boolean(p.isActive)
                : true,
          }))
        );
      }
    } catch {
      // Fallback
    }
  }, []);

  useEffect(() => {
    loadCart();
    loadSavedCarts();
    fetchPromotions();
  }, [loadCart, loadSavedCarts, fetchPromotions]);

  const fetchCardDetails = useCallback(
    async (idsList: number[]) => {
      try {
        const ids = idsList.join(",");
        const { data } = await AxiosConfig.get(`/designs/DesignDetails?ids=${ids}`);
        setCardDetails(Array.isArray(data) ? data : []);
      } catch {
        message.error("Failed to load design specifications");
      }
    },
    [message]
  );

  useEffect(() => {
    if (cartIds.length > 0) {
      fetchCardDetails(cartIds);
    } else {
      setCardDetails([]);
    }
  }, [cartIds, fetchCardDetails]);

  // Adjust item quantity
  const updateQuantity = (id: number, delta: number) => {
    const current = cartConfigs[id]?.quantity || 1;
    const next = Math.max(1, current + delta);
    const updated = {
      ...cartConfigs,
      [id]: {
        ...(cartConfigs[id] || { itemType: "regular", glazing: "standard_clear", finish: "matte_black" }),
        quantity: next,
      },
    };
    persistCart(cartIds, updated);
  };

  // Adjust item type / substitution
  const updateItemConfig = (id: number, patch: Partial<ItemConfig>) => {
    const updated = {
      ...cartConfigs,
      [id]: {
        ...(cartConfigs[id] || { itemType: "regular", quantity: 1, glazing: "standard_clear", finish: "matte_black" }),
        ...patch,
      },
    };
    persistCart(cartIds, updated);
    message.success("Specification updated");
  };

  // Remove item
  const removeDesign = (id: number) => {
    const nextIds = cartIds.filter((item) => item !== id);
    const nextConfigs = { ...cartConfigs };
    delete nextConfigs[id];
    persistCart(nextIds, nextConfigs);
    message.success("Item removed from quotation cart");
  };

  // Clear cart
  const clearCart = () => {
    persistCart([], {});
    message.info("Quotation cart cleared");
  };

  // Save cart for later
  const saveCartForLater = () => {
    if (!cartIds.length) {
      message.warning("Cart is empty");
      return;
    }
    const cartName = `Cart #${Date.now().toString().slice(-4)} (${new Date().toLocaleDateString()})`;
    const entry: SavedCartEntry = {
      id: `cart_${Date.now()}`,
      name: cartName,
      savedAt: new Date().toISOString(),
      items: cartIds.map((id) => ({
        id,
        config: cartConfigs[id] || { itemType: "regular", quantity: 1, glazing: "standard_clear", finish: "matte_black" },
      })),
    };
    const nextList = [entry, ...savedCarts.slice(0, 9)];
    localStorage.setItem("innovista_saved_carts", JSON.stringify(nextList));
    setSavedCarts(nextList);
    message.success(`Saved as "${cartName}"`);
  };

  // Restore saved cart
  const restoreSavedCart = (entry: SavedCartEntry, merge: boolean) => {
    let nextIds: number[];
    let nextConfigs: Record<number, ItemConfig>;

    if (merge) {
      const mergedIds = Array.from(new Set([...cartIds, ...entry.items.map((i) => i.id)]));
      nextIds = mergedIds;
      nextConfigs = { ...cartConfigs };
      entry.items.forEach((i) => {
        if (!nextConfigs[i.id]) {
          nextConfigs[i.id] = i.config;
        } else {
          nextConfigs[i.id].quantity += i.config.quantity;
        }
      });
      message.success("Merged saved cart into current order");
    } else {
      nextIds = entry.items.map((i) => i.id);
      nextConfigs = {};
      entry.items.forEach((i) => {
        nextConfigs[i.id] = i.config;
      });
      message.success("Restored saved cart");
    }

    persistCart(nextIds, nextConfigs);
    setIsSavedCartsModalOpen(false);
  };

  // Delete saved cart
  const deleteSavedCart = (id: string) => {
    const nextList = savedCarts.filter((c) => c.id !== id);
    localStorage.setItem("innovista_saved_carts", JSON.stringify(nextList));
    setSavedCarts(nextList);
    message.info("Saved cart removed");
  };

  // Calculate pricing
  const { subtotal, estimatedDeliveryFee, promotionalDiscount, totalPayable, depositAmount, balanceAmount } = useMemo(() => {
    let sub = 0;
    cardDetails.forEach((design) => {
      const cfg = cartConfigs[design.DesignID] || { quantity: 1, glazing: "standard_clear" };
      const basePrice = design.price || 125000;
      const glazingOpt = GLAZING_OPTIONS.find((g) => g.value === cfg.glazing);
      const mult = glazingOpt ? glazingOpt.priceMultiplier : 1.0;
      sub += Math.round(basePrice * mult) * cfg.quantity;
    });

    const zone = DELIVERY_ZONES.find((z) => z.value === deliveryZone);
    let delFee = zone ? zone.fee : 0;

    // Check free delivery promotion
    const hasFreeDeliveryPromo = activePromotions.some((p) => p.promotionType === "free_delivery" && (!p.minOrderAmount || sub >= p.minOrderAmount));
    if (hasFreeDeliveryPromo || (appliedCoupon && appliedCoupon.discountType === "free_delivery")) {
      delFee = 0;
    }

    // Coupon discount
    let promoDisc = 0;
    if (appliedCoupon) {
      if (appliedCoupon.discountType === "percentage") {
        promoDisc += Math.round(sub * (appliedCoupon.discountValue / 100));
      } else if (appliedCoupon.discountType === "fixed") {
        promoDisc += appliedCoupon.discountValue;
      }
    }

    const total = Math.max(0, sub + delFee - promoDisc);
    const deposit = Math.round(total * 0.3); // 30% advance deposit for made-to-order architectural systems
    const balance = total - deposit;

    return {
      subtotal: sub,
      estimatedDeliveryFee: delFee,
      promotionalDiscount: promoDisc,
      totalPayable: total,
      depositAmount: deposit,
      balanceAmount: balance,
    };
  }, [cardDetails, cartConfigs, deliveryZone, activePromotions, appliedCoupon]);

  // Apply Coupon
  const handleApplyCoupon = async () => {
    if (!couponCode.trim()) {
      message.warning("Please enter a promotional coupon code");
      return;
    }
    setCouponLoading(true);
    try {
      const res = await AxiosConfig.post("/api/v1/commerce/coupons/validate", {
        code: couponCode.trim(),
        orderAmount: subtotal,
        customerId: user?.id || "guest",
      });
      if (res.data?.success && res.data.coupon) {
        setAppliedCoupon(res.data.coupon);
        message.success(`Coupon "${res.data.coupon.code}" applied: ${res.data.coupon.description}`);
      } else {
        message.error(res.data?.error || "Invalid or expired coupon");
      }
    } catch {
      message.error("Unable to validate coupon code at this time");
    } finally {
      setCouponLoading(false);
    }
  };

  // Open Negotiate Offer Modal
  const openOfferDialog = (item: DesignDetails) => {
    setActiveOfferItem(item);
    const currentPrice = item.price || 125000;
    setOfferPriceInput(String(Math.round(currentPrice * 0.9))); // Suggest 10% lower as default
    setOfferNotesInput("");
    setIsOfferModalOpen(true);
  };

  // Submit Negotiated Offer (Phase 045)
  const submitNegotiatedOffer = async () => {
    if (!activeOfferItem) return;
    const proposed = Number(offerPriceInput);
    if (isNaN(proposed) || proposed <= 0) {
      message.error("Please enter a valid offer amount in LKR");
      return;
    }

    try {
      setSubmitting(true);
      const res = await AxiosConfig.post("/api/v1/commerce/offers", {
        productId: String(activeOfferItem.DesignID),
        productName: activeOfferItem.Design_Name,
        customerEmail: user?.email || "customer@example.com",
        customerName: user?.name || "Architectural Client",
        originalPrice: activeOfferItem.price || 125000,
        offeredPrice: proposed,
        customerNotes: offerNotesInput || "Customer quotation offer via portal",
      });

      if (res.data?.success) {
        const offer = res.data.offer;
        if (offer.status === "counter_offered") {
          message.info(`Instant Counter-Offer generated: ${formatCurrencyLkr(offer.counterPrice)} (Margin floor preserved)`);
        } else {
          message.success("Negotiated offer submitted for executive approval! Expiry in 48 hours.");
        }
        setIsOfferModalOpen(false);
      } else {
        message.error(res.data?.error || "Failed to submit offer");
      }
    } catch {
      message.error("Error submitting product offer");
    } finally {
      setSubmitting(false);
    }
  };

  // Open Checkout Dialog
  const openCheckoutDialog = () => {
    if (!cardDetails.length) {
      message.warning("Your quotation cart is empty!");
      return;
    }
    form.setFieldsValue({
      name: user?.name || "",
      email: user?.email || "",
      phone: "+94 77 000 0000",
      company: "Innovista Architectural Partner",
      projectAddress: "Colombo 07, Sri Lanka",
    });
    setTermsAccepted(false);
    setIsCheckoutModalOpen(true);
  };

  // Submit Final Order (Phases 042 & 051 - 058)
  const submitOrder = async (values: {
    name: string;
    email: string;
    phone: string;
    company?: string;
    projectAddress?: string;
  }) => {
    if (!termsAccepted) {
      message.error("You must accept the architectural terms & fabrication tolerance specifications to proceed.");
      return;
    }

    if (paymentMethod === "bank_transfer" && !bankReference.trim()) {
      message.warning("Please provide a bank wire transfer reference number for verification.");
      return;
    }

    try {
      setSubmitting(true);

      const itemsPayload = cardDetails.map((item) => {
        const cfg = cartConfigs[item.DesignID] || { quantity: 1, itemType: "regular", glazing: "standard_clear", finish: "matte_black" };
        const glazingOpt = GLAZING_OPTIONS.find((g) => g.value === cfg.glazing);
        const mult = glazingOpt ? glazingOpt.priceMultiplier : 1.0;
        const unitPrice = Math.round((item.price || 125000) * mult);

        return {
          productId: String(item.DesignID),
          productName: item.Design_Name,
          itemType: cfg.itemType,
          quantity: cfg.quantity,
          unitPrice,
          totalPrice: unitPrice * cfg.quantity,
          customizationSpecs: {
            glazing: cfg.glazing,
            finish: cfg.finish,
            notes: cfg.notes || "",
          },
        };
      });

      const orderPayload = {
        orderType: paymentMode === "deposit_30" ? "customized_furniture" : "ready_stock",
        customerName: values.name,
        customerEmail: values.email,
        customerPhone: values.phone,
        companyName: values.company || "",
        shippingAddress: `${values.projectAddress || ""}, Zone: ${deliveryZone}`,
        items: itemsPayload,
        currency: "LKR",
        subtotal,
        deliveryFee: estimatedDeliveryFee,
        discountAmount: promotionalDiscount,
        totalAmount: totalPayable,
        depositRequired: paymentMode === "deposit_30" ? depositAmount : 0,
        paymentTerms: paymentMode === "deposit_30" ? "deposit_30_percent" : paymentMode === "trade_credit" ? "trade_credit_net30" : "full_advance",
        paymentMethod,
        appliedCouponCode: appliedCoupon?.code,
        termsAccepted: true,
        bankTransferReference: paymentMethod === "bank_transfer" ? bankReference : undefined,
      };

      // Call v1 commerce orders
      const res = await AxiosConfig.post("/api/v1/commerce/orders", orderPayload);

      if (res.data?.success) {
        const createdOrder = res.data.order;
        message.success(`Order #${createdOrder.orderNumber} successfully registered!`);

        // If bank transfer was used, also register bank transfer slip record
        if (paymentMethod === "bank_transfer" && bankReference.trim()) {
          try {
            await AxiosConfig.post("/api/v1/commerce/bank-transfers", {
              orderId: createdOrder.id,
              orderNumber: createdOrder.orderNumber,
              customerName: values.name,
              bankName: "Commercial Bank of Ceylon (Corporate Account)",
              referenceNumber: bankReference.trim(),
              amountTransferred: paymentMode === "deposit_30" ? depositAmount : totalPayable,
              evidenceUrl: "https://innovista-audit.s3.amazonaws.com/wire-slips/receipt-temp.pdf",
            });
          } catch {
            // Ignore minor background slip failure
          }
        }

        // Clear active cart
        persistCart([], {});
        setIsCheckoutModalOpen(false);
        form.resetFields();
      } else {
        message.error(res.data?.error || "Order validation failed");
      }
    } catch {
      message.error("Failed to process architectural order");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[75vh] w-full bg-[#F8FAFC] text-[#14171A] pb-24 md:pb-12">
      <PageMetadata
        title="Quotation Cart & Architectural Checkout"
        description="Review shortlisted architectural aluminium systems, customize glazing and finish specifications, apply promotions, and submit commercial orders."
        canonicalPath="/ordercart"
        noIndex
      />

      <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-6 sm:py-10 space-y-6">
        {/* Top Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-[0.15em] text-[#3393B8]">
                Commercial Checkout Engine
              </span>
              <Tag color="cyan" className="font-semibold text-[10px]">
                Phases 041–060
              </Tag>
            </div>
            <h1
              style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
              className="mt-1 text-2xl sm:text-3xl font-extrabold text-[#14171A] tracking-tight m-0"
            >
              Architectural Quotation Cart
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-[#5F6672] m-0">
              Configure system specifications, review multi-tier payment plans, and submit corporate fabrication orders.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setIsSavedCartsModalOpen(true)}
              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 bg-white hover:border-[#22577A] text-xs font-semibold text-slate-700 cursor-pointer transition-colors"
            >
              <FiSave className="text-slate-500" />
              <span>Saved Carts ({savedCarts.length})</span>
            </button>

            {cardDetails.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={saveCartForLater}
                  className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer transition-colors"
                  title="Save current cart snapshot"
                >
                  <FiSave />
                  <span className="hidden sm:inline">Save Current</span>
                </button>
                <button
                  type="button"
                  onClick={clearCart}
                  className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-red-200 bg-red-50/50 hover:bg-red-100 text-xs font-semibold text-[#e60000] cursor-pointer transition-colors"
                  title="Clear all cart selections"
                >
                  <FiTrash2 />
                  <span className="hidden sm:inline">Clear</span>
                </button>
              </>
            )}

            <Link
              to="/products"
              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 bg-white hover:border-[#22577A] text-xs font-semibold text-slate-700 no-underline transition-colors"
            >
              <FiShoppingBag />
              <span>Browse Catalog</span>
            </Link>

            {cardDetails.length > 0 && (
              <button
                type="button"
                onClick={openCheckoutDialog}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#22577A] via-[#3393B8] to-[#5CB6D2] hover:brightness-105 text-white text-xs sm:text-sm font-bold border-0 cursor-pointer shadow-sm transition-all"
              >
                <span>Proceed to Checkout ({cardDetails.length})</span>
                <FiArrowRight />
              </button>
            )}
          </div>
        </div>

        {/* Promotions Notification Banner */}
        {activePromotions.length > 0 && (
          <div className="rounded-xl border border-sky-200 bg-gradient-to-r from-sky-50 to-indigo-50 p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs text-sky-950">
            <div className="flex items-center gap-2">
              <FiPercent className="text-sky-600 text-base flex-shrink-0" />
              <div>
                <span className="font-bold">Active Promotion: </span>
                <span>{activePromotions[0].name} — {activePromotions[0].description}</span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Tag color="blue" className="font-mono font-bold text-[11px] m-0">
                PROMO PRIORITY {activePromotions[0].priority ?? 1}
              </Tag>
            </div>
          </div>
        )}

        {cardDetails.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 sm:p-14 text-center space-y-4">
            <Empty description="No architectural items in your quotation cart yet" />
            <div className="pt-2">
              <Link
                to="/products"
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#22577A] text-white text-xs sm:text-sm font-semibold no-underline"
              >
                <span>Explore Architectural Systems</span>
                <FiArrowRight />
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Left 2 cols: Cart Item Cards */}
            <div className="lg:col-span-2 space-y-4">
              {cardDetails.map((design) => {
                const cfg = cartConfigs[design.DesignID] || {
                  itemType: "regular",
                  quantity: 1,
                  glazing: "standard_clear",
                  finish: "matte_black",
                };
                const basePrice = design.price || 125000;
                const glazingOpt = GLAZING_OPTIONS.find((g) => g.value === cfg.glazing);
                const mult = glazingOpt ? glazingOpt.priceMultiplier : 1.0;
                const unitPrice = Math.round(basePrice * mult);
                const lineTotal = unitPrice * cfg.quantity;

                return (
                  <article
                    key={design.DesignID}
                    className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 flex flex-col md:flex-row gap-5 shadow-[0_8px_24px_-18px_rgba(15,23,42,0.18)]"
                  >
                    {/* Item Image */}
                    <div className="w-full md:w-44 aspect-[4/3] rounded-xl bg-slate-100 overflow-hidden flex-shrink-0">
                      <img
                        src={design.Design_Image?.[0] || "/assets/products/door.jpg"}
                        alt={design.Design_Name}
                        className="w-full h-full object-cover block"
                      />
                    </div>

                    {/* Item Info & Customizers */}
                    <div className="flex-1 flex flex-col justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <span className="text-[10px] font-bold uppercase tracking-wider text-[#3393B8]">
                              ID: #{design.DesignID} • {cfg.itemType.toUpperCase().replace("_", " ")}
                            </span>
                            <h2 className="text-base font-bold text-[#14171A] leading-snug m-0">
                              {design.Design_Name}
                            </h2>
                          </div>
                          <div className="text-right">
                            <div className="text-base font-extrabold text-[#22577A] tabular-nums">
                              {formatCurrencyLkr(lineTotal)}
                            </div>
                            <div className="text-[11px] text-slate-400">
                              {formatCurrencyLkr(unitPrice)} × {cfg.quantity}
                            </div>
                          </div>
                        </div>

                        <p className="mt-1.5 text-xs text-[#5F6672] line-clamp-2 leading-relaxed m-0">
                          {design.Design_Description}
                        </p>
                      </div>

                      {/* Customization Options (Phase 041 & 042) */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-slate-100 text-xs">
                        <div>
                          <label className="text-[11px] font-semibold text-slate-500 block mb-1">
                            Glazing Specification:
                          </label>
                          <select
                            value={cfg.glazing}
                            onChange={(e) => updateItemConfig(design.DesignID, { glazing: e.target.value })}
                            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs text-slate-700 font-medium"
                          >
                            {GLAZING_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="text-[11px] font-semibold text-slate-500 block mb-1">
                            Aluminium Finish Profile:
                          </label>
                          <select
                            value={cfg.finish}
                            onChange={(e) => updateItemConfig(design.DesignID, { finish: e.target.value })}
                            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs text-slate-700 font-medium"
                          >
                            {FINISH_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      {/* Controls Footer */}
                      <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
                        {/* Quantity Controls */}
                        <div className="flex items-center gap-1.5 bg-slate-100 rounded-lg p-1">
                          <button
                            type="button"
                            onClick={() => updateQuantity(design.DesignID, -1)}
                            className="w-7 h-7 flex items-center justify-center rounded bg-white hover:bg-slate-200 border-0 cursor-pointer text-slate-700 text-xs"
                            title="Decrease quantity"
                          >
                            <FiMinus />
                          </button>
                          <span className="w-8 text-center font-bold text-xs tabular-nums text-slate-800">
                            {cfg.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateQuantity(design.DesignID, 1)}
                            className="w-7 h-7 flex items-center justify-center rounded bg-white hover:bg-slate-200 border-0 cursor-pointer text-slate-700 text-xs"
                            title="Increase quantity"
                          >
                            <FiPlus />
                          </button>
                        </div>

                        {/* Action buttons */}
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openOfferDialog(design)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-amber-200 bg-amber-50 hover:bg-amber-100 text-[11px] font-semibold text-amber-900 cursor-pointer transition-colors"
                            title="Make a negotiated price offer for this item"
                          >
                            <FiDollarSign />
                            <span>Make an Offer</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => removeDesign(design.DesignID)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-[11px] font-semibold text-red-700 cursor-pointer transition-colors"
                          >
                            <FiTrash2 />
                            <span>Remove</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Right col: Order Summary & Coupon Engine */}
            <div className="space-y-5">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_8px_24px_-18px_rgba(15,23,42,0.18)] space-y-4">
                <h3 className="text-base font-extrabold text-[#14171A] m-0 border-b border-slate-100 pb-3">
                  Quotation Financial Summary
                </h3>

                {/* Subtotal details */}
                <div className="space-y-2.5 text-xs">
                  <div className="flex justify-between text-slate-600">
                    <span>Systems Base Subtotal:</span>
                    <span className="font-semibold text-slate-900 tabular-nums">
                      {formatCurrencyLkr(subtotal)}
                    </span>
                  </div>

                  <div className="flex justify-between text-slate-600">
                    <span>Delivery & Rigging:</span>
                    <span className="font-semibold text-slate-900 tabular-nums">
                      {estimatedDeliveryFee === 0 ? "FREE" : formatCurrencyLkr(estimatedDeliveryFee)}
                    </span>
                  </div>

                  {promotionalDiscount > 0 && (
                    <div className="flex justify-between text-emerald-600 font-medium">
                      <span>Coupon Discount:</span>
                      <span className="tabular-nums">
                        - {formatCurrencyLkr(promotionalDiscount)}
                      </span>
                    </div>
                  )}

                  <div className="border-t border-slate-200 pt-3 flex justify-between items-baseline">
                    <span className="text-sm font-bold text-slate-900">Total Contract Value:</span>
                    <span className="text-lg font-extrabold text-[#22577A] tabular-nums">
                      {formatCurrencyLkr(totalPayable)}
                    </span>
                  </div>
                </div>

                {/* Advance 30% Deposit breakdown */}
                <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-3 space-y-1.5 text-xs text-sky-950">
                  <div className="flex justify-between font-bold">
                    <span>Required Advance (30%):</span>
                    <span className="text-[#22577A] tabular-nums font-extrabold">
                      {formatCurrencyLkr(depositAmount)}
                    </span>
                  </div>
                  <div className="flex justify-between text-[11px] text-sky-800">
                    <span>Remaining Balance upon Site Handover:</span>
                    <span className="tabular-nums">{formatCurrencyLkr(balanceAmount)}</span>
                  </div>
                  <p className="text-[10px] text-sky-700 m-0 pt-1 leading-snug">
                    * Advance secures extruded profile allocation, tempered glass fabrication, and factory scheduling.
                  </p>
                </div>

                {/* Coupon Input Box (Phase 044) */}
                <div className="pt-2 border-t border-slate-100 space-y-2">
                  <label className="text-xs font-semibold text-slate-700 block">
                    Have a Promotional Coupon?
                  </label>
                  <div className="flex gap-2">
                    <Input
                      placeholder="e.g. INNOFIRST15"
                      value={couponCode}
                      onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                      prefix={<FiTag className="text-slate-400" />}
                      className="font-mono text-xs uppercase"
                    />
                    <button
                      type="button"
                      onClick={handleApplyCoupon}
                      disabled={couponLoading}
                      className="px-3 py-1.5 rounded-lg bg-[#22577A] text-white text-xs font-semibold border-0 cursor-pointer hover:bg-[#3393B8] disabled:opacity-50"
                    >
                      {couponLoading ? "Checking..." : "Apply"}
                    </button>
                  </div>
                  {appliedCoupon && (
                    <div className="flex items-center justify-between text-xs text-emerald-700 bg-emerald-50 px-2 py-1 rounded border border-emerald-200">
                      <span>✓ {appliedCoupon.code} applied ({appliedCoupon.description})</span>
                      <button
                        type="button"
                        onClick={() => setAppliedCoupon(null)}
                        className="text-red-500 hover:text-red-700 border-0 bg-transparent cursor-pointer font-bold"
                      >
                        ✕
                      </button>
                    </div>
                  )}
                </div>

                {/* Checkout Trigger */}
                <button
                  type="button"
                  onClick={openCheckoutDialog}
                  className="w-full min-h-[46px] rounded-xl bg-gradient-to-r from-[#22577A] via-[#3393B8] to-[#5CB6D2] hover:brightness-105 text-white text-sm font-bold border-0 cursor-pointer shadow-sm transition-all flex items-center justify-center gap-2"
                >
                  <span>Proceed to Commercial Checkout</span>
                  <FiArrowRight />
                </button>

                {/* Trust Badges */}
                <div className="pt-2 flex items-center justify-around text-[10px] text-slate-500 border-t border-slate-100">
                  <span className="flex items-center gap-1">
                    <FiShield className="text-[#3393B8]" /> ISO 9001 Certified
                  </span>
                  <span className="flex items-center gap-1">
                    <FiCheckCircle className="text-[#3393B8]" /> 10-Yr Warranty
                  </span>
                  <span className="flex items-center gap-1">
                    <FiClock className="text-[#3393B8]" /> 14-Day Delivery
                  </span>
                </div>
              </div>

              {/* Installment preview banner (Phase 056) */}
              <div className="rounded-2xl border border-slate-200 bg-white p-4 text-xs space-y-2">
                <div className="flex items-center gap-2 font-bold text-slate-800">
                  <FiCreditCard className="text-[#22577A]" />
                  <span>0% Easy Payment Plans</span>
                </div>
                <p className="text-[11px] text-slate-500 m-0">
                  Spread your payments across 3, 6, or 12 months with Commercial Bank, Sampath Bank, or Koko BNPL.
                </p>
                <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                  <div className="bg-slate-50 p-2 rounded-lg border border-slate-100">
                    <div className="text-[10px] text-slate-400">3 Months</div>
                    <div className="text-xs font-bold text-slate-800 tabular-nums">
                      {formatCurrencyLkr(Math.round(totalPayable / 3))}/mo
                    </div>
                  </div>
                  <div className="bg-slate-50 p-2 rounded-lg border border-slate-100">
                    <div className="text-[10px] text-slate-400">6 Months</div>
                    <div className="text-xs font-bold text-slate-800 tabular-nums">
                      {formatCurrencyLkr(Math.round(totalPayable / 6))}/mo
                    </div>
                  </div>
                  <div className="bg-slate-50 p-2 rounded-lg border border-slate-100">
                    <div className="text-[10px] text-slate-400">12 Months</div>
                    <div className="text-xs font-bold text-[#22577A] tabular-nums">
                      {formatCurrencyLkr(Math.round(totalPayable / 12))}/mo
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Checkout Modal (Phases 042 & 051 - 058) */}
      <Modal
        title={
          <div className="flex items-center gap-2">
            <FiShield className="text-[#22577A]" />
            <span>Commercial Checkout & Fabrication Order</span>
          </div>
        }
        open={isCheckoutModalOpen}
        onCancel={() => setIsCheckoutModalOpen(false)}
        footer={null}
        centered
        width="min(760px, calc(100vw - 24px))"
      >
        <Form layout="vertical" form={form} onFinish={submitOrder} className="pt-2 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Form.Item
              label="Authorized Representative Name"
              name="name"
              rules={[{ required: true, message: "Please enter your full name" }]}
              className="m-0"
            >
              <Input placeholder="e.g. Arch. Samantha Perera" />
            </Form.Item>

            <Form.Item
              label="Corporate / Official Email"
              name="email"
              rules={[
                { required: true, message: "Please enter your email" },
                { type: "email", message: "Enter a valid email" },
              ]}
              className="m-0"
            >
              <Input placeholder="client@innovista-architects.lk" />
            </Form.Item>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Form.Item
              label="Direct Contact Number"
              name="phone"
              rules={[{ required: true, message: "Enter contact telephone number" }]}
              className="m-0"
            >
              <Input placeholder="+94 77 123 4567" />
            </Form.Item>

            <Form.Item label="Company / Architectural Studio (Optional)" name="company" className="m-0">
              <Input placeholder="e.g. Design Atelier Colombo" />
            </Form.Item>
          </div>

          <Form.Item
            label="Site Installation Address / District"
            name="projectAddress"
            rules={[{ required: true, message: "Enter project installation site address" }]}
            className="m-0"
          >
            <Input placeholder="Lot 45, Horton Place, Colombo 07" />
          </Form.Item>

          {/* Delivery Zone selection */}
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700 block">
              Logistics Delivery Zone:
            </label>
            <Select
              value={deliveryZone}
              onChange={setDeliveryZone}
              className="w-full"
              options={DELIVERY_ZONES.map((z) => ({
                label: `${z.label} (${z.fee === 0 ? "FREE" : formatCurrencyLkr(z.fee)})`,
                value: z.value,
              }))}
            />
          </div>

          {/* Payment Terms & Advance System (Phase 055) */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
            <label className="text-xs font-bold text-slate-800 block">
              Payment Terms & Deposit Structure:
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setPaymentMode("deposit_30")}
                className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${
                  paymentMode === "deposit_30"
                    ? "border-[#22577A] bg-sky-50/80 shadow-xs"
                    : "border-slate-200 bg-white"
                }`}
              >
                <div className="text-xs font-bold text-slate-900">30% Advance Deposit</div>
                <div className="text-[11px] text-sky-800 font-extrabold mt-1">
                  {formatCurrencyLkr(depositAmount)} Due Now
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5">
                  Remaining 70% upon site delivery
                </div>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMode("full")}
                className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${
                  paymentMode === "full"
                    ? "border-[#22577A] bg-sky-50/80 shadow-xs"
                    : "border-slate-200 bg-white"
                }`}
              >
                <div className="text-xs font-bold text-slate-900">100% Full Payment</div>
                <div className="text-[11px] text-[#22577A] font-extrabold mt-1">
                  {formatCurrencyLkr(totalPayable)}
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5">
                  Fastest dispatch & expedited fabrication
                </div>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMode("trade_credit")}
                className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${
                  paymentMode === "trade_credit"
                    ? "border-[#22577A] bg-sky-50/80 shadow-xs"
                    : "border-slate-200 bg-white"
                }`}
              >
                <div className="text-xs font-bold text-slate-900">Corporate Trade Credit</div>
                <div className="text-[11px] text-indigo-800 font-extrabold mt-1">
                  Net-30 Invoice
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5">
                  Subject to credit appraisal
                </div>
              </button>
            </div>

            {/* Payment Method Selector */}
            <div className="pt-2 border-t border-slate-200 space-y-2">
              <label className="text-xs font-semibold text-slate-700 block">
                Payment Provider / Channel:
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setPaymentMethod("bank_transfer")}
                  className={`p-2.5 rounded-lg border text-left flex items-center gap-2 cursor-pointer ${
                    paymentMethod === "bank_transfer"
                      ? "border-[#22577A] bg-white font-bold"
                      : "border-slate-200 bg-slate-50 text-slate-600"
                  }`}
                >
                  <FiDollarSign className="text-emerald-600" />
                  <span>Direct Bank Wire Transfer (Audit Verified)</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentMethod("card")}
                  className={`p-2.5 rounded-lg border text-left flex items-center gap-2 cursor-pointer ${
                    paymentMethod === "card"
                      ? "border-[#22577A] bg-white font-bold"
                      : "border-slate-200 bg-slate-50 text-slate-600"
                  }`}
                >
                  <FiCreditCard className="text-sky-600" />
                  <span>IPG Online Gateway (Visa/Mastercard)</span>
                </button>
              </div>

              {/* Bank Details & Reference Box */}
              {paymentMethod === "bank_transfer" && (
                <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50/70 p-3 space-y-2 text-xs">
                  <div className="font-semibold text-amber-900">
                    Bank Account Details for Wire Deposit:
                  </div>
                  <div className="text-[11px] text-amber-800 space-y-0.5 font-mono">
                    <div>Bank: Commercial Bank of Ceylon PLC</div>
                    <div>Account Name: Innovista Aluminium Systems Ltd</div>
                    <div>Account No: 1000 8421 9904</div>
                    <div>Branch: Colombo Super Branch (Branch Code 014)</div>
                  </div>
                  <div className="pt-1">
                    <label className="text-[11px] font-semibold text-amber-950 block mb-1">
                      Bank Wire Slip / Reference Transaction ID:
                    </label>
                    <Input
                      placeholder="e.g. TXN-CEYLON-98421"
                      value={bankReference}
                      onChange={(e) => setBankReference(e.target.value)}
                      className="text-xs font-mono"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Terms & Conditions Checkbox (Mandatory for Phase 042 checkout validation) */}
          <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-2">
            <label className="flex items-start gap-2.5 cursor-pointer text-xs text-slate-700 select-none">
              <input
                type="checkbox"
                checked={termsAccepted}
                onChange={(e) => setTermsAccepted(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-[#22577A] focus:ring-sky-500"
              />
              <span>
                I agree to the <strong>Commercial Fabrication Terms</strong>, dimensional tolerance specifications (±1.5mm), standard 14-day production timeline, and 10-year architectural powdercoat warranty conditions.
              </span>
            </label>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[46px] rounded-xl bg-gradient-to-r from-[#22577A] via-[#3393B8] to-[#5CB6D2] text-white text-sm font-bold border-0 cursor-pointer disabled:opacity-60 shadow-sm transition-all"
          >
            {submitting ? "Validating & Confirming Order..." : `Confirm Order (${paymentMode === "deposit_30" ? formatCurrencyLkr(depositAmount) : formatCurrencyLkr(totalPayable)})`}
          </button>
        </Form>
      </Modal>

      {/* Saved Carts Modal (Phase 041) */}
      <Modal
        title="Saved Quotation Carts"
        open={isSavedCartsModalOpen}
        onCancel={() => setIsSavedCartsModalOpen(false)}
        footer={null}
        centered
        width="min(560px, calc(100vw - 24px))"
      >
        <div className="py-2 space-y-3">
          {savedCarts.length === 0 ? (
            <Empty description="No saved carts yet. Click 'Save Current' on any active cart to store." />
          ) : (
            <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-1">
              {savedCarts.map((entry) => (
                <div
                  key={entry.id}
                  className="rounded-xl border border-slate-200 bg-white p-3.5 flex items-center justify-between gap-3 text-xs shadow-xs"
                >
                  <div>
                    <div className="font-bold text-slate-800">{entry.name}</div>
                    <div className="text-[11px] text-slate-500">
                      {entry.items.length} item(s) • Saved {new Date(entry.savedAt).toLocaleDateString()}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => restoreSavedCart(entry, false)}
                      className="px-2.5 py-1.5 rounded-lg bg-[#22577A] text-white text-xs font-semibold border-0 cursor-pointer hover:bg-[#3393B8]"
                    >
                      Restore
                    </button>
                    <button
                      type="button"
                      onClick={() => restoreSavedCart(entry, true)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer hover:bg-slate-100"
                    >
                      Merge
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteSavedCart(entry.id)}
                      className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 border-0 cursor-pointer"
                      title="Delete saved cart"
                    >
                      <FiTrash2 />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </Modal>

      {/* Negotiate Product Offer Modal (Phase 045) */}
      <Modal
        title="Negotiate Product Offer"
        open={isOfferModalOpen}
        onCancel={() => setIsOfferModalOpen(false)}
        footer={null}
        centered
        width="min(480px, calc(100vw - 24px))"
      >
        {activeOfferItem && (
          <div className="pt-2 space-y-4 text-xs">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 flex items-center gap-3">
              <img
                src={activeOfferItem.Design_Image?.[0] || "/assets/products/door.jpg"}
                alt={activeOfferItem.Design_Name}
                className="w-14 h-14 rounded-lg object-cover"
              />
              <div>
                <div className="font-bold text-slate-800">{activeOfferItem.Design_Name}</div>
                <div className="text-slate-500">
                  Standard List Price: {formatCurrencyLkr(activeOfferItem.price || 125000)}
                </div>
              </div>
            </div>

            <div className="space-y-1">
              <label className="font-bold text-slate-700 block">
                Your Proposed Unit Price (LKR):
              </label>
              <Input
                type="number"
                value={offerPriceInput}
                onChange={(e) => setOfferPriceInput(e.target.value)}
                placeholder="Enter proposed price"
                className="text-sm font-semibold"
              />
              <span className="text-[10px] text-slate-400">
                * Note: Margin limit rules evaluate offers automatically. Exceeding floor limits triggers real-time counter-offers.
              </span>
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-slate-700 block">
                Offer Justification / Project Scale Notes:
              </label>
              <Input.TextArea
                rows={3}
                value={offerNotesInput}
                onChange={(e) => setOfferNotesInput(e.target.value)}
                placeholder="e.g. Multi-story hotel development with 24 identical units..."
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsOfferModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={submitNegotiatedOffer}
                disabled={submitting}
                className="px-4 py-2 rounded-xl bg-[#22577A] text-white text-xs font-bold border-0 cursor-pointer hover:bg-[#3393B8] disabled:opacity-50"
              >
                {submitting ? "Submitting Offer..." : "Submit Offer for Review"}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

export default OrderCart;
