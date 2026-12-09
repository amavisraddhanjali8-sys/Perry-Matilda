import { Link } from "react-router-dom";
import { FiArrowRight } from "react-icons/fi";
import type { CategoryNode } from "../data/platformTaxonomy";

export type CategoryCardSize = "compact" | "default" | "large";

interface CategoryCardProps {
  category: CategoryNode;
  itemCount?: number;
  size?: CategoryCardSize;
  isActive?: boolean;
  onSelect?: (categorySlug: string) => void;
  onSelectSub?: (categorySlug: string, subSlug: string) => void;
}

export default function CategoryCard({
  category,
  itemCount,
  size = "default",
  isActive = false,
  onSelect,
  onSelectSub,
}: CategoryCardProps) {
  // Sizing definitions
  const aspectClass =
    size === "compact"
      ? "aspect-square"
      : size === "large"
      ? "aspect-[16/10]"
      : "aspect-[4/3]";

  const content = (
    <div
      className={`group relative w-full ${aspectClass} rounded-md overflow-hidden border transition-all duration-200 cursor-pointer ${
        isActive
          ? "border-[#0e4b5d] ring-2 ring-[#0e4b5d]/30 shadow-md"
          : "border-slate-200/90 hover:border-[#0e4b5d] hover:shadow-sm"
      }`}
    >
      {/* FULL IMAGE OF CATEGORY CARD - NO TOP COLOR LINE */}
      <img
        src={category.image}
        alt={category.name}
        referrerPolicy="no-referrer"
        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
      />

      {/* Subtle bottom gradient overlay for readable minimal typography */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent flex flex-col justify-end p-3 sm:p-4 text-white">
        <div className="flex items-end justify-between gap-2">
          <div>
            {/* Simple one/few word title */}
            <h3 className="text-sm sm:text-base font-bold text-white tracking-tight leading-tight m-0">
              {category.name}
            </h3>

            {/* Linked item count & subcategories preview */}
            <div className="mt-1.5 flex items-center gap-1 flex-wrap">
              {itemCount !== undefined && (
                <span className="text-[10px] font-bold text-white bg-white/25 backdrop-blur-xs px-1.5 py-0.5 rounded-sm">
                  {itemCount} {itemCount === 1 ? "Item" : "Items"}
                </span>
              )}
              {category.subcategories.slice(0, 3).map((sub) => (
                <span
                  key={sub.id}
                  onClick={(e) => {
                    if (onSelectSub) {
                      e.stopPropagation();
                      onSelectSub(category.slug, sub.slug);
                    }
                  }}
                  className="text-[10px] font-medium text-white/85 bg-black/40 hover:bg-white/30 backdrop-blur-xs px-1.5 py-0.5 rounded-sm transition-colors cursor-pointer"
                >
                  {sub.name}
                </span>
              ))}
            </div>
          </div>

          <div className="w-7 h-7 rounded-md bg-white/20 backdrop-blur-xs flex items-center justify-center text-white shrink-0 group-hover:bg-[#0e4b5d] transition-colors">
            <FiArrowRight className="text-xs transition-transform group-hover:translate-x-0.5" />
          </div>
        </div>
      </div>
    </div>
  );

  if (onSelect) {
    return (
      <div onClick={() => onSelect(category.slug)} role="button" tabIndex={0} className="focus:outline-none">
        {content}
      </div>
    );
  }

  return (
    <Link to={`/categories?category=${category.slug}`} className="no-underline block">
      {content}
    </Link>
  );
}
