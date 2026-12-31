import test from "node:test";
import assert from "node:assert/strict";
import {
  createRequestMessageRecord,
  listMessageInboxThreads,
  listRequestMessagesRecord,
  publishFormVersionRecord,
  resolveLivePublishedForm,
  restoreFormVersionToDraft,
  saveFormDraftRecord,
} from "../db/formAndMessageRepositories.ts";
import {
  postRequestMessageSchema,
  saveFormDraftSchema,
} from "../../shared/formEngine/builderSchema.ts";
import { DEFAULT_SERVICE_DEFINITIONS } from "../../shared/serviceCentreHelpers.ts";

const sampleService = DEFAULT_SERVICE_DEFINITIONS.find((s) => s.slug === "pantry-solutions") || DEFAULT_SERVICE_DEFINITIONS[0];

test("saveFormDraftSchema rejects invalid field keys and allows valid conditional rules", () => {
  const bad = saveFormDraftSchema.safeParse({
    title: "Test Form",
    divisionCode: "E",
    stages: [
      {
        key: "service_details",
        title: "Details",
        fields: [{ key: "bad-key<script>", type: "text", label: "Oops" }],
      },
    ],
  });
  assert.equal(bad.success, false);

  const ok = saveFormDraftSchema.safeParse({
    title: "Test Form",
    divisionCode: "E",
    stages: [
      {
        key: "service_details",
        title: "Details",
        fields: [
          {
            key: "roomType",
            type: "select",
            label: "Room type",
            options: [{ value: "kitchen", label: "Kitchen" }],
          },
          {
            key: "plumbingNote",
            type: "text",
            label: "Plumbing note",
            showWhen: {
              logic: "AND",
              rules: [{ field: "roomType", operator: "equals", value: "kitchen" }],
            },
          },
        ],
      },
    ],
  });
  assert.equal(ok.success, true);
});

test("form draft, publish, archive, and restore to draft preserve immutable history", async () => {
  const draft1 = await saveFormDraftRecord(
    sampleService,
    {
      title: "Pantry Solutions Custom v2",
      divisionCode: "E",
      estimatedResponseTime: "12 hours",
      workflowKey: "pantry_v2",
      notificationRecipients: ["kitchens@perrymatilda"],
      stages: [
        {
          key: "service_details",
          title: "Brief",
          fields: [{ key: "layout", type: "text", label: "Layout", required: true }],
        },
        { key: "review", title: "Review", fields: [] },
      ],
    },
    "admin@test.local"
  );
  assert.equal(draft1.status, "DRAFT");

  const pub1 = await publishFormVersionRecord(sampleService, "admin@test.local");
  assert.equal(pub1.status, "PUBLISHED");

  const liveAfterPub1 = await resolveLivePublishedForm(sampleService.slug, sampleService);
  assert.equal(liveAfterPub1?.title, "Pantry Solutions Custom v2");

  // Publish another version — previous version becomes archived, restore clones back to draft
  await publishFormVersionRecord(sampleService, "admin@test.local", {
    title: "Pantry Solutions Custom v3",
    divisionCode: "E",
    estimatedResponseTime: "6 hours",
    workflowKey: "pantry_v3",
    notificationRecipients: [],
    stages: [
      {
        key: "service_details",
        title: "Brief",
        fields: [{ key: "layout", type: "text", label: "Layout", required: true }],
      },
      { key: "review", title: "Review", fields: [] },
    ],
  });

  const liveAfterPub2 = await resolveLivePublishedForm(sampleService.slug, sampleService);
  assert.equal(liveAfterPub2?.title, "Pantry Solutions Custom v3");

  const restored = await restoreFormVersionToDraft(sampleService, pub1.id, "admin@test.local");
  assert.ok(restored);
  assert.equal(restored?.status, "DRAFT");
  assert.equal(restored?.definition.title, "Pantry Solutions Custom v2");
});

test("request messages strictly separate internal staff notes from customer-visible messages", () => {
  const reqId = 999123;
  createRequestMessageRecord({
    requestId: reqId,
    referenceCode: "SRQ-MSG-TEST",
    visibility: "CUSTOMER",
    senderRole: "STAFF",
    senderName: "Service Team",
    senderEmail: "team@test.local",
    body: "We received your drawings.",
  });
  createRequestMessageRecord({
    requestId: reqId,
    referenceCode: "SRQ-MSG-TEST",
    visibility: "INTERNAL",
    senderRole: "STAFF",
    senderName: "Lead Estimator",
    senderEmail: "lead@test.local",
    body: "Check supplier margin before quoting.",
  });

  const customerView = listRequestMessagesRecord(reqId, { includeInternal: false });
  assert.equal(customerView.length, 1);
  assert.equal(customerView[0].body, "We received your drawings.");

  const staffView = listRequestMessagesRecord(reqId, { includeInternal: true });
  assert.equal(staffView.length, 2);

  const inbox = listMessageInboxThreads([
    {
      id: reqId,
      referenceCode: "SRQ-MSG-TEST",
      serviceTitle: "Pantry Solutions",
      contactName: "Test Buyer",
      contactEmail: "buyer@test.local",
      status: "UNDER_REVIEW",
      updatedAt: new Date().toISOString(),
    },
  ]);
  assert.equal(inbox[0].messageCount, 1);
  assert.equal(inbox[0].internalNoteCount, 1);

  assert.equal(postRequestMessageSchema.safeParse({ body: "" }).success, false);
});
