export const FIRESTORE_LIMITS = {
  id: 128,
  slug: 120,
  productSlug: 160,
  sku: 80,
  code: 64,
  displayName: 120,
  customerName: 160,
  productTitle: 200,
  category: 120,
  brand: 120,
  selectedColor: 80,
  discountDisplay: 80,
  badge: 64,
  title: 160,
  email: 254,
  phone: 40,
  company: 160,
  address: 500,
  shippingAddress: 600,
  city: 120,
  country: 120,
  zone: 120,
  timeWindow: 64,
  note: 240,
  slotNotes: 500,
  orderNotes: 1000,
  description: 1000,
  subject: 240,
  message: 4000,
  comment: 2000,
  settingValue: 4000,
  settingCategory: 80,
  auditAction: 120,
  auditDetails: 2000,
  url: 2048,
  maxQuantityCart: 1000,
  maxQuantityOrder: 10000,
  maxAmount: 1_000_000_000,
  maxHelpfulCount: 10_000_000,
  maxDisplayOrder: 100_000,
  maxOrderItemsPerBatch: 50,
} as const;

export const FIRESTORE_PATTERNS = {
  id: /^[a-zA-Z0-9_-]{1,128}$/,
  code: /^[a-zA-Z0-9_-]{3,64}$/,
  promoCode: /^[a-zA-Z0-9_-]{1,64}$/,
  slug: /^[a-z0-9-]+$/,
  email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  optionalEmail: /^(|[^\s@]+@[^\s@]+\.[^\s@]+)$/,
  safeUrl: /^(|\/[^/].*|https?:\/\/.+)$/,
  optionalHttpUrl: /^(|https?:\/\/.+)$/,
  date: /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/,
  optionalDate: /^(|[0-9]{4}-[0-9]{2}-[0-9]{2})$/,
} as const;

export const ORDER_STATUSES = [
  'PENDING',
  'CONFIRMED',
  'PROCESSING',
  'SHIPPED',
  'DELIVERED',
  'CANCELLED',
  'REFUNDED',
] as const;

