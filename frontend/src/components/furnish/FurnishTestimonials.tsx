import React, { useState } from "react";
import { FiChevronLeft, FiChevronRight, FiStar } from "react-icons/fi";

const TESTIMONIALS = [
  {
    id: "t1",
    name: "Hamida Jannet",
    role: "UI/UX Designer & Homeowner",
    avatar: "/assets/about/team-architect.jpg",
    rating: 5,
    quote:
      "The craftsmanship of Furnish is unmatched. The sculpted contour of the Irul Chair completely transformed my studio reading nook into a serene retreat.",
  },
  {
    id: "t2",
    name: "Marcus Vance",
    role: "Interior Architect, Studio Form",
    avatar: "/assets/about/director.jpg",
    rating: 5,
    quote:
      "We source Furnish collections for all our luxury residential developments. The finish on the Halo pedestal table and linen sofas exceeded our clients' expectations.",
  },
  {
    id: "t3",
    name: "Elena Rostova",
    role: "Creative Director",
    avatar: "/assets/about/team-structural.jpg",
    rating: 5,
    quote:
      "Fast delivery, white-glove unboxing, and the 360-degree online showroom made visualizing the scale and textures effortless. 10/10 experience.",
  },
];

export default function FurnishTestimonials() {
  const [activeIdx, setActiveIdx] = useState(0);

  const handleNext = () => {
    setActiveIdx((prev) => (prev + 1) % TESTIMONIALS.length);
  };

  const handlePrev = () => {
    setActiveIdx((prev) => (prev - 1 + TESTIMONIALS.length) % TESTIMONIALS.length);
  };

  const current = TESTIMONIALS[activeIdx];

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-14">
      <div className="flex items-center justify-between mb-8">
        <div>
          <span className="text-xs font-bold text-teal-800 uppercase tracking-widest">
            Client Voices
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mt-1">
            Our Clients Beautiful Words For Furnish
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handlePrev}
            aria-label="Previous review"
            className="w-10 h-10 rounded-full border border-slate-200 flex items-center justify-center text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <FiChevronLeft className="text-lg" />
          </button>
          <button
            type="button"
            onClick={handleNext}
            aria-label="Next review"
            className="w-10 h-10 rounded-full bg-[#0e4b5d] text-white flex items-center justify-center hover:bg-[#09323e] transition-colors cursor-pointer shadow-sm"
          >
            <FiChevronRight className="text-lg" />
          </button>
        </div>
      </div>

      <div className="bg-gradient-to-br from-[#0c3c4b] to-[#082a35] text-white rounded-3xl p-6 sm:p-10 shadow-xl relative overflow-hidden">
        <div className="max-w-3xl">
          <div className="flex items-center gap-1 text-amber-400 mb-4">
            {[...Array(current.rating)].map((_, i) => (
              <FiStar key={i} className="fill-current text-sm" />
            ))}
          </div>

          <blockquote className="text-lg sm:text-2xl font-medium text-slate-100 leading-relaxed italic">
            "{current.quote}"
          </blockquote>

          <div className="mt-8 flex items-center gap-4 pt-4 border-t border-white/10">
            <img
              src={current.avatar}
              alt={current.name}
              className="w-12 h-12 rounded-full object-cover border-2 border-teal-400/40"
              referrerPolicy="no-referrer"
            />
            <div>
              <div className="text-base font-bold text-white">
                {current.name}
              </div>
              <div className="text-xs text-cyan-200/80 font-normal">
                {current.role}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
