import { useCallback, useEffect, useMemo, useState } from "react";
import { App as AntdApp } from "antd";
import {
  FiCalendar,
  FiClock,
  FiEye,
  FiPlus,
  FiRefreshCw,
  FiSave,
  FiShield,
  FiSliders,
  FiStar,
  FiTrash2,
} from "react-icons/fi";
import AdminPortalShell from "../../components/AdminPortalShell";
import {
  SeasonalParticleCanvas,
  SeasonalRibbonPreview,
} from "../../components/SeasonalEffectsOverlay";
import { authFetch } from "../../utils/adminPortalHelpers";
import {
  DEFAULT_SEASONAL_EFFECTS_CONFIG,
  SEASONAL_EFFECTS_UPDATED_EVENT,
  SEASON_TYPE_META,
  createDefaultSeasonalRule,
  getEffectiveMotionSettings,
  isSeasonalRuleActiveAt,
  normalizeSeasonalEffectsConfig,
  type RibbonVisualStyle,
  type SeasonEffectType,
  type SeasonalActivationMode,
  type SeasonalEffectRule,
  type SeasonalEffectsSystemConfig,
} from "../../../../shared/seasonalEffectsHelpers";

const SEASON_TYPES = Object.keys(SEASON_TYPE_META) as SeasonEffectType[];
const RIBBON_STYLES: Array<{ value: RibbonVisualStyle; label: string }> = [
  { value: "garland", label: "Festive Garland Trim" },
  { value: "shimmer", label: "Soft Shimmer Glow" },
  { value: "marquee", label: "Banner Ribbon" },
  { value: "minimal", label: "Minimal Clean Strip" },
];

