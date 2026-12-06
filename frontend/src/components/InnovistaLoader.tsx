export interface InnovistaLoaderProps {
  size?: "sm" | "md" | "lg";
  className?: string;
  label?: string;
}

const SIZE_MAP = {
  sm: {
    container: "px-3.5 py-2.5 rounded-xl min-w-[144px]",
    wordmark: "text-[22px] leading-[0.9]",
    reg: "text-[9px] ml-0.5 self-end mb-0.5",
    tagline: "text-[9.5px] mt-1",
    barWrap: "w-28 h-[2.5px] mt-2",
    labelClass: "text-[10px] mt-1.5",
    showTagline: false,
  },
  md: {
    container: "px-5 py-3.5 rounded-2xl min-w-[196px]",
    wordmark: "text-[30px] leading-[0.9]",
    reg: "text-[11px] ml-1 self-end mb-1",
    tagline: "text-[11px] mt-1.5",
    barWrap: "w-36 h-[3px] mt-2.5",
    labelClass: "text-[11px] mt-2",
    showTagline: true,
  },
  lg: {
    container: "px-7 py-5 rounded-3xl min-w-[260px]",
    wordmark: "text-[40px] sm:text-[44px] leading-[0.88]",
    reg: "text-[13px] ml-1 self-end mb-1.5",
    tagline: "text-[13.5px] sm:text-[14.5px] mt-2",
    barWrap: "w-48 sm:w-56 h-[3.5px] mt-3",
    labelClass: "text-xs mt-2.5",
    showTagline: true,
  },
} as const;

const WORDMARK_FONT = "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif";

export function InnovistaLoader({
  size = "lg",
  className = "",
  label = "Loading Perry Matilda",
}: InnovistaLoaderProps) {
  const cfg = SIZE_MAP[size];

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={label}
      data-testid="innovista-loader"
      className={`inline-flex flex-col items-center justify-center select-none bg-white/95 backdrop-blur-md border border-slate-200/80 shadow-[0_14px_38px_-14px_rgba(14,75,93,0.22)] ${cfg.container} ${className}`}
    >
      {/* Stacked Perry Matilda Wordmark with Typing Motion Reveal */}
      <div
        className="flex flex-col items-start"
        style={{ fontFamily: WORDMARK_FONT }}
      >
        {/* Line 1: perry */}
        <span className={`relative inline-block font-extrabold tracking-[-0.045em] whitespace-nowrap ${cfg.wordmark}`}>
          <span className="invisible pr-1.5" aria-hidden="true">
            perry
          </span>
          <span className="innovista-type-1 absolute inset-y-0 left-0 overflow-hidden whitespace-nowrap inline-block">
            <span className="pr-1 bg-gradient-to-br from-[#00C4A7] via-[#00A68D] to-[#008773] bg-clip-text text-transparent">
              perry
            </span>
          </span>
        </span>

        {/* Line 2: matilda.® */}
        <span className="inline-flex items-baseline">
          <span className={`relative inline-block font-extrabold tracking-[-0.045em] whitespace-nowrap ${cfg.wordmark}`}>
            <span className="invisible pr-1.5" aria-hidden="true">
              matilda.
            </span>
            <span className="innovista-type-2 absolute inset-y-0 left-0 overflow-hidden whitespace-nowrap inline-block">
              <span className="pr-1 bg-gradient-to-br from-[#00C4A7] via-[#00A68D] to-[#008773] bg-clip-text text-transparent">
                matilda.
              </span>
            </span>
          </span>
          <span
            aria-hidden="true"
            className={`innovista-type-reg font-bold text-[#009982] ${cfg.reg}`}
          >
            ®
          </span>
        </span>

        {/* Line 3: Tagline */}
        {cfg.showTagline && (
          <span className={`relative inline-block font-medium tracking-[-0.015em] whitespace-nowrap text-[#1B5E54] ${cfg.tagline}`}>
            <span className="invisible pr-1.5" aria-hidden="true">
              beautiful homes. beautiful lives
            </span>
            <span className="innovista-type-tagline absolute inset-y-0 left-0 overflow-hidden whitespace-nowrap inline-block pr-1">
              beautiful homes. beautiful lives
            </span>
          </span>
        )}
      </div>

      {/* Smooth Buffering Track */}
      <div
        aria-hidden="true"
        className={`relative overflow-hidden rounded-full bg-slate-100 ${cfg.barWrap}`}
      >
        <div className="innovista-buffer-beam absolute inset-y-0 left-0 w-1/2 rounded-full bg-gradient-to-r from-[#0e4b5d] via-[#00A68D] to-[#c85a32]" />
      </div>

      {size === "lg" && label && (
        <span className={`font-medium tracking-wide text-slate-500 ${cfg.labelClass}`}>
          {label}…
        </span>
      )}
    </div>
  );
}

export function InnovistaSpinIndicator() {
  return (
    <span className="innovista-spin-indicator inline-flex items-center justify-center">
      <InnovistaLoader size="sm" label="Buffering Perry Matilda" />
    </span>
  );
}

export default InnovistaLoader;
