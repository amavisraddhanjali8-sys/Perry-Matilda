import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

// Non-public private storage root. Never serve this directory with express.static.
export const PRIVATE_UPLOADS_ROOT = path.resolve(process.cwd(), ".private-uploads");
export const MAX_PRIVATE_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

export type PrivateStorageScope =
  | "PRIVATE_REQUEST"
  | "PRIVATE_RECEIPT"
  | "PRIVATE_CLAIM"
  | "PRIVATE_SUPPLIER"
  | "PRIVATE_CUSTOMER";

export type VerifiedPrivateMime =
  | "image/jpeg"
  | "image/png"
  | "image/webp"
  | "image/gif"
  | "application/pdf";

export interface DocumentSecurityReport {
  verifiedMime: VerifiedPrivateMime;
  scannedClean: boolean;
  encryptedAtRest: boolean;
  encryptionAlgorithm: "AES-256-GCM";
  checks: string[];
}

const ALLOWED_EXTENSIONS_BY_MIME: Record<VerifiedPrivateMime, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
  "application/pdf": ".pdf",
};

const ENVELOPE_MAGIC = Buffer.from("PMENC1\0\0", "ascii"); // 8 bytes
const ENVELOPE_IV_BYTES = 12;
const ENVELOPE_TAG_BYTES = 16;

let ephemeralVaultKey: Buffer | null = null;

function getPrivateVaultKey(): Buffer {
  const configured = (process.env.BACKUP_ENCRYPTION_KEY || "").trim();
  if (configured.length >= 16) {
    return createHash("sha256").update(configured).digest();
  }
  if (!ephemeralVaultKey) {
    ephemeralVaultKey = randomBytes(32);
  }
  return ephemeralVaultKey;
}

/**
 * Encrypts a private document buffer using AES-256-GCM with an explicit versioned header.
 */
export function encryptPrivateBuffer(plaintext: Buffer): Buffer {
  const key = getPrivateVaultKey();
  const iv = randomBytes(ENVELOPE_IV_BYTES);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return Buffer.concat([ENVELOPE_MAGIC, iv, authTag, ciphertext]);
}

/**
 * Decrypts a versioned AES-256-GCM private document buffer, with backwards-compatible
 * fallback for legacy plaintext files written prior to encryption-at-rest enablement.
 */
export function decryptPrivateBuffer(payload: Buffer): Buffer {
  const headerLen = ENVELOPE_MAGIC.length + ENVELOPE_IV_BYTES + ENVELOPE_TAG_BYTES;
  if (
    payload.length >= headerLen &&
    payload.subarray(0, ENVELOPE_MAGIC.length).equals(ENVELOPE_MAGIC)
  ) {
    const ivStart = ENVELOPE_MAGIC.length;
    const tagStart = ivStart + ENVELOPE_IV_BYTES;
    const dataStart = tagStart + ENVELOPE_TAG_BYTES;
    const iv = payload.subarray(ivStart, tagStart);
    const authTag = payload.subarray(tagStart, dataStart);
    const ciphertext = payload.subarray(dataStart);

    const decipher = createDecipheriv("aes-256-gcm", getPrivateVaultKey(), iv);
    decipher.setAuthTag(authTag);
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  }
  return payload;
}

/**
 * Verifies real file content using magic bytes instead of trusting client headers or extensions.
 * Strictly blocks HTML, SVG, JS, and executable files.
 */
export function sniffAllowedFileType(buffer: Buffer): VerifiedPrivateMime | null {
  if (!Buffer.isBuffer(buffer) || buffer.length < 4) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "image/jpeg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return "image/png";
  }

  // GIF: GIF87a / GIF89a
  if (buffer.length >= 6) {
    const header = buffer.subarray(0, 6).toString("ascii");
    if (header === "GIF87a" || header === "GIF89a") return "image/gif";
  }

  // WebP: RIFF....WEBP
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "image/webp";
  }

  // PDF: %PDF-
  if (buffer.length >= 5 && buffer.subarray(0, 5).toString("ascii") === "%PDF-") {
    return "application/pdf";
  }

  return null;
}

const EMBEDDED_SCRIPT_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  { label: "embedded <script> tag", regex: /<script\b/i },
  { label: "embedded <svg> markup", regex: /<svg\b/i },
  { label: "embedded HTML doctype", regex: /<!doctype\s+html/i },
  { label: "embedded PHP tag", regex: /<\?php\b/i },
  { label: "inline event handler", regex: /\bon(?:load|error|click|mouseover)\s*=/i },
  { label: "javascript: URI payload", regex: /javascript\s*:/i },
];

const PDF_ACTIVE_ACTION_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  { label: "PDF /JavaScript action", regex: /\/JavaScript\b/i },
  { label: "PDF /JS action", regex: /\/JS\b/ },
  { label: "PDF /OpenAction trigger", regex: /\/OpenAction\b/i },
  { label: "PDF /Launch action", regex: /\/Launch\b/i },
  { label: "PDF /AA additional action", regex: /\/AA\b/ },
  { label: "PDF /EmbeddedFile stream", regex: /\/EmbeddedFile\b/i },
  { label: "PDF /RichMedia payload", regex: /\/RichMedia\b/i },
];

/**
 * Performs deep content inspection to detect polyglot script payloads inside images
 * and active/executable actions inside PDFs.
 */
