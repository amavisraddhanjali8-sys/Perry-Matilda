import React, { useState } from "react";
import { Modal } from "antd";
import { FiCheck, FiRotateCcw, FiShoppingCart, FiSliders } from "react-icons/fi";
import {
  useProductCardTheme,
  DEFAULT_PRODUCT_CARD_THEME,
  type ProductCardTheme,
} from "../utils/productCardTheme";
import {
  GreenParcelBoxBadge,
  BlueGiftBoxBadge,
} from "./ProductCardBadges";

interface ProductCardColorModalProps {
  open: boolean;
  onClose: () => void;
}

const PRESET_THEMES: { name: string; theme: Partial<ProductCardTheme> }[] = [
  {
    name: "Classic Innovista (Deep Teal)",
    theme: {
      cardBg: "#ffffff",
      cardBorder: "#e2e8f0",
      dealBg: "#fffdf5",
      dealBorder: "#f59e0b",
      buttonBg: "#0e4b5d",
      buttonText: "#ffffff",
      priceColor: "#0f172a",
      parcelColor: "#10b981",
      giftColor: "#2563eb",
    },
  },
  {
    name: "Obsidian Luxury (Dark Accents)",
    theme: {
      cardBg: "#ffffff",
      cardBorder: "#cbd5e1",
      dealBg: "#fef3c7",
      dealBorder: "#d97706",
      buttonBg: "#18181b",
      buttonText: "#ffffff",
      priceColor: "#09090b",
      parcelColor: "#059669",
      giftColor: "#1d4ed8",
    },
  },
  {
    name: "Terracotta & Warm Bronze",
    theme: {
      cardBg: "#fffdfb",
      cardBorder: "#fed7aa",
      dealBg: "#ffedd5",
      dealBorder: "#ea580c",
      buttonBg: "#c85a32",
      buttonText: "#ffffff",
      priceColor: "#7c2d12",
      parcelColor: "#15803d",
      giftColor: "#0284c7",
    },
  },
  {
    name: "Emerald Studio Architectural",
    theme: {
      cardBg: "#ffffff",
      cardBorder: "#a7f3d0",
      dealBg: "#ecfdf5",
      dealBorder: "#10b981",
      buttonBg: "#065f46",
      buttonText: "#ffffff",
      priceColor: "#064e3b",
      parcelColor: "#059669",
      giftColor: "#3b82f6",
    },
  },
];

