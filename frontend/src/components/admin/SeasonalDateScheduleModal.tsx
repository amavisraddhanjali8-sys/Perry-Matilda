import { useEffect, useMemo, useState } from "react";
import { FiCalendar, FiPlus, FiX } from "react-icons/fi";
import {
  GLOBAL_CALENDAR_MOTIONS,
  getGlobalCalendarMotionById,
  type GlobalCalendarMotion,
} from "../../../../shared/globalCalendarMotions";
import {
  SEASON_TYPE_META,
  normalizeScheduledDateStr,
  normalizeScheduledDates,
  suggestDefaultDatesForCalendarMotion,
  toLocalDateKey,
  toLocalDateKeyFromIsoOrKey,
  type SeasonEffectType,
  type SeasonalEffectRule,
} from "../../../../shared/seasonalEffectsHelpers";

export interface SeasonalDateScheduleDraft {
  ruleId?: string;
  calendarMotionId?: string;
  seasonType: SeasonEffectType;
  name: string;
  scheduleType: "range" | "dates";
  startDate: string;
  endDate: string;
  scheduledDates: string[];
  dailyStartTime: string;
  dailyEndTime: string;
  repeatYearly: boolean;
  priority: number;
  clearManualOverride: boolean;
}

interface SeasonalDateScheduleModalProps {
  open: boolean;
  initialMotion?: GlobalCalendarMotion | null;
  existingRule?: SeasonalEffectRule | null;
  hasActiveOverride: boolean;
  saving: boolean;
  onClose: () => void;
  onSave: (draft: SeasonalDateScheduleDraft) => void;
}

const CLASSIC_TYPES = Object.keys(SEASON_TYPE_META) as SeasonEffectType[];

function addDays(dateKey: string, delta: number): string {
  const clean = normalizeScheduledDateStr(dateKey) || toLocalDateKey();
  const [y, m, d] = clean.split("-").map(Number);
  return toLocalDateKey(new Date(y, m - 1, d + delta));
}

