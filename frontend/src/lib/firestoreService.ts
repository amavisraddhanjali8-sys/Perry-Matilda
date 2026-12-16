import type { User } from "firebase/auth";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { db } from "./firebase";
import { OperationType, handleFirestoreError } from "./firestoreError";
import {
  FIRESTORE_LIMITS,
  INQUIRY_DEPARTMENTS,
  clampString,
  isValidDocId,
  sanitizeDocId,
  sanitizeSafeUrl,
  validateCartItemPayload,
  validateDeliverySlotCreatePayload,
  validateFeedbackCreatePayload,
  validateInquiryCreatePayload,
  validateOrderCreatePayload,
  validatePromoClaimCreatePayload,
  validateUserPrivateInfoPayload,
  validateUserProfilePayload,
  validateWishlistPayload,
} from "../../../shared/firestoreValidation";

export interface CartSyncSnapshotItem {
  productId: string;
  productName: string;
  selectedColor: string;
  quantity: number;
  unitPrice: number;
  imageUrl: string;
}

export interface PromoClaimInput {
  promoCardId: string;
  promoCode: string;
  discountDisplay: string;
  discountLkr: number;
}

export interface DeliverySlotInput {
  reservationCode: string;
  orderNumber: string;
  preferredDate: string;
  timeWindow: string;
  zone: string;
  notes?: string;
}

export interface OrderMirrorItemInput {
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
}

export interface OrderMirrorInput {
  orderNumber: string;
  customerName: string;
  customerPhone?: string;
  shippingAddress?: string;
  shippingCity?: string;
  shippingCountry?: string;
  currency: "USD" | "LKR";
  totalAmount: number;
  notes?: string;
  items: OrderMirrorItemInput[];
}

export interface InquiryMirrorInput {
  inquiryCode: string;
  name: string;
  phone?: string;
  subject: string;
  message: string;
  department?: string;
}

export interface FeedbackMirrorInput {
  feedbackId?: string;
  productId: string;
  authorName: string;
  rating: number;
  comment: string;
}

export interface FirestoreBrandRecord {
  id: string;
  brandKey: string;
  name: string;
  slug: string;
  logoUrl: string;
  websiteUrl: string;
  description: string;
  displayOrder: number;
  isFeatured: boolean;
  isActive: boolean;
}

const ensuredProfilePromises = new Map<string, Promise<void>>();
const lastSyncedCartSnapshots = new Map<string, Map<string, string>>();

export function clearFirestoreSessionCaches(): void {
  ensuredProfilePromises.clear();
  lastSyncedCartSnapshots.clear();
}

function buildCartItemDocId(productId: string, selectedColor: string): string {
  return sanitizeDocId(`${productId}__${selectedColor || "default"}`, "cart");
}

function serializeCartFingerprint(item: CartSyncSnapshotItem): string {
  return `${item.productId}|${item.productName}|${item.selectedColor}|${item.quantity}|${item.unitPrice}|${item.imageUrl}`;
}

