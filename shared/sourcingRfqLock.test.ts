import test from "node:test";
import assert from "node:assert/strict";
import {
  canSupplierEditSourcingRequest,
  countSourcingAttachmentItems,
  createSourcingRequestSchema,
  extractSourcingRichPayload,
  mergeSourcingRichDetails,
  updateSourcingRequestSchema,
  type CustomRequirementRfqItem,
  type LinkedProductRfqItem,
  type RequestedServiceRfqItem,
} from "./adviceSourcingHelpers";
import {
  createSourcingRequestRecord,
  getSourcingRequestInternal,
  markSourcingRequestViewedByAdmin,
  updateSourcingRequestRecord,
} from "../backend/db/adviceSourcingRepositories";

const SAMPLE_PRODUCT: LinkedProductRfqItem = {
  productId: "prod-lounge-01",
  sku: "SOFA-TEAL-01",
  name: "Teal Modular Lobby Sofa",
  category: "Sofas",
  image: "/uploads/sofa-teal.jpg",
  unitPriceDisplay: "USD 1,450",
  quantity: 4,
  notes: "Flame-retardant commercial fabric",
};

const SAMPLE_SERVICE: RequestedServiceRfqItem = {
  serviceId: "svc-install-01",
  slug: "delivery-installation",
  title: "White-Glove Delivery & Site Installation",
  category: "DELIVERY",
  image: "/uploads/service-install.jpg",
  quantity: 1,
  preferredDate: "2027-02-15",
  notes: "Weekend access via freight elevator",
};

const SAMPLE_CUSTOM: CustomRequirementRfqItem = {
  id: "cust-1",
  title: "Bespoke Fluted Teak Reception Desk",
  specification: "3200 x 850 x 1050 mm, brass plinth, concealed cable tray",
  quantity: 2,
  unit: "pcs",
  targetPriceUsd: 2800,
  imageUrl: "/uploads/custom-desk.jpg",
  notes: "Match existing walnut veneer samples",
};

test("createSourcingRequestSchema accepts linked products, requested services, and custom requirements with safe images", () => {
  const parsed = createSourcingRequestSchema.safeParse({
    requestType: "TRADE_BULK_RFQ",
    status: "DRAFT",
    title: "Boutique Hotel Lobby Package",
    contactName: "Nimal Perera",
    contactEmail: "nimal@lankasupply.lk",
    linkedProducts: [SAMPLE_PRODUCT],
    requestedServices: [SAMPLE_SERVICE],
    customRequirements: [SAMPLE_CUSTOM],
  });
  assert.equal(parsed.success, true);
  if (parsed.success) {
    assert.equal(parsed.data.linkedProducts.length, 1);
    assert.equal(parsed.data.requestedServices.length, 1);
    assert.equal(parsed.data.customRequirements.length, 1);
    assert.equal(parsed.data.status, "DRAFT");
  }
});

test("schemas reject unsafe javascript: or data: URLs in product, service, and custom images", () => {
  const badCustom = createSourcingRequestSchema.safeParse({
    requestType: "BOQ_REQUEST",
    title: "Unsafe Image Test",
    contactName: "Nimal",
    contactEmail: "nimal@lankasupply.lk",
    customRequirements: [{ ...SAMPLE_CUSTOM, imageUrl: "javascript:alert(1)" }],
  });
  assert.equal(badCustom.success, false);

  const badProductPatch = updateSourcingRequestSchema.safeParse({
    linkedProducts: [{ ...SAMPLE_PRODUCT, image: "data:text/html,<script>alert(1)</script>" }],
  });
  assert.equal(badProductPatch.success, false);

  const badServicePatch = updateSourcingRequestSchema.safeParse({
    requestedServices: [{ ...SAMPLE_SERVICE, image: "vbscript:msgbox(1)" }],
  });
  assert.equal(badServicePatch.success, false);
});

test("mergeSourcingRichDetails strips spoofed admin lock fields and preserves existing server lock", () => {
  const spoofedCreate = mergeSourcingRichDetails(null, {
    linkedProducts: [SAMPLE_PRODUCT],
    extraDetails: {
      adminViewedAt: "2020-01-01T00:00:00.000Z",
      editLocked: true,
      notes: "Client note",
    },
  });
  const richCreate = extractSourcingRichPayload(spoofedCreate);
  assert.equal(richCreate.adminViewedAt, null);
  assert.equal(richCreate.editLocked, false);
  assert.equal(richCreate.linkedProducts.length, 1);

  const lockedBase = {
    adminViewedAt: "2026-12-31T10:00:00.000Z",
    adminViewedByEmail: "admin@perrymatilda.com",
    adminViewedByRole: "admin",
    editLocked: true,
  };
  const attemptUnlock = mergeSourcingRichDetails(lockedBase, {
    extraDetails: { adminViewedAt: null, editLocked: false },
  });
  const richLocked = extractSourcingRichPayload(attemptUnlock);
  assert.equal(richLocked.adminViewedAt, "2026-12-31T10:00:00.000Z");
  assert.equal(richLocked.editLocked, true);
});

