import { getCompactServiceLabel } from "./serviceSearchListHelpers";

export type GlobalSearchGroupKey =
  | "categories"
  | "products"
  | "services"
  | "deals"
  | "pages";

export interface GlobalSearchListItem {
  id: string;
  label: string;
  to: string;
  group: GlobalSearchGroupKey;
  categorySlug?: string;
  searchTerms?: string;
}

export interface GlobalSearchGroup {
  key: GlobalSearchGroupKey;
  label: string;
  items: GlobalSearchListItem[];
}

export interface SearchCategoryInput {
  CategoryID?: string | number;
  name: string;
  slug: string;
  isActive?: boolean;
  subcategories?: Array<{
    id?: string;
    name: string;
    slug: string;
  }>;
}

export interface SearchProductInput {
  id: string | number;
  name: string;
  category?: string;
}

export interface SearchDesignInput {
  DesignID?: string | number;
  Design_Name?: string;
  Categories?: string[];
}

export interface SearchServiceInput {
  slug: string;
  title: string;
  isActive?: boolean;
}

export interface SearchDealInput {
  id?: string | number;
  title?: string;
  name?: string;
  code?: string;
  isActive?: boolean;
  status?: string;
}

export interface BuildGlobalSearchInput {
  categories: SearchCategoryInput[];
  products: SearchProductInput[];
  designProducts?: SearchDesignInput[];
  services: SearchServiceInput[];
  campaigns?: SearchDealInput[];
  promotions?: SearchDealInput[];
  isLoggedIn?: boolean;
}

function compactDealLabel(raw: string): string {
  const cleaned = String(raw || "").trim();
  if (!cleaned) return "";
  const primary = cleaned.split(/\s*[·—–:-]\s*/)[0].trim();
  const words = primary.split(/\s+/).filter(Boolean).slice(0, 3);
  return words.join(" ");
}

function normalizeKey(value: string): string {
  return String(value || "").trim().toLowerCase();
}

export const DEFAULT_SIMPLE_PAGES: Array<{ id: string; label: string; to: string; terms?: string }> = [
  { id: "page-home", label: "Home", to: "/" },
  { id: "page-shop", label: "Shop", to: "/shop", terms: "catalog store buy" },
  { id: "page-categories", label: "Categories", to: "/categories", terms: "departments collections" },
  { id: "page-services", label: "Services", to: "/services", terms: "service centre booking" },
  { id: "page-deals", label: "Deals", to: "/deals", terms: "offers vouchers discounts" },
  { id: "page-visitor-lounge", label: "Visitor Lounge", to: "/visitor-lounge", terms: "client supplier portal" },
  { id: "page-projects", label: "Projects", to: "/projects", terms: "portfolio installations" },
  { id: "page-track-order", label: "Track Order", to: "/track-order", terms: "delivery status tracking" },
  { id: "page-request-quote", label: "Request Quote", to: "/request-quote", terms: "rfq custom quotation" },
  { id: "page-cart", label: "Cart", to: "/OrderCart", terms: "bag quotation cart checkout" },
  { id: "page-blogs", label: "Blogs", to: "/blogs", terms: "articles journal" },
  { id: "page-guides", label: "Guides", to: "/guides", terms: "care buying guide" },
  { id: "page-resources", label: "Resources", to: "/resources", terms: "specs downloads" },
  { id: "page-about", label: "About", to: "/about", terms: "company craft showroom" },
  { id: "page-contact", label: "Contact", to: "/contact", terms: "phone email inquiry" },
  { id: "page-support", label: "Support", to: "/support", terms: "help warranty faq" },
];

/**
 * Builds all simple, zero-description dropdown lists for the global header search bar.
 */
