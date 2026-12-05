import React, { useState, useEffect } from "react";
import {
  FiChevronLeft,
  FiHeart,
  FiRotateCw,
  FiMinus,
  FiPlus,
  FiCheck,
  FiShare2,
} from "react-icons/fi";
import { useFurniture } from "../../Context/useFurniture";

export default function Furnish360Modal() {
  const {
    active360Product,
    close360View,
    addToCart,
    isInWishlist,
    toggleWishlist,
  } = useFurniture();

  const [rotationAngle, setRotationAngle] = useState(0);
  const [selectedAngleIdx, setSelectedAngleIdx] = useState(0);
  const [selectedColor, setSelectedColor] = useState<string>("");
  const [quantity, setQuantity] = useState(1);
  const [isDragging, setIsDragging] = useState(false);
  const [dragStartX, setDragStartX] = useState(0);
  const [dragStartAngle, setDragStartAngle] = useState(0);
  const [added, setAdded] = useState(false);

  const product = active360Product;

  useEffect(() => {
    if (product) {
      setSelectedColor(product.colors[0]?.name || "Default");
      setQuantity(1);
      setRotationAngle(0);
      setSelectedAngleIdx(0);
    }
  }, [product]);

  if (!product) return null;

  const isWish = isInWishlist(product.id);

  // Drag / swipe handlers for rotating the chair 360 degrees
  const handlePointerDown = (e: React.PointerEvent) => {
    setIsDragging(true);
    setDragStartX(e.clientX);
    setDragStartAngle(rotationAngle);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging) return;
    const delta = e.clientX - dragStartX;
    const newAngle = (dragStartAngle + delta * 0.75 + 360) % 360;
    setRotationAngle(Math.round(newAngle));
  };

  const handlePointerUp = () => {
    setIsDragging(false);
  };

  const handleAngleSelect = (idx: number) => {
    setSelectedAngleIdx(idx);
    const targetDeg = product.angles[idx]?.rotationDeg ?? idx * 45;
    setRotationAngle(targetDeg);
  };

  const handleBuyNow = () => {
    addToCart(product, quantity, selectedColor);
    setAdded(true);
    setTimeout(() => {
      setAdded(false);
      close360View();
    }, 1200);
  };

  // Color filter/tint calculation for preview
  const currentColorObj = product.colors.find((c) => c.name === selectedColor);

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-md flex items-center justify-center p-0 sm:p-4 overflow-y-auto"
      onClick={close360View}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg min-h-screen sm:min-h-0 bg-[#f4f5f8] sm:rounded-[36px] overflow-hidden shadow-2xl flex flex-col justify-between relative animate-scaleUp"
      >
        {/* Top Controls Bar matching Image 2 Screen 2 */}
        <div className="pt-4 px-5 flex items-center justify-between z-20">
          <button
            type="button"
            onClick={close360View}
            className="w-11 h-11 rounded-full bg-white shadow-sm flex items-center justify-center text-slate-800 hover:bg-slate-50 transition-colors cursor-pointer border border-white"
            aria-label="Back to Catalog"
          >
            <FiChevronLeft className="text-xl" />
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (navigator.share) {
                  navigator.share({
                    title: product.name,
                    text: `Check out ${product.name} on Furnish!`,
                    url: window.location.href,
                  });
                }
              }}
              className="w-11 h-11 rounded-full bg-white shadow-sm flex items-center justify-center text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer border border-white"
              aria-label="Share"
            >
              <FiShare2 className="text-lg" />
            </button>

            <button
              type="button"
              onClick={() => toggleWishlist(product.id)}
              className="w-11 h-11 rounded-full bg-white shadow-sm flex items-center justify-center text-red-500 hover:bg-slate-50 transition-colors cursor-pointer border border-white"
              aria-label="Save to Wishlist"
            >
              <FiHeart
                className={`text-lg ${isWish ? "fill-current text-red-500" : "text-slate-400"}`}
              />
            </button>
          </div>
        </div>

        {/* 360° Interactive Showroom Pedestal Stage matching Image 2 */}
        <div
          className="relative px-6 py-6 flex flex-col items-center justify-center select-none cursor-grab active:cursor-grabbing touch-none"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
        >
          {/* Subtle Pedestal Ring under the furniture */}
          <div className="relative w-64 h-64 sm:w-72 sm:h-72 flex items-center justify-center">
            {/* Circular Orbit Ground Plate */}
            <div
              aria-hidden="true"
              className="absolute bottom-4 w-56 h-16 rounded-full border-2 border-slate-300/60 bg-white/40 shadow-inner -z-0"
              style={{
                transform: "perspective(400px) rotateX(65deg)",
              }}
            />

            {/* Rotating 3D Perspective Furniture Container */}
            <div
              className="relative z-10 w-full h-full flex items-center justify-center transition-transform duration-100 ease-out"
              style={{
                transform: `perspective(800px) rotateY(${rotationAngle}deg)`,
              }}
            >
              <img
                src={product.image}
                alt={product.name}
                className="w-48 h-48 sm:w-56 sm:h-56 object-contain drop-shadow-2xl transition-all"
                style={{
                  filter:
                    currentColorObj?.hex === "#22252a"
                      ? "brightness(0.7) contrast(1.1)"
                      : currentColorObj?.hex === "#164e63"
                        ? "hue-rotate(180deg) saturate(1.2)"
                        : "none",
                }}
                referrerPolicy="no-referrer"
              />
            </div>
          </div>

          {/* Rotation Angle Scrub Indicator `< • >` matching Image 2 */}
          <div className="mt-2 flex items-center gap-3 bg-white/80 backdrop-blur-md px-4 py-1.5 rounded-full shadow-xs border border-white text-xs font-semibold text-slate-600">
            <button
              type="button"
              onClick={() => setRotationAngle((prev) => (prev - 45 + 360) % 360)}
              className="p-1 hover:text-slate-900 cursor-pointer"
              title="Rotate Left"
            >
              ◀
            </button>
            <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
              <FiRotateCw className="text-teal-700 animate-spin-slow" />
              <span>Drag to rotate · {rotationAngle}°</span>
            </div>
            <button
              type="button"
              onClick={() => setRotationAngle((prev) => (prev + 45) % 360)}
              className="p-1 hover:text-slate-900 cursor-pointer"
              title="Rotate Right"
            >
              ▶
            </button>
          </div>
        </div>

        {/* Slide-Up Bottom Card matching Image 2 Screen 2 */}
        <div className="bg-white rounded-t-[36px] sm:rounded-b-[36px] p-6 shadow-[0_-12px_40px_rgba(15,23,42,0.12)] border border-white space-y-4">
          {/* Title, Designer and Rating */}
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 leading-tight">
                {product.name}
              </h2>
              <p className="text-xs sm:text-sm font-medium text-slate-400 mt-0.5">
                {product.designer}
              </p>
            </div>

            {/* Amber Star Rating Badge matching Image 2 */}
            <div className="flex items-center gap-1 bg-amber-50 text-amber-800 px-2.5 py-1 rounded-xl text-xs font-bold border border-amber-100 shrink-0">
              <span className="text-amber-500">★</span>
              <span>{product.rating.toFixed(1).replace(".", ",")}</span>
            </div>
          </div>

          {/* Description Prose matching Image 2 */}
          <p className="text-xs sm:text-sm text-slate-500 leading-relaxed font-normal">
            {product.description}
          </p>

          {/* 3 View Angle Thumbnails matching Image 2 */}
          <div className="pt-1">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-2">
              Viewing Angles
            </span>
            <div className="flex items-center gap-3">
              {[0, 1, 2].map((idx) => {
                const angle = product.angles[idx] || {
                  label: `Angle ${idx + 1}`,
                  image: product.image,
                };
                const isSelected = selectedAngleIdx === idx;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleAngleSelect(idx)}
                    className={`w-16 h-16 rounded-2xl bg-[#f7f8fa] p-1.5 border-2 transition-all cursor-pointer flex items-center justify-center overflow-hidden ${
                      isSelected
                        ? "border-[#ff5a36] shadow-sm scale-105"
                        : "border-transparent hover:border-slate-200"
                    }`}
                  >
                    <img
                      src={angle.image}
                      alt={angle.label}
                      className="w-full h-full object-contain"
                      style={{
                        transform: `rotate(${idx * 30}deg)`,
                      }}
                      referrerPolicy="no-referrer"
                    />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Color Swatches and Quantity Selector */}
          <div className="pt-2 flex items-center justify-between border-t border-slate-100">
            {/* Color Swatches matching Image 2 */}
            <div className="flex items-center gap-2.5">
              <span className="text-xs font-bold text-slate-700">Color</span>
              <div className="flex items-center gap-2">
                {product.colors.map((color) => {
                  const isColorActive = selectedColor === color.name;
                  return (
                    <button
                      key={color.name}
                      type="button"
                      onClick={() => setSelectedColor(color.name)}
                      className={`w-6 h-6 rounded-full transition-transform cursor-pointer relative flex items-center justify-center ${
                        isColorActive
                          ? "ring-2 ring-offset-2 ring-slate-800 scale-110"
                          : "opacity-80 hover:opacity-100"
                      }`}
                      style={{ backgroundColor: color.hex }}
                      title={color.name}
                      aria-label={`Select ${color.name}`}
                    />
                  );
                })}
              </div>
            </div>

            {/* Quantity Stepper matching Image 2 */}
            <div className="flex items-center gap-3 bg-slate-100 rounded-full px-3 py-1 text-xs font-bold text-slate-800">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="w-5 h-5 rounded-full flex items-center justify-center hover:bg-slate-200 cursor-pointer"
                aria-label="Decrease quantity"
              >
                <FiMinus className="text-xs" />
              </button>
              <span className="tabular-nums font-bold w-4 text-center">
                {quantity}
              </span>
              <button
                type="button"
                onClick={() => setQuantity((q) => q + 1)}
                className="w-5 h-5 rounded-full flex items-center justify-center hover:bg-slate-200 cursor-pointer"
                aria-label="Increase quantity"
              >
                <FiPlus className="text-xs" />
              </button>
            </div>
          </div>

          {/* Sticky Bottom Action Bar with Price & Vibrant "Buy now" Button */}
          <div className="pt-3 flex items-center justify-between gap-4 border-t border-slate-100">
            <div>
              <span className="text-2xl sm:text-3xl font-black text-slate-900 tabular-nums">
                ${(product.price * quantity).toFixed(2)}
              </span>
            </div>

            <button
              type="button"
              onClick={handleBuyNow}
              className="flex-1 max-w-[200px] h-12 rounded-2xl bg-[#ff5a36] hover:bg-[#e04b2b] text-white font-extrabold text-sm flex items-center justify-center shadow-lg shadow-[#ff5a36]/30 active:scale-95 transition-all cursor-pointer"
            >
              {added ? (
                <span className="flex items-center gap-1.5">
                  <FiCheck className="text-base" /> Added to Cart!
                </span>
              ) : (
                "Buy now"
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
