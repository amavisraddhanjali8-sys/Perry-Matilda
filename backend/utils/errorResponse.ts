const SAFE_CLIENT_PATTERNS = [
  /not found/i,
  /already exists/i,
  /required/i,
  /invalid/i,
  /must be/i,
  /cannot /i,
  /does not /i,
  /expired/i,
  /capped at/i,
  /violation/i,
  /forbidden/i,
  /unauthorized/i,
  /limit/i,
  /outside its active/i,
];

const INTERNAL_LEAK_PATTERNS =
  /sql|postgres|pg_|drizzle|relation "|column "|syntax error|violates |constraint|econn|etimedout|enotfound|enoent|stack|at \S+\s*\(|select |insert |update |delete |from |where |password|secret|token|jwt|socket|cloudsql/i;

/**
 * Returns a sanitized error message safe for HTTP responses.
 * Always logs unexpected server errors internally without exposing DB internals.
 */
export function getSafeErrorMessage(
  err: unknown,
  fallback = "Unable to complete this request right now. Please try again shortly.",
  allowDomainMessage = false
): string {
  const raw = err instanceof Error ? err.message : typeof err === "string" ? err : "";
  if (raw && !allowDomainMessage) {
    console.error("[API Error]", raw);
  }
  if (
    allowDomainMessage &&
    raw &&
    raw.length <= 220 &&
    !INTERNAL_LEAK_PATTERNS.test(raw) &&
    SAFE_CLIENT_PATTERNS.some((re) => re.test(raw))
  ) {
    return raw;
  }
  return fallback;
}

/**
 * Validates that a user-supplied URL uses a safe scheme (relative path, http, or https).
 */
export function isSafeHttpOrRelativeUrl(raw: unknown): boolean {
  if (typeof raw !== "string") return false;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2048) return false;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function sanitizeEmailAddress(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw.trim().toLowerCase().slice(0, 254);
}
