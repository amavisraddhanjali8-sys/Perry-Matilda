/**
 * Seasonal Effects, Scheduled Automation & Header/Footer Ribbon Helpers
 * Supports automatic date/time scheduling, eye-safe motion limits ("less harmful"),
 * custom particle physics (speed, density, circle size, opacity, sway, drift),
 * and unique visual motifs for every season & cultural occasion.
 */

export type SeasonEffectType =
  | "christmas"
  | "new_year"
  | "avurudu"
  | "vesak"
  | "valentine"
  | "spring"
  | "autumn"
  | "diwali";

export type SeasonalActivationMode = "SCHEDULED" | "ALWAYS_ON" | "MANUAL_OFF";
export type RibbonVisualStyle = "garland" | "shimmer" | "marquee" | "minimal";

export interface SeasonalRibbonConfig {
  enabled: boolean;
  badgeText: string;
  text: string;
  ctaLabel: string;
  ctaUrl: string;
  bgColor: string;
  accentColor: string;
  textColor: string;
  style: RibbonVisualStyle;
}

export interface SeasonalMotionSettings {
  /** Eye-friendly safeguard: caps speed, opacity, and particle count so motion stays calm */
  gentleSafeMode: boolean;
  /** Fall / drift speed multiplier (0.2 - 3.0) */
  speed: number;
  /** Number of on-screen particles (5 - 90) */
  density: number;
  /** Minimum circle/particle radius in px (2 - 18) */
  circleSizeMin: number;
  /** Maximum circle/particle radius in px (4 - 28) */
  circleSizeMax: number;
  /** Particle opacity (0.1 - 0.85) */
  opacity: number;
  /** Gentle horizontal sine-wave sway amplitude (0 - 60) */
  swayAmplitude: number;
  /** Wind drift velocity (-2.0 to 2.0) */
  windDrift: number;
  /** Layer soft bokeh/snow circles alongside seasonal shapes */
  includeSoftCircles: boolean;
  /** Pulse / cycle rhythm duration in seconds (4 - 30) */
  cycleSeconds: number;
  /** Custom primary & secondary particle colors */
  primaryColor: string;
  secondaryColor: string;
}

export interface SeasonalEffectRule {
  id: string;
  name: string;
  seasonType: SeasonEffectType;
  calendarMotionId?: string;
  description: string;
  enabled: boolean;
  activationMode: SeasonalActivationMode;
  /** ISO date or datetime string (inclusive) */
  startAt: string;
  /** ISO date or datetime string (inclusive) */
  endAt: string;
  /** Optional list of specific YYYY-MM-DD dates when this motion runs */
  scheduledDates?: string[];
  /** When true, scheduled range or dates repeat every year automatically */
  repeatYearly?: boolean;
  /** Optional daily start window HH:MM (e.g. "08:00") */
  dailyStartTime?: string;
  /** Optional daily end window HH:MM (e.g. "23:59") */
  dailyEndTime?: string;
  priority: number;
  motion: SeasonalMotionSettings;
  headerRibbon: SeasonalRibbonConfig;
  footerRibbon: SeasonalRibbonConfig;
  updatedAt?: string;
}

export interface SeasonalEffectsSystemConfig {
  masterEnabled: boolean;
  respectReducedMotion: boolean;
  allowVisitorPauseToggle: boolean;
  /** Optional forced preview/live rule ID overriding schedules */
  forcedRuleId: string | null;
  rules: SeasonalEffectRule[];
  updatedAt: string;
}

export const SEASONAL_EFFECTS_UPDATED_EVENT = "innovista-seasonal-effects-updated";

export const SEASON_TYPE_META: Record<
  SeasonEffectType,
  {
    label: string;
    particleLabel: string;
    defaultPrimary: string;
    defaultSecondary: string;
    defaultBg: string;
    defaultAccent: string;
  }
