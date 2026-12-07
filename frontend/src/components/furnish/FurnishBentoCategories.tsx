import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useFurniture } from "../../Context/useFurniture";

export default function FurnishBentoCategories() {
  const navigate = useNavigate();
  const { setSelectedCategory } = useFurniture();
  const [copied, setCopied] = useState(false);

  const handleCopyCode = () => {
    navigator.clipboard?.writeText("FURNISH30");
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleCategoryClick = (cat: string) => {
    setSelectedCategory(cat);
    navigate(`/shop?category=${encodeURIComponent(cat)}`);
  };

  return (
    <section className="w-full max-w-[1720px] mx-auto px-4 sm:px-6 md:px-8 lg:px-10 xl:px-12 py-8 sm:py-12">
      <div className="flex items-center justify-between mb-6">
        <div>
          <span className="text-xs font-bold text-teal-800 uppercase tracking-widest">
            Categories &amp; Collections
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mt-1">
            Shop by Specialty Craft
          </h2>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 sm:gap-6">
        {/* Card 1: Table Showcase */}
        <div className="md:col-span-7 bg-[#f6f7f9] rounded-3xl p-6 sm:p-8 relative overflow-hidden flex flex-col justify-between group hover:shadow-lg transition-all duration-300">
          <div className="relative z-10 max-w-xs">
            <span className="inline-block text-[11px] font-bold text-slate-500 bg-white/80 px-2.5 py-1 rounded-full shadow-xs mb-3">
              1230+ Items
            </span>
            <h3 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              Table
            </h3>
            <ul className="mt-3 space-y-1 text-xs sm:text-sm text-slate-500 font-medium">
              <li>Folding table</li>
              <li>Minimalist desk</li>
              <li>Pedestal dining table</li>
              <li>Sculptural coffee table</li>
            </ul>
            <button
              type="button"
              onClick={() => handleCategoryClick("table")}
              className="mt-6 inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#0e4b5d] hover:underline cursor-pointer"
            >
              <span>View All</span>
              <span className="text-base">→</span>
            </button>
          </div>

          {/* Table Product Image with clean crop */}
          <div className="mt-4 md:mt-0 md:absolute md:right-4 md:bottom-4 md:w-3/5 max-w-[320px] lg:max-w-[400px] self-center group-hover:scale-105 transition-transform duration-500">
            <img
              src="/assets/furnish/furnish_pedestal_table_1796498689119.jpg"
              alt="Black glossy pedestal dining table"
              className="w-full h-auto object-contain drop-shadow-xl rounded-2xl"
              referrerPolicy="no-referrer"
            />
          </div>
        </div>

        {/* Card 2: Chairs Showcase */}
        <div className="md:col-span-5 bg-[#f6f7f9] rounded-3xl p-6 sm:p-8 relative overflow-hidden flex flex-col justify-between group hover:shadow-lg transition-all duration-300">
          <div className="relative z-10">
            <span className="inline-block text-[11px] font-bold text-slate-500 bg-white/80 px-2.5 py-1 rounded-full shadow-xs mb-3">
              2000+ Items
            </span>
            <h3 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              Chairs
            </h3>
            <ul className="mt-3 space-y-1 text-xs sm:text-sm text-slate-500 font-medium">
              <li>Gaming chair</li>
              <li>Ergonomic office chair</li>
              <li>Adirondack chair</li>
              <li>Lounge reading chair</li>
            </ul>
            <button
              type="button"
              onClick={() => handleCategoryClick("chair")}
              className="mt-6 inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#0e4b5d] hover:underline cursor-pointer"
            >
              <span>View All</span>
              <span className="text-base">→</span>
            </button>
          </div>

          {/* Cyan Lounge Chair Image */}
          <div className="mt-4 md:mt-0 md:absolute md:right-2 md:bottom-2 md:w-3/5 max-w-[240px] lg:max-w-[320px] self-end group-hover:scale-105 transition-transform duration-500">
            <img
              src="/assets/furnish/furnish_cyan_lounge_chair_1796498689396.jpg"
              alt="Cyan fabric lounge armchair"
              className="w-full h-auto object-contain drop-shadow-xl rounded-2xl"
              referrerPolicy="no-referrer"
            />
          </div>
        </div>

        {/* Card 3: Light Showcase */}
        <div className="md:col-span-7 bg-[#fff6ee] rounded-3xl p-6 sm:p-8 relative overflow-hidden flex flex-col justify-between group hover:shadow-lg transition-all duration-300">
          <div className="relative z-10 max-w-xs">
            <span className="inline-block text-[11px] font-bold text-amber-800 bg-white/80 px-2.5 py-1 rounded-full shadow-xs mb-3">
              875+ Items
            </span>
            <h3 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              Light
            </h3>
            <ul className="mt-3 space-y-1 text-xs sm:text-sm text-slate-600 font-medium">
              <li>Satin brass chandelier</li>
              <li>Lantern pendant</li>
              <li>Multi-light suspension</li>
              <li>Matte dome pendant</li>
            </ul>
            <button
              type="button"
              onClick={() => handleCategoryClick("lamp")}
              className="mt-6 inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-amber-900 hover:underline cursor-pointer"
            >
              <span>View All</span>
              <span className="text-base">→</span>
            </button>
          </div>

          {/* Hanging Dome Pendant Lamp */}
          <div className="mt-4 md:mt-0 md:absolute md:right-6 md:bottom-4 md:w-1/2 max-w-[230px] lg:max-w-[300px] self-center group-hover:scale-105 transition-transform duration-500">
            <img
              src="/assets/furnish/furnish_pendant_lamp_1796498689956.jpg"
              alt="Matte black dome pendant light with copper interior"
              className="w-full h-auto object-contain drop-shadow-xl rounded-2xl"
              referrerPolicy="no-referrer"
            />
          </div>
        </div>

        {/* Card 4: 30% Promo Offer Card (Matching Image 1) */}
        <div className="md:col-span-5 bg-gradient-to-br from-[#0c3c4b] to-[#082a35] rounded-3xl p-6 sm:p-8 text-white flex flex-col justify-between relative overflow-hidden shadow-xl">
          <div
            aria-hidden="true"
            className="absolute -right-8 -top-8 w-40 h-40 bg-teal-400/20 rounded-full blur-2xl pointer-events-none"
          />

          <div>
            <span className="inline-block px-3 py-1 rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/30 text-xs font-extrabold uppercase tracking-wider mb-3">
              Get Discount
            </span>
            <h3 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
              30% OFFER
            </h3>
            <p className="mt-2 text-xs sm:text-sm text-cyan-100/80 leading-relaxed">
              Unlock 30% off your first architectural showroom order with curated seasonal delivery.
            </p>
          </div>

          <div className="mt-6 pt-4 border-t border-white/10 flex items-center justify-between gap-3">
            <div className="bg-white/10 px-3 py-2 rounded-xl font-mono text-sm tracking-wider text-amber-300 font-bold border border-white/10">
              FURNISH30
            </div>
            <button
              type="button"
              onClick={handleCopyCode}
              className="py-2 px-4 rounded-xl bg-white text-slate-900 text-xs font-bold hover:bg-cyan-50 transition-colors cursor-pointer shadow-sm flex items-center gap-1.5"
            >
              <span>{copied ? "Copied!" : "Copy Code"}</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
