import { useState, useEffect, useMemo } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Modal, message } from "antd";
import {
  FiLock,
  FiCheck,
  FiCopy,
  FiInfo,
  FiShoppingBag,
  FiUser,
  FiArrowRight,
  FiX,
  FiAward,
  FiZap,
  FiClock,
  FiBriefcase,
  FiTag,
  FiEdit2,
  FiPlus,
  FiTrash2,
} from "react-icons/fi";
import { useAuth } from "../../Context/AuthContext";
import { useFurniture } from "../../Context/useFurniture";
import AxiosConfig from "../../Context/AxiosConfig";
import { formatLkr } from "../../../../shared/currencyHelpers";
import { isOperatorRole } from "../../../../shared/roleHelpers";
import { authFetch } from "../../utils/adminPortalHelpers";
import PromoCardSetupModal from "../PromoCardSetupModal";
import {
  PROMO_OFFERS,
  PROMO_CARDS_UPDATED_EVENT,
  PROMO_WALLET_EVENT,
  PENDING_CLAIM_CODE_KEY,
  JUST_CLAIMED_PROMO_KEY,
  normalizePromoCode,
  readClaimedCouponCodes,
  persistClaimedCouponCode,
  isUserEligibleForAccountPromo,
  isOfferInTimeframe,
  type PromoOfferItem,
} from "../../../../shared/promoHelpers";

export { PROMO_OFFERS, type PromoOfferItem };

type FilterTab = "all" | "automatic" | "claimable" | "claimed" | "paused";

