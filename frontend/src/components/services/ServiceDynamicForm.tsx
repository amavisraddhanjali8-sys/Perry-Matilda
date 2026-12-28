import { useMemo } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { AlertCircle } from "lucide-react";
import type { ServiceFieldDefinition } from "../../../../shared/serviceCentreHelpers";

interface ServiceDynamicFormProps {
  fields: ServiceFieldDefinition[];
  defaultValues?: Record<string, unknown>;
  submitLabel?: string;
  secondaryLabel?: string;
  busy?: boolean;
  onSubmitValues: (values: Record<string, unknown>) => void;
  onSaveDraft?: (values: Record<string, unknown>) => void;
}

function buildDynamicSchema(fields: ServiceFieldDefinition[]) {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const f of fields) {
    if (f.type === "number") {
      let s = z.string().trim();
      if (f.required) {
        s = s.min(1, `Please enter "${f.label}".`);
      }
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
              ? `Enter a number between ${f.min} and ${f.max}.`
              : "Please enter a valid number.",
        }
      );
    } else {
      shape[f.name] = f.required
        ? z.string().trim().min(1, `Please complete "${f.label}".`)
        : z.string().trim().optional().default("");
    }
  }
  return z.object(shape);
}

export default function ServiceDynamicForm({
  fields,
  defaultValues = {},
  submitLabel = "Continue",
  secondaryLabel = "Save draft",
  busy = false,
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
    formState: { errors },
  } = useForm<Record<string, string>>({
    resolver: zodResolver(schema) as never,
    defaultValues: initialFormValues,
  });

  const normalizeValues = (raw: Record<string, string>): Record<string, unknown> => {
    const normalized: Record<string, unknown> = {};
    for (const f of fields) {
      const v = (raw[f.name] ?? "").trim();
      if (f.type === "number" && v !== "") {
        normalized[f.name] = Number(v);
      } else {
        normalized[f.name] = v;
      }
    }
    return normalized;
  };

  return (
    <form
      onSubmit={handleSubmit((vals) => onSubmitValues(normalizeValues(vals)))}
      className="space-y-5"
      noValidate
    >
      <div className="grid grid-cols-1 gap-4">
        {fields.map((field) => {
          const inputId = `svc-field-${field.name}`;
          const errorId = `${inputId}-error`;
          const fieldError = errors[field.name]?.message as string | undefined;
          const commonClass = `w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 transition-colors focus:outline-none focus:ring-2 focus:ring-[#0e4b5d]/20 focus:border-[#0e4b5d] ${
            fieldError ? "border-rose-400 bg-rose-50/30" : "border-slate-200"
          }`;

          return (
            <div key={field.name} className="space-y-1.5">
              <label htmlFor={inputId} className="block text-sm font-semibold text-slate-800">
                {field.label}
                {field.required ? (
                  <span className="text-rose-600 ml-1" aria-hidden="true">*</span>
                ) : (
                  <span className="text-xs font-normal text-slate-400 ml-1.5">(optional)</span>
                )}
              </label>

              {field.type === "textarea" ? (
                <textarea
                  id={inputId}
                  rows={3}
                  placeholder={field.placeholder}
                  aria-invalid={Boolean(fieldError)}
                  aria-describedby={fieldError ? errorId : undefined}
                  className={commonClass}
                  {...register(field.name)}
                />
              ) : field.type === "select" ? (
                <select
                  id={inputId}
                  aria-invalid={Boolean(fieldError)}
                  aria-describedby={fieldError ? errorId : undefined}
                  className={commonClass}
                  {...register(field.name)}
                >
                  <option value="">Choose an option</option>
                  {(field.options || []).map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  id={inputId}
                  type={field.type === "number" ? "number" : field.type === "date" ? "date" : "text"}
                  min={field.min}
                  max={field.max}
                  placeholder={field.placeholder}
                  aria-invalid={Boolean(fieldError)}
                  aria-describedby={fieldError ? errorId : undefined}
                  className={commonClass}
                  {...register(field.name)}
                />
              )}

              {field.helpText && !fieldError && (
                <p className="text-xs text-slate-500 m-0">{field.helpText}</p>
              )}
              {fieldError && (
                <p
                  id={errorId}
                  role="alert"
                  className="text-xs text-rose-600 flex items-center gap-1.5 m-0"
                >
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{fieldError}</span>
                </p>
              )}
            </div>
          );
        })}
      </div>

      <div className="pt-2 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3">
        {onSaveDraft ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => onSaveDraft(normalizeValues(getValues()))}
            className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0e4b5d]"
          >
            {secondaryLabel}
          </button>
        ) : (
          <span />
        )}

        <button
          type="submit"
          disabled={busy}
          className="px-6 py-2.5 rounded-xl bg-[#0e4b5d] hover:bg-[#09323e] text-white text-sm font-bold transition-colors cursor-pointer disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0e4b5d] focus-visible:ring-offset-2"
        >
          {busy ? "Saving..." : submitLabel}
        </button>
      </div>
    </form>
  );
}
