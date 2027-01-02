import { normalizeUserRole, type OperatorRole } from "./roleHelpers";

export interface PortalNavItem {
  key: string;
  label: string;
  path: string;
  matchPaths: string[];
}

export interface PortalNavGroup {
  key: string;
  label: string;
  items: PortalNavItem[];
}

export interface RolePortalMeta {
  role: OperatorRole;
  portalLabel: string;
  badgeLabel: string;
  accentHex: string;
  defaultHomeMode: string;
  allowedHomeModes: string[];
  directNavKeys: string[];
  groupedNav?: Array<{ key: string; label: string; itemKeys: string[] }>;
}

export const ALL_PORTAL_NAV_ITEMS: PortalNavItem[] = [
  {
    key: "overview",
    label: "Overview",
    path: "/admin-home",
    matchPaths: ["/admin-home", "/ManageAllAdmins", "/admin-register"],
  },
  {
    key: "designs",
    label: "Designs",
    path: "/ViewAllDesigns",
    matchPaths: ["/ViewAllDesigns", "/products/cms"],
  },
  {
    key: "add-design",
    label: "Add Design",
    path: "/DesignAdded",
    matchPaths: ["/DesignAdded"],
  },
  {
    key: "categories",
    label: "Categories",
    path: "/ProductCategoriesAdmin",
    matchPaths: ["/ProductCategoriesAdmin"],
  },
  {
    key: "customers",
    label: "Customers",
    path: "/CustomerManager",
    matchPaths: ["/CustomerManager"],
  },
  {
    key: "orders",
    label: "Orders",
    path: "/OrdermanageAdmin",
    matchPaths: ["/OrdermanageAdmin"],
  },
  {
    key: "projects",
    label: "Projects",
    path: "/AddProjects",
    matchPaths: ["/AddProjects"],
  },
  {
    key: "feedback",
    label: "Feedback",
    path: "/AdminFeedback",
    matchPaths: ["/AdminFeedback"],
  },
  {
    key: "about-cms",
    label: "About",
    path: "/EditVisionMission",
    matchPaths: ["/EditVisionMission"],
  },
  {
    key: "ads",
    label: "Ads",
    path: "/PageAdsAdmin",
    matchPaths: ["/PageAdsAdmin"],
  },
  {
    key: "portals",
    label: "Portals",
    path: "/PortalsAdmin",
    matchPaths: ["/PortalsAdmin"],
  },
  {
    key: "blogs",
    label: "Blogs",
    path: "/BlogsAdmin",
    matchPaths: ["/BlogsAdmin"],
  },
  {
    key: "chatbot",
    label: "Chatbot",
    path: "/ChatbotAdmin",
    matchPaths: ["/ChatbotAdmin"],
  },
  {
    key: "approvals",
    label: "Approvals",
    path: "/AdminApprovals",
    matchPaths: ["/AdminApprovals"],
  },
  {
    key: "governance",
    label: "Governance",
    path: "/AdminGovernance",
    matchPaths: ["/AdminGovernance"],
  },
  {
    key: "vault",
    label: "Vault",
    path: "/AdminVault",
    matchPaths: ["/AdminVault"],
  },
  {
    key: "privacy",
    label: "Privacy",
    path: "/AdminPrivacy",
    matchPaths: ["/AdminPrivacy"],
  },
  {
    key: "inspection",
    label: "Inspection",
    path: "/AdminInspection",
    matchPaths: ["/AdminInspection"],
  },
  {
    key: "commerce",
    label: "Commerce",
    path: "/AdminCommerce",
    matchPaths: ["/AdminCommerce"],
  },
  {
    key: "finance",
    label: "Finance",
    path: "/AdminFinance",
    matchPaths: ["/AdminFinance"],
  },
  {
    key: "lifecycle",
    label: "Lifecycle",
    path: "/AdminLifecycle",
    matchPaths: ["/AdminLifecycle"],
  },
  {
    key: "crm-comms",
    label: "CRM",
    path: "/AdminCrmComms",
    matchPaths: ["/AdminCrmComms"],
  },
  {
    key: "security",
    label: "Security",
    path: "/AdminSecurity",
    matchPaths: ["/AdminSecurity"],
  },
  {
    key: "enterprise-ops",
    label: "Enterprise",
    path: "/AdminEnterpriseOps",
    matchPaths: ["/AdminEnterpriseOps"],
  },
  {
    key: "emails",
    label: "Emails",
    path: "/AdminEmails",
    matchPaths: ["/AdminEmails"],
  },
  {
    key: "service-centre",
    label: "Services",
    path: "/AdminServiceCentre",
    matchPaths: ["/AdminServiceCentre"],
  },
  {
    key: "advice-sourcing",
    label: "Sourcing",
    path: "/AdminAdviceSourcing",
    matchPaths: ["/AdminAdviceSourcing"],
  },
  {
    key: "care-projects",
    label: "Care",
    path: "/AdminCareProjects",
    matchPaths: ["/AdminCareProjects"],
  },
  {
    key: "operations-hub",
    label: "Operations",
    path: "/AdminOperations",
    matchPaths: ["/AdminOperations"],
  },
  {
    key: "seasonal-effects",
    label: "Seasonal",
    path: "/AdminSeasonalEffects",
    matchPaths: ["/AdminSeasonalEffects"],
  },
  {
    key: "account",
    label: "Account",
    path: "/AdminAccount",
    matchPaths: ["/AdminAccount"],
  },
  {
    key: "settings",
    label: "Settings",
    path: "/AdminSettings",
    matchPaths: ["/AdminSettings"],
  },
];

const NAV_BY_KEY = new Map<string, PortalNavItem>(
  ALL_PORTAL_NAV_ITEMS.map((item) => [item.key, item])
);