> = {
  christmas: {
    label: "Christmas Snowfall",
    particleLabel: "Snowflakes & Frost Circles",
    defaultPrimary: "#ffffff",
    defaultSecondary: "#bae6fd",
    defaultBg: "#0f3d3e",
    defaultAccent: "#f59e0b",
  },
  new_year: {
    label: "New Year Starlight",
    particleLabel: "Gold Sparkles & Celebration Orbs",
    defaultPrimary: "#fde047",
    defaultSecondary: "#f8fafc",
    defaultBg: "#0f172a",
    defaultAccent: "#fbbf24",
  },
  avurudu: {
    label: "Sinhala & Tamil New Year",
    particleLabel: "Marigold Petals & Sunrise Rings",
    defaultPrimary: "#f59e0b",
    defaultSecondary: "#ef4444",
    defaultBg: "#7c2d12",
    defaultAccent: "#fcd34d",
  },
  vesak: {
    label: "Vesak Lanterns",
    particleLabel: "Rising Lanterns & Lotus Orbs",
    defaultPrimary: "#fbbf24",
    defaultSecondary: "#f9a8d4",
    defaultBg: "#312e81",
    defaultAccent: "#fde68a",
  },
  valentine: {
    label: "Valentine Rose Drift",
    particleLabel: "Soft Hearts & Rose Bokeh",
    defaultPrimary: "#fb7185",
    defaultSecondary: "#fda4af",
    defaultBg: "#881337",
    defaultAccent: "#fecdd3",
  },
  spring: {
    label: "Spring Cherry Blossoms",
    particleLabel: "Drifting Sakura Petals",
    defaultPrimary: "#f9a8d4",
    defaultSecondary: "#fbcfe8",
    defaultBg: "#14532d",
    defaultAccent: "#f9a8d4",
  },
  autumn: {
    label: "Autumn Maple Drift",
    particleLabel: "Swirling Maple & Amber Leaves",
    defaultPrimary: "#ea580c",
    defaultSecondary: "#f59e0b",
    defaultBg: "#431407",
    defaultAccent: "#fb923c",
  },
  diwali: {
    label: "Diwali Festival of Lights",
    particleLabel: "Warm Firefly Embers & Gold Halos",
    defaultPrimary: "#fbbf24",
    defaultSecondary: "#c084fc",
    defaultBg: "#3b0764",
    defaultAccent: "#fde047",
  },
};

export function clampNum(value: unknown, min: number, max: number, fallback: number): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

export function sanitizeHexColor(value: unknown, fallback: string): string {
  const raw = String(value || "").trim();
  if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(raw)) return raw;
  return fallback;
}

export function getEffectiveMotionSettings(motion: SeasonalMotionSettings): SeasonalMotionSettings {
  const safeMin = clampNum(motion.circleSizeMin, 2, 18, 3);
  const safeMax = Math.max(safeMin + 1, clampNum(motion.circleSizeMax, 4, 28, 10));
  if (!motion.gentleSafeMode) {
    return {
      ...motion,
      speed: clampNum(motion.speed, 0.2, 3.0, 0.9),
      density: Math.round(clampNum(motion.density, 5, 90, 32)),
      circleSizeMin: safeMin,
      circleSizeMax: safeMax,
      opacity: clampNum(motion.opacity, 0.1, 0.85, 0.48),
      swayAmplitude: clampNum(motion.swayAmplitude, 0, 60, 22),
      windDrift: clampNum(motion.windDrift, -2, 2, 0.25),
      cycleSeconds: clampNum(motion.cycleSeconds, 4, 30, 12),
    };
  }
  // Gentle Eye-Safe caps ("less harmful"): low contrast drift, calm speed, moderate count
  return {
    ...motion,
    gentleSafeMode: true,
    speed: clampNum(motion.speed, 0.2, 1.15, 0.65),
    density: Math.round(clampNum(motion.density, 5, 36, 24)),
    circleSizeMin: Math.min(safeMin, 8),
    circleSizeMax: Math.min(safeMax, 14),
    opacity: clampNum(motion.opacity, 0.12, 0.45, 0.36),
    swayAmplitude: clampNum(motion.swayAmplitude, 0, 28, 16),
    windDrift: clampNum(motion.windDrift, -0.8, 0.8, 0.18),
    cycleSeconds: clampNum(motion.cycleSeconds, 8, 30, 14),
  };
}

