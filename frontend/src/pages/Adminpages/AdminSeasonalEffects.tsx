import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { App as AntdApp } from "antd";
import {
  FiCalendar,
  FiCheck,
  FiClock,
  FiEye,
  FiGrid,
  FiList,
  FiPlus,
  FiRefreshCw,
  FiSave,
  FiSearch,
  FiSliders,
  FiStar,
  FiTrash2,
  FiX,
} from "react-icons/fi";
import AdminPortalShell from "../../components/AdminPortalShell";
import SeasonalDateScheduleModal, {
  type SeasonalDateScheduleDraft,
} from "../../components/admin/SeasonalDateScheduleModal";
import {
  SeasonalParticleCanvas,
  SeasonalRibbonPreview,
} from "../../components/SeasonalEffectsOverlay";
import { authFetch } from "../../utils/adminPortalHelpers";
import { drawCalendarShape } from "../../utils/seasonalShapeRenderer";
import {
  DEFAULT_SEASONAL_EFFECTS_CONFIG,
  SEASONAL_EFFECTS_UPDATED_EVENT,
  SEASON_TYPE_META,
  createDefaultSeasonalRule,
  dateKeyToEndIso,
  dateKeyToStartIso,
  formatRuleScheduleLabel,
  getSeasonalRuleScheduleStatus,
  isSeasonalRuleActiveAt,
  normalizeScheduledDateStr,
  normalizeScheduledDates,
  normalizeSeasonalEffectsConfig,
  resolveActiveSeasonalEffect,
  suggestDefaultDatesForCalendarMotion,
  toLocalDateKey,
  toLocalDateKeyFromIsoOrKey,
  type RibbonVisualStyle,
  type SeasonEffectType,
  type SeasonalActivationMode,
  type SeasonalEffectRule,
  type SeasonalEffectsSystemConfig,
  type SeasonalMotionSettings,
} from "../../../../shared/seasonalEffectsHelpers";
import {
  CALENDAR_BOARDS,
  GLOBAL_CALENDAR_MOTIONS,
  filterGlobalCalendarMotions,
  getGlobalCalendarMotionById,
  type CalendarBoardNumber,
  type CalendarMotionPattern,
  type GlobalCalendarMotion,
} from "../../../../shared/globalCalendarMotions";

type ViewMode = "catalog" | "scheduled" | "boards";

const SEASON_TYPES = Object.keys(SEASON_TYPE_META) as SeasonEffectType[];
const RIBBON_STYLES: Array<{ value: RibbonVisualStyle; label: string }> = [
  { value: "garland", label: "Garland" },
  { value: "shimmer", label: "Shimmer" },
  { value: "marquee", label: "Marquee" },
  { value: "minimal", label: "Minimal" },
];

function CalendarShapeSwatch({
  shapeKind,
  primaryColor,
  secondaryColor,
  bgColor,
}: {
  shapeKind: string;
  primaryColor: string;
  secondaryColor: string;
  bgColor: string;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const size = 28;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = bgColor || "#111827";
    ctx.fillRect(0, 0, size, size);
    ctx.save();
    ctx.translate(size / 2, size / 2);
    drawCalendarShape(ctx, shapeKind, 9.5, primaryColor, secondaryColor);
    ctx.restore();
  }, [shapeKind, primaryColor, secondaryColor, bgColor]);

  return (
    <canvas
      ref={ref}
      width={28}
      height={28}
      aria-hidden="true"
      className="w-7 h-7 block border border-neutral-300 shrink-0"
    />
  );
}

function buildRuleFromCalendarMotion(motion: GlobalCalendarMotion): SeasonalEffectRule {
  const suggested = suggestDefaultDatesForCalendarMotion(motion.dateLabel);
  return createDefaultSeasonalRule(motion.legacySeasonType, {
    id: motion.id,
    name: motion.name,
    calendarMotionId: motion.id,
    description: "",
    enabled: true,
    activationMode: "SCHEDULED",
    startAt: dateKeyToStartIso(suggested.startDate),
    endAt: dateKeyToEndIso(suggested.endDate),
    scheduledDates: [],
    repeatYearly: false,
    priority: 95,
    motion: {
      gentleSafeMode: true,
      speed: 0.78,
      density: 32,
      circleSizeMin: 4,
      circleSizeMax: 12,
      opacity: 0.44,
      swayAmplitude: 20,
      windDrift: 0.2,
      includeSoftCircles: true,
      cycleSeconds: 14,
      primaryColor: motion.primaryColor,
      secondaryColor: motion.secondaryColor,
    },
    headerRibbon: {
      enabled: true,
      badgeText: motion.name.toUpperCase(),
      text: `${motion.name} · ${motion.dateLabel}`,
      ctaLabel: "Shop",
      ctaUrl: "/deals",
      bgColor: motion.bgColor,
      accentColor: motion.accentColor,
      textColor: "#ffffff",
      style: "minimal",
    },
    footerRibbon: {
      enabled: false,
      badgeText: motion.name.toUpperCase(),
      text: `${motion.name}`,
      ctaLabel: "View",
      ctaUrl: "/shop",
      bgColor: motion.bgColor,
      accentColor: motion.accentColor,
      textColor: "#ffffff",
      style: "minimal",
    },
  });
}

