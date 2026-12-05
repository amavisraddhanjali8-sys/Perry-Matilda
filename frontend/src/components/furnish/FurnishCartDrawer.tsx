import React, { useState } from "react";
import {
  FiX,
  FiShoppingBag,
  FiTrash2,
  FiMinus,
  FiPlus,
  FiArrowRight,
  FiCheck,
} from "react-icons/fi";
import { useFurniture } from "../../Context/useFurniture";

export default function FurnishCartDrawer() {
  const {
    cart,
    cartCount,
    cartSubtotal,
    removeFromCart,
    updateCartQuantity,
    clearCart,
    isCartOpen,
    setIsCartOpen,
  } = useFurniture();

  const [checkoutComplete, setCheckoutComplete] = useState(false);

  if (!isCartOpen) return null;

  const freeShippingThreshold = 150;
  const progressPercent = Math.min(
    100,
    Math.round((cartSubtotal / freeShippingThreshold) * 100)
  );
  const remainingForFree = Math.max(0, freeShippingThreshold - cartSubtotal);

  const handleCheckout = () => {
    setCheckoutComplete(true);
    setTimeout(() => {
      setCheckoutComplete(false);
      clearCart();
      setIsCartOpen(false);
    }, 2500);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex justify-end"
      onClick={() => setIsCartOpen(false)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-white h-full shadow-2xl flex flex-col justify-between overflow-hidden animate-slideInRight"
      >
        {/* Drawer Header */}
        <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FiShoppingBag className="text-xl text-[#0e4b5d]" />
            <h3 className="text-lg font-bold text-slate-900">
              Shopping Bag ({cartCount})
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setIsCartOpen(false)}
            className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center transition-colors cursor-pointer"
            aria-label="Close cart"
          >
            <FiX className="text-lg" />
          </button>
        </div>

        {/* Free Shipping Progress Bar */}
        <div className="bg-[#f8fafc] px-6 py-3 border-b border-slate-100">
          <div className="flex items-center justify-between text-xs font-semibold mb-1.5">
            {remainingForFree > 0 ? (
              <span className="text-slate-600">
                Add <strong className="text-[#0e4b5d]">${remainingForFree.toFixed(2)}</strong> more for Free White Glove Shipping
              </span>
            ) : (
              <span className="text-emerald-700 font-bold flex items-center gap-1">
                <FiCheck /> You unlocked Free White Glove Shipping!
              </span>
            )}
            <span className="text-slate-400 tabular-nums">{progressPercent}%</span>
          </div>
          <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-teal-500 to-[#0e4b5d] transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        {/* Items List */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {cart.length === 0 ? (
            <div className="py-16 text-center text-slate-400 space-y-3">
              <FiShoppingBag className="text-5xl mx-auto text-slate-300" />
              <p className="text-sm font-medium">Your shopping bag is empty.</p>
              <button
                type="button"
                onClick={() => setIsCartOpen(false)}
                className="text-xs font-bold text-[#0e4b5d] hover:underline"
              >
                Browse Showroom
              </button>
            </div>
          ) : (
            cart.map((item) => (
              <div
                key={`${item.product.id}-${item.selectedColor}`}
                className="flex items-center gap-4 p-3 bg-slate-50/80 rounded-2xl border border-slate-100"
              >
                <div className="w-16 h-16 rounded-xl bg-white p-1 border border-slate-200 shrink-0 overflow-hidden flex items-center justify-center">
                  <img
                    src={item.product.image}
                    alt={item.product.name}
                    className="w-full h-full object-contain"
                  />
                </div>

                <div className="flex-1 min-w-0">
                  <h4 className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                    {item.product.name}
                  </h4>
                  <p className="text-[11px] text-slate-500 font-medium">
                    {item.selectedColor}
                  </p>
                  <p className="text-xs font-extrabold text-[#0e4b5d] tabular-nums mt-0.5">
                    ${(item.product.price * item.quantity).toFixed(2)}
                  </p>
                </div>

                {/* Quantity Stepper */}
                <div className="flex items-center gap-1.5 bg-white rounded-lg border border-slate-200 px-2 py-1">
                  <button
                    type="button"
                    onClick={() =>
                      updateCartQuantity(
                        item.product.id,
                        item.selectedColor,
                        item.quantity - 1
                      )
                    }
                    className="text-slate-500 hover:text-slate-900 p-0.5"
                    aria-label="Decrease quantity"
                  >
                    <FiMinus className="text-xs" />
                  </button>
                  <span className="text-xs font-bold text-slate-800 w-4 text-center tabular-nums">
                    {item.quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      updateCartQuantity(
                        item.product.id,
                        item.selectedColor,
                        item.quantity + 1
                      )
                    }
                    className="text-slate-500 hover:text-slate-900 p-0.5"
                    aria-label="Increase quantity"
                  >
                    <FiPlus className="text-xs" />
                  </button>
                </div>

                {/* Remove item */}
                <button
                  type="button"
                  onClick={() =>
                    removeFromCart(item.product.id, item.selectedColor)
                  }
                  className="text-slate-400 hover:text-red-500 p-1"
                  aria-label="Remove item"
                >
                  <FiTrash2 className="text-sm" />
                </button>
              </div>
            ))
          )}
        </div>

        {/* Checkout Summary & Action */}
        {cart.length > 0 && (
          <div className="p-6 border-t border-slate-100 bg-white space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-500">Subtotal</span>
              <span className="font-bold text-slate-900 tabular-nums">
                ${cartSubtotal.toFixed(2)}
              </span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-500">Estimated Delivery</span>
              <span className="font-semibold text-emerald-700">
                {remainingForFree === 0 ? "FREE" : "$25.00"}
              </span>
            </div>
            <div className="flex items-center justify-between text-base font-extrabold text-slate-900 pt-2 border-t border-slate-100">
              <span>Total</span>
              <span className="text-xl text-[#0e4b5d] tabular-nums">
                ${(cartSubtotal + (remainingForFree === 0 ? 0 : 25)).toFixed(2)}
              </span>
            </div>

            <button
              type="button"
              onClick={handleCheckout}
              disabled={checkoutComplete}
              className="w-full py-3.5 px-4 rounded-xl bg-[#0e4b5d] hover:bg-[#09323e] text-white font-bold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer shadow-md disabled:opacity-75"
            >
              {checkoutComplete ? (
                <span className="flex items-center gap-1.5 text-emerald-300">
                  <FiCheck className="text-lg" /> Order Placed Successfully!
                </span>
              ) : (
                <>
                  <span>Proceed to Checkout</span>
                  <FiArrowRight className="text-base" />
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