export function createDefaultSeasonalRule(
  seasonType: SeasonEffectType,
  overrides: Partial<SeasonalEffectRule> = {}
): SeasonalEffectRule {
  const meta = SEASON_TYPE_META[seasonType];
  const baseId = overrides.id || `season-${seasonType}`;
  return {
    id: baseId,
    name: overrides.name || meta.label,
    seasonType,
    calendarMotionId: overrides.calendarMotionId || undefined,
    description: overrides.description || "",
    enabled: overrides.enabled ?? true,
    activationMode: overrides.activationMode || "SCHEDULED",
    startAt: overrides.startAt || "2026-12-01T00:00:00.000Z",
    endAt: overrides.endAt || "2026-12-31T23:59:59.000Z",
    scheduledDates: normalizeScheduledDates(overrides.scheduledDates),
    repeatYearly: Boolean(overrides.repeatYearly),
    dailyStartTime: overrides.dailyStartTime || "",
    dailyEndTime: overrides.dailyEndTime || "",
    priority: overrides.priority ?? 10,
    motion: {
      gentleSafeMode: true,
      speed: 0.72,
      density: 28,
      circleSizeMin: 3,
      circleSizeMax: 11,
      opacity: 0.38,
      swayAmplitude: 18,
      windDrift: 0.2,
      includeSoftCircles: true,
      cycleSeconds: 14,
      primaryColor: meta.defaultPrimary,
      secondaryColor: meta.defaultSecondary,
      ...(overrides.motion || {}),
    },
    headerRibbon: {
      enabled: true,
      badgeText: meta.label.toUpperCase(),
      text: `Celebrate ${meta.label} — Exclusive Showroom Chair & Sofa Savings`,
      ctaLabel: "Shop Festive Deals",
      ctaUrl: "/deals",
      bgColor: meta.defaultBg,
      accentColor: meta.defaultAccent,
      textColor: "#ffffff",
      style: "garland",
      ...(overrides.headerRibbon || {}),
    },
    footerRibbon: {
      enabled: true,
      badgeText: "SEASONAL PRIVILEGE",
      text: `Complimentary festive delivery & white-glove setup during ${meta.label}`,
      ctaLabel: "Claim Voucher",
      ctaUrl: "/deals",
      bgColor: meta.defaultBg,
      accentColor: meta.defaultAccent,
      textColor: "#ffffff",
      style: "shimmer",
      ...(overrides.footerRibbon || {}),
    },
    updatedAt: overrides.updatedAt || new Date().toISOString(),
  };
}

export const DEFAULT_SEASONAL_EFFECTS_CONFIG: SeasonalEffectsSystemConfig = {
  masterEnabled: true,
  respectReducedMotion: true,
  allowVisitorPauseToggle: true,
  forcedRuleId: null,
  updatedAt: "2026-12-01T00:00:00.000Z",
  rules: [
    createDefaultSeasonalRule("christmas", {
      id: "season-christmas",
      name: "Christmas Snowfall & Festive Ribbons",
      description: "Calm, eye-safe falling snow crystals and soft bokeh snow circles across the showroom.",
      enabled: true,
      activationMode: "SCHEDULED",
      startAt: "2026-12-01T00:00:00.000Z",
      endAt: "2026-12-31T23:59:59.000Z",
      priority: 100,
      motion: {
        gentleSafeMode: true,
        speed: 0.72,
        density: 30,
        circleSizeMin: 3,
        circleSizeMax: 11,
        opacity: 0.42,
        swayAmplitude: 18,
        windDrift: 0.22,
        includeSoftCircles: true,
        cycleSeconds: 14,
        primaryColor: "#ffffff",
        secondaryColor: "#bae6fd",
      },
      headerRibbon: {
        enabled: true,
        badgeText: "CHRISTMAS SHOWCASE",
        text: "Season's Greetings · Up to 30% Off Designer Chairs & Sofas with Festive Vouchers",
        ctaLabel: "Explore Holiday Deals",
        ctaUrl: "/deals",
        bgColor: "#0e3b3e",
        accentColor: "#f59e0b",
        textColor: "#ffffff",
        style: "garland",
      },
      footerRibbon: {
        enabled: true,
        badgeText: "WINTER GIFTING",
        text: "Holiday White-Glove Islandwide Delivery · Free Setup on Qualifying Seating Suites",
        ctaLabel: "View Seating",
        ctaUrl: "/shop",
        bgColor: "#14353d",
        accentColor: "#38bdf8",
        textColor: "#f8fafc",
        style: "shimmer",
      },
    }),
    createDefaultSeasonalRule("new_year", {
      id: "season-new-year",
      name: "New Year Starlight Celebration",
      startAt: "2027-01-01T00:00:00.000Z",
      endAt: "2027-01-10T23:59:59.000Z",
      priority: 95,
    }),
    createDefaultSeasonalRule("valentine", {
      id: "season-valentine",
      name: "Valentine's Lounge Collection",
      startAt: "2027-02-07T00:00:00.000Z",
      endAt: "2027-02-15T23:59:59.000Z",
      priority: 80,
    }),
    createDefaultSeasonalRule("avurudu", {
      id: "season-avurudu",
      name: "Avurudu Festive Harvest",
      startAt: "2027-04-05T00:00:00.000Z",
      endAt: "2027-04-20T23:59:59.000Z",
      priority: 90,
    }),
    createDefaultSeasonalRule("vesak", {
      id: "season-vesak",
      name: "Vesak Serene Lanterns",
      startAt: "2027-05-15T00:00:00.000Z",
      endAt: "2027-05-25T23:59:59.000Z",
      priority: 85,
    }),
    createDefaultSeasonalRule("diwali", {
      id: "season-diwali",
      name: "Diwali Festival of Lights",
      startAt: "2027-10-25T00:00:00.000Z",
      endAt: "2027-11-05T23:59:59.000Z",
      priority: 85,
    }),
  ],
};

