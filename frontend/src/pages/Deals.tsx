import { useState, useEffect, useMemo } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { App as AntdApp } from "antd";
import {
  FiShoppingBag,
  FiCheck,
  FiClock,
  FiZap,
  FiSliders,
  FiLock,
  FiEdit2,
  FiPlus,
  FiTrash2,
} from "react-icons/fi";
import { useAuth } from "../Context/AuthContext";
import { isOperatorRole } from "../../../shared/roleHelpers";
import { splitCountdownMs, padCountdownUnit } from "../../../shared/countdownHelpers";
import { useFurniture } from "../Context/useFurniture";
import { authFetch } from "../utils/adminPortalHelpers";
import PageMetadata from "../components/PageMetadata";
import ShowroomProductCard from "../components/furnish/ShowroomProductCard";
import DealsTicketBannerCarousel from "../components/furnish/DealsTicketBannerCarousel";
import ProductCardColorModal from "../components/ProductCardColorModal";
import PromoCardSetupModal from "../components/PromoCardSetupModal";
import {
  JUST_CLAIMED_PROMO_KEY,
  PENDING_CLAIM_CODE_KEY,
  PROMO_CARDS_UPDATED_EVENT,
  PROMO_WALLET_EVENT,
  normalizePromoCode,
  persistClaimedCouponCode,
  readClaimedCouponCodes,
  isOfferInTimeframe,
  resolvePromoTicketStyle,
  type PromoOfferItem,
} from "../../../shared/promoHelpers";

