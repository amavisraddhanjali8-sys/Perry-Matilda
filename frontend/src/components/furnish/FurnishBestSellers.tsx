import { useState } from "react";
import { FiChevronLeft, FiChevronRight } from "react-icons/fi";
import { useFurniture } from "../../Context/useFurniture";
import ShowroomProductCard from "./ShowroomProductCard";

export default function FurnishBestSellers() {
  const { products } = useFurniture();
  const [startIndex, setStartIndex] = useState(0);

  // Take 8 best-seller products for the 8-card grid
  const bestSellers = products.filter((p) => p.isBestSeller).length >= 8
    ? products.filter((p) => p.isBestSeller)
    : products.slice(0, 12);

  const handleNext = () => {
    setStartIndex((prev) => (prev + 1) % bestSellers.length);
  };

  const handlePrev = () => {
    setStartIndex(
      (prev) => (prev - 1 + bestSellers.length) % bestSellers.length
    );
  };

  const visibleItems = [
    ...bestSellers.slice(startIndex),
    ...bestSellers.slice(0, startIndex),
  ].slice(0, 8);

  return (
    <section className="w-full max-w-[1800px] mx-auto px-2 sm:px-4 lg:px-6 xl:px-8 py-6 sm:py-10">
      <div className="flex items-center justify-between mb-5 sm:mb-6">
        <div>
          <span className="text-[10px] sm:text-xs font-bold text-teal-800 uppercase tracking-widest">
            Verified Favorites
          </span>
          <h2 className="text-xl sm:text-2xl md:text-3xl font-extrabold text-slate-900 tracking-tight mt-0.5 m-0">
            Our Best Selling Products
          </h2>
        </div>

        {/* Carousel Navigation Arrows */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={handlePrev}
            aria-label="Previous best sellers"
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-full border border-slate-200 flex items-center justify-center text-slate-700 hover:bg-slate-100 hover:border-slate-300 transition-colors cursor-pointer"
          >
            <FiChevronLeft className="text-base" />
          </button>
          <button
            type="button"
            onClick={handleNext}
            aria-label="Next best sellers"
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[#0e4b5d] text-white flex items-center justify-center hover:bg-[#09323e] transition-colors cursor-pointer shadow-xs"
          >
            <FiChevronRight className="text-base" />
          </button>
        </div>
      </div>

      {/* 8 PRODUCT CARDS IN A ROW ON PC & DESKTOP VIEWS */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8 gap-2 sm:gap-2.5">
        {visibleItems.map((product) => (
          <ShowroomProductCard
            key={`best-${product.id}`}
            product={product}
            size="compact"
          />
        ))}
      </div>
    </section>
  );
}
