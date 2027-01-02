import type { ServiceDefinitionRecord } from "./serviceCentreHelpers";
import { getCompactServiceLabel } from "./serviceSearchListHelpers";

export type ServiceRequirementType =
  | "ALL"
  | "SITE_VISIT"
  | "QUICK_REMOTE"
  | "CUSTOM_BUILD"
  | "REPAIR_CARE"
  | "DELIVERY_SETUP";

export type ServiceSortMode = "RECOMMENDED" | "SHORTEST" | "TITLE_ASC";

export interface ServiceRequirementTag {
  id: Exclude<ServiceRequirementType, "ALL">;
  label: string;
}

export const SERVICE_REQUIREMENT_FILTERS: Array<{
  id: ServiceRequirementType;
  label: string;
}> = [
  { id: "ALL", label: "All Types" },
  { id: "SITE_VISIT", label: "Site Visit" },
  { id: "QUICK_REMOTE", label: "Remote / Online" },
  { id: "CUSTOM_BUILD", label: "Custom & Bespoke" },
  { id: "REPAIR_CARE", label: "Repair & Care" },
  { id: "DELIVERY_SETUP", label: "Delivery & Setup" },
];

export const SERVICE_CATEGORY_LABELS: Record<string, string> = {
  ALL: "All Categories",
  DESIGN: "Design & Planning",
  MEASUREMENT: "Measurement & Survey",
  CUSTOM: "Custom Fabrication",
  CARE: "Repair, Upholstery & Care",
  DELIVERY: "Delivery & Installation",
  TRADE: "Commercial & Trade",
  CONSULTATION: "Consultations",
};