const DATE_ONLY_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

export function normalizeScheduledDateStr(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim().slice(0, 10);
  const match = trimmed.match(DATE_ONLY_REGEX);
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  if (y < 2000 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return null;
  const check = new Date(Date.UTC(y, m - 1, d));
  if (
    check.getUTCFullYear() !== y ||
    check.getUTCMonth() !== m - 1 ||
    check.getUTCDate() !== d
  ) {
    return null;
  }
  return trimmed;
}

export function normalizeScheduledDates(values: unknown): string[] {
  if (!Array.isArray(values)) return [];
  const unique = new Set<string>();
  for (const item of values) {
    const clean = normalizeScheduledDateStr(item);
    if (clean) unique.add(clean);
    if (unique.size >= 60) break;
  }
  return Array.from(unique).sort();
}

export function toLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function dateKeyToStartIso(dateKey: string): string {
  const clean = normalizeScheduledDateStr(dateKey);
  if (!clean) return new Date().toISOString();
  const [y, m, d] = clean.split("-").map(Number);
  return new Date(y, m - 1, d, 0, 0, 0, 0).toISOString();
}

export function dateKeyToEndIso(dateKey: string): string {
  const clean = normalizeScheduledDateStr(dateKey);
  if (!clean) return new Date().toISOString();
  const [y, m, d] = clean.split("-").map(Number);
  return new Date(y, m - 1, d, 23, 59, 59, 999).toISOString();
}

const MONTH_NAME_MAP: Record<string, number> = {
  jan: 1,
  feb: 2,
  mar: 3,
  apr: 4,
  may: 5,
  jun: 6,
  jul: 7,
  aug: 8,
  sep: 9,
  oct: 10,
  nov: 11,
  dec: 12,
};

export function suggestDefaultDatesForCalendarMotion(
  dateLabel: string,
  refDate: Date = new Date()
): { startDate: string; endDate: string } {
  const year = refDate.getFullYear();
  const raw = String(dateLabel || "").trim();
  const monthMatch = raw.match(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b/i);
  if (monthMatch) {
    const monthNum = MONTH_NAME_MAP[monthMatch[1].toLowerCase()];
    const rangeMatch = raw.match(/\b(\d{1,2})\s*[-–]\s*(\d{1,2})\b/);
    const dayMatch = raw.match(/\b(\d{1,2})\b/);
    const pad = (n: number) => String(n).padStart(2, "0");
    if (rangeMatch) {
      const d1 = Math.min(28, Math.max(1, Number(rangeMatch[1])));
      const d2 = Math.min(31, Math.max(d1, Number(rangeMatch[2])));
      const startKey = normalizeScheduledDateStr(`${year}-${pad(monthNum)}-${pad(d1)}`);
      const endKey = normalizeScheduledDateStr(`${year}-${pad(monthNum)}-${pad(d2)}`) || startKey;
      if (startKey && endKey) return { startDate: startKey, endDate: endKey };
    }
    if (dayMatch) {
      const dayNum = Math.min(31, Math.max(1, Number(dayMatch[1])));
      const key = normalizeScheduledDateStr(`${year}-${pad(monthNum)}-${pad(dayNum)}`);
      if (key) return { startDate: key, endDate: key };
    }
    // Month-only label (e.g. "May", "Jan"): default to a 3-day window around mid-month or today if same month
    if (refDate.getMonth() + 1 === monthNum) {
      const end = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate() + 3);
      return { startDate: toLocalDateKey(refDate), endDate: toLocalDateKey(end) };
    }
    const startKey = `${year}-${pad(monthNum)}-14`;
    const endKey = `${year}-${pad(monthNum)}-16`;
    return { startDate: startKey, endDate: endKey };
  }
  const end = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate() + 3);
  return { startDate: toLocalDateKey(refDate), endDate: toLocalDateKey(end) };
}