export default function FurnishPromoCouponsShelf() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isLoggedIn } = useAuth();
  const { setIsCartOpen, cartCount, cart, promoCards, refreshPromoCards } = useFurniture();

  const [activeFilter, setActiveFilter] = useState<FilterTab>("all");
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Modals state
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [targetOffer, setTargetOffer] = useState<PromoOfferItem | null>(null);
  const [termsModalOffer, setTermsModalOffer] = useState<PromoOfferItem | null>(null);

  // Claimed confirmation spotlight modal
  const [spotlightModalOpen, setSpotlightModalOpen] = useState(false);
  const [spotlightOffer, setSpotlightOffer] = useState<PromoOfferItem | null>(null);

  // Operator promo editor modal
  const [promoEditorOpen, setPromoEditorOpen] = useState(false);
  const [editingOffer, setEditingOffer] = useState<PromoOfferItem | null>(null);
  const isOperator = isOperatorRole(user?.role);

  const [claimedCodes, setClaimedCodes] = useState<string[]>(() =>
    isLoggedIn ? readClaimedCouponCodes(user) : []
  );

  // Sync wallet state & surface spotlight confirmation after guest sign-in claim
  useEffect(() => {
    const syncWallet = () => {
      if (!isLoggedIn || !user) {
        setClaimedCodes([]);
        return;
      }
      const justClaimed = localStorage.getItem(JUST_CLAIMED_PROMO_KEY);
      const pending = localStorage.getItem(PENDING_CLAIM_CODE_KEY);
      const codeToSpotlight = justClaimed || pending;

      if (pending) {
        const next = persistClaimedCouponCode(pending, user);
        localStorage.removeItem(PENDING_CLAIM_CODE_KEY);
        setClaimedCodes(next);
      } else {
        setClaimedCodes(readClaimedCouponCodes(user));
      }

      if (codeToSpotlight) {
        const normalized = normalizePromoCode(codeToSpotlight);
        if (justClaimed) {
          localStorage.removeItem(JUST_CLAIMED_PROMO_KEY);
        }
        const matched = promoCards.find((o) => o.code === normalized);
        if (matched) {
          setSpotlightOffer(matched);
          setSpotlightModalOpen(true);
          message.success(`Promo "${matched.code}" claimed & linked to your Shopping Bag!`);
        }
      }
    };

    syncWallet();
    window.addEventListener(PROMO_WALLET_EVENT, syncWallet);
    return () => window.removeEventListener(PROMO_WALLET_EVENT, syncWallet);
  }, [isLoggedIn, user, promoCards]);

  const handleCopyCode = async (code: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      message.success(`Code "${code}" copied!`);
      setTimeout(() => setCopiedCode(null), 2000);
    } catch {
      message.info(`Promo Code: ${code}`);
    }
  };

  const handleDeleteOffer = async (offer: PromoOfferItem, e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirmDeleteId !== offer.id) {
      setConfirmDeleteId(offer.id);
      return;
    }
    try {
      const res = await authFetch(`/api/v1/commerce/promo-cards/${encodeURIComponent(offer.id)}`, {
        method: "DELETE",
      });
      const data = (await res.json().catch(() => ({}))) as {
        message?: string;
        requiresApproval?: boolean;
      };
      setConfirmDeleteId(null);
      if (res.status === 202 || data?.requiresApproval) {
        message.info(data?.message || "Promo card removal submitted for Admin approval.");
        return;
      }
      if (!res.ok) {
        message.error(data?.message || "Failed to delete promo card.");
        return;
      }
      window.dispatchEvent(new Event("innovista-api-cache-clear"));
      window.dispatchEvent(new CustomEvent(PROMO_CARDS_UPDATED_EVENT));
      void refreshPromoCards();
      message.success(data?.message || `Promo card "${offer.code}" deleted.`);
    } catch {
      message.error("Network error deleting promo card.");
    }
  };

  const handleOfferAction = async (offer: PromoOfferItem) => {
    // Automatic promotions require no claiming — go straight to cart or shop
    if (offer.claimMode === "AUTOMATIC") {
      if (cart.length > 0) {
        setIsCartOpen(true);
        message.info(`${offer.title} applies automatically in your shopping bag.`);
      } else {
        navigate(offer.dealRoute);
      }
      return;
    }

    // Claimable vouchers require authentication first
    if (!isLoggedIn || !user) {
      try {
        localStorage.setItem(PENDING_CLAIM_CODE_KEY, offer.code);
      } catch {
        // ignore storage errors
      }
      setTargetOffer(offer);
      setAuthModalOpen(true);
      return;
    }

    // Already claimed -> link & open bag / checkout directly
    if (claimedCodes.includes(offer.code)) {
      persistClaimedCouponCode(offer.code, user);
      setSpotlightOffer(offer);
      setSpotlightModalOpen(true);
      return;
    }

    // Claim into verified wallet and reference to shopping bag
    try {
      await AxiosConfig.post("/api/v1/commerce/coupons/validate", {
        code: offer.code,
        orderAmount: offer.minSpendLkr,
        customerId: user.id || null,
      }).catch(() => null);
    } finally {
      const next = persistClaimedCouponCode(offer.code, user);
      setClaimedCodes(next);
      setSpotlightOffer(offer);
      setSpotlightModalOpen(true);
      message.success(`"${offer.code}" claimed & auto-applied to your Shopping Bag!`);
    }
  };

  const activeCards = useMemo(
    () => promoCards.filter((o) => o.isActive !== false && isOfferInTimeframe(o)),
    [promoCards]
  );
  const pausedOrExpiredCards = useMemo(
    () => promoCards.filter((o) => o.isActive === false || !isOfferInTimeframe(o)),
    [promoCards]
  );
  const automaticOffers = useMemo(
    () => activeCards.filter((o) => o.claimMode === "AUTOMATIC"),
    [activeCards]
  );
  const claimableOffers = useMemo(
    () => activeCards.filter((o) => o.claimMode === "CLAIMABLE"),
    [activeCards]
  );

  const visibleOffers = useMemo(() => {
    if (activeFilter === "paused") return isOperator ? pausedOrExpiredCards : [];
    if (activeFilter === "automatic") return automaticOffers;
    if (activeFilter === "claimable") return claimableOffers;
    if (activeFilter === "claimed") {
      return claimableOffers.filter((o) => claimedCodes.includes(o.code));
    }
    return isOperator ? promoCards : activeCards;
  }, [
    activeFilter,
    isOperator,
    pausedOrExpiredCards,
    automaticOffers,
    claimableOffers,
    claimedCodes,
    promoCards,
    activeCards,
  ]);

  const getRuleIcon = (offer: PromoOfferItem) => {
    if (offer.ruleType === "ITEM") return <FiTag className="text-[11px]" />;
    if (offer.ruleType === "TIMEFRAME") return <FiClock className="text-[11px]" />;
    if (offer.ruleType === "ACCOUNT_TYPE") return <FiBriefcase className="text-[11px]" />;
    return <FiZap className="text-[11px]" />;
  };

  const returnRedirectUrl = `${location.pathname}${location.search}` || "/";

  return (
    <section
      aria-label="Automatic Promotions and Claimable Vouchers"
      className="w-full max-w-[1720px] mx-auto px-4 sm:px-6 md:px-8 lg:px-10 xl:px-12 py-5 sm:py-7"
    >
      {/* Compact Header & Filter Strip */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4">
        <div>
          <div className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-[#0e4b5d] uppercase">
            <FiAward className="text-amber-500" />
            <span>Promotions &amp; Privileges (All Prices in LKR)</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight m-0 mt-0.5">
            Active Promotions &amp; Wallet Vouchers
          </h2>
          <p className="text-xs text-slate-600 m-0 mt-0.5">
            Automatic promos apply directly in your cart. Claimable cards require signing in first, then auto-apply at checkout.
          </p>
        </div>

        {/* Filter Pills & Cart Status */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200/80 text-xs">
            {[
              { id: "all" as const, label: `All (${isOperator ? promoCards.length : activeCards.length})` },
              { id: "automatic" as const, label: `Auto (${automaticOffers.length})` },
              { id: "claimable" as const, label: `Claimable (${claimableOffers.length})` },
              { id: "claimed" as const, label: `Wallet (${claimedCodes.length})` },
              ...(isOperator
                ? [{ id: "paused" as const, label: `Paused (${pausedOrExpiredCards.length})` }]
                : []),
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveFilter(tab.id)}
                className={`px-2.5 py-1 rounded-lg font-semibold transition-all cursor-pointer ${
                  activeFilter === tab.id
                    ? "bg-white text-slate-900 shadow-xs font-bold"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {cartCount > 0 && (
            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              className="px-3 py-1.5 rounded-xl bg-[#0e4b5d] hover:bg-[#082a35] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors"
            >
              <FiShoppingBag className="text-xs" />
              <span>Open Bag ({cartCount})</span>
            </button>
          )}

          {isOperator && (
            <button
              type="button"
              onClick={() => {
                setEditingOffer(null);
                setPromoEditorOpen(true);
              }}
              className="px-2.5 py-1.5 rounded-xl border border-teal-300 bg-teal-50 hover:bg-teal-100 text-[#0e4b5d] text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <FiPlus className="text-xs" />
              <span>Promo Card</span>
            </button>
          )}
        </div>
      </div>

      {/* Compact Account / Guest Bar */}
      {!isLoggedIn ? (
        <div className="mb-4 px-3.5 py-2.5 rounded-2xl bg-amber-50/90 border border-amber-200 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs text-amber-950">
            <FiLock className="text-amber-700 shrink-0" />
            <span>
              <strong>Guest Visitor:</strong> Automatic promos apply right away. Sign in to claim wallet vouchers for your bag.
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setTargetOffer(claimableOffers[0]);
                setAuthModalOpen(true);
              }}
              className="px-3 py-1.5 rounded-lg bg-[#0e4b5d] hover:bg-[#082a35] text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
            >
              <FiUser className="text-[11px]" />
              <span>Sign In to Claim</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="mb-4 px-3.5 py-2 rounded-2xl bg-emerald-50/80 border border-emerald-200 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-emerald-950">
            <FiCheck className="text-emerald-700 stroke-[3] shrink-0" />
            <span>
              Signed in as <strong>{user?.name || user?.email}</strong> ·{" "}
              {claimedCodes.length > 0
                ? `${claimedCodes.length} claimed voucher(s) active for checkout (${claimedCodes.join(", ")})`
                : "Automatic promos active · Click Claim on any voucher card below"}
            </span>
          </div>
          {claimedCodes.length > 0 && (
            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              className="text-[11px] font-bold text-[#0e4b5d] hover:underline flex items-center gap-1 cursor-pointer bg-transparent border-0"
            >
              <span>Proceed to Bag &amp; Checkout</span>
              <FiArrowRight className="text-[11px]" />
            </button>
          )}
        </div>
      )}

      {/* MINIMIZED COMPACT PROMO TICKET CARDS GRID */}
      {visibleOffers.length === 0 ? (
        <div className="p-6 text-center bg-slate-50 rounded-2xl border border-slate-200 text-xs text-slate-600">
          No claimed vouchers in your wallet yet. Switch to{" "}
          <button
            type="button"
            onClick={() => setActiveFilter("claimable")}
            className="font-bold text-[#0e4b5d] underline cursor-pointer bg-transparent border-0"
          >
            Claimable Vouchers
          </button>{" "}
          to claim your first reward.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {visibleOffers.map((offer, index) => {
            const isAuto = offer.claimMode === "AUTOMATIC";
            const isClaimed = !isAuto && claimedCodes.includes(offer.code);
            const isCopied = copiedCode === offer.code;
            const accountEligible =
              offer.ruleType !== "ACCOUNT_TYPE" || isUserEligibleForAccountPromo(offer, user);

            return (
              <motion.article
                key={offer.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.18, delay: Math.min(index, 7) * 0.02 }}
                onClick={() => handleOfferAction(offer)}
                className="group relative flex flex-col justify-between cursor-pointer"
              >
                {/* Minimized Compact Ticket Card */}
                <div
                  className={`relative overflow-hidden rounded-xl shadow-xs hover:shadow-md transition-all duration-200 border border-white/25 flex min-h-[76px] bg-gradient-to-r ${offer.palette.bodyGradient}`}
                >
                  {/* Tiny Ticket Notches */}
                  <div
                    aria-hidden="true"
                    className="w-2.5 h-2.5 rounded-full bg-white absolute -left-1 top-1/2 -translate-y-1/2 z-20"
                  />
                  <div
                    aria-hidden="true"
                    className="w-2.5 h-2.5 rounded-full bg-white absolute -right-1 top-1/2 -translate-y-1/2 z-20"
                  />

                  {/* Ultra-Compact Left Stub */}
                  <div
                    className={`w-[28px] shrink-0 flex items-center justify-center bg-gradient-to-b ${offer.palette.stubGradient} border-r border-dashed border-white/45 py-1 select-none`}
                  >
                    <span className="[writing-mode:vertical-rl] rotate-180 uppercase tracking-[0.2em] font-black text-[8px] text-white/95">
                      {isAuto ? "AUTO" : "CLAIM"}
                    </span>
                  </div>

                  {/* Compact Main Body */}
                  <div className="flex-1 p-2 sm:p-2.5 flex flex-col justify-between text-white min-w-0">
                    {/* Top Row: Badge + Discount */}
                    <div className="flex items-start justify-between gap-1">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider text-white/90 truncate">
                          {getRuleIcon(offer)}
                          <span className="truncate">{offer.badge}</span>
                        </div>
                        <div className="flex items-baseline gap-1 mt-0.5">
                          <span className="text-base sm:text-lg font-black text-white tracking-tight tabular-nums leading-none">
                            {offer.discountDisplay}
                          </span>
                          <span className="text-[8px] font-extrabold uppercase tracking-wider text-white/90">
                            {offer.discountSuffix}
                          </span>
                        </div>
                      </div>

                      <span
                        className={`text-[8.5px] font-black uppercase px-1.5 py-0.5 rounded shrink-0 ${
                          offer.isActive === false
                            ? "bg-amber-950/70 text-amber-200"
                            : !isOfferInTimeframe(offer)
                            ? "bg-rose-950/70 text-rose-200"
                            : isAuto
                            ? "bg-white/25 text-white"
                            : isClaimed
                            ? "bg-emerald-950/50 text-emerald-200"
                            : "bg-black/25 text-white"
                        }`}
                      >
                        {offer.isActive === false
                          ? "Paused"
                          : !isOfferInTimeframe(offer)
                          ? "Expired"
                          : isAuto
                          ? "Auto Apply"
                          : isClaimed
                          ? "In Wallet"
                          : "Claim"}
                      </span>
                    </div>

                    {/* Title & Condition */}
                    <div className="mt-1">
                      <p className="text-[11px] font-bold text-white truncate m-0 leading-tight">
                        {offer.title}
                      </p>
                      <p className="text-[9.5px] text-white/85 truncate m-0 leading-tight">
                        {offer.conditionSnippet}
                      </p>
                    </div>

                    {/* Bottom Row: Terms & Action */}
                    <div className="mt-1.5 pt-1 border-t border-white/20 flex items-center justify-between gap-1.5">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setTermsModalOffer(offer);
                        }}
                        className="text-[9.5px] font-bold uppercase tracking-wider text-white/90 hover:text-white underline-offset-2 hover:underline bg-transparent border-0 p-0 cursor-pointer"
                      >
                        Terms
                      </button>

                      {isAuto ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOfferAction(offer);
                          }}
                          className="px-2 py-0.5 rounded-md bg-white/95 hover:bg-white text-slate-900 text-[9.5px] font-black uppercase tracking-wider flex items-center gap-1 cursor-pointer shadow-xs border-0"
                        >
                          <FiZap className="text-[9px] text-emerald-600" />
                          <span>{accountEligible ? "Auto Active" : "Trade Tier"}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOfferAction(offer);
                          }}
                          className={`px-2 py-0.5 rounded-md text-[9.5px] font-black uppercase tracking-wider flex items-center gap-1 cursor-pointer shadow-xs transition-all border-0 ${
                            isClaimed
                              ? "bg-emerald-50 text-emerald-800 hover:bg-white"
                              : "bg-white/95 hover:bg-white text-slate-900"
                          }`}
                        >
                          {isClaimed ? (
                            <>
                              <FiCheck className="text-[9px] stroke-[3]" />
                              <span>Claimed</span>
                            </>
                          ) : !isLoggedIn ? (
                            <>
                              <FiLock className="text-[9px]" />
                              <span>Sign In to Claim</span>
                            </>
                          ) : (
                            <span>Claim</span>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Compact Reference Strip Linking to Shopping Bag & Checkout */}
                <div className="mt-1 px-1 flex items-center justify-between text-[9.5px]">
                  <div className="flex items-center gap-1">
                    <span className="font-mono font-bold text-slate-700 bg-slate-100 px-1.5 py-0.2 rounded border border-slate-200">
                      {offer.code}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => handleCopyCode(offer.code, e)}
                      className="text-slate-400 hover:text-slate-700 bg-transparent border-0 p-0.5 cursor-pointer"
                      title="Copy promo code"
                    >
                      {isCopied ? <FiCheck className="text-emerald-600" /> : <FiCopy />}
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    {isOperator && (
                      <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingOffer(offer);
                            setPromoEditorOpen(true);
                          }}
                          className="font-bold text-slate-700 hover:text-[#0e4b5d] bg-transparent border-0 p-0 cursor-pointer inline-flex items-center gap-0.5"
                          title={`Edit promo card ${offer.code}`}
                        >
                          <FiEdit2 className="text-[9px]" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={(e) => void handleDeleteOffer(offer, e)}
                          className={`font-bold bg-transparent border-0 p-0 cursor-pointer inline-flex items-center gap-0.5 ${
                            confirmDeleteId === offer.id
                              ? "text-rose-700 underline"
                              : "text-slate-400 hover:text-rose-600"
                          }`}
                          title={
                            confirmDeleteId === offer.id
                              ? `Click again to confirm deleting ${offer.code}`
                              : `Delete promo card ${offer.code}`
                          }
                        >
                          <FiTrash2 className="text-[9px]" />
                          {confirmDeleteId === offer.id && <span>Confirm</span>}
                        </button>
                      </div>
                    )}
                    {(isAuto || isClaimed) && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate("/checkout");
                        }}
                        className="font-bold text-emerald-700 hover:underline bg-transparent border-0 p-0 cursor-pointer"
                      >
                        Checkout
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (cart.length > 0 && (isAuto || isClaimed)) {
                          setIsCartOpen(true);
                        } else {
                          navigate(offer.dealRoute);
                        }
                      }}
                      className="font-bold text-[#0e4b5d] hover:text-[#00A68D] flex items-center gap-0.5 cursor-pointer bg-transparent border-0 p-0"
                    >
                      <span>{isAuto || isClaimed ? "Use in Bag" : "Deals"}</span>
                      <FiArrowRight className="text-[9px]" />
                    </button>
                  </div>
                </div>
              </motion.article>
            );
          })}
        </div>
      )}

      {/* CLAIMED CONFIRMATION MODAL — DIRECT LINK TO CART & CHECKOUT */}
      <AnimatePresence>
        {spotlightModalOpen && spotlightOffer && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSpotlightModalOpen(false)}
              className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            />
            <motion.div
              initial={{ scale: 0.9, opacity: 0, y: 12 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 12 }}
              className="relative z-50 w-full max-w-sm bg-white rounded-3xl overflow-hidden shadow-2xl border border-slate-200"
            >
              <button
                type="button"
                onClick={() => setSpotlightModalOpen(false)}
                className="absolute top-3 right-3 z-20 w-8 h-8 rounded-full bg-black/25 hover:bg-black/40 text-white flex items-center justify-center cursor-pointer border-0"
                aria-label="Close"
              >
                <FiX />
              </button>

              <div className={`bg-gradient-to-br ${spotlightOffer.palette.bodyGradient} p-6 text-white`}>
                <span className="inline-block text-[10px] font-black uppercase tracking-widest bg-white/20 px-2.5 py-0.5 rounded-full mb-2">
                  ✓ Claimed &amp; Auto-Applied to Cart
                </span>
                <div className="text-3xl font-black tracking-tight">
                  {spotlightOffer.discountDisplay}{" "}
                  <span className="text-base font-extrabold">{spotlightOffer.discountSuffix}</span>
                </div>
                <p className="text-xs font-semibold text-white/95 mt-1 m-0">
                  {spotlightOffer.title} · Code: {spotlightOffer.code}
                </p>
              </div>

              <div className="p-5 space-y-3 text-xs text-slate-700">
                <div className="flex items-center justify-between py-2 px-3 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="text-slate-500">Min Spend Requirement</span>
                  <span className="font-bold text-slate-900">{formatLkr(spotlightOffer.minSpendLkr)}</span>
                </div>
                <p className="text-[11px] text-slate-500 m-0 leading-relaxed">
                  Your claimed voucher is saved to your account wallet and automatically referenced in your Shopping Bag to proceed to checkout.
                </p>
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setSpotlightModalOpen(false);
                      setIsCartOpen(true);
                    }}
                    className="py-2.5 px-3 rounded-xl bg-[#0e4b5d] hover:bg-[#082a35] text-white font-bold flex items-center justify-center gap-1.5 cursor-pointer border-0"
                  >
                    <FiShoppingBag />
                    <span>Open Cart</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSpotlightModalOpen(false);
                      navigate("/checkout");
                    }}
                    className="py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center justify-center gap-1 cursor-pointer border-0"
                  >
                    <span>Checkout</span>
                    <FiArrowRight />
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* GUEST SIGN-IN TO CLAIM MODAL */}
      <Modal
        open={authModalOpen}
        onCancel={() => setAuthModalOpen(false)}
        footer={null}
        centered
        width={440}
        title={null}
      >
        <div className="p-3 sm:p-4 text-center">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/15 text-amber-800 flex items-center justify-center mx-auto mb-3 border border-amber-300/80">
            <FiLock className="text-xl text-amber-700" />
          </div>

          <h3 className="text-lg font-extrabold text-slate-900 tracking-tight m-0">
            Sign In Required to Claim Voucher
          </h3>

          <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
            Sign in with your client account to claim this voucher to your wallet. Once signed in, it will automatically activate and apply inside your Shopping Bag.
          </p>

          {targetOffer && (
            <div className="my-3.5 p-3 rounded-xl bg-slate-50 border border-slate-200 text-left flex items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#0e4b5d] block">
                  Pending Claim
                </span>
                <span className="text-xs font-bold text-slate-900 block truncate">
                  {targetOffer.title}
                </span>
                <span className="text-[11px] text-slate-500 font-mono block">
                  {targetOffer.code} · Min: {formatLkr(targetOffer.minSpendLkr)}
                </span>
              </div>
              <span className="text-sm font-black text-[#0e4b5d] shrink-0">
                {targetOffer.discountDisplay}
              </span>
            </div>
          )}

          <div className="flex flex-col gap-2 mt-4">
            <button
              type="button"
              onClick={() => {
                setAuthModalOpen(false);
                navigate(`/profile-login?redirect=${encodeURIComponent(returnRedirectUrl)}`);
              }}
              className="w-full py-2.5 px-4 rounded-xl bg-[#0e4b5d] hover:bg-[#082a35] text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer border-0 shadow-sm"
            >
              <FiUser />
              <span>Sign In &amp; Auto-Claim Voucher</span>
              <FiArrowRight />
            </button>

            <button
              type="button"
              onClick={() => {
                setAuthModalOpen(false);
                navigate(`/profile-login?mode=signup&redirect=${encodeURIComponent(returnRedirectUrl)}`);
              }}
              className="w-full py-2 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold cursor-pointer border-0"
            >
              <span>Register Free Account to Claim</span>
            </button>
          </div>
        </div>
      </Modal>

      {/* TERMS & CONDITIONS MODAL */}
      <Modal
        open={Boolean(termsModalOffer)}
        onCancel={() => setTermsModalOffer(null)}
        footer={null}
        centered
        width={460}
        title={
          <div className="flex items-center gap-2">
            <FiInfo className="text-[#0e4b5d]" />
            <span className="text-sm font-bold text-slate-900">Promotion Details &amp; Rules</span>
          </div>
        }
      >
        {termsModalOffer && (
          <div className="space-y-3 pt-1">
            <div className="p-3 rounded-xl bg-[#0e4b5d]/5 border border-[#0e4b5d]/15 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase text-[#0e4b5d] block">
                  {termsModalOffer.claimMode === "AUTOMATIC" ? "Automatic Promotion" : "Claimable Wallet Voucher"}
                </span>
                <span className="text-base font-extrabold text-slate-900 block">
                  {termsModalOffer.discountDisplay} ({termsModalOffer.code})
                </span>
              </div>
              <button
                type="button"
                onClick={(e) => handleCopyCode(termsModalOffer.code, e)}
                className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs font-mono font-bold text-slate-800 flex items-center gap-1 cursor-pointer"
              >
                <span>{termsModalOffer.code}</span>
                <FiCopy className="text-xs text-slate-500" />
              </button>
            </div>

            <div className="space-y-1.5 text-xs text-slate-600">
              <ul className="list-disc pl-4 space-y-1 m-0">
                {termsModalOffer.terms.map((term, idx) => (
                  <li key={idx}>{term}</li>
                ))}
                <li>
                  Minimum spend threshold: <strong>{formatLkr(termsModalOffer.minSpendLkr)}</strong>.
                </li>
              </ul>
            </div>

            <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setTermsModalOffer(null)}
                className="px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer border-0"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  const o = termsModalOffer;
                  setTermsModalOffer(null);
                  handleOfferAction(o);
                }}
                className="px-4 py-1.5 rounded-xl bg-[#0e4b5d] hover:bg-[#082a35] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer border-0"
              >
                {termsModalOffer.claimMode === "AUTOMATIC" ? (
                  <span>Go to Shopping Bag</span>
                ) : !isLoggedIn ? (
                  <>
                    <FiLock className="text-xs" />
                    <span>Sign In to Claim</span>
                  </>
                ) : claimedCodes.includes(termsModalOffer.code) ? (
                  <span>Active in Bag</span>
                ) : (
                  <span>Claim Voucher</span>
                )}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {isOperator && (
        <PromoCardSetupModal
          key={editingOffer?.id || "shelf-new-promo"}
          open={promoEditorOpen}
          editingCard={editingOffer}
          onClose={() => {
            setPromoEditorOpen(false);
            setEditingOffer(null);
          }}
          onSaved={() => {
            void refreshPromoCards();
          }}
        />
      )}
    </section>
  );
}
