import { useMemo, useState } from "react";
import { Popover } from "antd";
import { FiCheck, FiSliders } from "react-icons/fi";
import {
  PROMO_GRADIENT_PRESETS,
  getPromoPaletteDisplayName,
  resolvePromoTicketStyle,
  type PromoGradientPreset,
  type PromoOfferItem,
  type PromoTicketPalette,
} from "../../../shared/promoHelpers";

/** Deterministic crisp SVG barcode inspired by perforated discount tickets */
export function PromoTicketBarcode({
  value,
  compact = false,
  muted = false,
  barColor,
  labelColor,
  className = "",
}: {
  value: string;
  compact?: boolean;
  muted?: boolean;
  barColor?: string;
  labelColor?: string;
  className?: string;
}) {
  const digits = (value || "1234567890").replace(/[^0-9A-Z]/gi, "") || "1234567890";
  const bars = useMemo(() => {
    const out: Array<{ x: number; w: number }> = [];
    let cursor = 0;
    const seed = digits.padEnd(14, "73915");
    for (let i = 0; i < 34; i++) {
      const code = seed.charCodeAt(i % seed.length) + i * 17;
      const barW = code % 5 === 0 ? 3 : code % 3 === 0 ? 2 : 1.2;
      const gap = code % 4 === 0 ? 2.4 : 1.5;
      out.push({ x: cursor, w: barW });
      cursor += barW + gap;
    }
    return { bars: out, totalWidth: cursor };
  }, [digits]);

  const fill = muted ? "#94A3B8" : barColor || "#1E293B";
  const textFill = labelColor || "rgba(15, 23, 42, 0.85)";

  return (
    <div className={`inline-flex flex-col items-start select-none ${className}`}>
      <svg
        viewBox={`0 0 ${Math.ceil(bars.totalWidth)} ${compact ? 26 : 34}`}
        className={compact ? "w-[88px] sm:w-[96px] h-[22px] sm:h-[24px]" : "w-[116px] h-[30px]"}
        aria-hidden="true"
      >
        {bars.bars.map((bar, idx) => (
          <rect
            key={idx}
            x={bar.x}
            y={0}
            width={bar.w}
            height={compact ? 26 : 34}
            fill={fill}
            rx={0.25}
          />
        ))}
      </svg>
      {!muted && (
        <span
          className="font-mono text-[9px] sm:text-[9.5px] font-bold tracking-[0.14em] mt-0.5 leading-none"
          style={{ color: textFill }}
        >
          {digits.slice(0, 10)}
        </span>
      )}
    </div>
  );
}

/** Compact perforated-ticket preview swatch for admin tables & pickers */
export function PromoTicketMiniSwatch({
  palette,
  badgeType = "featured",
  discountText,
  notchBgClass = "bg-white",
  size = "md",
}: {
  palette?: Partial<PromoTicketPalette> | null;
  badgeType?: PromoOfferItem["badgeType"];
  discountText?: string;
  notchBgClass?: string;
  size?: "sm" | "md";
}) {
  const style = resolvePromoTicketStyle(palette, badgeType);
  const dims = size === "sm" ? "w-[56px] h-[28px] rounded-md" : "w-[84px] h-[38px] rounded-lg";
  const stubW = size === "sm" ? "w-[13px]" : "w-[19px]";
  const notch = size === "sm" ? "w-2 h-2 -left-1" : "w-2.5 h-2.5 -left-[5px]";
  const notchR = size === "sm" ? "w-2 h-2 -right-1" : "w-2.5 h-2.5 -right-[5px]";

  return (
    <div
      className={`relative overflow-hidden flex shrink-0 select-none ${dims}`}
      style={{
        background: style.bodyBackground,
        boxShadow: `0 6px 14px -8px ${style.palette.accentGlow}, inset 0 0 0 1px rgba(15,23,42,0.06)`,
      }}
      aria-hidden="true"
    >
      <span className={`rounded-full absolute top-1/2 -translate-y-1/2 z-10 ${notchBgClass} ${notch}`} />
      <span className={`rounded-full absolute top-1/2 -translate-y-1/2 z-10 ${notchBgClass} ${notchR}`} />
      <span
        className={`h-full shrink-0 ${stubW}`}
        style={{
          background: style.stubBackground,
          borderRight: `1px solid ${style.stubDividerColor}`,
        }}
      />
      <span
        className="flex-1 flex items-center justify-center font-black tabular-nums leading-none px-1 truncate"
        style={{
          color: style.inkColor,
          fontSize: size === "sm" ? "9px" : "11px",
          textShadow: style.textShadow,
        }}
      >
        {discountText || "%"}
      </span>
    </div>
  );
}

