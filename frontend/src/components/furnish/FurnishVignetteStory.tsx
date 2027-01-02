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
        <div className="lg:col-span-5 xl:col-span-5 relative rounded-none overflow-hidden bg-neutral-900 min-h-[340px] sm:min-h-[440px] lg:min-h-[500px] flex group">
          <img
            src="/assets/furnish/furnish_interior_vignette_1796498690440.jpg"
            alt="Warm luxury living room with curved velvet sofa and lounge seating"
            className="w-full h-full min-h-[340px] sm:min-h-[440px] lg:min-h-[500px] object-cover group-hover:scale-105 transition-transform duration-700 block"
            referrerPolicy="no-referrer"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent pointer-events-none" />

          {/* Interactive Signature Chair Hotspot */}
          {featuredChair && (
            <div className="absolute left-[34%] top-[56%] -translate-x-1/2 -translate-y-1/2 z-20">
              <button
                type="button"
                onClick={() => setHotspotOpen(!hotspotOpen)}
                className="w-9 h-9 rounded-none bg-white/95 text-neutral-950 flex items-center justify-center shadow-lg hover:bg-neutral-950 hover:text-white transition-colors cursor-pointer"
                aria-label={`View ${featuredChair.name} Details`}
              >
                <FiPlus
                  className={`transition-transform duration-200 ${
                    hotspotOpen ? "rotate-45" : "rotate-0"
                  }`}
                />
              </button>

              {hotspotOpen && (
                <div className="absolute left-1/2 -translate-x-1/2 bottom-full mb-3 w-52 bg-white rounded-none p-3.5 shadow-xl border border-neutral-200 text-neutral-950 z-30 animate-fadeIn">
                  <p className="text-xs font-extrabold uppercase tracking-[0.06em] text-neutral-950 leading-tight m-0">
                    {featuredChair.name}
                  </p>
                  <p className="text-sm font-extrabold text-neutral-950 mt-1 tabular-nums m-0">
                    {formatPrice(featuredChair.price)}
                  </p>
                  <button
                    type="button"
                    onClick={handleQuickAdd}
                    className="mt-2.5 w-full py-2 px-3 rounded-none bg-neutral-950 text-white text-[11px] font-extrabold uppercase tracking-[0.14em] flex items-center justify-center gap-1 cursor-pointer hover:bg-[#0e4b5d] transition-colors border-0"
                  >
                    {added ? (
                      <>
                        <FiCheck /> Added
                      </>
                    ) : canCheckout ? (
                      "Add to Bag"
                    ) : (
                      "Request Quote"
                    )}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Editorial Collection Callout */}
        <div className="lg:col-span-7 xl:col-span-7 bg-[#f8f9fa] rounded-none p-6 sm:p-10 lg:p-14 border border-neutral-200 flex flex-col justify-center">
          <h2 className="text-2xl sm:text-3xl lg:text-[36px] font-extrabold uppercase tracking-[0.04em] text-neutral-950 leading-tight m-0 text-balance">
            CLASSIC &amp; CONTEMPORARY PIECES
          </h2>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => navigate("/shop")}
              className="min-h-[46px] px-8 py-3 rounded-none bg-neutral-950 text-white text-xs font-extrabold uppercase tracking-[0.16em] hover:bg-[#0e4b5d] transition-colors inline-flex items-center gap-2 cursor-pointer border border-neutral-950 hover:border-[#0e4b5d]"
            >
              <span>Shop Now</span>
              <FiArrowRight className="text-sm" />
            </button>

            <a
              href="https://instagram.com"
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[46px] inline-flex items-center gap-2 px-7 py-3 rounded-none text-xs font-extrabold uppercase tracking-[0.16em] text-neutral-950 bg-white hover:bg-neutral-950 hover:text-white border border-neutral-900 transition-colors no-underline"
            >
              <FiInstagram className="text-sm" />
              <span>Instagram</span>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
