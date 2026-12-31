import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

// Non-public private storage root. Never serve this directory with express.static.
export const PRIVATE_UPLOADS_ROOT = path.resolve(process.cwd(), ".private-uploads");
export const MAX_PRIVATE_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

export type VerifiedPrivateMime =
  | "image/jpeg"
  | "image/png"
  | "image/webp"
  | "image/gif"
  | "application/pdf";

const ALLOWED_EXTENSIONS_BY_MIME: Record<VerifiedPrivateMime, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
  "application/pdf": ".pdf",
};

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
  scope: "PRIVATE_REQUEST" | "PRIVATE_RECEIPT" | "PRIVATE_CLAIM";
  uploadRef: string;
  originalName: string;
  buffer: Buffer;
}): Promise<{
  storageKey: string;
  safeFileName: string;
  mimeType: VerifiedPrivateMime;
  sizeBytes: number;
  checksumSha256: string;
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

  const safeFileName = sanitizeDisplayFileName(input.originalName, mimeType);
  const scopeDir = input.scope.toLowerCase();
  const safeRef = input.uploadRef.replace(/[^a-zA-Z0-9_-]/g, "");
  const storageKey = `${scopeDir}/${safeRef}-${safeFileName}`;
  const absPath = resolveSafeStoragePath(storageKey);

  await fs.mkdir(path.dirname(absPath), { recursive: true, mode: 0o700 });
  await fs.writeFile(absPath, input.buffer, { mode: 0o600 });

  return {
    storageKey,
    safeFileName,
    mimeType,
    sizeBytes: input.buffer.length,
    checksumSha256: computeBufferSha256(input.buffer),
  };
}

export async function readPrivateBuffer(storageKey: string): Promise<Buffer> {
  const absPath = resolveSafeStoragePath(storageKey);
  return fs.readFile(absPath);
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
