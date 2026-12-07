import { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import { App as AntdApp } from "antd";
import {
  FiShoppingBag,
  FiStar,
  FiArrowRight,
  FiZap,
  FiTag,
} from "react-icons/fi";
import { useFurniture } from "../../Context/useFurniture";

export default function FurnishDailyDealsShelf() {
  const { message } = AntdApp.useApp();
  const { products, addToCart } = useFurniture();

  // Live ticking countdown timer
  const [timeLeft, setTimeLeft] = useState({
    hours: 6,
    minutes: 15,
    seconds: 48,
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

  const flashDeals = useMemo(() => {
    return products.slice(0, 4).map((item, idx) => ({
      ...item,
      discountPercent: [50, 40, 30, 45][idx % 4],
      soldCount: [28, 42, 19, 34][idx % 4],
      availableCount: [8, 12, 6, 14][idx % 4],
      originalPrice: Math.round(item.price * (1 + [0.5, 0.4, 0.3, 0.45][idx % 4])),
    }));
  }, [products]);

  return (
    <section className="w-full max-w-[1720px] mx-auto px-4 sm:px-6 md:px-8 lg:px-10 xl:px-12 py-8 sm:py-12">
      <div className="bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-10 shadow-sm space-y-8">
        {/* Header with Live Countdown Clock (Matching Image 1 & 5 & 6) */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-100 pb-6">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-widest text-[#0e4b5d] mb-1">
              <FiZap className="text-amber-500 fill-amber-500" />
              <span>Today's Flash Deals</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight m-0">
              Limited-Time Super Clearance
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            {/* Countdown Clock Display */}
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Ending in:
              </span>
              <div className="flex items-center gap-1 font-mono text-xs sm:text-sm font-extrabold text-white">
                <div className="bg-[#0e4b5d] px-2.5 py-1 rounded-lg shadow-xs">
                  {String(timeLeft.hours).padStart(2, "0")}h
                </div>
                <span className="text-slate-400">:</span>
                <div className="bg-[#0e4b5d] px-2.5 py-1 rounded-lg shadow-xs">
                  {String(timeLeft.minutes).padStart(2, "0")}m
                </div>
                <span className="text-slate-400">:</span>
                <div className="bg-red-500 px-2.5 py-1 rounded-lg shadow-xs animate-pulse">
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

        {/* 4-Item Deal Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {flashDeals.map((product) => {
            const totalStock = product.soldCount + product.availableCount;
            const progress = Math.round((product.soldCount / totalStock) * 100);

            return (
              <div
                key={product.id}
                className="group rounded-2xl border border-slate-100 hover:border-slate-300 bg-[#f8fafc] hover:bg-white p-4 transition-all duration-300 flex flex-col justify-between space-y-4 hover:shadow-lg"
              >
                <div className="space-y-3">
                  {/* Photo with Discount Badge */}
                  <div className="relative aspect-[4/3] rounded-xl overflow-hidden bg-white">
                    <img
                      src={product.image}
                      alt={product.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-full bg-red-500 text-white text-[11px] font-black shadow-xs">
                      {product.discountPercent}% OFF
                    </span>
                  </div>

                  <div>
                    <span className="text-[10px] font-bold text-teal-800 uppercase tracking-wider">
                      {product.category}
                    </span>
                    <h3 className="text-sm font-extrabold text-slate-900 m-0 mt-0.5 line-clamp-1">
                      {product.name}
                    </h3>
                    <div className="flex items-center gap-1 text-xs text-amber-500 mt-1">
                      <FiStar className="fill-amber-400 text-amber-400 text-[11px]" />
                      <span className="font-bold text-slate-800">{product.rating}</span>
                      <span className="text-slate-400 text-[11px]">
                        ({product.reviewsCount})
                      </span>
                    </div>
                  </div>

                  {/* Price */}
                  <div className="flex items-baseline gap-2">
                    <span className="text-lg font-black text-[#0e4b5d] tabular-nums">
                      ${product.price}
                    </span>
                    <span className="text-xs text-slate-400 line-through tabular-nums">
                      ${product.originalPrice}
                    </span>
                  </div>

                  {/* Stock Availability Bar (Matching Image 1) */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] text-slate-500">
                      <span>Available: <strong className="text-slate-800">{product.availableCount}</strong></span>
                      <span>Sold: <strong className="text-slate-800">{product.soldCount}</strong></span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-slate-200 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-teal-500 to-[#c85a32]"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    addToCart(product, product.colors[0]?.name || "Natural");
                    message.success(`Added ${product.name} to your shopping bag!`);
                  }}
                  className="w-full py-2.5 rounded-xl bg-[#0e4b5d] hover:bg-[#09323e] text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-xs"
                >
                  <FiShoppingBag />
                  <span>Quick Add to Bag</span>
                </button>
              </div>
            );
          })}
        </div>

        {/* Voucher Callout Banner (Matching Image 1 & 3) */}
        <div className="rounded-2xl bg-gradient-to-r from-[#0e4b5d] via-[#09323e] to-[#0c3c4b] text-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center text-amber-300 text-lg shrink-0">
              <FiTag />
            </div>
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-amber-300">
                Gift Special Privilege
              </div>
              <div className="text-sm font-semibold text-white">
                Apply coupon code <code className="bg-black/30 px-2 py-0.5 rounded text-amber-300 font-mono font-bold">FURNISH30</code> at checkout for 30% off your entire bag.
              </div>
            </div>
          </div>

          <Link
            to="/deals"
            className="px-5 py-2.5 rounded-xl bg-white text-[#0e4b5d] hover:bg-cyan-50 text-xs font-bold whitespace-nowrap inline-flex items-center justify-center gap-1.5 no-underline transition-colors shrink-0 shadow-sm"
          >
            <span>Claim Vouchers</span>
            <FiArrowRight />
          </Link>
        </div>
      </div>
    </section>
  );
}
