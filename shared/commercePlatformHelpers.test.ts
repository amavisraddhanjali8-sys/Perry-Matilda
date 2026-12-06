import test, { describe } from "node:test";
import assert from "node:assert/strict";
import {
  calculateCheckoutOrder,
  validateCheckoutPayload,
  validateAndApplyCoupon,
  evaluateProductOffer,
  placeAuctionBid,
  computeInstallmentPlans,
  buildOrderMilestoneSchedule,
  computeFinancialReconciliation,
  mergeGuestCartIntoUserCart,
  type AuctionItemRecord,
  type CouponRecord,
  type FinancialLedgerEntry,
  type CartItem,
} from "./commercePlatformHelpers.ts";

describe("commercePlatformHelpers — Advanced Commerce & Marketing (Phases 041 to 060)", () => {
  describe("Phase 041 & 042 — Cart Merging, Checkout Engine & Order Calculations", () => {
    test("merges guest cart into user cart without duplicating identical items", () => {
      const guestItems: CartItem[] = [
        {
          id: "guest-1",
          productId: "p-chair",
          productName: "Lounge Chair",
          itemType: "REGULAR",
          quantity: 2,
          unitPrice: 150,
          addedAt: new Date().toISOString(),
        },
        {
          id: "guest-2",
          productId: "p-table",
          productName: "Dining Table",
          itemType: "REGULAR",
          quantity: 1,
          unitPrice: 400,
          addedAt: new Date().toISOString(),
        },
      ];

      const userItems: CartItem[] = [
        {
          id: "user-1",
          productId: "p-chair",
          productName: "Lounge Chair",
          itemType: "REGULAR",
          quantity: 1,
          unitPrice: 150,
          addedAt: new Date().toISOString(),
        },
      ];

      const merged = mergeGuestCartIntoUserCart(guestItems, userItems);
      assert.equal(merged.length, 2, "Should contain chair and table without duplicating chair");
      const chair = merged.find((m: CartItem) => m.productId === "p-chair");
      assert.equal(chair?.quantity, 3, "Chair quantity should be combined (1 + 2 = 3)");
      const table = merged.find((m: CartItem) => m.productId === "p-table");
      assert.equal(table?.quantity, 1);
    });

    test("validates required checkout fields, address completeness, and mandatory terms acceptance", () => {
      const invalidPayload = {
        customer: {
          name: "Test User",
          email: "test@example.com",
          phone: "0770000000",
          businessTier: "REGULAR" as const,
        },
        items: [],
        shippingAddress: {
          street: "",
          city: "",
          stateOrProvince: "Western",
          postalCode: "",
          country: "Sri Lanka",
          deliveryZone: "COLOMBO_METRO" as const,
        },
        paymentMethod: "CARD_ONLINE" as const,
        paymentPlan: "FULL" as const,
        acceptedTerms: false,
        termsVersion: "2026.1",
      };

      const result = validateCheckoutPayload(invalidPayload);
      assert.equal(result.valid, false);
      assert.ok(result.errors.some((err: string) => err.includes("Shopping cart is empty")));
      assert.ok(result.errors.some((err: string) => err.includes("Delivery street address")));
      assert.ok(result.errors.some((err: string) => err.includes("Delivery city")));
      assert.ok(result.errors.some((err: string) => err.includes("Postal / ZIP code")));
      assert.ok(result.errors.some((err: string) => err.includes("accept the Innovista Fabriconix Terms")));
    });

    test("passes validation when items, address, and terms are properly provided", () => {
      const validPayload = {
        customer: {
          name: "Arch. Samantha Perera",
          email: "samantha@innovista.lk",
          phone: "+94771234567",
          businessTier: "ARCHITECT" as const,
        },
        items: [
          {
            id: "item-1",
            productId: "p-door",
            productName: "Thermal Bi-Fold Door",
            itemType: "CUSTOMIZED" as const,
            quantity: 2,
            unitPrice: 450,
            basePrice: 450,
            addedAt: new Date().toISOString(),
          },
        ],
        shippingAddress: {
          street: "45 Horton Place",
          city: "Colombo 07",
          stateOrProvince: "Western",
          postalCode: "00700",
          country: "Sri Lanka",
          deliveryZone: "COLOMBO_METRO" as const,
        },
        paymentMethod: "BANK_TRANSFER" as const,
        paymentPlan: "ADVANCE_30" as const,
        acceptedTerms: true,
        termsVersion: "2026.1",
      };

      const result = validateCheckoutPayload(validPayload);
      assert.equal(result.valid, true);
      assert.equal(result.errors.length, 0);
    });

    test("calculates order subtotal, trade discount, installation fee, and deposit", () => {
      const calculation = calculateCheckoutOrder({
        items: [
          {
            productId: "p-1",
            productName: "Architectural Door System",
            basePrice: 1000,
            quantity: 2,
          },
        ],
        customerBusinessTier: "ARCHITECT", // 15% trade discount
        whiteGloveInstallation: true, // +85 fee
        paymentPlan: "ADVANCE_30", // 30% deposit
      });

      assert.equal(calculation.subtotal, 2000);
      assert.equal(calculation.tradeDiscountPercent, 15);
      assert.equal(calculation.tradeDiscountAmount, 300); // 15% of 2000
      assert.equal(calculation.installationFee, 85);
      // Discounted subtotal = 1700, 5% tax = 85, install = 85 -> Total = 1870
      assert.equal(calculation.totalOrderAmount, 1870);
      assert.equal(calculation.depositPercent, 30);
      assert.equal(calculation.depositRequired, 561); // 30% of 1870
      assert.equal(calculation.balanceRemaining, 1309);
    });
  });

  describe("Phase 043 & 044 — Coupon Engine & Promotions Validation", () => {
    const sampleCoupon: CouponRecord = {
      id: "coup-1",
      code: "ARCHITECT15",
      description: "15% off for architects",
      discountType: "PERCENTAGE",
      discountValue: 15,
      minPurchaseAmount: 500,
      maxRedemptions: 100,
      currentRedemptions: 10,
      perUserLimit: 2,
      eligibleCustomerTiers: ["ARCHITECT", "DESIGNER"],
      validFrom: new Date(Date.now() - 86400000).toISOString(),
      validUntil: new Date(Date.now() + 86400000).toISOString(),
      isActive: true,
      usageHistory: [],
    };

    test("validates coupon eligibility, customer tier restriction, and computes percentage discount", () => {
      const result = validateAndApplyCoupon(sampleCoupon, 1000, 2, "ARCHITECT");
      assert.equal(result.valid, true);
      assert.equal(result.discountAmount, 150); // 15% of 1000
    });

    test("rejects coupon if customer business tier is not eligible", () => {
      const result = validateAndApplyCoupon(sampleCoupon, 1000, 5, "REGULAR");
      assert.equal(result.valid, false);
      assert.ok(result.error?.includes("exclusively reserved for"));
      assert.equal(result.discountAmount, 0);
    });

    test("rejects coupon if order subtotal is below minimum purchase threshold", () => {
      const result = validateAndApplyCoupon(sampleCoupon, 350, 2, "ARCHITECT");
      assert.equal(result.valid, false);
      assert.ok(result.error?.includes("Minimum order amount"));
      assert.equal(result.discountAmount, 0);
    });

    test("rejects expired or inactive coupon", () => {
      const inactiveCoupon = { ...sampleCoupon, isActive: false };
      const result = validateAndApplyCoupon(inactiveCoupon, 1000, 2, "ARCHITECT");
      assert.equal(result.valid, false);
      assert.ok(result.error?.includes("inactive"));
    });
  });

  describe("Phase 045 — Negotiated Product Offers & Margin Floor Rules", () => {
    const listPrice = 1000;
    const costFloor = 700;

    test("auto-accepts offer within 5% discount margin", () => {
      const offer = evaluateProductOffer(listPrice, 960, costFloor);
      assert.equal(offer.autoAccept, true);
      assert.equal(offer.autoReject, false);
      assert.ok(offer.reason.includes("instant-approval"));
    });

    test("suggests a counter-offer when discount is between 6% and 18%", () => {
      const offer = evaluateProductOffer(listPrice, 850, costFloor);
      assert.equal(offer.autoAccept, false);
      assert.equal(offer.autoReject, false);
      assert.ok(offer.counterPrice && offer.counterPrice > 850);
      assert.ok(offer.reason.toLowerCase().includes("counter-offer"));
    });

    test("auto-rejects offer when proposed price is below cost floor baseline", () => {
      const offer = evaluateProductOffer(listPrice, 600, costFloor);
      assert.equal(offer.autoAccept, false);
      assert.equal(offer.autoReject, true);
      assert.ok(offer.reason.includes("below strict production margin baseline"));
    });
  });

  describe("Phase 046 — Controlled Bidding & Clearance Auctions", () => {
    const liveAuction: AuctionItemRecord = {
      id: "auc-1",
      auctionCode: "AUC-2026-001",
      productId: "p-sample",
      productName: "Showroom Sample Glazed Partition",
      productImage: "/assets/products/Partition.jpg",
      conditionDescription: "SHOWROOM_SAMPLE",
      startingBid: 200,
      reservePrice: 300,
      currentLeadingBid: 300,
      minimumBidIncrement: 25,
      totalBidsCount: 1,
      openingTime: new Date(Date.now() - 3600000).toISOString(),
      closingTime: new Date(Date.now() + 86400000).toISOString(),
      status: "LIVE",
      publishedConditions: {
        buyersPremiumPercent: 5,
        inspectionPeriodDays: 7,
        asIsClause: "Showroom display condition.",
        depositRequiredOnWinPercent: 30,
      },
      bidHistory: [
        {
          bidId: "b-1",
          userId: 10,
          bidderMaskedName: "K*** P.",
          bidAmount: 300,
          bidTime: new Date().toISOString(),
        },
      ],
    };

    test("accepts valid bid exceeding current bid by at least minimum increment", () => {
      const res = placeAuctionBid(liveAuction, 12, "Arch. Nimal", 350);
      assert.equal(res.success, true);
      assert.equal(res.updatedAuction?.currentLeadingBid, 350);
      assert.equal(res.updatedAuction?.leadingBidderId, 12);
      assert.equal(res.updatedAuction?.bidHistory.length, 2);
      assert.equal(res.updatedAuction?.totalBidsCount, 2);
    });

    test("rejects bid lower than minimum bid increment threshold", () => {
      // Current leading bid is 300, increment is 25 -> minimum is 325
      const res = placeAuctionBid(liveAuction, 12, "Arch. Nimal", 310);
      assert.equal(res.success, false);
      assert.ok(res.error?.includes("Bid must be at least"));
    });

    test("rejects bid if auction is closed or completed", () => {
      const closedAuction = { ...liveAuction, status: "CLOSED" as const };
      const res = placeAuctionBid(closedAuction, 12, "Arch. Nimal", 400);
      assert.equal(res.success, false);
      assert.ok(res.error?.includes("closed"));
    });
  });

  describe("Phase 056 & 057 — Installments & Milestone Schedules", () => {
    test("computes installment options with provider terms and eligibility check", () => {
      const plans = computeInstallmentPlans(600);
      assert.equal(plans.length, 4);

      // Verify Commercial Bank 3 months (0% interest, $15 processing fee)
      const comm3 = plans.find((p) => p.provider.includes("Commercial Bank") && p.tenureMonths === 3);
      assert.ok(comm3);
      assert.equal(comm3.status, "ELIGIBLE");
      // (600 + 15) / 3 = 205
      assert.equal(comm3.monthlyAmount, 205);

      // Ineligible order amount test (< $150)
      const smallOrderPlans = computeInstallmentPlans(50);
      assert.equal(smallOrderPlans[0].status, "INELIGIBLE");
      assert.ok(smallOrderPlans[0].reason?.includes("between $150 and $5,000"));
    });

    test("builds milestone schedule with staged 30-40-30 allocation for advance orders", () => {
      const milestones = buildOrderMilestoneSchedule(1000, 30, 21);
      assert.equal(milestones.length, 3);

      assert.equal(milestones[0].milestoneIndex, 1);
      assert.equal(milestones[0].percentage, 30);
      assert.equal(milestones[0].amount, 300);

      assert.equal(milestones[1].milestoneIndex, 2);
      assert.equal(milestones[1].percentage, 40);
      assert.equal(milestones[1].amount, 400);

      assert.equal(milestones[2].milestoneIndex, 3);
      assert.equal(milestones[2].percentage, 30);
      assert.equal(milestones[2].amount, 300);

      const total = milestones.reduce((sum, m) => sum + m.amount, 0);
      assert.equal(total, 1000);
    });
  });

  describe("Phase 060 — Append-Only Financial Controls & Reconciliation", () => {
    test("accurately reconciles append-only ledger entries into financial summary", () => {
      const entries: FinancialLedgerEntry[] = [
        {
          id: "led-1",
          entryNumber: "LED-2026-001",
          orderId: 1,
          entryType: "DEPOSIT_RECEIVED",
          amount: 500,
          currency: "USD",
          referenceId: "REF-001",
          notes: "Deposit verified",
          authorizedBy: "finance_officer",
          createdAt: new Date().toISOString(),
        },
        {
          id: "led-2",
          entryNumber: "LED-2026-002",
          orderId: 1,
          entryType: "BALANCE_RECEIVED",
          amount: 700,
          currency: "USD",
          referenceId: "REF-002",
          notes: "Balance received",
          authorizedBy: "finance_officer",
          createdAt: new Date().toISOString(),
        },
        {
          id: "led-3",
          entryNumber: "LED-2026-003",
          orderId: 1,
          entryType: "GATEWAY_FEE_DEDUCTED",
          amount: 25,
          currency: "USD",
          referenceId: "REF-003",
          notes: "Gateway fee",
          authorizedBy: "system_gateway",
          createdAt: new Date().toISOString(),
        },
        {
          id: "led-4",
          entryNumber: "LED-2026-004",
          orderId: 2,
          entryType: "REFUND_ISSUED",
          amount: 100,
          currency: "USD",
          referenceId: "REF-004",
          notes: "Refund issued",
          authorizedBy: "finance_manager",
          createdAt: new Date().toISOString(),
        },
        {
          id: "led-5",
          entryNumber: "LED-2026-005",
          orderId: 1,
          entryType: "SUPPLIER_PAYOUT",
          amount: 450,
          currency: "USD",
          referenceId: "REF-005",
          notes: "Supplier payout",
          authorizedBy: "procurement_lead",
          createdAt: new Date().toISOString(),
        },
      ];

      const summary = computeFinancialReconciliation(entries, 5000);

      assert.equal(summary.totalDeposits, 500);
      assert.equal(summary.totalCollected, 1200, "500 deposit + 700 balance");
      assert.equal(summary.totalGatewayFees, 25);
      assert.equal(summary.totalRefunds, 100);
      assert.equal(summary.totalSupplierPayouts, 450);
      // Net Cash Flow: 1200 (collected) - 25 (gateway fee) - 100 (refund) - 450 (supplier) = 625
      assert.equal(summary.netCashFlow, 625);
      assert.equal(summary.totalOutstandingBalances, 5000);
      assert.equal(summary.entriesCount, 5);
      assert.equal(summary.discrepancyCount, 0);
    });
  });
});
