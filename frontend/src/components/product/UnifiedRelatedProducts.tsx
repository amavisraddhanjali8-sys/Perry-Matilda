import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  FiChevronLeft,
  FiChevronRight,
  FiLink,
  FiShoppingCart,
  FiStar,
} from "react-icons/fi";
import { useFurniture } from "../../Context/useFurniture";
import { buildDeliveryArrivalLabel } from "../../../../shared/locationPricingHelpers";
import {
  resolveRelatedUnifiedProducts,
  type UnifiedProduct,
} from "../../../../shared/unifiedProductTypes";
import {
  BlueGiftBoxBadge,
  GreenParcelBoxBadge,
  VoucherShimmerChip,
} from "../ProductCardBadges";

interface PagedCarouselRowProps {
  id?: string;
  title: string;
  subtitle?: string;
  products: UnifiedProduct[];
  onQuickAdd: (product: UnifiedProduct) => void;
  rightAction?: React.ReactNode;
}

function PagedCarouselRow({
  id,
  title,
  subtitle,
  products,
  onQuickAdd,
  rightAction,
}: PagedCarouselRowProps) {
  const { formatPrice, resolveProductPricing } = useFurniture();
  const [page, setPage] = useState(0);
  const pageSize = 6;

  if (!products || products.length === 0) return null;

  const totalPages = Math.max(1, Math.ceil(products.length / pageSize));
  const safePage = Math.min(page, totalPages - 1);
  const visibleItems = products.slice(safePage * pageSize, safePage * pageSize + pageSize);

  return (
    <section id={id} className="w-full py-5 border-t border-slate-200">
      {/* Row Header */}
      <div className="flex items-center justify-between gap-3 mb-4 flex-wrap">
        <div>
          <h3 className="text-base sm:text-lg font-extrabold text-slate-900 m-0">
            {title}
          </h3>
          {subtitle && (
            <p className="text-xs text-slate-500 m-0 mt-0.5">{subtitle}</p>
          )}
        </div>

        <div className="flex items-center gap-3 text-xs text-slate-600">
          {rightAction}
          <span className="font-semibold">
            Page {safePage + 1} of {totalPages}
          </span>
          {safePage > 0 && (
            <button
              type="button"
              onClick={() => setPage(0)}
              className="text-[#0e4b5d] hover:underline font-semibold bg-transparent border-0 cursor-pointer p-0"
            >
              Start over
            </button>
          )}
        </div>
      </div>

      {/* Carousel Container with Left/Right < > Arrows + 6 Transparent Columns */}
      <div className="relative flex items-center gap-2">
        <button
          type="button"
          onClick={() => setPage((p) => (p - 1 + totalPages) % totalPages)}
          disabled={totalPages <= 1}
          aria-label={`Previous ${title}`}
          className="hidden sm:flex w-9 h-9 rounded-lg border border-slate-300 bg-white/90 hover:bg-slate-100 disabled:opacity-35 text-slate-700 items-center justify-center shrink-0 cursor-pointer shadow-2xs"
        >
          <FiChevronLeft className="text-base" />
        </button>

        <div className="flex-1 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 sm:gap-5">
          {visibleItems.map((item) => {
            const pricing = resolveProductPricing({
              basePriceUsd: item.price,
              baseComparePriceUsd: item.comparePrice,
              defaultShippingUsd: item.shippingCostUsd ?? 12,
              defaultDays: item.deliveryDays,
              locationRules: item.locationPrices,
            });
            const hasDiscount =
              pricing.comparePriceUsd && pricing.comparePriceUsd > pricing.priceUsd;
            const etaLabel = buildDeliveryArrivalLabel(pricing.estimatedDays);
            const hasDeal = Boolean(item.flashSale) || Boolean(item.isSuperSale) || pricing.discountPercent >= 15;
            const hasVoucher = Boolean(item.vouchers && item.vouchers.length > 0);

            return (
              <div
                key={item.id}
                className="group flex flex-col justify-between bg-transparent transition-transform duration-200 hover:-translate-y-0.5"
              >
                <div>
                  {/* Image (No heavy white box) */}
                  <div className="relative aspect-square w-full overflow-hidden rounded-xl bg-slate-100/60">
                    <Link to={`/products/${item.slug || item.id}`} className="block w-full h-full">
                      <img
                        src={item.coverImage}
                        alt={item.title}
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    </Link>

                    {/* Animated Gift / Bundle Badges */}
                    <div className="absolute bottom-2 left-2 flex items-center gap-1">
                      {item.bundleOffer?.enabled && (
                        <GreenParcelBoxBadge color="#00A88F" title="Bundle deal" />
                      )}
                      {item.giftOffer?.enabled && (
                        <BlueGiftBoxBadge color="#2563eb" title="Free gift included" />
                      )}
                    </div>
                  </div>

                  {/* Details */}
                  <div className="pt-2.5 space-y-1">
                    <Link
                      to={`/products/${item.slug || item.id}`}
                      className="text-xs sm:text-[13px] font-semibold text-[#0e4b5d] hover:text-[#c85a32] hover:underline no-underline line-clamp-2 leading-snug block"
                    >
                      {item.title}
                    </Link>

                    {/* Stars & Count */}
                    <div className="flex items-center gap-1 text-[11px]">
                      <div className="flex items-center text-amber-400">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <FiStar
                            key={s}
                            className={`text-[11px] ${
                              s <= Math.round(item.rating)
                                ? "fill-amber-400 text-amber-400"
                                : "text-slate-300"
                            }`}
                          />
                        ))}
                      </div>
                      <span className="text-slate-500 font-medium">
                        {item.reviewsCount.toLocaleString()}
                      </span>
                    </div>

                    {/* Best Seller / Deal Badge */}
                    <div className="flex flex-wrap items-center gap-1">
                      {item.isBestSeller && (
                        <span className="px-1.5 py-0.5 text-[10px] font-bold bg-[#c85a32] text-white rounded-sm">
                          #1 Best Seller
                        </span>
                      )}
                      {hasDeal && (
                        <span className="px-1.5 py-0.5 text-[10px] font-bold bg-[#0e4b5d] text-white rounded-sm">
                          Limited deal
                        </span>
                      )}
                    </div>

                    {/* Price & Typical */}
                    <div className="pt-0.5 flex flex-wrap items-baseline gap-1.5">
                      {pricing.discountPercent > 0 && (
                        <span className="text-xs font-bold text-[#c85a32]">
                          -{pricing.discountPercent}%
                        </span>
                      )}
                      <span className="text-sm sm:text-base font-black text-slate-900">
                        {formatPrice(pricing.priceUsd)}
                      </span>
                    </div>

                    {hasDiscount && (
                      <div className="text-[11px] text-slate-500">
                        Typical:{" "}
                        <span className="line-through">
                          {formatPrice(pricing.comparePriceUsd!)}
                        </span>
                      </div>
                    )}

                    {/* Voucher chip */}
                    {hasVoucher && (
                      <div className="pt-0.5">
                        <VoucherShimmerChip label={item.vouchers![0].badgeLabel || "Voucher"} />
                      </div>
                    )}

                    {/* Delivery & Location Fallback */}
                    <div className="text-[11px] text-slate-600 leading-tight pt-0.5">
                      <div>
                        Get it as soon as <strong className="text-slate-800">{etaLabel}</strong>
                      </div>
                      <div className="text-slate-500">
                        {pricing.isGeneralFallback
                          ? "General Price · Set location"
                          : pricing.shippingFeeUsd === 0
                          ? `Free shipping to ${pricing.locationLabel}`
                          : `${formatPrice(pricing.shippingFeeUsd)} shipping to ${pricing.locationLabel}`}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="pt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={() => onQuickAdd(item)}
                    title="Add to Cart"
                    aria-label="Add to Cart"
                    className="w-8 h-8 rounded-full bg-[#0e4b5d]/10 hover:bg-[#0e4b5d] text-[#0e4b5d] hover:text-white text-sm font-bold transition-colors cursor-pointer inline-flex items-center justify-center border border-[#0e4b5d]/20"
                  >
                    <FiShoppingCart />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setPage((p) => (p + 1) % totalPages)}
          disabled={totalPages <= 1}
          aria-label={`Next ${title}`}
          className="hidden sm:flex w-9 h-9 rounded-lg border border-slate-300 bg-white/90 hover:bg-slate-100 disabled:opacity-35 text-slate-700 items-center justify-center shrink-0 cursor-pointer shadow-2xs"
        >
          <FiChevronRight className="text-base" />
        </button>
      </div>

      {/* Mobile Prev / Next controls */}
      {totalPages > 1 && (
        <div className="flex sm:hidden items-center justify-center gap-3 mt-3">
          <button
            type="button"
            onClick={() => setPage((p) => (p - 1 + totalPages) % totalPages)}
            className="px-3 py-1 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-700"
          >
            &lt; Prev
          </button>
          <span className="text-xs text-slate-500 font-semibold">
            {safePage + 1} / {totalPages}
          </span>
          <button
            type="button"
            onClick={() => setPage((p) => (p + 1) % totalPages)}
            className="px-3 py-1 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-700"
          >
            Next &gt;
          </button>
        </div>
      )}
    </section>
  );
}

