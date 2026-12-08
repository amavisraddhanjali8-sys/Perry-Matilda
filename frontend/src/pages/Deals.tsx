import { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import { App as AntdApp } from "antd";
import {
  FiTag,
  FiShoppingBag,
  FiCheck,
  FiCopy,
  FiPercent,
  FiGift,
  FiZap,
  FiAward,
  FiSliders,
} from "react-icons/fi";
import { useAuth } from "../Context/AuthContext";
import { isOperatorRole } from "../../../shared/roleHelpers";
import { useFurniture } from "../Context/useFurniture";
import PageMetadata from "../components/PageMetadata";
import ShowroomProductCard from "../components/furnish/ShowroomProductCard";
import ProductCardColorModal from "../components/ProductCardColorModal";

const VOUCHER_CARDS = [
  {
    id: "v-1",
    code: "FURNISH30",
    title: "30% Showroom Privilege",
    desc: "Valid on all curated lounge chairs, sofas, and dining sets above $100.",
    discount: "30% OFF",
    minSpend: "$100",
    badge: "Most Popular",
    color: "from-teal-600 to-[#0e4b5d]",
  },
  {
    id: "v-2",
    code: "INNO20",
    title: "Architectural Studio Discount",
    desc: "20% off architectural aluminium doors, acoustic partitions, and facades.",
    discount: "20% OFF",
    minSpend: "$250",
    badge: "Trade Exclusive",
    color: "from-[#0e4b5d] to-[#082a35]",
  },
  {
    id: "v-3",
    code: "FABRIC50",
    title: "$50 Custom Upholstery Credit",
    desc: "Instant $50 rebate on custom velvet, boucle, or linen fabric choices.",
    discount: "$50 FLAT",
    minSpend: "$300",
    badge: "Custom Bespoke",
    color: "from-[#c85a32] to-[#a34421]",
  },
  {
    id: "v-4",
    code: "ZEROFEES",
    title: "Free White-Glove Installation",
    desc: "Zero handling, zero delivery, and zero room placement fee nationwide.",
    discount: "FREE SHIP",
    minSpend: "$199",
    badge: "Limited Time",
    color: "from-emerald-600 to-teal-800",
  },
];

export default function Deals() {
  const { message } = AntdApp.useApp();
  const { user } = useAuth();
  const [cardColorModalOpen, setCardColorModalOpen] = useState(false);
  const { products } = useFurniture();
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState<string>("all");

  // Live Countdown Clock (Hours : Mins : Secs)
  const [timeLeft, setTimeLeft] = useState({
    hours: 8,
    minutes: 42,
    seconds: 19,
  });

  useEffect(() => {
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev.seconds > 0) {
          return { ...prev, seconds: prev.seconds - 1 };
        } else if (prev.minutes > 0) {
          return { ...prev, minutes: 59, seconds: 59 };
        } else if (prev.hours > 0) {
          return { hours: prev.hours - 1, minutes: 59, seconds: 59 };
        }
        return { hours: 23, minutes: 59, seconds: 59 };
      });
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const handleCopyCode = (code: string) => {
    navigator.clipboard?.writeText(code);
    setCopiedCode(code);
    message.success(`Coupon code ${code} copied to clipboard!`);
    setTimeout(() => setCopiedCode(null), 2500);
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
    if (activeCategory === "all") return dealProducts;
    return dealProducts.filter((p) => p.room === activeCategory || p.category === activeCategory);
  }, [dealProducts, activeCategory]);

  return (
    <div className="w-full min-h-screen bg-[#fafbfc] text-slate-900 pb-20">
      <PageMetadata
        title="Flash Deals & Promotional Voucher Center – Innovista & Furnish"
        description="Save up to 50% on luxury modern furniture, architectural glazing, and claim instant discount vouchers."
        canonicalPath="/deals"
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

            {/* Countdown Box (Matching Image 1 & 5 & 6) */}
            <div className="pt-2 flex items-center gap-3">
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
                  ₹0 / $0 Fees
                </span>
              </div>
              <ul className="text-xs text-white/90 space-y-2 list-none p-0 m-0">
                <li className="flex items-center gap-2">
                  <FiCheck className="text-teal-300 shrink-0" />
                  <span>$0 Handling &amp; Packaging Fees</span>
                </li>
                <li className="flex items-center gap-2">
                  <FiCheck className="text-teal-300 shrink-0" />
                  <span>$0 Delivery on orders above $100</span>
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

      {/* Claimable Voucher Strip (Matching Image 3 & Image 5) */}
      <section className="max-w-6xl mx-auto px-4 sm:px-8 -mt-6 relative z-20">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {VOUCHER_CARDS.map((v) => (
            <div
              key={v.id}
              className={`rounded-2xl p-5 bg-gradient-to-br ${v.color} text-white shadow-lg space-y-3 flex flex-col justify-between`}
            >
              <div>
                <div className="flex items-center justify-between gap-1 mb-2">
                  <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-md bg-white/20">
                    {v.badge}
                  </span>
                  <span className="font-extrabold text-lg text-amber-300 tabular-nums">
                    {v.discount}
                  </span>
                </div>
                <h3 className="font-bold text-sm text-white m-0">{v.title}</h3>
                <p className="text-[11px] text-white/80 m-0 mt-1 leading-relaxed">
                  {v.desc}
                </p>
              </div>

              <div className="pt-2 border-t border-white/20 flex items-center justify-between">
                <span className="font-mono text-xs font-bold bg-black/30 px-2 py-1 rounded-md border border-white/10">
                  {v.code}
                </span>
                <button
                  type="button"
                  onClick={() => handleCopyCode(v.code)}
                  className="px-3 py-1 rounded-lg bg-white text-slate-900 hover:bg-amber-50 text-[11px] font-bold cursor-pointer transition-colors inline-flex items-center gap-1"
                >
                  {copiedCode === v.code ? <FiCheck className="text-emerald-600" /> : <FiCopy />}
                  <span>{copiedCode === v.code ? "Copied" : "Claim"}</span>
                </button>
              </div>
            </div>
          ))}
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
      <section className="max-w-[1800px] w-full mx-auto px-2 sm:px-4 lg:px-6 xl:px-8 pt-10 space-y-6">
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
              <button
                type="button"
                onClick={() => setCardColorModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-none border border-teal-300 bg-teal-50 hover:bg-teal-100 text-xs font-bold text-[#0e4b5d] cursor-pointer shrink-0"
                title="Customize product card and badge colors"
              >
                <FiSliders className="text-xs" />
                <span>Card Colors</span>
              </button>
            )}
          </div>
        </div>

        {/* 8 PRODUCT CARDS IN A ROW ON PC & DESKTOP VIEWS */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8 gap-2 sm:gap-2.5">
          {filteredDeals.slice(0, 16).map((item) => (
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
        <ProductCardColorModal
          open={cardColorModalOpen}
          onClose={() => setCardColorModalOpen(false)}
        />
      )}
    </div>
  );
}
