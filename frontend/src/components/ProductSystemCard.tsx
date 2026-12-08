import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { App as AntdApp } from "antd";
import { FiCheck, FiColumns, FiHeart, FiShoppingBag } from "react-icons/fi";
import { useAuth } from "../Context/AuthContext";
import { useFurniture } from "../Context/useFurniture";
import { buildSignupRedirectUrl } from "../utils/authHelpers";
import RequestQuoteModal from "./RequestQuoteModal";
import { sanitizeDesignImages, type DesignItem } from "../../../shared/productCatalogHelpers";

interface ProductSystemCardProps {
  design: DesignItem;
  showCompareToggle?: boolean;
}

export default function ProductSystemCard({
  design,
  showCompareToggle = false,
}: ProductSystemCardProps) {
  const { message } = AntdApp.useApp();
  const { isLoggedIn } = useAuth();
  const {
    toggleWishlist,
    isInWishlist,
    addDesignToQuoteCart,
    compareIds,
    toggleCompare,
  } = useFurniture();
  const location = useLocation();
  const navigate = useNavigate();
  const [quoteModalOpen, setQuoteModalOpen] = useState(false);
  const [addedQuote, setAddedQuote] = useState(false);

  const images = sanitizeDesignImages(design.Design_Image);
  const detailPath = `/products/${encodeURIComponent(String(design.DesignID))}`;
  const isWish = isInWishlist(design.DesignID);
  const isCompared = compareIds.includes(String(design.DesignID));

  const handleRequestQuoteClick = () => {
    if (!isLoggedIn) {
      message.info("Please create a customer account to request a quotation.");
      navigate(
        buildSignupRedirectUrl(`${location.pathname}${location.search}`, "quote")
      );
      return;
    }
    setQuoteModalOpen(true);
  };

  const handleAddQuoteCart = () => {
    addDesignToQuoteCart(design.DesignID);
    setAddedQuote(true);
    message.success(`${design.Design_Name} added to your Quote Cart.`);
    window.setTimeout(() => setAddedQuote(false), 1800);
  };

  return (
    <>
      <article className="group bg-white rounded-md p-3 sm:p-3.5 border border-slate-200/90 hover:border-[#0e4b5d] hover:shadow-xs transition-all duration-200 flex flex-col justify-between">
        <div>
          {/* Top row: Category Kicker + Wishlist/Compare */}
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-[10px] font-bold text-slate-700 uppercase tracking-wider truncate bg-slate-100 px-1.5 py-0.5 rounded-sm">
              {design.Categories?.[0] || "Architectural"}
            </span>
            <div className="flex items-center gap-1 shrink-0">
              {showCompareToggle && (
                <button
                  type="button"
                  onClick={() => toggleCompare(design.DesignID)}
                  title={isCompared ? "Remove from comparison" : "Compare specs"}
                  className={`w-6 h-6 rounded-md flex items-center justify-center transition-colors cursor-pointer border ${
                    isCompared
                      ? "bg-[#0e4b5d] text-white border-[#0e4b5d]"
                      : "bg-slate-50 text-slate-400 hover:text-[#0e4b5d] hover:bg-slate-100 border-slate-200"
                  }`}
                >
                  <FiColumns className="text-xs" />
                </button>
              )}
              <button
                type="button"
                onClick={() => toggleWishlist(design.DesignID)}
                aria-label={`Save ${design.Design_Name} to favorites`}
                className={`w-6 h-6 rounded-md flex items-center justify-center transition-colors cursor-pointer border ${
                  isWish
                    ? "bg-red-50 text-red-500 border-red-200"
                    : "bg-slate-50 text-slate-400 hover:text-red-500 hover:bg-red-50 border-slate-200"
                }`}
              >
                <FiHeart className={`text-xs ${isWish ? "fill-current" : ""}`} />
              </button>
            </div>
          </div>

          {/* Minimal-radius Architectural Photo */}
          <Link
            to={detailPath}
            aria-label={`View full details for ${design.Design_Name}`}
            className="block relative aspect-[4/3] w-full rounded-md bg-slate-100 overflow-hidden mb-2.5"
          >
            <img
              src={images[0]}
              alt={design.Design_Name}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
          </Link>

          <Link
            to={detailPath}
            className="block text-sm font-bold text-slate-900 hover:text-[#0e4b5d] leading-snug line-clamp-1 no-underline transition-colors"
          >
            {design.Design_Name}
          </Link>

          {Number(design.price || 0) > 0 && (
            <div className="mt-1 text-xs font-extrabold text-[#0e4b5d] tabular-nums">
              From LKR {Number(design.price).toLocaleString()}
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center gap-2">
          <button
            type="button"
            onClick={handleRequestQuoteClick}
            className="flex-1 py-1.5 px-2.5 rounded-md bg-[#0e4b5d] hover:bg-[#09323e] text-white text-xs font-bold transition-colors cursor-pointer text-center"
          >
            Request Quote
          </button>
          <button
            type="button"
            onClick={handleAddQuoteCart}
            title="Add to Quote & Order Cart"
            aria-label={`Add ${design.Design_Name} to Quote Cart`}
            className={`w-8 h-8 rounded-md border flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
              addedQuote
                ? "bg-teal-600 border-teal-600 text-white"
                : "bg-slate-50 border-slate-200 text-slate-700 hover:border-[#0e4b5d] hover:text-[#0e4b5d]"
            }`}
          >
            {addedQuote ? <FiCheck className="text-xs" /> : <FiShoppingBag className="text-xs" />}
          </button>
        </div>
      </article>

      <RequestQuoteModal
        open={quoteModalOpen}
        onClose={() => setQuoteModalOpen(false)}
        productId={design.DesignID}
        productName={design.Design_Name}
        categoryName={design.Categories?.[0]}
      />
    </>
  );
}
