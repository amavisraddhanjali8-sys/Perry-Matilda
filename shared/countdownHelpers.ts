export interface CountdownParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  totalSeconds: number;
}

/**
 * Splits a remaining duration in milliseconds into days, hours, minutes, and seconds.
 * Returns null when remainingMs is null/undefined/NaN, and clamps negative values to zero.
 */
export function splitCountdownMs(remainingMs: number | null | undefined): CountdownParts | null {
  if (remainingMs === null || remainingMs === undefined || !Number.isFinite(remainingMs)) {
    return null;
  }
  const clampedMs = Math.max(0, remainingMs);
  const totalSeconds = Math.floor(clampedMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return { days, hours, minutes, seconds, totalSeconds };
}

export function padCountdownUnit(value: number): string {
  return String(Math.max(0, Math.floor(value))).padStart(2, "0");
}
