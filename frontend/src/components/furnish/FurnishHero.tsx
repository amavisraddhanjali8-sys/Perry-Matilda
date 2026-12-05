import React, { useState } from "react";
import { FiPlus, FiArrowRight, FiRotateCw, FiShoppingBag, FiCheck } from "react-icons/fi";
import { useFurniture } from "../../Context/useFurniture";

interface Hotspot {
  id: string;
  x: number; // percentage
  y: number; // percentage
  title: string;
  price: number;
  productId: string;
}

const HERO_HOTSPOTS: Hotspot[] = [
  {
    id: "h1",
    x: 48,
    y: 62,
    title: "Velvet Throw Blanket",
    price: 45.0,
    productId: "white-fabric-sofa",
  },
  {
    id: "h2",
    x: 32,
    y: 45,
    title: "Cloud 3-Seater Sofa",
    price: 890.0,
    productId: "white-fabric-sofa",
  },
  {
    id: "h3",
    x: 82,
    y: 58,
    title: "Aura Brass Accent Table",
    price: 210.0,
    productId: "halo-pedestal-table",
  },
];

export default function FurnishHero() {
  const { products, addToCart, open360View } = useFurniture();
  const [activeHotspot, setActiveHotspot] = useState<string | null>("h2");
  const [addedItem, setAddedItem] = useState<string | null>(null);

  const handleHotspotClick = (spot: Hotspot) => {
    setActiveHotspot(activeHotspot === spot.id ? null : spot.id);
  };

  const handleAddHotspotToCart = (spot: Hotspot) => {
    const p = products.find((prod) => prod.id === spot.productId) || products[0];
    addToCart(p, 1, p.colors[0]?.name);
    setAddedItem(spot.id);
    setTimeout(() => setAddedItem(null), 1800);
  };

  return (
    <section className="relative px-4 sm:px-6 lg:px-8 pt-4 pb-8 max-w-7xl mx-auto">
      {/* Outer Hero Shell with sculpted architectural curves & deep petrol background */}
      <div className="relative rounded-[36px] lg:rounded-[44px] overflow-hidden bg-gradient-to-br from-[#0a3542] via-[#0e4b5d] to-[#082a35] text-white shadow-2xl">
        {/* Decorative architectural cutout silhouettes matching Image 1 */}
        <div
          aria-hidden="true"
          className="absolute -top-12 -left-12 w-48 h-48 bg-white/5 rounded-full blur-2xl pointer-events-none"
        />
        <div
          aria-hidden="true"
          className="absolute bottom-0 right-0 w-80 h-80 bg-teal-400/10 rounded-full blur-3xl pointer-events-none"
        />

        {/* Hero Top Title & Statement */}
        <div className="relative z-10 pt-10 sm:pt-14 md:pt-16 pb-4 px-6 sm:px-12 md:px-16 text-center max-w-3xl mx-auto">
          <span className="inline-block text-xs sm:text-sm font-semibold tracking-widest uppercase text-cyan-300/90 mb-3">
            Spring 2026 Collection
          </span>
          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-white leading-[1.1] text-balance">
            Discover Your Perfect Space
          </h1>
          <p className="mt-3 sm:mt-4 text-sm sm:text-base text-cyan-100/80 max-w-xl mx-auto font-normal">
            Sculptural lounge seating, velvety textures, and timeless architectural silhouettes designed to elevate contemporary living.
          </p>
        </div>

        {/* Main Furniture Showcase Centerpiece with Draped Throw & Hotspots */}
        <div className="relative z-10 px-4 sm:px-8 md:px-12 pb-10 sm:pb-16 flex flex-col items-center">
          <div className="relative w-full max-w-5xl rounded-[28px] overflow-hidden group shadow-[0_20px_50px_rgba(0,0,0,0.35)] border border-white/10 bg-black/20">
            <img
              src="/assets/furnish/hero_furnish_teal_sofa_1796498688500.jpg"
              alt="Discover Your Perfect Space - Cream modern fabric sofa with draped teal velvet throw"
              className="w-full h-auto object-cover max-h-[580px] transition-transform duration-700 group-hover:scale-[1.01]"
              referrerPolicy="no-referrer"
            />

            {/* Subtle Gradient Scrim at Bottom */}
            <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent pointer-events-none" />

            {/* Interactive Hotspots matching Image 1 */}
            {HERO_HOTSPOTS.map((spot) => {
              const isActive = activeHotspot === spot.id;
              return (
                <div
                  key={spot.id}
                  style={{ left: `${spot.x}%`, top: `${spot.y}%` }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 z-20"
                >
                  {/* Pulse Ring Indicator */}
                  <button
                    type="button"
                    onClick={() => handleHotspotClick(spot)}
                    aria-label={`View ${spot.title}`}
                    className={`relative w-8 h-8 sm:w-10 sm:h-10 rounded-full flex items-center justify-center cursor-pointer transition-all ${
                      isActive
                        ? "bg-white text-[#0e4b5d] scale-110 shadow-lg ring-4 ring-cyan-400/50"
                        : "bg-white/80 backdrop-blur-md text-slate-800 hover:bg-white hover:scale-105"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className="absolute inset-0 rounded-full bg-white/40 animate-ping opacity-60"
                    />
                    <FiPlus
                      className={`text-sm sm:text-base font-bold transition-transform duration-200 ${
                        isActive ? "rotate-45" : "rotate-0"
                      }`}
                    />
                  </button>

                  {/* Hotspot Floating Tooltip Card */}
                  {isActive && (
                    <div className="absolute left-1/2 -translate-x-1/2 bottom-full mb-3 w-56 sm:w-64 bg-white/95 backdrop-blur-xl rounded-2xl p-3.5 shadow-2xl border border-slate-100 text-slate-900 z-30 animate-fadeIn">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-[11px] font-semibold text-cyan-700 uppercase tracking-wider">
                            Curated Piece
                          </p>
                          <h4 className="text-xs sm:text-sm font-bold text-slate-900 leading-snug mt-0.5">
                            {spot.title}
                          </h4>
                          <p className="text-sm sm:text-base font-extrabold text-[#0e4b5d] mt-1 tabular-nums">
                            ${spot.price.toFixed(2)}
                          </p>
                        </div>
                      </div>

                      <div className="mt-3 flex items-center gap-2 pt-2 border-t border-slate-100">
                        <button
                          type="button"
                          onClick={() => handleAddHotspotToCart(spot)}
                          className="flex-1 py-1.5 px-2.5 rounded-lg bg-[#0e4b5d] text-white text-xs font-semibold hover:bg-[#0a3542] transition-colors flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
                        >
                          {addedItem === spot.id ? (
                            <>
                              <FiCheck className="text-xs" />
                              <span>Added</span>
                            </>
                          ) : (
                            <>
                              <FiShoppingBag className="text-xs" />
                              <span>Add to Bag</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const p = products.find((prod) => prod.id === spot.productId);
                            if (p) open360View(p);
                          }}
                          title="Interactive 360° Studio View"
                          className="p-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 transition-colors flex items-center justify-center cursor-pointer"
                        >
                          <FiRotateCw className="text-xs" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}

            {/* Quick 360° Interactive Showroom Badge on Hero */}
            <div className="absolute bottom-4 left-4 sm:bottom-6 sm:left-6 z-20">
              <button
                type="button"
                onClick={() => open360View(products[0])}
                className="px-4 py-2 sm:px-5 sm:py-2.5 rounded-full bg-white/90 backdrop-blur-md text-slate-900 text-xs sm:text-sm font-semibold hover:bg-white transition-all shadow-lg flex items-center gap-2 cursor-pointer border border-white/40"
              >
                <FiRotateCw className="text-[#0e4b5d] animate-spin-slow" />
                <span>Experience 360° Showroom</span>
                <FiArrowRight className="text-xs text-slate-400" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