export default function ProductCardColorModal({ open, onClose }: ProductCardColorModalProps) {
  const { theme, updateTheme, resetTheme } = useProductCardTheme();
  const [draft, setDraft] = useState<ProductCardTheme>(theme);
  const [savedSuccess, setSavedSuccess] = useState(false);

  // Sync draft whenever modal opens
  React.useEffect(() => {
    if (open) {
      setDraft(theme);
      setSavedSuccess(false);
    }
  }, [open, theme]);

  const handleChange = (key: keyof ProductCardTheme, val: string) => {
    const usesBoxSurface = key === "cardBg" || key === "cardBorder" || key === "dealBg";
    setDraft((prev) => ({
      ...prev,
      [key]: val,
      ...(usesBoxSurface ? { transparentSurface: false } : {}),
    }));
  };

  const handleApply = () => {
    updateTheme(draft);
    setSavedSuccess(true);
    setTimeout(() => {
      setSavedSuccess(false);
      onClose();
    }, 800);
  };

  const handleReset = () => {
    resetTheme();
    setDraft(DEFAULT_PRODUCT_CARD_THEME);
  };

  return (
    <Modal
      open={open}
      onCancel={onClose}
      footer={null}
      centered
      width={680}
      title={
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-none bg-[#0e4b5d] text-white flex items-center justify-center">
            <FiSliders className="text-sm" />
          </div>
          <div>
            <span className="font-extrabold text-base text-slate-900 block leading-tight">
              Product Card Theme &amp; Color Settings
            </span>
            <span className="text-[11px] text-slate-500 font-normal">
              Admin &amp; Permitted Roles: Customize border, background, deal accents, buttons &amp; badges.
            </span>
          </div>
        </div>
      }
    >
      <div className="space-y-5 pt-3">
        {/* Preset Schemes */}
        <div>
          <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-2">
            One-Click Curated Presets:
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {PRESET_THEMES.map((preset) => (
              <button
                key={preset.name}
                type="button"
                onClick={() => setDraft((prev) => ({ ...prev, ...preset.theme }))}
                className="p-2 border border-slate-200 rounded-none bg-slate-50 hover:bg-white text-left transition-colors cursor-pointer text-xs space-y-1"
              >
                <div className="flex items-center gap-1.5">
                  <span
                    className="w-3.5 h-3.5 rounded-none border border-slate-300"
                    style={{ backgroundColor: preset.theme.buttonBg }}
                  />
                  <span
                    className="w-3.5 h-3.5 rounded-none border border-slate-300"
                    style={{ backgroundColor: preset.theme.dealBorder }}
                  />
                  <span
                    className="w-3.5 h-3.5 rounded-none border border-slate-300"
                    style={{ backgroundColor: preset.theme.parcelColor }}
                  />
                </div>
                <div className="font-bold text-slate-800 leading-tight truncate">
                  {preset.name}
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Live Card Mini-Preview */}
        <div className="p-3 bg-slate-100/80 rounded-none border border-slate-200 space-y-2">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
            <span>Live Card Preview (Standard vs Special Deal):</span>
            <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.transparentSurface !== false}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, transparentSurface: e.target.checked }))
                }
                className="accent-[#0e4b5d] cursor-pointer"
              />
              <span>Borderless / No White Box</span>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {/* Standard Preview Card */}
            <div
              className="rounded-none p-2 space-y-2 flex flex-col justify-between"
              style={{
                backgroundColor: draft.transparentSurface !== false ? "transparent" : draft.cardBg,
                borderColor: draft.transparentSurface !== false ? "transparent" : draft.cardBorder,
                borderWidth: draft.transparentSurface !== false ? "0px" : "1px",
                borderStyle: "solid",
              }}
            >
              <div className="relative aspect-[4/3] bg-slate-200 w-full rounded-none overflow-hidden flex items-center justify-center">
                <span className="text-[10px] text-slate-500 font-bold">Image (Full Top)</span>
                <span className="absolute top-1 left-1 bg-red-600 text-white text-[9px] font-extrabold px-1">
                  15% OFF
                </span>
                <div className="absolute top-1 right-1 flex items-center gap-1">
                  <GreenParcelBoxBadge color={draft.parcelColor} />
                </div>
              </div>
              <div className="space-y-1.5 pt-1">
                <div className="text-xs font-black tabular-nums" style={{ color: draft.priceColor }}>
                  LKR 31,400 <span className="text-[10px] text-slate-400 line-through">LKR 44,600</span>
                </div>
                <button
                  type="button"
                  title="Add to Cart"
                  aria-label="Add to Cart"
                  className="w-7 h-7 text-xs font-bold rounded-full flex items-center justify-center"
                  style={{ backgroundColor: draft.buttonBg, color: draft.buttonText }}
                >
                  <FiShoppingCart />
                </button>
              </div>
            </div>

            {/* Deal Preview Card */}
            <div
              className="rounded-none p-2 space-y-2 flex flex-col justify-between"
              style={{
                backgroundColor: draft.transparentSurface !== false ? "transparent" : draft.dealBg,
                borderColor: draft.transparentSurface !== false ? "transparent" : draft.dealBorder,
                borderWidth: draft.transparentSurface !== false ? "0px" : "2px",
                borderStyle: "solid",
              }}
            >
              <div className="relative aspect-[4/3] bg-amber-100 w-full rounded-none overflow-hidden flex items-center justify-center">
                <span className="text-[10px] text-amber-800 font-bold">Special Deal Image</span>
                <span className="absolute top-1 left-1 bg-rose-600 text-white text-[9px] font-extrabold px-1">
                  50% OFF
                </span>
                <div className="absolute top-1 right-1 flex items-center gap-1">
                  <BlueGiftBoxBadge color={draft.giftColor} />
                </div>
              </div>
              <div className="space-y-1.5 pt-1">
                <div className="text-xs font-black tabular-nums" style={{ color: draft.priceColor }}>
                  LKR 19,700 <span className="text-[10px] text-slate-400 line-through">LKR 39,400</span>
                </div>
                <button
                  type="button"
                  className="w-full py-1 text-[10px] font-bold rounded-none flex items-center justify-center gap-1"
                  style={{ backgroundColor: draft.dealBorder, color: "#ffffff" }}
                >
                  Claim Flash Deal
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Color Pickers Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <label className="flex items-center justify-between p-2 border border-slate-200 bg-white rounded-none">
            <span className="font-semibold text-slate-700">Card Background</span>
            <input
              type="color"
              value={draft.cardBg}
              onChange={(e) => handleChange("cardBg", e.target.value)}
              className="w-8 h-8 rounded-none cursor-pointer border-0 p-0"
            />
          </label>

          <label className="flex items-center justify-between p-2 border border-slate-200 bg-white rounded-none">
            <span className="font-semibold text-slate-700">Card Border</span>
            <input
              type="color"
              value={draft.cardBorder}
              onChange={(e) => handleChange("cardBorder", e.target.value)}
              className="w-8 h-8 rounded-none cursor-pointer border-0 p-0"
            />
          </label>

          <label className="flex items-center justify-between p-2 border border-slate-200 bg-white rounded-none">
            <span className="font-semibold text-slate-700">Deal Card Background</span>
            <input
              type="color"
              value={draft.dealBg}
              onChange={(e) => handleChange("dealBg", e.target.value)}
              className="w-8 h-8 rounded-none cursor-pointer border-0 p-0"
            />
          </label>

          <label className="flex items-center justify-between p-2 border border-slate-200 bg-white rounded-none">
            <span className="font-semibold text-slate-700">Deal Card Border Accent</span>
            <input
              type="color"
              value={draft.dealBorder}
              onChange={(e) => handleChange("dealBorder", e.target.value)}
              className="w-8 h-8 rounded-none cursor-pointer border-0 p-0"
            />
          </label>

          <label className="flex items-center justify-between p-2 border border-slate-200 bg-white rounded-none">
            <span className="font-semibold text-slate-700">Action Button Background</span>
            <input
              type="color"
              value={draft.buttonBg}
              onChange={(e) => handleChange("buttonBg", e.target.value)}
              className="w-8 h-8 rounded-none cursor-pointer border-0 p-0"
            />
          </label>

          <label className="flex items-center justify-between p-2 border border-slate-200 bg-white rounded-none">
            <span className="font-semibold text-slate-700">Price Text Color</span>
            <input
              type="color"
              value={draft.priceColor}
              onChange={(e) => handleChange("priceColor", e.target.value)}
              className="w-8 h-8 rounded-none cursor-pointer border-0 p-0"
            />
          </label>

          <label className="flex items-center justify-between p-2 border border-slate-200 bg-white rounded-none">
            <span className="font-semibold text-slate-700">Green Parcel Box Color</span>
            <input
              type="color"
              value={draft.parcelColor}
              onChange={(e) => handleChange("parcelColor", e.target.value)}
              className="w-8 h-8 rounded-none cursor-pointer border-0 p-0"
            />
          </label>

          <label className="flex items-center justify-between p-2 border border-slate-200 bg-white rounded-none">
            <span className="font-semibold text-slate-700">Blue Gift Box Color</span>
            <input
              type="color"
              value={draft.giftColor}
              onChange={(e) => handleChange("giftColor", e.target.value)}
              className="w-8 h-8 rounded-none cursor-pointer border-0 p-0"
            />
          </label>
        </div>

        {/* Footer actions */}
        <div className="flex items-center justify-between pt-3 border-t border-slate-200">
          <button
            type="button"
            onClick={handleReset}
            className="px-3 py-1.5 border border-slate-200 rounded-none bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <FiRotateCcw className="text-[10px]" />
            <span>Reset Defaults</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-slate-300 rounded-none text-slate-700 text-xs font-bold hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleApply}
              className={`px-5 py-2 text-xs font-bold text-white rounded-none inline-flex items-center gap-1.5 cursor-pointer shadow-sm transition-all ${
                savedSuccess ? "bg-teal-600" : "bg-[#0e4b5d] hover:bg-[#09323e]"
              }`}
            >
              <FiCheck className="text-xs" />
              <span>{savedSuccess ? "Colors Saved!" : "Apply Colors"}</span>
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
