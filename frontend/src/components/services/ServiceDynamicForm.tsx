import { useEffect, useMemo } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { AlertCircle, ArrowRight, Check, Minus, Plus, Save } from "lucide-react";
import type { ServiceFieldDefinition } from "../../../../shared/serviceCentreHelpers";

interface ServiceDynamicFormProps {
  fields: ServiceFieldDefinition[];
  defaultValues?: Record<string, unknown>;
  submitLabel?: string;
  secondaryLabel?: string;
  accentColor?: string;
  accentSoft?: string;
  busy?: boolean;
  onValuesChange?: (values: Record<string, unknown>) => void;
  onSubmitValues: (values: Record<string, unknown>) => void;
  onSaveDraft?: (values: Record<string, unknown>) => void;
}

function buildDynamicSchema(fields: ServiceFieldDefinition[]) {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const f of fields) {
    if (f.type === "number") {
      let s = z.string().trim();
      if (f.required) s = s.min(1, "Required");
      shape[f.name] = s.refine(
        (v) => {
          if (v === "") return !f.required;
          const n = Number(v);
          if (!Number.isFinite(n)) return false;
          if (f.min !== undefined && n < f.min) return false;
          if (f.max !== undefined && n > f.max) return false;
          return true;
        },
        {
          message:
            f.min !== undefined && f.max !== undefined
              ? `${f.min}–${f.max}`
              : "Invalid",
        }
      );
    } else {
      shape[f.name] = f.required
        ? z.string().trim().min(1, "Required")
        : z.string().trim().optional().default("");
    }
  }
  return z.object(shape);
}

