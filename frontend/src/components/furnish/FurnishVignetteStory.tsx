import { useState } from "react";
import { FiArrowRight, FiInstagram, FiPlus, FiCheck } from "react-icons/fi";
import { useNavigate } from "react-router-dom";
import { useFurniture } from "../../Context/useFurniture";
import { canProductDirectCheckout, getUnifiedProductById } from "../../../../shared/unifiedProductTypes";

export default function FurnishVignetteStory() {
  const navigate = useNavigate();
  const { products, designProducts, addToCart, formatPrice } = useFurniture();
  const [hotspotOpen, setHotspotOpen] = useState(false);
  const [added, setAdded] = useState(false);

  const featuredChair =
    products.find((p) => p.id === "irul-chair") || products[0];
  const unifiedChair = featuredChair
    ? getUnifiedProductById(featuredChair.id, products, designProducts)
    : null;
  const canCheckout = canProductDirectCheckout(unifiedChair);

  const handleQuickAdd = () => {
    if (!featuredChair) return;
    if (!canCheckout) {
      navigate(`/product/${featuredChair.id}`);
      return;
    }
    const ok = addToCart(featuredChair, 1);
    if (ok) {
      setAdded(true);
      setTimeout(() => setAdded(false), 1800);
    }
  };

  return (
    <section className="w-full max-w-[1720px] mx-auto px-4 sm:px-6 md:px-8 lg:px-10 xl:px-12 py-6 sm:py-10">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-stretch">
        {/* Left Curated Interior Vignette Photo with Hotspot */}
        <div className="lg:col-span-5 xl:col-span-5 relative rounded-xl sm:rounded-2xl overflow-hidden bg-slate-900 shadow-xl min-h-[340px] sm:min-h-[440px] lg:min-h-[500px] flex group">
          <img
            src="/assets/furnish/furnish_interior_vignette_1796498690440.jpg"
            alt="Warm luxury living room with curved velvet sofa and lounge seating"
            className="w-full h-full min-h-[340px] sm:min-h-[440px] lg:min-h-[500px] object-cover group-hover:scale-105 transition-transform duration-700 block"
            referrerPolicy="no-referrer"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent pointer-events-none" />

          {/* Interactive Signature Chair Hotspot */}
          {featuredChair && (
            <div className="absolute left-[34%] top-[56%] -translate-x-1/2 -translate-y-1/2 z-20">
              <button
                type="button"
                onClick={() => setHotspotOpen(!hotspotOpen)}
                className="w-9 h-9 rounded-full bg-white/90 backdrop-blur-md text-[#0e4b5d] flex items-center justify-center shadow-lg hover:scale-110 transition-transform cursor-pointer"
                aria-label={`View ${featuredChair.name} Details`}
              >
                <FiPlus
                  className={`transition-transform duration-200 ${
                    hotspotOpen ? "rotate-45" : "rotate-0"
                  }`}
                />
              </button>

              {hotspotOpen && (
                <div className="absolute left-1/2 -translate-x-1/2 bottom-full mb-3 w-52 bg-white/95 backdrop-blur-md rounded-2xl p-3 shadow-xl border border-slate-100 text-slate-900 z-30 animate-fadeIn">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-teal-700">
                    Signature Seating
                  </span>
                  <p className="text-xs font-bold text-slate-800 leading-tight mt-0.5">
                    {featuredChair.name}
                  </p>
                  <p className="text-sm font-extrabold text-[#0e4b5d] mt-1 tabular-nums">
                    {formatPrice(featuredChair.price)}
                  </p>
                  <button
                    type="button"
                    onClick={handleQuickAdd}
                    className="mt-2 w-full py-1.5 px-2 rounded-lg bg-[#0e4b5d] text-white text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer hover:bg-[#0a3542] transition-colors"
                  >
                    {added ? (
                      <>
                        <FiCheck /> Added to Bag
                      </>
                    ) : canCheckout ? (
                      `Quick Add · ${formatPrice(featuredChair.price)}`
                    ) : (
                      "Request Quote"
                    )}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Story & Ideas Card */}
        <div className="lg:col-span-7 xl:col-span-7 bg-white rounded-xl sm:rounded-2xl p-6 sm:p-10 lg:p-12 border border-slate-100 shadow-[0_4px_24px_-4px_rgba(15,23,42,0.06)] flex flex-col justify-center">
          <div className="inline-flex items-center self-start px-3.5 py-1 rounded-full bg-[#0e4b5d]/8 text-[#0e4b5d] text-xs font-bold uppercase tracking-wider mb-4">
            Furniture Design Ideas
          </div>

          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-slate-900 tracking-tight leading-tight">
            Explore Furnish's Curated Collection of Classic &amp; Contemporary Pieces
          </h2>

          <p className="mt-4 text-sm sm:text-base text-slate-600 leading-relaxed font-normal">
            Designed to create luxury, harmony, and functional living spaces. Every piece is engineered with precision framing, sustainable organic textiles, and enduring finishes.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => navigate("/shop")}
              className="px-6 py-3 rounded-full bg-[#0e4b5d] text-white text-sm font-semibold hover:bg-[#0a3542] transition-all flex items-center gap-2 cursor-pointer shadow-md hover:shadow-lg group"
            >
              <span>Shop Now</span>
              <FiArrowRight className="text-base group-hover:translate-x-1 transition-transform" />
            </button>

            <a
              href="https://instagram.com"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-full text-sm font-semibold text-slate-700 hover:text-slate-900 border border-slate-200 hover:border-slate-300 transition-colors"
            >
              <FiInstagram className="text-pink-600 text-base" />
              <span>Follow Instagram</span>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
