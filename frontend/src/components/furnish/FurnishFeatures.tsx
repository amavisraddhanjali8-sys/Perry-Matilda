import { FiShoppingBag, FiTruck, FiHeadphones, FiShield } from "react-icons/fi";

const FEATURES = [
  {
    id: "f1",
    title: "Easy For Shopping",
    description: "Curated collections with 360° interactive view",
    icon: FiShoppingBag,
  },
  {
    id: "f2",
    title: "Fast & Free Shipping",
    description: "Complimentary white glove delivery over $150",
    icon: FiTruck,
  },
  {
    id: "f3",
    title: "24/7 Support",
    description: "Dedicated interior consultants & real-time chat",
    icon: FiHeadphones,
  },
  {
    id: "f4",
    title: "Money Back Guarantee",
    description: "30-day in-home trial with seamless returns",
    icon: FiShield,
  },
];

export default function FurnishFeatures() {
  return (
    <section className="w-full max-w-[1720px] mx-auto px-4 sm:px-6 md:px-8 lg:px-10 xl:px-12 py-4 sm:py-6">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-5">
        {FEATURES.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.id}
              className="group bg-white rounded-2xl sm:rounded-3xl p-4 sm:p-5 border border-slate-100 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.05)] hover:shadow-[0_10px_30px_-5px_rgba(14,75,93,0.12)] transition-all duration-300 flex flex-col items-center text-center"
            >
              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-[#0e4b5d]/8 text-[#0e4b5d] group-hover:bg-[#0e4b5d] group-hover:text-white transition-colors duration-300 flex items-center justify-center mb-3">
                <Icon className="text-xl sm:text-2xl" />
              </div>
              <h3 className="text-xs sm:text-sm font-bold text-slate-900 tracking-tight">
                {item.title}
              </h3>
              <p className="text-[11px] sm:text-xs text-slate-500 mt-1 leading-snug line-clamp-2">
                {item.description}
              </p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
