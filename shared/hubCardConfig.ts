import type { ServiceCardEffect } from "./serviceCardConfig";

export type HubCardPaletteId =
  | "crisp-white"
  | "coral-orange"
  | "deep-obsidian"
  | "emerald-teal"
  | "electric-azure"
  | "charcoal-graphite"
  | "vibrant-turquoise"
  | "copper-amber"
  | "indigo-violet";

export interface HubCardPalette {
  id: HubCardPaletteId;
  bgFrom: string;
  bgTo: string;
  isDark: boolean;
  ctaBg: string;
  ctaIconColor: string;
  accentColor: string;
}

export const HUB_CARD_PALETTES: Record<HubCardPaletteId, HubCardPalette> = {
  "crisp-white": {
    id: "crisp-white",
    bgFrom: "#ffffff",
    bgTo: "#f8fafc",
    isDark: false,
    ctaBg: "#0f172a",
    ctaIconColor: "#ffffff",
    accentColor: "#0f172a",
  },
  "coral-orange": {
    id: "coral-orange",
    bgFrom: "#ff4d29",
    bgTo: "#ff9b42",
    isDark: true,
    ctaBg: "#ffffff",
    ctaIconColor: "#ff5a2d",
    accentColor: "#ff6b35",
  },
  "deep-obsidian": {
    id: "deep-obsidian",
    bgFrom: "#0b0d11",
    bgTo: "#272b36",
    isDark: true,
    ctaBg: "#ffffff",
    ctaIconColor: "#0f172a",
    accentColor: "#0f172a",
  },
  "emerald-teal": {
    id: "emerald-teal",
    bgFrom: "#092f3b",
    bgTo: "#008f7a",
    isDark: true,
    ctaBg: "#ffffff",
    ctaIconColor: "#0b3b49",
    accentColor: "#008f7a",
  },
  "electric-azure": {
    id: "electric-azure",
    bgFrom: "#1d4ed8",
    bgTo: "#0ea5e9",
    isDark: true,
    ctaBg: "#ffffff",
    ctaIconColor: "#1d4ed8",
    accentColor: "#0ea5e9",
  },
  "charcoal-graphite": {
    id: "charcoal-graphite",
    bgFrom: "#18181b",
    bgTo: "#334155",
    isDark: true,
    ctaBg: "#f97316",
    ctaIconColor: "#ffffff",
    accentColor: "#f97316",
  },
  "vibrant-turquoise": {
    id: "vibrant-turquoise",
    bgFrom: "#0d9488",
    bgTo: "#2dd4bf",
    isDark: true,
    ctaBg: "#ffffff",
    ctaIconColor: "#0f766e",
    accentColor: "#14b8a6",
  },
  "copper-amber": {
    id: "copper-amber",
    bgFrom: "#92400e",
    bgTo: "#ea580c",
    isDark: true,
    ctaBg: "#ffffff",
    ctaIconColor: "#b45309",
    accentColor: "#ea580c",
  },
  "indigo-violet": {
    id: "indigo-violet",
    bgFrom: "#4c1d95",
    bgTo: "#7c3aed",
    isDark: true,
    ctaBg: "#ffffff",
    ctaIconColor: "#6d28d9",
    accentColor: "#7c3aed",
  },
};

export interface HubFeatureCardSpec<TCategory extends string = string> {
  key: string;
  line1: string;
  line2: string;
  cta: string;
  category: TCategory;
  palette: HubCardPaletteId;
  effect: ServiceCardEffect;
  iconName: string;
  routeTo?: string;
  keywords?: string[];
}

export interface HubFilterOption<TCategory extends string = string> {
  id: "all" | TCategory;
  label: string;
}

export type CustomerCardCategory = "care" | "design" | "planning";

export const CUSTOMER_HUB_FILTERS: HubFilterOption<CustomerCardCategory>[] = [
  { id: "all", label: "All" },
  { id: "care", label: "Care & Proof" },
  { id: "design", label: "Design & Samples" },
  { id: "planning", label: "Specs & Visit" },
];

