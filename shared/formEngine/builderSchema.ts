import { z } from "zod";
import {
  FORM_FIELD_TYPES,
  FORM_STAGE_KEYS,
  SERVICE_DIVISION_CODES,
  type FormDefinition,
  type FormStageDefinition,
} from "./types.ts";

const conditionOperatorSchema = z.enum([
  "equals",
  "not_equals",
  "in",
  "not_in",
  "contains",
  "gt",
  "gte",
  "lt",
  "lte",
  "is_empty",
  "not_empty",
]);

const fieldKeyPattern = /^[a-zA-Z][a-zA-Z0-9_]{0,63}$/;

export const conditionRuleSchema = z.object({
  field: z.string().trim().min(1).max(64),
  operator: conditionOperatorSchema,
  value: z.unknown().optional(),
});

export interface ConditionGroupInput {
  logic: "AND" | "OR";
  rules: Array<z.infer<typeof conditionRuleSchema> | ConditionGroupInput>;
}

export const conditionGroupSchema: z.ZodType<ConditionGroupInput> = z.lazy(() =>
  z.object({
    logic: z.enum(["AND", "OR"]),
    rules: z.array(z.union([conditionRuleSchema, conditionGroupSchema])).max(25),
  })
);

export const fieldOptionSchema = z.object({
  value: z.string().trim().min(1).max(80),
  label: z.string().trim().min(1).max(120),
  swatchHex: z
    .string()
    .trim()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .optional(),
});

const fieldValidationSchema = z.object({
  min: z.number().finite().optional(),
  max: z.number().finite().optional(),
  minLength: z.number().int().min(0).max(5000).optional(),
  maxLength: z.number().int().min(1).max(10000).optional(),
  pattern: z.string().max(200).optional(),
  accept: z.array(z.string().max(100)).max(15).optional(),
  maxFileMb: z.number().positive().max(25).optional(),
  maxFiles: z.number().int().min(1).max(20).optional(),
  minItems: z.number().int().min(0).max(50).optional(),
  maxItems: z.number().int().min(1).max(50).optional(),
});

const calculationSpecSchema = z.object({
  formula: z.enum(["area_l_x_w", "sum_repeater_area", "count_repeater"]),
  sourceField: z.string().trim().max(64).optional(),
  lengthField: z.string().trim().max(64).optional(),
  widthField: z.string().trim().max(64).optional(),
  unit: z.string().trim().max(24).optional(),
});

export interface FormFieldInput {
  key: string;
  type: (typeof FORM_FIELD_TYPES)[number];
  label: string;
  placeholder?: string;
  helpText?: string;
  example?: string;
  required?: boolean;
  defaultValue?: unknown;
  options?: Array<z.infer<typeof fieldOptionSchema>>;
  colSpan?: "half" | "full";
  unit?: string;
  validation?: z.infer<typeof fieldValidationSchema>;
  showWhen?: ConditionGroupInput;
  hideWhen?: ConditionGroupInput;
  requiredWhen?: ConditionGroupInput;
  disabledWhen?: ConditionGroupInput;
  populateFrom?: string;
  calculateFrom?: z.infer<typeof calculationSpecSchema>;
  repeatForEach?: string;
  addItemLabel?: string;
  itemLabel?: string;
  fields?: FormFieldInput[];
}

export const formFieldSchema: z.ZodType<FormFieldInput> = z.lazy(() =>
  z.object({
    key: z
      .string()
      .trim()
      .regex(fieldKeyPattern, "Field key must start with a letter and use letters, numbers, or underscores."),
    type: z.enum(FORM_FIELD_TYPES),
    label: z.string().trim().min(1, "Field label is required.").max(140),
    placeholder: z.string().max(180).optional(),
    helpText: z.string().max(240).optional(),
    example: z.string().max(120).optional(),
    required: z.boolean().optional(),
    defaultValue: z.unknown().optional(),
    options: z.array(fieldOptionSchema).max(60).optional(),
    colSpan: z.enum(["half", "full"]).optional(),
    unit: z.string().trim().max(24).optional(),
    validation: fieldValidationSchema.optional(),
    showWhen: conditionGroupSchema.optional(),
    hideWhen: conditionGroupSchema.optional(),
    requiredWhen: conditionGroupSchema.optional(),
    disabledWhen: conditionGroupSchema.optional(),
    populateFrom: z.string().trim().max(80).optional(),
    calculateFrom: calculationSpecSchema.optional(),
    repeatForEach: z.string().trim().max(64).optional(),
    addItemLabel: z.string().trim().max(60).optional(),
    itemLabel: z.string().trim().max(60).optional(),
    fields: z.array(formFieldSchema).max(20).optional(),
  })
);