test("canSupplierEditSourcingRequest allows draft/submitted before admin view and blocks once viewed or quoted", () => {
  assert.equal(
    canSupplierEditSourcingRequest({ status: "DRAFT", adminViewedAt: null, editLocked: false }).allowed,
    true
  );
  assert.equal(
    canSupplierEditSourcingRequest({ status: "SUBMITTED", adminViewedAt: null, editLocked: false }).allowed,
    true
  );
  const lockedByView = canSupplierEditSourcingRequest({
    status: "SUBMITTED",
    adminViewedAt: "2026-12-31T12:00:00.000Z",
    editLocked: true,
  });
  assert.equal(lockedByView.allowed, false);
  assert.match(lockedByView.reason, /viewed by an authorized administrator/i);

  const lockedByStatus = canSupplierEditSourcingRequest({
    status: "QUOTE_ISSUED",
    adminViewedAt: null,
    editLocked: false,
  });
  assert.equal(lockedByStatus.allowed, false);
});

test("full RFQ lifecycle: create draft -> edit -> submit -> re-edit -> admin view locks permanently", async () => {
  const { record: draft } = await createSourcingRequestRecord({
    requestType: "TRADE_BULK_RFQ",
    userId: 77,
    companyId: null,
    supplierId: null,
    status: "DRAFT",
    title: "Coastal Resort Furniture & Services RFQ",
    contactName: "Kavinda Silva",
    contactEmail: "kavinda@coastaltrade.lk",
    contactPhone: "+94771234567",
    projectSite: "Galle Fort",
    requiredByDate: "2027-03-01",
    currency: "USD",
    boqItems: [],
    linkedProducts: [SAMPLE_PRODUCT],
    requestedServices: [SAMPLE_SERVICE],
    customRequirements: [SAMPLE_CUSTOM],
    details: { notes: "Initial draft" },
  });

  assert.equal(draft.status, "DRAFT");
  assert.equal(draft.editLocked, false);
  assert.equal(draft.adminViewedAt, null);
  assert.equal(countSourcingAttachmentItems(draft).total, 3);
  assert.equal(canSupplierEditSourcingRequest(draft).allowed, true);

  // Edit draft before submitting, then submit
  const submitted = await updateSourcingRequestRecord(draft.referenceCode, {
    title: "Coastal Resort Furniture & Services RFQ (v2)",
    status: "SUBMITTED",
    linkedProducts: [{ ...SAMPLE_PRODUCT, quantity: 8 }],
    requestedServices: [SAMPLE_SERVICE],
    customRequirements: [SAMPLE_CUSTOM],
    notes: "Ready for review",
  });
  assert.ok(submitted);
  assert.equal(submitted.status, "SUBMITTED");
  assert.equal(submitted.linkedProducts[0]?.quantity, 8);
  assert.equal(canSupplierEditSourcingRequest(submitted).allowed, true);

  // Re-edit AFTER submitting while still unviewed by admin
  const reEdited = await updateSourcingRequestRecord(draft.referenceCode, {
    linkedProducts: [{ ...SAMPLE_PRODUCT, quantity: 10 }],
    customRequirements: [
      SAMPLE_CUSTOM,
      { ...SAMPLE_CUSTOM, id: "cust-2", title: "Custom Brass Pendant Light", quantity: 6 },
    ],
  });
  assert.ok(reEdited);
  assert.equal(reEdited.linkedProducts[0]?.quantity, 10);
  assert.equal(reEdited.customRequirements.length, 2);
  assert.equal(reEdited.editLocked, false);

  // Authorized admin views the RFQ -> permanently locks supplier editing
  const firstView = await markSourcingRequestViewedByAdmin(draft.referenceCode, {
    email: "emp-001@innovistafabriconix.lk",
    role: "admin",
  });
  assert.equal(firstView.newlyLocked, true);
  assert.ok(firstView.record);
  assert.equal(firstView.record.editLocked, true);
  assert.ok(firstView.record.adminViewedAt);
  assert.equal(firstView.record.adminViewedByEmail, "emp-001@innovistafabriconix.lk");

  // Second admin view is idempotent and preserves first reviewer
  const secondView = await markSourcingRequestViewedByAdmin(draft.referenceCode, {
    email: "staff-002@innovistafabriconix.lk",
    role: "staff",
  });
  assert.equal(secondView.newlyLocked, false);
  assert.equal(secondView.record?.adminViewedByEmail, "emp-001@innovistafabriconix.lk");
  assert.equal(secondView.record?.adminViewedAt, firstView.record.adminViewedAt);

  // Supplier edit check now strictly denies edits
  const reloaded = await getSourcingRequestInternal(draft.referenceCode);
  assert.ok(reloaded);
  assert.equal(canSupplierEditSourcingRequest(reloaded, false).allowed, false);
});
