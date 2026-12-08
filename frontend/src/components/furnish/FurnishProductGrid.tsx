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

  const filtered =
    selectedRoom === "all"
      ? products
      : products.filter((p) => p.room === selectedRoom);

  // Show up to 16 products so on 8-column desktop views there are 1-2 complete 8-card rows
  const displayProducts = filtered.slice(0, 16);

  return (
    <section className="w-full max-w-[1800px] mx-auto px-2 sm:px-4 lg:px-6 xl:px-8 py-6 sm:py-10">
      {/* Section Header with Room Tabs and Currency Switcher */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 sm:gap-4 mb-5 sm:mb-6">
        <div>
          <span className="text-[10px] sm:text-xs font-bold text-teal-800 uppercase tracking-widest">
            Curated Showroom Collection
          </span>
          <h2 className="text-xl sm:text-2xl md:text-3xl font-extrabold text-slate-900 tracking-tight mt-0.5 m-0">
            Featured Showroom Pieces
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Room Category Tabs */}
          <div className="flex items-center gap-1 sm:gap-1.5 overflow-x-auto no-scrollbar pb-1 pt-1">
            {ROOM_TABS.map((tab) => {
              const isActive = selectedRoom === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSelectedRoom(tab.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                    isActive
                      ? "bg-[#0e4b5d] text-white shadow-xs"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200/80 hover:text-slate-900"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Quick Currency Selector in Header */}
          <div className="hidden sm:flex items-center gap-1 pl-2 border-l border-slate-200">
            <span className="text-[10px] font-bold text-slate-400 uppercase">Currency:</span>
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

      {/* 8 PRODUCT CARDS IN A ROW ON PC & DESKTOP VIEWS */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8 gap-2 sm:gap-2.5">
        {displayProducts.map((product) => (
          <ShowroomProductCard
            key={product.id}
            product={product}
            size="compact"
          />
        ))}
      </div>
    </section>
  );
}
