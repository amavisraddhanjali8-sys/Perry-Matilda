import { useEffect, useState } from "react";
import { FiChevronLeft, FiChevronRight, FiStar } from "react-icons/fi";
import AxiosConfig from "../../Context/AxiosConfig";

interface TestimonialItem {
  id: string;
  name: string;
  role: string;
  avatar: string;
  rating: number;
  quote: string;
}

const FALLBACK_TESTIMONIALS: TestimonialItem[] = [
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
  const [items, setItems] = useState<TestimonialItem[]>(FALLBACK_TESTIMONIALS);
  const [activeIdx, setActiveIdx] = useState(0);

  useEffect(() => {
    let active = true;
    AxiosConfig.get<{ data?: Array<Record<string, unknown>> }>("/feedback/allFeedbacks?homeOnly=true")
      .then((res) => {
        if (!active) return;
        const rows = Array.isArray(res.data?.data) ? res.data.data : [];
        if (rows.length > 0) {
          const mapped: TestimonialItem[] = rows.map((f, idx) => ({
            id: String(f.Feed_backId ?? `fb-${idx}`),
            name: String(f.Customer_Name || f.Name || "Verified Client"),
            role: [f.Role, f.Company].filter(Boolean).join(" · ") || String(f.Project || "Verified Showroom Client"),
            avatar: FALLBACK_TESTIMONIALS[idx % FALLBACK_TESTIMONIALS.length].avatar,
            rating: Math.min(5, Math.max(1, Number(f.Rating || 5))),
            quote: String(f.Feedback_Text || f.Feedback || ""),
          })).filter((x) => x.quote.trim().length > 0);
          if (mapped.length > 0) {
            setItems(mapped);
            setActiveIdx(0);
          }
        }
      })
      .catch(() => {
        // Keep curated testimonials smoothly if offline
      });
    return () => {
      active = false;
    };
  }, []);

  const safeList = items.length > 0 ? items : FALLBACK_TESTIMONIALS;
  const current = safeList[activeIdx % safeList.length];

  const handleNext = () => {
    setActiveIdx((prev) => (prev + 1) % safeList.length);
  };

  const handlePrev = () => {
    setActiveIdx((prev) => (prev - 1 + safeList.length) % safeList.length);
  };

  return (
    <section className="w-full max-w-[1720px] mx-auto px-4 sm:px-6 md:px-8 lg:px-10 xl:px-12 py-8 sm:py-14">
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

      <div className="bg-gradient-to-br from-[#0c3c4b] to-[#082a35] text-white rounded-xl sm:rounded-2xl p-6 sm:p-10 shadow-xl relative overflow-hidden">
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