export function formatRuleScheduleLabel(rule: SeasonalEffectRule): string {
  if (rule.activationMode === "ALWAYS_ON") return "Always On";
  if (rule.activationMode === "MANUAL_OFF") return "Off";
  const yearlySuffix = rule.repeatYearly ? " · Yearly" : "";
  const dates = normalizeScheduledDates(rule.scheduledDates);
  if (dates.length === 1) {
    return `${dates[0]}${yearlySuffix}`;
  }
  if (dates.length > 1) {
    return `${dates[0]} (+${dates.length - 1})${yearlySuffix}`;
  }
  const startDay = toLocalDateKeyFromIsoOrKey(rule.startAt);
  const endDay = toLocalDateKeyFromIsoOrKey(rule.endAt);
  if (startDay === endDay) {
    return `${startDay}${yearlySuffix}`;
  }
  return `${startDay} → ${endDay}${yearlySuffix}`;
}

export function toLocalDateKeyFromIsoOrKey(value: string): string {
  const direct = normalizeScheduledDateStr(value);
  if (direct) return direct;
  const ms = Date.parse(value);
  if (!Number.isFinite(ms)) return toLocalDateKey();
  return toLocalDateKey(new Date(ms));
}

export type SeasonalRuleScheduleStatus = "ACTIVE" | "UPCOMING" | "ENDED" | "ALWAYS_ON" | "OFF";

export function getSeasonalRuleScheduleStatus(
  rule: SeasonalEffectRule,
  now: Date = new Date()
): SeasonalRuleScheduleStatus {
  if (!rule.enabled || rule.activationMode === "MANUAL_OFF") return "OFF";
  if (rule.activationMode === "ALWAYS_ON") return "ALWAYS_ON";
  if (isSeasonalRuleActiveAt(rule, now)) return "ACTIVE";

  const todayKey = toLocalDateKey(now);
  const dates = normalizeScheduledDates(rule.scheduledDates);
  if (dates.length > 0) {
    if (rule.repeatYearly) return "UPCOMING";
    return dates.some((d) => d > todayKey) ? "UPCOMING" : "ENDED";
  }

  if (rule.repeatYearly) return "UPCOMING";
  const endMs = Date.parse(rule.endAt);
  if (Number.isFinite(endMs) && now.getTime() > endMs) return "ENDED";
  return "UPCOMING";
}

