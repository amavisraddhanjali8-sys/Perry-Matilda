import { useState } from "react";
import { FiChevronLeft, FiChevronRight, FiStar, FiShoppingBag, FiCheck } from "react-icons/fi";
import { useFurniture } from "../../Context/useFurniture";

const BEST_SELLERS_ITEMS = [
  {
    id: "bs-luxury-sofa",
    name: "Luxury Curved Sofa",
    designer: "Milano Lab",
    price: 320.0,
    rating: 4.8,
    delivery: "2 days delivery",
    image: "/assets/furnish/hero_furnish_teal_sofa_1796498688500.jpg",
    category: "sofa",
  },
  {
    id: "bs-premium-lamp",
    name: "Architectural Table Lamp",
    designer: "Studio Lumi",
    price: 78.0,
    rating: 5.0,
    delivery: "1 day delivery",
    image: "/assets/furnish/furnish_interior_vignette_1796498690440.jpg",
    category: "lamp",
  },
  {
    id: "bs-accent-chair",
    name: "Accent Wing Chair",
    designer: "by Seto",
    price: 99.0,
    rating: 4.9,
    delivery: "3 days delivery",
    image: "/assets/furnish/furnish_irul_chair_1796498690100.jpg",
    category: "chair",
  },
  {
    id: "bs-soft-pom-sofa",
    name: "Soft Pom Lounge Chair",
    designer: "Craft Scandinavia",
    price: 152.0,
    rating: 4.9,
    delivery: "2 days delivery",
    image: "/assets/furnish/furnish_cyan_lounge_chair_1796498689396.jpg",
    category: "chair",
  },
];

export default function FurnishBestSellers() {
  const { products, addToCart, open360View, formatPrice } = useFurniture();
  const [startIndex, setStartIndex] = useState(0);
  const [addedId, setAddedId] = useState<string | null>(null);

  const handleNext = () => {
    setStartIndex((prev) => (prev + 1) % BEST_SELLERS_ITEMS.length);
  };

  const handlePrev = () => {
    setStartIndex(
      (prev) => (prev - 1 + BEST_SELLERS_ITEMS.length) % BEST_SELLERS_ITEMS.length
    );
  };

  const handleQuickAdd = (item: (typeof BEST_SELLERS_ITEMS)[0]) => {
    const matched =
      products.find((p) => p.name.toLowerCase().includes(item.name.toLowerCase())) ||
      products[0];
    addToCart(matched, 1);
    setAddedId(item.id);
    setTimeout(() => setAddedId(null), 1600);
  };

  return (
    <section className="w-full max-w-[1720px] mx-auto px-4 sm:px-6 md:px-8 lg:px-10 xl:px-12 py-8 sm:py-12">
      <div className="flex items-center justify-between mb-8">
        <div>
          <span className="text-xs font-bold text-teal-800 uppercase tracking-widest">
            Verified Favorites
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mt-1">
            Our Best Selling Product
          </h2>
        </div>

        {/* Carousel Navigation Arrows matching Image 1 */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handlePrev}
            aria-label="Previous best sellers"
            className="w-10 h-10 rounded-full border border-slate-200 flex items-center justify-center text-slate-700 hover:bg-slate-100 hover:border-slate-300 transition-colors cursor-pointer"
          >
            <FiChevronLeft className="text-lg" />
          </button>
          <button
            type="button"
            onClick={handleNext}
            aria-label="Next best sellers"
            className="w-10 h-10 rounded-full bg-[#0e4b5d] text-white flex items-center justify-center hover:bg-[#09323e] transition-colors cursor-pointer shadow-sm"
          >
            <FiChevronRight className="text-lg" />
          </button>
        </div>
      </div>

      {/* Responsive Shelf Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6">
        {[
          ...BEST_SELLERS_ITEMS.slice(startIndex),
          ...BEST_SELLERS_ITEMS.slice(0, startIndex),
        ].map((item) => {
          const isAdded = addedId === item.id;
          return (
            <div
              key={item.id}
              onClick={() => {
                const prod =
                  products.find((p) => p.name.includes(item.name.split(" ")[0])) ||
                  products[0];
                open360View(prod);
              }}
              className="bg-white rounded-xl sm:rounded-2xl p-3.5 sm:p-5 border border-slate-100 shadow-[0_4px_16px_-4px_rgba(15,23,42,0.05)] hover:shadow-xl transition-all duration-300 flex flex-col justify-between group cursor-pointer"
            >
              {/* Product Photo */}
              <div className="aspect-square rounded-xl sm:rounded-2xl overflow-hidden bg-slate-50 mb-3 flex items-center justify-center relative">
                <img
                  src={item.image}
                  alt={item.name}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  referrerPolicy="no-referrer"
                />
                <span className="absolute bottom-2 left-2 text-[10px] font-semibold bg-white/90 backdrop-blur-xs text-slate-700 px-2 py-0.5 rounded-full shadow-xs">
                  {item.delivery}
                </span>
              </div>

              {/* Info */}
              <div>
                <div className="flex items-center justify-between gap-1 text-xs">
                  <span className="text-[11px] font-medium text-slate-400">
                    {item.designer}
                  </span>
                  <span className="flex items-center gap-1 font-bold text-amber-500">
                    <FiStar className="fill-current text-xs" />
                    <span className="tabular-nums text-slate-700">{item.rating}</span>
                  </span>
                </div>

                <h3 className="text-xs sm:text-sm font-bold text-slate-900 mt-1 line-clamp-1">
                  {item.name}
                </h3>

                <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-sm sm:text-base font-extrabold text-slate-900 tabular-nums">
                    {formatPrice(item.price)}
                  </span>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleQuickAdd(item);
                    }}
                    className={`w-8 h-8 rounded-full flex items-center justify-center transition-all cursor-pointer shadow-xs ${
                      isAdded
                        ? "bg-teal-600 text-white"
                        : "bg-[#0e4b5d] text-white hover:bg-[#09323e]"
                    }`}
                    aria-label={`Add ${item.name} to Cart`}
                  >
                    {isAdded ? (
                      <FiCheck className="text-xs" />
                    ) : (
                      <FiShoppingBag className="text-xs" />
                    )}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
