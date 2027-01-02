import test from "node:test";
import assert from "node:assert/strict";
import {
  buildBrowserFirestoreSettings,
  isFirestoreOfflineError,
  runFirestoreConnectionProbe,
} from "./firebaseConnectionHelpers";

test("buildBrowserFirestoreSettings forces long-polling without conflicting auto-detect flag", () => {
  const settings = buildBrowserFirestoreSettings();
  assert.equal(settings.experimentalForceLongPolling, true);
  assert.equal("experimentalAutoDetectLongPolling" in settings, false);
  assert.equal(settings.experimentalLongPollingOptions?.timeoutSeconds, 20);
});

test("buildBrowserFirestoreSettings clamps timeoutSeconds to Firestore allowed bounds [5, 30]", () => {
  assert.equal(buildBrowserFirestoreSettings(1).experimentalLongPollingOptions?.timeoutSeconds, 5);
  assert.equal(buildBrowserFirestoreSettings(90).experimentalLongPollingOptions?.timeoutSeconds, 30);
  assert.equal(buildBrowserFirestoreSettings(Number.NaN).experimentalLongPollingOptions?.timeoutSeconds, 20);
});

test("isFirestoreOfflineError distinguishes offline/unavailable errors from permission-denied", () => {
  assert.equal(
    isFirestoreOfflineError(new Error("Failed to get document because the client is offline.")),
    true
  );
  assert.equal(
    isFirestoreOfflineError({ code: "unavailable", message: "Backend didn't respond" }),
    true
  );
  assert.equal(
    isFirestoreOfflineError({ code: "permission-denied", message: "Missing or insufficient permissions." }),
    false
  );
});

test("runFirestoreConnectionProbe treats permission-denied as reachable without error logging", async () => {
  let configErrors = 0;
  const result = await runFirestoreConnectionProbe({
    probe: async () => {
      throw Object.assign(new Error("Missing or insufficient permissions."), {
        code: "permission-denied",
      });
    },
    onConfigError: () => {
      configErrors += 1;
    },
  });

  assert.equal(result, "reachable");
  assert.equal(configErrors, 0);
});

test("runFirestoreConnectionProbe recovers on transient offline error via retry", async () => {
  let attempts = 0;
  let configErrors = 0;
  const result = await runFirestoreConnectionProbe({
    probe: async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("Failed to get document because the client is offline.");
      }
      throw Object.assign(new Error("Missing or insufficient permissions."), {
        code: "permission-denied",
      });
    },
    retryDelayMs: 0,
    maxRetries: 1,
    sleep: async () => {},
    onConfigError: () => {
      configErrors += 1;
    },
  });

  assert.equal(result, "reachable");
  assert.equal(attempts, 2);
  assert.equal(configErrors, 0);
});

test("runFirestoreConnectionProbe invokes onConfigError only after retries exhaust while online", async () => {
  let attempts = 0;
  let configErrors = 0;
  const result = await runFirestoreConnectionProbe({
    probe: async () => {
      attempts += 1;
      throw new Error("Failed to get document because the client is offline.");
    },
    retryDelayMs: 0,
    maxRetries: 1,
    sleep: async () => {},
    onConfigError: () => {
      configErrors += 1;
    },
  });

  assert.equal(result, "unreachable-backend");
  assert.equal(attempts, 2);
  assert.equal(configErrors, 1);
});

test("runFirestoreConnectionProbe skips config error when browser is offline", async () => {
  let configErrors = 0;
  const result = await runFirestoreConnectionProbe({
    probe: async () => {
      throw new Error("Failed to get document because the client is offline.");
    },
    isOnline: () => false,
    onConfigError: () => {
      configErrors += 1;
    },
  });

  assert.equal(result, "offline-browser");
  assert.equal(configErrors, 0);
});
