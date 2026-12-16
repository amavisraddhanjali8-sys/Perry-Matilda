import { useState, useEffect, useMemo } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Modal, message } from "antd";
import {
  FiLock,
  FiCheck,
  FiCopy,
  FiShoppingBag,
  FiUser,
  FiArrowRight,
  FiX,
  FiAward,
  FiEdit2,
  FiPlus,
  FiTrash2,
  FiDownload,
  FiSliders,
} from "react-icons/fi";
import { useAuth } from "../../Context/AuthContext";
import { useFurniture } from "../../Context/useFurniture";
import AxiosConfig from "../../Context/AxiosConfig";
import { auth } from "../../lib/firebase";
import { savePromoClaimToFirestore } from "../../lib/firestoreService";
import { formatLkr } from "../../../../shared/currencyHelpers";
import { isOperatorRole } from "../../../../shared/roleHelpers";
import { authFetch } from "../../utils/adminPortalHelpers";
import PromoCardSetupModal from "../PromoCardSetupModal";
import { PromoTicketBarcode } from "../PromoTicketVisuals";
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
  resolvePromoTicketStyle,
  type PromoOfferItem,
} from "../../../../shared/promoHelpers";

export { PROMO_OFFERS, type PromoOfferItem };

type FilterTab = "all" | "automatic" | "claimable" | "claimed" | "paused";

function formatValidityWindow(validFrom?: string, validUntil?: string): string {
  const formatPart = (val?: string) => {
    if (!val) return "";
    const parsed = Date.parse(val);
    if (!Number.isFinite(parsed)) return val;
    const d = new Date(parsed);
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  };
  const from = formatPart(validFrom);
  const until = formatPart(validUntil);
  if (from && until) return `${from} – ${until}`;
  return until || from || "Limited Seasonal Event";
}

