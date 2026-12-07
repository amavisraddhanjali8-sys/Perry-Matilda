import { useFurniture } from "../../Context/useFurniture";
import ShowroomProductCard from "./ShowroomProductCard";
import { SUPPORTED_CURRENCY_CODES } from "../../../../shared/currencyHelpers";

const ROOM_TABS = [
  { id: "all", label: "All Spaces" },
  { id: "drawing", label: "Drawing Room" },
  { id: "dining", label: "Dining Room" },
  { id: "bedroom", label: "Bed Room" },
  { id: "kitchen", label: "Kitchen" },
  { id: "outdoor", label: "Outdoor" },
];

export default function FurnishProductGrid() {
  const {
    products,
    selectedRoom,
    setSelectedRoom,
    currency,
    setCurrency,
  } = useFurniture();

  const displayProducts =
    selectedRoom === "all"
      ? products
      : products.filter((p) => p.room === selectedRoom);

  return (
    <section className="w-full max-w-[1720px] mx-auto px-3.5 sm:px-6 md:px-8 lg:px-10 xl:px-12 py-8 sm:py-12">
      {/* Section Header with Room Tabs and Currency Switcher */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 sm:gap-6 mb-6 sm:mb-8">
        <div>
          <span className="text-xs font-bold text-teal-800 uppercase tracking-widest">
            Curated Catalog
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mt-1">
            Featured Showroom Pieces
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Room Category Tabs matching design */}
          <div className="flex items-center gap-1 sm:gap-2 overflow-x-auto no-scrollbar pb-1 pt-1">
            {ROOM_TABS.map((tab) => {
              const isActive = selectedRoom === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSelectedRoom(tab.id)}
                  className={`px-3 sm:px-4 py-1.5 sm:py-2 rounded-full text-xs sm:text-sm font-semibold transition-all whitespace-nowrap cursor-pointer ${
                    isActive
                      ? "bg-[#0e4b5d] text-white shadow-sm"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200/80 hover:text-slate-900"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Quick Currency Selector in Header (Defaults to LKR) */}
          <div className="hidden sm:flex items-center gap-1 pl-2 border-l border-slate-200">
            <span className="text-[11px] font-bold text-slate-400 uppercase">Currency:</span>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value as typeof currency)}
              className="text-xs font-extrabold text-[#0e4b5d] bg-slate-100 border border-slate-200 rounded-lg px-2 py-1 cursor-pointer focus:outline-none"
              aria-label="Change currency"
            >
              {SUPPORTED_CURRENCY_CODES.map((c) => (
                <option key={c} value={c}>
                  {c} {c === "LKR" ? "(Default)" : ""}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Grid of Product Cards: Two-sided/leaf column on mobile, 3-col on desktop */}
      <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-3 gap-2.5 sm:gap-5 md:gap-6">
        {displayProducts.slice(0, 6).map((product) => (
          <ShowroomProductCard key={product.id} product={product} />
        ))}
      </div>
    </section>
  );
}