export function formatServiceCategoryLabel(rawCategory?: string | null): string {
  const key = String(rawCategory || "GENERAL").trim().toUpperCase();
  if (SERVICE_CATEGORY_LABELS[key]) return SERVICE_CATEGORY_LABELS[key];
  return key
    .split(/[_\s-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(" ");
}

export function inferServiceRequirementTags(
  service: Pick<
    ServiceDefinitionRecord,
    "slug" | "title" | "category" | "requiresSiteVisit" | "requiresEstimate" | "divisionCode"
  >
): ServiceRequirementTag[] {
  const tags: ServiceRequirementTag[] = [];
  const cat = String(service.category || "").toUpperCase();
  const text = `${service.slug} ${service.title} ${cat}`.toLowerCase();

  if (service.requiresSiteVisit || /site|measure|survey|visit/.test(text)) {
    tags.push({ id: "SITE_VISIT", label: "Site Visit" });
  } else {
    tags.push({ id: "QUICK_REMOTE", label: "Remote / Online" });
  }

  if (
    /custom|bespoke|pantry|wardrobe|reupholster|upholster|curtain|layout|design|fabricat/.test(
      text
    ) ||
    cat === "CRAFT_AND_UPHOLSTERY" ||
    cat === "DESIGN_AND_SPACE" ||
    cat === "CUSTOM" ||
    cat === "DESIGN"
  ) {
    tags.push({ id: "CUSTOM_BUILD", label: "Custom & Bespoke" });
  }

  if (
    /repair|care|clean|polish|restor|warranty|maintenance|scratch|stain/.test(text) ||
    cat === "REPAIR_AND_CARE" ||
    cat === "CARE"
  ) {
    tags.push({ id: "REPAIR_CARE", label: "Repair & Care" });
  }

  if (
    /deliver|assembl|install|relocat|setup|mount/.test(text) ||
    cat === "DELIVERY_AND_INSTALL" ||
    cat === "DELIVERY"
  ) {
    tags.push({ id: "DELIVERY_SETUP", label: "Delivery & Setup" });
  }

  return tags;
}

/**
 * Estimates comparable duration in minutes from labels like "45 min", "1–2 hours", "2–3 days", "2–4 weeks".
 */
export function parseEstimatedDurationMinutes(label?: string | null): number {
  const raw = String(label || "").toLowerCase();
  const numMatch = raw.match(/(\d+(?:\.\d+)?)/);
  const value = numMatch ? parseFloat(numMatch[1]) : 60;
  if (raw.includes("week")) return Math.round(value * 7 * 24 * 60);
  if (raw.includes("day")) return Math.round(value * 24 * 60);
  if (raw.includes("hour") || raw.includes("hr")) return Math.round(value * 60);
  if (raw.includes("min")) return Math.round(value);
  return 60;
}

export function extractUniqueCategories(
  services: Array<Pick<ServiceDefinitionRecord, "category">>
): Array<{ code: string; label: string; count: number }> {
  const counts = new Map<string, number>();
  for (const svc of services) {
    const code = String(svc.category || "GENERAL").trim().toUpperCase();
    counts.set(code, (counts.get(code) || 0) + 1);
  }
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([code, count]) => ({
      code,
      label: formatServiceCategoryLabel(code),
      count,
    }));
}

export function filterAndSortServices(
  services: ServiceDefinitionRecord[],
  options: {
    division?: string;
    category?: string;
    requirementType?: ServiceRequirementType;
    query?: string;
    sortBy?: ServiceSortMode;
  }
): ServiceDefinitionRecord[] {
  const division = String(options.division || "ALL").trim().toUpperCase();
  const category = String(options.category || "ALL").trim().toUpperCase();
  const requirementType = options.requirementType || "ALL";
  const query = String(options.query || "").trim().toLowerCase();
  const sortBy = options.sortBy || "RECOMMENDED";

  const filtered = services.filter((svc) => {
    if (division !== "ALL" && String(svc.divisionCode || "").toUpperCase() !== division) {
      return false;
    }
    if (category !== "ALL" && String(svc.category || "").toUpperCase() !== category) {
      return false;
    }
    if (requirementType !== "ALL") {
      const tags = inferServiceRequirementTags(svc);
      if (!tags.some((t) => t.id === requirementType)) {
        return false;
      }
    }
    if (query) {
      const haystack = [
        svc.title,
        getCompactServiceLabel(svc.title),
        svc.slug,
        svc.summary,
        svc.category,
        formatServiceCategoryLabel(svc.category),
        svc.estimatedDurationLabel,
      ]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });

  const sorted = [...filtered];
  if (sortBy === "TITLE_ASC") {
    sorted.sort((a, b) => a.title.localeCompare(b.title));
  } else if (sortBy === "SHORTEST") {
    sorted.sort(
      (a, b) =>
        parseEstimatedDurationMinutes(a.estimatedDurationLabel) -
          parseEstimatedDurationMinutes(b.estimatedDurationLabel) ||
        a.title.localeCompare(b.title)
    );
  }
  return sorted;
}

export function buildServiceChecklistItems(input: {
  serviceTitle: string;
  category?: string;
  requiresSiteVisit?: boolean;
  referenceCode?: string;
  location?: string;
  answers?: Record<string, unknown>;
}): string[] {
  const items: string[] = [
    `Confirm service scope: ${input.serviceTitle}${input.referenceCode ? ` (Ref: ${input.referenceCode})` : ""}`,
  ];

  if (input.requiresSiteVisit) {
    items.push("Ensure clear room access, lighting, and parking/elevator availability for specialist visit");
    items.push("Keep floor plans, rough dimensions, or reference photos ready for review");
  } else {
    items.push("Prepare room photos, preferred finish references, and target timeline");
  }

  if (input.location) {
    items.push(`Verify service address: ${input.location}`);
  }

  const extraEntries = Object.entries(input.answers || {})
    .filter(([k, v]) => {
      if (!v || k.startsWith("formVersion") || k === "consent") return false;
      return typeof v === "string" || typeof v === "number";
    })
    .slice(0, 4);

  for (const [key, val] of extraEntries) {
    const label = key
      .replace(/([A-Z])/g, " $1")
      .replace(/[_-]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    const formatted = label.charAt(0).toUpperCase() + label.slice(1);
    items.push(`${formatted}: ${String(val).slice(0, 120)}`);
  }

  return items;
}

function escapeIcsText(value: string): string {
  return String(value || "")
    .replace(/\\/g, "\\\\")
    .replace(/\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

function formatIcsLocalDateTime(date: string, time: string): string {
  const cleanDate = date.replace(/-/g, "");
  const [hRaw, mRaw] = time.split(":");
  const hh = String(Number(hRaw) || 10).padStart(2, "0");
  const mm = String(Number(mRaw) || 0).padStart(2, "0");
  return `${cleanDate}T${hh}${mm}00`;
}

export function buildServiceGoogleCalendarPayload(input: {
  serviceTitle: string;
  category?: string;
  referenceCode?: string;
  date: string;
  slotTime: string;
  durationMinutes?: number;
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  location?: string;
  checklist: string[];
  companyEmail?: string;
}) {
  const duration = Math.max(30, Math.min(240, input.durationMinutes || 60));
  const [hStr, mStr] = (input.slotTime || "10:00").split(":");
  const startTotalMin = (Number(hStr) || 10) * 60 + (Number(mStr) || 0);
  const endTotalMin = startTotalMin + duration;
  const endH = String(Math.floor(endTotalMin / 60) % 24).padStart(2, "0");
  const endM = String(endTotalMin % 60).padStart(2, "0");
  const startH = String(Math.floor(startTotalMin / 60) % 24).padStart(2, "0");
  const startM = String(startTotalMin % 60).padStart(2, "0");

  const startDateTime = `${input.date}T${startH}:${startM}:00+05:30`;
  const endDateTime = `${input.date}T${endH}:${endM}:00+05:30`;

  const descriptionLines = [
    `Perry Matilda — ${input.serviceTitle}`,
    input.category ? `Category: ${formatServiceCategoryLabel(input.category)}` : "",
    input.referenceCode ? `Reference Code: ${input.referenceCode}` : "",
    input.customerName ? `Client: ${input.customerName}` : "",
    input.customerPhone ? `Phone: ${input.customerPhone}` : "",
    "",
    "Preparation Checklist:",
    ...input.checklist.map((item, idx) => `${idx + 1}. [ ] ${item}`),
  ].filter((line, idx, arr) => line !== "" || (idx > 0 && arr[idx - 1] !== ""));

  const attendees: Array<{ email: string }> = [];
  if (input.customerEmail && input.customerEmail.includes("@")) {
    attendees.push({ email: input.customerEmail.trim() });
  }
  if (
    input.companyEmail &&
    input.companyEmail.includes("@") &&
    input.companyEmail.trim().toLowerCase() !== input.customerEmail?.trim().toLowerCase()
  ) {
    attendees.push({ email: input.companyEmail.trim() });
  }

  return {
    summary: `${input.serviceTitle}${input.referenceCode ? ` (${input.referenceCode})` : ""} — Perry Matilda`,
    location: input.location || "Perry Matilda Showroom / Client Site",
    description: descriptionLines.join("\n"),
    start: { dateTime: startDateTime, timeZone: "Asia/Colombo" },
    end: { dateTime: endDateTime, timeZone: "Asia/Colombo" },
    attendees,
    reminders: {
      useDefault: false,
      overrides: [
        { method: "email", minutes: 24 * 60 },
        { method: "popup", minutes: 60 },
      ],
    },
  };
}

export function buildServiceCalendarIcs(input: {
  serviceTitle: string;
  referenceCode?: string;
  date: string;
  slotTime: string;
  durationMinutes?: number;
  location?: string;
  checklist: string[];
}): string {
  const duration = Math.max(30, Math.min(240, input.durationMinutes || 60));
  const [hStr, mStr] = (input.slotTime || "10:00").split(":");
  const startTotalMin = (Number(hStr) || 10) * 60 + (Number(mStr) || 0);
  const endTotalMin = startTotalMin + duration;
  const endTime = `${String(Math.floor(endTotalMin / 60) % 24).padStart(2, "0")}:${String(
    endTotalMin % 60
  ).padStart(2, "0")}`;

  const uid = `${input.referenceCode || "service"}-${input.date}@perrymatilda.com`;
  const dtStart = formatIcsLocalDateTime(input.date, input.slotTime || "10:00");
  const dtEnd = formatIcsLocalDateTime(input.date, endTime);
  const description = [
    `Perry Matilda Service Appointment: ${input.serviceTitle}`,
    input.referenceCode ? `Reference: ${input.referenceCode}` : "",
    "",
    "Checklist:",
    ...input.checklist.map((item, i) => `${i + 1}. ${item}`),
  ]
    .filter(Boolean)
    .join("\n");

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Perry Matilda//Service Centre//EN",
    "BEGIN:VEVENT",
    `UID:${escapeIcsText(uid)}`,
    `DTSTART;TZID=Asia/Colombo:${dtStart}`,
    `DTEND;TZID=Asia/Colombo:${dtEnd}`,
    `SUMMARY:${escapeIcsText(`${input.serviceTitle} — Perry Matilda`)}`,
    `LOCATION:${escapeIcsText(input.location || "Perry Matilda Showroom / Client Site")}`,
    `DESCRIPTION:${escapeIcsText(description)}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}

export function buildServiceGmailSummary(input: {
  serviceTitle: string;
  category?: string;
  referenceCode?: string;
  date?: string;
  slotTime?: string;
  customerName?: string;
  customerPhone?: string;
  location?: string;
  checklist: string[];
  trackingUrl?: string;
}): { subject: string; bodyText: string } {
  const subject = `Service Request Confirmation: ${input.serviceTitle}${
    input.referenceCode ? ` [${input.referenceCode}]` : ""
  }`;
  const lines = [
    `Hello ${input.customerName || "Valued Client"},`,
    "",
    `Your service details for ${input.serviceTitle} with Perry Matilda are ready.`,
    input.referenceCode ? `Reference Code: ${input.referenceCode}` : "",
    input.category ? `Service Category: ${formatServiceCategoryLabel(input.category)}` : "",
    input.date ? `Preferred Schedule: ${input.date}${input.slotTime ? ` at ${input.slotTime}` : ""}` : "",
    input.location ? `Location: ${input.location}` : "",
    input.customerPhone ? `Contact Phone: ${input.customerPhone}` : "",
    input.trackingUrl ? `Live Status Link: ${input.trackingUrl}` : "",
    "",
    "Preparation & Requirements Checklist:",
    ...input.checklist.map((item, idx) => `${idx + 1}. ${item}`),
    "",
    "Warm regards,",
    "Perry Matilda Service Concierge",
  ].filter((line, idx, arr) => line !== "" || (idx > 0 && arr[idx - 1] !== ""));

  return { subject, bodyText: lines.join("\n") };
}