export const PAYMENT_STATUSES = ['UNPAID', 'PENDING', 'PAID', 'FAILED', 'REFUNDED'] as const;
export const CURRENCIES = ['USD', 'LKR'] as const;
export const INQUIRY_DEPARTMENTS = ['GENERAL', 'SALES', 'CORPORATE', 'SUPPORT', 'DELIVERY', 'WARRANTY'] as const;
export const INQUIRY_STATUSES = ['NEW', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'] as const;
export const DELIVERY_SLOT_STATUSES = ['REQUESTED', 'CONFIRMED', 'COMPLETED', 'CANCELLED'] as const;
export const PROMO_CLAIM_STATUSES = ['CLAIMED', 'REDEEMED', 'EXPIRED'] as const;
export const TERMINAL_ORDER_STATUSES = ['DELIVERED', 'CANCELLED', 'REFUNDED'] as const;
export const TERMINAL_INQUIRY_STATUSES = ['RESOLVED', 'CLOSED'] as const;
export const TERMINAL_SLOT_STATUSES = ['COMPLETED', 'CANCELLED'] as const;
export const TERMINAL_CLAIM_STATUSES = ['REDEEMED', 'EXPIRED'] as const;

export interface ValidationResult {
  valid: boolean;
  error?: string;
}

export function isValidDocId(value: unknown): value is string {
  return typeof value === 'string' && FIRESTORE_PATTERNS.id.test(value);
}

export function sanitizeDocId(raw: string, fallbackPrefix = 'doc'): string {
  const cleaned = String(raw ?? '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, FIRESTORE_LIMITS.id);
  if (cleaned.length >= 1) {
    return cleaned;
  }
  return `${fallbackPrefix}_${Date.now()}`.slice(0, FIRESTORE_LIMITS.id);
}

export function clampString(value: unknown, maxLen: number): string {
  return String(value ?? '').trim().slice(0, maxLen);
}

export function sanitizeSafeUrl(value: unknown): string {
  const trimmed = clampString(value, FIRESTORE_LIMITS.url);
  if (!trimmed) return '';
  return FIRESTORE_PATTERNS.safeUrl.test(trimmed) ? trimmed : '';
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function hasExactKeys(record: Record<string, unknown>, allowed: readonly string[]): boolean {
  const keys = Object.keys(record);
  if (keys.length !== allowed.length) return false;
  const set = new Set(allowed);
  return keys.every((k) => set.has(k));
}

function isNonEmptyBoundedString(value: unknown, maxLen: number, minLen = 1): value is string {
  return typeof value === 'string' && value.length >= minLen && value.length <= maxLen;
}

function isBoundedString(value: unknown, maxLen: number): value is string {
  return typeof value === 'string' && value.length <= maxLen;
}

function isFiniteRangeNumber(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
}

function isFiniteRangeInt(value: unknown, min: number, max: number): value is number {
  return isFiniteRangeNumber(value, min, max) && Number.isInteger(value);
}

export function validateUserProfilePayload(
  payload: unknown,
  authUid: string
): ValidationResult {
  if (!isPlainRecord(payload)) return { valid: false, error: 'Invalid profile object' };
  const allowed = ['uid', 'displayName', 'photoUrl'];
  if (!hasExactKeys(payload, allowed)) {
    return { valid: false, error: 'Profile contains unexpected or missing fields' };
  }
  if (!isValidDocId(payload.uid) || payload.uid !== authUid) {
    return { valid: false, error: 'Profile uid must match authenticated user' };
  }
  if (!isNonEmptyBoundedString(payload.displayName, FIRESTORE_LIMITS.displayName)) {
    return { valid: false, error: 'Invalid displayName length' };
  }
  if (!isBoundedString(payload.photoUrl, FIRESTORE_LIMITS.url) || !FIRESTORE_PATTERNS.safeUrl.test(payload.photoUrl)) {
    return { valid: false, error: 'Invalid photoUrl' };
  }
  return { valid: true };
}

export function validateUserPrivateInfoPayload(
  payload: unknown,
  authUid: string,
  authEmail: string | null
): ValidationResult {
  if (!isPlainRecord(payload)) return { valid: false, error: 'Invalid private info object' };
  const allowed = ['uid', 'email', 'phone', 'company', 'address'];
  if (!hasExactKeys(payload, allowed)) {
    return { valid: false, error: 'Private info contains unexpected or missing fields' };
  }
  if (!isValidDocId(payload.uid) || payload.uid !== authUid) {
    return { valid: false, error: 'Private info uid must match authenticated user' };
  }
  if (!isBoundedString(payload.email, FIRESTORE_LIMITS.email) || !FIRESTORE_PATTERNS.optionalEmail.test(payload.email)) {
    return { valid: false, error: 'Invalid email format' };
  }
  if (payload.email !== '' && authEmail && payload.email !== authEmail) {
    return { valid: false, error: 'Email must match verified authentication email' };
  }
  if (!isBoundedString(payload.phone, FIRESTORE_LIMITS.phone)) return { valid: false, error: 'Invalid phone' };
  if (!isBoundedString(payload.company, FIRESTORE_LIMITS.company)) return { valid: false, error: 'Invalid company' };
  if (!isBoundedString(payload.address, FIRESTORE_LIMITS.address)) return { valid: false, error: 'Invalid address' };
  return { valid: true };
}

export function validateWishlistPayload(payload: unknown, authUid: string): ValidationResult {
  if (!isPlainRecord(payload)) return { valid: false, error: 'Invalid wishlist object' };
  if (!hasExactKeys(payload, ['uid', 'productId', 'productTitle'])) {
    return { valid: false, error: 'Wishlist item contains unexpected or missing fields' };
  }
  if (!isValidDocId(payload.uid) || payload.uid !== authUid) return { valid: false, error: 'Invalid uid' };
  if (!isValidDocId(payload.productId)) return { valid: false, error: 'Invalid productId' };
  if (!isNonEmptyBoundedString(payload.productTitle, FIRESTORE_LIMITS.productTitle)) {
    return { valid: false, error: 'Invalid productTitle' };
  }
  return { valid: true };
}

export function validateCartItemPayload(payload: unknown, authUid: string): ValidationResult {
  if (!isPlainRecord(payload)) return { valid: false, error: 'Invalid cart item object' };
  if (
    !hasExactKeys(payload, [
      'uid',
      'productId',
      'productName',
      'selectedColor',
      'quantity',
      'unitPrice',
      'imageUrl',
    ])
  ) {
    return { valid: false, error: 'Cart item contains unexpected or missing fields' };
  }
  if (!isValidDocId(payload.uid) || payload.uid !== authUid) return { valid: false, error: 'Invalid uid' };
  if (!isValidDocId(payload.productId)) return { valid: false, error: 'Invalid productId' };
  if (!isNonEmptyBoundedString(payload.productName, FIRESTORE_LIMITS.productTitle)) {
    return { valid: false, error: 'Invalid productName' };
  }
  if (!isBoundedString(payload.selectedColor, FIRESTORE_LIMITS.selectedColor)) {
    return { valid: false, error: 'Invalid selectedColor' };
  }
  if (!isFiniteRangeInt(payload.quantity, 1, FIRESTORE_LIMITS.maxQuantityCart)) {
    return { valid: false, error: 'Invalid quantity' };
  }
  if (!isFiniteRangeNumber(payload.unitPrice, 0, FIRESTORE_LIMITS.maxAmount)) {
    return { valid: false, error: 'Invalid unitPrice' };
  }
  if (!isBoundedString(payload.imageUrl, FIRESTORE_LIMITS.url) || !FIRESTORE_PATTERNS.safeUrl.test(payload.imageUrl)) {
    return { valid: false, error: 'Invalid imageUrl' };
  }
  return { valid: true };
}

export function validateOrderCreatePayload(payload: unknown, authUid: string): ValidationResult {
  if (!isPlainRecord(payload)) return { valid: false, error: 'Invalid order object' };
  const allowed = [
    'orderNumber',
    'ownerUid',
    'customerName',
    'orderStatus',
    'paymentStatus',
    'currency',
    'totalAmount',
    'itemsCount',
    'shippingCity',
    'shippingCountry',
    'notes',
  ];
  if (!hasExactKeys(payload, allowed)) {
    return { valid: false, error: 'Order contains unexpected or missing fields' };
  }
  if (!isNonEmptyBoundedString(payload.orderNumber, FIRESTORE_LIMITS.code, 3) || !FIRESTORE_PATTERNS.code.test(payload.orderNumber)) {
    return { valid: false, error: 'Invalid orderNumber' };
  }
  if (!isValidDocId(payload.ownerUid) || payload.ownerUid !== authUid) return { valid: false, error: 'Invalid ownerUid' };
  if (!isNonEmptyBoundedString(payload.customerName, FIRESTORE_LIMITS.customerName)) {
    return { valid: false, error: 'Invalid customerName' };
  }
  if (payload.orderStatus !== 'PENDING') return { valid: false, error: 'New orders must start in PENDING status' };
  if (payload.paymentStatus !== 'UNPAID') return { valid: false, error: 'New orders must start in UNPAID status' };
  if (typeof payload.currency !== 'string' || !(CURRENCIES as readonly string[]).includes(payload.currency)) {
    return { valid: false, error: 'Invalid currency' };
  }
  if (!isFiniteRangeNumber(payload.totalAmount, 0, FIRESTORE_LIMITS.maxAmount)) {
    return { valid: false, error: 'Invalid totalAmount' };
  }
  if (!isFiniteRangeInt(payload.itemsCount, 0, FIRESTORE_LIMITS.maxQuantityOrder)) {
    return { valid: false, error: 'Invalid itemsCount' };
  }
  if (!isBoundedString(payload.shippingCity, FIRESTORE_LIMITS.city)) return { valid: false, error: 'Invalid shippingCity' };
  if (!isBoundedString(payload.shippingCountry, FIRESTORE_LIMITS.country)) return { valid: false, error: 'Invalid shippingCountry' };
  if (!isBoundedString(payload.notes, FIRESTORE_LIMITS.orderNotes)) return { valid: false, error: 'Invalid notes' };
  return { valid: true };
}

export function validateInquiryCreatePayload(payload: unknown, authUid: string): ValidationResult {
  if (!isPlainRecord(payload)) return { valid: false, error: 'Invalid inquiry object' };
  const allowed = ['ownerUid', 'inquiryCode', 'name', 'subject', 'message', 'department', 'status'];
  if (!hasExactKeys(payload, allowed)) {
    return { valid: false, error: 'Inquiry contains unexpected or missing fields' };
  }
  if (!isValidDocId(payload.ownerUid) || payload.ownerUid !== authUid) return { valid: false, error: 'Invalid ownerUid' };
  if (!isNonEmptyBoundedString(payload.inquiryCode, FIRESTORE_LIMITS.code, 3) || !FIRESTORE_PATTERNS.code.test(payload.inquiryCode)) {
    return { valid: false, error: 'Invalid inquiryCode' };
  }
  if (!isNonEmptyBoundedString(payload.name, FIRESTORE_LIMITS.customerName)) return { valid: false, error: 'Invalid name' };
  if (!isNonEmptyBoundedString(payload.subject, FIRESTORE_LIMITS.subject)) return { valid: false, error: 'Invalid subject' };
  if (!isNonEmptyBoundedString(payload.message, FIRESTORE_LIMITS.message)) return { valid: false, error: 'Invalid message' };
  if (typeof payload.department !== 'string' || !(INQUIRY_DEPARTMENTS as readonly string[]).includes(payload.department)) {
    return { valid: false, error: 'Invalid department' };
  }
  if (payload.status !== 'NEW') return { valid: false, error: 'New inquiries must start in NEW status' };
  return { valid: true };
}

export function validateFeedbackCreatePayload(payload: unknown, authUid: string): ValidationResult {
  if (!isPlainRecord(payload)) return { valid: false, error: 'Invalid feedback object' };
  const allowed = ['ownerUid', 'productId', 'authorName', 'rating', 'comment', 'isApproved', 'showOnHome', 'helpfulCount'];
  if (!hasExactKeys(payload, allowed)) {
    return { valid: false, error: 'Feedback contains unexpected or missing fields' };
  }
  if (!isValidDocId(payload.ownerUid) || payload.ownerUid !== authUid) return { valid: false, error: 'Invalid ownerUid' };
  if (!isValidDocId(payload.productId)) return { valid: false, error: 'Invalid productId' };
  if (!isNonEmptyBoundedString(payload.authorName, FIRESTORE_LIMITS.displayName)) return { valid: false, error: 'Invalid authorName' };
  if (!isFiniteRangeInt(payload.rating, 1, 5)) return { valid: false, error: 'Rating must be an integer 1-5' };
  if (!isNonEmptyBoundedString(payload.comment, FIRESTORE_LIMITS.comment)) return { valid: false, error: 'Invalid comment' };
  if (payload.isApproved !== false) return { valid: false, error: 'New feedback cannot be pre-approved' };
  if (payload.showOnHome !== false) return { valid: false, error: 'New feedback cannot be pre-featured' };
  if (payload.helpfulCount !== 0) return { valid: false, error: 'New feedback helpfulCount must start at 0' };
  return { valid: true };
}

export function validatePromoClaimCreatePayload(payload: unknown, authUid: string): ValidationResult {
  if (!isPlainRecord(payload)) return { valid: false, error: 'Invalid promo claim object' };
  const allowed = ['uid', 'promoCardId', 'promoCode', 'discountDisplay', 'discountLkr', 'status'];
  if (!hasExactKeys(payload, allowed)) {
    return { valid: false, error: 'Promo claim contains unexpected or missing fields' };
  }
  if (!isValidDocId(payload.uid) || payload.uid !== authUid) return { valid: false, error: 'Invalid uid' };
  if (!isValidDocId(payload.promoCardId)) return { valid: false, error: 'Invalid promoCardId' };
  if (!isNonEmptyBoundedString(payload.promoCode, FIRESTORE_LIMITS.code)) return { valid: false, error: 'Invalid promoCode' };
  if (!isNonEmptyBoundedString(payload.discountDisplay, FIRESTORE_LIMITS.discountDisplay)) {
    return { valid: false, error: 'Invalid discountDisplay' };
  }
  if (!isFiniteRangeNumber(payload.discountLkr, 0, FIRESTORE_LIMITS.maxAmount)) {
    return { valid: false, error: 'Invalid discountLkr' };
  }
  if (payload.status !== 'CLAIMED') return { valid: false, error: 'New promo claims must start in CLAIMED status' };
  return { valid: true };
}

export function validateDeliverySlotCreatePayload(payload: unknown, authUid: string): ValidationResult {
  if (!isPlainRecord(payload)) return { valid: false, error: 'Invalid delivery slot object' };
  const allowed = ['uid', 'reservationCode', 'orderNumber', 'preferredDate', 'timeWindow', 'zone', 'notes', 'status'];
  if (!hasExactKeys(payload, allowed)) {
    return { valid: false, error: 'Delivery slot contains unexpected or missing fields' };
  }
  if (!isValidDocId(payload.uid) || payload.uid !== authUid) return { valid: false, error: 'Invalid uid' };
  if (!isNonEmptyBoundedString(payload.reservationCode, FIRESTORE_LIMITS.code, 3) || !FIRESTORE_PATTERNS.code.test(payload.reservationCode)) {
    return { valid: false, error: 'Invalid reservationCode' };
  }
  if (!isNonEmptyBoundedString(payload.orderNumber, FIRESTORE_LIMITS.code)) return { valid: false, error: 'Invalid orderNumber' };
  if (typeof payload.preferredDate !== 'string' || !FIRESTORE_PATTERNS.date.test(payload.preferredDate)) {
    return { valid: false, error: 'Invalid preferredDate (YYYY-MM-DD)' };
  }
  if (!isNonEmptyBoundedString(payload.timeWindow, FIRESTORE_LIMITS.timeWindow)) return { valid: false, error: 'Invalid timeWindow' };
  if (!isNonEmptyBoundedString(payload.zone, FIRESTORE_LIMITS.zone)) return { valid: false, error: 'Invalid zone' };
  if (!isBoundedString(payload.notes, FIRESTORE_LIMITS.slotNotes)) return { valid: false, error: 'Invalid notes' };
  if (payload.status !== 'REQUESTED') return { valid: false, error: 'New delivery slots must start in REQUESTED status' };
  return { valid: true };
}
