import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_SEASONAL_EFFECTS_CONFIG,
  createDefaultSeasonalRule,
  getEffectiveMotionSettings,
  isSeasonalRuleActiveAt,
  normalizeSeasonalEffectsConfig,
  normalizeSeasonalRule,
  resolveActiveSeasonalEffect,
} from "./seasonalEffectsHelpers.ts";

test("Christmas snowfall schedule activates automatically in December 2026", () => {
  const dec11 = new Date("2026-12-11T14:30:00.000Z");
  const active = resolveActiveSeasonalEffect(DEFAULT_SEASONAL_EFFECTS_CONFIG, dec11);
  assert.ok(active);
  assert.equal(active.seasonType, "christmas");
  assert.equal(active.headerRibbon.enabled, true);
  assert.equal(active.footerRibbon.enabled, true);
});

test("Daily time window restricts activation to configured hours", () => {
  const rule = createDefaultSeasonalRule("vesak", {
    startAt: "2026-05-01T00:00:00.000Z",
    endAt: "2026-05-31T23:59:59.000Z",
    dailyStartTime: "18:00",
    dailyEndTime: "22:00",
  });
  const evening = new Date(2026, 4, 15, 19, 30, 0);
  const noon = new Date(2026, 4, 15, 12, 0, 0);
  assert.equal(isSeasonalRuleActiveAt(rule, evening), true);
  assert.equal(isSeasonalRuleActiveAt(rule, noon), false);
});

test("Gentle Eye-Safe Mode caps speed, density, circle size, and opacity", () => {
  const raw = createDefaultSeasonalRule("christmas", {
    motion: {
      gentleSafeMode: true,
      speed: 2.8,
      density: 85,
      circleSizeMin: 12,
      circleSizeMax: 26,
      opacity: 0.85,
      swayAmplitude: 55,
      windDrift: 1.9,
      includeSoftCircles: true,
      cycleSeconds: 4,
      primaryColor: "#ffffff",
      secondaryColor: "#bae6fd",
    },
  });
  const eff = getEffectiveMotionSettings(raw.motion);
  assert.ok(eff.speed <= 1.15);
  assert.ok(eff.density <= 36);
  assert.ok(eff.circleSizeMax <= 14);
  assert.ok(eff.opacity <= 0.45);
  assert.ok(eff.cycleSeconds >= 8);
});

test("Priority and forcedRuleId override resolve deterministically", () => {
  const low = createDefaultSeasonalRule("spring", {
    id: "low-rule",
    activationMode: "ALWAYS_ON",
    priority: 10,
  });
  const high = createDefaultSeasonalRule("diwali", {
    id: "high-rule",
    activationMode: "ALWAYS_ON",
    priority: 80,
  });
  const cfg = normalizeSeasonalEffectsConfig({
    masterEnabled: true,
    rules: [low, high],
    forcedRuleId: null,
  });
  assert.equal(resolveActiveSeasonalEffect(cfg)?.id, "high-rule");

  const forcedCfg = normalizeSeasonalEffectsConfig({
    masterEnabled: true,
    rules: [low, high],
    forcedRuleId: "low-rule",
  });
  assert.equal(resolveActiveSeasonalEffect(forcedCfg)?.id, "low-rule");
});

test("normalizeSeasonalRule sanitizes invalid hex colors and clamps numeric fields", () => {
  const normalized = normalizeSeasonalRule({
    name: "Custom Winter",
    seasonType: "christmas",
    priority: 99999,
    motion: {
      gentleSafeMode: false,
      speed: 99,
      density: 999,
      circleSizeMin: -5,
      circleSizeMax: 200,
      opacity: 5,
      swayAmplitude: 999,
      windDrift: 99,
      includeSoftCircles: true,
      cycleSeconds: 1,
      primaryColor: "javascript:alert(1)",
      secondaryColor: "#abc",
    },
  });
  assert.equal(normalized.priority, 999);
  assert.equal(normalized.motion.speed, 3);
  assert.equal(normalized.motion.density, 90);
  assert.equal(normalized.motion.primaryColor, "#ffffff");
  assert.equal(normalized.motion.secondaryColor, "#abc");
});

test("Specific scheduledDates activates motion only on selected calendar dates", () => {
  const rule = createDefaultSeasonalRule("vesak", {
    id: "cal-05-vesak-poya",
    calendarMotionId: "cal-05-vesak-poya",
    activationMode: "SCHEDULED",
    scheduledDates: ["2027-05-20", "2027-05-21"],
    repeatYearly: false,
  });
  assert.equal(isSeasonalRuleActiveAt(rule, new Date(2027, 4, 20, 10, 0)), true);
  assert.equal(isSeasonalRuleActiveAt(rule, new Date(2027, 4, 21, 21, 30)), true);
  assert.equal(isSeasonalRuleActiveAt(rule, new Date(2027, 4, 22, 10, 0)), false);
  assert.equal(isSeasonalRuleActiveAt(rule, new Date(2028, 4, 20, 10, 0)), false);
});

test("repeatYearly matches specific dates and date ranges across future years", () => {
  const poyaRule = createDefaultSeasonalRule("diwali", {
    id: "cal-13-diwali",
    calendarMotionId: "cal-13-diwali",
    activationMode: "SCHEDULED",
    scheduledDates: ["2027-11-08"],
    repeatYearly: true,
  });
  assert.equal(isSeasonalRuleActiveAt(poyaRule, new Date(2027, 10, 8, 12, 0)), true);
  assert.equal(isSeasonalRuleActiveAt(poyaRule, new Date(2029, 10, 8, 12, 0)), true);
  assert.equal(isSeasonalRuleActiveAt(poyaRule, new Date(2029, 10, 9, 12, 0)), false);

  // Wrap-around yearly range (Dec 24 -> Jan 03)
  const holidayRule = createDefaultSeasonalRule("new_year", {
    id: "cal-26-new-years-day",
    calendarMotionId: "cal-26-new-years-day",
    activationMode: "SCHEDULED",
    startAt: "2027-12-24",
    endAt: "2028-01-03",
    repeatYearly: true,
  });
  assert.equal(isSeasonalRuleActiveAt(holidayRule, new Date(2030, 11, 25, 12, 0)), true);
  assert.equal(isSeasonalRuleActiveAt(holidayRule, new Date(2031, 0, 2, 12, 0)), true);
  assert.equal(isSeasonalRuleActiveAt(holidayRule, new Date(2031, 0, 10, 12, 0)), false);
});

test("normalizeSeasonalRule deduplicates and validates scheduledDates", () => {
  const normalized = normalizeSeasonalRule({
    id: "cal-01-duruthu-poya",
    calendarMotionId: "cal-01-duruthu-poya",
    scheduledDates: ["2027-01-22", "bad-date", "2027-01-22", "2027-02-31", "2027-01-10"],
    repeatYearly: true,
  });
  assert.deepEqual(normalized.scheduledDates, ["2027-01-10", "2027-01-22"]);
  assert.equal(normalized.repeatYearly, true);
  assert.equal(normalized.calendarMotionId, "cal-01-duruthu-poya");
});