export const CUSTOMER_HUB_CARDS: HubFeatureCardSpec<CustomerCardCategory>[] = [
  {
    key: "complaints",
    line1: "Complaints",
    line2: "& Resolution",
    cta: "LOG CASE",
    category: "care",
    palette: "crisp-white",
    effect: "grid-shimmer",
    iconName: "MessageSquareWarning",
    keywords: ["issue", "damage", "support", "case", "claim", "ticket", "help"],
  },
  {
    key: "reviews",
    line1: "Customer",
    line2: "Reviews",
    cta: "RATE NOW",
    category: "care",
    palette: "coral-orange",
    effect: "3d-spin",
    iconName: "Star",
    keywords: ["rating", "feedback", "stars", "review", "verified"],
  },
  {
    key: "major-projects",
    line1: "Major",
    line2: "Projects",
    cta: "EXPLORE",
    category: "care",
    palette: "deep-obsidian",
    effect: "particles",
    iconName: "Building2",
    keywords: ["installations", "villa", "office", "commercial", "portfolio", "case study"],
  },
  {
    key: "testimonials",
    line1: "Client",
    line2: "Testimonials",
    cta: "READ STORIES",
    category: "care",
    palette: "emerald-teal",
    effect: "floating-orbs",
    iconName: "Quote",
    keywords: ["stories", "quotes", "clients", "feedback", "experience"],
  },
  {
    key: "consultation",
    line1: "Remote",
    line2: "Consult",
    cta: "BOOK CALL",
    category: "design",
    palette: "crisp-white",
    effect: "grid-shimmer",
    iconName: "Video",
    keywords: ["video", "advisor", "designer", "call", "online", "advice"],
  },
  {
    key: "samples",
    line1: "Fabric",
    line2: "& Samples",
    cta: "ORDER KIT",
    category: "design",
    palette: "electric-azure",
    effect: "particles",
    iconName: "Palette",
    keywords: ["swatch", "leather", "timber", "finish", "loan", "material"],
  },
  {
    key: "styling",
    line1: "Room",
    line2: "Styling",
    cta: "START BRIEF",
    category: "design",
    palette: "charcoal-graphite",
    effect: "3d-spin",
    iconName: "Sparkles",
    keywords: ["interior", "decor", "moodboard", "layout", "living", "bedroom"],
  },
  {
    key: "room-plan",
    line1: "3D Room",
    line2: "Planner",
    cta: "OPEN 3D",
    category: "design",
    palette: "vibrant-turquoise",
    effect: "particles",
    iconName: "LayoutGrid",
    keywords: ["3d", "floorplan", "dimensions", "layout", "space", "plan"],
  },
  {
    key: "compare",
    line1: "Compare",
    line2: "Furniture",
    cta: "COMPARE",
    category: "design",
    palette: "copper-amber",
    effect: "floating-orbs",
    iconName: "Layers",
    keywords: ["side by side", "finishes", "specs", "compare", "options"],
  },
  {
    key: "configure",
    line1: "Custom",
    line2: "Bundles",
    cta: "CONFIGURE",
    category: "design",
    palette: "indigo-violet",
    effect: "pulse-ring",
    iconName: "Box",
    keywords: ["bundle", "set", "custom", "fit", "package"],
  },
  {
    key: "budget",
    line1: "Budget",
    line2: "Estimator",
    cta: "CALCULATE",
    category: "planning",
    palette: "crisp-white",
    effect: "grid-shimmer",
    iconName: "Calculator",
    keywords: ["price", "cost", "estimate", "tiers", "quote", "calculator"],
  },
  {
    key: "cad",
    line1: "CAD &",
    line2: "2D Files",
    cta: "GET FILES",
    category: "planning",
    palette: "coral-orange",
    effect: "3d-spin",
    iconName: "FileCode2",
    keywords: ["bim", "dwg", "revit", "architect", "drawings", "3d model"],
  },
  {
    key: "compatibility",
    line1: "Fit & Space",
    line2: "Checker",
    cta: "CHECK FIT",
    category: "planning",
    palette: "deep-obsidian",
    effect: "particles",
    iconName: "Compass",
    keywords: ["size", "measure", "doorway", "clearance", "compatibility"],
  },
  {
    key: "documents",
    line1: "Spec",
    line2: "Sheets",
    cta: "DOWNLOAD",
    category: "planning",
    palette: "emerald-teal",
    effect: "floating-orbs",
    iconName: "FileDown",
    keywords: ["pdf", "certificate", "warranty", "care guide", "datasheet"],
  },
  {
    key: "stock",
    line1: "Stock",
    line2: "Alerts",
    cta: "NOTIFY ME",
    category: "planning",
    palette: "electric-azure",
    effect: "particles",
    iconName: "Bell",
    keywords: ["inventory", "availability", "restock", "lead time", "check"],
  },
  {
    key: "studio",
    line1: "Showroom",
    line2: "Visit",
    cta: "BOOK VISIT",
    category: "planning",
    palette: "copper-amber",
    effect: "pulse-ring",
    iconName: "MapPin",
    keywords: ["appointment", "studio", "location", "in person", "visit"],
  },
];

