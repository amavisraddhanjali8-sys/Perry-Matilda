import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import {
  TERMINAL_ORDER_STATUSES,
  isValidDocId,
  validateCartItemPayload,
  validateDeliverySlotCreatePayload,
  validateFeedbackCreatePayload,
  validateInquiryCreatePayload,
  validateOrderCreatePayload,
  validatePromoClaimCreatePayload,
  validateUserPrivateInfoPayload,
  validateUserProfilePayload,
  validateWishlistPayload,
} from "./shared/firestoreValidation.ts";

const ROOT = process.cwd();
const blueprint = JSON.parse(
  fs.readFileSync(path.join(ROOT, "firebase-blueprint.json"), "utf8")
) as {
  entities: Record<string, Record<string, unknown>>;
  firestore: Record<string, Record<string, unknown>>;
};
const rulesText = fs.readFileSync(path.join(ROOT, "firestore.rules"), "utf8");

describe("firebase-blueprint.json strict schema compliance", () => {
  const allowedTopLevel = new Set(["entities", "firestore"]);
  const allowedEntityKeys = new Set(["title", "description", "type", "properties", "required"]);
  const allowedPropKeys = new Set([
    "type",
    "format",
    "description",
    "enum",
    "$ref",
    "maxLength",
    "minLength",
    "pattern",
  ]);
  const allowedPathKeys = new Set(["schema", "description"]);

  it("contains only entities and firestore at top level", () => {
    for (const key of Object.keys(blueprint)) {
      assert.ok(allowedTopLevel.has(key), `Unexpected top-level key: ${key}`);
    }
    assert.ok(Object.keys(blueprint.entities).length >= 19);
    assert.ok(Object.keys(blueprint.firestore).length >= 19);
  });

  it("uses only allowed keys in EntityDefinition and PropertyDefinition", () => {
    for (const [entityName, entity] of Object.entries(blueprint.entities)) {
      for (const key of Object.keys(entity)) {
        assert.ok(allowedEntityKeys.has(key), `Disallowed key ${key} on entity ${entityName}`);
      }
      assert.equal(entity.type, "object", `Entity ${entityName} must have type object`);
      const props = entity.properties as Record<string, Record<string, unknown>>;
      for (const [propName, prop] of Object.entries(props)) {
        for (const pKey of Object.keys(prop)) {
          assert.ok(
            allowedPropKeys.has(pKey),
            `Disallowed property key ${pKey} on ${entityName}.${propName}`
          );
        }
      }
    }
  });

  it("uses only allowed keys in PathDefinition and references existing entities", () => {
    for (const [fsPath, def] of Object.entries(blueprint.firestore)) {
      for (const key of Object.keys(def)) {
        assert.ok(allowedPathKeys.has(key), `Disallowed path key ${key} on ${fsPath}`);
      }
      const schema = def.schema as string | { $ref: string };
      const refName =
        typeof schema === "string"
          ? schema
          : schema.$ref.replace(/^#\/backend\/entities\//, "");
      assert.ok(blueprint.entities[refName], `Path ${fsPath} references missing entity ${refName}`);
    }
  });
});

describe("firestore.rules structural security invariants", () => {
  it("declares rules_version = '2' and default-deny safety net first", () => {
    assert.match(rulesText, /^rules_version = '2';/m);
    const catchAllIdx = rulesText.indexOf("match /{document=**}");
    const firstCollectionIdx = rulesText.indexOf("match /admins/{userId}");
    assert.ok(catchAllIdx > 0, "Missing global catch-all deny rule");
    assert.ok(catchAllIdx < firstCollectionIdx, "Global catch-all must appear before collection rules");
    assert.match(rulesText, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/);
  });

  it("defines a match segment for every path in firebase-blueprint.json", () => {
    for (const fsPath of Object.keys(blueprint.firestore)) {
      const segments = fsPath.split("/").filter(Boolean);
      const leafCollection = `/${segments[segments.length - 2]}/${segments[segments.length - 1]}`;
      assert.ok(
        rulesText.includes(`match ${leafCollection}`),
        `Missing match block for blueprint path ${fsPath} (${leafCollection})`
      );
    }
  });

  it("never contains blanket open reads or writes", () => {
    assert.doesNotMatch(rulesText, /allow\s+(read|write|get|list|create|update|delete)\s*:\s*if\s+true\s*;/);
  });

  it("requires email_verified == true for verified users and admins", () => {
    assert.match(rulesText, /request\.auth\.token\.email_verified == true/);
    assert.match(rulesText, /sevenignito@gmail\.com/);
    assert.match(rulesText, /exists\(\/databases\/\$\(database\)\/documents\/admins\/\$\(request\.auth\.uid\)\)/);
  });

  it("never references incoming() or request.resource inside read, get, list, or delete rules", () => {
    const stmtRegex = /allow\s+(read|get|list|delete)(?:\s*,\s*(read|get|list|delete))*\s*:\s*if[\s\S]*?;/g;
    const matches = rulesText.match(stmtRegex) || [];
    assert.ok(matches.length > 0);
    for (const stmt of matches) {
      assert.doesNotMatch(stmt, /\bincoming\(\)|request\.resource\b/, `Forbidden incoming/request.resource in: ${stmt}`);
    }
  });

  it("never applies isValidId to the leaf wildcard inside allow list statements", () => {
    const matchRegex = /match\s+\/[a-zA-Z0-9_]+\/\{([a-zA-Z0-9_]+)\}\s*\{([\s\S]*?)\n\s*(?:match\s+|allow create|allow update|\})/g;
    let m: RegExpExecArray | null;
    while ((m = matchRegex.exec(rulesText)) !== null) {
      const leafVar = m[1];
      const header = m[2];
      const listMatch = header.match(/allow\s+list\s*:\s*if[\s\S]*?;/);
      if (listMatch) {
        assert.ok(
          !listMatch[0].includes(`isValidId(${leafVar})`),
          `allow list must not apply isValidId to leaf wildcard ${leafVar}: ${listMatch[0]}`
        );
      }
    }
  });

  it("pairs every 'is string' check with a .size() bound", () => {
    const lines = rulesText.split("\n");
    for (let i = 0; i < lines.length; i++) {
      if (/\bis string\b/.test(lines[i])) {
        const windowText = `${lines[i]} ${lines[i + 1] ?? ""}`;
        assert.match(windowText, /\.size\(\)/, `Line ${i + 1} has 'is string' without .size(): ${lines[i]}`);
      }
    }
  });

  it("locks private subcollection listing and enforces atomic batch checks", () => {
    const privateListDenies = rulesText.match(/match \/private\/\{docId\}[\s\S]*?allow list: if false;/g) || [];
    assert.equal(privateListDenies.length, 3, "Expected allow list: if false on all 3 private subcollections");
    assert.match(rulesText, /existsAfter\(\/databases\/\$\(database\)\/documents\/feedbacks\/\$\(feedbackId\)\/helpfulVotes\/\$\(request\.auth\.uid\)\)/);
    assert.match(rulesText, /getAfter\(\/databases\/\$\(database\)\/documents\/feedbacks\/\$\(feedbackId\)\)\.data\.helpfulCount/);
  });
});

describe("Dirty Dozen adversarial payload rejections", () => {
  const uid = "user_alpha_123";
  const email = "alpha@example.com";

  it("1. rejects Shadow Update with extra key", () => {
    const res = validateUserProfilePayload(
      { uid, displayName: "Alpha", photoUrl: "", shadow: "inject" },
      uid
    );
    assert.equal(res.valid, false);
  });

  it("2. rejects Email Spoofing", () => {
    const res = validateUserPrivateInfoPayload(
      { uid, email: "victim@example.com", phone: "", company: "", address: "" },
      uid,
      email
    );
    assert.equal(res.valid, false);
    assert.match(rulesText, /incoming\(\)\.email == request\.auth\.token\.email/);
  });

  it("3. rejects Identity Spoofing", () => {
    const res = validateWishlistPayload(
      { uid: "other_user_999", productId: "irul-chair", productTitle: "Irul Chair" },
      uid
    );
    assert.equal(res.valid, false);
  });

  it("4. rejects Self-Assigned Admin Role inside UserProfile", () => {
    const res = validateUserProfilePayload(
      { uid, displayName: "Alpha", photoUrl: "", isAdmin: true, role: "admin" },
      uid
    );
    assert.equal(res.valid, false);
  });

  it("5. rejects ID Poisoning (>128 chars or path traversal)", () => {
    assert.equal(isValidDocId("a".repeat(129)), false);
    assert.equal(isValidDocId("../admins"), false);
    assert.equal(isValidDocId("bad/id"), false);
    const res = validateWishlistPayload(
      { uid, productId: "../admin", productTitle: "Chair" },
      uid
    );
    assert.equal(res.valid, false);
  });

  it("6. blocks Cross-User PII Read in rules", () => {
    assert.match(
      rulesText,
      /match \/private\/\{docId\}\s*\{\s*allow get: if isSignedIn\(\) && isValidId\(userId\) && docId == 'info' && \(isOwner\(userId\) \|\| isAdmin\(\)\);/
    );
  });

  it("7. blocks blanket unfiltered list on /orders in rules", () => {
    assert.match(
      rulesText,
      /match \/orders\/\{orderId\}[\s\S]*?allow list: if isSignedIn\(\) && \(existing\(\)\.ownerUid == request\.auth\.uid \|\| isAdmin\(\)\);/
    );
  });

  it("8. locks terminal order states against customer mutation", () => {
    assert.deepEqual([...TERMINAL_ORDER_STATUSES], ["DELIVERED", "CANCELLED", "REFUNDED"]);
    assert.match(rulesText, /function isOrderTerminal\(status\)\s*\{\s*return status in \['DELIVERED', 'CANCELLED', 'REFUNDED'\];\s*\}/);
    assert.match(rulesText, /!isOrderTerminal\(existing\(\)\.orderStatus\)/);
  });

  it("9. rejects State Shortcutting on Order and Feedback creation", () => {
    const orderRes = validateOrderCreatePayload(
      {
        orderNumber: "ORD-1001",
        ownerUid: uid,
        customerName: "Alpha",
        orderStatus: "PENDING",
        paymentStatus: "PAID",
        currency: "LKR",
        totalAmount: 1000,
        itemsCount: 1,
        shippingCity: "Colombo",
        shippingCountry: "Sri Lanka",
        notes: "",
      },
      uid
    );
    assert.equal(orderRes.valid, false);

    const fbRes = validateFeedbackCreatePayload(
      {
        ownerUid: uid,
        productId: "irul-chair",
        authorName: "Alpha",
        rating: 5,
        comment: "Great chair",
        isApproved: true,
        showOnHome: false,
        helpfulCount: 0,
      },
      uid
    );
    assert.equal(fbRes.valid, false);
  });

  it("10. rejects Value / Type Poisoning and unsafe URLs", () => {
    const cartNeg = validateCartItemPayload(
      {
        uid,
        productId: "irul-chair",
        productName: "Irul Chair",
        selectedColor: "Oak",
        quantity: -5,
        unitPrice: 100,
        imageUrl: "javascript:alert(1)",
      },
      uid
    );
    assert.equal(cartNeg.valid, false);

    const oversized = validateInquiryCreatePayload(
      {
        ownerUid: uid,
        inquiryCode: "INQ-1001",
        name: "Alpha",
        subject: "Hi",
        message: "x".repeat(4001),
        department: "GENERAL",
        status: "NEW",
      },
      uid
    );
    assert.equal(oversized.valid, false);

    const badDate = validateDeliverySlotCreatePayload(
      {
        uid,
        reservationCode: "SLT-1001",
        orderNumber: "ORD-1",
        preferredDate: "tomorrow",
        timeWindow: "09:00-12:00",
        zone: "Colombo",
        notes: "",
        status: "REQUESTED",
      },
      uid
    );
    assert.equal(badDate.valid, false);

    const badClaim = validatePromoClaimCreatePayload(
      {
        uid,
        promoCardId: "promo-1",
        promoCode: "SAVE10",
        discountDisplay: "10% OFF",
        discountLkr: -50,
        status: "CLAIMED",
      },
      uid
    );
    assert.equal(badClaim.valid, false);
  });

  it("11. enforces serverTimestamp (request.time) against Timestamp Forgery", () => {
    const createCount = (rulesText.match(/allow create: if/g) || []).length;
    const reqTimeCount = (rulesText.match(/== request\.time/g) || []).length;
    assert.ok(createCount >= 18);
    assert.ok(reqTimeCount >= createCount, "Every create/update must enforce request.time");
  });

  it("12. enforces bilateral atomic batch checks against HelpfulVote counter desync", () => {
    assert.match(rulesText, /incoming\(\)\.helpfulCount == existing\(\)\.helpfulCount \+ 1/);
    assert.match(rulesText, /incoming\(\)\.helpfulCount == existing\(\)\.helpfulCount - 1/);
    assert.match(rulesText, /incoming\(\)\.diff\(existing\(\)\)\.affectedKeys\(\)\.hasOnly\(\['helpfulCount', 'updatedAt'\]\)/);
  });
});