function toDatetimeLocalValue(iso: string): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return "";
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function AdminSeasonalEffects() {
  const { message } = AntdApp.useApp();
  const [config, setConfig] = useState<SeasonalEffectsSystemConfig>(
    DEFAULT_SEASONAL_EFFECTS_CONFIG
  );
  const [selectedRuleId, setSelectedRuleId] = useState<string>(
    DEFAULT_SEASONAL_EFFECTS_CONFIG.rules[0]?.id || ""
  );
  const [activeTab, setActiveTab] = useState<"schedule" | "motion" | "ribbons">("schedule");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const loadConfig = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/v1/seasonal-effects");
      if (res.ok) {
        const data = (await res.json()) as { config?: SeasonalEffectsSystemConfig };
        if (data?.config) {
          const normalized = normalizeSeasonalEffectsConfig(data.config);
          setConfig(normalized);
          setSelectedRuleId((prev) =>
            normalized.rules.some((r) => r.id === prev)
              ? prev
              : normalized.rules[0]?.id || ""
          );
        }
      }
    } catch {
      message.error("Could not load seasonal effects configuration.");
    } finally {
      setLoading(false);
    }
  }, [message]);

  useEffect(() => {
    void loadConfig();
  }, [loadConfig]);

  const selectedRule = useMemo(
    () => config.rules.find((r) => r.id === selectedRuleId) || config.rules[0] || null,
    [config.rules, selectedRuleId]
  );

  const effectiveMotion = useMemo(
    () => (selectedRule ? getEffectiveMotionSettings(selectedRule.motion) : null),
    [selectedRule]
  );

  const updateSelectedRule = (updater: (rule: SeasonalEffectRule) => SeasonalEffectRule) => {
    if (!selectedRule) return;
    setConfig((prev) => ({
      ...prev,
      rules: prev.rules.map((r) => (r.id === selectedRule.id ? updater(r) : r)),
    }));
  };

  const handleAddSeason = (seasonType: SeasonEffectType = "christmas") => {
    const newId = `season-${seasonType}-${Date.now().toString(36)}`;
    const now = new Date();
    const in14Days = new Date(now.getTime() + 14 * 86400_000);
    const created = createDefaultSeasonalRule(seasonType, {
      id: newId,
      name: `${SEASON_TYPE_META[seasonType].label} Event`,
      startAt: now.toISOString(),
      endAt: in14Days.toISOString(),
      priority: 90,
    });
    setConfig((prev) => ({
      ...prev,
      rules: [created, ...prev.rules],
    }));
    setSelectedRuleId(created.id);
    setActiveTab("schedule");
    message.info(`Added "${created.name}". Click Save & Publish to go live.`);
  };

  const handleDeleteRule = (id: string) => {
    if (confirmDeleteId !== id) {
      setConfirmDeleteId(id);
      return;
    }
    setConfig((prev) => {
      const nextRules = prev.rules.filter((r) => r.id !== id);
      if (selectedRuleId === id) {
        setSelectedRuleId(nextRules[0]?.id || "");
      }
      return {
        ...prev,
        rules: nextRules,
        forcedRuleId: prev.forcedRuleId === id ? null : prev.forcedRuleId,
      };
    });
    setConfirmDeleteId(null);
    message.info("Rule removed from schedule. Click Save & Publish to apply.");
  };

  const handleSaveAll = async () => {
    setSaving(true);
    try {
      const res = await authFetch("/api/v1/seasonal-effects", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(config),
      });
      const data = (await res.json().catch(() => ({}))) as {
        message?: string;
        config?: SeasonalEffectsSystemConfig;
      };
      if (!res.ok) {
        message.error(data?.message || "Failed to save seasonal effects settings.");
        return;
      }
      if (data?.config) {
        setConfig(normalizeSeasonalEffectsConfig(data.config));
      }
      window.dispatchEvent(new CustomEvent(SEASONAL_EFFECTS_UPDATED_EVENT));
      message.success(data?.message || "Seasonal effects & ribbons published live!");
    } catch {
      message.error("Network error saving seasonal effects.");
    } finally {
      setSaving(false);
    }
  };

  const now = new Date();
  const activeCount = config.rules.filter((r) => isSeasonalRuleActiveAt(r, now)).length;

  return (
    <AdminPortalShell
      sectionTitle="Seasonal Effects, Eye-Safe Motion & Ribbons Scheduler"
      sectionSubtitle="Schedule automatic seasonal snow, lanterns, blossoms, and header/footer ribbons with calm, less-harmful motion & circle controls."
      stats={[
        { label: "Scheduled Events", value: config.rules.length, tone: "navy" },
        { label: "Active Right Now", value: activeCount, tone: activeCount > 0 ? "green" : "default" },
        { label: "Master Engine", value: config.masterEnabled ? "ON" : "PAUSED", tone: config.masterEnabled ? "green" : "red" },
      ]}
      actions={[
        {
          label: "Reload",
          icon: <FiRefreshCw />,
          onClick: () => void loadConfig(),
          disabled: loading,
        },
        {
          label: "Add Seasonal Event",
          icon: <FiPlus />,
          onClick: () => handleAddSeason("christmas"),
        },
      ]}
      primaryAction={{
        label: saving ? "Saving..." : "Save & Publish Live",
        icon: <FiSave />,
        loading: saving,
        onClick: () => void handleSaveAll(),
      }}
    >
      <div className="space-y-6">
        {/* Global Controls & Eye-Safety Strip */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs">
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-center">
            <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
              <div>
                <span className="text-xs font-bold text-slate-900 block">Master Seasonal Engine</span>
                <span className="text-[11px] text-slate-500">Auto-activate scheduled events</span>
              </div>
              <input
                type="checkbox"
                checked={config.masterEnabled}
                onChange={(e) => setConfig((p) => ({ ...p, masterEnabled: e.target.checked }))}
                className="w-4 h-4 accent-[#0e4b5d]"
              />
            </label>

            <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 cursor-pointer">
              <div>
                <span className="text-xs font-bold text-emerald-950 block">Respect Reduced Motion</span>
                <span className="text-[11px] text-emerald-800">Auto-disable for sensitive viewers</span>
              </div>
              <input
                type="checkbox"
                checked={config.respectReducedMotion}
                onChange={(e) => setConfig((p) => ({ ...p, respectReducedMotion: e.target.checked }))}
                className="w-4 h-4 accent-emerald-700"
              />
            </label>

            <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
              <div>
                <span className="text-xs font-bold text-slate-900 block">Visitor Pause Toggle</span>
                <span className="text-[11px] text-slate-500">Let shoppers pause motion anytime</span>
              </div>
              <input
                type="checkbox"
                checked={config.allowVisitorPauseToggle}
                onChange={(e) => setConfig((p) => ({ ...p, allowVisitorPauseToggle: e.target.checked }))}
                className="w-4 h-4 accent-[#0e4b5d]"
              />
            </label>

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <label className="text-[11px] font-bold text-slate-700 block mb-1">
                Force-Live Override (Optional)
              </label>
              <select
                value={config.forcedRuleId || ""}
                onChange={(e) =>
                  setConfig((p) => ({ ...p, forcedRuleId: e.target.value || null }))
                }
                className="w-full text-xs p-1.5 rounded-lg border border-slate-300 bg-white font-semibold"
              >
                <option value="">Automatic Date/Time Schedule</option>
                {config.rules.map((r) => (
                  <option key={r.id} value={r.id}>
                    Force Active: {r.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Main 2-Column Studio: Left Events List, Right Live Preview + Editor */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Scheduled Events List */}
          <div className="lg:col-span-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-slate-900 m-0 flex items-center gap-1.5">
                <FiCalendar className="text-[#0e4b5d]" />
                <span>Seasonal Events ({config.rules.length})</span>
              </h3>
              <select
                aria-label="Quick add seasonal preset"
                defaultValue=""
                onChange={(e) => {
                  const val = e.target.value as SeasonEffectType;
                  if (val) {
                    handleAddSeason(val);
                    e.target.value = "";
                  }
                }}
                className="text-xs px-2.5 py-1 rounded-lg border border-teal-300 bg-teal-50 text-[#0e4b5d] font-bold cursor-pointer"
              >
                <option value="" disabled>
                  + Add Preset...
                </option>
                {SEASON_TYPES.map((st) => (
                  <option key={st} value={st}>
                    {SEASON_TYPE_META[st].label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2 max-h-[680px] overflow-y-auto pr-1">
              {config.rules.map((rule) => {
                const isSelected = selectedRule?.id === rule.id;
                const isLive = isSeasonalRuleActiveAt(rule, now);
                const isForced = config.forcedRuleId === rule.id;
                return (
                  <div
                    key={rule.id}
                    onClick={() => setSelectedRuleId(rule.id)}
                    className={`p-3.5 rounded-2xl border transition-all cursor-pointer ${
                      isSelected
                        ? "border-[#0e4b5d] bg-[#0e4b5d]/5 shadow-xs"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-extrabold text-slate-900 truncate">
                            {rule.name}
                          </span>
                          <span
                            className={`text-[9.5px] font-black uppercase px-1.5 py-0.5 rounded ${
                              isForced
                                ? "bg-indigo-100 text-indigo-800"
                                : isLive
                                ? "bg-emerald-100 text-emerald-800"
                                : !rule.enabled || rule.activationMode === "MANUAL_OFF"
                                ? "bg-slate-200 text-slate-600"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {isForced
                              ? "FORCED LIVE"
                              : isLive
                              ? "ACTIVE NOW"
                              : !rule.enabled || rule.activationMode === "MANUAL_OFF"
                              ? "PAUSED"
                              : "SCHEDULED"}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 m-0 mt-1">
                          {SEASON_TYPE_META[rule.seasonType].label} · Priority {rule.priority}
                        </p>
                        <p className="text-[10px] font-mono text-slate-400 m-0 mt-0.5">
                          {rule.startAt.slice(0, 10)} → {rule.endAt.slice(0, 10)}
                          {rule.dailyStartTime && rule.dailyEndTime
                            ? ` (${rule.dailyStartTime}–${rule.dailyEndTime})`
                            : ""}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteRule(rule.id);
                        }}
                        className={`p-1.5 rounded-lg border-0 cursor-pointer text-xs ${
                          confirmDeleteId === rule.id
                            ? "bg-rose-600 text-white font-bold px-2"
                            : "bg-transparent text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                        }`}
                        title="Delete seasonal rule"
                      >
                        {confirmDeleteId === rule.id ? "Confirm?" : <FiTrash2 />}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right: Live Interactive Preview + Tabbed Rule Editor */}
          <div className="lg:col-span-8 space-y-5">
            {selectedRule ? (
              <>
                {/* Live Interactive Seasonal Effect + Ribbon Preview Box */}
                <div className="rounded-2xl overflow-hidden border border-slate-200 shadow-sm bg-slate-900">
                  <SeasonalRibbonPreview
                    ribbon={selectedRule.headerRibbon}
                    placement="header"
                    interactiveLinks={false}
                  />
                  <div className="relative h-52 sm:h-60 bg-gradient-to-br from-slate-900 via-[#0e3b46] to-slate-950 overflow-hidden">
                    <SeasonalParticleCanvas
                      seasonType={selectedRule.seasonType}
                      motion={selectedRule.motion}
                    />
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-4 pointer-events-none">
                      <span className="px-2.5 py-1 rounded-full bg-white/15 backdrop-blur-xs text-[10px] font-bold uppercase tracking-widest text-white/90 inline-flex items-center gap-1.5">
                        <FiEye />
                        <span>Live Preview · {SEASON_TYPE_META[selectedRule.seasonType].particleLabel}</span>
                      </span>
                      <h4 className="text-lg sm:text-xl font-black text-white mt-2 m-0">
                        {selectedRule.name}
                      </h4>
                      {effectiveMotion && (
                        <p className="text-[11px] text-white/75 mt-1 m-0">
                          Effective Speed {effectiveMotion.speed.toFixed(2)}x · {effectiveMotion.density} particles · Circle size{" "}
                          {effectiveMotion.circleSizeMin}–{effectiveMotion.circleSizeMax}px · Opacity{" "}
                          {Math.round(effectiveMotion.opacity * 100)}%
                          {selectedRule.motion.gentleSafeMode ? " · Eye-Safe Cap Active" : ""}
                        </p>
                      )}
                    </div>
                  </div>
                  <SeasonalRibbonPreview
                    ribbon={selectedRule.footerRibbon}
                    placement="footer"
                    interactiveLinks={false}
                  />
                </div>

                {/* Editor Tabs */}
                <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-5">
                  <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 pb-3">
                    {[
                      { id: "schedule" as const, label: "Schedule & Timing", icon: <FiClock /> },
                      { id: "motion" as const, label: "Eye-Safe Motion & Circles", icon: <FiSliders /> },
                      { id: "ribbons" as const, label: "Header & Footer Ribbons", icon: <FiStar /> },
                    ].map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setActiveTab(t.id)}
                        className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer border transition-colors ${
                          activeTab === t.id
                            ? "bg-[#0e4b5d] text-white border-[#0e4b5d]"
                            : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                        }`}
                      >
                        {t.icon}
                        <span>{t.label}</span>
                      </button>
                    ))}
                  </div>

                  {/* TAB 1: SCHEDULE & TIMING */}
                  {activeTab === "schedule" && (
                    <div className="space-y-4 text-xs">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block font-bold text-slate-700 mb-1">Event Name</label>
                          <input
                            type="text"
                            value={selectedRule.name}
                            onChange={(e) =>
                              updateSelectedRule((r) => ({ ...r, name: e.target.value }))
                            }
                            className="w-full p-2.5 rounded-xl border border-slate-200 bg-white"
                          />
                        </div>
                        <div>
                          <label className="block font-bold text-slate-700 mb-1">
                            Seasonal Theme &amp; Visual Effect
                          </label>
                          <select
                            value={selectedRule.seasonType}
                            onChange={(e) => {
                              const nextType = e.target.value as SeasonEffectType;
                              const meta = SEASON_TYPE_META[nextType];
                              updateSelectedRule((r) => ({
                                ...r,
                                seasonType: nextType,
                                motion: {
                                  ...r.motion,
                                  primaryColor: meta.defaultPrimary,
                                  secondaryColor: meta.defaultSecondary,
                                },
                                headerRibbon: {
                                  ...r.headerRibbon,
                                  bgColor: meta.defaultBg,
                                  accentColor: meta.defaultAccent,
                                },
                                footerRibbon: {
                                  ...r.footerRibbon,
                                  bgColor: meta.defaultBg,
                                  accentColor: meta.defaultAccent,
                                },
                              }));
                            }}
                            className="w-full p-2.5 rounded-xl border border-slate-200 bg-white font-semibold"
                          >
                            {SEASON_TYPES.map((st) => (
                              <option key={st} value={st}>
                                {SEASON_TYPE_META[st].label} ({SEASON_TYPE_META[st].particleLabel})
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div>
                          <label className="block font-bold text-slate-700 mb-1">Activation Mode</label>
                          <select
                            value={selectedRule.activationMode}
                            onChange={(e) =>
                              updateSelectedRule((r) => ({
                                ...r,
                                activationMode: e.target.value as SeasonalActivationMode,
                              }))
                            }
                            className="w-full p-2.5 rounded-xl border border-slate-200 bg-white"
                          >
                            <option value="SCHEDULED">Automatic Schedule (Date/Time)</option>
                            <option value="ALWAYS_ON">Always Active</option>
                            <option value="MANUAL_OFF">Manual Off</option>
                          </select>
                        </div>
                        <div>
                          <label className="block font-bold text-slate-700 mb-1">Priority (Higher Wins)</label>
                          <input
                            type="number"
                            min={1}
                            max={999}
                            value={selectedRule.priority}
                            onChange={(e) =>
                              updateSelectedRule((r) => ({
                                ...r,
                                priority: Number(e.target.value) || 10,
                              }))
                            }
                            className="w-full p-2.5 rounded-xl border border-slate-200 bg-white"
                          />
                        </div>
                        <div className="flex items-end">
                          <label className="w-full flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
                            <span className="font-bold text-slate-800">Event Enabled</span>
                            <input
                              type="checkbox"
                              checked={selectedRule.enabled}
                              onChange={(e) =>
                                updateSelectedRule((r) => ({ ...r, enabled: e.target.checked }))
                              }
                              className="w-4 h-4 accent-[#0e4b5d]"
                            />
                          </label>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block font-bold text-slate-700 mb-1">
                            Auto-Start Date &amp; Time
                          </label>
                          <input
                            type="datetime-local"
                            value={toDatetimeLocalValue(selectedRule.startAt)}
                            onChange={(e) => {
                              const dt = new Date(e.target.value);
                              if (Number.isFinite(dt.getTime())) {
                                updateSelectedRule((r) => ({ ...r, startAt: dt.toISOString() }));
                              }
                            }}
                            className="w-full p-2.5 rounded-xl border border-slate-200 bg-white"
                          />
                        </div>
                        <div>
                          <label className="block font-bold text-slate-700 mb-1">
                            Auto-End Date &amp; Time
                          </label>
                          <input
                            type="datetime-local"
                            value={toDatetimeLocalValue(selectedRule.endAt)}
                            onChange={(e) => {
                              const dt = new Date(e.target.value);
                              if (Number.isFinite(dt.getTime())) {
                                updateSelectedRule((r) => ({ ...r, endAt: dt.toISOString() }));
                              }
                            }}
                            className="w-full p-2.5 rounded-xl border border-slate-200 bg-white"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                        <div>
                          <label className="block font-bold text-slate-700 mb-1">
                            Optional Daily Start Hour (HH:MM)
                          </label>
                          <input
                            type="time"
                            value={selectedRule.dailyStartTime || ""}
                            onChange={(e) =>
                              updateSelectedRule((r) => ({ ...r, dailyStartTime: e.target.value }))
                            }
                            className="w-full p-2 rounded-xl border border-slate-200 bg-white"
                          />
                        </div>
                        <div>
                          <label className="block font-bold text-slate-700 mb-1">
                            Optional Daily End Hour (HH:MM)
                          </label>
                          <input
                            type="time"
                            value={selectedRule.dailyEndTime || ""}
                            onChange={(e) =>
                              updateSelectedRule((r) => ({ ...r, dailyEndTime: e.target.value }))
                            }
                            className="w-full p-2 rounded-xl border border-slate-200 bg-white"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* TAB 2: EYE-SAFE MOTION, TIMINGS & CIRCLES */}
                  {activeTab === "motion" && (
                    <div className="space-y-4 text-xs">
                      <label className="flex items-start justify-between gap-3 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 cursor-pointer">
                        <div className="flex items-start gap-2.5">
                          <FiShield className="text-emerald-700 text-base mt-0.5 shrink-0" />
                          <div>
                            <span className="font-extrabold text-emerald-950 block">
                              Gentle Eye-Safe Mode (Less Harmful Motion Safeguard)
                            </span>
                            <span className="text-[11px] text-emerald-800">
                              Keeps speed calm (≤ 1.15x), limits particle density (≤ 36), caps opacity (≤ 45%), and avoids harsh flashing so effects remain soothing during browsing.
                            </span>
                          </div>
                        </div>
                        <input
                          type="checkbox"
                          checked={selectedRule.motion.gentleSafeMode}
                          onChange={(e) =>
                            updateSelectedRule((r) => ({
                              ...r,
                              motion: { ...r.motion, gentleSafeMode: e.target.checked },
                            }))
                          }
                          className="w-4 h-4 mt-1 accent-emerald-700 shrink-0"
                        />
                      </label>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <div className="flex justify-between font-bold text-slate-700 mb-1">
                            <span>Fall / Drift Speed</span>
                            <span className="font-mono">{selectedRule.motion.speed.toFixed(2)}x</span>
                          </div>
                          <input
                            type="range"
                            min={0.2}
                            max={2.5}
                            step={0.05}
                            value={selectedRule.motion.speed}
                            onChange={(e) =>
                              updateSelectedRule((r) => ({
                                ...r,
                                motion: { ...r.motion, speed: Number(e.target.value) },
                              }))
                            }
                            className="w-full accent-[#0e4b5d]"
                          />
                        </div>

                        <div>
                          <div className="flex justify-between font-bold text-slate-700 mb-1">
                            <span>Particle Density</span>
                            <span className="font-mono">{selectedRule.motion.density} items</span>
                          </div>
                          <input
                            type="range"
                            min={5}
                            max={80}
                            step={1}
                            value={selectedRule.motion.density}
                            onChange={(e) =>
                              updateSelectedRule((r) => ({
                                ...r,
                                motion: { ...r.motion, density: Number(e.target.value) },
                              }))
                            }
                            className="w-full accent-[#0e4b5d]"
                          />
                        </div>

                        <div>
                          <div className="flex justify-between font-bold text-slate-700 mb-1">
                            <span>Circle / Particle Min Size</span>
                            <span className="font-mono">{selectedRule.motion.circleSizeMin}px</span>
                          </div>
                          <input
                            type="range"
                            min={2}
                            max={16}
                            step={1}
                            value={selectedRule.motion.circleSizeMin}
                            onChange={(e) =>
                              updateSelectedRule((r) => ({
                                ...r,
                                motion: { ...r.motion, circleSizeMin: Number(e.target.value) },
                              }))
                            }
                            className="w-full accent-[#0e4b5d]"
                          />
                        </div>

                        <div>
                          <div className="flex justify-between font-bold text-slate-700 mb-1">
                            <span>Circle / Particle Max Size</span>
                            <span className="font-mono">{selectedRule.motion.circleSizeMax}px</span>
                          </div>
                          <input
                            type="range"
                            min={4}
                            max={26}
                            step={1}
                            value={selectedRule.motion.circleSizeMax}
                            onChange={(e) =>
                              updateSelectedRule((r) => ({
                                ...r,
                                motion: { ...r.motion, circleSizeMax: Number(e.target.value) },
                              }))
                            }
                            className="w-full accent-[#0e4b5d]"
                          />
                        </div>

                        <div>
                          <div className="flex justify-between font-bold text-slate-700 mb-1">
                            <span>Opacity (Softness)</span>
                            <span className="font-mono">{Math.round(selectedRule.motion.opacity * 100)}%</span>
                          </div>
                          <input
                            type="range"
                            min={0.12}
                            max={0.8}
                            step={0.02}
                            value={selectedRule.motion.opacity}
                            onChange={(e) =>
                              updateSelectedRule((r) => ({
                                ...r,
                                motion: { ...r.motion, opacity: Number(e.target.value) },
                              }))
                            }
                            className="w-full accent-[#0e4b5d]"
                          />
                        </div>

                        <div>
                          <div className="flex justify-between font-bold text-slate-700 mb-1">
                            <span>Sway Cycle Timing</span>
                            <span className="font-mono">{selectedRule.motion.cycleSeconds}s</span>
                          </div>
                          <input
                            type="range"
                            min={4}
                            max={30}
                            step={1}
                            value={selectedRule.motion.cycleSeconds}
                            onChange={(e) =>
                              updateSelectedRule((r) => ({
                                ...r,
                                motion: { ...r.motion, cycleSeconds: Number(e.target.value) },
                              }))
                            }
                            className="w-full accent-[#0e4b5d]"
                          />
                        </div>

                        <div>
                          <div className="flex justify-between font-bold text-slate-700 mb-1">
                            <span>Horizontal Sway Amplitude</span>
                            <span className="font-mono">{selectedRule.motion.swayAmplitude}px</span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={50}
                            step={1}
                            value={selectedRule.motion.swayAmplitude}
                            onChange={(e) =>
                              updateSelectedRule((r) => ({
                                ...r,
                                motion: { ...r.motion, swayAmplitude: Number(e.target.value) },
                              }))
                            }
                            className="w-full accent-[#0e4b5d]"
                          />
                        </div>

                        <div>
                          <div className="flex justify-between font-bold text-slate-700 mb-1">
                            <span>Wind Drift</span>
                            <span className="font-mono">{selectedRule.motion.windDrift.toFixed(2)}</span>
                          </div>
                          <input
                            type="range"
                            min={-1.5}
                            max={1.5}
                            step={0.05}
                            value={selectedRule.motion.windDrift}
                            onChange={(e) =>
                              updateSelectedRule((r) => ({
                                ...r,
                                motion: { ...r.motion, windDrift: Number(e.target.value) },
                              }))
                            }
                            className="w-full accent-[#0e4b5d]"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-100">
                        <label className="flex items-center gap-2 font-bold text-slate-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={selectedRule.motion.includeSoftCircles}
                            onChange={(e) =>
                              updateSelectedRule((r) => ({
                                ...r,
                                motion: { ...r.motion, includeSoftCircles: e.target.checked },
                              }))
                            }
                            className="w-4 h-4 accent-[#0e4b5d]"
                          />
                          <span>Layer Soft Bokeh Circles</span>
                        </label>

                        <label className="flex items-center gap-2 font-bold text-slate-700">
                          <span>Primary Color</span>
                          <input
                            type="color"
                            value={selectedRule.motion.primaryColor}
                            onChange={(e) =>
                              updateSelectedRule((r) => ({
                                ...r,
                                motion: { ...r.motion, primaryColor: e.target.value },
                              }))
                            }
                            className="w-8 h-7 rounded cursor-pointer border border-slate-200"
                          />
                        </label>

                        <label className="flex items-center gap-2 font-bold text-slate-700">
                          <span>Secondary Color</span>
                          <input
                            type="color"
                            value={selectedRule.motion.secondaryColor}
                            onChange={(e) =>
                              updateSelectedRule((r) => ({
                                ...r,
                                motion: { ...r.motion, secondaryColor: e.target.value },
                              }))
                            }
                            className="w-8 h-7 rounded cursor-pointer border border-slate-200"
                          />
                        </label>
                      </div>
                    </div>
                  )}

                  {/* TAB 3: HEADER & FOOTER RIBBONS */}
                  {activeTab === "ribbons" && (
                    <div className="space-y-6 text-xs">
                      {(["headerRibbon", "footerRibbon"] as const).map((ribbonKey) => {
                        const ribbon = selectedRule[ribbonKey];
                        const isHeader = ribbonKey === "headerRibbon";
                        return (
                          <div
                            key={ribbonKey}
                            className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3"
                          >
                            <div className="flex items-center justify-between">
                              <h4 className="text-xs font-black uppercase tracking-wider text-slate-900 m-0">
                                {isHeader ? "Header Seasonal Ribbon" : "Footer Seasonal Ribbon"}
                              </h4>
                              <label className="inline-flex items-center gap-2 font-bold text-slate-700 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={ribbon.enabled}
                                  onChange={(e) =>
                                    updateSelectedRule((r) => ({
                                      ...r,
                                      [ribbonKey]: { ...r[ribbonKey], enabled: e.target.checked },
                                    }))
                                  }
                                  className="w-4 h-4 accent-[#0e4b5d]"
                                />
                                <span>Enabled</span>
                              </label>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                              <div>
                                <label className="block font-semibold text-slate-700 mb-1">Badge Text</label>
                                <input
                                  type="text"
                                  value={ribbon.badgeText}
                                  onChange={(e) =>
                                    updateSelectedRule((r) => ({
                                      ...r,
                                      [ribbonKey]: { ...r[ribbonKey], badgeText: e.target.value },
                                    }))
                                  }
                                  className="w-full p-2 rounded-xl border border-slate-200 bg-white"
                                />
                              </div>
                              <div>
                                <label className="block font-semibold text-slate-700 mb-1">Ribbon Style</label>
                                <select
                                  value={ribbon.style}
                                  onChange={(e) =>
                                    updateSelectedRule((r) => ({
                                      ...r,
                                      [ribbonKey]: {
                                        ...r[ribbonKey],
                                        style: e.target.value as RibbonVisualStyle,
                                      },
                                    }))
                                  }
                                  className="w-full p-2 rounded-xl border border-slate-200 bg-white"
                                >
                                  {RIBBON_STYLES.map((st) => (
                                    <option key={st.value} value={st.value}>
                                      {st.label}
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <div>
                                <label className="block font-semibold text-slate-700 mb-1">CTA Link</label>
                                <input
                                  type="text"
                                  value={ribbon.ctaUrl}
                                  onChange={(e) =>
                                    updateSelectedRule((r) => ({
                                      ...r,
                                      [ribbonKey]: { ...r[ribbonKey], ctaUrl: e.target.value },
                                    }))
                                  }
                                  className="w-full p-2 rounded-xl border border-slate-200 bg-white font-mono"
                                />
                              </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                              <div className="sm:col-span-2">
                                <label className="block font-semibold text-slate-700 mb-1">Ribbon Message</label>
                                <input
                                  type="text"
                                  value={ribbon.text}
                                  onChange={(e) =>
                                    updateSelectedRule((r) => ({
                                      ...r,
                                      [ribbonKey]: { ...r[ribbonKey], text: e.target.value },
                                    }))
                                  }
                                  className="w-full p-2 rounded-xl border border-slate-200 bg-white"
                                />
                              </div>
                              <div>
                                <label className="block font-semibold text-slate-700 mb-1">CTA Button Label</label>
                                <input
                                  type="text"
                                  value={ribbon.ctaLabel}
                                  onChange={(e) =>
                                    updateSelectedRule((r) => ({
                                      ...r,
                                      [ribbonKey]: { ...r[ribbonKey], ctaLabel: e.target.value },
                                    }))
                                  }
                                  className="w-full p-2 rounded-xl border border-slate-200 bg-white"
                                />
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-5 pt-1">
                              <label className="inline-flex items-center gap-2 font-semibold text-slate-700">
                                <span>Background</span>
                                <input
                                  type="color"
                                  value={ribbon.bgColor}
                                  onChange={(e) =>
                                    updateSelectedRule((r) => ({
                                      ...r,
                                      [ribbonKey]: { ...r[ribbonKey], bgColor: e.target.value },
                                    }))
                                  }
                                  className="w-8 h-7 rounded border border-slate-200 cursor-pointer"
                                />
                              </label>
                              <label className="inline-flex items-center gap-2 font-semibold text-slate-700">
                                <span>Accent</span>
                                <input
                                  type="color"
                                  value={ribbon.accentColor}
                                  onChange={(e) =>
                                    updateSelectedRule((r) => ({
                                      ...r,
                                      [ribbonKey]: { ...r[ribbonKey], accentColor: e.target.value },
                                    }))
                                  }
                                  className="w-8 h-7 rounded border border-slate-200 cursor-pointer"
                                />
                              </label>
                              <label className="inline-flex items-center gap-2 font-semibold text-slate-700">
                                <span>Text</span>
                                <input
                                  type="color"
                                  value={ribbon.textColor}
                                  onChange={(e) =>
                                    updateSelectedRule((r) => ({
                                      ...r,
                                      [ribbonKey]: { ...r[ribbonKey], textColor: e.target.value },
                                    }))
                                  }
                                  className="w-8 h-7 rounded border border-slate-200 cursor-pointer"
                                />
                              </label>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="p-10 text-center bg-white rounded-2xl border border-slate-200 text-xs text-slate-500">
                No seasonal events configured yet. Click <strong>Add Seasonal Event</strong> to create your first scheduled effect.
              </div>
            )}
          </div>
        </div>
      </div>
    </AdminPortalShell>
  );
}
