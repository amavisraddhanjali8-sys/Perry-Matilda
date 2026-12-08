import { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import { FiArrowRight, FiZap, FiTag } from "react-icons/fi";
import { useFurniture } from "../../Context/useFurniture";
import ShowroomProductCard from "./ShowroomProductCard";

export default function FurnishDailyDealsShelf() {
  const { products } = useFurniture();

  // Live ticking countdown timer
  const [timeLeft, setTimeLeft] = useState({
    hours: 6,
    minutes: 59,
    seconds: 58,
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

  // 8 items for the full 8-card row on PC and desktop
  const flashDeals = useMemo(() => {
    return products.slice(0, 8).map((item, idx) => ({
      ...item,
      discountPercent: [50, 40, 30, 45, 35, 55, 40, 50][idx % 8],
      soldCount: [28, 42, 19, 34, 25, 48, 31, 22][idx % 8],
      availableCount: [8, 12, 6, 14, 9, 5, 11, 7][idx % 8],
      originalPrice: Math.round(
        item.price * (1 + [0.5, 0.4, 0.3, 0.45, 0.35, 0.55, 0.4, 0.5][idx % 8])
      ),
      isSuperSale: true,
    }));
  }, [products]);

  return (
    <section className="w-full max-w-[1800px] mx-auto px-2 sm:px-4 lg:px-6 xl:px-8 py-6 sm:py-10">
      <div className="bg-white rounded-3xl border border-slate-200/90 p-3 sm:p-5 lg:p-6 shadow-xs space-y-6">
        {/* Header with Live Countdown Clock */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-widest text-[#0e4b5d] mb-0.5">
              <FiZap className="text-amber-500 fill-amber-500 animate-pulse" />
              <span>Live Deals &amp; Discounts</span>
            </div>
            <h2 className="text-xl sm:text-2xl md:text-3xl font-extrabold text-slate-900 tracking-tight m-0">
              Limited-Time Super Clearance
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Countdown Clock Display */}
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Ending in:
              </span>
              <div className="flex items-center gap-1 font-mono text-xs sm:text-sm font-extrabold text-white">
                <div className="bg-[#0e4b5d] px-2 py-0.5 rounded shadow-xs">
                  {String(timeLeft.hours).padStart(2, "0")}h
                </div>
                <span className="text-slate-400 font-bold">:</span>
                <div className="bg-[#0e4b5d] px-2 py-0.5 rounded shadow-xs">
                  {String(timeLeft.minutes).padStart(2, "0")}m
                </div>
                <span className="text-slate-400 font-bold">:</span>
                <div className="bg-red-500 px-2 py-0.5 rounded shadow-xs animate-pulse">
                  {String(timeLeft.seconds).padStart(2, "0")}s
                </div>
              </div>
            </div>

            <Link
              to="/deals"
              className="text-xs font-bold text-[#0e4b5d] hover:text-[#09323e] inline-flex items-center gap-1 no-underline"
            >
              <span>View All Deals</span>
              <FiArrowRight />
            </Link>
          </div>
        </div>

        {/* 8 PRODUCT CARDS IN A ROW ON PC & DESKTOP VIEWS */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8 gap-2 sm:gap-2.5">
          {flashDeals.map((product) => (
            <ShowroomProductCard
              key={`shelf-${product.id}`}
              product={product}
              isDeal={true}
              isSpecial={true}
              size="compact"
            />
          ))}
        </div>

        {/* Voucher Callout Banner */}
        <div className="rounded-xl bg-gradient-to-r from-[#0e4b5d] via-[#09323e] to-[#0c3c4b] text-white p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-white/10 flex items-center justify-center text-amber-300 text-base shrink-0">
              <FiTag />
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                Architectural &amp; Living Room Clearance
              </div>
              <div className="text-xs sm:text-sm font-semibold text-white">
                Use voucher coupon code{" "}
                <code className="bg-black/40 px-1.5 py-0.5 rounded text-amber-300 font-mono font-bold">
                  FURNISH30
                </code>{" "}
                for an instant 30% discount on all deals.
              </div>
            </div>
          </div>

          <Link
            to="/deals"
            className="px-4 py-2 rounded-lg bg-white text-[#0e4b5d] hover:bg-cyan-50 text-xs font-bold whitespace-nowrap inline-flex items-center justify-center gap-1.5 no-underline transition-colors shrink-0 shadow-xs"
          >
            <span>Explore All 40+ Deals</span>
            <FiArrowRight />
          </Link>
        </div>
      </div>
    </section>
  );
}