/** 1-click admin popover to choose a preset gradient or jump straight to the custom gradient studio */
export function PromoTicketQuickColorPicker({
  card,
  onSelectPreset,
  onOpenCustomEditor,
  notchBgClass = "bg-white",
  busy = false,
  compact = false,
}: {
  card: PromoOfferItem;
  onSelectPreset: (preset: PromoGradientPreset) => void | Promise<void>;
  onOpenCustomEditor: () => void;
  notchBgClass?: string;
  busy?: boolean;
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const resolved = resolvePromoTicketStyle(card.palette, card.badgeType);
  const labelName = getPromoPaletteDisplayName(card.palette, card.badgeType);

  const stopsLabel = resolved.palette.bodyVia
    ? `${resolved.palette.bodyStart} → ${resolved.palette.bodyVia} → ${resolved.palette.bodyEnd}`
    : `${resolved.palette.bodyStart} → ${resolved.palette.bodyEnd}`;

  const content = (
    <div className="w-[296px] space-y-2.5" onClick={(e) => e.stopPropagation()}>
      <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-100">
        <div>
          <p className="text-xs font-bold text-slate-900 m-0">Ticket Color Gradient</p>
          <p className="text-[10px] text-slate-500 font-mono m-0 mt-0.5">
            {stopsLabel} · {resolved.palette.angle}°
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-1.5 max-h-[240px] overflow-y-auto pr-0.5">
        {PROMO_GRADIENT_PRESETS.map((preset) => {
          const pStyle = resolvePromoTicketStyle(preset.palette, preset.badgeType);
          const isActive =
            resolved.palette.presetId === preset.id ||
            (resolved.palette.bodyStart === preset.palette.bodyStart &&
              (resolved.palette.bodyVia || "") === (preset.palette.bodyVia || "") &&
              resolved.palette.bodyEnd === preset.palette.bodyEnd &&
              resolved.palette.stubStart === preset.palette.stubStart);

          return (
            <button
              key={preset.id}
              type="button"
              disabled={busy}
              onClick={() => {
                setOpen(false);
                void onSelectPreset(preset);
              }}
              className={`group relative rounded-lg p-1.5 text-left border transition-all cursor-pointer flex items-center gap-2 disabled:opacity-60 ${
                isActive
                  ? "border-slate-900 bg-slate-50 ring-1 ring-slate-900/15"
                  : "border-slate-200 bg-white hover:border-slate-400"
              }`}
            >
              <span
                className="relative w-10 h-6 rounded overflow-hidden flex shrink-0"
                style={{ background: pStyle.bodyBackground }}
                aria-hidden="true"
              >
                <span className="w-2.5 h-full shrink-0" style={{ background: pStyle.stubBackground }} />
              </span>
              <span className="text-[10.5px] font-semibold text-slate-800 leading-tight truncate flex-1">
                {preset.name}
              </span>
              {isActive && <FiCheck className="w-3 h-3 text-slate-900 shrink-0 stroke-[3]" />}
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={() => {
          setOpen(false);
          onOpenCustomEditor();
        }}
        className="w-full py-1.5 px-2.5 rounded-lg bg-[#0e4b5d] hover:bg-[#082a35] text-white text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer border-0 transition-colors"
      >
        <FiSliders className="w-3 h-3" />
        <span>Custom Hex Colors &amp; Angle…</span>
      </button>
    </div>
  );

  return (
    <Popover
      content={content}
      trigger="click"
      open={open}
      onOpenChange={setOpen}
      placement="bottomLeft"
      zIndex={1150}
    >
      <button
        type="button"
        onClick={(e) => e.stopPropagation()}
        disabled={busy}
        title={`Change ticket color gradient (${labelName})`}
        aria-label={`Change ticket color gradient for ${card.code}`}
        className={`group inline-flex items-center gap-2 rounded-lg border border-slate-200/90 hover:border-slate-400 bg-white transition-colors cursor-pointer text-left disabled:opacity-60 ${
          compact ? "p-1 pr-2" : "p-1.5 pr-2.5"
        }`}
      >
        <PromoTicketMiniSwatch
          palette={card.palette}
          badgeType={card.badgeType}
          discountText={card.discountDisplay.length > 6 ? "%" : card.discountDisplay}
          notchBgClass={notchBgClass}
          size={compact ? "sm" : "sm"}
        />
        <div className="min-w-0">
          <span className="block text-[10.5px] font-bold text-slate-800 leading-tight truncate max-w-[112px]">
            {labelName}
          </span>
          <span className="block text-[9.5px] text-slate-500 leading-tight">
            {resolved.palette.angle}° · Change
          </span>
        </div>
      </button>
    </Popover>
  );
}
