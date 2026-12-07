export interface ProductBundleOffer {
  id: string;
  title: string;
  includedItems: string[];
  bundlePrice: number; // in USD base
  originalBundlePrice: number; // in USD base
  conditionDescription: string;
  badgeText?: string;
  enabled: boolean;
}

export type DesignPublishStatus = "published" | "pending_approval" | "draft" | "rejected";

export interface ColorVariantMedia {
  name: string;
  hex: string;
  previewImage?: string;
  mediaType?: "image" | "video";
  videoUrl?: string;
  model3dUrl?: string;
}

export interface ProductPageDesignConfig {
  productId: string;
  status: DesignPublishStatus;
  designedBy: string; // user email / name
  designerRole: string; // e.g. "designer", "product_manager", "vendor", "admin"
  submittedAt: string;
  approvedBy?: string;
  approvedAt?: string;
  rejectionReason?: string;
  heroHeadline?: string;
  heroSubheadline?: string;
  themeVibe?: "modern" | "atelier" | "minimalist" | "scandinavian";
  promotionalRibbon?: string;
  storyHeading?: string;
  storyNarrative?: string;
  customMaterialBadge?: string;
  bundleOffer?: ProductBundleOffer | null;
  customColors?: ColorVariantMedia[];
  videoUrl?: string;
  model3dUrl?: string;
}

export interface ApprovalDelegationSettings {
  delegationMode: "ADMIN_ONLY" | "ASSIGNED_ROLES" | "ASSIGNED_ACCOUNTS";
  allowedRoles: string[]; // e.g. ["admin", "product_manager", "lead_designer"]
  assignedAccounts: string[]; // e.g. emails like "manager@innovistafabriconix.lk"
  requireTwoSignoffs: boolean;
  updatedAt: string;
  updatedBy: string;
}

export const DEFAULT_APPROVAL_SETTINGS: ApprovalDelegationSettings = {
  delegationMode: "ASSIGNED_ROLES",
  allowedRoles: ["admin", "product_manager", "catalogue_manager"],
  assignedAccounts: ["admin@innovistafabriconix.lk", "curator@innovistafabriconix.lk"],
  requireTwoSignoffs: false,
  updatedAt: new Date().toISOString(),
  updatedBy: "System",
};

export function canAccountDesignProduct(role?: string | null): boolean {
  if (!role) return false;
  const clean = role.trim().toLowerCase();
  return (
    clean === "admin" ||
    clean === "designer" ||
    clean === "lead_designer" ||
    clean === "product_manager" ||
    clean === "catalogue_manager" ||
    clean === "catalog_manager" ||
    clean === "vendor" ||
    clean === "staff"
  );
}

export function canAccountApproveDesign(
  role?: string | null,
  userEmail?: string | null,
  settings: ApprovalDelegationSettings = DEFAULT_APPROVAL_SETTINGS
): boolean {
  if (!role) return false;
  const cleanRole = role.trim().toLowerCase();
  const cleanEmail = (userEmail || "").trim().toLowerCase();

  // Super Admin can always approve
  if (cleanRole === "admin") return true;

  if (settings.delegationMode === "ADMIN_ONLY") {
    return cleanRole === "admin";
  }

  if (settings.delegationMode === "ASSIGNED_ROLES") {
    return settings.allowedRoles.map((r) => r.toLowerCase()).includes(cleanRole);
  }

  if (settings.delegationMode === "ASSIGNED_ACCOUNTS") {
    return (
      cleanRole === "admin" ||
      settings.assignedAccounts.map((e) => e.toLowerCase()).includes(cleanEmail)
    );
  }

  return cleanRole === "admin";
}

export function computeBundleSavings(bundle: ProductBundleOffer): {
  savingsAmount: number;
  savingsPercent: number;
} {
  const orig = Number(bundle.originalBundlePrice) || 0;
  const curr = Number(bundle.bundlePrice) || 0;
  if (orig <= curr || orig === 0) {
    return { savingsAmount: 0, savingsPercent: 0 };
  }
  const savingsAmount = orig - curr;
  const savingsPercent = Math.round((savingsAmount / orig) * 100);
  return { savingsAmount, savingsPercent };
}
