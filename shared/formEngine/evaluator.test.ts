import test from "node:test";
import assert from "node:assert/strict";
import {
  computeCalculatedValue,
  evaluateConditionGroup,
  getFieldRuntimeState,
  validateFormAnswers,
} from "./evaluator.ts";
import {
  PANTRY_SOLUTIONS_FORM_V1,
  REPAIR_AND_PARTS_FORM_V1,
  SITE_MEASUREMENT_FORM_V1,
} from "./definitions.ts";

test("AND/OR condition groups evaluate accurately", () => {
  assert.equal(
    evaluateConditionGroup(
      {
        logic: "AND",
        rules: [
          { field: "floorLevel", operator: "not_equals", value: "ground" },
          { field: "hasElevator", operator: "equals", value: "no" },
        ],
      },
      { floorLevel: "2", hasElevator: "no" }
    ),
    true
  );

  assert.equal(
    evaluateConditionGroup(
      {
        logic: "AND",
        rules: [
          { field: "floorLevel", operator: "not_equals", value: "ground" },
          { field: "hasElevator", operator: "equals", value: "no" },
        ],
      },
      { floorLevel: "2", hasElevator: "yes" }
    ),
    false
  );

  assert.equal(
    evaluateConditionGroup(
      {
        logic: "OR",
        rules: [
          { field: "appliances", operator: "contains", value: "sink" },
          { field: "appliances", operator: "contains", value: "dishwasher" },
        ],
      },
      { appliances: ["dishwasher"] }
    ),
    true
  );
});

test("site-measurement repeatable rooms calculate total area and validate each room", () => {
  const totalField = SITE_MEASUREMENT_FORM_V1.stages[1].fields.find(
    (f) => f.key === "totalAreaSqFt"
  )!;
  const total = computeCalculatedValue(totalField, {
    rooms: [
      { roomName: "Living", roomType: "living", dimensions: { length: 12, width: 10 } },
      { roomName: "Kitchen", roomType: "kitchen", dimensions: { length: 8, width: 10 } },
    ],
  });
  assert.equal(total, "200 sq ft");

  const errors = validateFormAnswers(SITE_MEASUREMENT_FORM_V1, {
    propertyType: "apartment",
    floorLevel: "2",
    purpose: ["pantry"],
    rooms: [{ roomName: "", roomType: "kitchen", dimensions: { length: 0, width: 8 } }],
    surveyDate: "2027-01-15",
    surveyWindow: "morning",
    siteAddress: "12 Lake Rd",
    contactName: "Amavi",
    contactEmail: "amavi@example.com",
    contactPhone: "+94771234567",
    consent: true,
  });

  assert.ok(errors.hasElevator, "hasElevator should be required above ground floor");
  assert.ok(errors["rooms[0].roomName"], "nested roomName should be required");
  assert.ok(errors["rooms[0].dimensions"], "nested dimensions should require length & width");
});

test("pantry-solutions reveals plumbing & electrical only when relevant appliances chosen", () => {
  const plumbing = PANTRY_SOLUTIONS_FORM_V1.stages[1].fields.find(
    (f) => f.key === "plumbingNeeds"
  )!;
  const electrical = PANTRY_SOLUTIONS_FORM_V1.stages[1].fields.find(
    (f) => f.key === "electricalNeeds"
  )!;

  assert.equal(getFieldRuntimeState(plumbing, { appliances: [] }).visible, false);
  assert.equal(getFieldRuntimeState(electrical, { appliances: ["sink"] }).visible, false);
  assert.equal(getFieldRuntimeState(plumbing, { appliances: ["sink"] }).required, true);
  assert.equal(getFieldRuntimeState(electrical, { appliances: ["oven"] }).required, true);
});

test("repair-and-parts requires warranty reference only when under warranty", () => {
  const warrantyRef = REPAIR_AND_PARTS_FORM_V1.stages[1].fields.find(
    (f) => f.key === "warrantyReference"
  )!;
  assert.equal(getFieldRuntimeState(warrantyRef, { warrantyStatus: "out_of_warranty" }).visible, false);
  assert.equal(getFieldRuntimeState(warrantyRef, { warrantyStatus: "under_warranty" }).required, true);
});