export function buildGlobalSearchGroups(
  input: BuildGlobalSearchInput
): GlobalSearchGroup[] {
  // 1. Categories & Subcategories
  const categoryItems: GlobalSearchListItem[] = [];
  const seenCategoryLabels = new Set<string>();

  for (const cat of input.categories || []) {
    if (cat.isActive === false) continue;
    const catLabel = String(cat.name || "").trim();
    const catSlug = String(cat.slug || "").trim();
    if (!catLabel || !catSlug) continue;

    const catKey = normalizeKey(catLabel);
    if (!seenCategoryLabels.has(catKey)) {
      seenCategoryLabels.add(catKey);
      categoryItems.push({
        id: `cat-${catSlug}`,
        label: catLabel,
        to: `/categories/${encodeURIComponent(catSlug)}`,
        group: "categories",
        categorySlug: catSlug,
        searchTerms: `${catLabel} ${catSlug}`,
      });
    }

    for (const sub of cat.subcategories || []) {
      const subLabel = String(sub.name || "").trim();
      const subSlug = String(sub.slug || "").trim();
      if (!subLabel || !subSlug) continue;
      const subKey = normalizeKey(subLabel);
      if (seenCategoryLabels.has(subKey)) continue;
      seenCategoryLabels.add(subKey);
      categoryItems.push({
        id: `sub-${catSlug}-${subSlug}`,
        label: subLabel,
        to: `/categories/${encodeURIComponent(catSlug)}?sub=${encodeURIComponent(subSlug)}`,
        group: "categories",
        categorySlug: catSlug,
        searchTerms: `${subLabel} ${catLabel} ${subSlug}`,
      });
    }
  }

  // 2. Products (live catalog + any additional designs, deduplicated by clean name)
  const productItems: GlobalSearchListItem[] = [];
  const seenProductNames = new Set<string>();

  for (const p of input.products || []) {
    const label = String(p.name || "").trim();
    if (!label) continue;
    const key = normalizeKey(label);
    if (seenProductNames.has(key)) continue;
    seenProductNames.add(key);
    productItems.push({
      id: `prod-${p.id}`,
      label,
      to: `/product/${encodeURIComponent(String(p.id))}`,
      group: "products",
      categorySlug: p.category ? normalizeKey(p.category) : undefined,
      searchTerms: `${label} ${p.category || ""}`,
    });
  }

  for (const d of input.designProducts || []) {
    const label = String(d.Design_Name || "").trim();
    if (!label || d.DesignID == null) continue;
    const key = normalizeKey(label);
    if (seenProductNames.has(key)) continue;
    seenProductNames.add(key);
    const primaryCat = d.Categories?.[0] ? normalizeKey(d.Categories[0]) : undefined;
    productItems.push({
      id: `design-${d.DesignID}`,
      label,
      to: `/products/${encodeURIComponent(String(d.DesignID))}`,
      group: "products",
      categorySlug: primaryCat,
      searchTerms: `${label} ${(d.Categories || []).join(" ")}`,
    });
  }

  // 3. Services (compact 1-2 word labels, zero descriptions)
  const serviceItems: GlobalSearchListItem[] = [];
  const seenServices = new Set<string>();

  for (const svc of input.services || []) {
    if (svc.isActive === false) continue;
    const compact = getCompactServiceLabel(svc.title);
    if (!compact || !svc.slug) continue;
    const key = normalizeKey(compact);
    if (seenServices.has(key)) continue;
    seenServices.add(key);
    serviceItems.push({
      id: `svc-${svc.slug}`,
      label: compact,
      to: `/services/${encodeURIComponent(svc.slug)}`,
      group: "services",
      searchTerms: `${compact} ${svc.title} ${svc.slug}`,
    });
  }

  // 4. Deals & Offers (short labels only)
  const dealItems: GlobalSearchListItem[] = [
    {
      id: "deal-all",
      label: "All Deals",
      to: "/deals",
      group: "deals",
      searchTerms: "all deals offers clearance",
    },
    {
      id: "deal-vouchers",
      label: "Vouchers",
      to: "/deals",
      group: "deals",
      searchTerms: "vouchers promo codes coupons",
    },
  ];
  const seenDeals = new Set<string>(["all deals", "vouchers"]);

  for (const c of input.campaigns || []) {
    if (c.isActive === false) continue;
    if (c.status && normalizeKey(c.status) !== "active") continue;
    const label = compactDealLabel(c.title || c.name || "");
    if (!label) continue;
    const key = normalizeKey(label);
    if (seenDeals.has(key)) continue;
    seenDeals.add(key);
    dealItems.push({
      id: `deal-camp-${c.id ?? key}`,
      label,
      to: "/deals",
      group: "deals",
      searchTerms: `${label} ${c.title || ""} ${c.name || ""} campaign deal`,
    });
  }

  for (const promo of input.promotions || []) {
    if (promo.isActive === false) continue;
    const label = compactDealLabel(promo.title || promo.name || promo.code || "");
    if (!label) continue;
    const key = normalizeKey(label);
    if (seenDeals.has(key)) continue;
    seenDeals.add(key);
    dealItems.push({
      id: `deal-promo-${promo.id ?? promo.code ?? key}`,
      label,
      to: "/deals",
      group: "deals",
      searchTerms: `${label} ${promo.code || ""} voucher discount`,
    });
  }

  // 5. Pages
  const pageItems: GlobalSearchListItem[] = DEFAULT_SIMPLE_PAGES.map((p) => ({
    id: p.id,
    label: p.label,
    to: p.to,
    group: "pages",
    searchTerms: `${p.label} ${p.terms || ""}`,
  }));

  pageItems.push(
    input.isLoggedIn
      ? {
          id: "page-account",
          label: "Profile",
          to: "/profile",
          group: "pages",
          searchTerms: "profile account dashboard",
        }
      : {
          id: "page-login",
          label: "Sign In",
          to: "/profile-login",
          group: "pages",
          searchTerms: "sign in login register account",
        }
  );

  const groups: GlobalSearchGroup[] = [
    { key: "categories", label: "Categories", items: categoryItems },
    { key: "products", label: "Products", items: productItems },
    { key: "services", label: "Services", items: serviceItems },
    { key: "deals", label: "Deals", items: dealItems },
    { key: "pages", label: "Pages", items: pageItems },
  ];

  return groups.filter((g) => g.items.length > 0);
}