export default function SeasonalDateScheduleModal({
  open,
  initialMotion,
  existingRule,
  hasActiveOverride,
  saving,
  onClose,
  onSave,
}: SeasonalDateScheduleModalProps) {
  const [motionKey, setMotionKey] = useState<string>("");
  const [name, setName] = useState("");
  const [scheduleType, setScheduleType] = useState<"range" | "dates">("range");
  const [startDate, setStartDate] = useState(toLocalDateKey());
  const [endDate, setEndDate] = useState(addDays(toLocalDateKey(), 3));
  const [scheduledDates, setScheduledDates] = useState<string[]>([]);
  const [pickDate, setPickDate] = useState(toLocalDateKey());
  const [dailyStartTime, setDailyStartTime] = useState("");
  const [dailyEndTime, setDailyEndTime] = useState("");
  const [repeatYearly, setRepeatYearly] = useState(false);
  const [priority, setPriority] = useState(95);
  const [clearManualOverride, setClearManualOverride] = useState(true);
  const [validationError, setValidationError] = useState("");

  useEffect(() => {
    if (!open) return;
    setValidationError("");
    const today = toLocalDateKey();

    if (existingRule) {
      const cal = getGlobalCalendarMotionById(existingRule.calendarMotionId);
      setMotionKey(cal ? `cal:${cal.id}` : `classic:${existingRule.seasonType}`);
      setName(existingRule.name);
      const existingDates = normalizeScheduledDates(existingRule.scheduledDates);
      if (existingDates.length > 0) {
        setScheduleType("dates");
        setScheduledDates(existingDates);
        setPickDate(existingDates[0]);
        setStartDate(existingDates[0]);
        setEndDate(existingDates[existingDates.length - 1]);
      } else {
        setScheduleType("range");
        const s = toLocalDateKeyFromIsoOrKey(existingRule.startAt);
        const e = toLocalDateKeyFromIsoOrKey(existingRule.endAt);
        setStartDate(s);
        setEndDate(e < s ? s : e);
        setScheduledDates([]);
        setPickDate(s);
      }
      setDailyStartTime(existingRule.dailyStartTime || "");
      setDailyEndTime(existingRule.dailyEndTime || "");
      setRepeatYearly(Boolean(existingRule.repeatYearly));
      setPriority(existingRule.priority || 95);
      setClearManualOverride(hasActiveOverride);
      return;
    }

    const targetMotion = initialMotion || GLOBAL_CALENDAR_MOTIONS[0];
    const suggested = suggestDefaultDatesForCalendarMotion(targetMotion.dateLabel);
    setMotionKey(`cal:${targetMotion.id}`);
    setName(targetMotion.name);
    setScheduleType("range");
    setStartDate(suggested.startDate);
    setEndDate(suggested.endDate);
    setScheduledDates([suggested.startDate]);
    setPickDate(suggested.startDate || today);
    setDailyStartTime("");
    setDailyEndTime("");
    setRepeatYearly(false);
    setPriority(95);
    setClearManualOverride(hasActiveOverride);
  }, [open, initialMotion, existingRule, hasActiveOverride]);

  const resolvedMotion = useMemo(() => {
    if (motionKey.startsWith("cal:")) {
      const cal = getGlobalCalendarMotionById(motionKey.slice(4));
      if (cal) {
        return {
          calendarMotionId: cal.id,
          seasonType: cal.legacySeasonType,
          defaultName: cal.name,
          dateLabel: cal.dateLabel,
        };
      }
    }
    if (motionKey.startsWith("classic:")) {
      const st = motionKey.slice(8) as SeasonEffectType;
      const meta = SEASON_TYPE_META[st] || SEASON_TYPE_META.christmas;
      return {
        calendarMotionId: undefined,
        seasonType: st,
        defaultName: meta.label,
        dateLabel: "",
      };
    }
    const fallback = GLOBAL_CALENDAR_MOTIONS[0];
    return {
      calendarMotionId: fallback.id,
      seasonType: fallback.legacySeasonType,
      defaultName: fallback.name,
      dateLabel: fallback.dateLabel,
    };
  }, [motionKey]);

  if (!open) return null;

  const handleMotionChange = (nextKey: string) => {
    setMotionKey(nextKey);
    if (nextKey.startsWith("cal:")) {
      const cal = getGlobalCalendarMotionById(nextKey.slice(4));
      if (cal) {
        setName(cal.name);
        if (!existingRule) {
          const suggested = suggestDefaultDatesForCalendarMotion(cal.dateLabel);
          setStartDate(suggested.startDate);
          setEndDate(suggested.endDate);
          setPickDate(suggested.startDate);
          if (scheduleType === "dates") {
            setScheduledDates([suggested.startDate]);
          }
        }
      }
    } else if (nextKey.startsWith("classic:")) {
      const st = nextKey.slice(8) as SeasonEffectType;
      setName(SEASON_TYPE_META[st]?.label || st);
    }
  };

  const handleAddSpecificDate = () => {
    const clean = normalizeScheduledDateStr(pickDate);
    if (!clean) return;
    setScheduledDates((prev) => normalizeScheduledDates([...prev, clean]));
    setValidationError("");
  };

  const handleRemoveSpecificDate = (dateKey: string) => {
    setScheduledDates((prev) => prev.filter((d) => d !== dateKey));
  };

  const applyRangePreset = (days: number) => {
    const today = toLocalDateKey();
    setScheduleType("range");
    setStartDate(today);
    setEndDate(days <= 1 ? today : addDays(today, days - 1));
    setValidationError("");
  };

  const handleSubmit = () => {
    if (scheduleType === "range") {
      const cleanStart = normalizeScheduledDateStr(startDate);
      const cleanEnd = normalizeScheduledDateStr(endDate);
      if (!cleanStart || !cleanEnd) {
        setValidationError("Select valid dates");
        return;
      }
      if (cleanEnd < cleanStart) {
        setValidationError("End date must be on or after start date");
        return;
      }
      onSave({
        ruleId: existingRule?.id,
        calendarMotionId: resolvedMotion.calendarMotionId,
        seasonType: resolvedMotion.seasonType,
        name: name.trim() || resolvedMotion.defaultName,
        scheduleType: "range",
        startDate: cleanStart,
        endDate: cleanEnd,
        scheduledDates: [],
        dailyStartTime,
        dailyEndTime,
        repeatYearly,
        priority,
        clearManualOverride,
      });
      return;
    }

    const cleanDates = normalizeScheduledDates(
      scheduledDates.length > 0 ? scheduledDates : [pickDate]
    );
    if (cleanDates.length === 0) {
      setValidationError("Add at least one date");
      return;
    }
    onSave({
      ruleId: existingRule?.id,
      calendarMotionId: resolvedMotion.calendarMotionId,
      seasonType: resolvedMotion.seasonType,
      name: name.trim() || resolvedMotion.defaultName,
      scheduleType: "dates",
      startDate: cleanDates[0],
      endDate: cleanDates[cleanDates.length - 1],
      scheduledDates: cleanDates,
      dailyStartTime,
      dailyEndTime,
      repeatYearly,
      priority,
      clearManualOverride,
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Schedule Dates"
      className="fixed inset-0 z-[1050] bg-black/50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-white border border-neutral-900 rounded-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-neutral-200 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.08em] text-neutral-950">
            <FiCalendar className="text-sm" />
            <span>Schedule Dates</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="no-btn-fx p-1 border border-neutral-200 hover:border-neutral-900 text-neutral-700 bg-white cursor-pointer rounded-none"
          >
            <FiX className="text-sm" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 space-y-3.5 text-xs">
          {/* Motion Picker */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="sched-motion" className="block font-bold text-neutral-700 mb-1">
                Motion
              </label>
              <select
                id="sched-motion"
                value={motionKey}
                onChange={(e) => handleMotionChange(e.target.value)}
                className="w-full px-2.5 py-2 border border-neutral-300 bg-white font-semibold text-neutral-900 rounded-none"
              >
                <optgroup label="Global Calendar (100)">
                  {GLOBAL_CALENDAR_MOTIONS.map((m) => (
                    <option key={m.id} value={`cal:${m.id}`}>
                      {m.code} · {m.name}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Classic Themes">
                  {CLASSIC_TYPES.map((st) => (
                    <option key={st} value={`classic:${st}`}>
                      {SEASON_TYPE_META[st].label}
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>

            <div>
              <label htmlFor="sched-name" className="block font-bold text-neutral-700 mb-1">
                Label
              </label>
              <input
                id="sched-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-2.5 py-2 border border-neutral-300 bg-white text-neutral-900 rounded-none"
              />
            </div>
          </div>

          {/* Schedule Type Switch */}
          <div className="flex items-center justify-between gap-2 pt-1">
            <div className="inline-flex border border-neutral-300">
              <button
                type="button"
                onClick={() => {
                  setScheduleType("range");
                  setValidationError("");
                }}
                className={`no-btn-fx px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.06em] cursor-pointer rounded-none border-0 ${
                  scheduleType === "range"
                    ? "bg-neutral-950 text-white"
                    : "bg-white text-neutral-700 hover:bg-neutral-50"
                }`}
              >
                Date Range
              </button>
              <button
                type="button"
                onClick={() => {
                  setScheduleType("dates");
                  setValidationError("");
                  if (scheduledDates.length === 0 && startDate) {
                    setScheduledDates([startDate]);
                  }
                }}
                className={`no-btn-fx px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.06em] cursor-pointer rounded-none border-0 border-l border-neutral-300 ${
                  scheduleType === "dates"
                    ? "bg-neutral-950 text-white"
                    : "bg-white text-neutral-700 hover:bg-neutral-50"
                }`}
              >
                Specific Dates
              </button>
            </div>

            {scheduleType === "range" && (
              <div className="flex items-center gap-1">
                {[
                  { label: "Today", days: 1 },
                  { label: "3d", days: 3 },
                  { label: "7d", days: 7 },
                  { label: "30d", days: 30 },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => applyRangePreset(preset.days)}
                    className="no-btn-fx px-2 py-1 text-[10.5px] font-bold border border-neutral-200 bg-neutral-50 hover:border-neutral-900 text-neutral-800 cursor-pointer rounded-none"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Date Range Inputs */}
          {scheduleType === "range" ? (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="sched-start" className="block font-bold text-neutral-700 mb-1">
                  Start Date
                </label>
                <input
                  id="sched-start"
                  type="date"
                  value={startDate}
                  onChange={(e) => {
                    const nextStart = e.target.value;
                    setStartDate(nextStart);
                    if (endDate && nextStart > endDate) {
                      setEndDate(nextStart);
                    }
                    setValidationError("");
                  }}
                  className="w-full px-2.5 py-2 border border-neutral-300 bg-white font-mono text-neutral-900 rounded-none"
                />
              </div>
              <div>
                <label htmlFor="sched-end" className="block font-bold text-neutral-700 mb-1">
                  End Date
                </label>
                <input
                  id="sched-end"
                  type="date"
                  value={endDate}
                  min={startDate}
                  onChange={(e) => {
                    setEndDate(e.target.value);
                    setValidationError("");
                  }}
                  className="w-full px-2.5 py-2 border border-neutral-300 bg-white font-mono text-neutral-900 rounded-none"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <label htmlFor="sched-pick-date" className="block font-bold text-neutral-700 mb-1">
                    Add Date
                  </label>
                  <input
                    id="sched-pick-date"
                    type="date"
                    value={pickDate}
                    onChange={(e) => setPickDate(e.target.value)}
                    className="w-full px-2.5 py-2 border border-neutral-300 bg-white font-mono text-neutral-900 rounded-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleAddSpecificDate}
                  className="no-btn-fx px-3 py-2 bg-neutral-950 hover:bg-[#0e4b5d] text-white font-bold uppercase tracking-[0.06em] border border-neutral-950 cursor-pointer rounded-none inline-flex items-center gap-1"
                >
                  <FiPlus className="text-xs" />
                  <span>Add</span>
                </button>
              </div>

              <div className="min-h-[42px] p-2 bg-neutral-50 border border-neutral-200 flex flex-wrap gap-1.5">
                {scheduledDates.length === 0 ? (
                  <span className="text-[11px] text-neutral-500 font-semibold">No dates</span>
                ) : (
                  scheduledDates.map((d) => (
                    <span
                      key={d}
                      className="inline-flex items-center gap-1.5 px-2 py-1 bg-white border border-neutral-300 font-mono text-[11px] font-bold text-neutral-900"
                    >
                      <span>{d}</span>
                      <button
                        type="button"
                        aria-label={`Remove ${d}`}
                        onClick={() => handleRemoveSpecificDate(d)}
                        className="no-btn-fx text-neutral-500 hover:text-rose-600 cursor-pointer bg-transparent border-0 p-0 leading-none"
                      >
                        <FiX className="text-[11px]" />
                      </button>
                    </span>
                  ))
                )}
              </div>
            </div>
          )}

          {/* Optional Daily Hours & Priority */}
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label htmlFor="sched-from" className="block font-bold text-neutral-700 mb-1">
                From
              </label>
              <input
                id="sched-from"
                type="time"
                value={dailyStartTime}
                onChange={(e) => setDailyStartTime(e.target.value)}
                className="w-full px-2.5 py-2 border border-neutral-300 bg-white font-mono text-neutral-900 rounded-none"
              />
            </div>
            <div>
              <label htmlFor="sched-to" className="block font-bold text-neutral-700 mb-1">
                To
              </label>
              <input
                id="sched-to"
                type="time"
                value={dailyEndTime}
                onChange={(e) => setDailyEndTime(e.target.value)}
                className="w-full px-2.5 py-2 border border-neutral-300 bg-white font-mono text-neutral-900 rounded-none"
              />
            </div>
            <div>
              <label htmlFor="sched-priority" className="block font-bold text-neutral-700 mb-1">
                Priority
              </label>
              <input
                id="sched-priority"
                type="number"
                min={1}
                max={999}
                value={priority}
                onChange={(e) => setPriority(Number(e.target.value) || 50)}
                className="w-full px-2.5 py-2 border border-neutral-300 bg-white font-mono text-neutral-900 rounded-none"
              />
            </div>
          </div>

          {/* Toggles */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <label className="flex items-center justify-between px-3 py-2 bg-neutral-50 border border-neutral-200 cursor-pointer">
              <span className="font-bold text-neutral-900">Repeat Yearly</span>
              <input
                type="checkbox"
                checked={repeatYearly}
                onChange={(e) => setRepeatYearly(e.target.checked)}
                className="w-4 h-4 accent-[#0e4b5d]"
              />
            </label>

            {hasActiveOverride && (
              <label className="flex items-center justify-between px-3 py-2 bg-neutral-50 border border-neutral-200 cursor-pointer">
                <span className="font-bold text-neutral-900">Auto Schedule</span>
                <input
                  type="checkbox"
                  checked={clearManualOverride}
                  onChange={(e) => setClearManualOverride(e.target.checked)}
                  className="w-4 h-4 accent-emerald-700"
                />
              </label>
            )}
          </div>

          {validationError && (
            <div className="px-3 py-2 bg-rose-50 border border-rose-300 text-rose-700 font-bold">
              {validationError}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-3 border-t border-neutral-200 flex items-center justify-end gap-2 bg-neutral-50">
          <button
            type="button"
            onClick={onClose}
            className="no-btn-fx px-3.5 py-2 border border-neutral-300 bg-white hover:border-neutral-900 text-neutral-800 text-xs font-bold uppercase tracking-[0.06em] cursor-pointer rounded-none"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSubmit}
            className="no-btn-fx px-4 py-2 bg-neutral-950 hover:bg-[#0e4b5d] text-white text-xs font-extrabold uppercase tracking-[0.08em] border border-neutral-950 cursor-pointer rounded-none disabled:opacity-60"
          >
            {saving ? "Saving..." : "Save Schedule"}
          </button>
        </div>
      </div>
    </div>
  );
}
