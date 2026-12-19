import { useState, useEffect, useMemo } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { App as AntdApp } from "antd";
import {
  FiTag,
  FiShoppingBag,
  FiCheck,
  FiPercent,
  FiGift,
  FiZap,
  FiAward,
  FiSliders,
  FiLock,
  FiEdit2,
  FiPlus,
  FiTrash2,
} from "react-icons/fi";
import { useAuth } from "../Context/AuthContext";
import { isOperatorRole } from "../../../shared/roleHelpers";
import { useFurniture } from "../Context/useFurniture";
import { authFetch } from "../utils/adminPortalHelpers";
import PageMetadata from "../components/PageMetadata";
import ShowroomProductCard from "../components/furnish/ShowroomProductCard";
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
  const timeLeft = useMemo(() => {
    if (remainingMs === null) return null;
    const totalSec = Math.floor(remainingMs / 1000);
    return {
      hours: Math.floor(totalSec / 3600),
      minutes: Math.floor((totalSec % 3600) / 60),
      seconds: totalSec % 60,
    };
  }, [remainingMs]);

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

      {/* Hero Header with Live Countdown */}
      <section className="bg-gradient-to-br from-[#0c3c4b] via-[#0e4b5d] to-[#082a35] text-white py-12 px-4 sm:px-8 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="absolute -right-20 -top-20 w-80 h-80 bg-teal-400/20 rounded-full blur-3xl pointer-events-none"
        />

        <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-center relative z-10">
          <div className="lg:col-span-7 space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-amber-300 text-xs font-extrabold uppercase tracking-widest border border-white/15">
              <FiZap className="text-amber-400" />
              <span>Limited-Time Flash Event</span>
            </div>
            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight">
              Today's Super Deals &amp; Vouchers
            </h1>
            <p className="text-sm sm:text-base text-cyan-100/85 max-w-xl leading-relaxed">
              Unlock instant promotional vouchers, clearance pieces up to 50% off, and complimentary white-glove room setup.
            </p>

            {/* Countdown Box (uses real campaign end date; never restarts when expired) */}
            <div className="pt-2 flex items-center gap-3 flex-wrap">
              {activeCampaign && (
                <span className="text-xs font-bold bg-teal-500/20 text-teal-200 px-3 py-1 rounded-full border border-teal-400/30">
                  Campaign: {activeCampaign.name}
                </span>
              )}
              {offerExpired ? (
                <span className="text-xs font-bold text-rose-200 bg-rose-950/60 px-3 py-1.5 rounded-xl border border-rose-400/30">
                  This offer has ended
                </span>
              ) : timeLeft ? (
                <>
                  <span className="text-xs font-bold text-white/80 uppercase tracking-wider">
                    Offers End In:
                  </span>
                  <div className="flex items-center gap-1.5 font-mono text-sm sm:text-base font-extrabold text-white">
                    <div className="bg-black/40 backdrop-blur-md px-3 py-1.5 rounded-xl border border-white/15">
                      {String(timeLeft.hours).padStart(2, "0")}h
                    </div>
                    <span>:</span>
                    <div className="bg-black/40 backdrop-blur-md px-3 py-1.5 rounded-xl border border-white/15">
                      {String(timeLeft.minutes).padStart(2, "0")}m
                    </div>
                    <span>:</span>
                    <div className="bg-black/40 backdrop-blur-md px-3 py-1.5 rounded-xl border border-white/15 text-amber-300">
                      {String(timeLeft.seconds).padStart(2, "0")}s
                    </div>
                  </div>
                </>
              ) : (
                <span className="text-xs font-bold text-teal-200">
                  Showing currently active promotions
                </span>
              )}
            </div>
          </div>

          {/* Quick Perk Box (Matching Image 3 Zepto style) */}
          <div className="lg:col-span-5">
            <div className="bg-white/10 backdrop-blur-md border border-white/20 rounded-3xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-amber-300">
                  Everyday Lowest Price Guarantee
                </span>
                <span className="text-xs font-extrabold bg-emerald-500/20 text-emerald-300 px-2.5 py-1 rounded-full border border-emerald-400/30">
                  LKR 0 Extra Fees
                </span>
              </div>
              <ul className="text-xs text-white/90 space-y-2 list-none p-0 m-0">
                <li className="flex items-center gap-2">
                  <FiCheck className="text-teal-300 shrink-0" />
                  <span>LKR 0 Handling &amp; Packaging Fees</span>
                </li>
                <li className="flex items-center gap-2">
                  <FiCheck className="text-teal-300 shrink-0" />
                  <span>LKR 0 Delivery on orders above LKR 45,000</span>
                </li>
                <li className="flex items-center gap-2">
                  <FiCheck className="text-teal-300 shrink-0" />
                  <span>10-Year Structural Fabrication Warranty</span>
                </li>
              </ul>
              <div className="pt-2">
                <Link
                  to="/shop"
                  className="w-full py-2.5 rounded-xl bg-white text-[#0e4b5d] hover:bg-cyan-50 font-bold text-xs flex items-center justify-center gap-2 no-underline transition-colors shadow-sm"
                >
                  <FiShoppingBag />
                  <span>Explore Full Catalog</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Minimized Auto & Claimable Voucher Strip */}
      <section className="max-w-6xl mx-auto px-4 sm:px-8 -mt-5 relative z-20 space-y-2.5">
        {recentClaimedBanner && (
          <div className="rounded-xl bg-emerald-600 text-white px-4 py-2.5 shadow-md flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold inline-flex items-center gap-1.5">
              <FiCheck className="stroke-[3]" />
              Voucher <strong>{recentClaimedBanner}</strong> claimed &amp; auto-linked to your Shopping Bag.
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsCartOpen(true)}
                className="px-3 py-1 rounded-lg bg-white text-emerald-900 font-bold text-[11px] cursor-pointer border-0"
              >
                Open Bag
              </button>
              <button
                type="button"
                onClick={() => navigate("/checkout")}
                className="px-3 py-1 rounded-lg bg-emerald-950/50 hover:bg-emerald-950/70 text-white font-bold text-[11px] cursor-pointer border-0"
              >
                Checkout &rarr;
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
                      className="text-[8.5px] font-extrabold uppercase px-1.5 py-0.5 rounded truncate"
                      style={{
                        backgroundColor: ticketStyle.isDarkInk ? "rgba(15,23,42,0.12)" : "rgba(255,255,255,0.22)",
                        color: ticketStyle.inkColor,
                      }}
                    >
                      {isPaused ? "Paused" : isExpired ? "Expired" : isAuto ? "Auto-Applied" : "Claimable"} · {v.badge}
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
                    className="font-bold text-[11px] m-0 truncate"
                    style={{ color: ticketStyle.inkColor, textShadow: ticketStyle.textShadow }}
                  >
                    {v.title}
                  </h3>
                  <p
                    className="text-[10px] m-0 mt-0.5 leading-snug line-clamp-2"
                    style={{ color: ticketStyle.inkMutedColor, textShadow: ticketStyle.textShadow }}
                  >
                    {v.description}
                  </p>
                </div>

                <div
                  className="pt-1.5 flex items-center justify-between gap-1.5"
                  style={{ borderTop: `1px solid ${ticketStyle.stubDividerColor}` }}
                >
                  <span className="font-mono text-[9.5px] font-bold bg-black/25 text-white px-1.5 py-0.5 rounded border border-white/15">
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
                          className="px-1.5 py-0.5 rounded bg-black/25 hover:bg-black/45 text-white text-[9.5px] font-bold cursor-pointer border-0 inline-flex items-center gap-0.5"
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
                          className={`px-1.5 py-0.5 rounded text-white text-[9.5px] font-bold cursor-pointer border-0 inline-flex items-center gap-0.5 ${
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
                        className="px-2 py-0.5 rounded bg-black/25 hover:bg-black/40 text-white text-[9.5px] font-bold cursor-pointer border-0"
                      >
                        Checkout
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleVoucherAction(v)}
                      className="px-2 py-0.5 rounded bg-white text-slate-900 hover:bg-amber-50 text-[9.5px] font-bold cursor-pointer transition-colors inline-flex items-center gap-1 border-0"
                    >
                      {isAuto ? (
                        <>
                          <FiZap className="text-emerald-600 text-[9.5px]" />
                          <span>Use in Bag</span>
                        </>
                      ) : isClaimed ? (
                        <>
                          <FiCheck className="text-emerald-600 text-[9.5px]" />
                          <span>Claimed</span>
                        </>
                      ) : !isLoggedIn ? (
                        <>
                          <FiLock className="text-[9.5px]" />
                          <span>Sign In to Claim</span>
                        </>
                      ) : (
                        <span>Claim</span>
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

      {/* Deals & Offers 6-Tile Bento Grid (Matching Image 5) */}
      <section className="max-w-6xl mx-auto px-4 sm:px-8 pt-14 space-y-6">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-[#0e4b5d]">
            Promotional Categories
          </span>
          <h2 className="text-2xl font-extrabold text-slate-900 mt-1">
            Deals &amp; Exclusive Offers
          </h2>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
          {[
            { title: "Daily Deals", subtitle: "Up to 50% Off", icon: FiZap, color: "bg-amber-500/10 text-amber-700 border-amber-200" },
            { title: "Mega Sale Event", subtitle: "Clearance 70%", icon: FiPercent, color: "bg-red-500/10 text-red-700 border-red-200" },
            { title: "Buy One Get One", subtitle: "Room Pairs", icon: FiGift, color: "bg-teal-500/10 text-teal-800 border-teal-200" },
            { title: "Coupon Center", subtitle: "4 Active Codes", icon: FiTag, color: "bg-blue-500/10 text-blue-700 border-blue-200" },
            { title: "Cashback Offers", subtitle: "5% On Trade", icon: FiAward, color: "bg-purple-500/10 text-purple-700 border-purple-200" },
            { title: "Bundle Discounts", subtitle: "Suite Savings", icon: FiShoppingBag, color: "bg-emerald-500/10 text-emerald-800 border-emerald-200" },
          ].map((tile, i) => {
            const Icon = tile.icon;
            return (
              <div
                key={i}
                className={`p-4 rounded-2xl border ${tile.color} flex flex-col justify-between space-y-2 hover:shadow-md transition-shadow cursor-pointer`}
              >
                <div className="w-9 h-9 rounded-xl bg-white shadow-xs flex items-center justify-center">
                  <Icon className="text-lg" />
                </div>
                <div>
                  <h3 className="font-bold text-xs text-slate-900 m-0">{tile.title}</h3>
                  <span className="text-[11px] font-semibold text-slate-500 block">
                    {tile.subtitle}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Flash Sale Product Shelf with Live Stock Progress Bar */}
      <section className="w-full px-4 sm:px-6 lg:px-10 xl:px-12 pt-10 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-[#0e4b5d]">
              Live Inventory
            </span>
            <h2 className="text-2xl font-extrabold text-slate-900 mt-1">
              Today's Featured Deals
            </h2>
          </div>

          {/* Category Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
            {[
              { id: "all", label: "All Deals" },
              { id: "drawing", label: "Living Room" },
              { id: "dining", label: "Dining" },
              { id: "bedroom", label: "Bedroom" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveCategory(tab.id)}
                className={`px-4 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap cursor-pointer transition-all ${
                  activeCategory === tab.id
                    ? "bg-[#0e4b5d] text-white shadow-xs"
                    : "bg-white text-slate-600 border border-slate-200 hover:text-slate-900"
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
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-none border border-teal-300 bg-teal-50 hover:bg-teal-100 text-xs font-bold text-[#0e4b5d] cursor-pointer shrink-0"
                  title="Create a new LKR promo card"
                >
                  <FiPlus className="text-xs" />
                  <span>New Promo</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCardColorModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-none border border-teal-300 bg-teal-50 hover:bg-teal-100 text-xs font-bold text-[#0e4b5d] cursor-pointer shrink-0"
                  title="Customize product card and badge colors"
                >
                  <FiSliders className="text-xs" />
                  <span>Card Colors</span>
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