const GROUP_KEYS = new Set<string>(["categories", "products", "services", "deals", "pages"]);

/**
 * Filters global search groups by scope ("all", a group key, or a product category slug)
 * and case-insensitive search query.
 */
export function filterGlobalSearchGroups(
  groups: GlobalSearchGroup[],
  query: string,
  scope = "all"
): GlobalSearchGroup[] {
  const cleanScope = normalizeKey(scope) || "all";
  const q = normalizeKey(query);

  const scopedGroups = groups
    .map((group) => {
      if (cleanScope === "all") {
        return group;
      }
      if (GROUP_KEYS.has(cleanScope)) {
        return group.key === cleanScope ? group : { ...group, items: [] };
      }
      // Product category slug scope (e.g. "chair", "sofa")
      if (group.key !== "categories" && group.key !== "products") {
        return { ...group, items: [] };
      }
      const matchingItems = group.items.filter((item) => {
        const slug = normalizeKey(item.categorySlug || "");
        return (
          slug === cleanScope ||
          slug.includes(cleanScope) ||
          cleanScope.includes(slug)
        );
      });
      return { ...group, items: matchingItems };
    })
    .filter((group) => group.items.length > 0);

  if (!q) {
    return scopedGroups;
  }

  return scopedGroups
    .map((group) => {
      // If query matches the group name itself (e.g. "services"), include all items in that group
      if (normalizeKey(group.label).includes(q)) {
        return group;
      }
      const items = group.items.filter((item) => {
        const label = normalizeKey(item.label);
        const terms = normalizeKey(item.searchTerms || "");
        return label.includes(q) || terms.includes(q);
      });
      return { ...group, items };
    })
    .filter((group) => group.items.length > 0);
}

/**
 * Determines whether a dropdown group should be expanded.
 * Auto-expands matching groups while searching or when scoped to a single section.
 */
export function isSearchGroupExpanded(
  groupKey: GlobalSearchGroupKey,
  expandedMap: Partial<Record<GlobalSearchGroupKey, boolean>>,
  query: string,
  scope: string
): boolean {
  if (normalizeKey(query).length > 0) return true;
  const cleanScope = normalizeKey(scope) || "all";
  if (cleanScope !== "all") return true;
  return Boolean(expandedMap[groupKey]);
}
