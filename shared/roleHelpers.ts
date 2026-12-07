export type UserRole =
  | "admin"
  | "staff"
  | "product_manager"
  | "catalogue_manager"
  | "advertising_manager"
  | "designer"
  | "vendor"
  | "customer";

export type OperatorRole =
  | "admin"
  | "staff"
  | "product_manager"
  | "catalogue_manager"
  | "advertising_manager";

export const OPERATOR_ROLES: readonly OperatorRole[] = [
  "admin",
  "staff",
  "product_manager",
  "catalogue_manager",
  "advertising_manager",
];

export const SLIDESHOW_MANAGER_ROLES: readonly OperatorRole[] = [
  "admin",
  "staff",
  "product_manager",
  "catalogue_manager",
  "advertising_manager",
];

export function normalizeUserRole(raw?: string | null): UserRole {
  const clean = typeof raw === "string" ? raw.trim().toLowerCase() : "";
  if (
    clean === "admin" ||
    clean === "staff" ||
    clean === "product_manager" ||
    clean === "catalogue_manager" ||
    clean === "advertising_manager" ||
    clean === "designer" ||
    clean === "vendor"
  ) {
    return clean;
  }
  if (clean === "lead_designer" || clean === "curator") {
    return "designer";
  }
  if (clean === "catalog_manager") {
    return "catalogue_manager";
  }
  if (clean === "ad_manager" || clean === "ads_manager" || clean === "advertising") {
    return "advertising_manager";
  }
  return "customer";
}

export function isOperatorRole(raw?: string | null): raw is OperatorRole {
  const normalized = normalizeUserRole(raw);
  return (
    normalized === "admin" ||
    normalized === "staff" ||
    normalized === "product_manager" ||
    normalized === "catalogue_manager" ||
    normalized === "advertising_manager"
  );
}

export function isAdminPublisherRole(raw?: string | null): boolean {
  return normalizeUserRole(raw) === "admin";
}

export function isCatalogSlideshowManagerRole(raw?: string | null): boolean {
  return isOperatorRole(raw);
}

export function formatRoleLabel(raw?: string | null): string {
  switch (normalizeUserRole(raw)) {
    case "admin":
      return "Administrator";
    case "product_manager":
      return "Product Manager";
    case "catalogue_manager":
      return "Catalogue Manager";
    case "advertising_manager":
      return "Advertising Manager";
    case "designer":
      return "Design Curator";
    case "vendor":
      return "Showroom Partner";
    case "staff":
      return "Showroom Staff";
    default:
      return "Client";
  }
}

