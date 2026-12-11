import React from "react";

/**
 * Animated Green Parcel Box (turning and hopping box)
 * Used when a product is selected for bundle or includes a bundle package.
 */
export const GreenParcelBoxBadge: React.FC<{
  color?: string;
  onClick?: (e: React.MouseEvent) => void;
  title?: string;
}> = ({ color = "#10b981", onClick, title = "Bundle Package Included! Click to view bundle" }) => {
  return (
    <div
      onClick={onClick}
      title={title}
      className="cursor-pointer group/parcel inline-flex items-center justify-center p-0.5"
    >
      <div
        className="animate-parcel-hop-turn relative flex items-center justify-center w-7 h-7 sm:w-8 sm:h-8 rounded-none shadow-md border border-white/80 transition-transform hover:scale-115"
        style={{
          background: `linear-gradient(135deg, ${color} 0%, #059669 100%)`,
        }}
      >
        {/* Cardboard Box parcel flaps & tape decoration */}
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="white"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="w-4 h-4 sm:w-4.5 sm:h-4.5 drop-shadow-xs"
        >
          {/* 3D Parcel Box paths */}
          <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" fill={color} fillOpacity="0.4" />
          <path d="m3.3 7 8.7 5 8.7-5" />
          <path d="M12 22V12" />
          <path d="m7.5 4.5 9 5.5" stroke="#fef08a" strokeWidth="2.2" strokeDasharray="2 1" />
        </svg>

        {/* Small corner label */}
        <span className="absolute -bottom-1 -right-1 bg-emerald-950 text-emerald-200 text-[7px] font-black px-1 rounded-none uppercase tracking-tighter">
          Bundle
        </span>
      </div>
    </div>
  );
};

/**
 * Animated Blue Gift Box
 * Used when a product has gift privilege or complimentary gift perk.
 */
export const BlueGiftBoxBadge: React.FC<{
  color?: string;
  onClick?: (e: React.MouseEvent) => void;
  title?: string;
}> = ({ color = "#2563eb", onClick, title = "Special Gift Included! Click to view" }) => {
  return (
    <div
      onClick={onClick}
      title={title}
      className="cursor-pointer group/gift inline-flex items-center justify-center p-0.5"
    >
      <div
        className="animate-gift-float relative flex items-center justify-center w-7 h-7 sm:w-8 sm:h-8 rounded-none shadow-md border border-white/80 transition-transform hover:scale-115"
        style={{
          background: `linear-gradient(135deg, ${color} 0%, #1d4ed8 100%)`,
        }}
      >
        {/* Gift Box with Ribbon & Bow */}
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="white"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="w-4 h-4 sm:w-4.5 sm:h-4.5 drop-shadow-xs"
        >
          <rect x="3" y="8" width="18" height="4" rx="0" fill={color} fillOpacity="0.5" />
          <path d="M12 8v13" stroke="#fef08a" strokeWidth="2.5" />
          <path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7" />
          <path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 4.8 0 0 1 12 8a4.8 4.8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5" stroke="#fef08a" strokeWidth="2" />
        </svg>

        {/* Small corner label */}
        <span className="absolute -bottom-1 -right-1 bg-blue-950 text-blue-200 text-[7px] font-black px-1 rounded-none uppercase tracking-tighter">
          Gift
        </span>
      </div>
    </div>
  );
};

/**
 * Animated Voucher / Coupon Badge for cards and detail views
 */
export const VoucherShimmerChip: React.FC<{
  label?: string;
  onClick?: (e: React.MouseEvent) => void;
}> = ({ label = "Save with voucher", onClick }) => {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold tracking-tight transition-transform hover:scale-[1.03] cursor-pointer shadow-xs animate-pulse border-0"
    >
      <span className="px-1 bg-white text-emerald-700 font-black text-[9px]">SAVE</span>
      <span>{label}</span>
    </button>
  );
};
