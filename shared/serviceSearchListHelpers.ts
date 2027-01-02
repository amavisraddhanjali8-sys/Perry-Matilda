export interface SimpleServiceListItem {
  slug?: string;
  id?: string | number;
  title: string;
}

const COMPACT_LABEL_OVERRIDES: Record<string, string> = {
  "home surveys & measurements": "Home Surveys",
  "room layout advice": "Room Layout",
  "re-upholstery": "Re-upholstery",
  "custom seating build": "Custom Seating",
  "assembly & installation": "Assembly",
  "furniture moves": "Furniture Moves",
  repairs: "Repairs",
  "cleaning & maintenance": "Cleaning",
  "restoration & refinishing": "Restoration",
  "removal & disposal": "Removal",
  "delivery coordination": "Delivery",
  "pantry solutions": "Pantry",
  "wardrobes & closets": "Wardrobes",
  "kitchen cabinets": "Kitchen Cabinets",
  "office furniture": "Office Furniture",
  "interior packages": "Interior Packages",
  "damaged delivery": "Damaged Delivery",
  "fault diagnosis": "Fault Diagnosis",
  "maintenance agreements": "Maintenance",
};

/**
 * Produces a clean, minimum-word label (1–2 words) with zero descriptions.
 */
export function getCompactServiceLabel(title: string): string {
  const cleaned = String(title || "").trim();
  if (!cleaned) return "";
  const normalized = cleaned.toLowerCase();
  if (COMPACT_LABEL_OVERRIDES[normalized]) {
    return COMPACT_LABEL_OVERRIDES[normalized];
  }
  // Strip everything after '&', '—', '-', or ':' and cap to 2–3 words max
  const primary = cleaned.split(/\s*[&—–:-]\s*/)[0].trim();
  const words = primary.split(/\s+/).filter(Boolean).slice(0, 3);
  return words
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

/**
 * Filters service options for the search dropdown.
 * If the current query is empty OR already matches an exact selected option,
 * returns the complete list so the user can switch to any service in one click.
 */
export function filterSimpleServiceList<T extends SimpleServiceListItem>(
  services: T[],
  query: string,
  options?: { forceShowAll?: boolean }
): T[] {
  const q = String(query || "").trim().toLowerCase();
  if (options?.forceShowAll || !q) {
    return services;
  }

  const isExactSelection = services.some((svc) => {
    const full = svc.title.toLowerCase();
    const compact = getCompactServiceLabel(svc.title).toLowerCase();
    return q === full || q === compact;
  });

  if (isExactSelection) {
    return services;
  }

  return services.filter((svc) => {
    const full = svc.title.toLowerCase();
    const compact = getCompactServiceLabel(svc.title).toLowerCase();
    const slug = String(svc.slug || "").toLowerCase();
    return full.includes(q) || compact.includes(q) || slug.includes(q);
  });
}

/**
 * Resolves whether a service matches either a selected slug or a search query
 * (matching both full titles and compact minimum-word labels).
 */
export function matchesCompactServiceQuery(
  service: SimpleServiceListItem,
  query: string
): boolean {
  const q = String(query || "").trim().toLowerCase();
  if (!q) return true;
  const full = service.title.toLowerCase();
  const compact = getCompactServiceLabel(service.title).toLowerCase();
  const slug = String(service.slug || "").toLowerCase();
  return full.includes(q) || compact.includes(q) || slug.includes(q);
}
