import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { App as AntdApp, Empty, Form, Input, Modal, Select } from "antd";
import {
  FiArrowRight,
  FiCheckCircle,
  FiClock,
  FiCreditCard,
  FiHeart,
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
import { useFurniture } from "../Context/useFurniture";
import { auth } from "../lib/firebase";
import { saveOrderToFirestore } from "../lib/firestoreService";
import PageMetadata from "../components/PageMetadata";
import { formatCurrencyLkr } from "../utils/adminPortalHelpers";
import { formatLkr, LKR_RATE_PER_USD } from "../../../shared/currencyHelpers";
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
} from "../../../shared/promoHelpers";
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
  fromServer?: boolean;
  items: { id: number; config: ItemConfig }[];
  furnishItemsCount?: number;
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
  const {
    cart: furnishCart,
    formatPrice,
    updateCartQuantity,
    removeFromCart: removeFurnishFromCart,
    clearCart: clearFurnishCart,
    wishlist,
    setIsWishlistOpen,
    promotions: contextPromotions,
    promoCards,
  } = useFurniture();

  // Architectural quotation cart state
  const [cartIds, setCartIds] = useState<number[]>([]);
  const [cartConfigs, setCartConfigs] = useState<Record<number, ItemConfig>>({});
  const [cardDetails, setCardDetails] = useState<DesignDetails[]>([]);

  // Modals & submission state
  const [isCheckoutModalOpen, setIsCheckoutModalOpen] = useState(false);
  const [isFurnishCheckoutOpen, setIsFurnishCheckoutOpen] = useState(false);
  const [isOfferModalOpen, setIsOfferModalOpen] = useState(false);
  const [isSavedCartsModalOpen, setIsSavedCartsModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Negotiated offer modal state
  const [activeOfferItem, setActiveOfferItem] = useState<DesignDetails | null>(null);
  const [offerPriceInput, setOfferPriceInput] = useState<string>("");
  const [offerNotesInput, setOfferNotesInput] = useState<string>("");

  // Saved carts (merged server + local)
  const [savedCarts, setSavedCarts] = useState<SavedCartEntry[]>([]);

  // Checkout inputs
  const [deliveryZone, setDeliveryZone] = useState("colombo_metro");
  const [paymentMode, setPaymentMode] = useState<"full" | "deposit_30" | "trade_credit">("deposit_30");
  const [paymentMethod, setPaymentMethod] = useState<"card" | "bank_transfer" | "credit">("bank_transfer");
  const [bankReference, setBankReference] = useState("");
  const [termsAccepted, setTermsAccepted] = useState(false);

  // Furnish Express Checkout state
  const [furnishCustomerName, setFurnishCustomerName] = useState(user?.name || "");
  const [furnishCustomerEmail, setFurnishCustomerEmail] = useState(user?.email || "");
  const [furnishCustomerPhone, setFurnishCustomerPhone] = useState(user?.phone || "");
  const [furnishAddress, setFurnishAddress] = useState("");
  const [furnishPaymentPlan, setFurnishPaymentPlan] = useState<"full" | "deposit_50" | "deposit_30">("full");
  const [furnishWhiteGlove, setFurnishWhiteGlove] = useState(true);
  const [confirmedFurnishOrder, setConfirmedFurnishOrder] = useState<string | null>(null);
  const [confirmedArchOrder, setConfirmedArchOrder] = useState<string | null>(null);

  // Coupons & Promotions
  const [couponCode, setCouponCode] = useState("");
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
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);
  const [couponLoading, setCouponLoading] = useState(false);
  const [activePromotions, setActivePromotions] = useState<Promotion[]>([]);

  const [form] = Form.useForm();

  useEffect(() => {
    if (user?.name && !furnishCustomerName) setFurnishCustomerName(user.name);
    if (user?.email && !furnishCustomerEmail) setFurnishCustomerEmail(user.email);
    if (user?.phone && !furnishCustomerPhone) setFurnishCustomerPhone(user.phone);
  }, [user, furnishCustomerName, furnishCustomerEmail, furnishCustomerPhone]);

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
        message.success(`Claimed voucher "${normalized}" auto-applied in your Shopping Bag!`);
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

  useEffect(() => {
    sessionStorage.setItem("innovista_in_checkout", "true");
    return () => {
      sessionStorage.removeItem("innovista_in_checkout");
    };
  }, []);

  const loadSavedCarts = useCallback(async () => {
    let localEntries: SavedCartEntry[] = [];
    try {
      const data = JSON.parse(localStorage.getItem("innovista_saved_carts") || "[]");
      localEntries = Array.isArray(data) ? data : [];
    } catch {
      localEntries = [];
    }

    if (isLoggedIn) {
      try {
        const res = await AxiosConfig.get<{
          data?: Array<{
            id: string;
            title?: string;
            createdAt?: string;
            updatedAt?: string;
            items?: Array<{ productId: string; quantity: number; customizationSpecs?: Record<string, unknown> }>;
          }>;
        }>("/api/v1/commerce/cart/saved");
        const serverRows = Array.isArray(res.data?.data) ? res.data.data : [];
        const mappedServer: SavedCartEntry[] = serverRows.map((row) => ({
          id: row.id,
          name: row.title || `Saved Cart (${row.id.slice(-4)})`,
          savedAt: row.updatedAt || row.createdAt || new Date().toISOString(),
          fromServer: true,
          items: (row.items || [])
            .map((it) => ({
              id: Number(it.productId),
              config: {
                itemType: "regular" as ItemType,
                quantity: Number(it.quantity || 1),
                glazing: String(it.customizationSpecs?.glazing || "standard_clear"),
                finish: String(it.customizationSpecs?.finish || "matte_black"),
              },
            }))
            .filter((it) => Number.isFinite(it.id) && it.id > 0),
          furnishItemsCount: (row.items || []).filter((it) => isNaN(Number(it.productId))).length,
        }));
        const merged = [
          ...mappedServer,
          ...localEntries.filter((le) => !mappedServer.some((se) => se.id === le.id)),
        ];
        setSavedCarts(merged);
        return;
      } catch {
        // fallback to local entries
      }
    }
    setSavedCarts(localEntries);
  }, [isLoggedIn]);

  const loadCart = useCallback(() => {
    try {
      const stored = JSON.parse(localStorage.getItem("cart") || "[]");
      const ids: number[] = Array.isArray(stored)
        ? stored
            .map((item) =>
              typeof item === "object" && item !== null ? Number(item.id) : Number(item)
            )
            .filter((n) => !isNaN(n) && n > 0)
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

  const persistCart = (ids: number[], configs: Record<number, ItemConfig>) => {
    localStorage.setItem("cart", JSON.stringify(ids));
    localStorage.setItem("innovista_cart_configs", JSON.stringify(configs));
    setCartIds(ids);
    setCartConfigs(configs);
    window.dispatchEvent(new Event("innovista-cart-updated"));
  };

  const fetchPromotions = useCallback(async () => {
    if (contextPromotions.length > 0) {
      setActivePromotions(contextPromotions);
    }
    try {
      const res = await AxiosConfig.get("/api/v1/commerce/promotions?activeOnly=true");
      const rawPromos = Array.isArray(res.data?.promotions)
        ? res.data.promotions
        : Array.isArray(res.data?.data)
        ? res.data.data
        : [];
      if (rawPromos.length > 0) {
        setActivePromotions(rawPromos);
      }
    } catch {
      // keep existing promotions
    }
  }, [contextPromotions]);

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

  const updateQuantity = (id: number, delta: number) => {
    const current = cartConfigs[id]?.quantity || 1;
    const next = Math.max(1, current + delta);
    const updated = {
      ...cartConfigs,
      [id]: {
        ...(cartConfigs[id] || {
          itemType: "regular",
          glazing: "standard_clear",
          finish: "matte_black",
        }),
        quantity: next,
      },
    };
    persistCart(cartIds, updated);
  };

  const updateItemConfig = (id: number, patch: Partial<ItemConfig>) => {
    const updated = {
      ...cartConfigs,
      [id]: {
        ...(cartConfigs[id] || {
          itemType: "regular",
          quantity: 1,
          glazing: "standard_clear",
          finish: "matte_black",
        }),
        ...patch,
      },
    };
    persistCart(cartIds, updated);
    message.success("Specification updated");
  };

  const removeDesign = (id: number) => {
    const nextIds = cartIds.filter((item) => item !== id);
    const nextConfigs = { ...cartConfigs };
    delete nextConfigs[id];
    persistCart(nextIds, nextConfigs);
    message.success("Item removed from quotation cart");
  };

  const clearCart = () => {
    persistCart([], {});
    message.info("Architectural quotation cart cleared");
  };

  const saveCartForLater = async () => {
    if (!cartIds.length && !furnishCart.length) {
      message.warning("Your cart is currently empty");
      return;
    }
    const cartName = `Saved Bag #${Date.now().toString().slice(-4)} (${new Date().toLocaleDateString()})`;

    if (isLoggedIn) {
      try {
        const itemsPayload = [
          ...cartIds.map((id) => ({
            productId: String(id),
            productName:
              cardDetails.find((d) => d.DesignID === id)?.Design_Name || `Design #${id}`,
            quantity: cartConfigs[id]?.quantity || 1,
            unitPrice: cardDetails.find((d) => d.DesignID === id)?.price || 125000,
            customizationSpecs: cartConfigs[id] || {},
          })),
          ...furnishCart.map((fc) => ({
            productId: fc.product.id,
            productName: fc.product.name,
            quantity: fc.quantity,
            unitPrice: fc.product.price + (fc.customization?.totalCustomizationDelta || 0),
            customizationSpecs: { selectedColor: fc.selectedColor, ...fc.customization },
          })),
        ];
        await AxiosConfig.post("/api/v1/commerce/cart/save", {
          title: cartName,
          items: itemsPayload,
        });
        await loadSavedCarts();
        message.success(`Saved to your account as "${cartName}"`);
        return;
      } catch {
        // fallback to localStorage
      }
    }

    const entry: SavedCartEntry = {
      id: `cart_${Date.now()}`,
      name: cartName,
      savedAt: new Date().toISOString(),
      items: cartIds.map((id) => ({
        id,
        config: cartConfigs[id] || {
          itemType: "regular",
          quantity: 1,
          glazing: "standard_clear",
          finish: "matte_black",
        },
      })),
      furnishItemsCount: furnishCart.length,
    };
    const nextList = [entry, ...savedCarts.slice(0, 9)];
    localStorage.setItem("innovista_saved_carts", JSON.stringify(nextList));
    setSavedCarts(nextList);
    message.success(`Saved as "${cartName}"`);
  };

  const restoreSavedCart = (entry: SavedCartEntry, merge: boolean) => {
    if (!entry.items.length) {
      message.info("This saved snapshot contains no architectural system IDs.");
      setIsSavedCartsModalOpen(false);
      return;
    }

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

  const deleteSavedCart = async (entry: SavedCartEntry) => {
    if (entry.fromServer && isLoggedIn) {
      try {
        await AxiosConfig.delete(`/api/v1/commerce/cart/saved/${entry.id}`);
      } catch {
        // continue to local cleanup
      }
    }
    const nextList = savedCarts.filter((c) => c.id !== entry.id);
    localStorage.setItem(
      "innovista_saved_carts",
      JSON.stringify(nextList.filter((e) => !e.fromServer))
    );
    setSavedCarts(nextList);
    message.info("Saved cart removed");
  };

  const {
    subtotal,
    estimatedDeliveryFee,
    promotionalDiscount,
    totalPayable,
    depositAmount,
    balanceAmount,
  } = useMemo(() => {
    let sub = 0;
    cardDetails.forEach((design) => {
      const cfg = cartConfigs[design.DesignID] || {
        quantity: 1,
        glazing: "standard_clear",
      };
      const basePrice = design.price || 125000;
      const glazingOpt = GLAZING_OPTIONS.find((g) => g.value === cfg.glazing);
      const mult = glazingOpt ? glazingOpt.priceMultiplier : 1.0;
      sub += Math.round(basePrice * mult) * cfg.quantity;
    });

    const zone = DELIVERY_ZONES.find((z) => z.value === deliveryZone);
    let delFee = zone ? zone.fee : 0;

    const hasFreeDeliveryPromo = activePromotions.some(
      (p) =>
        p.promotionType === "free_delivery" &&
        (!p.minOrderAmount || sub >= p.minOrderAmount)
    );
    if (
      hasFreeDeliveryPromo ||
      (appliedCoupon && appliedCoupon.discountType === "free_delivery")
    ) {
      delFee = 0;
    }

    let promoDisc = 0;
    if (appliedCoupon) {
      if (appliedCoupon.discountType === "percentage") {
        promoDisc += Math.round(sub * (appliedCoupon.discountValue / 100));
      } else if (appliedCoupon.discountType === "fixed") {
        promoDisc += appliedCoupon.discountValue;
      }
    }

    const total = Math.max(0, sub + delFee - promoDisc);
    const deposit = Math.round(total * 0.3);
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

  const furnishPromoResult = useMemo(() => {
    return evaluateCartPromotions({
      cartItems: furnishCart.map((item) => ({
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
  }, [furnishCart, claimedCodes, preferredClaimedCode, user, promoCards]);

  const furnishSubtotalLkr = furnishPromoResult.subtotalLkr;
  const furnishDiscountLkr = useMemo(() => {
    let disc = furnishPromoResult.totalPromoDiscountLkr;
    if (appliedCoupon && furnishSubtotalLkr > 0) {
      const extra =
        appliedCoupon.discountType === "percentage"
          ? Math.round(furnishSubtotalLkr * (appliedCoupon.discountValue / 100))
          : Math.min(furnishSubtotalLkr, appliedCoupon.discountValue);
      disc = Math.max(disc, extra);
    }
    return Math.min(furnishSubtotalLkr, disc);
  }, [furnishPromoResult.totalPromoDiscountLkr, appliedCoupon, furnishSubtotalLkr]);

  const furnishDeliveryLkr =
    furnishSubtotalLkr === 0
      ? 0
      : !furnishWhiteGlove || furnishPromoResult.freeDeliveryUnlocked || furnishSubtotalLkr >= FREE_DELIVERY_THRESHOLD_LKR
      ? 0
      : STANDARD_DELIVERY_FEE_LKR;
  const furnishTotalLkr = Math.max(0, furnishSubtotalLkr - furnishDiscountLkr + furnishDeliveryLkr);

  const handleApplyCoupon = async () => {
    const raw = couponCode.trim();
    if (!raw) {
      message.warning("Please enter a promotional coupon code");
      return;
    }

    const normalized = normalizePromoCode(raw);
    const localOffer = findPromoOfferByCode(normalized, promoCards);

    if (localOffer) {
      if (localOffer.claimMode === "AUTOMATIC") {
        message.info(
          `"${localOffer.code}" is an automatic promotion — it applies automatically when your bag meets the criteria.`
        );
        return;
      }

      if (!isLoggedIn || !user) {
        try {
          localStorage.setItem(PENDING_CLAIM_CODE_KEY, localOffer.code);
        } catch {
          // ignore
        }
        message.info(`Sign in to claim "${localOffer.code}" into your wallet and apply it.`);
        navigate("/profile-login?redirect=%2Fordercart");
        return;
      }

      const nextClaimed = persistClaimedCouponCode(localOffer.code, user);
      setClaimedCodes(nextClaimed);
      setPreferredClaimedCode(localOffer.code);
      setCouponCode("");
      if (furnishSubtotalLkr > 0 && furnishSubtotalLkr < localOffer.minSpendLkr) {
        message.info(
          `${localOffer.code} claimed! Add ${formatLkr(localOffer.minSpendLkr - furnishSubtotalLkr)} more to unlock.`
        );
      } else {
        message.success(`Promo "${localOffer.code}" claimed & auto-applied in LKR!`);
      }
      return;
    }

    setCouponLoading(true);
    try {
      const orderAmtLkr = subtotal > 0 ? subtotal : furnishSubtotalLkr;
      const res = await AxiosConfig.post("/api/v1/commerce/coupons/validate", {
        code: normalized,
        orderAmount: orderAmtLkr,
        customerId: user?.id || "guest",
      });
      if (res.data?.success && res.data.coupon) {
        setAppliedCoupon(res.data.coupon);
        message.success(
          `Coupon "${res.data.coupon.code}" applied: ${res.data.coupon.description}`
        );
      } else {
        message.error(res.data?.error || "Invalid or expired coupon");
      }
    } catch {
      message.error("Unable to validate coupon code right now");
    } finally {
      setCouponLoading(false);
    }
  };

  const openOfferDialog = (item: DesignDetails) => {
    setActiveOfferItem(item);
    const currentPrice = item.price || 125000;
    setOfferPriceInput(String(Math.round(currentPrice * 0.9)));
    setOfferNotesInput("");
    setIsOfferModalOpen(true);
  };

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
          message.info(
            `Counter-Offer generated: ${formatCurrencyLkr(offer.counterPrice)}`
          );
        } else {
          message.success(
            "Negotiated offer submitted for architectural review! Expiry in 48 hours."
          );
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

  const openCheckoutDialog = () => {
    if (!cardDetails.length) {
      message.warning("Your architectural quotation list is empty");
      return;
    }
    form.setFieldsValue({
      name: user?.name || "",
      email: user?.email || "",
      phone: user?.phone || "+94 77 000 0000",
      company: "",
      projectAddress: "Colombo 07, Sri Lanka",
    });
    setTermsAccepted(false);
    setIsCheckoutModalOpen(true);
  };

  const submitOrder = async (values: {
    name: string;
    email: string;
    phone: string;
    company?: string;
    projectAddress?: string;
  }) => {
    if (!termsAccepted) {
      message.error(
        "Please accept the architectural terms & fabrication tolerances to proceed."
      );
      return;
    }

    if (paymentMethod === "bank_transfer" && !bankReference.trim()) {
      message.warning(
        "Please provide a bank wire transfer reference number for verification."
      );
      return;
    }

    try {
      setSubmitting(true);

      const itemsPayload = cardDetails.map((item) => {
        const cfg = cartConfigs[item.DesignID] || {
          quantity: 1,
          itemType: "regular",
          glazing: "standard_clear",
          finish: "matte_black",
        };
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
        paymentTerms:
          paymentMode === "deposit_30"
            ? "deposit_30_percent"
            : paymentMode === "trade_credit"
            ? "trade_credit_net30"
            : "full_advance",
        paymentMethod,
        appliedCouponCode: appliedCoupon?.code,
        termsAccepted: true,
        bankTransferReference:
          paymentMethod === "bank_transfer" ? bankReference : undefined,
      };

      const res = await AxiosConfig.post("/api/v1/commerce/orders", orderPayload);

      if (res.data?.success) {
        const createdOrder = res.data.order;
        setConfirmedArchOrder(createdOrder.orderNumber);
        message.success(`Order #${createdOrder.orderNumber} successfully registered!`);

        if (auth.currentUser?.emailVerified) {
          void saveOrderToFirestore(auth.currentUser, {
            orderNumber: String(createdOrder.orderNumber || `ARC_${Date.now()}`),
            customerName: String(values.name || ""),
            customerPhone: String(values.phone || ""),
            shippingAddress: orderPayload.shippingAddress,
            shippingCity: String(deliveryZone || ""),
            shippingCountry: "Sri Lanka",
            currency: "LKR",
            totalAmount: Number(totalPayable || 0),
            notes: values.company ? `Company: ${values.company}` : "",
            items: itemsPayload.map((it) => ({
              productId: it.productId,
              productName: it.productName,
              quantity: it.quantity,
              unitPrice: it.unitPrice,
            })),
          }).catch(() => {});
        }

        if (appliedCoupon?.code) {
          AxiosConfig.post(`/api/v1/commerce/coupons/${appliedCoupon.code}/redeem`, {
            orderNumber: createdOrder.orderNumber,
            discountAmount: promotionalDiscount,
          }).catch(() => {});
        }

        if (paymentMethod === "bank_transfer" && bankReference.trim()) {
          AxiosConfig.post("/api/v1/commerce/bank-transfers", {
            orderId: createdOrder.id,
            orderNumber: createdOrder.orderNumber,
            customerName: values.name,
            bankName: "Commercial Bank of Ceylon",
            referenceNumber: bankReference.trim(),
            amountTransferred:
              paymentMode === "deposit_30" ? depositAmount : totalPayable,
            evidenceUrl: `/uploads/bank_slips/${createdOrder.orderNumber}.pdf`,
          }).catch(() => {});
        }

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

  const submitFurnishOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!furnishCustomerName.trim() || !furnishCustomerEmail.trim()) {
      message.warning("Please provide your name and email for delivery confirmation.");
      return;
    }
    setSubmitting(true);
    try {
      const activeCode = furnishPromoResult.activeClaimedPromo?.offer.code || appliedCoupon?.code || undefined;
      const payload = {
        customerName: furnishCustomerName.trim(),
        customerEmail: furnishCustomerEmail.trim(),
        customerPhone: furnishCustomerPhone.trim(),
        shippingAddress: furnishAddress.trim() || "Standard Showroom Delivery",
        currency: "LKR",
        paymentMethod: "card",
        paymentPlan: furnishPaymentPlan,
        whiteGloveDelivery: furnishWhiteGlove,
        couponCode: activeCode,
        discountAmountLkr: furnishDiscountLkr,
        deliveryFeeLkr: furnishDeliveryLkr,
        totalAmountLkr: furnishTotalLkr,
        items: furnishCart.map((item) => ({
          productId: item.product.id,
          name: item.product.name,
          quantity: item.quantity,
          selectedColor: item.selectedColor,
          unitPrice: Math.round(
            (item.product.price + (item.customization?.totalCustomizationDelta || 0)) * LKR_RATE_PER_USD
          ),
          customization: item.customization,
        })),
      };

      const res = await AxiosConfig.post<{
        data?: { OrderID?: string };
      }>("/api/commerce/checkout", payload);

      const orderId = res.data?.data?.OrderID || `FRN-${Date.now().toString().slice(-6)}`;

      if (auth.currentUser?.emailVerified) {
        void saveOrderToFirestore(auth.currentUser, {
          orderNumber: String(orderId),
          customerName: furnishCustomerName.trim(),
          customerPhone: furnishCustomerPhone.trim(),
          shippingAddress: furnishAddress.trim() || "Standard Showroom Delivery",
          shippingCity: "",
          shippingCountry: "Sri Lanka",
          currency: "LKR",
          totalAmount: Number(furnishTotalLkr || 0),
          notes: furnishWhiteGlove ? "White-glove delivery requested" : "",
          items: furnishCart.map((item) => ({
            productId: item.product.id,
            productName: item.product.name,
            quantity: item.quantity,
            unitPrice: Math.round(
              (item.product.price + (item.customization?.totalCustomizationDelta || 0)) * LKR_RATE_PER_USD
            ),
          })),
        }).catch(() => {});
      }

      if (activeCode) {
        AxiosConfig.post(`/api/v1/commerce/coupons/${activeCode}/redeem`, {
          orderNumber: orderId,
          discountAmount: furnishDiscountLkr,
        }).catch(() => {});
      }

      setConfirmedFurnishOrder(orderId);
      clearFurnishCart();
      setIsFurnishCheckoutOpen(false);
      message.success(`Showroom order ${orderId} confirmed in LKR!`);
    } catch {
      message.error("Unable to complete showroom checkout. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const isEmptyAll = cardDetails.length === 0 && furnishCart.length === 0;

  return (
    <div
      style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
      className="min-h-[75vh] w-full bg-white text-slate-900 pb-24 md:pb-14"
    >
      <PageMetadata
        title="Shopping Bag & Architectural Quotation Cart"
        description="Review curated furnishings and architectural aluminium systems, apply seasonal promo codes, save snapshots, and complete checkout."
        canonicalPath="/ordercart"
        noIndex
      />

      {/* Top Header Strip */}
      <header className="w-full border-b border-neutral-200 bg-[#f6f7f9]">
        <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-7 sm:py-9 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <h1 className="text-xl sm:text-2xl lg:text-[28px] font-extrabold uppercase tracking-[0.04em] text-neutral-950 m-0">
            SHOPPING &amp; QUOTATION CART
          </h1>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setIsWishlistOpen(true)}
              className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-none border border-neutral-900 bg-white hover:bg-neutral-950 hover:text-white text-[11px] font-extrabold uppercase tracking-[0.12em] text-neutral-950 cursor-pointer transition-colors"
            >
              <FiHeart className="text-[#c85a32]" />
              <span>WISHLIST ({wishlist.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setIsSavedCartsModalOpen(true)}
              className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-none border border-neutral-900 bg-white hover:bg-neutral-950 hover:text-white text-[11px] font-extrabold uppercase tracking-[0.12em] text-neutral-950 cursor-pointer transition-colors"
            >
              <FiSave />
              <span>SAVED CARTS ({savedCarts.length})</span>
            </button>

            {!isEmptyAll && (
              <button
                type="button"
                onClick={saveCartForLater}
                className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-none border border-neutral-900 bg-white hover:bg-neutral-950 hover:text-white text-[11px] font-extrabold uppercase tracking-[0.12em] text-neutral-950 cursor-pointer transition-colors"
              >
                <FiSave />
                <span>SAVE SNAPSHOT</span>
              </button>
            )}

            <Link
              to="/shop"
              className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-5 py-2 rounded-none bg-neutral-950 hover:bg-[#0e4b5d] border border-neutral-950 hover:border-[#0e4b5d] text-white text-[11px] font-extrabold uppercase tracking-[0.14em] no-underline transition-colors"
            >
              <FiShoppingBag />
              <span>CONTINUE SHOPPING</span>
            </Link>
          </div>
        </div>
      </header>

      <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-8 space-y-6">
        {/* Order Confirmation Banner(s) */}
        {(confirmedFurnishOrder || confirmedArchOrder) && (
          <div className="rounded-none bg-neutral-950 text-white p-6 flex flex-wrap items-center justify-between gap-4 border border-neutral-900">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-none bg-white/15 flex items-center justify-center text-teal-200 shrink-0">
                <FiCheckCircle className="text-xl" />
              </div>
              <div>
                <div className="text-xs font-extrabold uppercase tracking-[0.14em] text-teal-200">
                  ORDER CONFIRMED
                </div>
                <div className="text-base font-bold text-white mt-0.5 tabular-nums">
                  Reference: {confirmedFurnishOrder || confirmedArchOrder}
                </div>
              </div>
            </div>
            <Link
              to="/shop"
              className="px-5 py-2.5 rounded-none bg-white text-neutral-950 border border-white text-[11px] font-extrabold uppercase tracking-[0.14em] no-underline hover:bg-[#0e4b5d] hover:text-white hover:border-[#0e4b5d] transition-colors"
            >
              BROWSE MORE PIECES
            </Link>
          </div>
        )}

        {/* Active Promotions Banner */}
        {activePromotions.length > 0 && (
          <div className="rounded-none border border-neutral-200 bg-[#fff6ee] px-5 py-4 flex flex-wrap items-center justify-between gap-3 text-xs text-neutral-950">
            <div className="flex items-center gap-2.5">
              <FiPercent className="text-[#c85a32] text-base shrink-0" />
              <div>
                <span className="font-extrabold uppercase tracking-[0.06em] text-neutral-950">
                  {activePromotions[0].name}:{" "}
                </span>
                <span className="text-neutral-700">{activePromotions[0].description}</span>
              </div>
            </div>
            <span className="text-xs font-extrabold uppercase tracking-[0.1em] text-[#c85a32]">
              CODE: FURNISH30
            </span>
          </div>
        )}

        {isEmptyAll ? (
          <div className="rounded-none border border-neutral-200 bg-[#f6f7f9] p-12 sm:p-16 text-center space-y-5">
            <Empty description="Your shopping bag and quotation cart are empty" />
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Link
                to="/shop"
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-none bg-neutral-950 hover:bg-[#0e4b5d] border border-neutral-950 hover:border-[#0e4b5d] text-white text-[11px] sm:text-xs font-extrabold uppercase tracking-[0.14em] no-underline transition-colors"
              >
                <span>SHOP CURATED FURNISHINGS</span>
                <FiArrowRight />
              </Link>
              <Link
                to="/products"
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-none border border-neutral-900 bg-white hover:bg-neutral-950 hover:text-white text-neutral-950 text-[11px] sm:text-xs font-extrabold uppercase tracking-[0.14em] no-underline transition-colors"
              >
                <span>EXPLORE ARCHITECTURAL SYSTEMS</span>
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-10">
            {/* SECTION A: CURATED SHOWROOM FURNISHINGS BAG */}
            {furnishCart.length > 0 && (
              <section aria-label="Showroom Furnishings Bag" className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-lg sm:text-xl font-extrabold uppercase tracking-[0.04em] text-neutral-950 m-0">
                      CURATED FURNISHINGS ({furnishCart.reduce((a, b) => a + b.quantity, 0)})
                    </h2>
                    <button
                      type="button"
                      onClick={() => {
                        clearFurnishCart();
                        message.info("Showroom bag cleared");
                      }}
                      className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-red-600 hover:underline bg-transparent border-0 cursor-pointer"
                    >
                      CLEAR BAG
                    </button>
                  </div>

                  {furnishCart.map((item) => {
                    const customDelta = item.customization?.totalCustomizationDelta || 0;
                    const unitUsd = item.product.price + customDelta;
                    const lineUsd = unitUsd * item.quantity;
                    return (
                      <article
                        key={`${item.product.id}-${item.selectedColor}`}
                        className="rounded-none border border-neutral-200 bg-white p-5 flex flex-col sm:flex-row gap-5"
                      >
                        <Link
                          to={`/product/${item.product.id}`}
                          className="w-full sm:w-40 aspect-square rounded-none bg-[#f6f7f9] overflow-hidden shrink-0 block"
                        >
                          <img
                            src={item.product.image}
                            alt={item.product.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover block"
                          />
                        </Link>

                        <div className="flex-1 flex flex-col justify-between gap-3">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <span className="text-[11px] font-bold uppercase tracking-wider text-teal-800">
                                {item.product.category} · {item.selectedColor}
                              </span>
                              <h3 className="text-lg font-bold text-slate-900 m-0 mt-0.5">
                                <Link
                                  to={`/product/${item.product.id}`}
                                  className="text-slate-900 hover:text-[#0e4b5d] no-underline"
                                >
                                  {item.product.name}
                                </Link>
                              </h3>
                              <p className="text-xs text-slate-500 m-0 mt-1">
                                Designed by {item.product.designer}
                              </p>
                              {item.customization && (
                                <p className="text-[11px] text-[#0e4b5d] font-medium m-0 mt-1">
                                  Custom Finish &amp; Sizing Applied (+{formatPrice(customDelta)})
                                </p>
                              )}
                            </div>

                            <div className="text-right">
                              <div className="text-lg font-extrabold text-[#0e4b5d] tabular-nums">
                                {formatPrice(lineUsd)}
                              </div>
                              <div className="text-xs text-slate-400 tabular-nums">
                                {formatPrice(unitUsd)} × {item.quantity}
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-neutral-200">
                            <div className="flex items-center gap-1.5 bg-[#f6f7f9] border border-neutral-200 rounded-none p-1">
                              <button
                                type="button"
                                aria-label="Decrease quantity"
                                onClick={() =>
                                  updateCartQuantity(
                                    item.product.id,
                                    item.selectedColor,
                                    item.quantity - 1
                                  )
                                }
                                className="w-8 h-8 flex items-center justify-center rounded-none bg-white hover:bg-neutral-100 border-0 cursor-pointer text-neutral-800 text-xs"
                              >
                                <FiMinus />
                              </button>
                              <span className="w-8 text-center font-bold text-xs tabular-nums text-neutral-950">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                aria-label="Increase quantity"
                                onClick={() =>
                                  updateCartQuantity(
                                    item.product.id,
                                    item.selectedColor,
                                    item.quantity + 1
                                  )
                                }
                                className="w-8 h-8 flex items-center justify-center rounded-none bg-white hover:bg-neutral-100 border-0 cursor-pointer text-neutral-800 text-xs"
                              >
                                <FiPlus />
                              </button>
                            </div>

                            <button
                              type="button"
                              onClick={() =>
                                removeFurnishFromCart(item.product.id, item.selectedColor)
                              }
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-none border border-red-300 bg-white hover:bg-red-600 hover:text-white text-[11px] font-extrabold uppercase tracking-[0.1em] text-red-700 cursor-pointer transition-colors"
                            >
                              <FiTrash2 />
                              <span>REMOVE</span>
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>

                {/* Showroom Summary Card */}
                <div className="space-y-4">
                  <div className="rounded-none border border-neutral-200 bg-[#f6f7f9] p-6 space-y-4">
                    <h3 className="text-sm font-extrabold uppercase tracking-[0.06em] text-neutral-950 m-0 border-b border-neutral-200 pb-3">
                      SHOWROOM ORDER SUMMARY (LKR)
                    </h3>

                    <div className="space-y-2.5 text-xs">
                      <div className="flex justify-between text-slate-600">
                        <span>Pieces Subtotal:</span>
                        <span className="font-bold text-slate-900 tabular-nums">
                          {formatLkr(furnishSubtotalLkr)}
                        </span>
                      </div>
                      <label className="flex items-center justify-between gap-2 text-slate-700 cursor-pointer">
                        <span className="inline-flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={furnishWhiteGlove}
                            onChange={(e) => setFurnishWhiteGlove(e.target.checked)}
                            className="rounded border-slate-300 text-[#0e4b5d]"
                          />
                          <span>White-Glove Room Assembly:</span>
                        </span>
                        <span className="font-bold text-slate-900 tabular-nums">
                          {furnishDeliveryLkr === 0 ? "FREE" : formatLkr(furnishDeliveryLkr)}
                        </span>
                      </label>

                      {/* Automatic Promotions Applied */}
                      {furnishPromoResult.autoAppliedPromos.map((ap) => (
                        <div
                          key={ap.offer.id}
                          className="flex justify-between text-emerald-700 font-semibold"
                        >
                          <span className="truncate pr-2">Auto · {ap.offer.title}:</span>
                          <span className="tabular-nums shrink-0">
                            {ap.discountLkr > 0 ? `- ${formatLkr(ap.discountLkr)}` : "FREE SHIP"}
                          </span>
                        </div>
                      ))}

                      {/* Claimed Wallet Voucher Applied */}
                      {furnishPromoResult.activeClaimedPromo && (
                        <div className="flex justify-between text-teal-800 font-semibold">
                          <span>Claimed · {furnishPromoResult.activeClaimedPromo.offer.code}:</span>
                          <span className="tabular-nums">
                            - {formatLkr(furnishPromoResult.activeClaimedPromo.discountLkr)}
                          </span>
                        </div>
                      )}

                      {furnishDiscountLkr > 0 && (
                        <div className="flex justify-between text-emerald-700 font-bold">
                          <span>Total Promo Savings:</span>
                          <span className="tabular-nums">
                            - {formatLkr(furnishDiscountLkr)}
                          </span>
                        </div>
                      )}

                      <div className="border-t border-slate-200/80 pt-3 flex justify-between items-baseline">
                        <span className="text-sm font-bold text-slate-900">
                          Showroom Total:
                        </span>
                        <span className="text-xl font-extrabold text-[#0e4b5d] tabular-nums">
                          {formatLkr(furnishTotalLkr)}
                        </span>
                      </div>
                    </div>

                    {/* Claimed Wallet Vouchers Chips */}
                    {furnishPromoResult.claimedWalletPromos.length > 0 && (
                      <div className="rounded-none bg-indigo-50/70 border border-indigo-200 p-2.5 space-y-1.5">
                        <span className="text-[10px] font-black uppercase tracking-wider text-indigo-900 block">
                          Claimed Wallet Vouchers
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {furnishPromoResult.claimedWalletPromos.map((cw) => {
                            const isSelected =
                              furnishPromoResult.activeClaimedPromo?.offer.code === cw.offer.code;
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
                                className={`px-2 py-1 rounded-none text-[10px] font-extrabold uppercase tracking-[0.06em] border cursor-pointer transition-all ${
                                  isSelected
                                    ? "bg-neutral-950 text-white border-neutral-950"
                                    : cw.eligible
                                    ? "bg-white text-indigo-900 border-indigo-200 hover:border-neutral-950"
                                    : "bg-neutral-100 text-neutral-400 border-neutral-200 cursor-not-allowed"
                                }`}
                                title={cw.ineligibleReason || `Save ${formatLkr(cw.discountLkr)}`}
                              >
                                {cw.offer.code} ·{" "}
                                {cw.eligible ? `-${formatLkr(cw.discountLkr)}` : cw.ineligibleReason}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Coupon Bar */}
                    <div className="pt-2 border-t border-neutral-200 space-y-2">
                      <label className="text-[11px] font-extrabold uppercase tracking-[0.08em] text-neutral-700 block">
                        PROMO CODE (E.G. FURNISH30)
                      </label>
                      <div className="flex gap-2">
                        <Input
                          placeholder="e.g. FURNISH30, FABRIC15K"
                          value={couponCode}
                          onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                          prefix={<FiTag className="text-neutral-400" />}
                          className="font-mono text-xs uppercase rounded-none"
                        />
                        <button
                          type="button"
                          onClick={handleApplyCoupon}
                          disabled={couponLoading}
                          className="px-4 py-1.5 rounded-none bg-neutral-950 hover:bg-[#0e4b5d] text-white text-[11px] font-extrabold uppercase tracking-[0.12em] border-0 cursor-pointer disabled:opacity-50"
                        >
                          {couponLoading ? "..." : isLoggedIn ? "APPLY" : "CLAIM"}
                        </button>
                      </div>
                      {!isLoggedIn && (
                        <div className="flex items-center justify-between gap-2 rounded-none bg-amber-50 border border-amber-200 px-3 py-1.5 text-[11px] text-amber-900">
                          <span>Guest: Auto promos apply free. Sign in to claim vouchers.</span>
                          <button
                            type="button"
                            onClick={() => navigate("/profile-login?redirect=%2Fordercart")}
                            className="font-extrabold uppercase tracking-[0.08em] text-neutral-950 underline bg-transparent border-0 cursor-pointer shrink-0"
                          >
                            SIGN IN
                          </button>
                        </div>
                      )}
                      {(furnishPromoResult.activeClaimedPromo || appliedCoupon) && (
                        <div className="flex items-center justify-between text-xs text-emerald-700 bg-emerald-50 px-2.5 py-1.5 rounded-none border border-emerald-200">
                          <span>
                            ✓ {furnishPromoResult.activeClaimedPromo?.offer.code || appliedCoupon?.code} active
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setAppliedCoupon(null);
                              setPreferredClaimedCode(null);
                            }}
                            className="text-red-500 hover:text-red-700 border-0 bg-transparent cursor-pointer font-bold"
                          >
                            ✕
                          </button>
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => setIsFurnishCheckoutOpen(true)}
                      className="w-full min-h-[48px] rounded-none bg-neutral-950 hover:bg-[#0e4b5d] text-white text-[11px] sm:text-xs font-extrabold uppercase tracking-[0.14em] border-0 cursor-pointer transition-colors flex items-center justify-center gap-2"
                    >
                      <span>CHECKOUT SHOWROOM ({formatLkr(furnishTotalLkr)})</span>
                      <FiArrowRight />
                    </button>
                  </div>
                </div>
              </section>
            )}

            {/* SECTION B: ARCHITECTURAL QUOTATION & FABRICATION CART */}
            {cardDetails.length > 0 && (
              <section
                aria-label="Architectural Systems Quotation Cart"
                className={`grid grid-cols-1 lg:grid-cols-3 gap-6 ${
                  furnishCart.length > 0 ? "pt-8 border-t border-slate-100" : ""
                }`}
              >
                {/* Left 2 cols: Architectural Item Cards */}
                <div className="lg:col-span-2 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-lg sm:text-xl font-extrabold uppercase tracking-[0.04em] text-neutral-950 m-0">
                      ARCHITECTURAL SYSTEMS ({cardDetails.length})
                    </h2>
                    <button
                      type="button"
                      onClick={clearCart}
                      className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-red-600 hover:underline bg-transparent border-0 cursor-pointer"
                    >
                      CLEAR QUOTE LIST
                    </button>
                  </div>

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
                        className="rounded-none border border-neutral-200 bg-white p-5 flex flex-col md:flex-row gap-5"
                      >
                        <Link
                          to={`/product/${design.DesignID}`}
                          className="w-full md:w-44 aspect-[4/3] rounded-none bg-[#f6f7f9] overflow-hidden shrink-0 block"
                        >
                          <img
                            src={design.Design_Image?.[0] || "/assets/products/door.jpg"}
                            alt={design.Design_Name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover block"
                          />
                        </Link>

                        <div className="flex-1 flex flex-col justify-between gap-3">
                          <div>
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div>
                                <span className="text-[11px] font-bold uppercase tracking-wider text-teal-800">
                                  ID: #{design.DesignID} · {cfg.itemType.replace("_", " ")}
                                </span>
                                <h3 className="text-base font-bold text-slate-900 leading-snug m-0 mt-0.5">
                                  <Link
                                    to={`/product/${design.DesignID}`}
                                    className="text-slate-900 hover:text-[#0e4b5d] no-underline"
                                  >
                                    {design.Design_Name}
                                  </Link>
                                </h3>
                              </div>
                              <div className="text-right">
                                <div className="text-base font-extrabold text-[#0e4b5d] tabular-nums">
                                  {formatCurrencyLkr(lineTotal)}
                                </div>
                                <div className="text-[11px] text-slate-400 tabular-nums">
                                  {formatCurrencyLkr(unitPrice)} × {cfg.quantity}
                                </div>
                              </div>
                            </div>

                            <p className="mt-1.5 text-xs text-slate-600 line-clamp-2 leading-relaxed m-0">
                              {design.Design_Description}
                            </p>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-neutral-200 text-xs">
                            <div>
                              <label className="text-[11px] font-semibold text-neutral-600 block mb-1">
                                Glazing Specification:
                              </label>
                              <select
                                value={cfg.glazing}
                                onChange={(e) =>
                                  updateItemConfig(design.DesignID, { glazing: e.target.value })
                                }
                                className="w-full rounded-none border border-neutral-300 bg-[#f6f7f9] px-2.5 py-1.5 text-xs text-neutral-900 font-medium"
                              >
                                {GLAZING_OPTIONS.map((opt) => (
                                  <option key={opt.value} value={opt.value}>
                                    {opt.label}
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div>
                              <label className="text-[11px] font-semibold text-neutral-600 block mb-1">
                                Aluminium Finish Profile:
                              </label>
                              <select
                                value={cfg.finish}
                                onChange={(e) =>
                                  updateItemConfig(design.DesignID, { finish: e.target.value })
                                }
                                className="w-full rounded-none border border-neutral-300 bg-[#f6f7f9] px-2.5 py-1.5 text-xs text-neutral-900 font-medium"
                              >
                                {FINISH_OPTIONS.map((opt) => (
                                  <option key={opt.value} value={opt.value}>
                                    {opt.label}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-neutral-200">
                            <div className="flex items-center gap-1.5 bg-[#f6f7f9] border border-neutral-200 rounded-none p-1">
                              <button
                                type="button"
                                onClick={() => updateQuantity(design.DesignID, -1)}
                                className="w-8 h-8 flex items-center justify-center rounded-none bg-white hover:bg-neutral-100 border-0 cursor-pointer text-neutral-800 text-xs"
                                title="Decrease quantity"
                              >
                                <FiMinus />
                              </button>
                              <span className="w-8 text-center font-bold text-xs tabular-nums text-neutral-950">
                                {cfg.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => updateQuantity(design.DesignID, 1)}
                                className="w-8 h-8 flex items-center justify-center rounded-none bg-white hover:bg-neutral-100 border-0 cursor-pointer text-neutral-800 text-xs"
                                title="Increase quantity"
                              >
                                <FiPlus />
                              </button>
                            </div>

                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => openOfferDialog(design)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-none border border-neutral-900 bg-white hover:bg-neutral-950 hover:text-white text-[11px] font-extrabold uppercase tracking-[0.1em] text-neutral-950 cursor-pointer transition-colors"
                              >
                                <FiTag />
                                <span>MAKE AN OFFER</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => removeDesign(design.DesignID)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-none border border-red-300 bg-white hover:bg-red-600 hover:text-white text-[11px] font-extrabold uppercase tracking-[0.1em] text-red-700 cursor-pointer transition-colors"
                              >
                                <FiTrash2 />
                                <span>REMOVE</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>

                {/* Right col: Architectural Summary */}
                <div className="space-y-5">
                  <div className="rounded-none border border-neutral-200 bg-[#f6f7f9] p-6 space-y-4">
                    <h3 className="text-sm font-extrabold uppercase tracking-[0.06em] text-neutral-950 m-0 border-b border-neutral-200 pb-3">
                      QUOTATION FINANCIAL SUMMARY
                    </h3>

                    <div className="space-y-2.5 text-xs">
                      <div className="flex justify-between text-slate-600">
                        <span>Systems Base Subtotal:</span>
                        <span className="font-semibold text-slate-900 tabular-nums">
                          {formatCurrencyLkr(subtotal)}
                        </span>
                      </div>

                      <div className="flex justify-between text-slate-600">
                        <span>Delivery &amp; Rigging:</span>
                        <span className="font-semibold text-slate-900 tabular-nums">
                          {estimatedDeliveryFee === 0
                            ? "FREE"
                            : formatCurrencyLkr(estimatedDeliveryFee)}
                        </span>
                      </div>

                      {promotionalDiscount > 0 && (
                        <div className="flex justify-between text-emerald-700 font-semibold">
                          <span>Coupon Discount:</span>
                          <span className="tabular-nums">
                            - {formatCurrencyLkr(promotionalDiscount)}
                          </span>
                        </div>
                      )}

                      <div className="border-t border-neutral-200 pt-3 flex justify-between items-baseline">
                        <span className="text-sm font-bold text-slate-900">
                          Total Contract Value:
                        </span>
                        <span className="text-lg font-extrabold text-[#0e4b5d] tabular-nums">
                          {formatCurrencyLkr(totalPayable)}
                        </span>
                      </div>
                    </div>

                    <div className="rounded-none bg-neutral-950 text-white p-4 space-y-1.5 text-xs">
                      <div className="flex justify-between font-bold">
                        <span>Required Advance (30%):</span>
                        <span className="text-teal-200 tabular-nums font-extrabold">
                          {formatCurrencyLkr(depositAmount)}
                        </span>
                      </div>
                      <div className="flex justify-between text-[11px] text-teal-100/80">
                        <span>Remaining Balance upon Handover:</span>
                        <span className="tabular-nums">
                          {formatCurrencyLkr(balanceAmount)}
                        </span>
                      </div>
                    </div>

                    {furnishCart.length === 0 && (
                      <div className="pt-2 border-t border-neutral-200 space-y-2">
                        <label className="text-[11px] font-extrabold uppercase tracking-[0.08em] text-neutral-700 block">
                          PROMO CODE
                        </label>
                        <div className="flex gap-2">
                          <Input
                            placeholder="e.g. FURNISH30"
                            value={couponCode}
                            onChange={(e) =>
                              setCouponCode(e.target.value.toUpperCase())
                            }
                            prefix={<FiTag className="text-neutral-400" />}
                            className="font-mono text-xs uppercase rounded-none"
                          />
                          <button
                            type="button"
                            onClick={handleApplyCoupon}
                            disabled={couponLoading}
                            className="px-4 py-1.5 rounded-none bg-neutral-950 text-white text-[11px] font-extrabold uppercase tracking-[0.12em] border-0 cursor-pointer hover:bg-[#0e4b5d] disabled:opacity-50"
                          >
                            {couponLoading ? "..." : "APPLY"}
                          </button>
                        </div>
                        {appliedCoupon && (
                          <div className="flex items-center justify-between text-xs text-emerald-700 bg-emerald-50 px-2.5 py-1.5 rounded-none border border-emerald-200">
                            <span>✓ {appliedCoupon.code} applied</span>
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
                    )}

                    <button
                      type="button"
                      onClick={openCheckoutDialog}
                      className="w-full min-h-[48px] rounded-none bg-neutral-950 hover:bg-[#0e4b5d] text-white text-[11px] sm:text-xs font-extrabold uppercase tracking-[0.14em] border-0 cursor-pointer transition-colors flex items-center justify-center gap-2"
                    >
                      <span>PROCEED TO COMMERCIAL CHECKOUT</span>
                      <FiArrowRight />
                    </button>

                    <div className="pt-2 flex items-center justify-around text-[11px] text-neutral-600 border-t border-neutral-200">
                      <span className="flex items-center gap-1">
                        <FiShield className="text-[#0e4b5d]" /> ISO 9001
                      </span>
                      <span className="flex items-center gap-1">
                        <FiCheckCircle className="text-[#0e4b5d]" /> 10-Yr Warranty
                      </span>
                      <span className="flex items-center gap-1">
                        <FiClock className="text-[#0e4b5d]" /> 14-Day Lead
                      </span>
                    </div>
                  </div>
                </div>
              </section>
            )}
          </div>
        )}
      </div>

      {/* Showroom Express Checkout Modal */}
      <Modal
        title={
          <div className="flex items-center gap-2 font-bold text-slate-900">
            <FiShoppingBag className="text-[#0e4b5d]" />
            <span>Showroom Bag Checkout ({formatLkr(furnishTotalLkr)})</span>
          </div>
        }
        open={isFurnishCheckoutOpen}
        onCancel={() => setIsFurnishCheckoutOpen(false)}
        footer={null}
        centered
        width="min(560px, calc(100vw - 24px))"
      >
        <form onSubmit={submitFurnishOrder} className="space-y-4 pt-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Full Name *
              </label>
              <input
                type="text"
                required
                value={furnishCustomerName}
                onChange={(e) => setFurnishCustomerName(e.target.value)}
                placeholder="Your Full Name"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#f6f7f9] border border-slate-200 focus:border-[#0e4b5d] focus:bg-white focus:outline-none text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Email Address *
              </label>
              <input
                type="email"
                required
                value={furnishCustomerEmail}
                onChange={(e) => setFurnishCustomerEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#f6f7f9] border border-slate-200 focus:border-[#0e4b5d] focus:bg-white focus:outline-none text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Phone Number
              </label>
              <input
                type="tel"
                value={furnishCustomerPhone}
                onChange={(e) => setFurnishCustomerPhone(e.target.value)}
                placeholder="+94 77 000 0000"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#f6f7f9] border border-slate-200 focus:border-[#0e4b5d] focus:bg-white focus:outline-none text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Payment Plan
              </label>
              <select
                value={furnishPaymentPlan}
                onChange={(e) =>
                  setFurnishPaymentPlan(
                    e.target.value as "full" | "deposit_50" | "deposit_30"
                  )
                }
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#f6f7f9] border border-slate-200 focus:border-[#0e4b5d] focus:bg-white focus:outline-none text-sm"
              >
                <option value="full">100% Full Payment</option>
                <option value="deposit_50">50% Production Deposit</option>
                <option value="deposit_30">30% Reserve Deposit</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Delivery Address *
            </label>
            <input
              type="text"
              required
              value={furnishAddress}
              onChange={(e) => setFurnishAddress(e.target.value)}
              placeholder="Street address, city"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#f6f7f9] border border-slate-200 focus:border-[#0e4b5d] focus:bg-white focus:outline-none text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[48px] rounded-xl bg-[#0e4b5d] hover:bg-[#09323e] text-white text-sm font-semibold border-0 cursor-pointer transition-colors disabled:opacity-60"
          >
            {submitting
              ? "Confirming Order..."
              : `Confirm Showroom Order (${formatLkr(furnishTotalLkr)})`}
          </button>
        </form>
      </Modal>

      {/* Architectural Commercial Checkout Modal */}
      <Modal
        title={
          <div className="flex items-center gap-2 font-bold text-slate-900">
            <FiShield className="text-[#0e4b5d]" />
            <span>Commercial Checkout &amp; Fabrication Order</span>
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
              <Input placeholder="client@studio.lk" />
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

            <Form.Item label="Company / Studio (Optional)" name="company" className="m-0">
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

          <div className="rounded-2xl border border-slate-200 bg-[#f6f7f9] p-4 space-y-3">
            <label className="text-xs font-bold text-slate-800 block">
              Payment Terms &amp; Deposit Structure:
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setPaymentMode("deposit_30")}
                className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${
                  paymentMode === "deposit_30"
                    ? "border-[#0e4b5d] bg-white shadow-xs"
                    : "border-slate-200 bg-white/70"
                }`}
              >
                <div className="text-xs font-bold text-slate-900">30% Advance Deposit</div>
                <div className="text-[11px] text-[#0e4b5d] font-extrabold mt-1 tabular-nums">
                  {formatCurrencyLkr(depositAmount)} Due Now
                </div>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMode("full")}
                className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${
                  paymentMode === "full"
                    ? "border-[#0e4b5d] bg-white shadow-xs"
                    : "border-slate-200 bg-white/70"
                }`}
              >
                <div className="text-xs font-bold text-slate-900">100% Full Payment</div>
                <div className="text-[11px] text-[#0e4b5d] font-extrabold mt-1 tabular-nums">
                  {formatCurrencyLkr(totalPayable)}
                </div>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMode("trade_credit")}
                className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${
                  paymentMode === "trade_credit"
                    ? "border-[#0e4b5d] bg-white shadow-xs"
                    : "border-slate-200 bg-white/70"
                }`}
              >
                <div className="text-xs font-bold text-slate-900">Trade Credit</div>
                <div className="text-[11px] text-teal-800 font-extrabold mt-1">
                  Net-30 Invoice
                </div>
              </button>
            </div>

            <div className="pt-2 border-t border-slate-200 space-y-2">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setPaymentMethod("bank_transfer")}
                  className={`p-2.5 rounded-xl border text-left flex items-center gap-2 cursor-pointer ${
                    paymentMethod === "bank_transfer"
                      ? "border-[#0e4b5d] bg-white font-bold"
                      : "border-slate-200 bg-white/70 text-slate-600"
                  }`}
                >
                  <FiShield className="text-emerald-600" />
                  <span>Direct Bank Wire Transfer</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentMethod("card")}
                  className={`p-2.5 rounded-xl border text-left flex items-center gap-2 cursor-pointer ${
                    paymentMethod === "card"
                      ? "border-[#0e4b5d] bg-white font-bold"
                      : "border-slate-200 bg-white/70 text-slate-600"
                  }`}
                >
                  <FiCreditCard className="text-[#0e4b5d]" />
                  <span>Online Card Payment</span>
                </button>
              </div>

              {paymentMethod === "bank_transfer" && (
                <div className="mt-2 rounded-xl border border-amber-200 bg-amber-50/70 p-3 space-y-2 text-xs">
                  <div className="font-semibold text-amber-900">
                    Bank Wire Account: Commercial Bank · A/C 1000 8421 9904
                  </div>
                  <Input
                    placeholder="Wire Slip / Reference Transaction ID (e.g. TXN-98421)"
                    value={bankReference}
                    onChange={(e) => setBankReference(e.target.value)}
                    className="text-xs font-mono"
                  />
                </div>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-3">
            <label className="flex items-start gap-2.5 cursor-pointer text-xs text-slate-700 select-none">
              <input
                type="checkbox"
                checked={termsAccepted}
                onChange={(e) => setTermsAccepted(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-[#0e4b5d]"
              />
              <span>
                I agree to the <strong>Commercial Fabrication Terms</strong>, dimensional tolerances (±1.5mm), and 10-year architectural warranty conditions.
              </span>
            </label>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[46px] rounded-xl bg-[#0e4b5d] hover:bg-[#09323e] text-white text-sm font-semibold border-0 cursor-pointer disabled:opacity-60 shadow-sm transition-colors"
          >
            {submitting
              ? "Confirming Order..."
              : `Confirm Order (${
                  paymentMode === "deposit_30"
                    ? formatCurrencyLkr(depositAmount)
                    : formatCurrencyLkr(totalPayable)
                })`}
          </button>
        </Form>
      </Modal>

      {/* Saved Carts Modal */}
      <Modal
        title="Saved Carts & Snapshots"
        open={isSavedCartsModalOpen}
        onCancel={() => setIsSavedCartsModalOpen(false)}
        footer={null}
        centered
        width="min(560px, calc(100vw - 24px))"
      >
        <div className="py-2 space-y-3">
          {savedCarts.length === 0 ? (
            <Empty description="No saved snapshots yet. Click 'Save Snapshot' to store your active selections." />
          ) : (
            <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-1">
              {savedCarts.map((entry) => (
                <div
                  key={entry.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 flex items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <div className="font-bold text-slate-900">{entry.name}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {entry.items.length} architectural system(s)
                      {entry.furnishItemsCount
                        ? ` · ${entry.furnishItemsCount} showroom piece(s)`
                        : ""}{" "}
                      · Saved {new Date(entry.savedAt).toLocaleDateString()}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => restoreSavedCart(entry, false)}
                      className="px-3 py-1.5 rounded-xl bg-[#0e4b5d] text-white text-xs font-semibold border-0 cursor-pointer hover:bg-[#09323e]"
                    >
                      Restore
                    </button>
                    <button
                      type="button"
                      onClick={() => restoreSavedCart(entry, true)}
                      className="px-3 py-1.5 rounded-xl border border-slate-200 bg-[#f6f7f9] text-slate-700 text-xs font-semibold cursor-pointer hover:bg-slate-200"
                    >
                      Merge
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteSavedCart(entry)}
                      className="p-2 rounded-xl text-red-500 hover:bg-red-50 border-0 cursor-pointer"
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

      {/* Negotiate Product Offer Modal */}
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
            <div className="rounded-2xl border border-slate-200 bg-[#f6f7f9] p-3 flex items-center gap-3">
              <img
                src={activeOfferItem.Design_Image?.[0] || "/assets/products/door.jpg"}
                alt={activeOfferItem.Design_Name}
                className="w-14 h-14 rounded-xl object-cover"
              />
              <div>
                <div className="font-bold text-slate-900">{activeOfferItem.Design_Name}</div>
                <div className="text-slate-500 tabular-nums">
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
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-slate-700 block">
                Offer Justification / Project Scale Notes:
              </label>
              <Input.TextArea
                rows={3}
                value={offerNotesInput}
                onChange={(e) => setOfferNotesInput(e.target.value)}
                placeholder="e.g. Multi-unit residential development..."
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
                className="px-5 py-2 rounded-xl bg-[#0e4b5d] text-white text-xs font-semibold border-0 cursor-pointer hover:bg-[#09323e] disabled:opacity-50"
              >
                {submitting ? "Submitting..." : "Submit Offer"}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

export default OrderCart;
