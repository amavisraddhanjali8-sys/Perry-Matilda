import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { FiX, FiHeart, FiTrash2, FiShoppingBag, FiArrowRight, FiBookmark, FiCheck } from "react-icons/fi";
import AxiosConfig from "../../Context/AxiosConfig";
import { useFurniture } from "../../Context/useFurniture";
import { useAuth } from "../../Context/AuthContext";
import { sanitizeDesignImages } from "../../../../shared/productCatalogHelpers";

export default function FurnishWishlistDrawer() {
  const navigate = useNavigate();
  const { isLoggedIn } = useAuth();
  const {
    wishlist,
    products,
    designProducts,
    toggleWishlist,
    addToCart,
    addDesignToQuoteCart,
    isWishlistOpen,
    setIsWishlistOpen,
  } = useFurniture();

  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState("");

  if (!isWishlistOpen) return null;

  const wishlistFurnish = products.filter((p) => wishlist.includes(p.id));
  const wishlistDesigns = designProducts.filter((d) => wishlist.includes(String(d.DesignID)));
  const totalCount = wishlistFurnish.length + wishlistDesigns.length;

  const handleSaveSnapshot = async () => {
    if (!isLoggedIn) {
      setIsWishlistOpen(false);
      navigate("/profile-login");
      return;
    }
    setSaving(true);
    setSavedNotice("");
    try {
      const items = [
        ...wishlistFurnish.map((p) => ({
          productId: p.id,
          productName: p.name,
          quantity: 1,
          unitPrice: p.price,
          image: p.image,
        })),
        ...wishlistDesigns.map((d) => ({
          productId: String(d.DesignID),
          productName: d.Design_Name,
          quantity: 1,
          unitPrice: Number(d.price || 0),
          image: sanitizeDesignImages(d.Design_Image)[0],
        })),
      ];
      await AxiosConfig.post("/api/v1/commerce/cart/save", {
        title: `Saved Wishlist (${items.length} items)`,
        items,
      });
      setSavedNotice("Favorites synced to your account!");
      setTimeout(() => setSavedNotice(""), 3000);
    } catch {
      setSavedNotice("Could not sync favorites right now.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex justify-end"
      onClick={() => setIsWishlistOpen(false)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-white h-full shadow-2xl flex flex-col justify-between overflow-hidden animate-slideInRight"
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FiHeart className="text-xl text-[#c85a32] fill-current" />
            <h3 className="text-lg font-bold text-slate-900">
              Saved Favorites ({totalCount || wishlist.length})
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setIsWishlistOpen(false)}
            className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center transition-colors cursor-pointer"
            aria-label="Close wishlist"
          >
            <FiX className="text-lg" />
          </button>
        </div>

        {/* List of saved products */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {wishlistFurnish.length === 0 && wishlistDesigns.length === 0 ? (
            <div className="py-16 text-center text-slate-400 space-y-3">
              <FiHeart className="text-5xl mx-auto text-slate-300" />
              <p className="text-sm font-medium">No items saved to your favorites yet.</p>
              <button
                type="button"
                onClick={() => {
                  setIsWishlistOpen(false);
                  navigate("/shop");
                }}
                className="text-xs font-bold text-[#0e4b5d] hover:underline cursor-pointer"
              >
                Explore Showroom Catalog
              </button>
            </div>
          ) : (
            <>
              {wishlistFurnish.map((prod) => (
                <div
                  key={prod.id}
                  className="flex items-center gap-4 p-3 bg-[#f6f7f9] rounded-2xl border border-slate-100"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setIsWishlistOpen(false);
                      navigate(`/product/${prod.id}`);
                    }}
                    className="w-16 h-16 rounded-xl bg-white p-1 border border-slate-200 shrink-0 overflow-hidden flex items-center justify-center cursor-pointer"
                  >
                    <img
                      src={prod.image}
                      alt={prod.name}
                      className="w-full h-full object-contain"
                      referrerPolicy="no-referrer"
                    />
                  </button>

                  <div className="flex-1 min-w-0">
                    <button
                      type="button"
                      onClick={() => {
                        setIsWishlistOpen(false);
                        navigate(`/product/${prod.id}`);
                      }}
                      className="text-left text-xs sm:text-sm font-bold text-slate-900 hover:text-[#0e4b5d] truncate block w-full cursor-pointer"
                    >
                      {prod.name}
                    </button>
                    <p className="text-[11px] text-slate-500 font-medium">
                      {prod.designer} · {prod.category}
                    </p>
                    <p className="text-xs font-extrabold text-[#0e4b5d] tabular-nums mt-0.5">
                      ${prod.price.toFixed(2)}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        addToCart(prod, 1);
                        toggleWishlist(prod.id);
                      }}
                      className="p-2 rounded-lg bg-[#0e4b5d] text-white hover:bg-[#09323e] transition-colors cursor-pointer"
                      title="Move to Shopping Bag"
                    >
                      <FiShoppingBag className="text-sm" />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleWishlist(prod.id)}
                      className="p-2 rounded-lg text-slate-400 hover:text-red-500 transition-colors cursor-pointer"
                      title="Remove from favorites"
                    >
                      <FiTrash2 className="text-sm" />
                    </button>
                  </div>
                </div>
              ))}

              {wishlistDesigns.map((design) => {
                const imgs = sanitizeDesignImages(design.Design_Image);
                return (
                  <div
                    key={design.DesignID}
                    className="flex items-center gap-4 p-3 bg-[#f6f7f9] rounded-2xl border border-slate-100"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setIsWishlistOpen(false);
                        navigate(`/product/${design.DesignID}`);
                      }}
                      className="w-16 h-16 rounded-xl bg-white p-1 border border-slate-200 shrink-0 overflow-hidden flex items-center justify-center cursor-pointer"
                    >
                      <img
                        src={imgs[0]}
                        alt={design.Design_Name}
                        className="w-full h-full object-cover rounded-lg"
                        referrerPolicy="no-referrer"
                      />
                    </button>

                    <div className="flex-1 min-w-0">
                      <button
                        type="button"
                        onClick={() => {
                          setIsWishlistOpen(false);
                          navigate(`/product/${design.DesignID}`);
                        }}
                        className="text-left text-xs sm:text-sm font-bold text-slate-900 hover:text-[#0e4b5d] truncate block w-full cursor-pointer"
                      >
                        {design.Design_Name}
                      </button>
                      <p className="text-[11px] text-slate-500 font-medium truncate">
                        Architectural System · {design.Categories?.[0] || "Custom"}
                      </p>
                      <p className="text-xs font-extrabold text-[#0e4b5d] tabular-nums mt-0.5">
                        {Number(design.price || 0) > 0 ? `$${Number(design.price).toFixed(2)}` : "Trade Quote"}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          addDesignToQuoteCart(design.DesignID);
                          setIsWishlistOpen(false);
                          navigate("/OrderCart");
                        }}
                        className="p-2 rounded-lg bg-[#0e4b5d] text-white hover:bg-[#09323e] transition-colors cursor-pointer"
                        title="Add to Quote Cart"
                      >
                        <FiArrowRight className="text-sm" />
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleWishlist(design.DesignID)}
                        className="p-2 rounded-lg text-slate-400 hover:text-red-500 transition-colors cursor-pointer"
                        title="Remove from favorites"
                      >
                        <FiTrash2 className="text-sm" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </>
          )}
        </div>

        <div className="p-4 border-t border-slate-100 bg-slate-50 space-y-2.5">
          {(wishlistFurnish.length > 0 || wishlistDesigns.length > 0) && (
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveSnapshot}
              className="w-full py-2.5 px-4 rounded-xl bg-[#0e4b5d] hover:bg-[#09323e] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              {savedNotice ? <FiCheck /> : <FiBookmark />}
              <span>
                {saving ? "Syncing..." : isLoggedIn ? "Sync Favorites to Account" : "Sign In to Sync Favorites"}
              </span>
            </button>
          )}
          {savedNotice && <p className="text-[11px] text-center font-semibold text-teal-800">{savedNotice}</p>}
          <div className="text-center">
            <button
              type="button"
              onClick={() => {
                setIsWishlistOpen(false);
                navigate("/shop");
              }}
              className="text-xs font-bold text-[#0e4b5d] hover:underline cursor-pointer"
            >
              Continue Browsing Shop →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