export default function AdminSeasonalEffects() {
  const { message } = AntdApp.useApp();
  const [config, setConfig] = useState<SeasonalEffectsSystemConfig>(
    DEFAULT_SEASONAL_EFFECTS_CONFIG
  );
  const [viewMode, setViewMode] = useState<ViewMode>("catalog");
  const [boardFilter, setBoardFilter] = useState<CalendarBoardNumber | "all">("all");
  const [motionFilter, setMotionFilter] = useState<CalendarMotionPattern | "all">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [previewMotionId, setPreviewMotionId] = useState<string>(GLOBAL_CALENDAR_MOTIONS[0].id);

  const [selectedRuleId, setSelectedRuleId] = useState<string>(
    DEFAULT_SEASONAL_EFFECTS_CONFIG.rules[0]?.id || ""
  );
  const [editorTab, setEditorTab] = useState<"schedule" | "motion" | "ribbons">("schedule");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [scheduleModalOpen, setScheduleModalOpen] = useState(false);
  const [scheduleModalMotion, setScheduleModalMotion] = useState<GlobalCalendarMotion | null>(null);
  const [scheduleModalRule, setScheduleModalRule] = useState<SeasonalEffectRule | null>(null);
  const [checkDateKey, setCheckDateKey] = useState<string>(() => toLocalDateKey());
  const [inlinePickDate, setInlinePickDate] = useState<string>(() => toLocalDateKey());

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
          const forcedRule = normalized.forcedRuleId
            ? normalized.rules.find((r) => r.id === normalized.forcedRuleId)
            : null;
          if (forcedRule?.calendarMotionId && getGlobalCalendarMotionById(forcedRule.calendarMotionId)) {
            setPreviewMotionId(forcedRule.calendarMotionId);
          }
        }
      }
    } catch {
      message.error("Load failed");
    } finally {
      setLoading(false);
    }
  }, [message]);

  useEffect(() => {
    void loadConfig();
  }, [loadConfig]);

  const filteredMotions = useMemo(
    () =>
      filterGlobalCalendarMotions({
        board: boardFilter,
        query: searchQuery,
        motionPattern: motionFilter,
      }),
    [boardFilter, searchQuery, motionFilter]
  );

  const previewMotion = useMemo(
    () => getGlobalCalendarMotionById(previewMotionId) || GLOBAL_CALENDAR_MOTIONS[0],
    [previewMotionId]
  );

  const selectedRule = useMemo(
    () => config.rules.find((r) => r.id === selectedRuleId) || config.rules[0] || null,
    [config.rules, selectedRuleId]
  );

  const previewMotionSettings = useMemo<SeasonalMotionSettings>(
    () => ({
      gentleSafeMode: false,
      speed: 0.85,
      density: 34,
      circleSizeMin: 5,
      circleSizeMax: 13,
      opacity: 0.72,
      swayAmplitude: 22,
      windDrift: 0.25,
      includeSoftCircles: true,
      cycleSeconds: 12,
      primaryColor: previewMotion.primaryColor,
      secondaryColor: previewMotion.secondaryColor,
    }),
    [previewMotion]
  );

  const persistConfig = useCallback(
    async (nextConfig: SeasonalEffectsSystemConfig, toastText = "Saved") => {
      setSaving(true);
      try {
        const res = await authFetch("/api/v1/seasonal-effects", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(nextConfig),
        });
        const data = (await res.json().catch(() => ({}))) as {
          message?: string;
          config?: SeasonalEffectsSystemConfig;
        };
        if (!res.ok) {
          message.error(data?.message || "Save failed");
          return;
        }
        if (data?.config) {
          setConfig(normalizeSeasonalEffectsConfig(data.config));
        } else {
          setConfig(nextConfig);
        }
        window.dispatchEvent(new CustomEvent(SEASONAL_EFFECTS_UPDATED_EVENT));
        message.success(toastText);
      } catch {
        message.error("Save failed");
      } finally {
        setSaving(false);
      }
    },
    [message]
  );

  const handleScheduleMotion = (motion: GlobalCalendarMotion) => {
    setPreviewMotionId(motion.id);
    const existing = config.rules.find((r) => r.id === motion.id || r.calendarMotionId === motion.id) || null;
    setScheduleModalMotion(motion);
    setScheduleModalRule(existing);
    setScheduleModalOpen(true);
  };

  const handleOpenNewScheduleModal = () => {
    setScheduleModalMotion(previewMotion);
    setScheduleModalRule(null);
    setScheduleModalOpen(true);
  };

  const handleSaveDateSchedule = async (draft: SeasonalDateScheduleDraft) => {
    const calMotion = draft.calendarMotionId
      ? getGlobalCalendarMotionById(draft.calendarMotionId)
      : null;
    const existing = draft.ruleId
      ? config.rules.find((r) => r.id === draft.ruleId)
      : draft.calendarMotionId
      ? config.rules.find(
          (r) => r.id === draft.calendarMotionId || r.calendarMotionId === draft.calendarMotionId
        )
      : undefined;

    const baseRule = existing
      ? existing
      : calMotion
      ? buildRuleFromCalendarMotion(calMotion)
      : createDefaultSeasonalRule(draft.seasonType, {
          id: `season-${draft.seasonType}-${Date.now().toString(36)}`,
          name: draft.name,
        });

    const nextRule: SeasonalEffectRule = {
      ...baseRule,
      name: draft.name,
      seasonType: draft.seasonType,
      calendarMotionId: draft.calendarMotionId,
      enabled: true,
      activationMode: "SCHEDULED",
      startAt: dateKeyToStartIso(draft.startDate),
      endAt: dateKeyToEndIso(draft.endDate),
      scheduledDates: draft.scheduleType === "dates" ? draft.scheduledDates : [],
      repeatYearly: draft.repeatYearly,
      dailyStartTime: draft.dailyStartTime,
      dailyEndTime: draft.dailyEndTime,
      priority: draft.priority,
      motion: calMotion
        ? {
            ...baseRule.motion,
            primaryColor: calMotion.primaryColor,
            secondaryColor: calMotion.secondaryColor,
          }
        : baseRule.motion,
      updatedAt: new Date().toISOString(),
    };

    const nextRules = existing
      ? config.rules.map((r) => (r.id === existing.id ? nextRule : r))
      : [nextRule, ...config.rules];

    const nextConfig: SeasonalEffectsSystemConfig = {
      ...config,
      masterEnabled: true,
      forcedRuleId: draft.clearManualOverride ? null : config.forcedRuleId,
      rules: nextRules,
      updatedAt: new Date().toISOString(),
    };

    setSelectedRuleId(nextRule.id);
    if (calMotion) setPreviewMotionId(calMotion.id);
    setScheduleModalOpen(false);
    await persistConfig(nextConfig, `${nextRule.name} Scheduled`);
  };

  const handleApplyMotionLive = async (motion: GlobalCalendarMotion) => {
    setPreviewMotionId(motion.id);
    const existing = config.rules.find((r) => r.id === motion.id || r.calendarMotionId === motion.id);
    const targetRule = existing
      ? { ...existing, enabled: true, calendarMotionId: motion.id }
      : buildRuleFromCalendarMotion(motion);
    const nextRules = existing
      ? config.rules.map((r) => (r.id === existing.id ? targetRule : r))
      : [targetRule, ...config.rules];
    const nextConfig: SeasonalEffectsSystemConfig = {
      ...config,
      masterEnabled: true,
      forcedRuleId: targetRule.id,
      rules: nextRules,
      updatedAt: new Date().toISOString(),
    };
    setSelectedRuleId(targetRule.id);
    await persistConfig(nextConfig, `${motion.name} Live`);
  };

  const updateSelectedRule = (updater: (rule: SeasonalEffectRule) => SeasonalEffectRule) => {
    if (!selectedRule) return;
    setConfig((prev) => ({
      ...prev,
      rules: prev.rules.map((r) => (r.id === selectedRule.id ? updater(r) : r)),
    }));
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
  };

  const now = new Date();
  const activeCount = config.rules.filter((r) => isSeasonalRuleActiveAt(r, now)).length;
  const scheduledRuleByMotionId = useMemo(() => {
    const map = new Map<string, SeasonalEffectRule>();
    for (const r of config.rules) {
      if (r.calendarMotionId) map.set(r.calendarMotionId, r);
      map.set(r.id, r);
    }
    return map;
  }, [config.rules]);

  const checkDateResult = useMemo(() => {
    const clean = normalizeScheduledDateStr(checkDateKey);
    if (!clean) return null;
    const [y, m, d] = clean.split("-").map(Number);
    const probeDate = new Date(y, m - 1, d, 12, 0, 0);
    return resolveActiveSeasonalEffect(
      { ...config, masterEnabled: true, forcedRuleId: null },
      probeDate
    );
  }, [config, checkDateKey]);

  const tabBtn = (active: boolean) =>
    `no-btn-fx px-3 py-1.5 rounded-none text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 ${
      active
        ? "bg-neutral-950 text-white border-neutral-950"
        : "bg-white text-neutral-700 border-neutral-200 hover:border-neutral-900 hover:text-neutral-950"
    }`;

  return (
    <AdminPortalShell
      sectionTitle="Seasonal"
      stats={[
        { label: "Catalog", value: GLOBAL_CALENDAR_MOTIONS.length, tone: "navy" },
        { label: "Scheduled", value: config.rules.length },
        { label: "Active", value: activeCount, tone: activeCount > 0 ? "green" : "default" },
        {
          label: "Engine",
          value: config.masterEnabled ? "ON" : "OFF",
          tone: config.masterEnabled ? "green" : "red",
        },
      ]}
      actions={[
        {
          label: "Reload",
          icon: <FiRefreshCw className="text-[13px]" />,
          onClick: () => void loadConfig(),
          disabled: loading,
        },
      ]}
      primaryAction={{
        label: saving ? "Saving..." : "Save",
        icon: <FiSave className="text-[13px]" />,
        loading: saving,
        onClick: () => void persistConfig(config),
      }}
    >
      <div className="space-y-4">
        {/* Global Controls Strip */}
        <div className="bg-white border border-neutral-200 p-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5 items-center">
            <label className="flex items-center justify-between gap-3 px-3 py-2 bg-neutral-50 border border-neutral-200 cursor-pointer">
              <span className="text-xs font-bold text-neutral-900">Engine</span>
              <input
                type="checkbox"
                checked={config.masterEnabled}
                onChange={(e) => setConfig((p) => ({ ...p, masterEnabled: e.target.checked }))}
                className="w-4 h-4 accent-[#0e4b5d]"
              />
            </label>

            <label className="flex items-center justify-between gap-3 px-3 py-2 bg-neutral-50 border border-neutral-200 cursor-pointer">
              <span className="text-xs font-bold text-neutral-900">Reduced Motion</span>
              <input
                type="checkbox"
                checked={config.respectReducedMotion}
                onChange={(e) =>
                  setConfig((p) => ({ ...p, respectReducedMotion: e.target.checked }))
                }
                className="w-4 h-4 accent-emerald-700"
              />
            </label>

            <label className="flex items-center justify-between gap-3 px-3 py-2 bg-neutral-50 border border-neutral-200 cursor-pointer">
              <span className="text-xs font-bold text-neutral-900">Pause Button</span>
              <input
                type="checkbox"
                checked={config.allowVisitorPauseToggle}
                onChange={(e) =>
                  setConfig((p) => ({ ...p, allowVisitorPauseToggle: e.target.checked }))
                }
                className="w-4 h-4 accent-[#0e4b5d]"
              />
            </label>

            <div className="flex items-center gap-2 px-3 py-1.5 bg-neutral-50 border border-neutral-200">
              <span className="text-[11px] font-bold uppercase text-neutral-500 shrink-0">
                Override
              </span>
              <select
                aria-label="Active Override"
                value={config.forcedRuleId || ""}
                onChange={(e) =>
                  setConfig((p) => ({ ...p, forcedRuleId: e.target.value || null }))
                }
                className="w-full text-xs py-1 px-2 border border-neutral-300 bg-white font-semibold rounded-none"
              >
                <option value="">Auto Schedule</option>
                {config.rules.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Interactive Motion Preview Bar */}
        <div className="border border-neutral-200 bg-neutral-950 overflow-hidden">
          <div className="relative h-40 overflow-hidden" style={{ backgroundColor: previewMotion.bgColor }}>
            <SeasonalParticleCanvas
              seasonType={previewMotion.legacySeasonType}
              calendarMotionId={previewMotion.id}
              motion={previewMotionSettings}
              interactive
            />
            <div className="absolute top-3 left-3 flex items-center gap-2.5 bg-black/55 px-3 py-2 border border-white/15 pointer-events-none">
              <CalendarShapeSwatch
                shapeKind={previewMotion.shapeKind}
                primaryColor={previewMotion.primaryColor}
                secondaryColor={previewMotion.secondaryColor}
                bgColor="#0f172a"
              />
              <div>
                <div className="text-xs font-extrabold uppercase tracking-[0.06em] text-white">
                  {previewMotion.code} · {previewMotion.name}
                </div>
                <div className="text-[11px] text-white/75">
                  {previewMotion.dateLabel} · {previewMotion.shapeName} · {previewMotion.motionLabel}
                </div>
              </div>
            </div>

            <div className="absolute top-3 right-3 flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleScheduleMotion(previewMotion)}
                className="no-btn-fx px-3 py-1.5 rounded-none bg-white/95 hover:bg-white text-neutral-950 text-[11px] font-extrabold uppercase tracking-[0.08em] border border-neutral-300 cursor-pointer inline-flex items-center gap-1"
              >
                <FiCalendar className="text-xs" />
                <span>Schedule Dates</span>
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleApplyMotionLive(previewMotion)}
                className="no-btn-fx px-3 py-1.5 rounded-none bg-[#0e4b5d] hover:bg-neutral-900 text-white text-[11px] font-extrabold uppercase tracking-[0.08em] border border-white/25 cursor-pointer inline-flex items-center gap-1 disabled:opacity-60"
              >
                <FiCheck className="text-xs" />
                <span>Set Live</span>
              </button>
            </div>
          </div>
        </div>

        {/* Mode & Category Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-neutral-200">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setViewMode("catalog");
                setBoardFilter("all");
              }}
              className={tabBtn(viewMode === "catalog" && boardFilter === "all")}
            >
              <FiList className="text-xs" />
              <span>All (100)</span>
            </button>
            {CALENDAR_BOARDS.map((b) => (
              <button
                key={b.board}
                type="button"
                onClick={() => {
                  setViewMode("catalog");
                  setBoardFilter(b.board);
                }}
                className={tabBtn(viewMode === "catalog" && boardFilter === b.board)}
              >
                <span>
                  {b.shortLabel} ({b.rangeLabel})
                </span>
              </button>
            ))}
            <button
              type="button"
              onClick={() => setViewMode("scheduled")}
              className={tabBtn(viewMode === "scheduled")}
            >
              <FiClock className="text-xs" />
              <span>Scheduled ({config.rules.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("boards")}
              className={tabBtn(viewMode === "boards")}
            >
              <FiGrid className="text-xs" />
              <span>Boards (4)</span>
            </button>
          </div>

          {viewMode === "catalog" && (
            <div className="flex items-center gap-2">
              <div className="relative">
                <FiSearch className="absolute left-2.5 top-1/2 -translate-y-1/2 text-neutral-400 text-xs pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search..."
                  aria-label="Search calendar motions"
                  className="pl-7 pr-3 py-1.5 w-48 border border-neutral-300 bg-white text-xs text-neutral-900 rounded-none focus:outline-none focus:border-neutral-900"
                />
              </div>
              <select
                aria-label="Filter by motion"
                value={motionFilter}
                onChange={(e) => setMotionFilter(e.target.value as CalendarMotionPattern | "all")}
                className="px-2.5 py-1.5 border border-neutral-300 bg-white text-xs font-semibold text-neutral-800 rounded-none"
              >
                <option value="all">All Motions</option>
                <option value="rising">Rising</option>
                <option value="falling">Falling</option>
                <option value="swirl">Swirl</option>
                <option value="burst">Burst</option>
                <option value="float">Float</option>
              </select>
            </div>
          )}
        </div>

        {/* VIEW 1: SIMPLE LIST VIEW (100 GLOBAL CALENDAR MOTIONS) */}
        {viewMode === "catalog" && (
          <div className="bg-white border border-neutral-200 overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-neutral-50 border-b border-neutral-200 text-[10px] font-extrabold uppercase tracking-[0.08em] text-neutral-500">
                  <th className="py-2.5 px-3 w-12">#</th>
                  <th className="py-2.5 px-3">Day</th>
                  <th className="py-2.5 px-3 w-24">Season</th>
                  <th className="py-2.5 px-3 w-44">Shape</th>
                  <th className="py-2.5 px-3 w-20">Motion</th>
                  <th className="py-2.5 px-3 w-44">Scheduled Dates</th>
                  <th className="py-2.5 px-3 w-48 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200">
                {filteredMotions.map((item) => {
                  const isPreview = previewMotion.id === item.id;
                  const isLive = config.forcedRuleId === item.id;
                  const scheduledRule = scheduledRuleByMotionId.get(item.id);
                  return (
                    <tr
                      key={item.id}
                      onClick={() => setPreviewMotionId(item.id)}
                      className={`cursor-pointer transition-colors ${
                        isPreview ? "bg-neutral-100" : "hover:bg-neutral-50"
                      }`}
                    >
                      <td className="py-2 px-3 font-mono font-bold text-neutral-500 tabular-nums">
                        {item.code}
                      </td>
                      <td className="py-2 px-3 font-bold text-neutral-950">
                        <div className="flex items-center gap-2.5">
                          <CalendarShapeSwatch
                            shapeKind={item.shapeKind}
                            primaryColor={item.primaryColor}
                            secondaryColor={item.secondaryColor}
                            bgColor={item.bgColor}
                          />
                          <span>{item.name}</span>
                          {isLive && (
                            <span className="px-1.5 py-0.5 text-[9.5px] font-extrabold uppercase bg-emerald-100 text-emerald-800 border border-emerald-200">
                              Live
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-2 px-3 text-neutral-600 font-semibold whitespace-nowrap">
                        {item.dateLabel}
                      </td>
                      <td className="py-2 px-3 text-neutral-800 font-semibold">
                        {item.shapeName}
                      </td>
                      <td className="py-2 px-3">
                        <span className="inline-block px-2 py-0.5 text-[10px] font-bold uppercase border border-neutral-200 bg-neutral-50 text-neutral-700">
                          {item.motionLabel}
                        </span>
                      </td>
                      <td
                        className="py-2 px-3 whitespace-nowrap"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleScheduleMotion(item);
                        }}
                      >
                        {scheduledRule ? (
                          <span className="inline-block px-2 py-0.5 font-mono text-[10.5px] font-bold border border-[#0e4b5d]/30 bg-[#0e4b5d]/5 text-[#0e4b5d]">
                            {formatRuleScheduleLabel(scheduledRule)}
                          </span>
                        ) : (
                          <span className="text-neutral-400 font-mono text-[11px]">—</span>
                        )}
                      </td>
                      <td
                        className="py-2 px-3 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            aria-label={`Preview ${item.name}`}
                            onClick={() => setPreviewMotionId(item.id)}
                            className={`no-btn-fx px-2 py-1 text-[11px] font-bold border cursor-pointer rounded-none ${
                              isPreview
                                ? "bg-neutral-950 text-white border-neutral-950"
                                : "bg-white text-neutral-700 border-neutral-200 hover:border-neutral-900"
                            }`}
                          >
                            <FiEye className="inline text-[11px]" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleScheduleMotion(item)}
                            className={`no-btn-fx px-2 py-1 text-[11px] font-bold border cursor-pointer rounded-none inline-flex items-center gap-1 ${
                              scheduledRule
                                ? "border-[#0e4b5d] bg-[#0e4b5d]/10 text-[#0e4b5d]"
                                : "border-neutral-200 bg-white text-neutral-700 hover:border-neutral-900"
                            }`}
                          >
                            <FiCalendar className="text-[11px]" />
                            <span>{scheduledRule ? "Dates" : "Schedule"}</span>
                          </button>
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => void handleApplyMotionLive(item)}
                            className={`no-btn-fx px-2.5 py-1 text-[11px] font-bold border cursor-pointer rounded-none ${
                              isLive
                                ? "bg-emerald-700 text-white border-emerald-700"
                                : "bg-neutral-950 text-white border-neutral-950 hover:bg-[#0e4b5d]"
                            }`}
                          >
                            {isLive ? "Active" : "Live"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {filteredMotions.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-neutral-500 font-semibold">
                      No matching days
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* VIEW 2: SCHEDULED RULES LIST + COMPACT EDITOR */}
        {viewMode === "scheduled" && (
          <div className="space-y-4">
            {/* Scheduled Toolbar: + Schedule Any Motion & Check Date */}
            <div className="bg-white border border-neutral-200 px-3 py-2.5 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={handleOpenNewScheduleModal}
                className="no-btn-fx px-3 py-1.5 bg-neutral-950 hover:bg-[#0e4b5d] text-white text-xs font-extrabold uppercase tracking-[0.08em] border border-neutral-950 cursor-pointer rounded-none inline-flex items-center gap-1.5"
              >
                <FiPlus className="text-xs" />
                <span>Schedule Motion</span>
              </button>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="text-[11px] font-bold uppercase text-neutral-500">Check Date</span>
                <input
                  type="date"
                  aria-label="Check scheduled date"
                  value={checkDateKey}
                  onChange={(e) => setCheckDateKey(e.target.value)}
                  className="px-2.5 py-1 border border-neutral-300 bg-white font-mono text-xs text-neutral-900 rounded-none"
                />
                <span
                  className={`px-2.5 py-1 text-[11px] font-bold border ${
                    checkDateResult
                      ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                      : "bg-neutral-50 text-neutral-500 border-neutral-200"
                  }`}
                >
                  {checkDateResult ? checkDateResult.name : "None"}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-5 bg-white border border-neutral-200 divide-y divide-neutral-200">
              {config.rules.map((rule) => {
                const isSelected = selectedRule?.id === rule.id;
                const status = getSeasonalRuleScheduleStatus(rule, now);
                const isForced = config.forcedRuleId === rule.id;
                const cal = getGlobalCalendarMotionById(rule.calendarMotionId);
                const statusBadge = isForced
                  ? { label: "Override", cls: "bg-neutral-950 text-white border-neutral-950" }
                  : status === "ACTIVE"
                  ? { label: "Active", cls: "bg-emerald-50 text-emerald-800 border-emerald-200" }
                  : status === "UPCOMING"
                  ? { label: "Scheduled", cls: "bg-sky-50 text-sky-800 border-sky-200" }
                  : status === "ALWAYS_ON"
                  ? { label: "Always", cls: "bg-emerald-50 text-emerald-800 border-emerald-200" }
                  : status === "ENDED"
                  ? { label: "Ended", cls: "bg-neutral-100 text-neutral-500 border-neutral-200" }
                  : { label: "Off", cls: "bg-neutral-50 text-neutral-500 border-neutral-200" };
                return (
                  <div
                    key={rule.id}
                    onClick={() => {
                      setSelectedRuleId(rule.id);
                      if (cal) setPreviewMotionId(cal.id);
                    }}
                    className={`px-3 py-2.5 flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                      isSelected ? "bg-neutral-100" : "bg-white hover:bg-neutral-50"
                    }`}
                  >
                    <div className="min-w-0 flex items-center gap-2.5">
                      {cal && (
                        <CalendarShapeSwatch
                          shapeKind={cal.shapeKind}
                          primaryColor={rule.motion.primaryColor}
                          secondaryColor={rule.motion.secondaryColor}
                          bgColor={cal.bgColor}
                        />
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-bold text-neutral-950 truncate">
                            {rule.name}
                          </span>
                          <span
                            className={`text-[9.5px] font-extrabold uppercase px-1.5 py-0.5 border ${statusBadge.cls}`}
                          >
                            {statusBadge.label}
                          </span>
                        </div>
                        <div className="text-[10.5px] font-mono text-neutral-500 truncate">
                          {formatRuleScheduleLabel(rule)}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteRule(rule.id);
                      }}
                      className={`no-btn-fx px-2 py-1 text-xs border cursor-pointer rounded-none ${
                        confirmDeleteId === rule.id
                          ? "bg-rose-600 text-white border-rose-600 font-bold"
                          : "bg-white text-neutral-500 border-neutral-200 hover:border-rose-600 hover:text-rose-600"
                      }`}
                      aria-label="Delete rule"
                    >
                      {confirmDeleteId === rule.id ? "Confirm" : <FiTrash2 />}
                    </button>
                  </div>
                );
              })}
              {config.rules.length === 0 && (
                <div className="p-6 text-center text-xs text-neutral-500 font-semibold">
                  No scheduled rules
                </div>
              )}
            </div>

            <div className="lg:col-span-7 space-y-4">
              {selectedRule ? (
                <div className="bg-white border border-neutral-200 p-4 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-neutral-200">
                    <span className="text-xs font-extrabold uppercase tracking-[0.08em] text-neutral-950">
                      {selectedRule.name}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {[
                        { id: "schedule" as const, label: "Schedule", icon: <FiClock /> },
                        { id: "motion" as const, label: "Motion", icon: <FiSliders /> },
                        { id: "ribbons" as const, label: "Ribbons", icon: <FiStar /> },
                      ].map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setEditorTab(t.id)}
                          className={tabBtn(editorTab === t.id)}
                        >
                          {t.icon}
                          <span>{t.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {editorTab === "schedule" && (
                    <div className="space-y-3 text-xs">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block font-bold text-neutral-700 mb-1">Name</label>
                          <input
                            type="text"
                            value={selectedRule.name}
                            onChange={(e) =>
                              updateSelectedRule((r) => ({ ...r, name: e.target.value }))
                            }
                            className="w-full px-3 py-2 border border-neutral-300 rounded-none bg-white"
                          />
                        </div>
                        <div>
                          <label className="block font-bold text-neutral-700 mb-1">
                            Calendar Motion
                          </label>
                          <select
                            value={selectedRule.calendarMotionId || ""}
                            onChange={(e) => {
                              const cal = getGlobalCalendarMotionById(e.target.value);
                              if (!cal) {
                                updateSelectedRule((r) => ({ ...r, calendarMotionId: undefined }));
                                return;
                              }
                              setPreviewMotionId(cal.id);
                              updateSelectedRule((r) => ({
                                ...r,
                                calendarMotionId: cal.id,
                                seasonType: cal.legacySeasonType,
                                motion: {
                                  ...r.motion,
                                  primaryColor: cal.primaryColor,
                                  secondaryColor: cal.secondaryColor,
                                },
                              }));
                            }}
                            className="w-full px-3 py-2 border border-neutral-300 rounded-none bg-white font-semibold"
                          >
                            <option value="">Classic Theme</option>
                            {GLOBAL_CALENDAR_MOTIONS.map((m) => (
                              <option key={m.id} value={m.id}>
                                {m.code} · {m.name} ({m.shapeName})
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="block font-bold text-neutral-700 mb-1">Mode</label>
                          <select
                            value={selectedRule.activationMode}
                            onChange={(e) =>
                              updateSelectedRule((r) => ({
                                ...r,
                                activationMode: e.target.value as SeasonalActivationMode,
                              }))
                            }
                            className="w-full px-3 py-2 border border-neutral-300 rounded-none bg-white"
                          >
                            <option value="SCHEDULED">Scheduled</option>
                            <option value="ALWAYS_ON">Always On</option>
                            <option value="MANUAL_OFF">Off</option>
                          </select>
                        </div>
                        <div>
                          <label className="block font-bold text-neutral-700 mb-1">Priority</label>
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
                            className="w-full px-3 py-2 border border-neutral-300 rounded-none bg-white"
                          />
                        </div>
                        <div className="flex items-end">
                          <label className="w-full flex items-center justify-between px-3 py-2 bg-neutral-50 border border-neutral-200 cursor-pointer">
                            <span className="font-bold text-neutral-800">Enabled</span>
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

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block font-bold text-neutral-700 mb-1">Start Date</label>
                          <input
                            type="date"
                            value={toLocalDateKeyFromIsoOrKey(selectedRule.startAt)}
                            onChange={(e) => {
                              const clean = normalizeScheduledDateStr(e.target.value);
                              if (clean) {
                                updateSelectedRule((r) => ({
                                  ...r,
                                  startAt: dateKeyToStartIso(clean),
                                }));
                              }
                            }}
                            className="w-full px-3 py-2 border border-neutral-300 rounded-none bg-white font-mono"
                          />
                        </div>
                        <div>
                          <label className="block font-bold text-neutral-700 mb-1">End Date</label>
                          <input
                            type="date"
                            value={toLocalDateKeyFromIsoOrKey(selectedRule.endAt)}
                            min={toLocalDateKeyFromIsoOrKey(selectedRule.startAt)}
                            onChange={(e) => {
                              const clean = normalizeScheduledDateStr(e.target.value);
                              if (clean) {
                                updateSelectedRule((r) => ({
                                  ...r,
                                  endAt: dateKeyToEndIso(clean),
                                }));
                              }
                            }}
                            className="w-full px-3 py-2 border border-neutral-300 rounded-none bg-white font-mono"
                          />
                        </div>
                      </div>

                      {/* Specific Dates Chips */}
                      <div className="space-y-2 p-3 bg-neutral-50 border border-neutral-200">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-neutral-800">Specific Dates</span>
                          <div className="flex items-center gap-1.5">
                            <input
                              type="date"
                              aria-label="Add specific date"
                              value={inlinePickDate}
                              onChange={(e) => setInlinePickDate(e.target.value)}
                              className="px-2 py-1 border border-neutral-300 bg-white font-mono text-xs rounded-none"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const clean = normalizeScheduledDateStr(inlinePickDate);
                                if (!clean) return;
                                updateSelectedRule((r) => ({
                                  ...r,
                                  activationMode: "SCHEDULED",
                                  scheduledDates: normalizeScheduledDates([
                                    ...(r.scheduledDates || []),
                                    clean,
                                  ]),
                                }));
                              }}
                              className="no-btn-fx px-2.5 py-1 bg-neutral-950 text-white font-bold border border-neutral-950 cursor-pointer rounded-none"
                            >
                              + Add
                            </button>
                          </div>
                        </div>
                        {(selectedRule.scheduledDates || []).length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {(selectedRule.scheduledDates || []).map((d) => (
                              <span
                                key={d}
                                className="inline-flex items-center gap-1.5 px-2 py-0.5 bg-white border border-neutral-300 font-mono text-[11px] font-bold text-neutral-900"
                              >
                                <span>{d}</span>
                                <button
                                  type="button"
                                  aria-label={`Remove date ${d}`}
                                  onClick={() =>
                                    updateSelectedRule((r) => ({
                                      ...r,
                                      scheduledDates: (r.scheduledDates || []).filter((x) => x !== d),
                                    }))
                                  }
                                  className="no-btn-fx text-neutral-500 hover:text-rose-600 cursor-pointer bg-transparent border-0 p-0 leading-none"
                                >
                                  <FiX className="text-[11px]" />
                                </button>
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                        <div>
                          <label className="block font-bold text-neutral-700 mb-1">From</label>
                          <input
                            type="time"
                            value={selectedRule.dailyStartTime || ""}
                            onChange={(e) =>
                              updateSelectedRule((r) => ({ ...r, dailyStartTime: e.target.value }))
                            }
                            className="w-full px-3 py-2 border border-neutral-300 rounded-none bg-white font-mono"
                          />
                        </div>
                        <div>
                          <label className="block font-bold text-neutral-700 mb-1">To</label>
                          <input
                            type="time"
                            value={selectedRule.dailyEndTime || ""}
                            onChange={(e) =>
                              updateSelectedRule((r) => ({ ...r, dailyEndTime: e.target.value }))
                            }
                            className="w-full px-3 py-2 border border-neutral-300 rounded-none bg-white font-mono"
                          />
                        </div>
                        <label className="w-full flex items-center justify-between px-3 py-2 bg-neutral-50 border border-neutral-200 cursor-pointer">
                          <span className="font-bold text-neutral-800">Repeat Yearly</span>
                          <input
                            type="checkbox"
                            checked={Boolean(selectedRule.repeatYearly)}
                            onChange={(e) =>
                              updateSelectedRule((r) => ({
                                ...r,
                                repeatYearly: e.target.checked,
                              }))
                            }
                            className="w-4 h-4 accent-[#0e4b5d]"
                          />
                        </label>
                      </div>

                      <div>
                        <label className="block font-bold text-neutral-700 mb-1">Fallback Theme</label>
                        <select
                          value={selectedRule.seasonType}
                          onChange={(e) =>
                            updateSelectedRule((r) => ({
                              ...r,
                              seasonType: e.target.value as SeasonEffectType,
                            }))
                          }
                          className="w-full px-3 py-2 border border-neutral-300 rounded-none bg-white"
                        >
                          {SEASON_TYPES.map((st) => (
                            <option key={st} value={st}>
                              {SEASON_TYPE_META[st].label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  )}

                  {editorTab === "motion" && (
                    <div className="space-y-3 text-xs">
                      <label className="flex items-center justify-between px-3 py-2 bg-neutral-50 border border-neutral-200 cursor-pointer">
                        <span className="font-bold text-neutral-900">Safe Cap</span>
                        <input
                          type="checkbox"
                          checked={selectedRule.motion.gentleSafeMode}
                          onChange={(e) =>
                            updateSelectedRule((r) => ({
                              ...r,
                              motion: { ...r.motion, gentleSafeMode: e.target.checked },
                            }))
                          }
                          className="w-4 h-4 accent-emerald-700"
                        />
                      </label>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <div className="flex justify-between font-bold text-neutral-700 mb-1">
                            <span>Speed</span>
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
                          <div className="flex justify-between font-bold text-neutral-700 mb-1">
                            <span>Density</span>
                            <span className="font-mono">{selectedRule.motion.density}</span>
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
                          <div className="flex justify-between font-bold text-neutral-700 mb-1">
                            <span>Opacity</span>
                            <span className="font-mono">
                              {Math.round(selectedRule.motion.opacity * 100)}%
                            </span>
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
                          <div className="flex justify-between font-bold text-neutral-700 mb-1">
                            <span>Sway</span>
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
                      </div>

                      <div className="flex flex-wrap items-center gap-5 pt-2 border-t border-neutral-200">
                        <label className="inline-flex items-center gap-2 font-bold text-neutral-700">
                          <span>Primary</span>
                          <input
                            type="color"
                            value={selectedRule.motion.primaryColor}
                            onChange={(e) =>
                              updateSelectedRule((r) => ({
                                ...r,
                                motion: { ...r.motion, primaryColor: e.target.value },
                              }))
                            }
                            className="w-8 h-7 border border-neutral-300 cursor-pointer"
                          />
                        </label>
                        <label className="inline-flex items-center gap-2 font-bold text-neutral-700">
                          <span>Secondary</span>
                          <input
                            type="color"
                            value={selectedRule.motion.secondaryColor}
                            onChange={(e) =>
                              updateSelectedRule((r) => ({
                                ...r,
                                motion: { ...r.motion, secondaryColor: e.target.value },
                              }))
                            }
                            className="w-8 h-7 border border-neutral-300 cursor-pointer"
                          />
                        </label>
                      </div>
                    </div>
                  )}

                  {editorTab === "ribbons" && (
                    <div className="space-y-4 text-xs">
                      {(["headerRibbon", "footerRibbon"] as const).map((key) => {
                        const ribbon = selectedRule[key];
                        return (
                          <div key={key} className="p-3 bg-neutral-50 border border-neutral-200 space-y-2.5">
                            <div className="flex items-center justify-between">
                              <span className="font-extrabold uppercase text-neutral-900">
                                {key === "headerRibbon" ? "Header" : "Footer"}
                              </span>
                              <label className="inline-flex items-center gap-2 font-bold cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={ribbon.enabled}
                                  onChange={(e) =>
                                    updateSelectedRule((r) => ({
                                      ...r,
                                      [key]: { ...r[key], enabled: e.target.checked },
                                    }))
                                  }
                                  className="w-4 h-4 accent-[#0e4b5d]"
                                />
                                <span>Enabled</span>
                              </label>
                            </div>
                            <SeasonalRibbonPreview
                              ribbon={ribbon}
                              placement={key === "headerRibbon" ? "header" : "footer"}
                              interactiveLinks={false}
                            />
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                              <input
                                type="text"
                                value={ribbon.badgeText}
                                placeholder="Badge"
                                onChange={(e) =>
                                  updateSelectedRule((r) => ({
                                    ...r,
                                    [key]: { ...r[key], badgeText: e.target.value },
                                  }))
                                }
                                className="px-2.5 py-1.5 border border-neutral-300 bg-white rounded-none"
                              />
                              <input
                                type="text"
                                value={ribbon.text}
                                placeholder="Text"
                                onChange={(e) =>
                                  updateSelectedRule((r) => ({
                                    ...r,
                                    [key]: { ...r[key], text: e.target.value },
                                  }))
                                }
                                className="px-2.5 py-1.5 border border-neutral-300 bg-white rounded-none"
                              />
                              <select
                                value={ribbon.style}
                                onChange={(e) =>
                                  updateSelectedRule((r) => ({
                                    ...r,
                                    [key]: { ...r[key], style: e.target.value as RibbonVisualStyle },
                                  }))
                                }
                                className="px-2.5 py-1.5 border border-neutral-300 bg-white rounded-none"
                              >
                                {RIBBON_STYLES.map((st) => (
                                  <option key={st.value} value={st.value}>
                                    {st.label}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              ) : (
                <div className="bg-white border border-neutral-200 p-8 text-center text-xs text-neutral-500">
                  Select a rule
                </div>
              )}
            </div>
            </div>
          </div>
        )}

        {/* VIEW 3: REFERENCE KEYFRAME BOARDS LIST */}
        {viewMode === "boards" && (
          <div className="space-y-4">
            {CALENDAR_BOARDS.map((b) => (
              <div key={b.board} className="bg-white border border-neutral-200">
                <div className="px-4 py-2.5 border-b border-neutral-200 flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase tracking-[0.08em] text-neutral-950">
                    Board {b.board}/4 · {b.title} ({b.rangeLabel})
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setBoardFilter(b.board);
                      setViewMode("catalog");
                    }}
                    className="no-btn-fx px-2.5 py-1 rounded-none border border-neutral-300 bg-white hover:border-neutral-900 text-[11px] font-bold text-neutral-800 cursor-pointer"
                  >
                    Open List
                  </button>
                </div>
                <div className="p-2 bg-neutral-950">
                  <img
                    src={b.referenceImage}
                    alt={`Board ${b.board} - ${b.title}`}
                    className="w-full h-auto block"
                  />
                </div>
              </div>
            ))}
          </div>
        )}

        <SeasonalDateScheduleModal
          open={scheduleModalOpen}
          initialMotion={scheduleModalMotion}
          existingRule={scheduleModalRule}
          hasActiveOverride={Boolean(config.forcedRuleId)}
          saving={saving}
          onClose={() => setScheduleModalOpen(false)}
          onSave={(draft) => void handleSaveDateSchedule(draft)}
        />
      </div>
    </AdminPortalShell>
  );
}
