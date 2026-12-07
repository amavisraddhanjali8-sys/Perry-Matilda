import test from "node:test";
import assert from "node:assert/strict";
import {
  MASTER_EMAIL_TEMPLATES,
  EMAIL_CATEGORIES,
  DEPARTMENT_SIGNATURES,
  DEFAULT_AUTOMATION_RULES,
  EmailComponents,
  renderMasterHtmlEmail,
} from "./ecommerceEmailMasterRegister.ts";

test("Master Email Register contains exactly 245 core email templates (EM-001 through EM-245)", () => {
  assert.equal(MASTER_EMAIL_TEMPLATES.length, 245, "Must contain all 245 templates");

  const ids = new Set<string>();
  for (let i = 1; i <= 245; i++) {
    const expectedId = `EM-${String(i).padStart(3, "0")}`;
    const tpl = MASTER_EMAIL_TEMPLATES.find((t) => t.id === expectedId);
    assert.ok(tpl, `Template ${expectedId} must exist in the register`);
    assert.equal(tpl.id, expectedId);
    assert.ok(tpl.name && tpl.name.length > 0, `${expectedId} must have a name`);
    assert.ok(tpl.subject && tpl.subject.length > 0, `${expectedId} must have a subject`);
    assert.ok(tpl.preheader && tpl.preheader.length > 0, `${expectedId} must have a preheader`);
    assert.ok(tpl.bodyHtml && tpl.bodyHtml.length > 0, `${expectedId} must have body HTML`);
    assert.ok(tpl.ctaText && tpl.ctaText.length > 0, `${expectedId} must have CTA text`);
    assert.ok(tpl.ctaUrl && tpl.ctaUrl.length > 0, `${expectedId} must have a CTA URL`);
    assert.ok(DEPARTMENT_SIGNATURES[tpl.departmentKey], `${expectedId} must map to a valid department signature`);
    ids.add(tpl.id);
  }
  assert.equal(ids.size, 245, "All 245 template IDs must be unique");
});

test("Categories A through N are all accounted for and mapped properly", () => {
  assert.equal(EMAIL_CATEGORIES.length, 14, "There must be 14 distinct categories A through N");
  const expectedCodes = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L", "M", "N"];
  assert.deepEqual(
    EMAIL_CATEGORIES.map((c) => c.code),
    expectedCodes
  );

  for (const code of expectedCodes) {
    const templatesInCat = MASTER_EMAIL_TEMPLATES.filter((t) => t.category === code);
    assert.ok(templatesInCat.length > 0, `Category ${code} must contain registered templates`);
  }
});

test("Master Responsive HTML Email Renderer injects tokens and produces responsive email HTML", () => {
  const tpl = MASTER_EMAIL_TEMPLATES.find((t) => t.id === "EM-027")!;
  assert.ok(tpl);

  const rendered = renderMasterHtmlEmail(tpl, {
    customer_first_name: "Tharindu",
    order_number: "ORD-94102",
    order_date: "07/12/2026",
    payment_method: "Bank Transfer",
    delivery_address: "Colombo, Sri Lanka",
    estimated_delivery: "Thursday, 12th Dec",
  });

  assert.ok(rendered.subject.includes("ORD-94102"));
  assert.ok(rendered.html.includes("<!DOCTYPE html>"));
  assert.ok(rendered.html.includes("Tharindu"));
  assert.ok(rendered.html.includes("ORD-94102"));
  assert.ok(rendered.html.includes("max-width:600px"));
  assert.ok(rendered.html.includes("Innovista Fabriconix"));
  assert.ok(rendered.text.includes("Dear Tharindu"));
});

test("EmailComponents library generates table-based responsive email UI structures", () => {
  const orderSummary = EmailComponents.orderSummaryTable([
    { name: "Aluminium Sliding Door Series 90", qty: 2, price: "LKR 120,000", subtotal: "LKR 240,000" },
  ]);
  assert.ok(orderSummary.includes("Aluminium Sliding Door Series 90"));
  assert.ok(orderSummary.includes("LKR 240,000"));

  const voucher = EmailComponents.discountVoucherCard("SAVE20", "20%", "31 Dec 2026", "LKR 50,000");
  assert.ok(voucher.includes("SAVE20"));
  assert.ok(voucher.includes("20% OFF"));

  const timeline = EmailComponents.shippingTimeline(3);
  assert.ok(timeline.includes("Dispatched"));
  assert.ok(timeline.includes("✓"));
});

test("Default automation rules cover cart reminders, warranty expiry, and security thresholds", () => {
  assert.ok(DEFAULT_AUTOMATION_RULES.length >= 15);
  const cartReminder1 = DEFAULT_AUTOMATION_RULES.find((r) => r.templateId === "EM-017");
  assert.ok(cartReminder1);
  assert.equal(cartReminder1.thresholdValue, 1);
  assert.equal(cartReminder1.thresholdUnit, "HOURS");
});