interface UnifiedRelatedProductsProps {
  product?: UnifiedProduct;
  allProducts?: UnifiedProduct[];
  relatedProducts?: UnifiedProduct[];
  onQuickAdd: (product: UnifiedProduct) => void;
  isOperator?: boolean;
  onOpenLinkingModal?: () => void;
}

export default function UnifiedRelatedProducts({
  product,
  allProducts = [],
  relatedProducts = [],
  onQuickAdd,
  isOperator = false,
  onOpenLinkingModal,
}: UnifiedRelatedProductsProps) {
  const relatedList = useMemo(() => {
    if (product && allProducts.length > 0) {
      return resolveRelatedUnifiedProducts(product, allProducts, "related", 18);
    }
    return relatedProducts;
  }, [product, allProducts, relatedProducts]);

  const similarList = useMemo(() => {
    if (product && allProducts.length > 0) {
      return resolveRelatedUnifiedProducts(product, allProducts, "similar", 18);
    }
    return relatedProducts;
  }, [product, allProducts, relatedProducts]);

  const dealsList = useMemo(() => {
    if (product && allProducts.length > 0) {
      return resolveRelatedUnifiedProducts(product, allProducts, "deals", 12);
    }
    return [];
  }, [product, allProducts]);

  const bestSellersList = useMemo(() => {
    if (product && allProducts.length > 0) {
      return resolveRelatedUnifiedProducts(product, allProducts, "bestsellers", 12);
    }
    return [];
  }, [product, allProducts]);

  if (relatedList.length === 0 && similarList.length === 0) return null;

  const manageTrigger = isOperator && onOpenLinkingModal && (
    <button
      type="button"
      onClick={onOpenLinkingModal}
      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-teal-50 hover:bg-teal-100 text-[#0e4b5d] border border-teal-200 font-bold text-[11px] cursor-pointer"
    >
      <FiLink className="text-[11px]" />
      <span>Link Products</span>
    </button>
  );

  return (
    <div className="w-full space-y-2">
      <PagedCarouselRow
        id="similar-section"
        title="Products related to this item"
        subtitle="Matched from linked items and product keywords"
        products={relatedList}
        onQuickAdd={onQuickAdd}
        rightAction={manageTrigger}
      />

      <PagedCarouselRow
        id="from-brand-section"
        title="Featured & similar items to consider"
        products={similarList}
        onQuickAdd={onQuickAdd}
      />

      {dealsList.length > 0 && (
        <PagedCarouselRow
          title="Deals on related products"
          products={dealsList}
          onQuickAdd={onQuickAdd}
        />
      )}

      {bestSellersList.length > 0 && (
        <PagedCarouselRow
          title="Best Sellers in Catalog"
          products={bestSellersList}
          onQuickAdd={onQuickAdd}
        />
      )}
    </div>
  );
}
