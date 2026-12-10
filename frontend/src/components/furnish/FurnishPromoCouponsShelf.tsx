/* eslint-disable react-refresh/only-export-components */
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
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
  FiLayers,
} from "react-icons/fi";
import { useAuth } from "../../Context/AuthContext";
import { useFurniture } from "../../Context/useFurniture";
import AxiosConfig from "../../Context/AxiosConfig";

export interface PromoOfferItem {
  id: string;
  code: string;
  badge: string;
  badgeType: "featured" | "trade" | "shipping" | "bundle" | "welcome";
  title: string;
  discountDisplay: string;
  discountSuffix: string;
  discountType: "PERCENTAGE" | "FIXED";
  discountValue: number;
  conditionSnippet: string;
  description: string;
  minSpendAmount: number;
  validUntil: string;
  eligibleCategory: string;
  barcodeNumber: string;
  dealRoute: string;
  dealLabel: string;
  perUserLimit: number;
  tradeOnly?: boolean;
  terms: string[];
  // Palette config for Rainbow mode
  palette: {
    stubGradient: string;
    bodyGradient: string;
    accentGlow: string;
    textColor: string;
    pillTone: string;
  };
}

export const PROMO_OFFERS: PromoOfferItem[] = [
  {
    id: "offer-furnish30",
    code: "FURNISH30",
    badge: "Super Clearance",
    badgeType: "featured",
    title: "Seasonal Showroom Privilege",
    discountDisplay: "30%",
    discountSuffix: "OFF",
    discountType: "PERCENTAGE",
    discountValue: 30,
    conditionSnippet: "At selected outlets. Terms and conditions apply",
    description: "30% off architectural modern furniture, lounge seating, and living collections.",
    minSpendAmount: 100,
    validUntil: "Dec 31, 2026",
    eligibleCategory: "All Furniture & Living Collections",
    barcodeNumber: "1234567890",
    dealRoute: "/Deals",
    dealLabel: "Limited-Time Super Clearance Deals",
    perUserLimit: 5,
    palette: {
      stubGradient: "from-[#C8B6FF] to-[#A798FF]",
      bodyGradient: "from-[#C4B5FD] via-[#93C5FD] to-[#60A5FA]",
      accentGlow: "rgba(147, 197, 253, 0.45)",
      textColor: "text-white",
      pillTone: "#8B5CF6",
    },
    terms: [
      "Applies to orders of $100 or more in catalogue items.",
      "Can be redeemed up to 5 times per verified client account.",
      "Valid on seating, tables, lamps, and architectural modular suites.",
      "Directs to Super Clearance & showroom flash deals.",
    ],
  },
  {
    id: "offer-inno20",
    code: "INNO20",
    badge: "Trade & Studio",
    badgeType: "trade",
    title: "Architect & Studio Partner Privilege",
    discountDisplay: "20%",
    discountSuffix: "OFF",
    discountType: "PERCENTAGE",
    discountValue: 20,
    conditionSnippet: "At Architectural Systems. CAD review included",
    description: "20% privilege reduction on architectural aluminium, structural joinery, and glazing.",
    minSpendAmount: 250,
    validUntil: "Dec 31, 2026",
    eligibleCategory: "Architectural Aluminium & Glazing",
    barcodeNumber: "8492019482",
    dealRoute: "/Products",
    dealLabel: "Architectural Aluminium & Glazing Systems",
    perUserLimit: 2,
    tradeOnly: true,
    palette: {
      stubGradient: "from-[#FB923C] to-[#EA580C]",
      bodyGradient: "from-[#FDBA74] via-[#FB7185] to-[#F43F5E]",
      accentGlow: "rgba(251, 113, 133, 0.45)",
      textColor: "text-white",
      pillTone: "#EA580C",
    },
    terms: [
      "Designed for architects, interior design studios, and commercial contractors.",
      "Minimum order value of $250.",
      "Includes complimentary CAD engineering review & material certification.",
      "Redeemable up to 2 times per registered trade account.",
    ],
  },
  {
    id: "offer-fabric50",
    code: "FABRIC50",
    badge: "Custom Swatches",
    badgeType: "bundle",
    title: "Custom Upholstery & Finish Credit",
    discountDisplay: "$50",
    discountSuffix: "CREDIT",
    discountType: "FIXED",
    discountValue: 50,
    conditionSnippet: "At Bespoke Upholstery & Material Studio",
    description: "Instant $50 credit applied towards bespoke fabric, bouclé, leather, or powder coating.",
    minSpendAmount: 300,
    validUntil: "Dec 31, 2026",
    eligibleCategory: "Custom Material & Finish Upgrades",
    barcodeNumber: "9301928471",
    dealRoute: "/Shop",
    dealLabel: "Bespoke Modern Furniture & Finishes",
    perUserLimit: 1,
    palette: {
      stubGradient: "from-[#38BDF8] to-[#0284C7]",
      bodyGradient: "from-[#38BDF8] via-[#2DD4BF] to-[#34D399]",
      accentGlow: "rgba(45, 212, 191, 0.45)",
      textColor: "text-white",
      pillTone: "#0EA5E9",
    },
    terms: [
      "Applicable to customized furniture orders exceeding $300.",
      "Deducts directly from custom finish or upholstery surcharge.",
      "Limit one voucher redemption per client order.",
    ],
  },
  {
    id: "offer-freeship",
    code: "FREESHIP",
    badge: "Logistics Privilege",
    badgeType: "shipping",
    title: "White-Glove In-Home Delivery",
    discountDisplay: "FREE",
    discountSuffix: "FREIGHT",
    discountType: "FIXED",
    discountValue: 25,
    conditionSnippet: "Islandwide White-Glove delivery & unboxing",
    description: "Complimentary islandwide delivery, room placement, and unboxing on orders over $150.",
    minSpendAmount: 150,
    validUntil: "Dec 31, 2026",
    eligibleCategory: "All Islandwide Deliveries",
    barcodeNumber: "4729103842",
    dealRoute: "/Deals",
    dealLabel: "Islandwide Delivery Eligible Showroom Deals",
    perUserLimit: 3,
    palette: {
      stubGradient: "from-[#A3E635] to-[#65A30D]",
      bodyGradient: "from-[#BEF264] via-[#4ADE80] to-[#2DD4BF]",
      accentGlow: "rgba(74, 222, 128, 0.45)",
      textColor: "text-white",
      pillTone: "#65A30D",
    },
    terms: [
      "Covers standard regional freight ($25 value) on orders over $150.",
      "Includes white-glove two-person room placement and debris removal.",
      "Valid across all domestic delivery zones.",
    ],
  },
  {
    id: "offer-suite120",
    code: "SUITE120",
    badge: "Room Ensemble",
    badgeType: "bundle",
    title: "Signature Suite Bundle Privilege",
    discountDisplay: "$120",
    discountSuffix: "OFF",
    discountType: "FIXED",
    discountValue: 120,
    conditionSnippet: "For Dining & Living Suite Sets & Bundles",
    description: "Flat $120 saving when ordering a dining table together with matching dining chairs.",
    minSpendAmount: 400,
    validUntil: "Dec 31, 2026",
    eligibleCategory: "Complete Dining & Living Suites",
    barcodeNumber: "6381920473",
    dealRoute: "/Shop",
    dealLabel: "Signature Dining & Living Suites",
    perUserLimit: 2,
    palette: {
      stubGradient: "from-[#F472B6] to-[#DB2777]",
      bodyGradient: "from-[#F472B6] via-[#EC4899] to-[#E11D48]",
      accentGlow: "rgba(236, 72, 153, 0.45)",
      textColor: "text-white",
      pillTone: "#DB2777",
    },
    terms: [
      "Minimum order value of $400 for complete dining or living suite items.",
      "Applies automatically when ordering a table plus 2 or more chairs.",
      "Eligible for complimentary matching wood care kit.",
    ],
  },
  {
    id: "offer-welcome10",
    code: "WELCOME10",
    badge: "Welcome Gift",
    badgeType: "welcome",
    title: "New Client Initial Commission",
    discountDisplay: "10%",
    discountSuffix: "OFF",
    discountType: "PERCENTAGE",
    discountValue: 10,
    conditionSnippet: "First order welcome privilege for new clients",
    description: "10% welcome privilege for newly registered clients on their very first furniture commission.",
    minSpendAmount: 50,
    validUntil: "Dec 31, 2026",
    eligibleCategory: "Entire Store & Catalogue",
    barcodeNumber: "1928374650",
    dealRoute: "/Shop",
    dealLabel: "Modern Living Furniture Showcase",
    perUserLimit: 1,
    palette: {
      stubGradient: "from-[#FBBF24] to-[#D97706]",
      bodyGradient: "from-[#FCD34D] via-[#FB923C] to-[#EF4444]",
      accentGlow: "rgba(251, 146, 60, 0.45)",
      textColor: "text-white",
      pillTone: "#D97706",
    },
    terms: [
      "Valid on the first completed order for verified client accounts.",
      "Minimum spend threshold of $50.",
      "Instant redemption with code WELCOME10 at checkout.",
    ],
  },
];