export default function Deals() {
  const { message } = AntdApp.useApp();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const campaignParam = searchParams.get("campaign")?.trim().toLowerCase() || "";
  const { user, isLoggedIn } = useAuth();
  const [cardColorModalOpen, setCardColorModalOpen] = useState(false);
  const [promoEditorOpen, setPromoEditorOpen] = useState(false);
  const [editingPromoCard, setEditingPromoCard] = useState<PromoOfferItem | null>(null);
  const { products, campaigns, setIsCartOpen, promoCards, refreshPromoCards } = useFurniture();
  const [claimedCodes, setClaimedCodes] = useState<string[]>(() =>
    isLoggedIn ? readClaimedCouponCodes(user) : []
  );
  const [activeCategory, setActiveCategory] = useState<string>("all");

  const activeCampaign = useMemo(() => {
    if (!campaignParam) return null;
    return (
      campaigns.find(
        (c) =>
          c.id?.toLowerCase() === campaignParam ||
          c.slug?.toLowerCase() === campaignParam ||
          c.name?.toLowerCase() === campaignParam
      ) || null
    );
  }, [campaignParam, campaigns]);

  const targetEndMs = useMemo(() => {
    if (activeCampaign?.endDate) {
      const parsed = Date.parse(activeCampaign.endDate);
      if (Number.isFinite(parsed)) return parsed;
    }
    const futureOfferEnds = promoCards
      .map((o) => (o.validUntil ? Date.parse(o.validUntil) : NaN))
      .filter((ms) => Number.isFinite(ms));
    return futureOfferEnds.length > 0 ? Math.min(...futureOfferEnds) : null;
  }, [activeCampaign, promoCards]);

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [recentClaimedBanner, setRecentClaimedBanner] = useState<string | null>(null);

  useEffect(() => {
    const syncWallet = () => {
      if (!isLoggedIn || !user) {
        setClaimedCodes([]);
        return;
      }
      const justClaimed = localStorage.getItem(JUST_CLAIMED_PROMO_KEY);
      const pending = localStorage.getItem(PENDING_CLAIM_CODE_KEY);
      if (pending) {
        persistClaimedCouponCode(pending, user);
        localStorage.removeItem(PENDING_CLAIM_CODE_KEY);
      }
      const activeCode = justClaimed || pending;
      if (activeCode) {
        const normalized = normalizePromoCode(activeCode);
        if (justClaimed) {
          localStorage.removeItem(JUST_CLAIMED_PROMO_KEY);
        }
        setRecentClaimedBanner(normalized);
        message.success(`Promo card "${normalized}" claimed & linked to your Shopping Bag!`);
      }
      setClaimedCodes(readClaimedCouponCodes(user));
    };
    syncWallet();
    window.addEventListener(PROMO_WALLET_EVENT, syncWallet);
    return () => window.removeEventListener(PROMO_WALLET_EVENT, syncWallet);
  }, [isLoggedIn, user, message]);

  useEffect(() => {
    if (!targetEndMs) return;
    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, [targetEndMs]);

  const remainingMs = targetEndMs ? Math.max(0, targetEndMs - nowMs) : null;
  const offerExpired = targetEndMs !== null && remainingMs === 0;
  const timeLeft = useMemo(() => splitCountdownMs(remainingMs), [remainingMs]);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const handleDeletePromoCard = async (v: PromoOfferItem, e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirmDeleteId !== v.id) {
      setConfirmDeleteId(v.id);
      return;
    }
    try {
      const res = await authFetch(`/api/v1/commerce/promo-cards/${encodeURIComponent(v.id)}`, {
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
      message.success(data?.message || `Promo card "${v.code}" removed.`);
    } catch {
      message.error("Network error deleting promo card.");
    }
  };

  const handleVoucherAction = (v: PromoOfferItem) => {
    const isAuto = v.claimMode === "AUTOMATIC";
    if (isAuto) {
      message.info(`${v.title} applies automatically in your Shopping Bag.`);
      setIsCartOpen(true);
      return;
    }
    if (!isLoggedIn || !user) {
      try {
        localStorage.setItem(PENDING_CLAIM_CODE_KEY, v.code);
      } catch {
        // ignore
      }
      message.info(`Sign in to claim "${v.code}" into your wallet.`);
      navigate("/profile-login?redirect=%2Fdeals");
      return;
    }
    const next = persistClaimedCouponCode(v.code, user);
    setClaimedCodes(next);
    setRecentClaimedBanner(v.code);
    message.success(`Promo card "${v.code}" claimed & linked to your Shopping Bag!`);
  };

  const dealProducts = useMemo(() => {
    return products.map((p, idx) => ({
      ...p,
      discountPercent: [30, 40, 50, 25, 35, 45][idx % 6],
      soldCount: [28, 42, 19, 34, 15, 51][idx % 6],
      availableCount: [8, 12, 6, 14, 5, 9][idx % 6],
    }));
  }, [products]);

  const filteredDeals = useMemo(() => {
    let base = dealProducts;
    if (
      activeCampaign &&
      Array.isArray(activeCampaign.promotionalProductIds) &&
      activeCampaign.promotionalProductIds.length > 0
    ) {
      const idSet = new Set(activeCampaign.promotionalProductIds.map((id) => String(id).toLowerCase()));
      base = base.filter((p) => idSet.has(p.id.toLowerCase()));
    }
    if (offerExpired) {
      return [];
    }
    if (activeCategory === "all") return base;
    return base.filter((p) => p.room === activeCategory || p.category === activeCategory);
  }, [dealProducts, activeCategory, activeCampaign, offerExpired]);

  return (
    <div className="w-full min-h-screen bg-[#fafbfc] text-slate-900 pb-20">
      <PageMetadata
        title="Flash Deals & Promotional Vouchers – Perry Matilda"
        description="Explore active promotional vouchers and campaign offers from Perry Matilda."
        canonicalPath={campaignParam ? `/deals?campaign=${encodeURIComponent(campaignParam)}` : "/deals"}
      />

      {/* Clean Editorial Deals Header */}
      <section className="w-full bg-white border-b border-neutral-200 pt-8 pb-12">
        <div className="w-full max-w-[1720px] mx-auto px-4 sm:px-6 md:px-8 lg:px-10 xl:px-12 flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="space-y-4">
            <h1 className="text-2xl sm:text-3xl lg:text-[36px] font-extrabold tracking-[0.04em] text-neutral-950 uppercase leading-tight m-0">
              DEALS &amp; VOUCHERS
            </h1>

            {/* Enhanced Countdown Timer with Days, Hours, Minutes, Seconds */}
            <div className="flex items-center gap-3 flex-wrap">
              {activeCampaign && (
                <span className="text-[11px] font-extrabold uppercase tracking-wider bg-neutral-100 text-neutral-900 px-3 py-2 rounded-none border border-neutral-300">
                  {activeCampaign.name}
                </span>
              )}
              {offerExpired ? (
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-rose-700 bg-rose-50 px-3 py-2 rounded-none border border-rose-200">
                  OFFER ENDED
                </span>
              ) : timeLeft ? (
                <div
                  className="inline-flex items-stretch border border-neutral-200 bg-neutral-50"
                  role="timer"
                  aria-live="off"
                  aria-label={`Offer ends in ${timeLeft.days} days, ${timeLeft.hours} hours, ${timeLeft.minutes} minutes, ${timeLeft.seconds} seconds`}
                >
                  <div className="hidden sm:flex items-center gap-1.5 px-3 border-r border-neutral-200 bg-white">
                    <FiClock className="w-3.5 h-3.5 text-[#0e4b5d] shrink-0" aria-hidden="true" />
                    <span className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-neutral-600 whitespace-nowrap">
                      Ends In
                    </span>
                  </div>
                  <div className="flex items-center gap-1 p-1.5 font-mono tabular-nums">
                    {[
                      { value: padCountdownUnit(timeLeft.days), label: "DAYS", accent: false },
                      { value: padCountdownUnit(timeLeft.hours), label: "HRS", accent: false },
                      { value: padCountdownUnit(timeLeft.minutes), label: "MIN", accent: false },
                      { value: padCountdownUnit(timeLeft.seconds), label: "SEC", accent: true },
                    ].map((unit, idx) => (
                      <div key={unit.label} className="flex items-center gap-1">
                        {idx > 0 && (
                          <span className="text-neutral-400 font-black text-xs px-0.5 select-none" aria-hidden="true">
                            :
                          </span>
                        )}
                        <div
                          className={`min-w-[52px] sm:min-w-[58px] px-2.5 py-1.5 rounded-none flex flex-col items-center justify-center leading-none ${
                            unit.accent
                              ? "bg-[#0e4b5d] text-white"
                              : "bg-neutral-950 text-white"
                          }`}
                        >
                          <span className="text-sm sm:text-base font-black tracking-tight tabular-nums">
                            {unit.value}
                          </span>
                          <span
                            className={`text-[9px] font-bold uppercase tracking-[0.14em] mt-1 ${
                              unit.accent ? "text-teal-100" : "text-neutral-400"
                            }`}
                          >
                            {unit.label}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <Link
              to="/shop"
              className="min-h-[42px] px-7 py-2.5 rounded-none !bg-neutral-950 !text-white border border-neutral-950 hover:!bg-[#0e4b5d] hover:border-[#0e4b5d] text-[11px] sm:text-xs font-extrabold uppercase tracking-[0.16em] inline-flex items-center justify-center gap-2 no-underline transition-colors"
            >
              <FiShoppingBag className="text-xs" />
              <span>SHOP NOW</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Minimized Auto & Claimable Voucher Strip */}
      <section className="w-full max-w-[1720px] mx-auto px-4 sm:px-6 md:px-8 lg:px-10 xl:px-12 -mt-5 relative z-20 space-y-2.5">
        {recentClaimedBanner && (
          <div className="rounded-none bg-neutral-950 text-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold uppercase tracking-wider inline-flex items-center gap-1.5">
              <FiCheck className="stroke-[3]" />
              Voucher <strong>{recentClaimedBanner}</strong> claimed
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsCartOpen(true)}
                className="px-3.5 py-1.5 rounded-none bg-white text-neutral-950 font-extrabold uppercase tracking-wider text-[10px] cursor-pointer border-0"
              >
                OPEN BAG
              </button>
              <button
                type="button"
                onClick={() => navigate("/checkout")}
                className="px-3.5 py-1.5 rounded-none bg-white/15 hover:bg-white/25 text-white font-extrabold uppercase tracking-wider text-[10px] cursor-pointer border border-white/40"
              >
                CHECKOUT &rarr;
              </button>
            </div>
          </div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {promoCards
            .filter((v) =>
              isOperatorRole(user?.role) ? true : v.isActive !== false && isOfferInTimeframe(v)
            )
            .map((v) => {
            const isAuto = v.claimMode === "AUTOMATIC";
            const isClaimed = !isAuto && claimedCodes.includes(v.code);
            const isPaused = v.isActive === false;
            const isExpired = !isOfferInTimeframe(v);
            const ticketStyle = resolvePromoTicketStyle(v.palette, v.badgeType);
            return (
              <div
                key={v.id}
                className={`relative overflow-hidden rounded-xl flex ${isPaused ? "opacity-75" : ""}`}
                style={{
                  background: ticketStyle.bodyBackground,
                  boxShadow: ticketStyle.boxShadow,
                }}
              >
                <span
                  aria-hidden="true"
                  className="w-3.5 h-3.5 rounded-full bg-white absolute -left-[7px] top-1/2 -translate-y-1/2 z-10"
                />
                <span
                  aria-hidden="true"
                  className="w-3.5 h-3.5 rounded-full bg-white absolute -right-[7px] top-1/2 -translate-y-1/2 z-10"
                />
                <div
                  aria-hidden="true"
                  className="w-3 shrink-0"
                  style={{
                    background: ticketStyle.stubBackground,
                    borderRight: `1px solid ${ticketStyle.stubDividerColor}`,
                  }}
                />
                <div className="flex-1 min-w-0 p-2.5 pl-3 pr-3.5 space-y-1.5 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-1 mb-0.5">
                    <span
                      className="text-[8.5px] font-extrabold uppercase px-1.5 py-0.5 rounded-none truncate"
                      style={{
                        backgroundColor: ticketStyle.isDarkInk ? "rgba(15,23,42,0.12)" : "rgba(255,255,255,0.22)",
                        color: ticketStyle.inkColor,
                      }}
                    >
                      {isPaused ? "Paused" : isExpired ? "Expired" : isAuto ? "Auto" : "Claim"} · {v.badge}
                    </span>
                    <span
                      className="font-black text-xs tabular-nums shrink-0"
                      style={{
                        color: ticketStyle.inkColor,
                        textShadow: ticketStyle.headlineShadow,
                      }}
                    >
                      {v.discountDisplay}
                    </span>
                  </div>
                  <h3
                    className="font-bold text-[11px] m-0 truncate uppercase tracking-wide"
                    style={{ color: ticketStyle.inkColor, textShadow: ticketStyle.textShadow }}
                  >
                    {v.title}
                  </h3>
                </div>

                <div
                  className="pt-1.5 flex items-center justify-between gap-1.5"
                  style={{ borderTop: `1px solid ${ticketStyle.stubDividerColor}` }}
                >
                  <span className="font-mono text-[9.5px] font-bold bg-black/25 text-white px-1.5 py-0.5 rounded-none border border-white/15">
                    {v.code}
                  </span>
                  <div className="flex items-center gap-1">
                    {isOperatorRole(user?.role) && (
                      <>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingPromoCard(v);
                            setPromoEditorOpen(true);
                          }}
                          aria-label={`Edit promo card ${v.code}`}
                          title="Edit promo card"
                          className="px-1.5 py-0.5 rounded-none bg-black/25 hover:bg-black/45 text-white text-[9.5px] font-bold cursor-pointer border-0 inline-flex items-center gap-0.5"
                        >
                          <FiEdit2 className="text-[9px]" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => void handleDeletePromoCard(v, e)}
                          aria-label={`Delete promo card ${v.code}`}
                          title={
                            confirmDeleteId === v.id
                              ? "Click again to confirm deletion"
                              : "Delete promo card"
                          }
                          className={`px-1.5 py-0.5 rounded-none text-white text-[9.5px] font-bold cursor-pointer border-0 inline-flex items-center gap-0.5 ${
                            confirmDeleteId === v.id
                              ? "bg-rose-600 hover:bg-rose-700"
                              : "bg-black/25 hover:bg-rose-600/80"
                          }`}
                        >
                          <FiTrash2 className="text-[9px]" />
                          {confirmDeleteId === v.id && <span>?</span>}
                        </button>
                      </>
                    )}
                    {(isAuto || isClaimed) && (
                      <button
                        type="button"
                        onClick={() => navigate("/checkout")}
                        className="px-2 py-0.5 rounded-none bg-black/25 hover:bg-black/40 text-white text-[9.5px] font-extrabold uppercase tracking-wider cursor-pointer border-0"
                      >
                        CHECKOUT
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleVoucherAction(v)}
                      className="px-2.5 py-0.5 rounded-none bg-white text-neutral-950 hover:bg-neutral-950 hover:text-white text-[9.5px] font-extrabold uppercase tracking-wider cursor-pointer transition-colors inline-flex items-center gap-1 border-0"
                    >
                      {isAuto ? (
                        <>
                          <FiZap className="text-emerald-600 text-[9.5px]" />
                          <span>BAG</span>
                        </>
                      ) : isClaimed ? (
                        <>
                          <FiCheck className="text-emerald-600 text-[9.5px]" />
                          <span>CLAIMED</span>
                        </>
                      ) : !isLoggedIn ? (
                        <>
                          <FiLock className="text-[9.5px]" />
                          <span>SIGN IN</span>
                        </>
                      ) : (
                        <span>CLAIM</span>
                      )}
                    </button>
                  </div>
                </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Exclusive Offers — Offer Banner Carousel (same as Home Page) */}
      <section className="w-full max-w-[1720px] mx-auto px-4 sm:px-6 md:px-8 lg:px-10 xl:px-12 pt-12 space-y-5">
        <h2 className="text-2xl sm:text-3xl font-extrabold uppercase tracking-[0.04em] text-neutral-950 m-0">
          EXCLUSIVE OFFERS
        </h2>

        <DealsTicketBannerCarousel />
      </section>

      {/* Flash Sale Product Shelf */}
      <section className="w-full max-w-[1720px] mx-auto px-4 sm:px-6 md:px-8 lg:px-10 xl:px-12 pt-12 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <h2 className="text-2xl sm:text-3xl font-extrabold uppercase tracking-[0.04em] text-neutral-950 m-0">
            FEATURED DEALS
          </h2>

          {/* Category Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
            {[
              { id: "all", label: "ALL" },
              { id: "drawing", label: "LIVING ROOM" },
              { id: "dining", label: "DINING" },
              { id: "bedroom", label: "BEDROOM" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveCategory(tab.id)}
                className={`px-4 py-2 rounded-none text-[11px] font-extrabold uppercase tracking-[0.12em] whitespace-nowrap cursor-pointer transition-colors border ${
                  activeCategory === tab.id
                    ? "bg-neutral-950 text-white border-neutral-950"
                    : "bg-white text-neutral-700 border-neutral-300 hover:border-neutral-950 hover:text-neutral-950"
                }`}
              >
                {tab.label}
              </button>
            ))}

            {isOperatorRole(user?.role) && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setEditingPromoCard(null);
                    setPromoEditorOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-none border border-neutral-900 bg-white hover:bg-neutral-950 hover:text-white text-[11px] font-extrabold uppercase tracking-[0.12em] text-neutral-950 cursor-pointer shrink-0 transition-colors"
                  title="Create a new LKR promo card"
                >
                  <FiPlus className="text-xs" />
                  <span>NEW PROMO</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCardColorModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-none border border-neutral-900 bg-white hover:bg-neutral-950 hover:text-white text-[11px] font-extrabold uppercase tracking-[0.12em] text-neutral-950 cursor-pointer shrink-0 transition-colors"
                  title="Customize product card and badge colors"
                >
                  <FiSliders className="text-xs" />
                  <span>CARD COLORS</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* 6 PRODUCT CARDS IN A ROW ON PC & DESKTOP VIEWS */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 sm:gap-5 xl:gap-6">
          {filteredDeals.slice(0, 18).map((item) => (
            <ShowroomProductCard
              key={item.id}
              product={item}
              isDeal={true}
              isSpecial={true}
              size="compact"
            />
          ))}
        </div>
      </section>

      {/* Admin Card Color Customizer Modal */}
      {isOperatorRole(user?.role) && (
        <>
          <ProductCardColorModal
            open={cardColorModalOpen}
            onClose={() => setCardColorModalOpen(false)}
          />
          <PromoCardSetupModal
            key={editingPromoCard?.id || "deals-new-promo"}
            open={promoEditorOpen}
            editingCard={editingPromoCard}
            onClose={() => {
              setPromoEditorOpen(false);
              setEditingPromoCard(null);
            }}
            onSaved={() => {
              void refreshPromoCards();
            }}
          />
        </>
      )}
    </div>
  );
}
