export type UserRole =
  | "admin"
  | "staff"
  | "product_manager"
  | "catalogue_manager"
  | "customer";

export type OperatorRole =
  | "admin"
  | "staff"
  | "product_manager"
  | "catalogue_manager";

export const OPERATOR_ROLES: readonly OperatorRole[] = [
  "admin",
  "staff",
  "product_manager",
  "catalogue_manager",
];

export const SLIDESHOW_MANAGER_ROLES: readonly OperatorRole[] = [
  "admin",
  "staff",
  "product_manager",
  "catalogue_manager",
];

export function normalizeUserRole(raw?: string | null): UserRole {
  const clean = typeof raw === "string" ? raw.trim().toLowerCase() : "";
  if (
    clean === "admin" ||
    clean === "staff" ||
    clean === "product_manager" ||
    clean === "catalogue_manager"
  ) {
    return clean;
  }
  if (clean === "catalog_manager") {
    return "catalogue_manager";
  }
  return "customer";
}

export function isOperatorRole(raw?: string | null): raw is OperatorRole {
  const normalized = normalizeUserRole(raw);
  return (
    normalized === "admin" ||
    normalized === "staff" ||
    normalized === "product_manager" ||
    normalized === "catalogue_manager"
  );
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
    case "staff":
      return "Showroom Staff";
    default:
      return "Client";
  }
}
