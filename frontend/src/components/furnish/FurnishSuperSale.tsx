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
      <div className="bg-[#f8fafc] rounded-xl sm:rounded-2xl p-6 sm:p-10 border border-slate-200/80 shadow-md relative overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Left Column: Countdown & Offer Details */}
          <div className="lg:col-span-5 space-y-4">
            <div>
              <span className="inline-block px-3 py-1 rounded-full bg-red-100 text-red-600 text-xs font-bold uppercase tracking-wider mb-2">
                Flash Promo
              </span>
              <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
                Super Sale!
              </h2>
              <p className="text-sm sm:text-base text-slate-500 mt-1">
                Get 30% OFF Limited Time Offer on our Aeroflex modular collection.
              </p>
            </div>

            {/* Countdown Clock Display matching Image 1 (05 : 14 : 20 : 30) */}
            <div className="flex items-center gap-2 sm:gap-3 py-2">
              {[
                { label: "Days", val: String(timeLeft.days).padStart(2, "0") },
                { label: "Hours", val: String(timeLeft.hours).padStart(2, "0") },
                { label: "Mins", val: String(timeLeft.minutes).padStart(2, "0") },
                { label: "Secs", val: String(timeLeft.seconds).padStart(2, "0") },
              ].map((item, idx) => (
                <div key={item.label} className="flex items-center gap-2 sm:gap-3">
                  <div className="bg-white rounded-2xl px-3 py-2.5 sm:px-4 sm:py-3 border border-slate-200 text-center shadow-xs min-w-[56px] sm:min-w-[64px]">
                    <div className="text-lg sm:text-2xl font-black text-slate-900 tabular-nums">
                      {item.val}
                    </div>
                    <div className="text-[10px] uppercase font-bold text-slate-400 mt-0.5">
                      {item.label}
                    </div>
                  </div>
                  {idx < 3 && <span className="text-lg font-bold text-slate-400">:</span>}
                </div>
              ))}
            </div>

            {/* Pricing Callout & Action */}
            <div className="pt-2 flex items-baseline gap-3">
              <span className="text-3xl sm:text-4xl font-extrabold text-[#0e4b5d] tabular-nums">
                {formatPrice(399)}
              </span>
              <span className="text-lg text-slate-400 line-through tabular-nums">
                {formatPrice(549)}
              </span>
              <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">
                Save {formatPrice(150)}
              </span>
            </div>

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleBuyNow}
                className="px-6 py-3 rounded-full bg-[#0e4b5d] text-white text-sm font-bold hover:bg-[#09323e] transition-all flex items-center gap-2 cursor-pointer shadow-md"
              >
                {added ? (
                  <>
                    <FiCheck className="text-base" />
                    <span>Added to Cart</span>
                  </>
                ) : (
                  <>
                    <FiShoppingBag className="text-base" />
                    <span>Shop Now</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => open360View(superSaleProduct)}
                className="px-5 py-3 rounded-full bg-white text-slate-700 text-sm font-semibold hover:bg-slate-50 border border-slate-200 transition-colors flex items-center gap-2 cursor-pointer shadow-xs"
              >
                <FiSmartphone className="text-teal-700 text-base" />
                <span>AR Room Preview</span>
              </button>
            </div>
          </div>

          {/* Center Column: Sofa Hero Preview */}
          <div className="lg:col-span-4 flex items-center justify-center">
            <div className="w-full max-w-sm rounded-xl sm:rounded-2xl overflow-hidden bg-white p-4 shadow-lg border border-slate-100 group">
              <img
                src="/assets/furnish/hero_furnish_teal_sofa_1796498688500.jpg"
                alt="Super Sale Sofa"
                className="w-full h-auto object-cover rounded-lg sm:rounded-xl group-hover:scale-105 transition-transform duration-500"
                referrerPolicy="no-referrer"
              />
              <div className="mt-3 text-center">
                <h4 className="text-sm font-bold text-slate-900">
                  Aeroflex Curved Minimalist Sofa
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  Limited production batch · 18 units remaining
                </p>
              </div>
            </div>
          </div>

          {/* Right Column: AR / Mobile Phone Mockup Frames matching Image 1 */}
          <div className="lg:col-span-3 flex items-center justify-center gap-2 sm:gap-3">
            <div className="w-24 sm:w-28 h-48 sm:h-56 rounded-[22px] border-4 border-slate-800 bg-white shadow-xl overflow-hidden relative flex flex-col p-1.5 transform -rotate-3 hover:rotate-0 transition-transform">
              <div className="w-8 h-1 bg-slate-800 rounded-full mx-auto mb-1" />
              <img
                src="/assets/furnish/furnish_interior_vignette_1796498690440.jpg"
                alt="AR preview"
                className="w-full h-full object-cover rounded-xl"
                referrerPolicy="no-referrer"
              />
              <div className="absolute inset-x-2 bottom-2 bg-black/60 backdrop-blur-xs text-white text-[9px] font-bold py-1 px-1.5 rounded text-center">
                3D AR View
              </div>
            </div>

            <div className="w-24 sm:w-28 h-48 sm:h-56 rounded-[22px] border-4 border-slate-800 bg-white shadow-xl overflow-hidden relative flex flex-col p-1.5 transform rotate-3 hover:rotate-0 transition-transform">
              <div className="w-8 h-1 bg-slate-800 rounded-full mx-auto mb-1" />
              <img
                src="/assets/furnish/furnish_cyan_lounge_chair_1796498689396.jpg"
                alt="AR room view"
                className="w-full h-full object-cover rounded-xl"
                referrerPolicy="no-referrer"
              />
              <div className="absolute inset-x-2 bottom-2 bg-black/60 backdrop-blur-xs text-white text-[9px] font-bold py-1 px-1.5 rounded text-center">
                Place in Room
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