export type SupplierCardCategory = "onboarding" | "procurement" | "commercial";

export const SUPPLIER_HUB_FILTERS: HubFilterOption<SupplierCardCategory>[] = [
  { id: "all", label: "All" },
  { id: "onboarding", label: "Onboarding" },
  { id: "procurement", label: "Orders & Stock" },
  { id: "commercial", label: "Commercial" },
];

export const SUPPLIER_HUB_CARDS: HubFeatureCardSpec<SupplierCardCategory>[] = [
  {
    key: "register",
    line1: "Supplier",
    line2: "Registration",
    cta: "REGISTER",
    category: "onboarding",
    palette: "crisp-white",
    effect: "grid-shimmer",
    iconName: "UserPlus",
    keywords: ["onboard", "vendor", "compliance", "vat", "iso", "vault", "signup"],
  },
  {
    key: "rfq",
    line1: "BOQ &",
    line2: "Trade RFQ",
    cta: "SUBMIT RFQ",
    category: "procurement",
    palette: "coral-orange",
    effect: "3d-spin",
    iconName: "FileSpreadsheet",
    keywords: ["quote", "tender", "bulk", "b2b", "boq", "pricing"],
  },
  {
    key: "suppliers",
    line1: "Factory &",
    line2: "Samples",
    cta: "REQUEST",
    category: "onboarding",
    palette: "deep-obsidian",
    effect: "particles",
    iconName: "Factory",
    keywords: ["special order", "swatch", "custom run", "manufacturer", "factory"],
  },
  {
    key: "stock-hold",
    line1: "Stock",
    line2: "Reservations",
    cta: "LOCK STOCK",
    category: "procurement",
    palette: "emerald-teal",
    effect: "floating-orbs",
    iconName: "Clock",
    keywords: ["hold", "inventory", "reserve", "allocation", "warehouse"],
  },
  {
    key: "substitutions",
    line1: "SKU",
    line2: "Substitutions",
    cta: "PROPOSE",
    category: "procurement",
    palette: "crisp-white",
    effect: "grid-shimmer",
    iconName: "RefreshCw",
    keywords: ["alternative", "quote review", "replace", "sku", "approval"],
  },
  {
    key: "milestones",
    line1: "Production",
    line2: "Milestones",
    cta: "TRACK LIVE",
    category: "procurement",
    palette: "electric-azure",
    effect: "particles",
    iconName: "PackageCheck",
    keywords: ["po", "manufacturing", "dispatch", "delivery", "schedule", "tracking"],
  },
  {
    key: "spares",
    line1: "Spares &",
    line2: "Hardware",
    cta: "ORDER PARTS",
    category: "commercial",
    palette: "charcoal-graphite",
    effect: "3d-spin",
    iconName: "Wrench",
    keywords: ["parts", "hinges", "components", "b2b", "replacement", "hardware"],
  },
  {
    key: "offers",
    line1: "Commercial",
    line2: "Offers",
    cta: "VIEW OFFERS",
    category: "commercial",
    palette: "vibrant-turquoise",
    effect: "particles",
    iconName: "FileCheck2",
    keywords: ["clearance", "private label", "sponsored", "deals", "trade offers"],
  },
  {
    key: "partner-portal",
    line1: "Partner",
    line2: "Workspace",
    cta: "OPEN PORTAL",
    category: "commercial",
    palette: "copper-amber",
    effect: "floating-orbs",
    iconName: "Briefcase",
    routeTo: "/partners",
    keywords: ["portal", "assignments", "dashboard", "partner"],
  },
];

