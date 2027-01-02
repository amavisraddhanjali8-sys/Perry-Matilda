export type SecureDocumentScope =
  | "PRIVATE_REQUEST"
  | "PRIVATE_RECEIPT"
  | "PRIVATE_CLAIM"
  | "PRIVATE_SUPPLIER"
  | "PRIVATE_CUSTOMER";

export const MAX_SECURE_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

export const SAFE_DOCUMENT_ACCEPT_STRING =
  "image/jpeg,image/png,image/webp,image/gif,application/pdf,.jpg,.jpeg,.png,.webp,.gif,.pdf";

const ALLOWED_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp", ".gif", ".pdf"]);

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "application/pdf",
]);

const DANGEROUS_EXTENSIONS = new Set([
  ".svg",
  ".svgz",
  ".html",
  ".htm",
  ".xhtml",
  ".js",
  ".mjs",
  ".cjs",
  ".jsx",
  ".ts",
  ".tsx",
  ".php",
  ".phtml",
  ".asp",
  ".aspx",
  ".jsp",
  ".exe",
  ".dll",
  ".bat",
  ".cmd",
  ".sh",
  ".bash",
  ".ps1",
  ".msi",
  ".jar",
  ".py",
  ".rb",
  ".pl",
  ".xml",
]);

export interface DocumentPreflightInput {
  name: string;
  size: number;
  type?: string;
}

export interface DocumentPreflightResult {
  ok: boolean;
  reason?: string;
  normalizedExtension?: string;
}

/**
 * Client-and-server shared pre-flight security check for uploaded images and documents.
 * Rejects empty/oversized files, path traversal, SVG/HTML/script files, and double-extension payloads.
 */
export function validateDocumentPreflight(input: DocumentPreflightInput): DocumentPreflightResult {
  const rawName = String(input.name || "").trim();
  if (!rawName) {
    return { ok: false, reason: "Document name is required." };
  }
  if (
    rawName.includes("..") ||
    rawName.includes("/") ||
    rawName.includes("\\") ||
    rawName.includes("\0")
  ) {
    return { ok: false, reason: "Invalid file name characters detected." };
  }

  if (!Number.isFinite(input.size) || input.size <= 0) {
    return { ok: false, reason: "Uploaded file is empty." };
  }
  if (input.size > MAX_SECURE_UPLOAD_BYTES) {
    return {
      ok: false,
      reason: `File exceeds the ${Math.round(MAX_SECURE_UPLOAD_BYTES / (1024 * 1024))} MB security limit.`,
    };
  }

  const lower = rawName.toLowerCase();
  const segments = lower.split(".").filter(Boolean);
  if (segments.length < 2) {
    return {
      ok: false,
      reason: "File must include an allowed extension (JPG, PNG, WebP, GIF, or PDF).",
    };
  }

  const finalExt = `.${segments[segments.length - 1]}`;
  if (DANGEROUS_EXTENSIONS.has(finalExt) || !ALLOWED_EXTENSIONS.has(finalExt)) {
    return {
      ok: false,
      reason: "Blocked file type. Only JPG, PNG, WebP, GIF, and PDF documents are permitted.",
    };
  }

  // Block double-extension attacks such as "invoice.php.pdf" or "room.html.jpg"
  for (let i = 1; i < segments.length - 1; i += 1) {
    const intermediateExt = `.${segments[i]}`;
    if (DANGEROUS_EXTENSIONS.has(intermediateExt)) {
      return {
        ok: false,
        reason: `Suspicious double extension detected (${intermediateExt}${finalExt}). Rename the file cleanly before uploading.`,
      };
    }
  }

  const declaredMime = String(input.type || "").trim().toLowerCase();
  if (declaredMime && declaredMime !== "application/octet-stream" && !ALLOWED_MIME_TYPES.has(declaredMime)) {
    return {
      ok: false,
      reason: "Blocked MIME type. Only verified images (JPG, PNG, WebP, GIF) and PDFs are permitted.",
    };
  }

  return { ok: true, normalizedExtension: finalExt };
}

export function formatDocumentSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "0 B";
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatShortSha256(hash: string): string {
  const cleaned = String(hash || "").trim();
  if (cleaned.length <= 14) return cleaned;
  return `${cleaned.slice(0, 8)}…${cleaned.slice(-6)}`;
}