export default function FurnishPromoCouponsShelf() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isLoggedIn } = useAuth();
  const { setIsCartOpen, cartCount, cart, promoCards, refreshPromoCards } = useFurniture();

  const [activeFilter, setActiveFilter] = useState<FilterTab>("all");
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [claimingId, setClaimingId] = useState<string | null>(null);

  // Guest auth prompt modal
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [targetOffer, setTargetOffer] = useState<PromoOfferItem | null>(null);

  // Festive serrated-top Coupon Popup Modal (Reference Image 2 — opens on click only!)
  const [voucherPopupOffer, setVoucherPopupOffer] = useState<PromoOfferItem | null>(null);

  // Operator promo editor modal
  const [promoEditorOpen, setPromoEditorOpen] = useState(false);
  const [editingOffer, setEditingOffer] = useState<PromoOfferItem | null>(null);
  const [editorInitialSection, setEditorInitialSection] = useState<"details" | "colors">("details");
  const isOperator = isOperatorRole(user?.role);

  const [claimedCodes, setClaimedCodes] = useState<string[]>(() =>
    isLoggedIn ? readClaimedCouponCodes(user) : []
  );

  // Sync wallet state & surface popup strictly after guest sign-in completes a pending claim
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
          setVoucherPopupOffer(matched);
          message.success(`Voucher "${matched.code}" claimed & linked to your Shopping Bag!`);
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

  const handleRedeemOffer = async (offer: PromoOfferItem, openPopupAfter = true) => {
    // Automatic promotions require no claiming
    if (offer.claimMode === "AUTOMATIC") {
      if (openPopupAfter) {
        setVoucherPopupOffer(offer);
      } else if (cart.length > 0) {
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

    // Already claimed -> ensure active and open festive coupon popup
    if (claimedCodes.includes(offer.code)) {
      persistClaimedCouponCode(offer.code, user);
      if (openPopupAfter) {
        setVoucherPopupOffer(offer);
      } else {
        setIsCartOpen(true);
      }
      return;
    }

    // Claim via backend API + save to wallet
    setClaimingId(offer.id);
    try {
      await authFetch(`/api/v1/commerce/promo-cards/${encodeURIComponent(offer.id)}/claim`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: offer.code }),
      }).catch(() => null);

      await AxiosConfig.post("/api/v1/commerce/coupons/validate", {
        code: offer.code,
        orderAmount: offer.minSpendLkr,
        customerId: user.id || null,
      }).catch(() => null);

      if (auth.currentUser?.emailVerified) {
        void savePromoClaimToFirestore(auth.currentUser, {
          promoCardId: offer.id,
          promoCode: offer.code,
          discountDisplay: `${offer.discountDisplay} ${offer.discountSuffix || ""}`.trim() || offer.discountDisplay,
          discountLkr: offer.discountType === "FIXED" ? offer.discountValue : 0,
        }).catch(() => {});
      }
    } finally {
      const next = persistClaimedCouponCode(offer.code, user);
      setClaimedCodes(next);
      setClaimingId(null);
      if (openPopupAfter) {
        setVoucherPopupOffer(offer);
      }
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

  const returnRedirectUrl = `${location.pathname}${location.search}` || "/";

  const popupIsAuto = voucherPopupOffer?.claimMode === "AUTOMATIC";
  const popupIsClaimed =
    Boolean(voucherPopupOffer) &&
    !popupIsAuto &&
    claimedCodes.includes(voucherPopupOffer!.code);
  const popupStyle = voucherPopupOffer
    ? resolvePromoTicketStyle(voucherPopupOffer.palette, voucherPopupOffer.badgeType)
    : null;

  return (
    <section
      aria-label="Automatic Promotions and Claimable Vouchers"
      className="w-full max-w-[1720px] mx-auto px-4 sm:px-6 md:px-8 lg:px-10 xl:px-12 py-6 sm:py-8"
    >
      {/* Header & Filter Strip */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 mb-5">
        <div>
          <div className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-[#0e4b5d] uppercase">
            <FiAward className="text-amber-500" />
            <span>Promotions &amp; Discount Tickets (All Prices in LKR)</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight m-0 mt-0.5">
            Active Discount Tickets &amp; Wallet Vouchers
          </h2>
          <p className="text-xs text-slate-600 m-0 mt-0.5">
            Click <strong>VIEW</strong> to inspect the full voucher ticket or <strong>REDEEM</strong> to claim and apply directly to your bag.
          </p>
        </div>

        {/* Filter Tabs & Operator Controls */}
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
                className={`px-2.5 py-1 rounded-lg font-semibold transition-all cursor-pointer border-0 ${
                  activeFilter === tab.id
                    ? "bg-white text-slate-900 shadow-xs font-bold"
                    : "bg-transparent text-slate-600 hover:text-slate-900"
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
              className="px-3 py-1.5 rounded-xl bg-[#0e4b5d] hover:bg-[#082a35] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors border-0"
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
                setEditorInitialSection("details");
                setPromoEditorOpen(true);
              }}
              className="px-3 py-1.5 rounded-xl border border-teal-300 bg-teal-50 hover:bg-teal-100 text-[#0e4b5d] text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <FiPlus className="text-xs" />
              <span>Add Promo Card</span>
            </button>
          )}
        </div>
      </div>

      {/* Account / Wallet Status Strip */}
      {!isLoggedIn ? (
        <div className="mb-5 px-4 py-2.5 rounded-2xl bg-amber-50/90 border border-amber-200 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs text-amber-950">
            <FiLock className="text-amber-700 shrink-0" />
            <span>
              <strong>Guest Visitor:</strong> Automatic discount tickets apply immediately. Sign in to redeem claimable vouchers into your wallet.
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setTargetOffer(claimableOffers[0] || activeCards[0] || null);
              setAuthModalOpen(true);
            }}
            className="px-3 py-1.5 rounded-lg bg-[#0e4b5d] hover:bg-[#082a35] text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer border-0"
          >
            <FiUser className="text-[11px]" />
            <span>Sign In to Claim</span>
          </button>
        </div>
      ) : (
        <div className="mb-5 px-4 py-2 rounded-2xl bg-emerald-50/85 border border-emerald-200 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-emerald-950">
            <FiCheck className="text-emerald-700 stroke-[3] shrink-0" />
            <span>
              Signed in as <strong>{user?.name || user?.email}</strong> ·{" "}
              {claimedCodes.length > 0
                ? `${claimedCodes.length} claimed voucher(s) active (${claimedCodes.join(", ")})`
                : "Automatic promos active · Click REDEEM on any ticket below"}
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

      {/* PERFORATED GRADIENT DISCOUNT TICKET CARDS (REFERENCE IMAGE 1) */}
      {visibleOffers.length === 0 ? (
        <div className="p-8 text-center bg-slate-50 rounded-2xl border border-slate-200 text-xs text-slate-600">
          No vouchers match this filter yet. Switch to{" "}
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
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {visibleOffers.map((offer, index) => {
            const isAuto = offer.claimMode === "AUTOMATIC";
            const isClaimed = !isAuto && claimedCodes.includes(offer.code);
            const isCopied = copiedCode === offer.code;
            const isBusy = claimingId === offer.id;
            const accountEligible =
              offer.ruleType !== "ACCOUNT_TYPE" || isUserEligibleForAccountPromo(offer, user);
            const ticketStyle = resolvePromoTicketStyle(offer.palette, offer.badgeType);
            const isLongDiscount = offer.discountDisplay.length > 5;
            const showInlineSuffix =
              !isLongDiscount &&
              Boolean(offer.discountSuffix) &&
              !(isAuto && offer.discountSuffix.toUpperCase() === "AUTO OFF") &&
              offer.discountSuffix.toUpperCase() !== "OFF";
            const statusText =
              offer.isActive === false
                ? "Paused"
                : !isOfferInTimeframe(offer)
                ? "Expired"
                : isAuto
                ? accountEligible
                  ? "Auto Active"
                  : "Trade Tier"
                : isClaimed
                ? "Claimed ✓"
                : offer.badge;

            return (
              <motion.article
                key={offer.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22, delay: Math.min(index, 7) * 0.03 }}
                className={`group relative flex flex-col justify-between ${offer.isActive === false ? "opacity-75" : ""}`}
              >
                {/* Perforated Gradient Ticket Card */}
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => setVoucherPopupOffer(offer)}
                  onKeyDown={(e) => {
                    if ((e.key === "Enter" || e.key === " ") && e.target === e.currentTarget) {
                      e.preventDefault();
                      setVoucherPopupOffer(offer);
                    }
                  }}
                  aria-label={`View ${offer.discountDisplay} voucher: ${offer.title}`}
                  className="no-btn-fx relative overflow-hidden rounded-2xl transition-all duration-200 hover:-translate-y-0.5 flex min-h-[142px] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
                  style={{
                    background: ticketStyle.bodyBackground,
                    boxShadow: ticketStyle.boxShadow,
                  }}
                >
                  {/* Semicircular Left & Right Ticket Cutout Notches */}
                  <div
                    aria-hidden="true"
                    className="w-6 h-6 rounded-full bg-white absolute -left-3 top-1/2 -translate-y-1/2 z-20"
                    style={{ boxShadow: "inset -2px 0 3px rgba(15, 23, 42, 0.09)" }}
                  />
                  <div
                    aria-hidden="true"
                    className="w-6 h-6 rounded-full bg-white absolute -right-3 top-1/2 -translate-y-1/2 z-20"
                    style={{ boxShadow: "inset 2px 0 3px rgba(15, 23, 42, 0.09)" }}
                  />

                  {/* Left Vertical DISCOUNT / AUTO OFF Stub */}
                  <div
                    className="w-[46px] sm:w-[48px] shrink-0 flex items-center justify-center select-none pl-1.5"
                    style={{
                      background: ticketStyle.stubBackground,
                      borderRight: `1px solid ${ticketStyle.stubDividerColor}`,
                    }}
                  >
                    <span
                      className="[writing-mode:vertical-rl] rotate-180 uppercase tracking-[0.22em] font-semibold text-[10.5px]"
                      style={{
                        color: ticketStyle.inkColor,
                        textShadow: ticketStyle.textShadow,
                      }}
                    >
                      {isAuto ? "AUTO OFF" : "DISCOUNT"}
                    </span>
                  </div>

                  {/* Right Main Ticket Canvas */}
                  <div className="flex-1 px-3.5 py-3 pr-5 flex flex-col justify-between min-w-0">
                    {/* Upper Split: Bold Discount Figure + Right Terms Snippet */}
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="min-w-0 shrink-0">
                        <div className="flex items-baseline gap-1">
                          <span
                            className={`font-black tracking-tight leading-none tabular-nums whitespace-nowrap ${
                              isLongDiscount
                                ? "text-[19px] sm:text-[21px]"
                                : "text-[32px] sm:text-[36px]"
                            }`}
                            style={{
                              color: ticketStyle.inkColor,
                              textShadow: ticketStyle.headlineShadow,
                            }}
                          >
                            {offer.discountDisplay}
                          </span>
                          {showInlineSuffix && (
                            <span
                              className="text-[9.5px] font-black uppercase tracking-wider"
                              style={{
                                color: ticketStyle.inkMutedColor,
                                textShadow: ticketStyle.textShadow,
                              }}
                            >
                              {offer.discountSuffix}
                            </span>
                          )}
                        </div>
                        <div className="mt-2.5">
                          <PromoTicketBarcode
                            value={offer.barcodeNumber}
                            compact
                            barColor={ticketStyle.barcodeColor}
                            labelColor={ticketStyle.barcodeLabelColor}
                          />
                        </div>
                      </div>

                      {/* Right side title & terms snippet */}
                      <div className="flex-1 min-w-0 text-left pl-1 pt-0.5">
                        <p
                          className="text-[11px] font-bold leading-snug m-0 line-clamp-2"
                          style={{
                            color: ticketStyle.inkColor,
                            textShadow: ticketStyle.textShadow,
                          }}
                        >
                          {offer.title}
                        </p>
                        <p
                          className="text-[10px] leading-snug m-0 mt-1 line-clamp-2"
                          style={{
                            color: ticketStyle.inkMutedColor,
                            textShadow: ticketStyle.textShadow,
                          }}
                        >
                          {offer.conditionSnippet}. Terms apply.
                        </p>
                      </div>
                    </div>

                    {/* Bottom Status & VIEW / REDEEM Actions */}
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <span
                        className="text-[9.5px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-md truncate max-w-[116px]"
                        style={{
                          backgroundColor: ticketStyle.isLightAction
                            ? "rgba(255, 255, 255, 0.18)"
                            : "rgba(255, 255, 255, 0.42)",
                          color: ticketStyle.actionColor,
                        }}
                      >
                        {statusText}
                      </span>

                      <div className="flex items-center gap-3.5 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setVoucherPopupOffer(offer);
                          }}
                          className="text-[11px] font-extrabold uppercase tracking-wider hover:opacity-75 hover:underline underline-offset-2 bg-transparent border-0 p-0 cursor-pointer transition-opacity"
                          style={{ color: ticketStyle.actionColor }}
                        >
                          VIEW
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleRedeemOffer(offer, true);
                          }}
                          className="text-[11px] font-black uppercase tracking-wider hover:opacity-75 hover:underline underline-offset-2 bg-transparent border-0 p-0 cursor-pointer transition-opacity disabled:opacity-60"
                          style={{ color: ticketStyle.actionColor }}
                        >
                          {isBusy
                            ? "..."
                            : isAuto
                            ? "APPLY"
                            : isClaimed
                            ? "CLAIMED"
                            : "REDEEM"}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Clean Utility Footer Under Ticket (Code Copy + Quick Checkout + Admin Edit/Colors/Delete) */}
                <div className="mt-1.5 px-1.5 flex items-center justify-between text-[10px]">
                  <div className="flex items-center gap-1">
                    <span className="font-mono font-bold text-slate-700 bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200">
                      {offer.code}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => handleCopyCode(offer.code, e)}
                      className="text-slate-400 hover:text-slate-700 bg-transparent border-0 p-0.5 cursor-pointer"
                      title="Copy promo code"
                      aria-label={`Copy promo code ${offer.code}`}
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
                            setEditorInitialSection("colors");
                            setPromoEditorOpen(true);
                          }}
                          className="font-bold text-slate-600 hover:text-[#0e4b5d] bg-transparent border-0 p-0 cursor-pointer inline-flex items-center gap-0.5"
                          title={`Customize colors for ${offer.code}`}
                          aria-label={`Customize colors for ${offer.code}`}
                        >
                          <FiSliders className="text-[10px]" />
                          <span>Colors</span>
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingOffer(offer);
                            setEditorInitialSection("details");
                            setPromoEditorOpen(true);
                          }}
                          className="font-bold text-slate-700 hover:text-[#0e4b5d] bg-transparent border-0 p-0 cursor-pointer inline-flex items-center gap-0.5"
                          title={`Edit promo card ${offer.code}`}
                        >
                          <FiEdit2 className="text-[10px]" />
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
                          <FiTrash2 className="text-[10px]" />
                          {confirmDeleteId === offer.id && <span>Confirm</span>}
                        </button>
                      </div>
                    )}
                    {(isAuto || isClaimed) && (
                      <button
                        type="button"
                        onClick={() => navigate("/checkout")}
                        className="font-bold text-emerald-700 hover:underline bg-transparent border-0 p-0 cursor-pointer"
                      >
                        Checkout
                      </button>
                    )}
                  </div>
                </div>
              </motion.article>
            );
          })}
        </div>
      )}

      {/* FESTIVE SERRATED-TOP COUPON MODAL POPUP (REFERENCE IMAGE 2 — ON CLICK ONLY) */}
      <AnimatePresence>
        {voucherPopupOffer && popupStyle && (
          <div
            className="fixed inset-0 z-[1200] flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
            role="dialog"
            aria-modal="true"
            aria-label={`${voucherPopupOffer.title} Voucher`}
          >
            {/* Dark Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setVoucherPopupOffer(null)}
              className="fixed inset-0 bg-black/78 backdrop-blur-[2px]"
            />

            {/* Floating Close Button */}
            <button
              type="button"
              onClick={() => setVoucherPopupOffer(null)}
              aria-label="Close voucher popup"
              className="fixed top-5 right-5 sm:top-8 sm:right-8 z-[1220] w-11 h-11 rounded-full border border-white/50 bg-black/50 hover:bg-black/80 text-white flex items-center justify-center cursor-pointer transition-colors"
            >
              <FiX className="text-xl" />
            </button>

            {/* Centered Voucher Stage with Floating Confetti Squiggles & Circles */}
            <motion.div
              initial={{ scale: 0.9, opacity: 0, y: 18 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.92, opacity: 0, y: 14 }}
              transition={{ type: "spring", stiffness: 320, damping: 26 }}
              className="relative z-[1210] w-full max-w-[360px] my-8"
            >
              {/* Decorative Floating Geometric Confetti harmonized with ticket gradient */}
              <svg
                aria-hidden="true"
                viewBox="0 0 460 540"
                className="pointer-events-none absolute -inset-12 w-[calc(100%+96px)] h-[calc(100%+96px)] z-0 overflow-visible"
              >
                <circle cx="28" cy="110" r="5" fill="#FFFFFF" />
                <path d="M14 195 Q 24 220 42 230" stroke={popupStyle.palette.bodyStart} strokeWidth="5" fill="none" strokeLinecap="round" />
                <polyline points="12,300 32,296 34,276 52,276" stroke="#38BDF8" strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                <circle cx="26" cy="360" r="6" fill="#FFE600" />
                <circle cx="38" cy="435" r="11" stroke="#FFFFFF" strokeWidth="5" fill="none" />

                <path d="M402 95 Q 410 116 422 122" stroke="#FFE600" strokeWidth="4.5" fill="none" strokeLinecap="round" />
                <polyline points="396,150 416,138 426,146 446,128" stroke="#38BDF8" strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                <circle cx="420" cy="245" r="14" stroke="#FFFFFF" strokeWidth="6" fill="none" />
                <circle cx="408" cy="202" r="4" fill={popupStyle.palette.bodyEnd} />
                <path d="M398 355 Q 422 342 434 316" stroke={popupStyle.palette.stubStart} strokeWidth="4.5" fill="none" strokeLinecap="round" />
                <circle cx="412" cy="410" r="6" fill="#FFE600" />
                <polyline points="402,448 416,458 414,476 432,476" stroke={popupStyle.palette.bodyEnd} strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
              </svg>

              {/* Main Vertical Serrated-Top Voucher Card */}
              <div className="relative z-10 drop-shadow-[0_24px_50px_rgba(0,0,0,0.55)]">
                {/* Serrated / Scalloped Top Edge SVG (seamlessly matched to 180deg body start) */}
                <div className="w-full h-4 overflow-hidden -mb-px">
                  <svg viewBox="0 0 360 16" preserveAspectRatio="none" className="w-full h-full block">
                    <path
                      d="M0,16 L0,8 Q12,8 12,0 L24,0 Q24,6 30,6 Q36,6 36,0 L48,0 Q48,6 54,6 Q60,6 60,0 L72,0 Q72,6 78,6 Q84,6 84,0 L96,0 Q96,6 102,6 Q108,6 108,0 L120,0 Q120,6 126,6 Q132,6 132,0 L144,0 Q144,6 150,6 Q156,6 156,0 L168,0 Q168,6 174,6 Q180,6 180,0 L192,0 Q192,6 198,6 Q204,6 204,0 L216,0 Q216,6 222,6 Q228,6 228,0 L240,0 Q240,6 246,6 Q252,6 252,0 L264,0 Q264,6 270,6 Q276,6 276,0 L288,0 Q288,6 294,6 Q300,6 300,0 L312,0 Q312,6 318,6 Q324,6 324,0 L336,0 Q336,6 342,6 Q348,6 348,0 L348,0 Q348,8 360,8 L360,16 Z"
                      fill={popupStyle.popupTopFill}
                    />
                  </svg>
                </div>

                {/* Vibrant Top Campaign Body */}
                <div
                  className="relative px-7 pt-5 pb-8 overflow-hidden"
                  style={{
                    background: popupStyle.popupBackground,
                    color: popupStyle.inkColor,
                  }}
                >
                  {/* Watermark SALE Text along right side */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none select-none absolute -right-4 bottom-2 [writing-mode:vertical-rl] rotate-180 text-[88px] font-black tracking-tighter leading-none text-black/10 uppercase"
                  >
                    SALE
                  </span>

                  {/* Top-Right Circular Yellow Coupon Download / Claim Badge */}
                  <button
                    type="button"
                    onClick={() => void handleRedeemOffer(voucherPopupOffer, true)}
                    className="absolute top-3 right-3 z-20 w-[92px] h-[92px] rounded-full bg-[#FFE600] hover:bg-[#FFF04D] text-slate-950 shadow-lg flex flex-col items-center justify-center text-center px-2 cursor-pointer border-0 transition-transform hover:scale-105 active:scale-95"
                  >
                    <span className="text-[11px] font-black uppercase leading-[1.1] tracking-tight whitespace-pre-line">
                      {popupIsAuto
                        ? "AUTO\nACTIVE"
                        : popupIsClaimed
                        ? "COUPON\nCLAIMED"
                        : "COUPON\nCLAIM"}
                    </span>
                    {popupIsClaimed || popupIsAuto ? (
                      <FiCheck className="text-lg mt-1 stroke-[3]" />
                    ) : (
                      <FiDownload className="text-base mt-1 stroke-[2.5]" />
                    )}
                  </button>

                  {/* Brand x Coupon Header */}
                  <div className="pr-24">
                    <div
                      className="inline-block pb-1.5 border-b-[3px]"
                      style={{ borderColor: popupStyle.actionColor }}
                    >
                      <p
                        className="text-xs font-black uppercase tracking-wider leading-[1.2] m-0"
                        style={{ color: popupStyle.actionColor }}
                      >
                        PERRY MATILDA
                        <br />
                        STUDIO
                        <br />
                        X COUPON
                      </p>
                    </div>
                  </div>

                  {/* Giant Bold Discount Headline */}
                  <div className="mt-6 relative z-10">
                    <div
                      className={`font-black leading-[0.94] tracking-tight tabular-nums ${
                        voucherPopupOffer.discountDisplay.length > 6
                          ? "text-[40px] sm:text-[46px]"
                          : "text-[54px] sm:text-[62px]"
                      }`}
                      style={{
                        color: popupStyle.inkColor,
                        textShadow: popupStyle.headlineShadow,
                      }}
                    >
                      {voucherPopupOffer.discountDisplay}
                    </div>
                    <div
                      className="text-[40px] sm:text-[46px] font-black leading-[0.98] tracking-tight uppercase mt-0.5"
                      style={{
                        color: popupStyle.inkColor,
                        textShadow: popupStyle.headlineShadow,
                      }}
                    >
                      {voucherPopupOffer.discountSuffix || "OFF"}
                    </div>
                    <p
                      className="mt-2.5 text-xs font-semibold m-0 max-w-[240px]"
                      style={{
                        color: popupStyle.inkMutedColor,
                        textShadow: popupStyle.textShadow,
                      }}
                    >
                      {voucherPopupOffer.title}
                    </p>
                  </div>
                </div>

                {/* White Tear-Off Bottom Section */}
                <div className="bg-white px-6 py-5 text-slate-900 rounded-b-xl">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <span
                        className="text-[11px] font-extrabold uppercase tracking-wider block"
                        style={{ color: popupStyle.labelColor }}
                      >
                        Validity Period
                      </span>
                      <p className="text-sm font-black text-slate-900 m-0 mt-0.5 leading-snug">
                        {formatValidityWindow(voucherPopupOffer.validFrom, voucherPopupOffer.validUntil)}
                      </p>
                      <p className="text-[11px] text-slate-500 m-0 mt-1.5 leading-relaxed">
                        Min spend {formatLkr(voucherPopupOffer.minSpendLkr)}.{" "}
                        {voucherPopupOffer.terms[0] || "Terms and conditions apply."}
                      </p>
                    </div>
                    <div className="shrink-0 pt-2">
                      <PromoTicketBarcode value={voucherPopupOffer.barcodeNumber} compact muted />
                    </div>
                  </div>

                  {/* Promo Code Copy Row */}
                  <div className="mt-4 pt-3 border-t border-dashed border-slate-200 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Code
                      </span>
                      <span className="font-mono text-xs font-black text-slate-900 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                        {voucherPopupOffer.code}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => void handleCopyCode(voucherPopupOffer.code, e)}
                      className="text-xs font-bold text-[#0e4b5d] hover:underline bg-transparent border-0 p-0 cursor-pointer inline-flex items-center gap-1"
                    >
                      {copiedCode === voucherPopupOffer.code ? (
                        <>
                          <FiCheck className="text-emerald-600" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <FiCopy />
                          <span>Copy Code</span>
                        </>
                      )}
                    </button>
                  </div>

                  {/* Action Buttons */}
                  <div className="mt-4 grid grid-cols-2 gap-2">
                    {!popupIsAuto && !popupIsClaimed ? (
                      <button
                        type="button"
                        onClick={() => void handleRedeemOffer(voucherPopupOffer, true)}
                        className="col-span-2 py-2.5 px-4 rounded-xl bg-slate-950 hover:bg-slate-800 text-white text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer border-0"
                      >
                        {!isLoggedIn ? <FiLock /> : <FiDownload />}
                        <span>{!isLoggedIn ? "Sign In & Claim Coupon" : "Claim & Apply to Bag"}</span>
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setVoucherPopupOffer(null);
                            setIsCartOpen(true);
                          }}
                          className="py-2.5 px-3 rounded-xl bg-[#0e4b5d] hover:bg-[#082a35] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer border-0"
                        >
                          <FiShoppingBag />
                          <span>Open Bag</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setVoucherPopupOffer(null);
                            navigate("/checkout");
                          }}
                          className="py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer border-0"
                        >
                          <span>Checkout</span>
                          <FiArrowRight />
                        </button>
                      </>
                    )}
                  </div>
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

      {isOperator && (
        <PromoCardSetupModal
          key={`${editingOffer?.id || "shelf-new-promo"}-${editorInitialSection}`}
          open={promoEditorOpen}
          editingCard={editingOffer}
          initialSection={editorInitialSection}
          onClose={() => {
            setPromoEditorOpen(false);
            setEditingOffer(null);
            setEditorInitialSection("details");
          }}
          onSaved={() => {
            void refreshPromoCards();
          }}
        />
      )}
    </section>
  );
}