export async function ensureUserProfile(user: User): Promise<void> {
  if (!user.emailVerified || !isValidDocId(user.uid)) return;
  const cached = ensuredProfilePromises.get(user.uid);
  if (cached) return cached;

  const task = (async () => {
    const profilePath = `users/${user.uid}`;
    const privatePath = `users/${user.uid}/private/info`;
    const profileRef = doc(db, "users", user.uid);
    let exists = false;
    try {
      const snap = await getDoc(profileRef);
      exists = snap.exists();
    } catch (error) {
      ensuredProfilePromises.delete(user.uid);
      handleFirestoreError(error, OperationType.GET, profilePath);
    }

    if (exists) return;

    const profileData = {
      uid: user.uid,
      displayName: clampString(user.displayName || user.email?.split("@")[0] || "Customer", FIRESTORE_LIMITS.displayName) || "Customer",
      photoUrl: sanitizeSafeUrl(user.photoURL),
    };
    const privateData = {
      uid: user.uid,
      email: clampString(user.email || "", FIRESTORE_LIMITS.email),
      phone: clampString(user.phoneNumber || "", FIRESTORE_LIMITS.phone),
      company: "",
      address: "",
    };

    const profileCheck = validateUserProfilePayload(profileData, user.uid);
    const privateCheck = validateUserPrivateInfoPayload(privateData, user.uid, user.email);
    if (!profileCheck.valid || !privateCheck.valid) {
      ensuredProfilePromises.delete(user.uid);
      return;
    }

    try {
      const batch = writeBatch(db);
      batch.set(profileRef, {
        ...profileData,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, "users", user.uid, "private", "info"), {
        ...privateData,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
    } catch (error) {
      ensuredProfilePromises.delete(user.uid);
      handleFirestoreError(error, OperationType.CREATE, `${profilePath},${privatePath}`);
    }
  })();

  ensuredProfilePromises.set(user.uid, task);
  return task;
}

export async function checkIsFirebaseAdmin(user: User): Promise<boolean> {
  if (!user.emailVerified || !isValidDocId(user.uid)) return false;
  if (user.email === "sevenignito@gmail.com") return true;
  const path = `admins/${user.uid}`;
  try {
    const snap = await getDoc(doc(db, "admins", user.uid));
    return snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchUserWishlist(uid: string): Promise<string[]> {
  if (!isValidDocId(uid)) return [];
  const path = `users/${uid}/wishlist`;
  try {
    const q = query(collection(db, "users", uid, "wishlist"), limit(200));
    const snapshot = await getDocs(q);
    return snapshot.docs
      .map((d) => String(d.data()?.productId || d.id))
      .filter(Boolean);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveWishlistItem(
  user: User,
  productId: string,
  productTitle: string
): Promise<void> {
  if (!user.emailVerified || !isValidDocId(user.uid)) return;
  await ensureUserProfile(user);
  const safeId = sanitizeDocId(productId, "item");
  const payload = {
    uid: user.uid,
    productId: safeId,
    productTitle: clampString(productTitle || safeId, FIRESTORE_LIMITS.productTitle) || safeId,
  };
  const check = validateWishlistPayload(payload, user.uid);
  if (!check.valid) return;

  const path = `users/${user.uid}/wishlist/${safeId}`;
  const ref = doc(db, "users", user.uid, "wishlist", safeId);
  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        productTitle: payload.productTitle,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteWishlistItem(uid: string, productId: string): Promise<void> {
  if (!isValidDocId(uid)) return;
  const safeId = sanitizeDocId(productId, "item");
  const path = `users/${uid}/wishlist/${safeId}`;
  try {
    await deleteDoc(doc(db, "users", uid, "wishlist", safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchUserCart(uid: string): Promise<CartSyncSnapshotItem[]> {
  if (!isValidDocId(uid)) return [];
  const path = `users/${uid}/cart`;
  try {
    const q = query(collection(db, "users", uid, "cart"), limit(100));
    const snapshot = await getDocs(q);
    const items: CartSyncSnapshotItem[] = [];
    const fingerprintMap = new Map<string, string>();
    for (const d of snapshot.docs) {
      const data = d.data();
      const item: CartSyncSnapshotItem = {
        productId: clampString(data?.productId || "", FIRESTORE_LIMITS.id),
        productName: clampString(data?.productName || "", FIRESTORE_LIMITS.productTitle),
        selectedColor: clampString(data?.selectedColor || "", FIRESTORE_LIMITS.selectedColor),
        quantity: Math.max(1, Math.min(FIRESTORE_LIMITS.maxQuantityCart, Math.round(Number(data?.quantity || 1)))),
        unitPrice: Math.max(0, Number(data?.unitPrice || 0)),
        imageUrl: sanitizeSafeUrl(data?.imageUrl || ""),
      };
      if (item.productId && item.productName) {
        items.push(item);
        fingerprintMap.set(d.id, serializeCartFingerprint(item));
      }
    }
    lastSyncedCartSnapshots.set(uid, fingerprintMap);
    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function syncUserCart(
  user: User,
  rawItems: CartSyncSnapshotItem[]
): Promise<void> {
  if (!user.emailVerified || !isValidDocId(user.uid)) return;
  await ensureUserProfile(user);

  const boundedItems = rawItems.slice(0, 100);
  const nextMap = new Map<string, { item: CartSyncSnapshotItem; fingerprint: string }>();
  for (const raw of boundedItems) {
    const safeProductId = sanitizeDocId(raw.productId, "prod");
    const normalized: CartSyncSnapshotItem = {
      productId: safeProductId,
      productName: clampString(raw.productName || safeProductId, FIRESTORE_LIMITS.productTitle) || safeProductId,
      selectedColor: clampString(raw.selectedColor || "", FIRESTORE_LIMITS.selectedColor),
      quantity: Math.max(1, Math.min(FIRESTORE_LIMITS.maxQuantityCart, Math.round(Number(raw.quantity || 1)))),
      unitPrice: Math.max(0, Math.min(FIRESTORE_LIMITS.maxAmount, Number(raw.unitPrice || 0))),
      imageUrl: sanitizeSafeUrl(raw.imageUrl || ""),
    };
    const check = validateCartItemPayload({ uid: user.uid, ...normalized }, user.uid);
    if (!check.valid) continue;
    const docId = buildCartItemDocId(normalized.productId, normalized.selectedColor);
    nextMap.set(docId, { item: normalized, fingerprint: serializeCartFingerprint(normalized) });
  }

  let prevMap = lastSyncedCartSnapshots.get(user.uid);
  if (!prevMap) {
    await fetchUserCart(user.uid);
    prevMap = lastSyncedCartSnapshots.get(user.uid) || new Map<string, string>();
  }

  const batch = writeBatch(db);
  let mutations = 0;

  for (const [docId, { item, fingerprint }] of nextMap.entries()) {
    const prevFp = prevMap.get(docId);
    if (prevFp === fingerprint) continue;
    const ref = doc(db, "users", user.uid, "cart", docId);
    if (prevFp !== undefined) {
      batch.update(ref, {
        productName: item.productName,
        selectedColor: item.selectedColor,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        imageUrl: item.imageUrl,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(ref, {
        uid: user.uid,
        productId: item.productId,
        productName: item.productName,
        selectedColor: item.selectedColor,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        imageUrl: item.imageUrl,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    mutations += 1;
  }

  for (const existingDocId of prevMap.keys()) {
    if (!nextMap.has(existingDocId)) {
      batch.delete(doc(db, "users", user.uid, "cart", existingDocId));
      mutations += 1;
    }
  }

  if (mutations === 0) return;

  const path = `users/${user.uid}/cart`;
  try {
    await batch.commit();
    const updatedMap = new Map<string, string>();
    for (const [docId, { fingerprint }] of nextMap.entries()) {
      updatedMap.set(docId, fingerprint);
    }
    lastSyncedCartSnapshots.set(user.uid, updatedMap);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function savePromoClaimToFirestore(
  user: User,
  input: PromoClaimInput
): Promise<void> {
  if (!user.emailVerified || !isValidDocId(user.uid)) return;
  await ensureUserProfile(user);

  const safeCardId = sanitizeDocId(input.promoCardId || input.promoCode, "promo");
  const safeClaimId = sanitizeDocId(input.promoCode || safeCardId, "claim");
  const payload = {
    uid: user.uid,
    promoCardId: safeCardId,
    promoCode: clampString(input.promoCode, FIRESTORE_LIMITS.code),
    discountDisplay: clampString(input.discountDisplay || "Promo Applied", FIRESTORE_LIMITS.discountDisplay) || "Promo Applied",
    discountLkr: Math.max(0, Math.min(FIRESTORE_LIMITS.maxAmount, Number(input.discountLkr || 0))),
    status: "CLAIMED" as const,
  };
  const check = validatePromoClaimCreatePayload(payload, user.uid);
  if (!check.valid) return;

  const path = `users/${user.uid}/promoClaims/${safeClaimId}`;
  const ref = doc(db, "users", user.uid, "promoClaims", safeClaimId);
  try {
    const existing = await getDoc(ref);
    if (existing.exists()) return;
    await setDoc(ref, {
      ...payload,
      claimedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function saveDeliverySlotToFirestore(
  user: User,
  input: DeliverySlotInput
): Promise<void> {
  if (!user.emailVerified || !isValidDocId(user.uid)) return;
  await ensureUserProfile(user);

  const safeCode = sanitizeDocId(input.reservationCode, "slot").slice(0, FIRESTORE_LIMITS.code);
  const payload = {
    uid: user.uid,
    reservationCode: safeCode.length >= 3 ? safeCode : `SLT_${safeCode}`,
    orderNumber: clampString(input.orderNumber, FIRESTORE_LIMITS.code),
    preferredDate: clampString(input.preferredDate, 10),
    timeWindow: clampString(input.timeWindow, FIRESTORE_LIMITS.timeWindow),
    zone: clampString(input.zone, FIRESTORE_LIMITS.zone),
    notes: clampString(input.notes || "", FIRESTORE_LIMITS.slotNotes),
    status: "REQUESTED" as const,
  };
  const check = validateDeliverySlotCreatePayload(payload, user.uid);
  if (!check.valid) return;

  const path = `users/${user.uid}/deliverySlots/${payload.reservationCode}`;
  try {
    await setDoc(doc(db, "users", user.uid, "deliverySlots", payload.reservationCode), {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function saveOrderToFirestore(
  user: User,
  input: OrderMirrorInput
): Promise<void> {
  if (!user.emailVerified || !isValidDocId(user.uid) || !user.email) return;
  await ensureUserProfile(user);

  const rawCode = sanitizeDocId(input.orderNumber, "ORD").slice(0, FIRESTORE_LIMITS.code);
  const orderNumber = rawCode.length >= 3 ? rawCode : `ORD_${rawCode}`;
  const orderId = sanitizeDocId(orderNumber, "ord");
  const boundedItems = input.items.slice(0, FIRESTORE_LIMITS.maxOrderItemsPerBatch);
  const itemsCount = boundedItems.reduce(
    (sum, item) => sum + Math.max(1, Math.min(FIRESTORE_LIMITS.maxQuantityOrder, Math.round(Number(item.quantity || 1)))),
    0
  );

  const orderData = {
    orderNumber,
    ownerUid: user.uid,
    customerName: clampString(input.customerName || user.displayName || "Customer", FIRESTORE_LIMITS.customerName) || "Customer",
    orderStatus: "PENDING" as const,
    paymentStatus: "UNPAID" as const,
    currency: input.currency,
    totalAmount: Math.max(0, Math.min(FIRESTORE_LIMITS.maxAmount, Number(input.totalAmount || 0))),
    itemsCount: Math.min(FIRESTORE_LIMITS.maxQuantityOrder, itemsCount),
    shippingCity: clampString(input.shippingCity || "", FIRESTORE_LIMITS.city),
    shippingCountry: clampString(input.shippingCountry || "Sri Lanka", FIRESTORE_LIMITS.country),
    notes: clampString(input.notes || "", FIRESTORE_LIMITS.orderNotes),
  };

  const check = validateOrderCreatePayload(orderData, user.uid);
  if (!check.valid) return;

  const path = `orders/${orderId}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, "orders", orderId), {
      ...orderData,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, "orders", orderId, "private", "info"), {
      ownerUid: user.uid,
      customerEmail: clampString(user.email, FIRESTORE_LIMITS.email),
      customerPhone: clampString(input.customerPhone || "", FIRESTORE_LIMITS.phone),
      shippingAddress: clampString(input.shippingAddress || "", FIRESTORE_LIMITS.shippingAddress),
      updatedAt: serverTimestamp(),
    });
    boundedItems.forEach((item, index) => {
      const qty = Math.max(1, Math.min(FIRESTORE_LIMITS.maxQuantityOrder, Math.round(Number(item.quantity || 1))));
      const unitPrice = Math.max(0, Math.min(FIRESTORE_LIMITS.maxAmount, Number(item.unitPrice || 0)));
      const subtotal = Math.min(FIRESTORE_LIMITS.maxAmount, qty * unitPrice);
      const safeProdId = sanitizeDocId(item.productId, `item_${index + 1}`);
      batch.set(doc(db, "orders", orderId, "items", `item_${index + 1}`), {
        ownerUid: user.uid,
        productId: safeProdId,
        productName: clampString(item.productName || safeProdId, FIRESTORE_LIMITS.productTitle) || safeProdId,
        quantity: qty,
        unitPrice,
        subtotal,
        createdAt: serverTimestamp(),
      });
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function saveInquiryToFirestore(
  user: User,
  input: InquiryMirrorInput
): Promise<void> {
  if (!user.emailVerified || !isValidDocId(user.uid) || !user.email) return;
  await ensureUserProfile(user);

  const rawCode = sanitizeDocId(input.inquiryCode, "INQ").slice(0, FIRESTORE_LIMITS.code);
  const inquiryCode = rawCode.length >= 3 ? rawCode : `INQ_${rawCode}`;
  const inquiryId = sanitizeDocId(inquiryCode, "inq");
  const normalizedDept = String(input.department || "GENERAL").toUpperCase();
  const department = (INQUIRY_DEPARTMENTS as readonly string[]).includes(normalizedDept)
    ? normalizedDept
    : "GENERAL";

  const inquiryData = {
    ownerUid: user.uid,
    inquiryCode,
    name: clampString(input.name || user.displayName || "Customer", FIRESTORE_LIMITS.customerName) || "Customer",
    subject: clampString(input.subject || "General Inquiry", FIRESTORE_LIMITS.subject) || "General Inquiry",
    message: clampString(input.message, FIRESTORE_LIMITS.message),
    department,
    status: "NEW" as const,
  };

  const check = validateInquiryCreatePayload(inquiryData, user.uid);
  if (!check.valid) return;

  const path = `inquiries/${inquiryId}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, "inquiries", inquiryId), {
      ...inquiryData,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, "inquiries", inquiryId, "private", "info"), {
      ownerUid: user.uid,
      email: clampString(user.email, FIRESTORE_LIMITS.email),
      phone: clampString(input.phone || "", FIRESTORE_LIMITS.phone),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function saveFeedbackToFirestore(
  user: User,
  input: FeedbackMirrorInput
): Promise<void> {
  if (!user.emailVerified || !isValidDocId(user.uid)) return;
  await ensureUserProfile(user);

  const feedbackId = sanitizeDocId(
    input.feedbackId || `fb_${input.productId}_${Date.now()}`,
    "fb"
  );
  const safeProductId = sanitizeDocId(input.productId, "prod");
  const payload = {
    ownerUid: user.uid,
    productId: safeProductId,
    authorName: clampString(input.authorName || user.displayName || "Customer", FIRESTORE_LIMITS.displayName) || "Customer",
    rating: Math.max(1, Math.min(5, Math.round(Number(input.rating || 5)))),
    comment: clampString(input.comment, FIRESTORE_LIMITS.comment),
    isApproved: false as const,
    showOnHome: false as const,
    helpfulCount: 0 as const,
  };

  const check = validateFeedbackCreatePayload(payload, user.uid);
  if (!check.valid) return;

  const path = `feedbacks/${feedbackId}`;
  try {
    await setDoc(doc(db, "feedbacks", feedbackId), {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function toggleFeedbackHelpfulVoteInFirestore(
  user: User,
  feedbackId: string
): Promise<boolean> {
  if (!user.emailVerified || !isValidDocId(user.uid)) return false;
  const safeId = sanitizeDocId(feedbackId, "fb");
  const feedbackRef = doc(db, "feedbacks", safeId);
  const voteRef = doc(db, "feedbacks", safeId, "helpfulVotes", user.uid);
  const path = `feedbacks/${safeId}/helpfulVotes/${user.uid}`;

  try {
    const [feedbackSnap, voteSnap] = await Promise.all([getDoc(feedbackRef), getDoc(voteRef)]);
    if (!feedbackSnap.exists() || feedbackSnap.data()?.isApproved !== true) {
      return false;
    }

    const batch = writeBatch(db);
    if (voteSnap.exists()) {
      batch.delete(voteRef);
      batch.update(feedbackRef, {
        helpfulCount: increment(-1),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(voteRef, {
        voterUid: user.uid,
        feedbackId: safeId,
        createdAt: serverTimestamp(),
      });
      batch.update(feedbackRef, {
        helpfulCount: increment(1),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchActiveBrandsFromFirestore(): Promise<FirestoreBrandRecord[]> {
  const path = "brands";
  try {
    const q = query(
      collection(db, "brands"),
      where("isActive", "==", true),
      orderBy("displayOrder", "asc"),
      limit(50)
    );
    const snapshot = await getDocs(q);
    return snapshot.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        brandKey: String(data?.brandKey || d.id),
        name: String(data?.name || ""),
        slug: String(data?.slug || d.id),
        logoUrl: sanitizeSafeUrl(data?.logoUrl || ""),
        websiteUrl: clampString(data?.websiteUrl || "", FIRESTORE_LIMITS.url),
        description: String(data?.description || ""),
        displayOrder: Number(data?.displayOrder || 0),
        isFeatured: Boolean(data?.isFeatured),
        isActive: Boolean(data?.isActive),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
