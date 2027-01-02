import test from "node:test";
import assert from "node:assert/strict";
import {
  buildServiceCalendarIcs,
  buildServiceChecklistItems,
  buildServiceGmailSummary,
  buildServiceGoogleCalendarPayload,
  extractUniqueCategories,
  filterAndSortServices,
  inferServiceRequirementTags,
  parseEstimatedDurationMinutes,
} from "./serviceDiscoveryHelpers.ts";
import type { ServiceDefinitionRecord } from "./serviceCentreHelpers.ts";

const SAMPLE_SERVICES: ServiceDefinitionRecord[] = [
  {
    id: 1,
    slug: "space-layout-consultation",
    title: "Space Layout Consultation",
    category: "DESIGN",
    divisionCode: "DESIGN_ADVISORY",
    summary: "Plan room dimensions, seating flow, and lighting balance.",
    estimatedDurationLabel: "45 min",
    requiresSiteVisit: false,
    supportsEstimate: true,
    isActive: true,
    fields: [],
  },
  {
    id: 2,
    slug: "site-measurement",
    title: "On-Site Laser Measurement",
    category: "MEASUREMENT",
    divisionCode: "TECHNICAL_SITE",
    summary: "Precision architectural survey for bespoke joinery and sofas.",
    estimatedDurationLabel: "2 hours",
    requiresSiteVisit: true,
    supportsEstimate: false,
    isActive: true,
    fields: [],
  },
  {
    id: 3,
    slug: "furniture-repair-care",
    title: "Furniture Repair & Leather Care",
    category: "CARE",
    divisionCode: "AFTERSALES_CARE",
    summary: "Hardware tune-up, wood restoration, and upholstery conditioning.",
    estimatedDurationLabel: "1 hour",
    requiresSiteVisit: true,
    supportsEstimate: true,
    isActive: true,
    fields: [],
  },
];

test("inferServiceRequirementTags and parseEstimatedDurationMinutes classify services accurately", () => {
  const layoutTags = inferServiceRequirementTags(SAMPLE_SERVICES[0]).map((t) => t.id);
  assert.ok(layoutTags.includes("QUICK_REMOTE"));
  assert.ok(layoutTags.includes("CUSTOM_BUILD"));

  const siteTags = inferServiceRequirementTags(SAMPLE_SERVICES[1]).map((t) => t.id);
  assert.ok(siteTags.includes("SITE_VISIT"));

  assert.equal(parseEstimatedDurationMinutes("45 min"), 45);
  assert.equal(parseEstimatedDurationMinutes("2 hours"), 120);
  assert.equal(parseEstimatedDurationMinutes("2 days"), 2880);
});

test("filterAndSortServices filters by category, requirement type, query and sorts cleanly", () => {
  const cats = extractUniqueCategories(SAMPLE_SERVICES);
  assert.equal(cats.length, 3);

  const siteOnly = filterAndSortServices(SAMPLE_SERVICES, {
    requirementType: "SITE_VISIT",
    sortBy: "SHORTEST",
  });
  assert.deepEqual(
    siteOnly.map((s) => s.slug),
    ["furniture-repair-care", "site-measurement"]
  );

  const designOnly = filterAndSortServices(SAMPLE_SERVICES, {
    category: "DESIGN",
  });
  assert.deepEqual(
    designOnly.map((s) => s.slug),
    ["space-layout-consultation"]
  );

  const alpha = filterAndSortServices(SAMPLE_SERVICES, { sortBy: "TITLE_ASC" });
  assert.deepEqual(
    alpha.map((s) => s.slug),
    ["furniture-repair-care", "site-measurement", "space-layout-consultation"]
  );
});

test("Calendar payload, ICS export, and Gmail summary include checklist and valid RFC fields", () => {
  const checklist = buildServiceChecklistItems({
    serviceTitle: "Space Layout Consultation",
    category: "DESIGN",
    requiresSiteVisit: false,
    referenceCode: "SRQ-2026-009",
    location: "Colombo 05",
    answers: { roomType: "Living Room", budgetTier: "Premium" },
  });
  assert.ok(checklist.length >= 4);

  const cal = buildServiceGoogleCalendarPayload({
    serviceTitle: "Space Layout Consultation",
    category: "DESIGN",
    referenceCode: "SRQ-2026-009",
    date: "2026-12-31",
    slotTime: "10:30",
    durationMinutes: 60,
    customerName: "Amaya Perera",
    customerEmail: "amaya@example.com",
    location: "Colombo 05",
    checklist,
  });
  assert.equal(cal.start.dateTime, "2026-12-31T10:30:00+05:30");
  assert.equal(cal.end.dateTime, "2026-12-31T11:30:00+05:30");
  assert.ok(cal.description.includes("Preparation Checklist:"));

  const ics = buildServiceCalendarIcs({
    serviceTitle: "Space Layout Consultation",
    referenceCode: "SRQ-2026-009",
    date: "2026-12-31",
    slotTime: "10:30",
    checklist,
  });
  assert.ok(ics.includes("BEGIN:VCALENDAR"));
  assert.ok(ics.includes("BEGIN:VEVENT"));
  assert.ok(ics.includes("DTSTART;TZID=Asia/Colombo:20261231T103000"));

  const mail = buildServiceGmailSummary({
    serviceTitle: "Space Layout Consultation",
    referenceCode: "SRQ-2026-009",
    date: "2026-12-31",
    slotTime: "10:30",
    customerName: "Amaya Perera",
    checklist,
  });
  assert.ok(mail.subject.includes("SRQ-2026-009"));
  assert.ok(mail.bodyText.includes("Preparation & Requirements Checklist:"));
});
