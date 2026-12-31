import test from "node:test";
import assert from "node:assert/strict";
import { PUBLISHED_FORM_DEFINITIONS } from "./definitions.ts";
import { saveFormDraftSchema } from "./builderSchema.ts";
import { getFieldRuntimeState, validateFormAnswers } from "./evaluator.ts";
import { DEFAULT_SERVICE_DEFINITIONS } from "../serviceCentreHelpers.ts";
import { DEFAULT_SERVICE_CARD_CONFIGS } from "../serviceCardConfig.ts";

const TASK_5_SLUGS = [
  "wardrobes",
  "kitchen-cabinets",
  "office-furniture",
  "interior-packages",
  "damaged-delivery",
  "fault-diagnosis",
  "maintenance-agreements",
];

test("all 10 published form definitions pass Zod builder schema and have service + card presets", () => {
  const slugs = Object.keys(PUBLISHED_FORM_DEFINITIONS);
  assert.ok(slugs.length >= 10);

  for (const slug of TASK_5_SLUGS) {
    const form = PUBLISHED_FORM_DEFINITIONS[slug];
    assert.ok(form, `Missing form definition for ${slug}`);

    const parsed = saveFormDraftSchema.safeParse({
      title: form.title,
      divisionCode: form.divisionCode,
      estimatedResponseTime: form.estimatedResponseTime,
      estimatedDuration: form.estimatedDuration,
      workflowKey: form.workflowKey,
      notificationRecipients: form.notificationRecipients,
      stages: form.stages,
    });
    assert.equal(parsed.success, true, `Schema failed for ${slug}: ${JSON.stringify(parsed.error?.issues)}`);

    const svc = DEFAULT_SERVICE_DEFINITIONS.find((s) => s.slug === slug);
    assert.ok(svc, `Missing service definition for ${slug}`);
    assert.equal(svc.divisionCode, form.divisionCode);
    assert.equal(svc.hasDynamicForm, true);

    const card = DEFAULT_SERVICE_CARD_CONFIGS[slug];
    assert.ok(card, `Missing card preset for ${slug}`);
  }
});

test("wardrobes conditional rules toggle mirrorPosition and electricalReady correctly", () => {
  const form = PUBLISHED_FORM_DEFINITIONS.wardrobes;
  const serviceStage = form.stages.find((s) => s.key === "service_details")!;
  const projectStage = form.stages.find((s) => s.key === "project_details")!;
  const mirrorField = serviceStage.fields.find((f) => f.key === "mirrorPosition")!;
  const ledField = projectStage.fields.find((f) => f.key === "electricalReady")!;

  assert.equal(getFieldRuntimeState(mirrorField, { doorFinish: "matte_laminate" }).visible, false);
  assert.equal(getFieldRuntimeState(mirrorField, { doorFinish: "mirror" }).required, true);

  assert.equal(getFieldRuntimeState(ledField, { internalModules: ["drawers"] }).visible, false);
  assert.equal(getFieldRuntimeState(ledField, { internalModules: ["led_strip"] }).required, true);
});

test("interior-packages calculates total area across repeatable rooms", () => {
  const form = PUBLISHED_FORM_DEFINITIONS["interior-packages"];
  const projectStage = form.stages.find((s) => s.key === "project_details")!;
  const totalField = projectStage.fields.find((f) => f.key === "totalAreaSqFt")!;

  const state = getFieldRuntimeState(totalField, {
    rooms: [
      { roomName: "Living", dimensions: { length: "20", width: "15" } },
      { roomName: "Bedroom", dimensions: { length: "12", width: "10" } },
    ],
  });
  assert.equal(state.calculatedValue, "420 sq ft");
});

test("damaged-delivery enforces photo evidence and affected items on submission", () => {
  const form = PUBLISHED_FORM_DEFINITIONS["damaged-delivery"];
  const errs = validateFormAnswers(form, {
    orderReference: "PM-2026-1042",
    deliveryDate: "2026-12-29",
    issueCategory: "visible_damage",
    preferredOutcome: "replacement",
    affectedItems: [],
    contactName: "Test User",
    contactEmail: "test@example.com",
    contactPhone: "0771234567",
    siteAddress: "Colombo 07",
    consent: true,
  });
  assert.ok(errs.affectedItems);
  assert.ok(errs.evidencePhotos);
});

test("maintenance-agreements requires companyName only for non-residential plans", () => {
  const form = PUBLISHED_FORM_DEFINITIONS["maintenance-agreements"];
  const detailsStage = form.stages.find((s) => s.key === "service_details")!;
  const companyField = detailsStage.fields.find((f) => f.key === "companyName")!;

  assert.equal(getFieldRuntimeState(companyField, { planCategory: "residential" }).visible, false);
  assert.equal(getFieldRuntimeState(companyField, { planCategory: "office" }).required, true);
});