export default function ServiceDynamicForm({
  fields,
  defaultValues = {},
  submitLabel = "Next",
  secondaryLabel = "Save",
  accentColor = "#0B5AA8",
  accentSoft = "#EFF6FF",
  busy = false,
  onValuesChange,
  onSubmitValues,
  onSaveDraft,
}: ServiceDynamicFormProps) {
  const schema = useMemo(() => buildDynamicSchema(fields), [fields]);

  const initialFormValues = useMemo(() => {
    const out: Record<string, string> = {};
    for (const f of fields) {
      const raw = defaultValues[f.name];
      out[f.name] = raw === undefined || raw === null ? "" : String(raw);
    }
    return out;
  }, [fields, defaultValues]);

  const {
    register,
    handleSubmit,
    getValues,
    setValue,
    control,
    formState: { errors },
  } = useForm<Record<string, string>>({
    resolver: zodResolver(schema) as never,
    defaultValues: initialFormValues,
  });

  const watchedValues = useWatch({ control }) as Record<string, string>;

  useEffect(() => {
    if (!onValuesChange || !watchedValues) return;
    const normalized: Record<string, unknown> = {};
    for (const f of fields) {
      const v = (watchedValues[f.name] ?? "").trim();
      normalized[f.name] = f.type === "number" && v !== "" ? Number(v) : v;
    }
    onValuesChange(normalized);
  }, [watchedValues, fields, onValuesChange]);

  const normalizeValues = (raw: Record<string, string>): Record<string, unknown> => {
    const normalized: Record<string, unknown> = {};
    for (const f of fields) {
      const v = (raw[f.name] ?? "").trim();
      normalized[f.name] = f.type === "number" && v !== "" ? Number(v) : v;
    }
    return normalized;
  };

  return (
    <form
      onSubmit={handleSubmit((vals) => onSubmitValues(normalizeValues(vals)))}
      className="space-y-6"
      noValidate
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5">
        {fields.map((field, idx) => {
          const inputId = `svc-field-${field.name}`;
          const errorId = `${inputId}-error`;
          const fieldError = errors[field.name]?.message as string | undefined;
          const currentVal = (watchedValues?.[field.name] ?? "").toString();
          const isFilled = currentVal.trim().length > 0;
          const useTiles =
            field.type === "select" &&
            Array.isArray(field.options) &&
            field.options.length >= 2 &&
            field.options.length <= 6;
          const isFull =
            field.colSpan === "full" || field.type === "textarea" || (useTiles && (field.options?.length || 0) >= 3);

          const baseInputClass = `w-full rounded-xl border-2 bg-white px-4 py-3 text-sm font-medium text-slate-900 placeholder-slate-400 transition-all duration-200 focus:outline-none ${
            fieldError
              ? "border-rose-400 bg-rose-50/40 form-field-shake"
              : isFilled
              ? "border-emerald-300/90 bg-emerald-50/15 pr-10"
              : "border-slate-200 hover:border-slate-300"
          }`;

          const focusStyle = fieldError ? undefined : { caretColor: accentColor };

          return (
            <div
              key={field.name}
              style={{ ["--field-delay" as string]: `${Math.min(idx * 40, 260)}ms` }}
              className={`form-field-cascade space-y-2 ${isFull ? "md:col-span-2" : ""}`}
            >
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor={useTiles ? undefined : inputId}
                  className="inline-flex items-center gap-1.5 text-[13px] font-bold text-slate-800"
                >
                  <span>{field.label}</span>
                  {field.required && (
                    <span className="text-rose-500" aria-hidden="true">
                      *
                    </span>
                  )}
                </label>

                {fieldError ? (
                  <span
                    id={errorId}
                    role="alert"
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-600"
                  >
                    <AlertCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
                    {fieldError}
                  </span>
                ) : isFilled && useTiles ? (
                  <span
                    className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 text-white form-check-pop"
                    aria-hidden="true"
                  >
                    <Check className="h-2.5 w-2.5 stroke-[3.2]" />
                  </span>
                ) : null}
              </div>

              {useTiles ? (
                <div
                  role="radiogroup"
                  aria-label={field.label}
                  aria-invalid={Boolean(fieldError)}
                  className={`flex flex-wrap gap-2.5 ${fieldError ? "form-field-shake" : ""}`}
                >
                  {(field.options || []).map((opt) => {
                    const selected = currentVal === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() =>
                          setValue(field.name, opt.value, {
                            shouldDirty: true,
                            shouldValidate: true,
                          })
                        }
                        style={
                          selected
                            ? {
                                backgroundColor: accentSoft,
                                borderColor: accentColor,
                                color: accentColor,
                                boxShadow: `0 6px 16px -6px ${accentColor}55`,
                              }
                            : undefined
                        }
                        className={`no-btn-fx inline-flex items-center gap-2 rounded-xl border-2 px-4 py-2.5 text-sm font-semibold transition-all duration-200 cursor-pointer active:scale-95 ${
                          selected
                            ? "form-tile-selected"
                            : fieldError
                            ? "border-rose-200 bg-rose-50/30 text-slate-700 hover:border-slate-300"
                            : "border-slate-200 bg-slate-50/60 text-slate-700 hover:border-slate-300 hover:bg-white hover:-translate-y-0.5 hover:shadow-sm"
                        }`}
                      >
                        {selected && (
                          <span
                            className="inline-flex h-4 w-4 items-center justify-center rounded-full text-white form-check-pop"
                            style={{ backgroundColor: accentColor }}
                            aria-hidden="true"
                          >
                            <Check className="h-2.5 w-2.5 stroke-[3.2]" />
                          </span>
                        )}
                        <span className="whitespace-nowrap">{opt.label}</span>
                      </button>
                    );
                  })}
                  {/* Keep hidden input wired to RHF */}
                  <input type="hidden" {...register(field.name)} />
                </div>
              ) : field.type === "number" ? (
                <div
                  className={`flex items-center gap-2 rounded-xl border-2 bg-white p-1.5 transition-all duration-200 ${
                    fieldError
                      ? "border-rose-400 bg-rose-50/40 form-field-shake"
                      : isFilled
                      ? "border-emerald-300/90"
                      : "border-slate-200 hover:border-slate-300"
                  }`}
                >
                  <button
                    type="button"
                    aria-label={`Decrease ${field.label}`}
                    onClick={() => {
                      const cur = Number(currentVal || 0);
                      const min = field.min ?? 0;
                      const next = Number.isFinite(cur) ? Math.max(min, cur - 1) : min;
                      setValue(field.name, String(next), {
                        shouldDirty: true,
                        shouldValidate: true,
                      });
                    }}
                    className="no-btn-fx flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700 border-0 cursor-pointer transition-all hover:bg-slate-200 active:scale-90"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <input
                    id={inputId}
                    type="number"
                    min={field.min}
                    max={field.max}
                    placeholder={field.placeholder}
                    aria-invalid={Boolean(fieldError)}
                    className="w-full border-0 bg-transparent text-center text-base font-bold tabular-nums text-slate-900 placeholder-slate-400 focus:outline-none"
                    {...register(field.name)}
                  />
                  <button
                    type="button"
                    aria-label={`Increase ${field.label}`}
                    onClick={() => {
                      const cur = Number(currentVal || 0);
                      const max = field.max ?? 999;
                      const min = field.min ?? 1;
                      const base = Number.isFinite(cur) && currentVal !== "" ? cur + 1 : min;
                      const next = Math.min(max, base);
                      setValue(field.name, String(next), {
                        shouldDirty: true,
                        shouldValidate: true,
                      });
                    }}
                    style={{ backgroundColor: accentColor }}
                    className="no-btn-fx flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-white border-0 cursor-pointer transition-all hover:brightness-110 active:scale-90 shadow-sm"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              ) : field.type === "textarea" ? (
                <div className="relative">
                  <textarea
                    id={inputId}
                    rows={3}
                    placeholder={field.placeholder}
                    aria-invalid={Boolean(fieldError)}
                    style={focusStyle}
                    className={baseInputClass}
                    {...register(field.name)}
                  />
                  {isFilled && !fieldError && (
                    <span
                      className="pointer-events-none absolute right-3 top-3 inline-flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 text-white form-check-pop"
                      aria-hidden="true"
                    >
                      <Check className="h-3 w-3 stroke-[3]" />
                    </span>
                  )}
                </div>
              ) : field.type === "select" ? (
                <select
                  id={inputId}
                  aria-invalid={Boolean(fieldError)}
                  className={baseInputClass}
                  {...register(field.name)}
                >
                  <option value="">Choose...</option>
                  {(field.options || []).map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              ) : (
                <div className="relative">
                  <input
                    id={inputId}
                    type={field.type === "date" ? "date" : "text"}
                    placeholder={field.placeholder}
                    aria-invalid={Boolean(fieldError)}
                    style={focusStyle}
                    className={baseInputClass}
                    {...register(field.name)}
                  />
                  {isFilled && !fieldError && field.type !== "date" && (
                    <span
                      className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 inline-flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 text-white form-check-pop"
                      aria-hidden="true"
                    >
                      <Check className="h-3 w-3 stroke-[3]" />
                    </span>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="pt-4 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 border-t border-slate-100">
        {onSaveDraft ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => onSaveDraft(normalizeValues(getValues()))}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl border-2 border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50 text-slate-700 text-sm font-bold transition-all cursor-pointer disabled:opacity-60"
          >
            <Save className="h-4 w-4" aria-hidden="true" />
            <span>{secondaryLabel}</span>
          </button>
        ) : (
          <span />
        )}

        <button
          type="submit"
          disabled={busy}
          className="form-btn-shine inline-flex items-center justify-center gap-2 px-8 py-3 rounded-xl text-white text-sm font-bold shadow-lg transition-all hover:brightness-110 hover:-translate-y-0.5 active:translate-y-0 cursor-pointer disabled:opacity-60"
          style={{
            backgroundColor: accentColor,
            boxShadow: `0 10px 24px -8px ${accentColor}99`,
          }}
        >
          <span>{busy ? "Saving..." : submitLabel}</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </form>
  );
}
