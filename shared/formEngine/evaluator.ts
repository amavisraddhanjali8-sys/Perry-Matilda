import type {
  ConditionGroup,
  ConditionRule,
  FormAnswers,
  FormDefinition,
  FormFieldDefinition,
  FormFieldErrors,
  FormRuntimeFieldState,
  FormStageDefinition,
} from "./types.ts";

function isConditionGroup(node: ConditionRule | ConditionGroup): node is ConditionGroup {
  return "logic" in node && Array.isArray((node as ConditionGroup).rules);
}

function isValueEmpty(val: unknown): boolean {
  if (val === undefined || val === null) return true;
  if (typeof val === "string") return val.trim() === "";
  if (Array.isArray(val)) return val.length === 0;
  if (typeof val === "object") {
    const entries = Object.values(val as Record<string, unknown>);
    return entries.length === 0 || entries.every((v) => isValueEmpty(v));
  }
  return false;
}

function toFiniteNumber(val: unknown): number | null {
  if (typeof val === "number" && Number.isFinite(val)) return val;
  if (typeof val === "string" && val.trim() !== "") {
    const parsed = Number(val);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

export function evaluateConditionRule(rule: ConditionRule, answers: FormAnswers): boolean {
  const actual = answers[rule.field];
  switch (rule.operator) {
    case "is_empty":
      return isValueEmpty(actual);
    case "not_empty":
      return !isValueEmpty(actual);
    case "equals":
      return actual === rule.value || String(actual ?? "") === String(rule.value ?? "");
    case "not_equals":
      return !(actual === rule.value || String(actual ?? "") === String(rule.value ?? ""));
    case "in":
      return Array.isArray(rule.value)
        ? rule.value.some((candidate) => candidate === actual || String(candidate) === String(actual ?? ""))
        : false;
    case "not_in":
      return Array.isArray(rule.value)
        ? !rule.value.some((candidate) => candidate === actual || String(candidate) === String(actual ?? ""))
        : true;
    case "contains":
      if (Array.isArray(actual)) {
        return actual.some((item) => item === rule.value || String(item) === String(rule.value ?? ""));
      }
      if (typeof actual === "string" && typeof rule.value === "string") {
        return actual.toLowerCase().includes(rule.value.toLowerCase());
      }
      return false;
    case "gt": {
      const a = toFiniteNumber(actual);
      const b = toFiniteNumber(rule.value);
      return a !== null && b !== null && a > b;
    }
    case "gte": {
      const a = toFiniteNumber(actual);
      const b = toFiniteNumber(rule.value);
      return a !== null && b !== null && a >= b;
    }
    case "lt": {
      const a = toFiniteNumber(actual);
      const b = toFiniteNumber(rule.value);
      return a !== null && b !== null && a < b;
    }
    case "lte": {
      const a = toFiniteNumber(actual);
      const b = toFiniteNumber(rule.value);
      return a !== null && b !== null && a <= b;
    }
    default:
      return false;
  }
}

export function evaluateConditionGroup(
  group: ConditionGroup | undefined,
  answers: FormAnswers
): boolean {
  if (!group || !Array.isArray(group.rules) || group.rules.length === 0) return true;
  if (group.logic === "OR") {
    return group.rules.some((node) =>
      isConditionGroup(node)
        ? evaluateConditionGroup(node, answers)
        : evaluateConditionRule(node, answers)
    );
  }
  return group.rules.every((node) =>
    isConditionGroup(node)
      ? evaluateConditionGroup(node, answers)
      : evaluateConditionRule(node, answers)
  );
}

export function computeCalculatedValue(
  field: FormFieldDefinition,
  answers: FormAnswers
): string | number | null {
  const spec = field.calculateFrom;
  if (!spec) return null;

  if (spec.formula === "count_repeater" && spec.sourceField) {
    const rows = answers[spec.sourceField];
    return Array.isArray(rows) ? rows.length : 0;
  }

  if (spec.formula === "area_l_x_w") {
    const length = toFiniteNumber(spec.lengthField ? answers[spec.lengthField] : undefined);
    const width = toFiniteNumber(spec.widthField ? answers[spec.widthField] : undefined);
    if (length === null || width === null || length <= 0 || width <= 0) return null;
    const area = Math.round(length * width * 100) / 100;
    return spec.unit ? `${area} ${spec.unit}` : area;
  }

  if (spec.formula === "sum_repeater_area" && spec.sourceField) {
    const rows = answers[spec.sourceField];
    if (!Array.isArray(rows) || rows.length === 0) return spec.unit ? `0 ${spec.unit}` : 0;
    const lKey = spec.lengthField || "length";
    const wKey = spec.widthField || "width";
    let total = 0;
    for (const row of rows) {
      if (!row || typeof row !== "object") continue;
      const rec = row as Record<string, unknown>;
      const dims = rec.dimensions as Record<string, unknown> | undefined;
      const l = toFiniteNumber(dims ? dims.length : rec[lKey]);
      const w = toFiniteNumber(dims ? dims.width : rec[wKey]);
      if (l !== null && w !== null && l > 0 && w > 0) total += l * w;
    }
    const rounded = Math.round(total * 100) / 100;
    return spec.unit ? `${rounded} ${spec.unit}` : rounded;
  }

  return null;
}

export function getFieldRuntimeState(
  field: FormFieldDefinition,
  answers: FormAnswers
): FormRuntimeFieldState {
  const shown = field.showWhen ? evaluateConditionGroup(field.showWhen, answers) : true;
  const hidden = field.hideWhen ? evaluateConditionGroup(field.hideWhen, answers) : false;
  const visible = shown && !hidden;

  const conditionalRequired = field.requiredWhen
    ? evaluateConditionGroup(field.requiredWhen, answers)
    : false;
  const disabled = field.disabledWhen ? evaluateConditionGroup(field.disabledWhen, answers) : false;

  return {
    visible,
    required: visible && !disabled && Boolean(field.required || conditionalRequired),
    disabled,
    calculatedValue: field.calculateFrom ? computeCalculatedValue(field, answers) : undefined,
  };
}

export function getVisibleStages(
  definition: FormDefinition,
  answers: FormAnswers
): FormStageDefinition[] {
  return definition.stages.filter((stage) =>
    stage.showWhen ? evaluateConditionGroup(stage.showWhen, answers) : true
  );
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateSingleFieldValue(
  field: FormFieldDefinition,
  value: unknown,
  required: boolean
): string | null {
  if (field.type === "consent") {
    if (required && value !== true) return "Confirmation required.";
    return null;
  }

  if (field.calculateFrom) return null;

  if (isValueEmpty(value)) {
    return required ? "Required." : null;
  }

  if (field.type === "email" && typeof value === "string" && !EMAIL_RE.test(value.trim())) {
    return "Enter a valid email.";
  }

  if (field.type === "tel" && typeof value === "string") {
    const digits = value.replace(/\D/g, "");
    if (digits.length < 7 || digits.length > 16) return "Enter a valid phone number.";
  }

  if (
    field.type === "number" ||
    field.type === "currency" ||
    field.type === "quantity" ||
    field.type === "measurement"
  ) {
    const num = toFiniteNumber(value);
    if (num === null) return "Enter a valid number.";
    if (field.validation?.min !== undefined && num < field.validation.min) {
      return `Minimum ${field.validation.min}.`;
    }
    if (field.validation?.max !== undefined && num > field.validation.max) {
      return `Maximum ${field.validation.max}.`;
    }
  }

  if (field.type === "dimensions" && value && typeof value === "object") {
    const dims = value as Record<string, unknown>;
    const l = toFiniteNumber(dims.length);
    const w = toFiniteNumber(dims.width);
    if (required && (l === null || l <= 0 || w === null || w <= 0)) {
      return "Enter length and width.";
    }
  }

  if (typeof value === "string") {
    if (field.validation?.minLength !== undefined && value.trim().length < field.validation.minLength) {
      return `Minimum ${field.validation.minLength} characters.`;
    }
    if (field.validation?.maxLength !== undefined && value.trim().length > field.validation.maxLength) {
      return `Maximum ${field.validation.maxLength} characters.`;
    }
  }

  if (field.type === "repeater") {
    const rows = Array.isArray(value) ? value : [];
    const minItems = field.validation?.minItems ?? (required ? 1 : 0);
    if (rows.length < minItems) return `Add at least ${minItems}.`;
    if (field.validation?.maxItems !== undefined && rows.length > field.validation.maxItems) {
      return `Maximum ${field.validation.maxItems} items.`;
    }
  }

  return null;
}

export function validateStageFields(
  fields: FormFieldDefinition[],
  answers: FormAnswers,
  keyPrefix = ""
): FormFieldErrors {
  const errors: FormFieldErrors = {};

  for (const field of fields) {
    const state = getFieldRuntimeState(field, answers);
    if (!state.visible || state.disabled) continue;

    const fullKey = keyPrefix ? `${keyPrefix}.${field.key}` : field.key;
    const val = answers[field.key];
    const error = validateSingleFieldValue(field, val, state.required);
    if (error) {
      errors[fullKey] = error;
    }

    if (field.type === "repeater" && Array.isArray(field.fields) && Array.isArray(val)) {
      val.forEach((row, index) => {
        const rowAnswers =
          row && typeof row === "object" ? (row as FormAnswers) : ({} as FormAnswers);
        const nested = validateStageFields(field.fields!, rowAnswers, `${fullKey}[${index}]`);
        Object.assign(errors, nested);
      });
    }
  }

  return errors;
}

export function validateFormAnswers(
  definition: FormDefinition,
  answers: FormAnswers
): FormFieldErrors {
  const errors: FormFieldErrors = {};
  const visibleStages = getVisibleStages(definition, answers);
  for (const stage of visibleStages) {
    if (stage.key === "review" || stage.key === "success") continue;
    Object.assign(errors, validateStageFields(stage.fields, answers));
  }
  return errors;
}
