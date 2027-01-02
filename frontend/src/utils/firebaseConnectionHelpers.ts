import type { FirestoreSettings } from "firebase/firestore";

export const DEFAULT_LONG_POLLING_TIMEOUT_SECONDS = 20;
export const MIN_LONG_POLLING_TIMEOUT_SECONDS = 5;
export const MAX_LONG_POLLING_TIMEOUT_SECONDS = 30;

/**
 * Builds hardened browser Firestore settings using forced long-polling so
 * buffering proxies, VPNs, antivirus shields, and preview iframes cannot stall
 * chunked HTTP/2 WebChannel streams past Firestore's 10-second connect timeout.
 *
 * Note: `experimentalForceLongPolling` and `experimentalAutoDetectLongPolling`
 * are mutually exclusive in `@firebase/firestore`.
 */
export function buildBrowserFirestoreSettings(
  timeoutSeconds: number = DEFAULT_LONG_POLLING_TIMEOUT_SECONDS
): FirestoreSettings {
  const clampedTimeout = Math.min(
    MAX_LONG_POLLING_TIMEOUT_SECONDS,
    Math.max(
      MIN_LONG_POLLING_TIMEOUT_SECONDS,
      Number.isFinite(timeoutSeconds) ? timeoutSeconds : DEFAULT_LONG_POLLING_TIMEOUT_SECONDS
    )
  );

  return {
    experimentalForceLongPolling: true,
    experimentalLongPollingOptions: {
      timeoutSeconds: clampedTimeout,
    },
  };
}

/**
 * Returns true when an error returned by `getDocFromServer` indicates that the
 * Firestore client could not reach the backend (as opposed to an expected
 * `permission-denied` response which proves backend connectivity succeeded).
 */
export function isFirestoreOfflineError(error: unknown): boolean {
  if (!error || typeof error !== "object") {
    return typeof error === "string" && error.toLowerCase().includes("client is offline");
  }
  const maybeErr = error as { code?: unknown; message?: unknown };
  const code = typeof maybeErr.code === "string" ? maybeErr.code.toLowerCase() : "";
  const message = typeof maybeErr.message === "string" ? maybeErr.message.toLowerCase() : "";
  return (
    code === "unavailable" ||
    message.includes("the client is offline") ||
    message.includes("could not reach cloud firestore backend")
  );
}

export interface ConnectionProbeOptions {
  probe: () => Promise<unknown>;
  isOnline?: () => boolean;
  retryDelayMs?: number;
  maxRetries?: number;
  onConfigError?: () => void;
  sleep?: (ms: number) => Promise<void>;
}

export type ConnectionProbeResult =
  | "reachable"
  | "offline-browser"
  | "unreachable-backend";

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Runs the startup Firestore server connectivity probe with a single retry on
 * transient offline errors (e.g. cold boot network contention) while avoiding
 * false-positive config errors when the browser itself is offline.
 */
export async function runFirestoreConnectionProbe(
  options: ConnectionProbeOptions
): Promise<ConnectionProbeResult> {
  const {
    probe,
    isOnline = () =>
      typeof navigator === "undefined" || typeof navigator.onLine !== "boolean"
        ? true
        : navigator.onLine,
    retryDelayMs = 1500,
    maxRetries = 1,
    onConfigError,
    sleep = defaultSleep,
  } = options;

  if (!isOnline()) {
    return "offline-browser";
  }

  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    try {
      await probe();
      return "reachable";
    } catch (error) {
      if (!isFirestoreOfflineError(error)) {
        // E.g. permission-denied proves the Firestore backend responded.
        return "reachable";
      }
      if (!isOnline()) {
        return "offline-browser";
      }
      if (attempt < maxRetries) {
        await sleep(retryDelayMs);
        if (!isOnline()) {
          return "offline-browser";
        }
        continue;
      }
      onConfigError?.();
      return "unreachable-backend";
    }
  }

  return "unreachable-backend";
}