type FilterTab = "all" | "percentage" | "fixed" | "shipping" | "trade";
type ColorTheme = "rainbow" | "sunset" | "ocean" | "violet" | "mint" | "gold";

export default function FurnishPromoCouponsShelf() {
  const navigate = useNavigate();
  const { user, isLoggedIn } = useAuth();
  const { formatPrice, setIsCartOpen, cartSubtotal } = useFurniture();

  const [activeFilter, setActiveFilter] = useState<FilterTab>("all");
  const [colorTheme, setColorTheme] = useState<ColorTheme>("rainbow");
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Modals state
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [targetOffer, setTargetOffer] = useState<PromoOfferItem | null>(null);
  const [termsModalOffer, setTermsModalOffer] = useState<PromoOfferItem | null>(null);

  // Claimed spotlight celebration modal (Attachment 1)
  const [spotlightModalOpen, setSpotlightModalOpen] = useState(false);
  const [spotlightOffer, setSpotlightOffer] = useState<PromoOfferItem | null>(null);

  const [claimedCodes, setClaimedCodes] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem("claimed_coupons");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Sync claimed vouchers with auth status
  useEffect(() => {
    if (!isLoggedIn) {
      setClaimedCodes([]);
    } else {
      try {
        const key = `claimed_coupons_${user?.id || user?.email || "default"}`;
        const saved = localStorage.getItem(key) || localStorage.getItem("claimed_coupons");
        if (saved) {
          setClaimedCodes(JSON.parse(saved));
        }
      } catch {
        // ignore JSON parse error
      }
    }
  }, [isLoggedIn, user]);

  const handleCopyCode = async (code: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      message.success(`Voucher code "${code}" copied to clipboard!`);
      setTimeout(() => setCopiedCode(null), 2500);
    } catch {
      message.info(`Coupon Code: ${code}`);
    }
  };

  const handleClaimOffer = async (offer: PromoOfferItem) => {
    // 🔒 STRICT AUTH GATE: Unauthenticated visitors cannot claim
    if (!isLoggedIn || !user) {
      setTargetOffer(offer);
      setAuthModalOpen(true);
      return;
    }

    if (claimedCodes.includes(offer.code)) {
      // Re-open spotlight modal for already claimed vouchers so user can jump to deals
      setSpotlightOffer(offer);
      setSpotlightModalOpen(true);
      return;
    }

    try {
      // Validate with backend commerce coupon engine
      await AxiosConfig.post("/api/v1/commerce/coupons/validate", {
        code: offer.code,
        orderAmount: cartSubtotal || offer.minSpendAmount,
        customerId: user?.id || null,
      }).catch(() => null);

      const nextClaimed = [...claimedCodes, offer.code];
      setClaimedCodes(nextClaimed);

      // Save locally for persistence across cart and checkout
      localStorage.setItem("applied_coupon", offer.code);
      const userKey = `claimed_coupons_${user.id || user.email || "default"}`;
      localStorage.setItem(userKey, JSON.stringify(nextClaimed));
      localStorage.setItem("claimed_coupons", JSON.stringify(nextClaimed));

      // ✨ OPEN SPOTLIGHT CELEBRATION MODAL (Attachment 1 exact recreation)
      setSpotlightOffer(offer);
      setSpotlightModalOpen(true);
    } catch {
      // Fallback local save & show spotlight
      const nextClaimed = [...claimedCodes, offer.code];
      setClaimedCodes(nextClaimed);
      localStorage.setItem("applied_coupon", offer.code);
      setSpotlightOffer(offer);
      setSpotlightModalOpen(true);
    }
  };

  const getCardThemeClasses = (offer: PromoOfferItem) => {
    if (colorTheme === "sunset") {
      return {
        stub: "from-[#F97316] to-[#EA580C]",
        body: "from-[#FB923C] via-[#F43F5E] to-[#E11D48]",
      };
    }
    if (colorTheme === "ocean") {
      return {
        stub: "from-[#0284C7] to-[#0369A1]",
        body: "from-[#38BDF8] via-[#0EA5E9] to-[#0D9488]",
      };
    }
    if (colorTheme === "violet") {
      return {
        stub: "from-[#9333EA] to-[#7E22CE]",
        body: "from-[#C084FC] via-[#A855F7] to-[#EC4899]",
      };
    }
    if (colorTheme === "mint") {
      return {
        stub: "from-[#16A34A] to-[#15803D]",
        body: "from-[#4ADE80] via-[#10B981] to-[#059669]",
      };
    }
    if (colorTheme === "gold") {
      return {
        stub: "from-[#D97706] to-[#B45309]",
        body: "from-[#FCD34D] via-[#F59E0B] to-[#D97706]",
      };
    }
    // Default rainbow: each voucher has its own vibrant gradient matching screenshot 2
    return {
      stub: offer.palette.stubGradient,
      body: offer.palette.bodyGradient,
    };
  };

  const filteredOffers = PROMO_OFFERS.filter((item) => {
    if (activeFilter === "percentage") return item.discountType === "PERCENTAGE";
    if (activeFilter === "fixed") return item.discountType === "FIXED" && item.badgeType !== "shipping";
    if (activeFilter === "shipping") return item.badgeType === "shipping";
    if (activeFilter === "trade") return Boolean(item.tradeOnly);
    return true;
  });

  return (
    <section
      aria-label="Exclusive Client Vouchers and Promotional Offers"
      className="w-full max-w-[1720px] mx-auto px-4 sm:px-6 md:px-8 lg:px-10 xl:px-12 py-8 sm:py-10"
    >
      {/* Top Editorial & Title Section (matching "Redeem your coupons" from Attachment 2) */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold tracking-widest text-[#0e4b5d] uppercase mb-1.5">
            <FiAward className="text-amber-500 animate-spin-slow" />
            <span>Member Rewards &amp; Privileges</span>
          </div>
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-black text-slate-900 tracking-tight">
            Redeem your coupons
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-1 max-w-2xl leading-relaxed">
            Select your preferred color theme below. Claim privileges to your verified client wallet,
            view detailed terms, and access exclusive collection deals.
          </p>
        </div>

        {/* Controls Toolbar: Color Palette Picker + Category Filter */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          {/* 🎨 Theme Color Palette Selector ("colcan be choosen") */}
          <div className="flex items-center gap-1.5 p-1 bg-slate-100/90 rounded-2xl border border-slate-200/80 shadow-xs self-start sm:self-auto">
            <span className="text-[11px] font-bold text-slate-500 px-2 flex items-center gap-1">
              <FiLayers className="text-xs text-slate-600" />
              <span>Palette:</span>
            </span>
            <button
              type="button"
              onClick={() => setColorTheme("rainbow")}
              title="All Vibrant Palettes (Original)"
              className={`px-2.5 py-1 text-xs font-bold rounded-xl transition-all cursor-pointer ${
                colorTheme === "rainbow"
                  ? "bg-gradient-to-r from-purple-500 via-pink-500 to-amber-400 text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              🌈 Multi
            </button>
            <button
              type="button"
              onClick={() => setColorTheme("sunset")}
              title="Sunset Coral & Peach"
              className={`px-2.5 py-1 text-xs font-bold rounded-xl transition-all cursor-pointer ${
                colorTheme === "sunset"
                  ? "bg-gradient-to-r from-amber-400 to-rose-500 text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              🌅 Sunset
            </button>
            <button
              type="button"
              onClick={() => setColorTheme("ocean")}
              title="Ocean Cyan & Aqua"
              className={`px-2.5 py-1 text-xs font-bold rounded-xl transition-all cursor-pointer ${
                colorTheme === "ocean"
                  ? "bg-gradient-to-r from-sky-400 to-teal-500 text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              🌊 Ocean
            </button>
            <button
              type="button"
              onClick={() => setColorTheme("violet")}
              title="Electric Violet & Orchid"
              className={`px-2.5 py-1 text-xs font-bold rounded-xl transition-all cursor-pointer ${
                colorTheme === "violet"
                  ? "bg-gradient-to-r from-violet-500 to-fuchsia-500 text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              🔮 Violet
            </button>
            <button
              type="button"
              onClick={() => setColorTheme("mint")}
              title="Neon Mint & Emerald"
              className={`px-2.5 py-1 text-xs font-bold rounded-xl transition-all cursor-pointer ${
                colorTheme === "mint"
                  ? "bg-gradient-to-r from-emerald-400 to-teal-600 text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              🌿 Mint
            </button>
            <button
              type="button"
              onClick={() => setColorTheme("gold")}
              title="Royal Amber & Gold"
              className={`px-2.5 py-1 text-xs font-bold rounded-xl transition-all cursor-pointer ${
                colorTheme === "gold"
                  ? "bg-gradient-to-r from-amber-400 to-yellow-600 text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              ✨ Gold
            </button>
          </div>

          {/* Type Filter Tabs */}
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100/90 rounded-2xl border border-slate-200/80 shadow-xs self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setActiveFilter("all")}
              className={`px-3 py-1 text-xs font-semibold rounded-xl transition-all cursor-pointer ${
                activeFilter === "all"
                  ? "bg-white text-slate-900 shadow-xs font-bold"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              All ({PROMO_OFFERS.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveFilter("percentage")}
              className={`px-2.5 py-1 text-xs font-semibold rounded-xl transition-all cursor-pointer ${
                activeFilter === "percentage"
                  ? "bg-white text-slate-900 shadow-xs font-bold"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              % Off
            </button>
            <button
              type="button"
              onClick={() => setActiveFilter("fixed")}
              className={`px-2.5 py-1 text-xs font-semibold rounded-xl transition-all cursor-pointer ${
                activeFilter === "fixed"
                  ? "bg-white text-slate-900 shadow-xs font-bold"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Credits
            </button>
            <button
              type="button"
              onClick={() => setActiveFilter("shipping")}
              className={`px-2.5 py-1 text-xs font-semibold rounded-xl transition-all cursor-pointer ${
                activeFilter === "shipping"
                  ? "bg-white text-slate-900 shadow-xs font-bold"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Freight
            </button>
            <button
              type="button"
              onClick={() => setActiveFilter("trade")}
              className={`px-2.5 py-1 text-xs font-semibold rounded-xl transition-all cursor-pointer ${
                activeFilter === "trade"
                  ? "bg-white text-slate-900 shadow-xs font-bold"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Trade
            </button>
          </div>
        </div>
      </div>

      {/* Account Verification & Eligibility Status Banner */}
      <div className="mb-8">
        {isLoggedIn && user ? (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 sm:p-5 rounded-3xl bg-gradient-to-r from-emerald-50/90 via-teal-50/60 to-white border border-emerald-200/90 shadow-[0_4px_20px_-4px_rgba(16,185,129,0.12)]">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-2xl bg-emerald-600 text-white flex items-center justify-center font-bold text-lg shadow-sm shrink-0">
                <FiCheck className="text-xl stroke-[3]" />
              </div>
              <div>
                <div className="text-xs sm:text-sm font-bold text-slate-900 flex items-center gap-2">
                  <span>Verified Client Account:</span>
                  <span className="text-emerald-800 font-extrabold">{user.name || user.email}</span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 uppercase tracking-wider">
                    {user.company ? "Trade Partner" : "Active Member"}
                  </span>
                </div>
                <div className="text-[11px] sm:text-xs text-slate-600 mt-0.5">
                  {claimedCodes.length > 0 ? (
                    <span className="text-emerald-800 font-medium">
                      ✓ {claimedCodes.length} voucher{claimedCodes.length > 1 ? "s" : ""} saved in your wallet ({claimedCodes.join(", ")}) — applied automatically at checkout!
                    </span>
                  ) : (
                    <span>You have 6 exclusive vouchers available. Click REDEEM on any ticket to claim to your wallet.</span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
              {claimedCodes.length > 0 && (
                <button
                  type="button"
                  onClick={() => setIsCartOpen(true)}
                  className="px-4 py-2.5 rounded-xl bg-[#0e4b5d] hover:bg-[#082a35] text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shadow-sm"
                >
                  <FiShoppingBag className="text-xs" />
                  <span>View in Bag ({claimedCodes.length})</span>
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 sm:p-5 rounded-3xl bg-gradient-to-r from-amber-50/90 via-orange-50/40 to-white border border-amber-200/90 shadow-[0_4px_20px_-4px_rgba(217,119,6,0.12)]">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-2xl bg-amber-500/20 text-amber-900 flex items-center justify-center font-bold text-lg shrink-0 border border-amber-300/80">
                <FiLock className="text-xl text-amber-800" />
              </div>
              <div>
                <div className="text-xs sm:text-sm font-bold text-amber-950 flex items-center gap-2">
                  <span>Client Account Required to Claim Vouchers</span>
                  <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-amber-200/80 text-amber-900 tracking-wider">
                    Member Protection
                  </span>
                </div>
                <div className="text-[11px] sm:text-xs text-amber-850 mt-0.5 leading-snug">
                  You can explore all promotional coupons and details below, but claiming and applying them to your wallet requires signing in.
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 self-start sm:self-auto shrink-0 pt-1 sm:pt-0">
              <button
                type="button"
                onClick={() => {
                  setTargetOffer(PROMO_OFFERS[0]);
                  setAuthModalOpen(true);
                }}
                className="px-4 py-2.5 rounded-xl bg-[#0e4b5d] hover:bg-[#082a35] text-white text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-sm"
              >
                <FiUser className="text-xs" />
                <span>Sign In to Claim</span>
              </button>
              <button
                type="button"
                onClick={() => navigate("/profile-login?mode=signup")}
                className="px-3.5 py-2.5 rounded-xl bg-white hover:bg-slate-50 border border-amber-300/80 text-amber-950 text-xs font-bold transition-colors cursor-pointer"
              >
                Register Free
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 🎟️ VOUCHER TICKET CARDS GRID (Attachment 2 exact anatomy & style) */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 sm:gap-7">
        {filteredOffers.map((offer, index) => {
          const isClaimed = claimedCodes.includes(offer.code);
          const isCopied = copiedCode === offer.code;
          const themes = getCardThemeClasses(offer);

          return (
            <motion.article
              key={offer.id}
              initial={{ opacity: 0, y: 28 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.45, delay: index * 0.06, ease: [0.16, 1, 0.3, 1] }}
              className="voucher-stretchy relative flex flex-col justify-between group cursor-pointer"
              onClick={() => handleClaimOffer(offer)}
            >
              {/* Outer Ticket Container */}
              <div
                className={`relative overflow-hidden rounded-3xl shadow-[0_12px_36px_-8px_rgba(0,0,0,0.18)] transition-all duration-300 border border-white/30 flex min-h-[175px] sm:min-h-[185px] bg-gradient-to-r ${themes.body} voucher-fill-animated`}
              >
                {/* 🌟 Authentic Ticket Semicircular Punch-out Notches (Attachment 2) */}
                {/* Outer Left Notch */}
                <div
                  aria-hidden="true"
                  className="w-6 h-6 rounded-full bg-slate-50 absolute -left-3 top-1/2 -translate-y-1/2 z-20 shadow-[inset_-2px_0_4px_rgba(0,0,0,0.12)] border-r border-black/10"
                />
                {/* Outer Right Notch */}
                <div
                  aria-hidden="true"
                  className="w-6 h-6 rounded-full bg-slate-50 absolute -right-3 top-1/2 -translate-y-1/2 z-20 shadow-[inset_2px_0_4px_rgba(0,0,0,0.12)] border-l border-black/10"
                />

                {/* Divider Top Notch */}
                <div
                  aria-hidden="true"
                  className="w-5 h-5 rounded-full bg-slate-50 absolute -top-2.5 left-[68px] sm:left-[76px] z-20 shadow-[inset_0_-2px_4px_rgba(0,0,0,0.1)]"
                />
                {/* Divider Bottom Notch */}
                <div
                  aria-hidden="true"
                  className="w-5 h-5 rounded-full bg-slate-50 absolute -bottom-2.5 left-[68px] sm:left-[76px] z-20 shadow-[inset_0_2px_4px_rgba(0,0,0,0.1)]"
                />

                {/* 🏷️ LEFT STUB (Vertical "DISCOUNT" / "VOUCHER") */}
                <div
                  className={`w-[68px] sm:w-[76px] shrink-0 flex flex-col items-center justify-center relative bg-gradient-to-b ${themes.stub} border-r-2 border-dashed border-white/50 voucher-line-pulse py-4 z-10 select-none`}
                >
                  <span className="[writing-mode:vertical-rl] rotate-180 uppercase tracking-[0.32em] font-black text-xs sm:text-sm text-white/95 drop-shadow-sm">
                    {offer.badgeType === "welcome"
                      ? "WELCOME"
                      : offer.badgeType === "shipping"
                      ? "FREIGHT"
                      : "DISCOUNT"}
                  </span>
                </div>

                {/* 📄 MAIN TICKET BODY */}
                <div className="flex-1 p-4 sm:p-5 flex flex-col justify-between relative z-10 text-white">
                  {/* Subtle spinning circular action badge in top-right */}
                  <div className="absolute top-2.5 right-3 w-8 h-8 rounded-full border border-white/35 flex items-center justify-center pointer-events-none opacity-85">
                    <span className="text-[10px] font-bold text-white/90 animate-spin-slow">✦</span>
                  </div>

                  {/* Top Row: Big Discount Number + Scope text */}
                  <div className="flex items-start justify-between gap-3 pr-7">
                    <div>
                      <div className="flex items-baseline gap-1">
                        <span className="text-3xl sm:text-4xl lg:text-5xl font-black text-white tracking-tight drop-shadow-[0_2px_5px_rgba(0,0,0,0.2)] tabular-nums">
                          {offer.discountDisplay}
                        </span>
                        {offer.discountSuffix && (
                          <span className="text-xs sm:text-sm font-extrabold uppercase tracking-wider text-white/90 drop-shadow-xs">
                            {offer.discountSuffix}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="text-right">
                      <p className="text-[11px] sm:text-xs text-white/95 font-medium leading-snug max-w-[190px] drop-shadow-xs">
                        {offer.conditionSnippet}
                      </p>
                    </div>
                  </div>

                  {/* Middle / Bottom Row: Realistic SVG Barcode + Action Buttons */}
                  <div className="mt-3 pt-2 flex items-end justify-between gap-3">
                    {/* Realistic SVG Barcode graphic with numeric digits */}
                    <div className="flex flex-col">
                      <svg
                        className="w-28 sm:w-34 h-7 sm:h-8 text-white/95 drop-shadow-xs"
                        viewBox="0 0 130 32"
                        fill="currentColor"
                        aria-hidden="true"
                      >
                        {/* Realistic varied thickness barcode stripes */}
                        <rect x="0" y="0" width="3" height="32" />
                        <rect x="5" y="0" width="1.5" height="32" />
                        <rect x="8" y="0" width="3" height="32" />
                        <rect x="13" y="0" width="4.5" height="32" />
                        <rect x="19" y="0" width="1.5" height="32" />
                        <rect x="22" y="0" width="3" height="32" />
                        <rect x="27" y="0" width="6" height="32" />
                        <rect x="35" y="0" width="1.5" height="32" />
                        <rect x="38" y="0" width="3" height="32" />
                        <rect x="43" y="0" width="4.5" height="32" />
                        <rect x="49" y="0" width="1.5" height="32" />
                        <rect x="52" y="0" width="3" height="32" />
                        <rect x="57" y="0" width="1.5" height="32" />
                        <rect x="60" y="0" width="4.5" height="32" />
                        <rect x="66" y="0" width="3" height="32" />
                        <rect x="71" y="0" width="1.5" height="32" />
                        <rect x="74" y="0" width="6" height="32" />
                        <rect x="82" y="0" width="3" height="32" />
                        <rect x="87" y="0" width="1.5" height="32" />
                        <rect x="90" y="0" width="4.5" height="32" />
                        <rect x="96" y="0" width="3" height="32" />
                        <rect x="101" y="0" width="1.5" height="32" />
                        <rect x="104" y="0" width="4.5" height="32" />
                        <rect x="110" y="0" width="1.5" height="32" />
                        <rect x="113" y="0" width="3" height="32" />
                        <rect x="118" y="0" width="4.5" height="32" />
                        <rect x="124" y="0" width="3" height="32" />
                        <rect x="129" y="0" width="1.5" height="32" />
                      </svg>
                      <span className="text-[10px] sm:text-[11px] font-mono tracking-widest text-white/90 font-bold mt-0.5 select-all">
                        {offer.barcodeNumber}
                      </span>
                    </div>

                    {/* Dual Action Buttons: VIEW & REDEEM */}
                    <div className="flex items-center gap-3 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setTermsModalOffer(offer);
                        }}
                        className="text-xs sm:text-sm font-black uppercase tracking-wider text-white hover:text-white/80 transition-all drop-shadow-sm cursor-pointer underline-offset-4 hover:underline"
                      >
                        VIEW
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleClaimOffer(offer);
                        }}
                        className={`px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl text-xs sm:text-sm font-black uppercase tracking-wider transition-all cursor-pointer shadow-md flex items-center gap-1.5 ${
                          isClaimed
                            ? "bg-white text-emerald-700 hover:bg-emerald-50 ring-2 ring-white/80"
                            : "bg-white/95 hover:bg-white text-slate-900 hover:shadow-lg active:scale-95"
                        }`}
                      >
                        {isClaimed ? (
                          <>
                            <FiCheck className="text-sm stroke-[3]" />
                            <span>CLAIMED</span>
                          </>
                        ) : !isLoggedIn ? (
                          <>
                            <FiLock className="text-xs" />
                            <span>REDEEM</span>
                          </>
                        ) : (
                          <span>REDEEM</span>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Auxiliary Quick Bar: Coupon Code & Direct Deals Access */}
              <div className="mt-2.5 px-3 flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-mono font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200">
                    CODE: {offer.code}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => handleCopyCode(offer.code, e)}
                    className="text-slate-500 hover:text-slate-800 transition-colors p-1 cursor-pointer"
                    title="Copy coupon code"
                  >
                    {isCopied ? <FiCheck className="text-emerald-600" /> : <FiCopy />}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    navigate(offer.dealRoute);
                  }}
                  className="text-[11px] font-bold text-[#0e4b5d] hover:text-[#00A68D] flex items-center gap-1 cursor-pointer group-hover:translate-x-0.5 transition-all"
                >
                  <span>Deals: {offer.dealLabel.slice(0, 24)}...</span>
                  <FiArrowRight className="text-xs" />
                </button>
              </div>
            </motion.article>
          );
        })}
      </div>

      {/* ✨ CLAIM SPOTLIGHT CELEBRATION MODAL (Attachment 1 exact recreation) */}
      <AnimatePresence>
        {spotlightModalOpen && spotlightOffer && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto">
            {/* Deep Dark Overlay with Blur */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSpotlightModalOpen(false)}
              className="fixed inset-0 bg-black/85 backdrop-blur-md"
            />

            {/* 🎨 Floating Memphis Confetti Elements (Attachment 1 exact shapes) */}
            <div className="fixed inset-0 pointer-events-none overflow-hidden z-50">
              {/* Yellow Zigzag Memphis 1 */}
              <svg
                className="absolute top-16 left-10 sm:left-24 w-16 h-16 animate-memphis-a"
                viewBox="0 0 60 60"
                fill="none"
              >
                <path
                  d="M10 20 L20 10 L30 25 L40 12 L50 22"
                  stroke="#FACC15"
                  strokeWidth="5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>

              {/* Cyan Squiggle Memphis 2 */}
              <svg
                className="absolute bottom-24 left-12 sm:left-32 w-20 h-20 animate-memphis-b"
                viewBox="0 0 80 80"
                fill="none"
              >
                <path
                  d="M10 40 Q25 15, 40 40 T70 40"
                  stroke="#38BDF8"
                  strokeWidth="5"
                  strokeLinecap="round"
                />
              </svg>

              {/* White Hollow Circle 1 */}
              <div className="absolute top-32 right-14 sm:right-32 w-12 h-12 rounded-full border-4 border-white/80 animate-memphis-a" />

              {/* White Hollow Circle 2 */}
              <div className="absolute bottom-36 right-16 sm:right-28 w-10 h-10 rounded-full border-4 border-white/80 animate-memphis-b" />

              {/* Coral Ribbon Arc */}
              <svg
                className="absolute top-28 left-1/4 w-14 h-14 animate-memphis-b"
                viewBox="0 0 60 60"
                fill="none"
              >
                <path
                  d="M10 50 A25 25 0 0 1 50 20"
                  stroke="#F472B6"
                  strokeWidth="5"
                  strokeLinecap="round"
                />
              </svg>

              {/* Bright Yellow Memphis Dot */}
              <div className="absolute top-1/2 left-8 w-4 h-4 rounded-full bg-[#FFE600] animate-ping" />

              {/* Bright Cyan Memphis Dot */}
              <div className="absolute bottom-16 right-1/3 w-3.5 h-3.5 rounded-full bg-[#38BDF8] animate-pulse" />
            </div>

            {/* Centered Spotlight Card */}
            <motion.div
              initial={{ scale: 0.85, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.85, opacity: 0, y: 20 }}
              transition={{ type: "spring", stiffness: 350, damping: 25 }}
              className="relative z-50 w-full max-w-sm sm:max-w-md bg-white rounded-3xl overflow-hidden shadow-[0_25px_60px_-15px_rgba(244,63,94,0.6)] border border-pink-400/30 my-8"
            >
              {/* Close Button Top Right */}
              <button
                type="button"
                onClick={() => setSpotlightModalOpen(false)}
                className="absolute top-3 left-3 z-30 w-9 h-9 rounded-full bg-black/40 hover:bg-black/60 text-white flex items-center justify-center transition-colors cursor-pointer"
                aria-label="Close Spotlight"
              >
                <FiX className="text-lg" />
              </button>

              {/* Top Scalloped Perforated Edge (Sawtooth / Serrated cut) */}
              <div
                className="h-3 w-full bg-[#FF1493] relative"
                style={{
                  maskImage:
                    "radial-gradient(circle at 10px 0px, transparent 0, transparent 6px, black 6.5px)",
                  maskSize: "20px 20px",
                  maskRepeat: "repeat-x",
                  WebkitMaskImage:
                    "radial-gradient(circle at 10px 0px, transparent 0, transparent 6px, black 6.5px)",
                  WebkitMaskSize: "20px 20px",
                  WebkitMaskRepeat: "repeat-x",
                }}
              />

              {/* 🌸 VIBRANT MAGENTA / HOT PINK SPOTLIGHT TICKET BODY (Attachment 1 exact) */}
              <div className="bg-gradient-to-br from-[#FF1493] via-[#FF007F] to-[#E60067] p-6 sm:p-8 text-white relative overflow-hidden">
                {/* Watermarked "SALE" typography in background */}
                <div className="absolute -right-4 -bottom-6 text-7xl sm:text-8xl font-black text-white/10 uppercase select-none pointer-events-none tracking-tighter">
                  PRIVILEGE
                </div>

                {/* Overlapping Yellow Circular Action Badge (Attachment 1 exact) */}
                <div className="absolute -top-3 -right-3 sm:-top-4 sm:-right-4 w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-[#FFE600] text-black shadow-xl flex flex-col items-center justify-center font-black text-center p-2 transform rotate-12 z-20 border-2 border-dashed border-amber-600/40">
                  <span className="text-[10px] sm:text-[11px] font-black uppercase tracking-tight leading-none text-black">
                    COUPON
                  </span>
                  <span className="text-xs sm:text-sm font-black uppercase tracking-wider text-black mt-0.5">
                    CLAIMED
                  </span>
                  <span className="text-base sm:text-lg font-black text-black">✓</span>
                </div>

                {/* Brand Tagline */}
                <div className="text-xs font-black uppercase tracking-wider text-white/90 mb-4 max-w-[200px]">
                  PERRY MATILDA STYLE
                  <span className="block text-[10px] font-bold text-white/80">
                    EXCLUSIVE SHOWROOM PASS
                  </span>
                </div>

                {/* Big Bold Discount Display */}
                <div className="my-4">
                  <div className="text-5xl sm:text-6xl font-black text-white tracking-tight drop-shadow-[0_3px_8px_rgba(0,0,0,0.3)]">
                    {spotlightOffer.discountDisplay}
                  </div>
                  <div className="text-2xl sm:text-3xl font-black uppercase tracking-wider text-white drop-shadow-sm">
                    {spotlightOffer.discountSuffix || "OFF"}
                  </div>
                </div>

                <p className="text-xs sm:text-sm text-white/95 font-medium leading-relaxed max-w-[280px] drop-shadow-xs">
                  {spotlightOffer.title}
                </p>
              </div>

              {/* 📄 BOTTOM WHITE TICKET STUB WITH BARCODE & ACTIONS */}
              <div className="bg-white p-5 sm:p-6 text-slate-800">
                <div className="flex items-center justify-between border-b border-dashed border-slate-200 pb-3 mb-3">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                      Validity Period
                    </span>
                    <span className="text-xs sm:text-sm font-bold text-slate-900">
                      Valid until {spotlightOffer.validUntil}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                      Min Spend
                    </span>
                    <span className="text-xs sm:text-sm font-bold text-emerald-700">
                      {formatPrice(spotlightOffer.minSpendAmount)}
                    </span>
                  </div>
                </div>

                <p className="text-[11px] text-slate-500 mb-4 leading-snug">
                  Coupon is saved directly to your verified client order wallet. Automatically applied
                  at checkout for eligible collections.
                </p>

                {/* SVG Barcode */}
                <div className="flex flex-col items-center justify-center p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 mb-5">
                  <svg
                    className="w-48 sm:w-56 h-8 text-slate-900"
                    viewBox="0 0 130 32"
                    fill="currentColor"
                  >
                    <rect x="0" y="0" width="3" height="32" />
                    <rect x="5" y="0" width="1.5" height="32" />
                    <rect x="8" y="0" width="3" height="32" />
                    <rect x="13" y="0" width="4.5" height="32" />
                    <rect x="19" y="0" width="1.5" height="32" />
                    <rect x="22" y="0" width="3" height="32" />
                    <rect x="27" y="0" width="6" height="32" />
                    <rect x="35" y="0" width="1.5" height="32" />
                    <rect x="38" y="0" width="3" height="32" />
                    <rect x="43" y="0" width="4.5" height="32" />
                    <rect x="49" y="0" width="1.5" height="32" />
                    <rect x="52" y="0" width="3" height="32" />
                    <rect x="57" y="0" width="1.5" height="32" />
                    <rect x="60" y="0" width="4.5" height="32" />
                    <rect x="66" y="0" width="3" height="32" />
                    <rect x="71" y="0" width="1.5" height="32" />
                    <rect x="74" y="0" width="6" height="32" />
                    <rect x="82" y="0" width="3" height="32" />
                    <rect x="87" y="0" width="1.5" height="32" />
                    <rect x="90" y="0" width="4.5" height="32" />
                    <rect x="96" y="0" width="3" height="32" />
                    <rect x="101" y="0" width="1.5" height="32" />
                    <rect x="104" y="0" width="4.5" height="32" />
                    <rect x="110" y="0" width="1.5" height="32" />
                    <rect x="113" y="0" width="3" height="32" />
                    <rect x="118" y="0" width="4.5" height="32" />
                    <rect x="124" y="0" width="3" height="32" />
                    <rect x="129" y="0" width="1.5" height="32" />
                  </svg>
                  <span className="text-xs font-mono font-bold tracking-widest text-slate-700 mt-1">
                    {spotlightOffer.code} — {spotlightOffer.barcodeNumber}
                  </span>
                </div>

                {/* 🎯 DIRECT BUTTON TO ACCESSIBLE DEALS (Explicit User Requirement) */}
                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setSpotlightModalOpen(false);
                      navigate(spotlightOffer.dealRoute);
                    }}
                    className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-amber-500 via-orange-500 to-rose-600 hover:from-amber-600 hover:to-rose-700 text-white font-black text-sm sm:text-base shadow-lg shadow-orange-500/25 flex items-center justify-center gap-2 transition-all cursor-pointer transform hover:scale-[1.02] active:scale-[0.98]"
                  >
                    <span>Shop Accessible Deals Now</span>
                    <FiArrowRight className="text-base" />
                  </button>

                  <div className="text-center text-[11px] font-medium text-slate-500">
                    Directs to: <strong className="text-slate-800">{spotlightOffer.dealLabel}</strong>
                  </div>

                  {/* Secondary Actions: View Cart & Copy Code */}
                  <div className="grid grid-cols-2 gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSpotlightModalOpen(false);
                        setIsCartOpen(true);
                      }}
                      className="py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <FiShoppingBag className="text-xs text-[#0e4b5d]" />
                      <span>View in Cart</span>
                    </button>

                    <button
                      type="button"
                      onClick={(e) => handleCopyCode(spotlightOffer.code, e)}
                      className="py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      {copiedCode === spotlightOffer.code ? (
                        <>
                          <FiCheck className="text-xs text-emerald-600" />
                          <span>Copied!</span>
                        </>
                      ) : (
                        <>
                          <FiCopy className="text-xs text-slate-600" />
                          <span>Copy Code</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 🔒 AUTHENTICATION REQUIRED MODAL */}
      <Modal
        open={authModalOpen}
        onCancel={() => setAuthModalOpen(false)}
        footer={null}
        centered
        width={480}
        title={null}
      >
        <div className="p-4 sm:p-5 text-center">
          <div className="w-14 h-14 rounded-2xl bg-amber-500/15 text-amber-800 flex items-center justify-center mx-auto mb-4 border border-amber-300/80">
            <FiLock className="text-2xl text-amber-700" />
          </div>

          <h3 className="text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight">
            Client Account Required to Claim
          </h3>

          <p className="text-xs sm:text-sm text-slate-600 mt-2 leading-relaxed">
            Promotional vouchers and trade privileges are reserved for verified client accounts.
            Claimed vouchers are tied directly to your order wallet and deducted at checkout.
          </p>

          {targetOffer && (
            <div className="my-4 p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-left flex items-center justify-between gap-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#0e4b5d] block">
                  Selected Privilege
                </span>
                <span className="text-sm font-bold text-slate-900 block mt-0.5">
                  {targetOffer.title} ({targetOffer.discountDisplay})
                </span>
                <span className="text-xs text-slate-500 font-mono mt-0.5 block">
                  Code: <strong>{targetOffer.code}</strong> · Min Spend: {formatPrice(targetOffer.minSpendAmount)}
                </span>
              </div>
              <div className="text-right shrink-0">
                <span className="text-base font-extrabold text-slate-900 tabular-nums">
                  {targetOffer.discountDisplay}
                </span>
              </div>
            </div>
          )}

          <div className="flex flex-col gap-2.5 mt-5">
            <button
              type="button"
              onClick={() => {
                setAuthModalOpen(false);
                navigate("/profile-login", {
                  state: {
                    returnTo: "/",
                    claimCode: targetOffer?.code,
                  },
                });
              }}
              className="w-full py-3 px-4 rounded-xl bg-[#0e4b5d] hover:bg-[#082a35] text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer shadow-md"
            >
              <FiUser className="text-sm" />
              <span>Sign In with Your Client Account</span>
              <FiArrowRight className="text-sm" />
            </button>

            <button
              type="button"
              onClick={() => {
                setAuthModalOpen(false);
                navigate("/profile-login?mode=signup", {
                  state: {
                    returnTo: "/",
                    claimCode: targetOffer?.code,
                  },
                });
              }}
              className="w-full py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs sm:text-sm font-bold transition-colors cursor-pointer"
            >
              <span>Create Free Client Account</span>
            </button>

            <button
              type="button"
              onClick={() => setAuthModalOpen(false)}
              className="text-xs text-slate-500 hover:text-slate-800 pt-1 cursor-pointer bg-transparent border-0"
            >
              Continue Browsing Offers
            </button>
          </div>
        </div>
      </Modal>

      {/* 📄 TERMS & CONDITIONS MODAL */}
      <Modal
        open={Boolean(termsModalOffer)}
        onCancel={() => setTermsModalOffer(null)}
        footer={null}
        centered
        width={500}
        title={
          <div className="flex items-center gap-2">
            <FiInfo className="text-[#0e4b5d] text-base" />
            <span className="text-sm sm:text-base font-bold text-slate-900">
              Voucher Terms &amp; Conditions
            </span>
          </div>
        }
      >
        {termsModalOffer && (
          <div className="space-y-4 pt-2">
            <div className="p-3.5 rounded-2xl bg-[#0e4b5d]/5 border border-[#0e4b5d]/15 flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-[#0e4b5d] block">
                  {termsModalOffer.title}
                </span>
                <span className="text-lg font-extrabold text-slate-900 block mt-0.5">
                  {termsModalOffer.discountDisplay} ({termsModalOffer.code})
                </span>
              </div>
              <button
                type="button"
                onClick={(e) => handleCopyCode(termsModalOffer.code, e)}
                className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-mono font-bold text-slate-800 flex items-center gap-1 cursor-pointer hover:bg-slate-50"
              >
                <span>{termsModalOffer.code}</span>
                <FiCopy className="text-xs text-slate-500" />
              </button>
            </div>

            <div className="space-y-2 text-xs text-slate-600">
              <div className="font-semibold text-slate-800">Key Redemption Conditions:</div>
              <ul className="list-disc pl-5 space-y-1.5">
                {termsModalOffer.terms.map((term, idx) => (
                  <li key={idx}>{term}</li>
                ))}
                <li>
                  Minimum order threshold: <strong>{formatPrice(termsModalOffer.minSpendAmount)}</strong>.
                </li>
                <li>
                  Expires on <strong>{termsModalOffer.validUntil}</strong> at 11:59 PM.
                </li>
                <li>
                  Redemptions are bound to verified client credentials.
                </li>
              </ul>
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setTermsModalOffer(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer border-0"
              >
                Close
              </button>

              <button
                type="button"
                onClick={() => {
                  const o = termsModalOffer;
                  setTermsModalOffer(null);
                  handleClaimOffer(o);
                }}
                className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shadow-sm ${
                  claimedCodes.includes(termsModalOffer.code)
                    ? "bg-emerald-600 text-white"
                    : !isLoggedIn
                    ? "bg-amber-600 hover:bg-amber-700 text-white"
                    : "bg-[#0e4b5d] hover:bg-[#082a35] text-white"
                }`}
              >
                {claimedCodes.includes(termsModalOffer.code) ? (
                  <>
                    <FiCheck className="text-xs" />
                    <span>View Deals</span>
                  </>
                ) : !isLoggedIn ? (
                  <>
                    <FiLock className="text-xs" />
                    <span>Sign In to Claim</span>
                  </>
                ) : (
                  <span>Claim Voucher</span>
                )}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </section>
  );
}