export type AdminHubCategory = "account" | "security" | "settings";

export const ADMIN_ACCOUNT_SETTINGS_FILTERS: HubFilterOption<AdminHubCategory>[] = [
  { id: "all", label: "All" },
  { id: "account", label: "Account" },
  { id: "security", label: "Security" },
  { id: "settings", label: "Settings" },
];

export const ADMIN_ACCOUNT_SETTINGS_CARDS: HubFeatureCardSpec<AdminHubCategory>[] = [
  {
    key: "profile",
    line1: "Admin",
    line2: "Profile",
    cta: "EDIT PROFILE",
    category: "account",
    palette: "crisp-white",
    effect: "grid-shimmer",
    iconName: "UserCheck",
  },
  {
    key: "password",
    line1: "Account",
    line2: "Password",
    cta: "UPDATE KEY",
    category: "security",
    palette: "coral-orange",
    effect: "3d-spin",
    iconName: "KeyRound",
  },
  {
    key: "sessions",
    line1: "Active",
    line2: "Sessions",
    cta: "MANAGE",
    category: "security",
    palette: "deep-obsidian",
    effect: "particles",
    iconName: "MonitorSmartphone",
  },
  {
    key: "security-2fa",
    line1: "2FA &",
    line2: "Access Vault",
    cta: "CONFIGURE",
    category: "security",
    palette: "emerald-teal",
    effect: "floating-orbs",
    iconName: "ShieldCheck",
    routeTo: "/AdminSecurity",
  },
  {
    key: "contact",
    line1: "Store",
    line2: "Contact",
    cta: "EDIT INFO",
    category: "settings",
    palette: "crisp-white",
    effect: "grid-shimmer",
    iconName: "Phone",
  },
  {
    key: "portal-rules",
    line1: "Portal",
    line2: "Operations",
    cta: "CONFIGURE",
    category: "settings",
    palette: "electric-azure",
    effect: "particles",
    iconName: "SlidersHorizontal",
  },
  {
    key: "team",
    line1: "Admin",
    line2: "Team",
    cta: "VIEW TEAM",
    category: "account",
    palette: "charcoal-graphite",
    effect: "3d-spin",
    iconName: "Users",
  },
  {
    key: "theme-colors",
    line1: "Card &",
    line2: "Theme Colors",
    cta: "CUSTOMIZE",
    category: "settings",
    palette: "vibrant-turquoise",
    effect: "particles",
    iconName: "Palette",
  },
  {
    key: "seasonal-fx",
    line1: "Live Motion",
    line2: "& Effects",
    cta: "CONTROL FX",
    category: "settings",
    palette: "copper-amber",
    effect: "floating-orbs",
    iconName: "Sparkles",
    routeTo: "/AdminSeasonalEffects",
  },
];

export function filterHubCards<TCategory extends string>(
  cards: readonly HubFeatureCardSpec<TCategory>[],
  category: "all" | TCategory
): HubFeatureCardSpec<TCategory>[] {
  if (category === "all") return [...cards];
  return cards.filter((c) => c.category === category);
}

export function searchHubCards<TCategory extends string>(
  cards: readonly HubFeatureCardSpec<TCategory>[],
  category: "all" | TCategory,
  query: string
): HubFeatureCardSpec<TCategory>[] {
  const byCategory = filterHubCards(cards, category);
  const terms = query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
  if (terms.length === 0) return byCategory;
  return byCategory.filter((card) => {
    const haystack = [
      card.key,
      card.line1,
      card.line2,
      card.cta,
      card.category,
      ...(card.keywords || []),
    ]
      .join(" ")
      .toLowerCase();
    return terms.every((t) => haystack.includes(t));
  });
}

export function getHubPalette(paletteId: HubCardPaletteId): HubCardPalette {
  return HUB_CARD_PALETTES[paletteId] || HUB_CARD_PALETTES["crisp-white"];
}
