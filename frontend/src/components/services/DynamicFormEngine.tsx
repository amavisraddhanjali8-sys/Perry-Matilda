import { useMemo, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  HelpCircle,
  Plus,
  Send,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import type {
  FormAnswers,
  FormDefinition,
  FormFieldDefinition,
  FormFieldErrors,
  FormStageDefinition,
} from "../../../../shared/formEngine/types";
import {
  getFieldRuntimeState,
  getVisibleStages,
  validateFormAnswers,
  validateStageFields,
} from "../../../../shared/formEngine/evaluator";
import { authFetch } from "../../utils/adminPortalHelpers";

interface DynamicFormEngineProps {
  definition: FormDefinition;
  initialAnswers?: FormAnswers;
  submitting?: boolean;
  requestId?: number | null;
  resumeToken?: string;
  onSubmit: (answers: FormAnswers) => Promise<void>;
  onSaveDraft?: (answers: FormAnswers, step: number) => Promise<void>;
}

function HelpTip({ text }: { text?: string }) {
  if (!text) return null;
  return (
    <span className="group relative inline-flex items-center ml-1.5 align-middle">
      <button
        type="button"
        aria-label={text}
        className="text-slate-400 hover:text-slate-600 border-0 bg-transparent p-0 cursor-help inline-flex"
      >
        <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
      </button>
      <span
        role="tooltip"
        className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 hidden group-hover:block group-focus-within:block w-52 rounded-lg bg-slate-900 px-2.5 py-1.5 text-[11px] font-medium text-white shadow-lg z-30"
      >
        {text}
      </span>
    </span>
  );
}

function formatSummaryValue(value: unknown, field: FormFieldDefinition): string {
  if (value === undefined || value === null || value === "") return "—";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (Array.isArray(value)) {
    if (value.length === 0) return "—";
    if (field.type === "repeater") return `${value.length} item${value.length === 1 ? "" : "s"}`;
    if (value[0] && typeof value[0] === "object" && "name" in (value[0] as object)) {
      return value.map((f) => String((f as { name?: string }).name || "")).filter(Boolean).join(", ");
    }
    return value
      .map((v) => field.options?.find((o) => o.value === v)?.label || String(v))
      .join(", ");
  }
  if (typeof value === "object") {
    const rec = value as Record<string, unknown>;
    if ("length" in rec || "width" in rec) {
      const l = rec.length ?? "—";
      const w = rec.width ?? "—";
      const h = rec.height ? ` × ${rec.height}` : "";
      return `${l} × ${w}${h} ${field.unit || "ft"}`;
    }
    return JSON.stringify(rec);
  }
  return field.options?.find((o) => o.value === value)?.label || String(value);
}

export default function DynamicFormEngine({
  definition,
  initialAnswers = {},
  submitting = false,
  requestId = null,
  resumeToken,
  onSubmit,
  onSaveDraft,
}: DynamicFormEngineProps) {
  const [answers, setAnswers] = useState<FormAnswers>(() => {
    const defaults: FormAnswers = {};
    for (const stage of definition.stages) {
      for (const field of stage.fields) {
        if (field.defaultValue !== undefined) defaults[field.key] = field.defaultValue;
        if (field.type === "repeater") defaults[field.key] = [{}];
      }
    }
    return { ...defaults, ...initialAnswers };
  });
  const [stageIndex, setStageIndex] = useState(0);
  const [errors, setErrors] = useState<FormFieldErrors>({});
  const [savingDraft, setSavingDraft] = useState(false);
  const [uploadingKeys, setUploadingKeys] = useState<Record<string, boolean>>({});

  const visibleStages = useMemo(() => getVisibleStages(definition, answers), [definition, answers]);
  const safeStageIndex = Math.min(stageIndex, Math.max(0, visibleStages.length - 1));
  const currentStage = visibleStages[safeStageIndex];
  const isReviewStage = currentStage?.key === "review";

  const setFieldValue = (key: string, value: unknown, errorKey?: string) => {
    setAnswers((prev) => ({ ...prev, [key]: value }));
    const errKey = errorKey || key;
    setErrors((prev) => {
      if (!prev[errKey]) return prev;
      const next = { ...prev };
      delete next[errKey];
      return next;
    });
  };

  const handleNext = () => {
    if (!currentStage) return;
    if (!isReviewStage) {
      const stageErrs = validateStageFields(currentStage.fields, answers);
      if (Object.keys(stageErrs).length > 0) {
        setErrors(stageErrs);
        return;
      }
    }
    setErrors({});
    setStageIndex((idx) => Math.min(visibleStages.length - 1, idx + 1));
    window.scrollTo({ top: 140, behavior: "smooth" });
  };

  const handleBack = () => {
    setErrors({});
    setStageIndex((idx) => Math.max(0, idx - 1));
  };

  const handleSave = async () => {
    if (!onSaveDraft) return;
    setSavingDraft(true);
    try {
      await onSaveDraft(answers, safeStageIndex + 1);
    } finally {
      setSavingDraft(false);
    }
  };

  const handleFinalSubmit = async () => {
    const allErrors = validateFormAnswers(definition, answers);
    if (Object.keys(allErrors).length > 0) {
      setErrors(allErrors);
      const firstErrKey = Object.keys(allErrors)[0];
      const targetStageIdx = visibleStages.findIndex((st) =>
        st.fields.some((f) => firstErrKey === f.key || firstErrKey.startsWith(`${f.key}[`))
      );
      if (targetStageIdx >= 0) setStageIndex(targetStageIdx);
      return;
    }
    await onSubmit(answers);
  };

  const renderField = (
    field: FormFieldDefinition,
    scopeAnswers: FormAnswers,
    onChange: (value: unknown) => void,
    errorKey: string
  ): ReactNode => {
    const state = getFieldRuntimeState(field, scopeAnswers);
    if (!state.visible) return null;

    const value = scopeAnswers[field.key];
    const error = errors[errorKey];
    const inputBase = `w-full rounded-xl border-2 px-3.5 py-2.5 text-sm font-medium text-slate-900 placeholder-slate-400 bg-white focus:outline-none focus:border-[#0094D4] transition-colors ${
      error ? "border-rose-400 bg-rose-50/40" : "border-slate-200 hover:border-slate-300"
    } ${state.disabled ? "opacity-60 cursor-not-allowed bg-slate-50" : ""}`;

    const colClass = field.colSpan === "full" || field.type === "textarea" || field.type === "repeater" || field.type === "radio" || field.type === "multiselect" || field.type === "dimensions" || field.type === "file" || field.type === "multi_file" || field.type === "image" || field.type === "video" || field.type === "consent"
      ? "md:col-span-2"
      : "md:col-span-1";

    if (field.calculateFrom) {
      return (
        <div key={errorKey} className={`${colClass} rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 flex items-center justify-between`}>
          <span className="text-xs font-semibold text-slate-600">{field.label}</span>
          <span className="text-sm font-bold text-[#0e4b5d] tabular-nums">
            {state.calculatedValue ?? "—"}
          </span>
        </div>
      );
    }

    if (field.type === "consent") {
      return (
        <div key={errorKey} className={`${colClass} pt-1`}>
          <label className="flex items-start gap-2.5 cursor-pointer text-sm text-slate-700">
            <input
              type="checkbox"
              checked={Boolean(value)}
              disabled={state.disabled}
              onChange={(e) => onChange(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-[#0e4b5d]"
            />
            <span className="font-medium">
              {field.label}
              {state.required && <span className="text-rose-500 ml-0.5">*</span>}
            </span>
          </label>
          {error && <p role="alert" className="mt-1 text-xs font-semibold text-rose-600">{error}</p>}
        </div>
      );
    }

    if (field.type === "checkbox") {
      return (
        <div key={errorKey} className={`${colClass} flex items-center pt-5`}>
          <label className="inline-flex items-center gap-2.5 cursor-pointer text-sm font-semibold text-slate-800">
            <input
              type="checkbox"
              checked={Boolean(value)}
              disabled={state.disabled}
              onChange={(e) => onChange(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 accent-[#0e4b5d]"
            />
            <span>{field.label}</span>
            <HelpTip text={field.helpText} />
          </label>
        </div>
      );
    }

    if (field.type === "repeater") {
      const rows = Array.isArray(value) ? (value as FormAnswers[]) : [{}];
      const maxItems = field.validation?.maxItems ?? 20;
      return (
        <div key={errorKey} className={`${colClass} space-y-3`}>
          <div className="flex items-center justify-between gap-3">
            <label className="text-[13px] font-bold text-slate-800">
              {field.label}
              {state.required && <span className="text-rose-500 ml-0.5">*</span>}
              <HelpTip text={field.helpText} />
            </label>
            <button
              type="button"
              disabled={rows.length >= maxItems}
              onClick={() => onChange([...rows, {}])}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#0e4b5d]/30 bg-[#0e4b5d]/5 hover:bg-[#0e4b5d] hover:text-white px-3 py-1.5 text-xs font-bold text-[#0e4b5d] transition-colors cursor-pointer disabled:opacity-40"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{field.addItemLabel || "Add item"}</span>
            </button>
          </div>
          <div className="space-y-3">
            {rows.map((row, idx) => (
              <div
                key={idx}
                className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    {field.itemLabel || "Item"} {idx + 1}
                  </span>
                  {rows.length > 1 && (
                    <button
                      type="button"
                      onClick={() => onChange(rows.filter((_, rIdx) => rIdx !== idx))}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:text-rose-700 border-0 bg-transparent cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Remove</span>
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {(field.fields || []).map((child) =>
                    renderField(
                      child,
                      row || {},
                      (childVal) => {
                        const nextRows = rows.map((r, rIdx) =>
                          rIdx === idx ? { ...(r || {}), [child.key]: childVal } : r
                        );
                        onChange(nextRows);
                      },
                      `${errorKey}[${idx}].${child.key}`
                    )
                  )}
                </div>
              </div>
            ))}
          </div>
          {error && <p role="alert" className="text-xs font-semibold text-rose-600 m-0">{error}</p>}
        </div>
      );
    }

    return (
      <div key={errorKey} className={`${colClass} space-y-1.5`}>
        <div className="flex items-center justify-between gap-2">
          <label className="text-[13px] font-bold text-slate-800 inline-flex items-center">
            <span>{field.label}</span>
            {state.required && <span className="text-rose-500 ml-0.5">*</span>}
            <HelpTip text={field.helpText} />
          </label>
          {error && (
            <span role="alert" className="text-[11px] font-bold text-rose-600">
              {error}
            </span>
          )}
        </div>

        {field.type === "textarea" ? (
          <textarea
            rows={3}
            value={String(value ?? "")}
            disabled={state.disabled}
            placeholder={field.placeholder}
            onChange={(e) => onChange(e.target.value)}
            className={`${inputBase} resize-y`}
          />
        ) : field.type === "select" || field.type === "searchable_select" ? (
          <select
            value={String(value ?? "")}
            disabled={state.disabled}
            onChange={(e) => onChange(e.target.value)}
            className={inputBase}
          >
            <option value="">Select</option>
            {(field.options || []).map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        ) : field.type === "radio" || field.type === "material_selector" ? (
          <div className="flex flex-wrap gap-2">
            {(field.options || []).map((opt) => {
              const picked = value === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={picked}
                  disabled={state.disabled}
                  onClick={() => onChange(opt.value)}
                  className={`rounded-xl border-2 px-3.5 py-2 text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                    picked
                      ? "border-[#0e4b5d] bg-[#0e4b5d] text-white"
                      : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        ) : field.type === "color_selector" ? (
          <div className="flex flex-wrap gap-2.5">
            {(field.options || []).map((opt) => {
              const picked = value === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={picked}
                  onClick={() => onChange(opt.value)}
                  className={`inline-flex items-center gap-2 rounded-xl border-2 px-3 py-1.5 text-xs font-semibold cursor-pointer transition-all ${
                    picked
                      ? "border-[#0e4b5d] bg-slate-50 text-slate-900"
                      : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                  }`}
                >
                  <span
                    className="h-4 w-4 rounded-full border border-slate-300 shrink-0"
                    style={{ backgroundColor: opt.swatchHex || "#cbd5e1" }}
                    aria-hidden="true"
                  />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        ) : field.type === "multiselect" ? (
          <div className="flex flex-wrap gap-2">
            {(field.options || []).map((opt) => {
              const list = Array.isArray(value) ? (value as string[]) : [];
              const picked = list.includes(opt.value);
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={picked}
                  onClick={() =>
                    onChange(picked ? list.filter((v) => v !== opt.value) : [...list, opt.value])
                  }
                  className={`inline-flex items-center gap-1.5 rounded-xl border-2 px-3.5 py-2 text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                    picked
                      ? "border-[#0094D4] bg-[#E8F7FE] text-[#006E9E]"
                      : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                  }`}
                >
                  {picked && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        ) : field.type === "dimensions" ? (
          <div className="grid grid-cols-3 gap-2.5">
            {(["length", "width", "height"] as const).map((dim) => {
              const obj = (value && typeof value === "object" ? value : {}) as Record<string, string>;
              return (
                <div key={dim} className="relative">
                  <input
                    type="number"
                    min="0"
                    step="0.1"
                    placeholder={dim === "height" ? "H (opt)" : dim === "length" ? "Length" : "Width"}
                    value={String(obj[dim] ?? "")}
                    onChange={(e) => onChange({ ...obj, [dim]: e.target.value })}
                    className={`${inputBase} pr-9 tabular-nums`}
                  />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-bold text-slate-400">
                    {field.unit || "ft"}
                  </span>
                </div>
              );
            })}
          </div>
        ) : field.type === "file" || field.type === "multi_file" || field.type === "image" || field.type === "video" ? (
          <div className="space-y-2">
            <label
              className={`flex items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-4 text-xs font-bold transition-colors ${
                uploadingKeys[errorKey]
                  ? "border-[#0094D4] bg-sky-50/40 text-[#006E9E] cursor-wait"
                  : "border-slate-300 bg-slate-50/60 hover:border-[#0094D4] hover:bg-sky-50/30 text-slate-700 cursor-pointer"
              }`}
            >
              <Upload className={`w-4 h-4 text-[#0e4b5d] ${uploadingKeys[errorKey] ? "animate-pulse" : ""}`} aria-hidden="true" />
              <span>
                {uploadingKeys[errorKey]
                  ? "Uploading securely..."
                  : `Attach ${field.type === "image" ? "photos" : "files"} (JPG, PNG, WebP, PDF · max 10 MB)`}
              </span>
              <input
                type="file"
                disabled={Boolean(uploadingKeys[errorKey])}
                multiple={field.type !== "file"}
                accept="image/jpeg,image/png,image/webp,image/gif,application/pdf"
                className="sr-only"
                onChange={async (e) => {
                  const files = Array.from(e.target.files || []);
                  e.target.value = "";
                  if (files.length === 0) return;
                  const existing = Array.isArray(value)
                    ? (value as Array<{ name: string; size: number; type: string; uploadRef?: string; downloadUrl?: string }>)
                    : [];
                  const maxFiles = field.validation?.maxFiles ?? (field.type === "file" ? 1 : 6);
                  const uploaded: Array<{ name: string; size: number; type: string; uploadRef?: string; downloadUrl?: string }> = [];
                  const extraHeaders: Record<string, string> = {};
                  if (resumeToken) extraHeaders["X-Resume-Token"] = resumeToken;
                  setUploadingKeys((prev) => ({ ...prev, [errorKey]: true }));
                  try {
                    for (const file of files.slice(0, maxFiles)) {
                      const fd = new FormData();
                      fd.append("file", file);
                      fd.append("scope", "PRIVATE_REQUEST");
                      if (requestId) fd.append("requestId", String(requestId));
                      try {
                        const res = await authFetch("/api/v1/uploads/private", {
                          method: "POST",
                          headers: extraHeaders,
                          body: fd,
                        });
                        const json = (await res.json()) as {
                          data?: { uploadRef: string; fileName: string; mimeType: string; sizeBytes: number; downloadUrl: string };
                          error?: string | null;
                        };
                        if (!res.ok || !json.data) {
                          setErrors((prev) => ({
                            ...prev,
                            [errorKey]: json.error || "Upload failed.",
                          }));
                          continue;
                        }
                        uploaded.push({
                          name: json.data.fileName,
                          size: json.data.sizeBytes,
                          type: json.data.mimeType,
                          uploadRef: json.data.uploadRef,
                          downloadUrl: json.data.downloadUrl,
                        });
                      } catch {
                        setErrors((prev) => ({ ...prev, [errorKey]: "Upload failed. Check connection." }));
                      }
                    }
                    if (uploaded.length > 0) {
                      onChange(field.type === "file" ? uploaded.slice(0, 1) : [...existing, ...uploaded].slice(0, maxFiles));
                    }
                  } finally {
                    setUploadingKeys((prev) => ({ ...prev, [errorKey]: false }));
                  }
                }}
              />
            </label>
            {Array.isArray(value) && value.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {(value as Array<{ name: string; size: number; uploadRef?: string }>).map((file, idx) => (
                  <span
                    key={`${file.uploadRef || file.name}-${idx}`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50/50 px-2.5 py-1 text-xs font-medium text-slate-800"
                  >
                    <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
                    <span className="max-w-[180px] truncate">{file.name}</span>
                    {file.uploadRef && (
                      <span className="text-[10px] font-mono text-slate-500">{file.uploadRef.slice(0, 10)}</span>
                    )}
                    <button
                      type="button"
                      aria-label={`Remove ${file.name}`}
                      onClick={async () => {
                        if (file.uploadRef) {
                          const extraHeaders: Record<string, string> = {};
                          if (resumeToken) extraHeaders["X-Resume-Token"] = resumeToken;
                          await authFetch(`/api/v1/uploads/private/${encodeURIComponent(file.uploadRef)}`, {
                            method: "DELETE",
                            headers: extraHeaders,
                          }).catch(() => undefined);
                        }
                        onChange((value as Array<{ name: string }>).filter((_, i) => i !== idx));
                      }}
                      className="text-slate-400 hover:text-rose-600 border-0 bg-transparent p-0 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="relative">
            {field.unit && field.type === "currency" && (
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                {field.unit}
              </span>
            )}
            <input
              type={
                field.type === "email"
                  ? "email"
                  : field.type === "tel"
                  ? "tel"
                  : field.type === "date"
                  ? "date"
                  : field.type === "time"
                  ? "time"
                  : field.type === "datetime"
                  ? "datetime-local"
                  : field.type === "number" ||
                    field.type === "currency" ||
                    field.type === "quantity" ||
                    field.type === "measurement"
                  ? "number"
                  : "text"
              }
              value={String(value ?? "")}
              disabled={state.disabled}
              placeholder={field.placeholder}
              onChange={(e) => onChange(e.target.value)}
              className={`${inputBase} ${field.unit && field.type === "currency" ? "pl-12" : ""}`}
            />
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Minimal Configurable Stage Progress Bar */}
      <nav aria-label="Form steps" className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {visibleStages.map((stage: FormStageDefinition, idx: number) => {
          const isCurrent = idx === safeStageIndex;
          const isDone = idx < safeStageIndex;
          return (
            <button
              key={stage.key}
              type="button"
              onClick={() => idx <= safeStageIndex && setStageIndex(idx)}
              disabled={idx > safeStageIndex}
              className={`shrink-0 inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold transition-colors ${
                isCurrent
                  ? "border-[#0e4b5d] bg-[#0e4b5d] text-white"
                  : isDone
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800 cursor-pointer"
                  : "border-slate-200 bg-slate-50 text-slate-400 cursor-default"
              }`}
            >
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-white/20 text-[11px] tabular-nums">
                {isDone ? <Check className="w-3 h-3" /> : idx + 1}
              </span>
              <span className="whitespace-nowrap">{stage.title}</span>
            </button>
          );
        })}
      </nav>

      {/* Active Stage Content */}
      {currentStage && !isReviewStage && (
        <div key={currentStage.key} className="space-y-5">
          <h2 className="text-lg font-extrabold text-slate-900 m-0">{currentStage.title}</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {currentStage.fields.map((field) =>
              renderField(field, answers, (val) => setFieldValue(field.key, val), field.key)
            )}
          </div>
        </div>
      )}

      {/* Clean Minimal Review Stage */}
      {isReviewStage && (
        <div className="space-y-4">
          <h2 className="text-lg font-extrabold text-slate-900 m-0">Review</h2>
          <div className="divide-y divide-slate-200 rounded-2xl border border-slate-200 overflow-hidden">
            {visibleStages
              .filter((st) => st.key !== "review" && st.key !== "success")
              .map((st, stIdx) => {
                const shownFields = st.fields.filter((f) => getFieldRuntimeState(f, answers).visible);
                if (shownFields.length === 0) return null;
                return (
                  <div key={st.key} className="p-4 bg-white space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                        {st.title}
                      </span>
                      <button
                        type="button"
                        onClick={() => setStageIndex(stIdx)}
                        className="text-xs font-bold text-[#0e4b5d] hover:underline border-0 bg-transparent cursor-pointer"
                      >
                        Edit
                      </button>
                    </div>
                    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 m-0">
                      {shownFields.map((f) => {
                        const runtime = getFieldRuntimeState(f, answers);
                        const display = f.calculateFrom
                          ? String(runtime.calculatedValue ?? "—")
                          : formatSummaryValue(answers[f.key], f);
                        return (
                          <div key={f.key} className="flex items-baseline justify-between gap-2 text-xs">
                            <dt className="text-slate-500 font-medium">{f.label}</dt>
                            <dd className="text-slate-900 font-semibold text-right m-0 truncate max-w-[60%]">
                              {display}
                            </dd>
                          </div>
                        );
                      })}
                    </dl>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {/* Stage Footer Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-200">
        <div className="flex items-center gap-2">
          {safeStageIndex > 0 && (
            <button
              type="button"
              onClick={handleBack}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-4 py-2.5 text-sm font-bold text-slate-700 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Back</span>
            </button>
          )}
          {onSaveDraft && (
            <button
              type="button"
              onClick={handleSave}
              disabled={savingDraft || submitting}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-4 py-2.5 text-xs font-bold text-slate-600 cursor-pointer disabled:opacity-50"
            >
              <span>{savingDraft ? "Saving..." : "Save draft"}</span>
            </button>
          )}
        </div>

        {isReviewStage ? (
          <button
            type="button"
            disabled={submitting}
            onClick={handleFinalSubmit}
            className="inline-flex items-center gap-2 rounded-xl bg-[#0e4b5d] hover:bg-[#09323e] px-6 py-2.5 text-sm font-bold text-white cursor-pointer disabled:opacity-50 transition-colors"
          >
            <Send className="w-4 h-4" aria-hidden="true" />
            <span>{submitting ? "Submitting..." : "Submit Request"}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={handleNext}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0e4b5d] hover:bg-[#09323e] px-6 py-2.5 text-sm font-bold text-white cursor-pointer transition-colors"
          >
            <span>Next</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}
