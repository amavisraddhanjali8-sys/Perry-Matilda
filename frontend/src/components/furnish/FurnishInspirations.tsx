import { FiArrowRight, FiEye } from "react-icons/fi";
import { useNavigate } from "react-router-dom";

export default function FurnishInspirations() {
  const navigate = useNavigate();

  return (
    <section className="w-full max-w-[1720px] mx-auto px-4 sm:px-6 md:px-8 lg:px-10 xl:px-12 py-8 sm:py-14">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-center">
        {/* Left Column: Heading and Description */}
        <div className="lg:col-span-4 space-y-4">
          <span className="text-xs font-bold text-teal-800 uppercase tracking-widest">
            Visual Lookbook
          </span>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight leading-tight">
            70+ Unique Furniture Inspirations
          </h2>
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed font-normal">
            Immerse yourself in curated architectural interiors, mood boards, and bespoke residential layouts designed by leading stylists.
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={() => navigate("/shop")}
              className="px-6 py-3 rounded-full bg-[#0e4b5d] text-white text-sm font-semibold hover:bg-[#09323e] transition-all flex items-center gap-2 cursor-pointer shadow-md group"
            >
              <span>Explore More</span>
              <FiArrowRight className="text-base group-hover:translate-x-1 transition-transform" />
            </button>
          </div>
        </div>

        {/* Right Gallery Cards matching Image 1 */}
        <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
          {/* Gallery Card 1: Warm Tufted Living Room with Dream Design Tag */}
          <div className="relative rounded-xl sm:rounded-2xl overflow-hidden aspect-[4/5] sm:aspect-auto sm:h-96 group shadow-lg">
            <img
              src="/assets/furnish/furnish_interior_vignette_1796498690440.jpg"
              alt="Living room with tufted sofa and glowing lamps"
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
              referrerPolicy="no-referrer"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent pointer-events-none" />

            {/* "Dream Design" Tag Button matching Image 1 */}
            <div className="absolute bottom-5 left-5 right-5 flex items-center justify-between">
              <div className="bg-white/95 backdrop-blur-md px-4 py-2 rounded-lg sm:rounded-xl shadow-md border border-slate-100 flex items-center gap-2">
                <span className="text-xs font-bold text-slate-900">
                  Dream Design
                </span>
                <span className="text-[10px] text-teal-700 bg-teal-50 px-2 py-0.5 rounded-full font-semibold">
                  Drawing Room
                </span>
              </div>
              <button
                type="button"
                onClick={() => navigate("/shop")}
                className="w-9 h-9 rounded-full bg-white text-slate-900 flex items-center justify-center shadow-md hover:bg-[#0e4b5d] hover:text-white transition-colors cursor-pointer"
                aria-label="View room products"
              >
                <FiEye className="text-sm" />
              </button>
            </div>
          </div>

          {/* Gallery Card 2: Architectural Arched Gallery */}
          <div className="relative rounded-xl sm:rounded-2xl overflow-hidden aspect-[4/5] sm:aspect-auto sm:h-96 group shadow-lg">
            <img
              src="/assets/furnish/hero_furnish_teal_sofa_1796498688500.jpg"
              alt="Architectural gallery with luxury furniture"
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
              referrerPolicy="no-referrer"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent pointer-events-none" />

            <div className="absolute bottom-5 left-5 right-5 flex items-center justify-between">
              <div className="bg-white/95 backdrop-blur-md px-4 py-2 rounded-2xl shadow-md border border-slate-100 flex items-center gap-2">
                <span className="text-xs font-bold text-slate-900">
                  Nordic Haven
                </span>
                <span className="text-[10px] text-teal-700 bg-teal-50 px-2 py-0.5 rounded-full font-semibold">
                  Penthouse
                </span>
              </div>
              <button
                type="button"
                onClick={() => navigate("/shop")}
                className="w-9 h-9 rounded-full bg-white text-slate-900 flex items-center justify-center shadow-md hover:bg-[#0e4b5d] hover:text-white transition-colors cursor-pointer"
                aria-label="View room products"
              >
                <FiEye className="text-sm" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
