import { useEffect, useRef, useState, type CSSProperties } from "react";
import { FiArrowRight, FiEdit2, FiEyeOff, FiUpload } from "react-icons/fi";
import type {
  CategoryButtonStyle,
  CategoryImageFocalPoint,
  ProductCategory,
} from "../../../shared/productCatalogHelpers";

export type CategoryCardVariant = "editorial" | "compact";

export interface CategoryCardProps {
  category: ProductCategory;
  itemCount?: number;
  startingPriceLabel?: string;
  variant?: CategoryCardVariant;
  showDetails?: boolean;
  isOperator?: boolean;
  uploading?: boolean;
  previewMode?: boolean;
  simulateHover?: boolean;
  onPrimaryClick?: (category: ProductCategory) => void;
  onSecondaryClick?: (category: ProductCategory) => void;
  onViewInShop?: (category: ProductCategory) => void;
  onSelectSub?: (category: ProductCategory, subSlug: string) => void;
  onEdit?: (category: ProductCategory) => void;
  onQuickUploadImage?: (category: ProductCategory, file: File) => void;
}

function getFocalPointClass(focal?: CategoryImageFocalPoint): string {
  switch (focal) {
    case "top":
      return "object-top";
    case "bottom":
      return "object-bottom";
    case "left":
      return "object-left";
    case "right":
      return "object-right";
    default:
      return "object-center";
  }
}

function getButtonClasses(style?: CategoryButtonStyle, hasCustomColors = false): string {
  if (hasCustomColors) {
    return "border border-transparent shadow-[0_2px_14px_rgba(0,0,0,0.18)] hover:opacity-90";
  }
  switch (style) {
    case "dark":
      return "bg-neutral-950 text-white border border-neutral-950 hover:bg-white hover:text-neutral-950 shadow-[0_2px_14px_rgba(0,0,0,0.2)]";
    case "outline":
      return "bg-black/25 text-white border border-white backdrop-blur-[2px] hover:bg-white hover:text-neutral-950";
    case "brand":
      return "bg-[#0e4b5d] text-white border border-[#0e4b5d] hover:bg-white hover:text-[#0e4b5d] shadow-[0_2px_14px_rgba(0,0,0,0.18)]";
    default:
      return "bg-white text-neutral-950 border border-white hover:bg-neutral-950 hover:text-white hover:border-neutral-950 shadow-[0_2px_14px_rgba(0,0,0,0.14)]";
  }
}

function getDisplayTitleClass(name: string, variant: CategoryCardVariant): string {
  const len = (name || "").trim().length;
  if (variant === "compact") {
    if (len > 16) return "text-lg sm:text-xl";
    if (len > 10) return "text-xl sm:text-2xl";
    return "text-2xl sm:text-3xl";
  }
  if (len > 18) return "text-[clamp(1.4rem,2.5vw,2.35rem)]";
  if (len > 11) return "text-[clamp(1.85rem,3.4vw,3.15rem)]";
  return "text-[clamp(2.4rem,5vw,4.5rem)]";
}

