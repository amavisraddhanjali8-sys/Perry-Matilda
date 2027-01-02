import test from "node:test";
import assert from "node:assert/strict";
import { padCountdownUnit, splitCountdownMs } from "./countdownHelpers";

test("splitCountdownMs returns null for null, undefined, or non-finite values", () => {
  assert.equal(splitCountdownMs(null), null);
  assert.equal(splitCountdownMs(undefined), null);
  assert.equal(splitCountdownMs(Number.NaN), null);
});

test("splitCountdownMs clamps negative values to zero", () => {
  assert.deepEqual(splitCountdownMs(-5000), {
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
    totalSeconds: 0,
  });
});

test("splitCountdownMs accurately breaks multi-day durations into days, hours, minutes, and seconds", () => {
  // 362 days, 11 hours, 16 minutes, 40 seconds
  const ms = ((362 * 86400) + (11 * 3600) + (16 * 60) + 40) * 1000;
  assert.deepEqual(splitCountdownMs(ms), {
    days: 362,
    hours: 11,
    minutes: 16,
    seconds: 40,
    totalSeconds: 31317400,
  });
});

test("splitCountdownMs handles durations under 24 hours with zero days", () => {
  const ms = ((5 * 3600) + (4 * 60) + 9) * 1000 + 850;
  assert.deepEqual(splitCountdownMs(ms), {
    days: 0,
    hours: 5,
    minutes: 4,
    seconds: 9,
    totalSeconds: 18249,
  });
});

test("padCountdownUnit pads single digits and preserves multi-digit day counts", () => {
  assert.equal(padCountdownUnit(0), "00");
  assert.equal(padCountdownUnit(7), "07");
  assert.equal(padCountdownUnit(23), "23");
  assert.equal(padCountdownUnit(362), "362");
});