export function inspectDocumentSecurity(
  buffer: Buffer,
  verifiedMime: VerifiedPrivateMime
): { ok: true; checks: string[] } | { ok: false; reason: string } {
  // Scan up to 1 MB of Latin-1 representation for embedded script/polyglot signatures
  const sample = buffer.subarray(0, Math.min(buffer.length, 1024 * 1024)).toString("latin1");

  for (const rule of EMBEDDED_SCRIPT_PATTERNS) {
    if (rule.regex.test(sample)) {
      return {
        ok: false,
        reason: `Blocked unsafe file content (${rule.label}). Upload a clean image or flattened PDF.`,
      };
    }
  }

  const checks = ["magic-bytes-verified", "polyglot-script-scan-clean"];

  if (verifiedMime === "application/pdf") {
    for (const rule of PDF_ACTIVE_ACTION_PATTERNS) {
      if (rule.regex.test(sample)) {
        return {
          ok: false,
          reason: `Blocked active PDF content (${rule.label}). Export a static/flattened PDF without scripts or embedded files.`,
        };
      }
    }
    checks.push("pdf-active-actions-blocked");
  }

  return { ok: true, checks };
}

export function sanitizeDisplayFileName(rawName: string, verifiedMime: VerifiedPrivateMime): string {
  const base = path.basename(rawName || "attachment");
  const stripped = base.replace(/[^a-zA-Z0-9._-]/g, "_").replace(/\.+/g, ".").slice(0, 96);
  const ext = ALLOWED_EXTENSIONS_BY_MIME[verifiedMime];
  if (!stripped || stripped === ".") return `document${ext}`;
  const withoutExt = stripped.replace(/\.[^.]+$/, "") || "document";
  return `${withoutExt}${ext}`;
}

export function resolveSafeStoragePath(storageKey: string): string {
  const normalized = storageKey.replace(/^\/+/, "");
  if (!normalized || normalized.includes("\0") || normalized.includes("..")) {
    throw new Error("Invalid storage key.");
  }
  const resolved = path.resolve(PRIVATE_UPLOADS_ROOT, normalized);
  if (!resolved.startsWith(PRIVATE_UPLOADS_ROOT + path.sep)) {
    throw new Error("Storage path escaped private root.");
  }
  return resolved;
}

export function computeBufferSha256(buffer: Buffer): string {
  return createHash("sha256").update(buffer).digest("hex");
}

export async function savePrivateBuffer(input: {
  scope: PrivateStorageScope;
  uploadRef: string;
  originalName: string;
  buffer: Buffer;
}): Promise<{
  storageKey: string;
  safeFileName: string;
  mimeType: VerifiedPrivateMime;
  sizeBytes: number;
  checksumSha256: string;
  encryptedAtRest: boolean;
  security: DocumentSecurityReport;
}> {
  if (input.buffer.length === 0) {
    throw new Error("Uploaded file is empty.");
  }
  if (input.buffer.length > MAX_PRIVATE_UPLOAD_BYTES) {
    throw new Error("File exceeds the 10 MB limit.");
  }
  const mimeType = sniffAllowedFileType(input.buffer);
  if (!mimeType) {
    throw new Error("Unsupported file type. Allowed: JPG, PNG, WebP, GIF, or PDF.");
  }

  const inspection = inspectDocumentSecurity(input.buffer, mimeType);
  if (!inspection.ok) {
    throw new Error(inspection.reason);
  }

  const safeFileName = sanitizeDisplayFileName(input.originalName, mimeType);
  const scopeDir = input.scope.toLowerCase();
  const safeRef = input.uploadRef.replace(/[^a-zA-Z0-9_-]/g, "");
  const storageKey = `${scopeDir}/${safeRef}-${safeFileName}`;
  const absPath = resolveSafeStoragePath(storageKey);

  const encryptedPayload = encryptPrivateBuffer(input.buffer);
  await fs.mkdir(path.dirname(absPath), { recursive: true, mode: 0o700 });
  await fs.writeFile(absPath, encryptedPayload, { mode: 0o600 });

  return {
    storageKey,
    safeFileName,
    mimeType,
    sizeBytes: input.buffer.length,
    checksumSha256: computeBufferSha256(input.buffer),
    encryptedAtRest: true,
    security: {
      verifiedMime: mimeType,
      scannedClean: true,
      encryptedAtRest: true,
      encryptionAlgorithm: "AES-256-GCM",
      checks: [...inspection.checks, "aes-256-gcm-encrypted-at-rest"],
    },
  };
}

export async function readPrivateBuffer(storageKey: string): Promise<Buffer> {
  const absPath = resolveSafeStoragePath(storageKey);
  const diskPayload = await fs.readFile(absPath);
  return decryptPrivateBuffer(diskPayload);
}

export async function deletePrivateFile(storageKey: string): Promise<void> {
  try {
    const absPath = resolveSafeStoragePath(storageKey);
    await fs.unlink(absPath);
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code !== "ENOENT") throw err;
  }
}

export function isInlineSafeImageMime(mimeType: string): boolean {
  return (
    mimeType === "image/jpeg" ||
    mimeType === "image/png" ||
    mimeType === "image/webp" ||
    mimeType === "image/gif"
  );
}
