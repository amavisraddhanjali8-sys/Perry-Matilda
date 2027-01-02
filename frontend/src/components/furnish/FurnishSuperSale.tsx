import { useState, useEffect } from "react";
import { FiSmartphone, FiShoppingBag, FiCheck } from "react-icons/fi";
import { useFurniture } from "../../Context/useFurniture";

export default function FurnishSuperSale() {
  const { products, addToCart, open360View, formatPrice } = useFurniture();
  const [timeLeft, setTimeLeft] = useState({
    days: 5,
    hours: 14,
    minutes: 20,
    seconds: 30,
  });
  const [added, setAdded] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev.seconds > 0) return { ...prev, seconds: prev.seconds - 1 };
        if (prev.minutes > 0) return { ...prev, minutes: prev.minutes - 1, seconds: 59 };
        if (prev.hours > 0) return { ...prev, hours: prev.hours - 1, minutes: 59, seconds: 59 };
        if (prev.days > 0) return { ...prev, days: prev.days - 1, hours: 23, minutes: 59, seconds: 59 };
        return prev;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const superSaleProduct =
    products.find((p) => p.isSuperSale) || products[2];

  const handleBuyNow = () => {
    addToCart(superSaleProduct, 1);
    setAdded(true);
    setTimeout(() => setAdded(false), 2000);
  };

  return (
    <section className="w-full max-w-[1720px] mx-auto px-4 sm:px-6 md:px-8 lg:px-10 xl:px-12 py-8 sm:py-12">
      <div className="bg-[#f8f9fa] rounded-none p-6 sm:p-10 border border-neutral-200 relative overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Left Column: Countdown & Offer Details */}
          <div className="lg:col-span-5 space-y-5">
            <h2 className="text-2xl sm:text-3xl lg:text-[32px] font-extrabold tracking-[0.04em] text-neutral-950 uppercase leading-tight m-0 text-balance">
              SUPER SALE
            </h2>

            {/* Countdown Clock Display */}
            <div className="flex items-center gap-2 sm:gap-3">
              {[
                { label: "Days", val: String(timeLeft.days).padStart(2, "0") },
                { label: "Hours", val: String(timeLeft.hours).padStart(2, "0") },
                { label: "Mins", val: String(timeLeft.minutes).padStart(2, "0") },
                { label: "Secs", val: String(timeLeft.seconds).padStart(2, "0") },
              ].map((item, idx) => (
                <div key={item.label} className="flex items-center gap-2 sm:gap-3">
                  <div className="bg-white rounded-none px-3 py-2.5 sm:px-4 sm:py-3 border border-neutral-200 text-center min-w-[56px] sm:min-w-[64px]">
                    <div className="text-lg sm:text-2xl font-black text-neutral-950 tabular-nums">
                      {item.val}
                    </div>
                    <div className="text-[10px] uppercase font-bold tracking-[0.1em] text-neutral-500 mt-0.5">
                      {item.label}
                    </div>
                  </div>
                  {idx < 3 && <span className="text-lg font-bold text-neutral-400">:</span>}
                </div>
              ))}
            </div>

            {/* Pricing Callout */}
            <div className="flex items-baseline gap-3">
              <span className="text-3xl sm:text-4xl font-extrabold text-neutral-950 tabular-nums">
                {formatPrice(399)}
              </span>
              <span className="text-lg text-neutral-400 line-through tabular-nums">
                {formatPrice(549)}
              </span>
              <span className="text-xs font-bold uppercase tracking-[0.1em] text-[#0e4b5d]">
                -30%
              </span>
            </div>

            <div className="pt-1 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleBuyNow}
                className="min-h-[46px] px-8 py-3 rounded-none bg-neutral-950 text-white text-xs font-extrabold uppercase tracking-[0.16em] hover:bg-[#0e4b5d] transition-colors inline-flex items-center gap-2 cursor-pointer border border-neutral-950 hover:border-[#0e4b5d]"
              >
                {added ? (
                  <>
                    <FiCheck className="text-sm" />
                    <span>Added</span>
                  </>
                ) : (
                  <>
                    <FiShoppingBag className="text-sm" />
                    <span>Shop Now</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => open360View(superSaleProduct)}
                className="min-h-[46px] px-6 py-3 rounded-none bg-white text-neutral-950 text-xs font-extrabold uppercase tracking-[0.16em] hover:bg-neutral-950 hover:text-white border border-neutral-900 transition-colors inline-flex items-center gap-2 cursor-pointer"
              >
                <FiSmartphone className="text-sm" />
                <span>AR View</span>
              </button>
            </div>
          </div>

          {/* Center Column: Sofa Hero Preview */}
          <div className="lg:col-span-4 flex items-center justify-center">
            <div className="w-full max-w-sm rounded-none overflow-hidden bg-white p-4 border border-neutral-200 group">
              <img
                src="/assets/furnish/hero_furnish_teal_sofa_1796498688500.jpg"
                alt="Super Sale Sofa"
                className="w-full h-auto object-cover rounded-none group-hover:scale-105 transition-transform duration-500"
                referrerPolicy="no-referrer"
              />
              <div className="mt-3 text-center">
                <h4 className="text-xs font-extrabold uppercase tracking-[0.08em] text-neutral-950 m-0">
                  Aeroflex Curved Minimalist Sofa
                </h4>
              </div>
            </div>
          </div>

          {/* Right Column: Sharp Editorial AR Preview Frames */}
          <div className="lg:col-span-3 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => open360View(superSaleProduct)}
              className="w-28 sm:w-32 h-48 sm:h-56 rounded-none border border-neutral-300 bg-white overflow-hidden relative flex flex-col p-1.5 group cursor-pointer hover:border-neutral-950 transition-colors"
            >
              <img
                src="/assets/furnish/furnish_interior_vignette_1796498690440.jpg"
                alt="3D AR showroom preview"
                className="w-full h-full object-cover rounded-none group-hover:scale-105 transition-transform duration-500"
                referrerPolicy="no-referrer"
              />
              <div className="absolute inset-x-1.5 bottom-1.5 bg-neutral-950/80 text-white text-[10px] font-extrabold uppercase tracking-[0.12em] py-1.5 px-2 text-center">
                3D AR View
              </div>
            </button>

            <button
              type="button"
              onClick={() => open360View(superSaleProduct)}
              className="w-28 sm:w-32 h-48 sm:h-56 rounded-none border border-neutral-300 bg-white overflow-hidden relative flex flex-col p-1.5 group cursor-pointer hover:border-neutral-950 transition-colors"
            >
              <img
                src="/assets/furnish/furnish_cyan_lounge_chair_1796498689396.jpg"
                alt="Place in room preview"
                className="w-full h-full object-cover rounded-none group-hover:scale-105 transition-transform duration-500"
                referrerPolicy="no-referrer"
              />
              <div className="absolute inset-x-1.5 bottom-1.5 bg-neutral-950/80 text-white text-[10px] font-extrabold uppercase tracking-[0.12em] py-1.5 px-2 text-center">
                Place in Room
              </div>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
