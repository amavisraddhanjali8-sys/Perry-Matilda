import { isOperatorRole, normalizeUserRole, type UserRole } from "./roleHelpers.ts";

export type AccountPortalKind = "client" | "supplier";

export interface PrimaryNavItem {
  label: string;
  to: string;
  badge?: string;
}

export interface VisitorPortalFeature {
  id: string;
  title: string;
  summary: string;
  highlight: string;
  iconName:
    | "Box"
    | "Calendar"
    | "Palette"
    | "Star"
    | "Layers"
    | "ShoppingBag"
    | "FileSpreadsheet"
    | "Lock"
    | "ShieldCheck"
    | "Clock"
    | "GitCompare"
    | "Package";
}

export const CLIENT_PORTAL_FEATURES: readonly VisitorPortalFeature[] = [
  {
    id: "client-room-plan",
    title: "3D Room Planner & Finish Compare",
    summary:
      "Save 3D spatial room layouts, compare timber and upholstery finishes side by side, and approve revisions online.",
    highlight: "Interactive 3D Workspace",
    iconName: "Box",
  },
  {
    id: "client-consultations",
    title: "Remote Consults & Studio Visits",
    summary:
      "Book one-on-one video consultations or Nawala showroom appointments with real-time slot confirmation.",
    highlight: "Priority Scheduling",
    iconName: "Calendar",
  },
  {
    id: "client-samples",
    title: "Material Sample Loans & Stock Check",
    summary:
      "Reserve fabric, leather, and aluminium swatches delivered to your door and verify live inventory before ordering.",
    highlight: "Live Catalog Stock",
    iconName: "Palette",
  },
  {
    id: "client-care",
    title: "Major Projects, Reviews & Care Desk",
    summary:
      "Track custom fit-out projects, log after-sales care tickets, and publish verified client reviews and testimonials.",
    highlight: "Dedicated Support",
    iconName: "Star",
  },
  {
    id: "client-budgets",
    title: "CAD / BIM Specs & 3-Option Budgets",
    summary:
      "Download technical drawings and certifications and compare Good, Better, and Best tiered project packages.",
    highlight: "Specification Vault",
    iconName: "Layers",
  },
  {
    id: "client-orders",
    title: "Saved Carts, Vouchers & Order Tracking",
    summary:
      "Keep quotation carts synced across devices, claim member promo vouchers, and follow every fabrication milestone.",
    highlight: "Member Privileges",
    iconName: "ShoppingBag",
  },
];

export const SUPPLIER_PORTAL_FEATURES: readonly VisitorPortalFeature[] = [
  {
    id: "supplier-rfq-builder",
    title: "Visual RFQ & Quotation Builder",
    summary:
      "Link live catalog products, attach requested services, and upload custom requirement photos in one structured brief.",
    highlight: "Image-Rich RFQs",
    iconName: "FileSpreadsheet",
  },
  {
    id: "supplier-edit-lock",
    title: "Draft Editing & Admin Review Lock",
    summary:
      "Save drafts, edit before submitting, and re-edit submitted RFQs freely until an authorized admin opens your submission.",
    highlight: "Audit-Protected",
    iconName: "Lock",
  },
  {
    id: "supplier-onboarding",
    title: "Supplier Onboarding & Document Vault",
    summary:
      "Submit company registration, tax compliance certificates, and factory capabilities for verified trade accreditation.",
    highlight: "Verified Partner",
    iconName: "ShieldCheck",
  },
  {
    id: "supplier-stock-hold",
    title: "Stock Holds & Special Sourcing Orders",
    summary:
      "Place timed inventory reservations for active tenders and coordinate bespoke manufacturing allocations directly.",
    highlight: "Allocation Control",
    iconName: "Clock",
  },
  {
    id: "supplier-substitutions",
    title: "SKU Substitutions & Quote Revisions",
    summary:
      "Propose equivalent specification SKUs, issue revised commercial pricing, and track approval decisions live.",
    highlight: "Commercial Review",
    iconName: "GitCompare",
  },
  {
    id: "supplier-milestones",
    title: "Production Milestones & Trade Offers",
    summary:
      "Report manufacturing milestones, manage B2B spare parts requests, and submit trade collections for storefront publication.",
    highlight: "Partner Operations",
    iconName: "Package",
  },
];