function parseTimeToMinutes(hhmm?: string): number | null {
  if (!hhmm || typeof hhmm !== "string") return null;
  const match = hhmm.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

export function isSeasonalRuleActiveAt(rule: SeasonalEffectRule, now: Date = new Date()): boolean {
  if (!rule.enabled || rule.activationMode === "MANUAL_OFF") return false;
  if (rule.activationMode === "ALWAYS_ON") return true;

  const localKey = toLocalDateKey(now);
  const localMonthDay = localKey.slice(5, 10);
  const specificDates = normalizeScheduledDates(rule.scheduledDates);

  if (specificDates.length > 0) {
    const matched = rule.repeatYearly
      ? specificDates.some((d) => d.slice(5, 10) === localMonthDay)
      : specificDates.includes(localKey);
    if (!matched) return false;
  } else if (rule.repeatYearly) {
    const startDay = toLocalDateKeyFromIsoOrKey(rule.startAt);
    const endDay = toLocalDateKeyFromIsoOrKey(rule.endAt);
    const startMD = startDay.slice(5, 10);
    const endMD = endDay.slice(5, 10);
    const inRange =
      startMD <= endMD
        ? localMonthDay >= startMD && localMonthDay <= endMD
        : localMonthDay >= startMD || localMonthDay <= endMD;
    if (!inRange) return false;
  } else if (DATE_ONLY_REGEX.test(rule.startAt.trim()) && DATE_ONLY_REGEX.test(rule.endAt.trim())) {
    const startKey = rule.startAt.trim();
    const endKey = rule.endAt.trim();
    if (localKey < startKey || localKey > endKey) return false;
  } else {
    const nowMs = now.getTime();
    const startMs = Date.parse(rule.startAt);
    const endMs = Date.parse(rule.endAt);
    if (Number.isFinite(startMs) && nowMs < startMs) return false;
    if (Number.isFinite(endMs) && nowMs > endMs) return false;
  }

  const dailyStart = parseTimeToMinutes(rule.dailyStartTime);
  const dailyEnd = parseTimeToMinutes(rule.dailyEndTime);
  if (dailyStart !== null && dailyEnd !== null) {
    const curMin = now.getHours() * 60 + now.getMinutes();
    if (dailyStart <= dailyEnd) {
      if (curMin < dailyStart || curMin > dailyEnd) return false;
    } else {
      // Overnight window (e.g. 18:00 -> 06:00)
      if (curMin < dailyStart && curMin > dailyEnd) return false;
    }
  }
  return true;
}

export function resolveActiveSeasonalEffect(
  config: SeasonalEffectsSystemConfig | null | undefined,
  now: Date = new Date()
): SeasonalEffectRule | null {
  if (!config || !config.masterEnabled) return null;
  const rules = Array.isArray(config.rules) ? config.rules : [];

  if (config.forcedRuleId) {
    const forced = rules.find((r) => r.id === config.forcedRuleId && r.enabled);
    if (forced) return forced;
  }

  const active = rules
    .filter((r) => isSeasonalRuleActiveAt(r, now))
    .sort((a, b) => (b.priority || 0) - (a.priority || 0));

  return active[0] || null;
}

export function normalizeSeasonalRule(raw: Partial<SeasonalEffectRule>): SeasonalEffectRule {
  const validTypes = Object.keys(SEASON_TYPE_META) as SeasonEffectType[];
  const seasonType: SeasonEffectType = validTypes.includes(raw.seasonType as SeasonEffectType)
    ? (raw.seasonType as SeasonEffectType)
    : "christmas";
  const base = createDefaultSeasonalRule(seasonType, {
    id:
      typeof raw.id === "string" && raw.id.trim()
        ? raw.id.trim().slice(0, 64)
        : `season-${seasonType}-${Date.now().toString(36)}`,
  });

  const motionRaw = raw.motion || ({} as Partial<SeasonalMotionSettings>);
  const hRaw = raw.headerRibbon || ({} as Partial<SeasonalRibbonConfig>);
  const fRaw = raw.footerRibbon || ({} as Partial<SeasonalRibbonConfig>);
  const validStyles: RibbonVisualStyle[] = ["garland", "shimmer", "marquee", "minimal"];

  return {
    ...base,
    name: String(raw.name || base.name).trim().slice(0, 120),
    calendarMotionId:
      typeof raw.calendarMotionId === "string" && raw.calendarMotionId.trim()
        ? raw.calendarMotionId.trim().slice(0, 80)
        : undefined,
    description: String(raw.description ?? base.description).trim().slice(0, 320),
    enabled: raw.enabled !== undefined ? Boolean(raw.enabled) : base.enabled,
    activationMode:
      raw.activationMode === "ALWAYS_ON" ||
      raw.activationMode === "MANUAL_OFF" ||
      raw.activationMode === "SCHEDULED"
        ? raw.activationMode
        : base.activationMode,
    startAt: String(raw.startAt || base.startAt),
    endAt: String(raw.endAt || base.endAt),
    scheduledDates: normalizeScheduledDates(raw.scheduledDates),
    repeatYearly: Boolean(raw.repeatYearly),
    dailyStartTime: typeof raw.dailyStartTime === "string" ? raw.dailyStartTime.trim().slice(0, 5) : "",
    dailyEndTime: typeof raw.dailyEndTime === "string" ? raw.dailyEndTime.trim().slice(0, 5) : "",
    priority: Math.round(clampNum(raw.priority, 1, 999, base.priority)),
    motion: {
      gentleSafeMode: motionRaw.gentleSafeMode !== undefined ? Boolean(motionRaw.gentleSafeMode) : base.motion.gentleSafeMode,
      speed: clampNum(motionRaw.speed, 0.2, 3.0, base.motion.speed),
      density: Math.round(clampNum(motionRaw.density, 5, 90, base.motion.density)),
      circleSizeMin: clampNum(motionRaw.circleSizeMin, 2, 18, base.motion.circleSizeMin),
      circleSizeMax: clampNum(motionRaw.circleSizeMax, 4, 28, base.motion.circleSizeMax),
      opacity: clampNum(motionRaw.opacity, 0.1, 0.85, base.motion.opacity),
      swayAmplitude: clampNum(motionRaw.swayAmplitude, 0, 60, base.motion.swayAmplitude),
      windDrift: clampNum(motionRaw.windDrift, -2, 2, base.motion.windDrift),
      includeSoftCircles:
        motionRaw.includeSoftCircles !== undefined ? Boolean(motionRaw.includeSoftCircles) : true,
      cycleSeconds: clampNum(motionRaw.cycleSeconds, 4, 30, base.motion.cycleSeconds),
      primaryColor: sanitizeHexColor(motionRaw.primaryColor, base.motion.primaryColor),
      secondaryColor: sanitizeHexColor(motionRaw.secondaryColor, base.motion.secondaryColor),
    },
    headerRibbon: {
      enabled: hRaw.enabled !== undefined ? Boolean(hRaw.enabled) : base.headerRibbon.enabled,
      badgeText: String(hRaw.badgeText ?? base.headerRibbon.badgeText).trim().slice(0, 48),
      text: String(hRaw.text ?? base.headerRibbon.text).trim().slice(0, 220),
      ctaLabel: String(hRaw.ctaLabel ?? base.headerRibbon.ctaLabel).trim().slice(0, 40),
      ctaUrl: String(hRaw.ctaUrl ?? base.headerRibbon.ctaUrl).trim().slice(0, 180) || "/deals",
      bgColor: sanitizeHexColor(hRaw.bgColor, base.headerRibbon.bgColor),
      accentColor: sanitizeHexColor(hRaw.accentColor, base.headerRibbon.accentColor),
      textColor: sanitizeHexColor(hRaw.textColor, base.headerRibbon.textColor),
      style: validStyles.includes(hRaw.style as RibbonVisualStyle)
        ? (hRaw.style as RibbonVisualStyle)
        : base.headerRibbon.style,
    },
    footerRibbon: {
      enabled: fRaw.enabled !== undefined ? Boolean(fRaw.enabled) : base.footerRibbon.enabled,
      badgeText: String(fRaw.badgeText ?? base.footerRibbon.badgeText).trim().slice(0, 48),
      text: String(fRaw.text ?? base.footerRibbon.text).trim().slice(0, 220),
      ctaLabel: String(fRaw.ctaLabel ?? base.footerRibbon.ctaLabel).trim().slice(0, 40),
      ctaUrl: String(fRaw.ctaUrl ?? base.footerRibbon.ctaUrl).trim().slice(0, 180) || "/shop",
      bgColor: sanitizeHexColor(fRaw.bgColor, base.footerRibbon.bgColor),
      accentColor: sanitizeHexColor(fRaw.accentColor, base.footerRibbon.accentColor),
      textColor: sanitizeHexColor(fRaw.textColor, base.footerRibbon.textColor),
      style: validStyles.includes(fRaw.style as RibbonVisualStyle)
        ? (fRaw.style as RibbonVisualStyle)
        : base.footerRibbon.style,
    },
    updatedAt: new Date().toISOString(),
  };
}

export function normalizeSeasonalEffectsConfig(
  raw: Partial<SeasonalEffectsSystemConfig> | null | undefined
): SeasonalEffectsSystemConfig {
  if (!raw || typeof raw !== "object") {
    return { ...DEFAULT_SEASONAL_EFFECTS_CONFIG };
  }
  const rules =
    Array.isArray(raw.rules) && raw.rules.length > 0
      ? raw.rules.map((r) => normalizeSeasonalRule(r))
      : DEFAULT_SEASONAL_EFFECTS_CONFIG.rules;
  return {
    masterEnabled: raw.masterEnabled !== undefined ? Boolean(raw.masterEnabled) : true,
    respectReducedMotion: raw.respectReducedMotion !== undefined ? Boolean(raw.respectReducedMotion) : true,
    allowVisitorPauseToggle:
      raw.allowVisitorPauseToggle !== undefined ? Boolean(raw.allowVisitorPauseToggle) : true,
    forcedRuleId:
      typeof raw.forcedRuleId === "string" && raw.forcedRuleId.trim()
        ? raw.forcedRuleId.trim()
        : null,
    rules,
    updatedAt: raw.updatedAt || new Date().toISOString(),
  };
}
