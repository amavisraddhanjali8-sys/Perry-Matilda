import { useRef, type KeyboardEvent } from "react";
import { Check } from "lucide-react";

export interface FolderTabItem {
  id: number;
  label: string;
  color: string;
  colorDark: string;
  colorLight: string;
  orbBg: string;
  completed: boolean;
}

interface FolderTabBarProps {
  tabs: FolderTabItem[];
  activeTab: number;
  completionPercent: number;
  onSelectTab: (tabId: number) => void;
}

export default function FolderTabBar({
  tabs,
  activeTab,
  completionPercent,
  onSelectTab,
}: FolderTabBarProps) {
  const btnRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const active = tabs.find((t) => t.id === activeTab) || tabs[0];
  const clampedPct = Math.max(0, Math.min(100, Math.round(completionPercent)));
  const fillColor = clampedPct === 100 ? "#8CC135" : active.color;

  const handleKeyDown = (e: KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      const next = (idx + 1) % tabs.length;
      onSelectTab(tabs[next].id);
      btnRefs.current[next]?.focus();
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      const prev = (idx - 1 + tabs.length) % tabs.length;
      onSelectTab(tabs[prev].id);
      btnRefs.current[prev]?.focus();
    }
  };

  return (
    <div className="w-full select-none">
      {/* Striped animated progress rail (inspired by reference top bar) */}
      <div className="mb-3 sm:mb-4 flex items-center gap-3 px-1">
        <div
          className="relative h-3.5 flex-1 rounded-full bg-slate-200/90 p-0.5 shadow-inner overflow-hidden"
          role="progressbar"
          aria-valuenow={clampedPct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Form progress"
        >
          <div className="h-full w-full rounded-full overflow-hidden form-stripe-track bg-white/80">
            <div
              className="h-full rounded-full form-stripe-fill shadow-sm"
              style={{
                width: `${clampedPct}%`,
                backgroundColor: fillColor,
              }}
            />
          </div>
        </div>
        <span
          className="text-xs font-extrabold tabular-nums tracking-tight shrink-0 transition-colors duration-300"
          style={{ color: clampedPct === 100 ? "#5F8F18" : active.colorDark }}
        >
          {clampedPct}%
        </span>
      </div>

      {/* Overlapping colorful folder-tab strip */}
      <div
        role="tablist"
        aria-label="Form sections"
        className="relative flex items-end overflow-x-auto no-scrollbar pl-2 sm:pl-4 pt-2"
      >
        {tabs.map((tab, idx) => {
          const isActive = tab.id === activeTab;
          const zIndex = isActive ? 30 : 20 - idx;

          return (
            <button
              key={tab.id}
              ref={(el) => {
                btnRefs.current[idx] = el;
              }}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-controls={`folder-panel-${tab.id}`}
              id={`folder-tab-${tab.id}`}
              tabIndex={isActive ? 0 : -1}
              onClick={() => onSelectTab(tab.id)}
              onKeyDown={(e) => handleKeyDown(e, idx)}
              style={{
                zIndex,
                backgroundImage: `linear-gradient(180deg, ${tab.colorLight} 0%, ${tab.color} 56%, ${tab.colorDark} 100%)`,
                transform: isActive ? "translateY(0px) scale(1.03)" : "translateY(5px)",
              }}
              className={`folder-tab-btn folder-tab-gloss no-btn-fx relative -mr-3.5 sm:-mr-5 first:ml-0 flex items-center justify-between gap-2 sm:gap-3 pl-4 sm:pl-6 pr-6 sm:pr-9 cursor-pointer border-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 ${
                isActive
                  ? "h-[46px] sm:h-[52px] shadow-[0_-4px_18px_-4px_rgba(15,23,42,0.28)]"
                  : "h-[42px] sm:h-[46px] opacity-95 hover:opacity-100 hover:-translate-y-0"
              } min-w-[116px] sm:min-w-[162px] shrink-0`}
            >
              <span className="relative z-10 text-[11px] sm:text-[13px] font-extrabold uppercase tracking-[0.06em] text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.22)] whitespace-nowrap">
                {tab.label}
              </span>

              {/* Signature glossy 3D orb indicator */}
              <span
                aria-hidden="true"
                className="relative z-10 flex h-5 w-5 sm:h-[22px] sm:w-[22px] items-center justify-center rounded-full shrink-0 transition-transform duration-300"
                style={{
                  background: tab.completed
                    ? "radial-gradient(circle at 35% 30%, #ffffff 0%, #dcfce7 55%, #86efac 100%)"
                    : isActive
                    ? "radial-gradient(circle at 35% 30%, #ffffff 0%, #e0f2fe 55%, rgba(255,255,255,0.6) 100%)"
                    : `radial-gradient(circle at 35% 30%, rgba(255,255,255,0.88) 0%, ${tab.orbBg} 68%, rgba(0,0,0,0.28) 100%)`,
                  boxShadow: isActive
                    ? "inset 0 2px 3px rgba(0,0,0,0.2), 0 0 0 2px rgba(255,255,255,0.65)"
                    : "inset 0 2px 3px rgba(0,0,0,0.34), 0 1px 0 rgba(255,255,255,0.45)",
                }}
              >
                {tab.completed ? (
                  <Check
                    className="h-3 w-3 sm:h-3.5 sm:w-3.5 stroke-[3.2] form-check-pop"
                    style={{ color: tab.colorDark }}
                  />
                ) : isActive ? (
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: tab.colorDark }}
                  />
                ) : null}
              </span>
            </button>
          );
        })}
      </div>

      {/* Matching colored horizontal rail merged directly into the white form card */}
      <div
        className="relative z-20 h-3.5 sm:h-4 w-full rounded-t-[18px] transition-colors duration-300 shadow-[inset_0_2px_2px_rgba(255,255,255,0.4),0_2px_6px_-2px_rgba(15,23,42,0.16)]"
        style={{
          backgroundImage: `linear-gradient(90deg, ${active.colorDark} 0%, ${active.color} 45%, ${active.colorLight} 100%)`,
        }}
      />
    </div>
  );
}
