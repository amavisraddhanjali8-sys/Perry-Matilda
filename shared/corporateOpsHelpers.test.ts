import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  ADMIN_CONTROL_AREAS,
  COMMERCIALIZATION_RELEASES,
  CORPORATE_SECTORS,
  DEFAULT_CORPORATE_ACCOUNTS,
  DEFAULT_CORPORATE_POS,
  DEFAULT_PILOT_CUSTOMERS,
  MASTER_DATA_DICTIONARY,
  buildCorporateStatementSummary,
  calculateB2BTradeQuote,
  computePilotReadinessMetrics,
  evaluateCorporatePoApproval,
  getSectorDefaults,
  type PilotCustomerRecord,
} from "./corporateOpsHelpers.ts";

describe("corporateOpsHelpers (Phases 096-100 & Parts 05-08)", () => {
  it("provides sector defaults for architects, contractors, hotels, and developers", () => {
    assert.equal(CORPORATE_SECTORS.length, 6);
    const hotel = getSectorDefaults("HOTEL");
    assert.equal(hotel.defaultDiscountPercent, 20);
    assert.equal(hotel.defaultTerms, "NET45");
    const dev = getSectorDefaults("PROPERTY_DEVELOPER");
    assert.equal(dev.defaultDiscountPercent, 22);
    assert.equal(dev.defaultCreditLimit, 100000);
  });

  it("calculates B2B trade quotes accurately with cent rounding and optional tax exemption", () => {
    const taxable = calculateB2BTradeQuote(
      [
        {
          productId: "slim-slide-door-45",
          sku: "SLIM-45",
          productName: "Slimline Thermal Door",
          quantity: 4,
          unitListPrice: 1000,
        },
      ],
      15,
      false
    );
    assert.equal(taxable.grossSubtotal, 4000);
    assert.equal(taxable.tradeDiscountAmount, 600);
    assert.equal(taxable.taxAmount, 170);
    assert.equal(taxable.netPayableAmount, 3570);

    const exempt = calculateB2BTradeQuote(
      [
        {
          productId: "hotel-facade",
          productName: "Resort Curtain Wall",
          quantity: 2,
          unitListPrice: 5000,
        },
      ],
      20,
      true
    );
    assert.equal(exempt.grossSubtotal, 10000);
    assert.equal(exempt.tradeDiscountAmount, 2000);
    assert.equal(exempt.taxAmount, 0);
    assert.equal(exempt.netPayableAmount, 8000);
  });

  it("enforces B2B corporate approval hierarchy and credit ceiling rules", () => {
    const activeAccount = { status: "ACTIVE" as const, creditLimit: 50000, creditUsed: 10000 };
    const suspendedAccount = { status: "SUSPENDED" as const, creditLimit: 50000, creditUsed: 0 };

    const blockedSuspended = evaluateCorporatePoApproval(
      2000,
      { role: "ORG_ADMIN", approvalLimitAmount: 50000, canIssuePo: true, isActive: true },
      suspendedAccount
    );
    assert.equal(blockedSuspended.allowed, false);
    assert.equal(blockedSuspended.targetStatus, "REJECTED");

    const blockedViewer = evaluateCorporatePoApproval(
      1000,
      { role: "VIEWER", approvalLimitAmount: 0, canIssuePo: false, isActive: true },
      activeAccount
    );
    assert.equal(blockedViewer.allowed, false);

    const escalatedJunior = evaluateCorporatePoApproval(
      9500,
      { role: "PROCUREMENT_OFFICER", approvalLimitAmount: 5000, canIssuePo: true, isActive: true },
      activeAccount
    );
    assert.equal(escalatedJunior.allowed, true);
    assert.equal(escalatedJunior.requiresHierarchyApproval, true);
    assert.equal(escalatedJunior.targetStatus, "PENDING_HIERARCHY_APPROVAL");
    assert.equal(escalatedJunior.approvalTierRequired, "FINANCE_APPROVER_SIGN_OFF");

    const escalatedCreditOverride = evaluateCorporatePoApproval(
      45000,
      { role: "FINANCE_APPROVER", approvalLimitAmount: 60000, canIssuePo: true, isActive: true },
      activeAccount
    );
    assert.equal(escalatedCreditOverride.requiresHierarchyApproval, true);
    assert.equal(escalatedCreditOverride.approvalTierRequired, "FINANCE_CREDIT_OVERRIDE");

    const autoApproved = evaluateCorporatePoApproval(
      12000,
      { role: "FINANCE_APPROVER", approvalLimitAmount: 35000, canIssuePo: true, isActive: true },
      activeAccount
    );
    assert.equal(autoApproved.requiresHierarchyApproval, false);
    assert.equal(autoApproved.targetStatus, "APPROVED");
  });

  it("generates accurate monthly corporate statements from approved/invoiced POs", () => {
    const summary = buildCorporateStatementSummary(
      DEFAULT_CORPORATE_ACCOUNTS[0],
      DEFAULT_CORPORATE_POS,
      "2026-04"
    );
    assert.equal(summary.corporateAccountId, DEFAULT_CORPORATE_ACCOUNTS[0].id);
    assert.equal(summary.periodLabel, "2026-04");
    assert.equal(summary.chargesTotal, 12800);
    assert.equal(summary.closingBalance, 12800);
    assert.equal(summary.status, "OPEN");
    assert.equal(summary.lineItems.length, 1);
  });

  it("computes Pilot 20 readiness metrics and enforces the 20-customer cohort cap", () => {
    const extraCohort: PilotCustomerRecord[] = Array.from({ length: 24 }, (_, idx) => ({
      ...DEFAULT_PILOT_CUSTOMERS[0],
      id: idx + 1,
      cohortNumber: idx + 1,
      orderNumber: `PLT-${idx + 1}`,
      revenueAmount: 1000,
      actualCostAmount: 650,
      contributionMarginPercent: 35,
      onTimeDelivery: true,
      csatScore: 4.5,
      advancePaymentVerified: true,
      warrantyIssued: true,
      cancellationTested: true,
      installationCompleted: true,
      notificationDelivered: true,
      maintenanceRequested: true,
    }));

    const metrics = computePilotReadinessMetrics(extraCohort, 20);
    assert.equal(metrics.enrolledCount, 20);
    assert.equal(metrics.cohortFillPercent, 100);
    assert.equal(metrics.totalRevenue, 20000);
    assert.equal(metrics.totalActualCost, 13000);
    assert.equal(metrics.weightedMarginPercent, 35);
    assert.equal(metrics.onTimeDeliveryPercent, 100);
    assert.equal(metrics.averageCsat, 4.5);
    assert.equal(metrics.readyForScaleOut, true);
  });

  it("exposes all 15 admin control areas, Releases 1-4, and core master dictionary entities", () => {
    assert.equal(ADMIN_CONTROL_AREAS.length, 15);
    assert.equal(COMMERCIALIZATION_RELEASES.length, 4);
    assert.ok(MASTER_DATA_DICTIONARY.some((e) => e.entity === "corporate_accounts"));
    assert.ok(MASTER_DATA_DICTIONARY.some((e) => e.entity === "deployment_releases"));
  });
});
