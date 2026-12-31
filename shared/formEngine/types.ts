export const SERVICE_DIVISION_CODES = [
  "C",
  "R",
  "M",
  "DQ",
  "PL",
  "A",
  "E",
] as const;

export type ServiceDivisionCode = (typeof SERVICE_DIVISION_CODES)[number];

export interface ServiceDivisionMeta {
  code: ServiceDivisionCode;
  shortLabel: string;
  label: string;
  hubRoute?: string;
  hubLabel?: string;
  legacyCategories?: string[];
}

export const SERVICE_DIVISIONS: Record<ServiceDivisionCode, ServiceDivisionMeta> = {
  C: {
    code: "C",
    shortLabel: "C · Claims",
    label: "Claims & Complaints",
    hubRoute: "/support",
    hubLabel: "Open Support Desk",
    legacyCategories: [],
  },
  R: {
    code: "R",
    shortLabel: "R · Field",
    label: "Field Services",
    legacyCategories: ["REPAIR_AND_CARE", "DELIVERY_AND_INSTALL"],
  },
  M: {
    code: "M",
    shortLabel: "M · Care",
    label: "Care & Maintenance",
    legacyCategories: ["REPAIR_AND_CARE"],
  },
  DQ: {
    code: "DQ",
    shortLabel: "D/Q · Advice",
    label: "Advice & Sourcing",
    hubRoute: "/advice",
    hubLabel: "Open Advice Hub",
    legacyCategories: ["DESIGN_AND_SPACE"],
  },
  PL: {
    code: "PL",
    shortLabel: "P/L · Projects",
    label: "Projects & Logistics",
    hubRoute: "/sourcing",
    hubLabel: "Open Trade Desk",
    legacyCategories: ["CRAFT_AND_UPHOLSTERY", "DELIVERY_AND_INSTALL"],
  },
  A: {
    code: "A",
    shortLabel: "A · Account",
    label: "Account & Requests",
    hubRoute: "/services/my-requests",
    hubLabel: "My Requests",
    legacyCategories: [],
  },
  E: {
    code: "E",
    shortLabel: "E · Custom",
    label: "E-Commerce & Custom",
    hubRoute: "/categories",
    hubLabel: "Browse Store",
    legacyCategories: ["CRAFT_AND_UPHOLSTERY"],
  },
};

export const FORM_FIELD_TYPES = [
  "text",
  "textarea",
  "email",
  "tel",
  "number",
  "currency",
  "date",
  "time",
  "datetime",
  "select",
  "searchable_select",
  "radio",
  "checkbox",
  "multiselect",
  "address",
  "location",
  "file",
  "multi_file",
  "image",
  "video",
  "product_selector",
  "order_selector",
  "quantity",
  "dimensions",
  "measurement",
  "color_selector",
  "material_selector",
  "repeater",
  "consent",
  "custom",
] as const;

export type FormFieldType = (typeof FORM_FIELD_TYPES)[number];

export const FORM_STAGE_KEYS = [
  "service_details",
  "project_details",
  "files",
  "schedule",
  "contact",
  "review",
  "success",
] as const;

export type FormStageKey = (typeof FORM_STAGE_KEYS)[number];

export type ConditionOperator =
  | "equals"
  | "not_equals"
  | "in"
  | "not_in"
  | "contains"
  | "gt"
  | "gte"
  | "lt"
  | "lte"
  | "is_empty"
  | "not_empty";

export interface ConditionRule {
  field: string;
  operator: ConditionOperator;
  value?: unknown;
}

export interface ConditionGroup {
  logic: "AND" | "OR";
  rules: Array<ConditionRule | ConditionGroup>;
}

export interface FieldOption {
  value: string;
  label: string;
  swatchHex?: string;
}

export interface FieldCalculationSpec {
  formula: "area_l_x_w" | "sum_repeater_area" | "count_repeater";
  sourceField?: string;
  lengthField?: string;
  widthField?: string;
  unit?: string;
}

export interface FormFieldValidation {
  min?: number;
  max?: number;
  minLength?: number;
  maxLength?: number;
  pattern?: string;
  accept?: string[];
  maxFileMb?: number;
  maxFiles?: number;
  minItems?: number;
  maxItems?: number;
}

export interface FormFieldDefinition {
  key: string;
  type: FormFieldType;
  label: string;
  placeholder?: string;
  helpText?: string;
  example?: string;
  required?: boolean;
  defaultValue?: unknown;
  options?: FieldOption[];
  colSpan?: "half" | "full";
  unit?: string;
  validation?: FormFieldValidation;
  showWhen?: ConditionGroup;
  hideWhen?: ConditionGroup;
  requiredWhen?: ConditionGroup;
  disabledWhen?: ConditionGroup;
  populateFrom?: string;
  calculateFrom?: FieldCalculationSpec;
  repeatForEach?: string;
  addItemLabel?: string;
  itemLabel?: string;
  fields?: FormFieldDefinition[];
}

export interface FormStageDefinition {
  key: FormStageKey;
  title: string;
  showWhen?: ConditionGroup;
  fields: FormFieldDefinition[];
}

export interface FormDefinition {
  id: string;
  serviceSlug: string;
  title: string;
  divisionCode: ServiceDivisionCode;
  version: number;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  estimatedResponseTime: string;
  estimatedDuration?: string;
  stages: FormStageDefinition[];
  notificationRecipients: string[];
  workflowKey: string;
}

export interface FormRuntimeFieldState {
  visible: boolean;
  required: boolean;
  disabled: boolean;
  calculatedValue?: string | number | null;
}

export type FormAnswers = Record<string, unknown>;
export type FormFieldErrors = Record<string, string>;

export const SERVICE_LIFECYCLE_STATUSES = [
  "DRAFT",
  "SUBMITTED",
  "RECEIVED",
  "UNDER_REVIEW",
  "ADDITIONAL_INFO_REQUIRED",
  "ASSIGNED",
  "QUOTATION_PENDING",
  "QUOTATION_SENT",
  "CUSTOMER_APPROVAL_PENDING",
  "PAYMENT_PENDING",
  "SCHEDULED",
  "IN_PROGRESS",
  "COMPLETED",
  "CLOSED",
  "CANCELLED",
  "REJECTED",
] as const;

export type ServiceLifecycleStatus = (typeof SERVICE_LIFECYCLE_STATUSES)[number];