export default function CategoryCard({
  category,
  itemCount,
  startingPriceLabel,
  variant = "editorial",
  showDetails = false,
  isOperator = false,
  uploading = false,
  previewMode = false,
  simulateHover = false,
  onPrimaryClick,
  onSecondaryClick,
  onViewInShop,
  onSelectSub,
  onEdit,
  onQuickUploadImage,
}: CategoryCardProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [coverFailed, setCoverFailed] = useState(false);
  const [hoverFailed, setHoverFailed] = useState(false);

  useEffect(() => {
    setCoverFailed(false);
  }, [category.coverImage]);

  useEffect(() => {
    setHoverFailed(false);
  }, [category.hoverImage]);

  const strength = Math.max(0.2, Math.min(0.9, (category.overlayStrength ?? 62) / 100));
  const midStrength = Number((strength * 0.34).toFixed(3));
  const topScrimNeeded = Boolean(category.badgeText || category.isActive === false || (isOperator && !previewMode));
  const bottomScrimStyle: CSSProperties = {
    background: topScrimNeeded
      ? `linear-gradient(to bottom, rgba(0,0,0,0.34) 0%, rgba(0,0,0,0) 24%, rgba(0,0,0,${midStrength}) 64%, rgba(0,0,0,${strength}) 100%)`
      : `linear-gradient(to top, rgba(0,0,0,${strength}) 0%, rgba(0,0,0,${midStrength}) 38%, rgba(0,0,0,0.02) 72%, rgba(0,0,0,0) 100%)`,
  };

  const hasHoverImage = Boolean(category.hoverImage && category.hoverImage !== category.coverImage && !hoverFailed);
  const focalClass = getFocalPointClass(category.imageFocalPoint);
  const ctaLabel = (category.ctaLabel || "SHOP NOW").trim();
  const hasCustomColors = Boolean(category.buttonBgColor || category.buttonTextColor);
  const buttonStyle: CSSProperties | undefined = hasCustomColors
    ? {
        backgroundColor: category.buttonBgColor || "#FFFFFF",
        color: category.buttonTextColor || "#0A0A0A",
      }
    : undefined;

  const isHidden = category.isActive === false;
  const subcategories = category.subcategories || [];
  const showSecondary =
    category.showSecondaryCta !== false &&
    category.secondaryCtaAction !== "none" &&
    Boolean((category.secondaryCtaLabel || "").trim() || category.secondaryCtaAction === "quote" || category.secondaryCtaAction === "shop");
  const secondaryLabel =
    (category.secondaryCtaLabel || "").trim() ||
    (category.secondaryCtaAction === "shop" ? "View in Shop" : "Request Quote");

  const aspectClass =
    variant === "compact" ? "aspect-[4/3]" : "aspect-[5/4] sm:aspect-[1.22/1]";

  const handleOpenPrimary = () => {
    if (previewMode) return;
    onPrimaryClick?.(category);
  };

  const displayInitial = (category.name || "C").trim().slice(0, 2).toUpperCase();

  return (
    <article
      className={`group flex flex-col w-full min-w-0 ${isHidden ? "opacity-75" : ""}`}
      aria-label={`${category.name} category`}
    >
      {/* Editorial Full-Bleed Square-Edge Tile */}
      <div
        role={previewMode ? undefined : "button"}
        tabIndex={previewMode ? undefined : 0}
        onClick={handleOpenPrimary}
        onKeyDown={(e) => {
          if (!previewMode && (e.key === "Enter" || e.key === " ") && e.target === e.currentTarget) {
            e.preventDefault();
            handleOpenPrimary();
          }
        }}
        className={`relative w-full ${aspectClass} rounded-none overflow-hidden bg-neutral-100 select-none ${
          previewMode
            ? "cursor-default"
            : "cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950"
        }`}
      >
        {/* Cover Image (with zero-broken-image fallback) */}
        {!coverFailed && category.coverImage ? (
          <img
            src={category.coverImage}
            alt={`${category.name} collection`}
            referrerPolicy="no-referrer"
            onError={() => setCoverFailed(true)}
            className={`absolute inset-0 w-full h-full object-cover ${focalClass} transition-transform duration-700 ease-out will-change-transform ${
              simulateHover ? "scale-[1.04]" : "group-hover:scale-[1.04]"
            }`}
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-neutral-800 via-neutral-700 to-neutral-900 flex items-center justify-center">
            <span className="text-5xl font-light tracking-[0.2em] text-white/25 uppercase">
              {displayInitial}
            </span>
          </div>
        )}

        {/* Optional Crossfade Hover Image */}
        {hasHoverImage && (
          <img
            src={category.hoverImage}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            onError={() => setHoverFailed(true)}
            className={`absolute inset-0 w-full h-full object-cover ${focalClass} transition-all duration-700 ease-out will-change-transform ${
              simulateHover
                ? "opacity-100 scale-[1.04]"
                : "opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 group-hover:scale-[1.04]"
            }`}
          />
        )}

        {/* Measured Contrast Scrim */}
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none"
          style={bottomScrimStyle}
        />

        {/* Quiet Top-Left Unboxed Kicker (optional) */}
        {(category.badgeText || isHidden) && (
          <div className="absolute top-3.5 left-4 z-10 flex items-center gap-2 pointer-events-none text-[11px] font-semibold uppercase tracking-[0.14em] text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.45)]">
            {category.badgeText && <span>{category.badgeText}</span>}
            {category.badgeText && isHidden && <span aria-hidden="true">·</span>}
            {isHidden && (
              <span className="inline-flex items-center gap-1 text-amber-200">
                <FiEyeOff className="text-xs" />
                <span>Hidden</span>
              </span>
            )}
          </div>
        )}

        {/* Operator Quick Image Upload & Edit Controls */}
        {isOperator && !previewMode && (
          <div
            className="absolute top-3 right-3 z-30 flex items-center gap-1.5"
            onClick={(e) => e.stopPropagation()}
          >
            {onQuickUploadImage && (
              <>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif,image/avif,image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      onQuickUploadImage(category, file);
                    }
                    e.target.value = "";
                  }}
                />
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => fileInputRef.current?.click()}
                  aria-label={`Upload cover photo for ${category.name}`}
                  className="inline-flex items-center gap-1.5 min-h-[34px] px-2.5 rounded-none bg-white/95 hover:bg-neutral-950 text-neutral-950 hover:text-white text-[11px] font-bold tracking-wide shadow-sm border border-neutral-200/80 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
                >
                  <FiUpload className="text-xs shrink-0" />
                  <span>{uploading ? "Uploading..." : "Upload Photo"}</span>
                </button>
              </>
            )}
            {onEdit && (
              <button
                type="button"
                onClick={() => onEdit(category)}
                aria-label={`Edit ${category.name} category`}
                className="inline-flex items-center gap-1.5 min-h-[34px] px-2.5 rounded-none bg-white/95 hover:bg-[#0e4b5d] text-neutral-950 hover:text-white text-[11px] font-bold tracking-wide shadow-sm border border-neutral-200/80 transition-colors cursor-pointer whitespace-nowrap"
              >
                <FiEdit2 className="text-xs shrink-0" />
                <span>Edit</span>
              </button>
            )}
          </div>
        )}

        {/* Centered Sharp Rectangular Primary CTA Button */}
        <div className="absolute inset-0 z-20 flex items-center justify-center pointer-events-none px-4">
          <button
            type="button"
            tabIndex={previewMode ? -1 : 0}
            onClick={(e) => {
              e.stopPropagation();
              handleOpenPrimary();
            }}
            style={buttonStyle}
            className={`pointer-events-auto rounded-none uppercase font-extrabold tracking-[0.16em] whitespace-nowrap shrink-0 transition-colors duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
              variant === "compact"
                ? "min-h-[40px] px-5 py-2.5 text-[11px]"
                : "min-h-[46px] px-8 sm:px-11 py-3.5 text-[11px] sm:text-xs"
            } ${getButtonClasses(category.buttonStyle, hasCustomColors)}`}
          >
            {ctaLabel}
          </button>
        </div>

        {/* Oversized Bottom-Centered White Uppercase Category Title */}
        <div
          className={`absolute inset-x-4 z-10 text-center pointer-events-none ${
            variant === "compact" ? "bottom-3 sm:bottom-4" : "bottom-4 sm:bottom-6"
          }`}
        >
          <h3
            className={`m-0 font-normal uppercase text-white tracking-[0.04em] leading-[0.94] drop-shadow-[0_2px_14px_rgba(0,0,0,0.42)] text-balance ${getDisplayTitleClass(
              category.name,
              variant
            )}`}
          >
            {category.name}
          </h3>
        </div>
      </div>

      {/* Flush Editorial Detail Strip Beneath Image */}
      {showDetails && (
        <div className="pt-3.5 pb-4 border-b border-neutral-200 space-y-2 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
            {/* Unboxed Metadata with Typographic Separators */}
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-neutral-600 tabular-nums">
              {itemCount !== undefined && (
                <span className="font-semibold text-neutral-900">
                  {itemCount} {itemCount === 1 ? "Product" : "Products"}
                </span>
              )}
              {itemCount !== undefined && startingPriceLabel && (
                <span aria-hidden="true" className="text-neutral-300">
                  ·
                </span>
              )}
              {startingPriceLabel && <span>From {startingPriceLabel}</span>}
              {(itemCount !== undefined || startingPriceLabel) && subcategories.length > 0 && (
                <span aria-hidden="true" className="text-neutral-300">
                  ·
                </span>
              )}
              {subcategories.length > 0 && (
                <span>
                  {subcategories.length}{" "}
                  {subcategories.length === 1 ? "Subcategory" : "Subcategories"}
                </span>
              )}
            </div>

            {/* Clean Working Action Links */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 shrink-0">
              {onViewInShop && (
                <button
                  type="button"
                  disabled={previewMode}
                  onClick={() => onViewInShop(category)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-neutral-800 hover:text-neutral-950 hover:underline underline-offset-4 bg-transparent border-0 p-0 cursor-pointer whitespace-nowrap disabled:cursor-default"
                >
                  <span>View in Shop</span>
                  <FiArrowRight className="text-[11px]" />
                </button>
              )}
              {showSecondary && onSecondaryClick && (
                <button
                  type="button"
                  disabled={previewMode}
                  onClick={() => onSecondaryClick(category)}
                  className="text-xs font-semibold text-[#0e4b5d] hover:text-neutral-950 hover:underline underline-offset-4 bg-transparent border-0 p-0 cursor-pointer whitespace-nowrap disabled:cursor-default"
                >
                  {secondaryLabel}
                </button>
              )}
            </div>
          </div>

          {/* Concise Tagline */}
          {category.tagline && (
            <p className="m-0 text-xs sm:text-[13px] text-neutral-600 leading-relaxed line-clamp-1">
              {category.tagline}
            </p>
          )}

          {/* Direct Subcategory Links */}
          {subcategories.length > 0 && (
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 pt-0.5 text-xs">
              {subcategories.map((sub, idx) => (
                <span key={sub.id} className="inline-flex items-center gap-2.5">
                  {idx > 0 && (
                    <span aria-hidden="true" className="text-neutral-300">
                      /
                    </span>
                  )}
                  <button
                    type="button"
                    disabled={previewMode}
                    onClick={() => onSelectSub?.(category, sub.slug)}
                    className="text-xs font-medium text-neutral-700 hover:text-neutral-950 hover:underline underline-offset-4 bg-transparent border-0 p-0 cursor-pointer whitespace-nowrap disabled:cursor-default"
                  >
                    {sub.name}
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </article>
  );
}
