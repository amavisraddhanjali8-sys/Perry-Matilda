import { useState } from "react";
import { FiChevronLeft, FiChevronRight } from "react-icons/fi";
import { useFurniture } from "../../Context/useFurniture";
import ShowroomProductCard from "./ShowroomProductCard";

export default function FurnishBestSellers() {
  const { products } = useFurniture();
  const [startIndex, setStartIndex] = useState(0);

  // Take 6 best-seller products for the 6-card grid
  const bestSellers = products.filter((p) => p.isBestSeller).length >= 6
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
  ].slice(0, 6);

  return (
    <section className="w-full max-w-[1720px] mx-auto px-4 sm:px-6 md:px-8 lg:px-10 xl:px-12 py-8 sm:py-12">
      <div className="flex items-end justify-between mb-6">
        <h2 className="text-2xl sm:text-3xl lg:text-[32px] font-extrabold tracking-[0.04em] text-neutral-950 uppercase leading-tight m-0 text-balance">
          BEST SELLERS
        </h2>

        {/* Carousel Navigation Arrows */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handlePrev}
            aria-label="Previous best sellers"
            className="w-10 h-10 rounded-none border border-neutral-300 bg-white flex items-center justify-center text-neutral-900 hover:bg-neutral-950 hover:text-white hover:border-neutral-950 transition-colors cursor-pointer"
          >
            <FiChevronLeft className="text-base" />
          </button>
          <button
            type="button"
            onClick={handleNext}
            aria-label="Next best sellers"
            className="w-10 h-10 rounded-none border border-neutral-950 bg-neutral-950 text-white flex items-center justify-center hover:bg-[#0e4b5d] hover:border-[#0e4b5d] transition-colors cursor-pointer"
          >
            <FiChevronRight className="text-base" />
          </button>
        </div>
      </div>

      {/* 6 PRODUCT CARDS IN A ROW ON PC & DESKTOP VIEWS */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 sm:gap-5 xl:gap-6">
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
