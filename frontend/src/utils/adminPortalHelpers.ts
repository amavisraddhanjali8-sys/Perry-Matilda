export interface AdminNavItem {
  key: string;
  label: string;
  path: string;
  matchPaths: string[];
}

export const ADMIN_NAV_ITEMS: AdminNavItem[] = [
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
    matchPaths: ["/ViewAllDesigns", "/DesignAdded"],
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

export const ADMIN_SHELL_PATHS: string[] = [
  ...ADMIN_NAV_ITEMS.flatMap((item) => item.matchPaths),
  "/products/cms",
  "/Notification",
];

export function isAdminPortalPath(pathname: string): boolean {
  const clean = pathname.split("?")[0];
  return ADMIN_SHELL_PATHS.some((route) => route.toLowerCase() === clean.toLowerCase());
}

export function getActiveAdminNavKey(pathname: string): string {
  const clean = pathname.split("?")[0].toLowerCase();
  if (clean === "/designadded") return "add-design";
  if (clean === "/products/cms") return "designs";
  const matched = ADMIN_NAV_ITEMS.find((item) =>
    item.matchPaths.some((p) => p.toLowerCase() === clean)
  );
  return matched ? matched.key : "overview";
}

export interface AdminBreadcrumbMeta {
  parent: string;
  current: string;
  title: string;
  subtitle: string;
}

export function getAdminBreadcrumb(pathname: string): AdminBreadcrumbMeta {
  const clean = pathname.split("?")[0].toLowerCase();
  switch (clean) {
    case "/admin-home":
    case "/managealladmins":
    case "/admin-register":
      return { parent: "Portal", current: "Overview", title: "Overview", subtitle: "" };
    case "/adminaccount":
      return { parent: "Portal", current: "Account", title: "Account", subtitle: "" };
    case "/adminsettings":
      return { parent: "Portal", current: "Settings", title: "Settings", subtitle: "" };
    case "/designadded":
      return { parent: "Designs", current: "Add Design", title: "Add Design", subtitle: "" };
    case "/viewalldesigns":
    case "/products/cms":
      return { parent: "Designs", current: "Designs", title: "Designs", subtitle: "" };
    case "/productcategoriesadmin":
      return { parent: "Catalog", current: "Categories", title: "Categories", subtitle: "" };
    case "/customermanager":
      return { parent: "Sales", current: "Customers", title: "Customers", subtitle: "" };
    case "/ordermanageadmin":
      return { parent: "Sales", current: "Orders", title: "Orders", subtitle: "" };
    case "/addprojects":
      return { parent: "Catalog", current: "Projects", title: "Projects", subtitle: "" };
    case "/adminfeedback":
      return { parent: "Sales", current: "Feedback", title: "Feedback", subtitle: "" };
    case "/editvisionmission":
      return { parent: "Catalog", current: "About", title: "About", subtitle: "" };
    case "/pageadsadmin":
      return { parent: "Marketing", current: "Ads", title: "Ads", subtitle: "" };
    case "/portalsadmin":
      return { parent: "Catalog", current: "Portals", title: "Portals", subtitle: "" };
    case "/blogsadmin":
      return { parent: "Catalog", current: "Blogs", title: "Blogs", subtitle: "" };
    case "/chatbotadmin":
      return { parent: "Marketing", current: "Chatbot", title: "Chatbot", subtitle: "" };
    case "/adminapprovals":
      return { parent: "System", current: "Approvals", title: "Approvals", subtitle: "" };
    case "/admingovernance":
      return { parent: "System", current: "Governance", title: "Governance", subtitle: "" };
    case "/adminvault":
      return { parent: "System", current: "Vault", title: "Vault", subtitle: "" };
    case "/adminprivacy":
      return { parent: "System", current: "Privacy", title: "Privacy", subtitle: "" };
    case "/admininspection":
      return { parent: "System", current: "Inspection", title: "Inspection", subtitle: "" };
    case "/admincommerce":
      return { parent: "Sales", current: "Commerce", title: "Commerce", subtitle: "" };
    case "/adminfinance":
      return { parent: "Sales", current: "Finance", title: "Finance", subtitle: "" };
    case "/adminlifecycle":
      return { parent: "System", current: "Lifecycle", title: "Lifecycle", subtitle: "" };
    case "/admincrmcomms":
      return { parent: "Sales", current: "CRM", title: "CRM", subtitle: "" };
    case "/adminsecurity":
      return { parent: "System", current: "Security", title: "Security", subtitle: "" };
    case "/adminenterpriseops":
      return { parent: "Ops", current: "Enterprise", title: "Enterprise", subtitle: "" };
    case "/adminemails":
      return { parent: "Marketing", current: "Emails", title: "Emails", subtitle: "" };
    case "/adminservicecentre":
      return { parent: "Ops", current: "Services", title: "Services", subtitle: "" };
    case "/adminadvicesourcing":
      return { parent: "Ops", current: "Sourcing", title: "Sourcing", subtitle: "" };
    case "/admincareprojects":
      return { parent: "Ops", current: "Care", title: "Care", subtitle: "" };
    case "/adminoperations":
      return { parent: "Ops", current: "Operations", title: "Operations", subtitle: "" };
    case "/adminseasonaleffects":
      return { parent: "Marketing", current: "Seasonal", title: "Seasonal", subtitle: "" };
    default:
      return { parent: "Portal", current: "Overview", title: "Overview", subtitle: "" };
  }
}

export interface OrderMetrics {
  total: number;
  pending: number;
  send: number;
  viewOrder: number;
  completed: number;
}

export function computeOrderMetrics(
  orders: Array<{ Order_Status?: string }>,
  reportedTotal?: number
): OrderMetrics {
  const counts = {
    total: typeof reportedTotal === "number" && reportedTotal >= orders.length ? reportedTotal : orders.length,
    pending: 0,
    send: 0,
    viewOrder: 0,
    completed: 0,
  };

  for (const order of orders) {
    const status = (order.Order_Status || "").toUpperCase();
    if (status === "PENDING") counts.pending += 1;
    else if (status === "SEND") counts.send += 1;
    else if (status === "VIEWORDER") counts.viewOrder += 1;
    else if (status === "COMPLETED") counts.completed += 1;
  }

  return counts;
}

export interface CustomerMetrics {
  total: number;
  verified: number;
  unverified: number;
}

export function computeCustomerMetrics(
  customers: Array<{ Verify_State?: boolean }>,
  reportedTotal?: number
): CustomerMetrics {
  let verified = 0;
  let unverified = 0;
  for (const c of customers) {
    if (c.Verify_State) verified += 1;
    else unverified += 1;
  }
  const total =
    typeof reportedTotal === "number" && reportedTotal >= customers.length
      ? reportedTotal
      : customers.length;
  return { total, verified, unverified };
}

export interface FeedbackMetrics {
  total: number;
  averageRating: number;
  fiveStarCount: number;
}

export function computeFeedbackMetrics(
  feedbacks: Array<{ Rating?: number }>,
  reportedTotal?: number
): FeedbackMetrics {
  if (feedbacks.length === 0) {
    return {
      total: typeof reportedTotal === "number" ? reportedTotal : 0,
      averageRating: 0,
      fiveStarCount: 0,
    };
  }
  let sum = 0;
  let fiveStarCount = 0;
  for (const fb of feedbacks) {
    const rating = Number(fb.Rating) || 0;
    sum += rating;
    if (rating >= 5) fiveStarCount += 1;
  }
  const total =
    typeof reportedTotal === "number" && reportedTotal >= feedbacks.length
      ? reportedTotal
      : feedbacks.length;
  return {
    total,
    averageRating: Number((sum / feedbacks.length).toFixed(1)),
    fiveStarCount,
  };
}

export function formatCurrencyLkr(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `RS. ${new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 0,
  }).format(safe)}`;
}

let authFetchRefreshPromise: Promise<string | null> | null = null;

async function refreshAccessTokenForFetch(): Promise<string | null> {
  if (typeof window === "undefined") return null;
  if (authFetchRefreshPromise) return authFetchRefreshPromise;

  const refreshToken =
    sessionStorage.getItem("refreshToken") ||
    localStorage.getItem("refreshToken");
  if (!refreshToken) return null;

  authFetchRefreshPromise = (async () => {
    try {
      const res = await fetch("/api/auth/refresh", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ refreshToken }),
      });
      if (!res.ok) return null;
      const data = (await res.json().catch(() => ({}))) as {
        accessToken?: string;
        refreshToken?: string;
      };
      if (!data.accessToken) return null;
      sessionStorage.setItem("accessToken", data.accessToken);
      if (data.refreshToken) {
        sessionStorage.setItem("refreshToken", data.refreshToken);
      }
      window.dispatchEvent(new Event("innovista-auth-sync"));
      return data.accessToken;
    } catch {
      return null;
    } finally {
      authFetchRefreshPromise = null;
    }
  })();

  return authFetchRefreshPromise;
}

export async function authFetch(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  const method = String(init.method || "GET").toUpperCase();
  const isMutation = method !== "GET" && method !== "HEAD" && method !== "OPTIONS";
  const token = typeof window !== "undefined" ? sessionStorage.getItem("accessToken") : null;
  const headers = new Headers(init.headers || {});
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  let res = await fetch(input, { ...init, headers });
  if (res.status === 401) {
    const newToken = await refreshAccessTokenForFetch();
    if (newToken) {
      const retryHeaders = new Headers(init.headers || {});
      retryHeaders.set("Authorization", `Bearer ${newToken}`);
      res = await fetch(input, { ...init, headers: retryHeaders });
    }
  }

  if (isMutation && typeof window !== "undefined") {
    window.dispatchEvent(new Event("innovista-api-cache-clear"));
  }
  return res;
}
