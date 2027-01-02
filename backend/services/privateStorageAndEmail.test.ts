import test from "node:test";
import assert from "node:assert/strict";
import {
  decryptPrivateBuffer,
  encryptPrivateBuffer,
  inspectDocumentSecurity,
  resolveSafeStoragePath,
  sanitizeDisplayFileName,
  sniffAllowedFileType,
} from "./privateStorage.ts";
import {
  computeRetryDelayMs,
  LIFECYCLE_EMAIL_EVENTS,
  renderLifecycleEmail,
  safeEmailUrl,
} from "../../shared/serviceEmailTemplates.ts";
import { enqueueLifecycleEmail } from "./emailWorker.ts";

test("sniffAllowedFileType validates magic bytes and blocks spoofed HTML/SVG", () => {
  const pngHeader = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
  const jpgHeader = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
  const pdfHeader = Buffer.from("%PDF-1.7\n");
  const svgSpoof = Buffer.from("<svg onload=alert(1)></svg>");
  const htmlSpoof = Buffer.from("<html><script>alert(1)</script></html>");

  assert.equal(sniffAllowedFileType(pngHeader), "image/png");
  assert.equal(sniffAllowedFileType(jpgHeader), "image/jpeg");
  assert.equal(sniffAllowedFileType(pdfHeader), "application/pdf");
  assert.equal(sniffAllowedFileType(svgSpoof), null);
  assert.equal(sniffAllowedFileType(htmlSpoof), null);
});

test("inspectDocumentSecurity blocks active PDF triggers and image script polyglots", () => {
  const cleanPdf = Buffer.from("%PDF-1.7\n1 0 obj << /Type /Catalog >> endobj\n%%EOF");
  const cleanPng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x01]);
  const pdfWithJs = Buffer.from("%PDF-1.7\n<< /OpenAction << /S /JavaScript /JS (app.alert(1)) >> >>");
  const jpgPolyglot = Buffer.concat([
    Buffer.from([0xff, 0xd8, 0xff, 0xe0]),
    Buffer.from("comment <script>alert(1)</script>"),
  ]);

  assert.equal(inspectDocumentSecurity(cleanPdf, "application/pdf").ok, true);
  assert.equal(inspectDocumentSecurity(cleanPng, "image/png").ok, true);
  assert.equal(inspectDocumentSecurity(pdfWithJs, "application/pdf").ok, false);
  assert.equal(inspectDocumentSecurity(jpgPolyglot, "image/jpeg").ok, false);
});

test("encryptPrivateBuffer and decryptPrivateBuffer round-trip cleanly with AES-256-GCM", () => {
  const original = Buffer.from("%PDF-1.7\nConfidential Supplier Compliance Certificate\n");
  const encrypted = encryptPrivateBuffer(original);
  assert.notEqual(encrypted.toString("utf8"), original.toString("utf8"));
  assert.ok(encrypted.subarray(0, 6).toString("ascii") === "PMENC1");
  const decrypted = decryptPrivateBuffer(encrypted);
  assert.deepEqual(decrypted, original);

  // Legacy plaintext compatibility
  const legacyPlaintext = Buffer.from("legacy-unencrypted-payload");
  assert.deepEqual(decryptPrivateBuffer(legacyPlaintext), legacyPlaintext);
});

test("resolveSafeStoragePath blocks path traversal attempts", () => {
  assert.throws(() => resolveSafeStoragePath("../package.json"));
  assert.throws(() => resolveSafeStoragePath("private_request/../../etc/passwd"));
  const safe = resolveSafeStoragePath("private_request/UPL-1-plan.pdf");
  assert.ok(safe.includes(".private-uploads"));
  assert.equal(sanitizeDisplayFileName("../../evil.php", "application/pdf"), "evil.pdf");
});

test("all 16 lifecycle email templates render and escape untrusted content", () => {
  assert.equal(LIFECYCLE_EMAIL_EVENTS.length, 16);
  for (const eventKey of LIFECYCLE_EMAIL_EVENTS) {
    const out = renderLifecycleEmail(eventKey, {
      referenceCode: "SRQ-100",
      serviceTitle: '<script>alert("x")</script>',
      recipientName: "<b>Test</b>",
      note: "Line <img src=x onerror=alert(1)>",
      actionUrl: "javascript:alert(1)",
    });
    assert.ok(out.subject.length > 0);
    assert.ok(!out.html.includes("<script>"));
    assert.ok(!out.html.includes("javascript:alert(1)"));
    assert.ok(out.html.includes("&lt;script&gt;"));
    assert.equal(safeEmailUrl("javascript:alert(1)"), "#");
    assert.equal(safeEmailUrl("/services/status/SRQ-100"), "/services/status/SRQ-100");
  }
});

test("exponential retry backoff increases cleanly", () => {
  assert.equal(computeRetryDelayMs(1), 60_000);
  assert.equal(computeRetryDelayMs(2), 300_000);
  assert.equal(computeRetryDelayMs(3), 900_000);
  assert.equal(computeRetryDelayMs(4), 3_600_000);
  assert.equal(computeRetryDelayMs(5), 21_600_000);
});

test("enqueueLifecycleEmail deduplicates identical idempotency keys", async () => {
  const key = `TEST_DEDUPE_${Date.now()}`;
  const first = await enqueueLifecycleEmail({
    eventKey: "CUSTOMER_ACKNOWLEDGEMENT",
    toEmail: "customer@example.com",
    queueKey: key,
    payload: { referenceCode: "SRQ-DEDUPE", serviceTitle: "Repairs" },
  });
  const second = await enqueueLifecycleEmail({
    eventKey: "CUSTOMER_ACKNOWLEDGEMENT",
    toEmail: "customer@example.com",
    queueKey: key,
    payload: { referenceCode: "SRQ-DEDUPE", serviceTitle: "Repairs" },
  });
  assert.ok(first && second);
  assert.equal(first.id, second.id);
});
