import test from "node:test";
import assert from "node:assert/strict";
import {
  formatDocumentSize,
  formatShortSha256,
  MAX_SECURE_UPLOAD_BYTES,
  validateDocumentPreflight,
} from "./documentSecurityHelpers.ts";

test("validateDocumentPreflight accepts clean images and PDFs", () => {
  assert.deepEqual(
    validateDocumentPreflight({ name: "floor-plan.pdf", size: 240_000, type: "application/pdf" }),
    { ok: true, normalizedExtension: ".pdf" }
  );
  assert.deepEqual(
    validateDocumentPreflight({ name: "living_room.webp", size: 120_000, type: "image/webp" }),
    { ok: true, normalizedExtension: ".webp" }
  );
  assert.deepEqual(
    validateDocumentPreflight({ name: "br-cert.JPG", size: 512_000, type: "image/jpeg" }),
    { ok: true, normalizedExtension: ".jpg" }
  );
});

test("validateDocumentPreflight blocks SVG, HTML, executables, double extensions, and path traversal", () => {
  const cases = [
    { name: "diagram.svg", size: 1024, type: "image/svg+xml" },
    { name: "invoice.html", size: 1024, type: "text/html" },
    { name: "shell.php.pdf", size: 1024, type: "application/pdf" },
    { name: "xss.html.jpg", size: 1024, type: "image/jpeg" },
    { name: "../secret.pdf", size: 1024, type: "application/pdf" },
    { name: "empty.pdf", size: 0, type: "application/pdf" },
    { name: "huge.pdf", size: MAX_SECURE_UPLOAD_BYTES + 1, type: "application/pdf" },
    { name: "spoofed.pdf", size: 1024, type: "text/javascript" },
  ];

  for (const c of cases) {
    const res = validateDocumentPreflight(c);
    assert.equal(res.ok, false, `Expected ${c.name} (${c.type}) to be rejected`);
    assert.ok(res.reason && res.reason.length > 0);
  }
});

test("formatDocumentSize and formatShortSha256 format values cleanly", () => {
  assert.equal(formatDocumentSize(512), "512 B");
  assert.equal(formatDocumentSize(2048), "2.0 KB");
  assert.equal(formatDocumentSize(1024 * 1024 * 2.5), "2.50 MB");
  assert.equal(
    formatShortSha256("a1b2c3d4e5f60718293a4b5c6d7e8f9012345678"),
    "a1b2c3d4…345678"
  );
});