const ROLE_PORTAL_CONFIG: Record<OperatorRole, RolePortalMeta> = {
  admin: {
    role: "admin",
    portalLabel: "Admin",
    badgeLabel: "Admin",
    accentHex: "#0e4b5d",
    defaultHomeMode: "team",
    allowedHomeModes: [
      "team",
      "register",
      "slideshow",
      "services",
      "top-picks",
      "brands",
      "colors",
      "contact",
      "account",
      "settings",
    ],
    directNavKeys: ["overview", "designs", "orders", "ads", "approvals"],
    groupedNav: [
      {
        key: "catalog",
        label: "Catalog",
        itemKeys: ["add-design", "categories", "projects", "about-cms", "blogs", "portals"],
      },
      {
        key: "sales",
        label: "Sales",
        itemKeys: ["customers", "commerce", "finance", "crm-comms", "feedback"],
      },
      {
        key: "marketing",
        label: "Marketing",
        itemKeys: ["seasonal-effects", "chatbot", "emails"],
      },
      {
        key: "ops",
        label: "Ops",
        itemKeys: [
          "service-centre",
          "advice-sourcing",
          "care-projects",
          "operations-hub",
          "enterprise-ops",
        ],
      },
      {
        key: "system",
        label: "System",
        itemKeys: [
          "governance",
          "vault",
          "privacy",
          "inspection",
          "lifecycle",
          "security",
          "account",
          "settings",
        ],
      },
    ],
  },
  product_manager: {
    role: "product_manager",
    portalLabel: "Product",
    badgeLabel: "Product Manager",
    accentHex: "#1d4ed8",
    defaultHomeMode: "top-picks",
    allowedHomeModes: ["top-picks", "colors", "account", "settings"],
    directNavKeys: [
      "overview",
      "designs",
      "add-design",
      "categories",
      "commerce",
      "approvals",
      "account",
      "settings",
    ],
  },
  catalogue_manager: {
    role: "catalogue_manager",
    portalLabel: "Catalogue",
    badgeLabel: "Catalogue Manager",
    accentHex: "#0f766e",
    defaultHomeMode: "slideshow",
    allowedHomeModes: ["slideshow", "services", "brands", "colors", "account", "settings"],
    directNavKeys: [
      "overview",
      "categories",
      "designs",
      "projects",
      "about-cms",
      "blogs",
      "portals",
      "account",
      "settings",
    ],
  },
  advertising_manager: {
    role: "advertising_manager",
    portalLabel: "Advertising",
    badgeLabel: "Advertising Manager",
    accentHex: "#b45309",
    defaultHomeMode: "slideshow",
    allowedHomeModes: ["slideshow", "account", "settings"],
    directNavKeys: [
      "overview",
      "ads",
      "seasonal-effects",
      "blogs",
      "chatbot",
      "account",
      "settings",
    ],
  },
  staff: {
    role: "staff",
    portalLabel: "Staff",
    badgeLabel: "Staff",
    accentHex: "#334155",
    defaultHomeMode: "account",
    allowedHomeModes: ["account", "settings"],
    directNavKeys: [
      "overview",
      "orders",
      "customers",
      "service-centre",
      "feedback",
      "account",
      "settings",
    ],
  },
};

export function getRolePortalMeta(rawRole?: string | null): RolePortalMeta {
  const role = normalizeUserRole(rawRole);
  if (role in ROLE_PORTAL_CONFIG) {
    return ROLE_PORTAL_CONFIG[role as OperatorRole];
  }
  return ROLE_PORTAL_CONFIG.staff;
}

export function getAuthorizedNavItemsForRole(rawRole?: string | null): PortalNavItem[] {
  const meta = getRolePortalMeta(rawRole);
  const keys = new Set<string>(meta.directNavKeys);
  if (meta.groupedNav) {
    for (const grp of meta.groupedNav) {
      for (const k of grp.itemKeys) keys.add(k);
    }
  }
  const items: PortalNavItem[] = [];
  for (const key of keys) {
    const found = NAV_BY_KEY.get(key);
    if (found) items.push(found);
  }
  return items;
}

export function getHeaderNavStructureForRole(rawRole?: string | null): {
  directItems: PortalNavItem[];
  groups: PortalNavGroup[];
} {
  const meta = getRolePortalMeta(rawRole);
  const directItems = meta.directNavKeys
    .map((k) => NAV_BY_KEY.get(k))
    .filter((item): item is PortalNavItem => Boolean(item));

  const groups: PortalNavGroup[] = (meta.groupedNav || []).map((grp) => ({
    key: grp.key,
    label: grp.label,
    items: grp.itemKeys
      .map((k) => NAV_BY_KEY.get(k))
      .filter((item): item is PortalNavItem => Boolean(item)),
  }));

  return { directItems, groups };
}

export function isRouteAuthorizedForRole(
  pathname: string,
  rawRole?: string | null
): boolean {
  const clean = pathname.split("?")[0].toLowerCase();
  const role = normalizeUserRole(rawRole);

  if (role === "admin") {
    return true;
  }

  // Always allow core shared operator shell routes
  if (
    clean === "/admin-home" ||
    clean === "/adminaccount" ||
    clean === "/adminsettings" ||
    clean === "/notification"
  ) {
    return true;
  }

  // Admin-only redirects
  if (clean === "/managealladmins" || clean === "/admin-register") {
    return false;
  }

  const authorizedItems = getAuthorizedNavItemsForRole(role);
  return authorizedItems.some((item) =>
    item.matchPaths.some((p) => p.toLowerCase() === clean)
  );
}

export function isHomeModeAuthorizedForRole(
  mode: string,
  rawRole?: string | null
): boolean {
  const meta = getRolePortalMeta(rawRole);
  return meta.allowedHomeModes.includes(mode);
}
