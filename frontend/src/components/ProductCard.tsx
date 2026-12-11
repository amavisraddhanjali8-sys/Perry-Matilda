import React, { useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { App as AntdApp } from "antd";
import { FiEye, FiFileText, FiHeart } from "react-icons/fi";
import { useAuth } from "../Context/AuthContext";
import { buildSignupRedirectUrl } from "../utils/authHelpers";
import RequestQuoteModal from "./RequestQuoteModal";
import { useProductCardTheme } from "../utils/productCardTheme";
import {
  GreenParcelBoxBadge,
  BlueGiftBoxBadge,
} from "./ProductCardBadges";

type Props = {
  id: string;
  image: string;
  title: string;
  description: string;
  price?: number;
  originalPrice?: number;
  isBundleEligible?: boolean;
  isGiftEligible?: boolean;
};

function ProductCard({
  id,
  image,
  title,
  price = 45000,
  originalPrice = 52000,
  isBundleEligible = true,
  isGiftEligible = true,
}: Props) {
  const { message } = AntdApp.useApp();
  const { isLoggedIn } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const { theme: cardTheme } = useProductCardTheme();
  const [quoteModalOpen, setQuoteModalOpen] = useState(false);
  const [isWishlisted, setIsWishlisted] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);

  const discountPercent =
    originalPrice && originalPrice > price
      ? Math.round(((originalPrice - price) / originalPrice) * 100)
      : 14;

  const handleOpenDetail = () => {
    navigate(id ? `/products/${encodeURIComponent(id)}` : "/products");
  };

  const handleQuoteClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isLoggedIn) {
      message.info("Please create a customer account to request a quotation.");
      navigate(
        buildSignupRedirectUrl(
          `${location.pathname}${location.search}`,
          "quote"
        )
      );
      return;
    }
    setQuoteModalOpen(true);
  };

  const isTransparent = cardTheme.transparentSurface !== false;

  return (
    <div
      ref={cardRef}
      key={id}
      onClick={handleOpenDetail}
      style={
        isTransparent
          ? undefined
          : {
              backgroundColor: cardTheme.cardBg,
              borderColor: cardTheme.cardBorder,
            }
      }
      className={`group relative flex flex-col w-full max-w-[440px] rounded-none transition-all duration-200 cursor-pointer overflow-hidden ${
        isTransparent ? "bg-transparent border-0" : "border hover:shadow-lg"
      }`}
    >
      {/* 1. Flush Edge-to-Edge Image at Full Top */}
      <div className="relative w-full aspect-[4/3] overflow-hidden rounded-none shrink-0">
        <img
          src={image}
          alt={title}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover rounded-none transition-transform duration-500 ease-out group-hover:scale-105"
        />

        {/* Top Badges Overlay */}
        <div className="absolute top-2 left-2 flex flex-col gap-1 z-10">
          {discountPercent > 0 && (
            <span
              style={{ backgroundColor: cardTheme.discountBadgeBg || "#ef4444" }}
              className="px-2 py-0.5 rounded-none text-[11px] font-black text-white uppercase tracking-wider shadow-xs"
            >
              {discountPercent}% OFF
            </span>
          )}
        </div>

        {/* Top-Right Badges & Wishlist */}
        <div className="absolute top-2 right-2 flex items-center gap-1.5 z-10">
          {isBundleEligible && (
            <GreenParcelBoxBadge
              color={cardTheme.parcelColor}
              title="Bundle Package Eligible"
            />
          )}
          {isGiftEligible && (
            <BlueGiftBoxBadge
              color={cardTheme.giftColor}
              title="Gift Privilege Eligible"
            />
          )}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsWishlisted((prev) => !prev);
              message.success(
                !isWishlisted ? "Saved to wishlist" : "Removed from wishlist"
              );
            }}
            aria-label="Add to wishlist"
            className="w-7 h-7 rounded-none bg-white/85 backdrop-blur-xs flex items-center justify-center text-slate-600 hover:text-red-500 hover:bg-white shadow-xs cursor-pointer border border-white/70 transition-colors"
          >
            <FiHeart
              className={`text-xs ${
                isWishlisted ? "fill-red-500 text-red-500" : ""
              }`}
            />
          </button>
        </div>
      </div>

      {/* 2. Below Image: Price Only + Action Buttons (Title/desc/dots stripped) */}
      <div className={`flex flex-col justify-between flex-1 gap-2.5 ${isTransparent ? "pt-2.5 pb-1 px-0" : "p-3"}`}>
        <div className="flex items-baseline gap-2 pt-0.5">
          <span
            style={{ color: cardTheme.priceColor }}
            className="text-base sm:text-lg font-black tracking-tight"
          >
            LKR {price.toLocaleString()}
          </span>
          {originalPrice && originalPrice > price && (
            <span className="text-xs text-slate-400 line-through">
              LKR {originalPrice.toLocaleString()}
            </span>
          )}
        </div>

        {/* Buttons to Add / Quote or Buy / View */}
        <div className="grid grid-cols-2 gap-1.5 pt-1">
          <button
            type="button"
            onClick={handleQuoteClick}
            className="w-full py-2 px-2 rounded-none border border-slate-300/90 bg-transparent hover:bg-slate-900/5 text-slate-700 text-xs font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors"
          >
            <FiFileText className="text-xs" />
            <span className="truncate">Quote</span>
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleOpenDetail();
            }}
            style={{ backgroundColor: cardTheme.buttonBg }}
            className="w-full py-2 px-2 rounded-none text-white text-xs font-bold hover:brightness-110 flex items-center justify-center gap-1 cursor-pointer transition-all"
          >
            <FiEye className="text-xs" />
            <span className="truncate">Buy / View</span>
          </button>
        </div>
      </div>

      <RequestQuoteModal
        open={quoteModalOpen}
        onClose={() => setQuoteModalOpen(false)}
        productId={id}
        productName={title}
      />
    </div>
  );
}

export default ProductCard;