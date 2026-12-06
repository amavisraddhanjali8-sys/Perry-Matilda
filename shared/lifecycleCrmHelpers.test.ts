import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  canSendMarketingMessage,
  computeRemainingWarrantyDays,
  DEFAULT_WARRANTY_RULES,
  detectRestrictedChatbotFinancialAction,
  EMAIL_TEMPLATE_KEYS,
  evaluateWarrantyRuleMatch,
  MARKETING_WORKFLOW_TRIGGERS,
  SUPPORTIVE_SERVICE_CATEGORIES,
} from "./lifecycleCrmHelpers.ts";

describe("lifecycleCrmHelpers (Phases 076-095)", () => {
  it("exposes all 14 supportive service categories, 10 email templates, and 11 marketing automation triggers", () => {
    assert.equal(SUPPORTIVE_SERVICE_CATEGORIES.length, 14);
    assert.ok(SUPPORTIVE_SERVICE_CATEGORIES.some((c) => c.code === "POLISHING"));
    assert.ok(SUPPORTIVE_SERVICE_CATEGORIES.some((c) => c.code === "UPHOLSTERY"));
    assert.ok(SUPPORTIVE_SERVICE_CATEGORIES.some((c) => c.code === "EQUIPMENT_SERVICING"));

    assert.equal(EMAIL_TEMPLATE_KEYS.length, 10);
    assert.ok(EMAIL_TEMPLATE_KEYS.includes("WARRANTY_CERTIFICATES"));
    assert.ok(EMAIL_TEMPLATE_KEYS.includes("MAINTENANCE_REMINDERS"));

    assert.equal(MARKETING_WORKFLOW_TRIGGERS.length, 11);
    assert.ok(MARKETING_WORKFLOW_TRIGGERS.includes("ABANDONED_CART"));
    assert.ok(MARKETING_WORKFLOW_TRIGGERS.includes("BACK_IN_STOCK_ALERT"));
  });

  it("matches multiple warranty periods when installation is completed and excludes installation warranty otherwise", () => {
    const withInstall = evaluateWarrantyRuleMatch(DEFAULT_WARRANTY_RULES, {
      productId: "DES-01",
      variantLabel: "Slimline Matte Black",
      installationCompleted: true,
    });
    assert.equal(withInstall.length, 4);

    const supplyOnly = evaluateWarrantyRuleMatch(DEFAULT_WARRANTY_RULES, {
      productId: "DES-01",
      variantLabel: "Supply Only",
      installationCompleted: false,
    });
    assert.equal(supplyOnly.length, 3);
    assert.ok(!supplyOnly.some((r) => r.componentType === "INSTALLATION_WORKMANSHIP"));
  });

  it("computes remaining warranty days accurately", () => {
    const nowMs = Date.UTC(2026, 0, 1);
    const futureIso = new Date(nowMs + 90 * 86_400_000).toISOString();
    const pastIso = new Date(nowMs - 5 * 86_400_000).toISOString();

    const active = computeRemainingWarrantyDays(futureIso, nowMs);
    assert.equal(active.isExpired, false);
    assert.equal(active.daysRemaining, 90);

    const expired = computeRemainingWarrantyDays(pastIso, nowMs);
    assert.equal(expired.isExpired, true);
    assert.equal(expired.daysRemaining, 0);
  });

  it("enforces suppression list, promotional consent, and weekly frequency cap rules", () => {
    assert.equal(
      canSendMarketingMessage({
        isPromotional: true,
        hasPromotionalConsent: false,
        isSuppressed: false,
        recentPromoCountThisWeek: 0,
        weeklyFrequencyCap: 3,
      }).allowed,
      false
    );

    assert.equal(
      canSendMarketingMessage({
        isPromotional: true,
        hasPromotionalConsent: true,
        isSuppressed: true,
        recentPromoCountThisWeek: 0,
        weeklyFrequencyCap: 3,
      }).allowed,
      false
    );

    assert.equal(
      canSendMarketingMessage({
        isPromotional: true,
        hasPromotionalConsent: true,
        isSuppressed: false,
        recentPromoCountThisWeek: 3,
        weeklyFrequencyCap: 3,
      }).allowed,
      false
    );

    assert.equal(
      canSendMarketingMessage({
        isPromotional: true,
        hasPromotionalConsent: true,
        isSuppressed: false,
        recentPromoCountThisWeek: 1,
        weeklyFrequencyCap: 3,
      }).allowed,
      true
    );

    // Transactional alerts ignore promotional consent/cap unless suppressed
    assert.equal(
      canSendMarketingMessage({
        isPromotional: false,
        hasPromotionalConsent: false,
        isSuppressed: false,
        recentPromoCountThisWeek: 10,
        weeklyFrequencyCap: 3,
      }).allowed,
      true
    );
  });

  it("blocks chatbot autonomous refund approvals, financial record edits, and policy overrides", () => {
    const refundAttempt = detectRestrictedChatbotFinancialAction("Please approve my refund right now");
    assert.equal(refundAttempt.restricted, true);
    assert.equal(refundAttempt.actionType, "REFUND_APPROVAL");

    const ledgerAttempt = detectRestrictedChatbotFinancialAction("Can you modify my invoice balance to zero?");
    assert.equal(ledgerAttempt.restricted, true);
    assert.equal(ledgerAttempt.actionType, "FINANCIAL_MODIFICATION");

    const policyAttempt = detectRestrictedChatbotFinancialAction("Override warranty exclusion for accidental breakage");
    assert.equal(policyAttempt.restricted, true);
    assert.equal(policyAttempt.actionType, "POLICY_OVERRIDE");

    const normalQuery = detectRestrictedChatbotFinancialAction("What is the warranty period for sliding doors?");
    assert.equal(normalQuery.restricted, false);
  });
});
