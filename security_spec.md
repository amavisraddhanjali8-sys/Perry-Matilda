# Firestore Security Specification

## Phase 0 — Data Invariants

1. **Default-Deny Baseline**: Every path not explicitly matched is denied by `match /{document=**} { allow read, write: if false; }` at the top of `firestore.rules`.
2. **Verified Identity**: All mutations require `request.auth != null && request.auth.uid != null && request.auth.token.email_verified == true`.
3. **Bootstrap & Delegated Admin**: Admin privileges belong exclusively to verified `sevenignito@gmail.com` or verified UIDs holding an explicit document in `/admins/{uid}`. No `role`, `isAdmin`, or privilege flag is accepted inside `/users/{uid}`.
4. **PII Isolation**:
   - `/users/{userId}` holds only `uid`, `displayName`, `photoUrl`, `createdAt`, `updatedAt`. Email, phone, company, and address reside strictly in `/users/{userId}/private/info` (`list` denied).
   - `/orders/{orderId}` holds only non-street-level order summary fields. `customerEmail`, `customerPhone`, and `shippingAddress` reside strictly in `/orders/{orderId}/private/info` (`list` denied, master-gated by parent order).
   - `/inquiries/{inquiryId}` holds only message metadata. `email` and `phone` reside strictly in `/inquiries/{inquiryId}/private/info` (`list` denied, master-gated by parent inquiry).
5. **Email Anti-Spoofing**: Non-admin writes to private contact docs must match `request.auth.token.email` (or empty string on optional `UserPrivateInfo.email`).
6. **Master Gate & Batch Compatibility**:
   - `/users/{userId}/*` `create` verifies `existsAfter(/users/{userId})` so initial profile creation and first subcollection write succeed atomically in one `writeBatch`.
   - `/orders/{orderId}/items/*` and `/orders/{orderId}/private/info` `create` verify `existsAfter` and `getAfter` ownership on the parent order; `read`/`update` verify `get` ownership on the parent order.
   - `/inquiries/{inquiryId}/private/info` follows the same master-gate pattern.
7. **Strict Keys & Bounds**: Every `isValid*` validator asserts exact `hasAll` + `hasOnly` key sets, bounds every `is string` with `.size()`, checks numeric ranges, and restricts URLs to empty, single-leading-slash relative paths, or `http://`/`https://`.
8. **Temporal Integrity**: Every `create` enforces `createdAt == request.time` (and `claimedAt == request.time` for `PromoClaim`). Every `update` enforces `updatedAt == request.time` and preserves immutable `createdAt`/`claimedAt`.
9. **State Machines & Terminal Locks**:
   - `orders`: start `PENDING` / `UNPAID`. Terminal `['DELIVERED', 'CANCELLED', 'REFUNDED']` locked against customer mutation.
   - `inquiries`: start `NEW`. Terminal `['RESOLVED', 'CLOSED']` locked against customer mutation.
   - `deliverySlots`: start `REQUESTED`. Terminal `['COMPLETED', 'CANCELLED']` locked against customer mutation.
   - `promoClaims`: start `CLAIMED`. Terminal `['REDEEMED', 'EXPIRED']` locked against customer mutation/deletion.
   - `feedbacks`: start `isApproved: false, showOnHome: false, helpfulCount: 0`.
