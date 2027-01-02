import { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import { FiArrowRight } from "react-icons/fi";
import { useFurniture } from "../../Context/useFurniture";
import ShowroomProductCard from "./ShowroomProductCard";
import DealsTicketBannerCarousel from "./DealsTicketBannerCarousel";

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

  // 6 items for the full 6-card row on PC and desktop
  const flashDeals = useMemo(() => {
    return products.slice(0, 6).map((item, idx) => ({
      ...item,
      discountPercent: [50, 40, 30, 45, 35, 55][idx % 6],
      soldCount: [28, 42, 19, 34, 25, 48][idx % 6],
      availableCount: [8, 12, 6, 14, 9, 5][idx % 6],
      originalPrice: Math.round(
        item.price * (1 + [0.5, 0.4, 0.3, 0.45, 0.35, 0.55][idx % 6])
      ),
      isSuperSale: true,
    }));
  }, [products]);

  return (
    <section className="w-full max-w-[1720px] mx-auto px-4 sm:px-6 md:px-8 lg:px-10 xl:px-12 py-8 sm:py-12">
      <div className="space-y-6">
        {/* Clean Editorial Header with Live Countdown */}
        <div className="flex flex-wrap items-end justify-between gap-4 pb-2">
          <h2 className="text-2xl sm:text-3xl lg:text-[32px] font-extrabold tracking-[0.04em] text-neutral-950 uppercase leading-tight m-0 text-balance">
            SUPER CLEARANCE
          </h2>

          <div className="flex flex-wrap items-center gap-4">
            {/* Countdown Clock Display */}
            <div className="flex items-center gap-1.5">
              <div className="flex items-center gap-1 font-mono text-xs font-extrabold text-white tabular-nums">
                <div className="bg-neutral-950 px-2 py-1 rounded-none">
                  {String(timeLeft.hours).padStart(2, "0")}h
                </div>
                <span className="text-neutral-400 font-bold">:</span>
                <div className="bg-neutral-950 px-2 py-1 rounded-none">
                  {String(timeLeft.minutes).padStart(2, "0")}m
                </div>
                <span className="text-neutral-400 font-bold">:</span>
                <div className="bg-[#0e4b5d] px-2 py-1 rounded-none">
                  {String(timeLeft.seconds).padStart(2, "0")}s
                </div>
              </div>
            </div>

            <Link
              to="/deals"
              className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.12em] text-neutral-800 hover:text-neutral-950 hover:underline underline-offset-4 no-underline whitespace-nowrap shrink-0"
            >
              <span>View All</span>
              <FiArrowRight className="text-xs" />
            </Link>
          </div>
        </div>

        {/* 6 PRODUCT CARDS IN A ROW ON PC & DESKTOP VIEWS */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 sm:gap-5 xl:gap-6">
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

        {/* Discount-Ticket Multi-Banner Carousel with Animated Gradient & Video */}
        <DealsTicketBannerCarousel />
      </div>
    </section>
  );
}
