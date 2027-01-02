import React, { useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Image as ImageIcon,
  Loader2,
  Lock,
  ShieldCheck,
  Trash2,
  Upload,
} from "lucide-react";
import axiosInstance from "../../Context/AxiosConfig";
import {
  formatDocumentSize,
  formatShortSha256,
  MAX_SECURE_UPLOAD_BYTES,
  SAFE_DOCUMENT_ACCEPT_STRING,
  validateDocumentPreflight,
  type SecureDocumentScope,
} from "../../../../shared/documentSecurityHelpers";

export interface SecureUploadedDocument {
  uploadRef: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  checksumSha256: string;
  downloadUrl: string;
  encryptedAtRest?: boolean;
  scannedClean?: boolean;
}

interface SecureDocumentUploaderProps {
  scope: SecureDocumentScope;
  documents: SecureUploadedDocument[];
  onChange: (next: SecureUploadedDocument[]) => void;
  requestId?: number | null;
  resumeToken?: string | null;
  maxFiles?: number;
  label?: string;
  helperText?: string;
  compact?: boolean;
}

const SecureDocumentUploader: React.FC<SecureDocumentUploaderProps> = ({
  scope,
  documents,
  onChange,
  requestId = null,
  resumeToken = null,
  maxFiles = 5,
  label = "Encrypted Document & Image Vault",
  helperText = "JPG, PNG, WebP, GIF, or PDF · Up to 10 MB · Magic-byte verified & AES-256 encrypted",
  compact = false,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [removingRef, setRemovingRef] = useState<string | null>(null);

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setErrorMsg("");

    const remaining = maxFiles - documents.length;
    if (remaining <= 0) {
      setErrorMsg(`You can attach up to ${maxFiles} protected files here.`);
      return;
    }

    const selected = Array.from(fileList).slice(0, remaining);
    const nextDocs: SecureUploadedDocument[] = [...documents];
    const errors: string[] = [];

    setUploading(true);
    try {
      for (const file of selected) {
        const preflight = validateDocumentPreflight({
          name: file.name,
          size: file.size,
          type: file.type,
        });
        if (!preflight.ok) {
          errors.push(`${file.name}: ${preflight.reason || "Blocked by security policy."}`);
          continue;
        }

        const formData = new FormData();
        formData.append("file", file);
        formData.append("scope", scope);
        if (requestId && Number.isInteger(requestId) && requestId > 0) {
          formData.append("requestId", String(requestId));
        }

        try {
          const headers: Record<string, string> = {};
          if (resumeToken) {
            headers["x-resume-token"] = resumeToken;
          }
          const resp = await axiosInstance.post("/api/v1/uploads/private", formData, {
            headers,
          });
          const data = resp.data?.data;
          if (data?.uploadRef) {
            nextDocs.push({
              uploadRef: String(data.uploadRef),
              fileName: String(data.fileName || file.name),
              mimeType: String(data.mimeType || file.type || "application/octet-stream"),
              sizeBytes: Number(data.sizeBytes || file.size),
              checksumSha256: String(data.checksumSha256 || ""),
              downloadUrl: String(data.downloadUrl || ""),
              encryptedAtRest: Boolean(data.encryptedAtRest ?? true),
              scannedClean: Boolean(data.security?.scannedClean ?? true),
            });
          } else {
            errors.push(`${file.name}: Upload did not return a secure file reference.`);
          }
        } catch (err: unknown) {
          const serverMsg =
            (err as { response?: { data?: { message?: string; error?: string } } })?.response?.data
              ?.message ||
            (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
            "File rejected by server security inspection.";
          errors.push(`${file.name}: ${serverMsg}`);
        }
      }

      if (nextDocs.length !== documents.length) {
        onChange(nextDocs);
      }
      if (errors.length > 0) {
        setErrorMsg(errors.join(" "));
      }
    } finally {
      setUploading(false);
      if (inputRef.current) {
        inputRef.current.value = "";
      }
    }
  };

  const handleRemove = async (uploadRef: string) => {
    setRemovingRef(uploadRef);
    setErrorMsg("");
    try {
      const headers: Record<string, string> = {};
      if (resumeToken) {
        headers["x-resume-token"] = resumeToken;
      }
      await axiosInstance.delete(`/api/v1/uploads/private/${encodeURIComponent(uploadRef)}`, {
        headers,
      });
    } catch {
      // Remove from local selection even if guest session cannot delete unlinked ref
    } finally {
      onChange(documents.filter((doc) => doc.uploadRef !== uploadRef));
      setRemovingRef(null);
    }
  };

  return (
    <div
      data-testid="secure-document-uploader"
      className={`rounded-xl border border-slate-200 bg-slate-50/70 ${
        compact ? "p-3.5" : "p-4 sm:p-5"
      } space-y-3`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
            <Lock className="w-4 h-4 text-[#0c3c4b] shrink-0" aria-hidden="true" />
            <span>{label}</span>
          </div>
          <p className="text-xs text-slate-600 mt-0.5">{helperText}</p>
        </div>
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-teal-800">
          <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>
            {documents.length}/{maxFiles} attached · Max {Math.round(MAX_SECURE_UPLOAD_BYTES / (1024 * 1024))} MB
          </span>
        </div>
      </div>

      {/* Drag & drop upload zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          void handleFiles(e.dataTransfer.files);
        }}
        className={`rounded-lg border-2 border-dashed transition-colors ${
          dragging
            ? "border-[#0c3c4b] bg-teal-50/70"
            : "border-slate-300 bg-white hover:border-[#0c3c4b]/60"
        } ${compact ? "p-3.5" : "p-5"} text-center`}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={SAFE_DOCUMENT_ACCEPT_STRING}
          onChange={(e) => void handleFiles(e.target.files)}
          className="sr-only"
          aria-label={label}
        />

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            type="button"
            disabled={uploading || documents.length >= maxFiles}
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-lg bg-[#0c3c4b] px-4 py-2 text-xs font-semibold text-white hover:bg-[#092e3a] disabled:opacity-50 transition-colors"
          >
            {uploading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>{uploading ? "Scanning & encrypting..." : "Select Verified Files"}</span>
          </button>
          <span className="text-xs text-slate-500">
            or drag &amp; drop PDF / JPG / PNG / WebP · SVG, scripts &amp; active PDFs blocked
          </span>
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}

      {documents.length > 0 && (
        <ul className="space-y-2" aria-label="Uploaded protected documents">
          {documents.map((doc) => {
            const isPdf = doc.mimeType === "application/pdf";
            return (
              <li
                key={doc.uploadRef}
                className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-xs"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-md bg-[#f2f7f8] text-[#0c3c4b] flex items-center justify-center shrink-0">
                    {isPdf ? (
                      <FileText className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <ImageIcon className="w-4 h-4" aria-hidden="true" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-900 truncate">{doc.fileName}</div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500">
                      <span>{formatDocumentSize(doc.sizeBytes)}</span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1 text-teal-800 font-medium">
                        <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                        AES-256 Encrypted
                      </span>
                      {doc.checksumSha256 && (
                        <>
                          <span>·</span>
                          <span className="font-mono text-[10px]">
                            SHA-256 {formatShortSha256(doc.checksumSha256)}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={removingRef === doc.uploadRef}
                  onClick={() => void handleRemove(doc.uploadRef)}
                  aria-label={`Remove ${doc.fileName}`}
                  className="p-1.5 rounded-md text-slate-500 hover:text-rose-700 hover:bg-rose-50 transition-colors disabled:opacity-50"
                >
                  {removingRef === doc.uploadRef ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

export default SecureDocumentUploader;