10. **Atomic Counter Integrity**: `feedbacks.helpfulCount` can only increment/decrement by `1` in the same batch that creates/deletes `/feedbacks/{feedbackId}/helpfulVotes/{request.auth.uid}` (enforced bilaterally with `exists`/`existsAfter` and `get`/`getAfter`).
11. **Immutability**: `orders/{orderId}/items/*` forbids `update`. `auditLogs/*` forbids `update` and `delete`. `helpfulVotes/*` forbids `update`.
12. **Public Catalog Partitioning**: `brands`, `catalogProducts`, `promoCards` expose only `isActive == true` documents publicly; `feedbacks` exposes `isApproved == true` (plus owner's own); `siteSettings` exposes `isPublic == true`.

## Phase 1 — The "Dirty Dozen" Adversarial Payloads

| # | Attack Class | Target Path | Adversarial JSON Payload | Expected Result |
|---|---|---|---|---|
| 1 | Shadow Update (Extra Key) | `/users/u1` | `{"uid":"u1","displayName":"A","photoUrl":"","shadow":"x"}` | DENIED (`hasOnly` + `affectedKeys().hasOnly`) |
| 2 | Email Spoofing | `/users/u1/private/info` | `{"uid":"u1","email":"victim@example.com","phone":"","company":"","address":""}` | DENIED (`email != request.auth.token.email`) |
| 3 | Identity Spoofing | `/users/u1/wishlist/p1` | `{"uid":"u2","productId":"p1","productTitle":"Chair"}` | DENIED (`uid != request.auth.uid`) |
| 4 | Self-Assigned Admin Role | `/users/u1` | `{"uid":"u1","displayName":"A","photoUrl":"","isAdmin":true,"role":"admin"}` | DENIED (`hasOnly` rejects extra privilege keys) |
| 5 | ID Poisoning | `/users/u1/wishlist/<129 'a's>` | `{"uid":"u1","productId":"../admin","productTitle":"Chair"}` | DENIED (`isValidId` rejects `..` and len > 128) |
| 6 | Cross-User PII Read | `/users/u2/private/info` (as `u1`) | `GET` by `u1` | DENIED (`isOwner('u2')` false, `isAdmin()` false) |
| 7 | Blanket List Query | `/orders` (unfiltered as `u1`) | `LIST` without `where('ownerUid','==','u1')` | DENIED (rules require `existing().ownerUid == request.auth.uid`) |
| 8 | Terminal State Mutation | `/orders/o1` (`DELIVERED`) | `{"orderStatus":"PENDING"}` | DENIED (`!isOrderTerminal` & named action branch) |
| 9 | State Shortcutting | `/orders/o2` (`CREATE`) | `{"orderNumber":"ORD-1","ownerUid":"u1","customerName":"A","orderStatus":"PENDING","paymentStatus":"PAID","currency":"USD","totalAmount":100,"itemsCount":1,"shippingCity":"Colombo","shippingCountry":"LK","notes":""}` | DENIED (`paymentStatus` must be `UNPAID`) |
| 10 | Value / Type Poisoning | `/users/u1/cart/c1` | `{"uid":"u1","productId":"p1","productName":"Desk","selectedColor":"Oak","quantity":-5,"unitPrice":100,"imageUrl":"javascript:alert(1)"}` | DENIED (`quantity >= 1`, `isSafeUrl`) |
| 11 | Timestamp Forgery | `/feedbacks/f1` (`CREATE`) | `{"createdAt":"2020-01-01T00:00:00Z"}` | DENIED (`createdAt == request.time`) |
| 12 | Atomic Counter Desync | `/feedbacks/f1` (`UPDATE`) | `{"helpfulCount":999}` (without vote doc batch) | DENIED (`+1/-1` + `existsAfter` vote doc) |

## Phase 2 — Collection Relationship Map

- `/admins/{userId}` -> flat registry keyed by UID.
- `/users/{userId}` -> parent of `private/{docId}`, `wishlist/{productId}`, `cart/{itemId}`, `deliverySlots/{slotId}`, `promoClaims/{claimId}`.
- `/orders/{orderId}` -> parent of `items/{itemId}`, `private/{docId}`.
- `/inquiries/{inquiryId}` -> parent of `private/{docId}`.
- `/feedbacks/{feedbackId}` -> parent of `helpfulVotes/{voterId}`.
- `/brands/{brandId}`, `/catalogProducts/{productId}`, `/promoCards/{cardId}`, `/siteSettings/{settingKey}`, `/auditLogs/{logId}` -> flat collections.

## Phase 5 — Red Team Audit Log

- **Check 1 (Batch Subcollection Creation)**: Verified `users/{uid}/private/info`, `orders/{id}/items/*`, `orders/{id}/private/info`, and `inquiries/{id}/private/info` use `existsAfter`/`getAfter` on `create` so atomic `writeBatch` creation with the parent document succeeds, while `read`/`update` use `get` on committed parent state.
- **Check 2 (Private Doc Enumeration)**: `private/{docId}` locks `docId == 'info'` and sets `allow list: if false` on `users`, `orders`, and `inquiries`.
- **Check 3 (Helpful Vote Double-Count & Unapproved Vote)**: `HelpfulVote` requires `existing().isApproved == true`, bilateral `!exists` + `existsAfter` (for `+1`) and `exists` + `!existsAfter` (for `-1`), and `voterId == request.auth.uid`. Vote receipts cannot be updated.
- **Check 4 (Admin Update Cross-Ownership)**: `isValid*` validators do not compare `data.ownerUid == request.auth.uid`, so admins can update customer-owned orders/inquiries/feedbacks/profiles without failing schema validation, while `create` strictly requires `ownerUid == request.auth.uid`.
- **Check 5 (Self-Lockout Prevention)**: `/admins/{userId}` `delete` denies `userId == request.auth.uid`.
- **Check 6 (Zero Open Reads/Writes)**: Every public collection gates `get` and `list` on an explicit boolean flag (`isActive`, `isApproved`, or `isPublic`) or ownership/admin; no `allow read: if true` or `allow write: if true` rules exist.
- **Check 7 (List Wildcard Safety)**: `isValidId` is never applied to the leaf wildcard inside `allow list` rules.
