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

  // Show up to 12 products so on 6-column desktop views there are 1-2 complete 6-card rows
  const displayProducts = filtered.slice(0, 12);

  return (
    <section className="w-full max-w-[1720px] mx-auto px-4 sm:px-6 md:px-8 lg:px-10 xl:px-12 py-8 sm:py-12">
      {/* Clean Editorial Header with Room Tabs */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
        <h2 className="text-2xl sm:text-3xl lg:text-[32px] font-extrabold tracking-[0.04em] text-neutral-950 uppercase leading-tight m-0 text-balance">
          SHOWROOM PIECES
        </h2>

        <div className="flex flex-wrap items-center gap-2">
          {/* Room Category Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 pt-1">
            {ROOM_TABS.map((tab) => {
              const isActive = selectedRoom === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSelectedRoom(tab.id)}
                  className={`px-3.5 py-2 rounded-none text-[11px] font-extrabold uppercase tracking-[0.12em] border transition-colors whitespace-nowrap cursor-pointer ${
                    isActive
                      ? "bg-neutral-950 text-white border-neutral-950"
                      : "bg-white text-neutral-700 border-neutral-200 hover:border-neutral-950 hover:text-neutral-950"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Quick Currency Selector */}
          <div className="hidden sm:flex items-center pl-2 border-l border-neutral-200">
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value as typeof currency)}
              className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-neutral-950 bg-white border border-neutral-300 rounded-none px-2.5 py-2 cursor-pointer focus:outline-none focus:border-neutral-950"
              aria-label="Change currency"
            >
              {SUPPORTED_CURRENCY_CODES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* 6 PRODUCT CARDS IN A ROW ON PC & DESKTOP VIEWS */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 sm:gap-5 xl:gap-6">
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