export const formStageSchema = z.object({
  key: z.enum(FORM_STAGE_KEYS),
  title: z.string().trim().min(1, "Stage title is required.").max(80),
  showWhen: conditionGroupSchema.optional(),
  fields: z.array(formFieldSchema).max(40),
});

export const saveFormDraftSchema = z.object({
  title: z.string().trim().min(1, "Form title is required.").max(120),
  divisionCode: z.enum(SERVICE_DIVISION_CODES),
  estimatedResponseTime: z.string().trim().max(80).default("24 hours"),
  estimatedDuration: z.string().trim().max(80).optional(),
  workflowKey: z.string().trim().max(80).default("standard_service"),
  notificationRecipients: z.array(z.string().trim().max(120)).max(10).default([]),
  stages: z.array(formStageSchema).min(1, "Add at least one stage.").max(10),
});

export type SaveFormDraftInput = z.infer<typeof saveFormDraftSchema>;

export interface FormVersionSummary {
  id: number;
  formDefinitionId: number;
  serviceSlug: string;
  versionNo: number;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  stageCount: number;
  fieldCount: number;
  publishedByEmail: string;
  publishedAt: string | null;
  createdAt: string;
  definition: FormDefinition;
}

export interface AdminFormSummary {
  serviceSlug: string;
  serviceTitle: string;
  divisionCode: string;
  publishedVersionNo: number | null;
  hasDraft: boolean;
  draftUpdatedAt: string | null;
  stageCount: number;
  fieldCount: number;
}

export interface AdminFormDetail {
  serviceSlug: string;
  serviceTitle: string;
  divisionCode: string;
  published: FormDefinition;
  draft: FormDefinition;
  draftMeta: { id: number; updatedAt: string; authorEmail: string } | null;
  versions: FormVersionSummary[];
}

export function countFieldsInStages(stages: FormStageDefinition[]): number {
  let count = 0;
  for (const stage of stages) {
    for (const f of stage.fields) {
      count += 1;
      if (Array.isArray(f.fields)) count += f.fields.length;
    }
  }
  return count;
}

export const MESSAGE_VISIBILITIES = ["CUSTOMER", "INTERNAL"] as const;
export type MessageVisibility = (typeof MESSAGE_VISIBILITIES)[number];

export const MESSAGE_SENDER_ROLES = ["CUSTOMER", "STAFF", "SYSTEM"] as const;
export type MessageSenderRole = (typeof MESSAGE_SENDER_ROLES)[number];

export interface ServiceRequestMessageRecord {
  id: number;
  requestId: number;
  referenceCode: string;
  visibility: MessageVisibility;
  senderRole: MessageSenderRole;
  senderName: string;
  senderEmail: string;
  body: string;
  emailEventKey: string | null;
  emailJobId: string | null;
  createdAt: string;
}

export interface MessageInboxThread {
  requestId: number;
  referenceCode: string;
  serviceTitle: string;
  contactName: string;
  contactEmail: string;
  status: string;
  messageCount: number;
  internalNoteCount: number;
  lastMessageAt: string;
  lastMessagePreview: string;
  lastSenderRole: MessageSenderRole;
}

export const postRequestMessageSchema = z.object({
  body: z.string().trim().min(1, "Enter a message.").max(3000),
  visibility: z.enum(MESSAGE_VISIBILITIES).default("CUSTOMER"),
  sendEmail: z.boolean().optional().default(false),
  emailEventKey: z.string().trim().max(64).optional(),
});

export type PostRequestMessageInput = z.infer<typeof postRequestMessageSchema>;