/**
 * Returns whether the given role belongs to a registered Supplier account.
 */
export function isSupplierRole(raw?: string | null): boolean {
  return normalizeUserRole(raw) === "vendor";
}

/**
 * Returns whether the given role belongs to a registered Client account.
 */
export function isClientRole(raw?: string | null): boolean {
  const normalized = normalizeUserRole(raw);
  return normalized === "customer" || normalized === "designer";
}

/**
 * Safely allowlists self-registration account types to either "customer" (Client)
 * or "vendor" (Supplier). Never permits privilege escalation to operator/admin roles.
 */
export function resolveSelfRegistrationRole(raw?: string | null): "customer" | "vendor" {
  const clean = typeof raw === "string" ? raw.trim().toLowerCase() : "";
  if (clean === "supplier" || clean === "vendor" || clean === "partner") {
    return "vendor";
  }
  return "customer";
}

/**
 * Parses ?portal=client|supplier or ?choose=client|supplier from a query string.
 */
export function parsePortalKindFromSearch(search: string): AccountPortalKind | null {
  const params = new URLSearchParams(search.startsWith("?") ? search : `?${search}`);
  const raw = (params.get("portal") || params.get("choose") || params.get("account") || "")
    .trim()
    .toLowerCase();
  if (raw === "supplier" || raw === "vendor") return "supplier";
  if (raw === "client" || raw === "customer") return "client";
  return null;
}

/**
 * Builds a clean login or signup link scoped to Client or Supplier onboarding.
 */
export function buildPortalAuthUrl(
  portal: AccountPortalKind,
  mode: "login" | "signup",
  redirectPath?: string
): string {
  const defaultRedirect = portal === "supplier" ? "/suppliers" : "/customers";
  const safeRedirect =
    redirectPath && redirectPath.startsWith("/") && !redirectPath.startsWith("//")
      ? redirectPath
      : defaultRedirect;
  const params = new URLSearchParams();
  params.set("portal", portal);
  params.set("mode", mode);
  params.set("redirect", safeRedirect);
  return `/profile-login?${params.toString()}`;
}

/**
 * Computes primary top navigation links based on authentication & role:
 * - Visitors (not logged in): see "Visitor Lounge" instead of separate Customers/Suppliers tabs
 * - Registered Clients: see "Customers" tab
 * - Registered Suppliers: see "Suppliers" tab
 * - Operators / Admins: see both "Customers" and "Suppliers" tabs
 */
export function getPrimaryNavLinks(
  isLoggedIn: boolean,
  role?: UserRole | string | null
): PrimaryNavItem[] {
  const baseStart: PrimaryNavItem[] = [
    { label: "Home", to: "/" },
    { label: "Shop", to: "/shop" },
    { label: "Services", to: "/services" },
  ];
  const baseEnd: PrimaryNavItem[] = [{ label: "Deals", to: "/deals", badge: "HOT" }];

  if (!isLoggedIn) {
    return [...baseStart, { label: "Visitor Lounge", to: "/visitor-lounge" }, ...baseEnd];
  }

  const normalized = normalizeUserRole(role);
  if (isOperatorRole(normalized)) {
    return [
      ...baseStart,
      { label: "Customers", to: "/customers" },
      { label: "Suppliers", to: "/suppliers" },
      ...baseEnd,
    ];
  }

  if (normalized === "vendor") {
    return [...baseStart, { label: "Suppliers", to: "/suppliers" }, ...baseEnd];
  }

  return [...baseStart, { label: "Customers", to: "/customers" }, ...baseEnd];
}

/**
 * Determines whether the current session may access the Customers or Suppliers hub directly.
 */
export function canAccessAccountPortal(
  target: AccountPortalKind,
  isLoggedIn: boolean,
  role?: UserRole | string | null
): boolean {
  if (!isLoggedIn) return false;
  const normalized = normalizeUserRole(role);
  if (isOperatorRole(normalized)) return true;
  if (target === "supplier") return normalized === "vendor";
  return normalized === "customer" || normalized === "designer";
}
