import type { ServiceDefinitionRecord } from "../serviceCentreHelpers.ts";
import type { FormDefinition, FormFieldDefinition, FormFieldType } from "./types.ts";
import { EXTENDED_PUBLISHED_FORM_DEFINITIONS } from "./extendedDefinitions.ts";

export const SITE_MEASUREMENT_FORM_V1: FormDefinition = {
  id: "form-site-measurement-v1",
  serviceSlug: "site-measurement",
  title: "Home Surveys & Measurements",
  divisionCode: "R",
  version: 1,
  status: "PUBLISHED",
  estimatedResponseTime: "24 hours",
  estimatedDuration: "60–90 min",
  workflowKey: "site_survey",
  notificationRecipients: ["surveys@perrymatilda"],
  stages: [
    {
      key: "service_details",
      title: "Property",
      fields: [
        {
          key: "propertyType",
          type: "radio",
          label: "Property type",
          required: true,
          colSpan: "full",
          options: [
            { value: "house", label: "House" },
            { value: "apartment", label: "Apartment" },
            { value: "office", label: "Office" },
            { value: "villa", label: "Villa" },
          ],
        },
        {
          key: "floorLevel",
          type: "select",
          label: "Floor level",
          required: true,
          colSpan: "half",
          options: [
            { value: "ground", label: "Ground floor" },
            { value: "1", label: "1st floor" },
            { value: "2", label: "2nd floor" },
            { value: "3_plus", label: "3rd floor or higher" },
          ],
        },
        {
          key: "hasElevator",
          type: "radio",
          label: "Service lift available",
          colSpan: "half",
          showWhen: {
            logic: "AND",
            rules: [{ field: "floorLevel", operator: "not_equals", value: "ground" }],
          },
          requiredWhen: {
            logic: "AND",
            rules: [{ field: "floorLevel", operator: "not_equals", value: "ground" }],
          },
          options: [
            { value: "yes", label: "Yes" },
            { value: "no", label: "Stairs only" },
          ],
        },
        {
          key: "accessNotes",
          type: "text",
          label: "Stair / corridor access",
          placeholder: "e.g. Narrow spiral stair, tight turn",
          colSpan: "full",
          showWhen: {
            logic: "AND",
            rules: [
              { field: "floorLevel", operator: "not_equals", value: "ground" },
              { field: "hasElevator", operator: "equals", value: "no" },
            ],
          },
        },
        {
          key: "purpose",
          type: "multiselect",
          label: "Measuring for",
          required: true,
          colSpan: "full",
          options: [
            { value: "pantry", label: "Pantry" },
            { value: "wardrobe", label: "Wardrobe" },
            { value: "living", label: "Living room" },
            { value: "dining", label: "Dining" },
            { value: "bedroom", label: "Bedroom" },
            { value: "office", label: "Office" },
          ],
        },
      ],
    },
    {
      key: "project_details",
      title: "Rooms",
      fields: [
        {
          key: "rooms",
          type: "repeater",
          label: "Rooms to measure",
          addItemLabel: "Add room",
          itemLabel: "Room",
          required: true,
          colSpan: "full",
          validation: { minItems: 1, maxItems: 20 },
          fields: [
            {
              key: "roomName",
              type: "text",
              label: "Room name",
              placeholder: "e.g. Master bedroom",
              required: true,
              colSpan: "half",
            },
            {
              key: "roomType",
              type: "select",
              label: "Room type",
              required: true,
              colSpan: "half",
              options: [
                { value: "kitchen", label: "Kitchen / Pantry" },
                { value: "living", label: "Living room" },
                { value: "bedroom", label: "Bedroom" },
                { value: "dining", label: "Dining room" },
                { value: "office", label: "Office" },
                { value: "outdoor", label: "Outdoor / Balcony" },
              ],
            },
            {
              key: "dimensions",
              type: "dimensions",
              label: "Estimated dimensions",
              unit: "ft",
              required: true,
              colSpan: "full",
            },
            {
              key: "fixturesNote",
              type: "text",
              label: "Doors, windows, or power points",
              placeholder: "Optional",
              colSpan: "full",
            },
          ],
        },
        {
          key: "totalAreaSqFt",
          type: "number",
          label: "Estimated total area",
          colSpan: "half",
          calculateFrom: {
            formula: "sum_repeater_area",
            sourceField: "rooms",
            unit: "sq ft",
          },
        },
        {
          key: "roomCount",
          type: "number",
          label: "Rooms added",
          colSpan: "half",
          calculateFrom: {
            formula: "count_repeater",
            sourceField: "rooms",
          },
        },
      ],
    },
    {
      key: "files",
      title: "Plans & Photos",
      fields: [
        {
          key: "floorPlanFiles",
          type: "multi_file",
          label: "Floor plan or sketch",
          helpText: "PDF, PNG, or JPG",
          colSpan: "full",
          validation: { accept: ["image/jpeg", "image/png", "application/pdf"], maxFileMb: 10, maxFiles: 5 },
        },
        {
          key: "roomPhotos",
          type: "image",
          label: "Room photos",
          helpText: "Optional photos of walls and access",
          colSpan: "full",
          validation: { accept: ["image/jpeg", "image/png", "image/webp"], maxFileMb: 10, maxFiles: 8 },
        },
      ],
    },
    {
      key: "schedule",
      title: "Schedule",
      fields: [
        {
          key: "surveyDate",
          type: "date",
          label: "Preferred date",
          required: true,
          colSpan: "half",
        },
        {
          key: "surveyWindow",
          type: "select",
          label: "Time window",
          required: true,
          colSpan: "half",
          options: [
            { value: "morning", label: "Morning (9 AM – 12 PM)" },
            { value: "afternoon", label: "Afternoon (12 PM – 4 PM)" },
            { value: "evening", label: "Late afternoon (4 PM – 6 PM)" },
          ],
        },
        {
          key: "siteAddress",
          type: "address",
          label: "Property address",
          placeholder: "Street, city, postal code",
          required: true,
          colSpan: "full",
        },
      ],
    },
    {
      key: "contact",
      title: "Contact",
      fields: [
        { key: "contactName", type: "text", label: "Full name", required: true, colSpan: "half", populateFrom: "user.name" },
        { key: "contactEmail", type: "email", label: "Email", required: true, colSpan: "half", populateFrom: "user.email" },
        { key: "contactPhone", type: "tel", label: "Phone", required: true, colSpan: "half", populateFrom: "user.phone" },
        { key: "companyName", type: "text", label: "Company / Studio", placeholder: "Optional", colSpan: "half" },
        { key: "consent", type: "consent", label: "Confirm team may contact me about this survey.", required: true, colSpan: "full" },
      ],
    },
    { key: "review", title: "Review", fields: [] },
  ],
};

export const PANTRY_SOLUTIONS_FORM_V1: FormDefinition = {
  id: "form-pantry-solutions-v1",
  serviceSlug: "pantry-solutions",
  title: "Pantry Solutions",
  divisionCode: "E",
  version: 1,
  status: "PUBLISHED",
  estimatedResponseTime: "24 hours",
  estimatedDuration: "Estimate in 48 hrs",
  workflowKey: "pantry_project",
  notificationRecipients: ["kitchens@perrymatilda"],
  stages: [
    {
      key: "service_details",
      title: "Layout",
      fields: [
        {
          key: "kitchenLayout",
          type: "radio",
          label: "Kitchen layout",
          required: true,
          colSpan: "full",
          options: [
            { value: "straight", label: "Straight (I-Shape)" },
            { value: "l_shape", label: "L-Shape" },
            { value: "u_shape", label: "U-Shape" },
            { value: "galley", label: "Galley (Parallel)" },
            { value: "island", label: "With Island" },
          ],
        },
        {
          key: "kitchenDimensions",
          type: "dimensions",
          label: "Kitchen space",
          unit: "ft",
          required: true,
          colSpan: "full",
        },
        {
          key: "cabinetConfig",
          type: "multiselect",
          label: "Cabinet modules",
          required: true,
          colSpan: "full",
          options: [
            { value: "base", label: "Base cabinets" },
            { value: "wall", label: "Wall cabinets" },
            { value: "tall_pantry", label: "Tall pantry unit" },
            { value: "island", label: "Island counter" },
            { value: "appliance_tower", label: "Appliance tower" },
          ],
        },
      ],
    },
    {
      key: "project_details",
      title: "Finishes & Utilities",
      fields: [
        {
          key: "doorStyle",
          type: "select",
          label: "Door style",
          required: true,
          colSpan: "half",
          options: [
            { value: "slab_matte", label: "Flat Matte" },
            { value: "slab_gloss", label: "Flat High-Gloss" },
            { value: "shaker", label: "Shaker" },
            { value: "fluted", label: "Fluted / Timber" },
            { value: "handleless_gola", label: "Handleless Gola" },
          ],
        },
        {
          key: "carcassMaterial",
          type: "material_selector",
          label: "Core material",
          required: true,
          colSpan: "half",
          options: [
            { value: "marine_ply", label: "Marine Plywood" },
            { value: "hdf_mr", label: "Moisture-Resistant HDF" },
            { value: "solid_teak", label: "Solid Teak" },
            { value: "aluminium", label: "Aluminium Frame" },
          ],
        },
        {
          key: "countertop",
          type: "material_selector",
          label: "Countertop",
          required: true,
          colSpan: "half",
          options: [
            { value: "quartz", label: "Quartz" },
            { value: "granite", label: "Granite" },
            { value: "sintered", label: "Sintered Stone" },
            { value: "solid_surface", label: "Solid Surface" },
            { value: "timber", label: "Solid Timber" },
          ],
        },
        {
          key: "primaryColor",
          type: "color_selector",
          label: "Primary colour",
          required: true,
          colSpan: "half",
          options: [
            { value: "chalk_white", label: "Chalk White", swatchHex: "#f4f3ef" },
            { value: "warm_greige", label: "Warm Greige", swatchHex: "#cbc5ba" },
            { value: "sage_green", label: "Sage", swatchHex: "#7c9082" },
            { value: "deep_teal", label: "Deep Teal", swatchHex: "#0c4a55" },
            { value: "charcoal", label: "Charcoal", swatchHex: "#1f2937" },
            { value: "natural_oak", label: "Natural Oak", swatchHex: "#c29b6c" },
          ],
        },
        {
          key: "appliances",
          type: "multiselect",
          label: "Built-in appliances & wet zones",
          colSpan: "full",
          options: [
            { value: "sink", label: "Sink / Wet zone" },
            { value: "hob", label: "Gas / Induction hob" },
            { value: "hood", label: "Cooker hood" },
            { value: "oven", label: "Built-in oven" },
            { value: "dishwasher", label: "Dishwasher" },
            { value: "fridge", label: "Integrated fridge" },
          ],
        },
        {
          key: "plumbingNeeds",
          type: "select",
          label: "Plumbing status",
          colSpan: "half",
          showWhen: {
            logic: "OR",
            rules: [
              { field: "appliances", operator: "contains", value: "sink" },
              { field: "appliances", operator: "contains", value: "dishwasher" },
            ],
          },
          requiredWhen: {
            logic: "OR",
            rules: [
              { field: "appliances", operator: "contains", value: "sink" },
              { field: "appliances", operator: "contains", value: "dishwasher" },
            ],
          },
          options: [
            { value: "existing", label: "Points already installed" },
            { value: "relocate", label: "Need relocation" },
            { value: "new", label: "New plumbing required" },
          ],
        },
        {
          key: "electricalNeeds",
          type: "select",
          label: "Electrical & power points",
          colSpan: "half",
          showWhen: {
            logic: "OR",
            rules: [
              { field: "appliances", operator: "contains", value: "oven" },
              { field: "appliances", operator: "contains", value: "hob" },
              { field: "appliances", operator: "contains", value: "hood" },
              { field: "appliances", operator: "contains", value: "dishwasher" },
              { field: "appliances", operator: "contains", value: "fridge" },
            ],
          },
          requiredWhen: {
            logic: "OR",
            rules: [
              { field: "appliances", operator: "contains", value: "oven" },
              { field: "appliances", operator: "contains", value: "hob" },
              { field: "appliances", operator: "contains", value: "hood" },
              { field: "appliances", operator: "contains", value: "dishwasher" },
              { field: "appliances", operator: "contains", value: "fridge" },
            ],
          },
          options: [
            { value: "existing", label: "Points already installed" },
            { value: "upgrade", label: "Need wiring / breaker upgrade" },
            { value: "new", label: "New points required" },
          ],
        },
        {
          key: "budget",
          type: "currency",
          label: "Estimated budget",
          unit: "LKR",
          placeholder: "e.g. 1500000",
          colSpan: "half",
        },
        {
          key: "needInstallation",
          type: "checkbox",
          label: "Include full installation",
          defaultValue: true,
          colSpan: "half",
        },
      ],
    },
    {
      key: "files",
      title: "Plans & Inspiration",
      fields: [
        {
          key: "kitchenPlan",
          type: "multi_file",
          label: "Kitchen floor plan or sketch",
          helpText: "PDF, PNG, or JPG",
          colSpan: "full",
          validation: { accept: ["image/jpeg", "image/png", "application/pdf"], maxFileMb: 10, maxFiles: 5 },
        },
        {
          key: "inspirationPhotos",
          type: "image",
          label: "Reference photos",
          helpText: "Optional style references",
          colSpan: "full",
          validation: { accept: ["image/jpeg", "image/png", "image/webp"], maxFileMb: 10, maxFiles: 6 },
        },
      ],
    },
    {
      key: "schedule",
      title: "Site Visit",
      fields: [
        { key: "preferredDate", type: "date", label: "Preferred measure date", colSpan: "half" },
        { key: "targetCompletion", type: "date", label: "Target completion", colSpan: "half" },
        { key: "siteAddress", type: "address", label: "Property address", required: true, colSpan: "full" },
      ],
    },
    {
      key: "contact",
      title: "Contact",
      fields: [
        { key: "contactName", type: "text", label: "Full name", required: true, colSpan: "half", populateFrom: "user.name" },
        { key: "contactEmail", type: "email", label: "Email", required: true, colSpan: "half", populateFrom: "user.email" },
        { key: "contactPhone", type: "tel", label: "Phone", required: true, colSpan: "half", populateFrom: "user.phone" },
        { key: "consent", type: "consent", label: "Confirm team may contact me about this pantry brief.", required: true, colSpan: "full" },
      ],
    },
    { key: "review", title: "Review", fields: [] },
  ],
};

export const REPAIR_AND_PARTS_FORM_V1: FormDefinition = {
  id: "form-repair-and-parts-v1",
  serviceSlug: "repair-and-parts",
  title: "Repairs & Spare Parts",
  divisionCode: "R",
  version: 1,
  status: "PUBLISHED",
  estimatedResponseTime: "24 hours",
  estimatedDuration: "45–120 min",
  workflowKey: "repair_ticket",
  notificationRecipients: ["repairs@perrymatilda"],
  stages: [
    {
      key: "service_details",
      title: "Issue",
      fields: [
        {
          key: "furnitureCategory",
          type: "searchable_select",
          label: "Item type",
          required: true,
          colSpan: "half",
          options: [
            { value: "sofa", label: "Sofa / Sectional" },
            { value: "chair", label: "Chair / Armchair" },
            { value: "table", label: "Dining / Coffee Table" },
            { value: "wardrobe", label: "Wardrobe / Cabinet" },
            { value: "pantry", label: "Pantry / Kitchen Unit" },
            { value: "bed", label: "Bed Frame" },
            { value: "office", label: "Office Furniture" },
          ],
        },
        {
          key: "orderReference",
          type: "order_selector",
          label: "Order or SKU reference",
          placeholder: "Optional (e.g. PM-1042)",
          colSpan: "half",
        },
        {
          key: "defectCategory",
          type: "select",
          label: "Issue type",
          required: true,
          colSpan: "half",
          options: [
            { value: "structural", label: "Frame / Joint damage" },
            { value: "upholstery", label: "Fabric / Foam wear" },
            { value: "hardware", label: "Hinges / Runners / Castors" },
            { value: "finish", label: "Surface scratch / Stain" },
            { value: "spare_part", label: "Spare part replacement" },
          ],
        },
        {
          key: "partQuantity",
          type: "quantity",
          label: "Parts needed",
          defaultValue: 1,
          colSpan: "half",
          showWhen: {
            logic: "AND",
            rules: [{ field: "defectCategory", operator: "equals", value: "spare_part" }],
          },
          requiredWhen: {
            logic: "AND",
            rules: [{ field: "defectCategory", operator: "equals", value: "spare_part" }],
          },
          validation: { min: 1, max: 100 },
        },
        {
          key: "damageSummary",
          type: "textarea",
          label: "Issue details",
          placeholder: "Short note on what needs fixing",
          required: true,
          colSpan: "full",
          validation: { minLength: 8, maxLength: 800 },
        },
      ],
    },
    {
      key: "project_details",
      title: "Warranty",
      fields: [
        {
          key: "purchaseDate",
          type: "date",
          label: "Purchase date",
          colSpan: "half",
        },
        {
          key: "warrantyStatus",
          type: "radio",
          label: "Warranty status",
          required: true,
          colSpan: "half",
          options: [
            { value: "under_warranty", label: "Under warranty" },
            { value: "out_of_warranty", label: "Out of warranty" },
            { value: "not_sure", label: "Not sure" },
          ],
        },
        {
          key: "warrantyReference",
          type: "text",
          label: "Warranty certificate / invoice no.",
          placeholder: "e.g. WR-2025-88",
          colSpan: "full",
          showWhen: {
            logic: "AND",
            rules: [{ field: "warrantyStatus", operator: "equals", value: "under_warranty" }],
          },
          requiredWhen: {
            logic: "AND",
            rules: [{ field: "warrantyStatus", operator: "equals", value: "under_warranty" }],
          },
        },
      ],
    },
    {
      key: "files",
      title: "Photos",
      fields: [
        {
          key: "damagePhotos",
          type: "image",
          label: "Damage photos",
          helpText: "Clear close-up & full view",
          colSpan: "full",
          validation: { accept: ["image/jpeg", "image/png", "image/webp"], maxFileMb: 10, maxFiles: 6 },
        },
        {
          key: "invoiceFile",
          type: "file",
          label: "Proof of purchase",
          colSpan: "full",
          showWhen: {
            logic: "AND",
            rules: [{ field: "warrantyStatus", operator: "equals", value: "under_warranty" }],
          },
          validation: { accept: ["image/jpeg", "image/png", "application/pdf"], maxFileMb: 10 },
        },
      ],
    },
    {
      key: "schedule",
      title: "Inspection",
      fields: [
        {
          key: "inspectionMode",
          type: "radio",
          label: "Preferred inspection",
          required: true,
          colSpan: "full",
          options: [
            { value: "on_site", label: "Technician visit" },
            { value: "workshop", label: "Workshop drop-off" },
            { value: "photo_review", label: "Photo review first" },
          ],
        },
        {
          key: "preferredDate",
          type: "date",
          label: "Preferred date",
          colSpan: "half",
          hideWhen: {
            logic: "AND",
            rules: [{ field: "inspectionMode", operator: "equals", value: "photo_review" }],
          },
        },
        {
          key: "siteAddress",
          type: "address",
          label: "Location address",
          colSpan: "full",
          hideWhen: {
            logic: "AND",
            rules: [{ field: "inspectionMode", operator: "equals", value: "workshop" }],
          },
          requiredWhen: {
            logic: "AND",
            rules: [{ field: "inspectionMode", operator: "equals", value: "on_site" }],
          },
        },
      ],
    },
    {
      key: "contact",
      title: "Contact",
      fields: [
        { key: "contactName", type: "text", label: "Full name", required: true, colSpan: "half", populateFrom: "user.name" },
        { key: "contactEmail", type: "email", label: "Email", required: true, colSpan: "half", populateFrom: "user.email" },
        { key: "contactPhone", type: "tel", label: "Phone", required: true, colSpan: "half", populateFrom: "user.phone" },
        { key: "consent", type: "consent", label: "Confirm team may contact me about this repair.", required: true, colSpan: "full" },
      ],
    },
    { key: "review", title: "Review", fields: [] },
  ],
};

export const PUBLISHED_FORM_DEFINITIONS: Record<string, FormDefinition> = {
  "site-measurement": SITE_MEASUREMENT_FORM_V1,
  "pantry-solutions": PANTRY_SOLUTIONS_FORM_V1,
  "repair-and-parts": REPAIR_AND_PARTS_FORM_V1,
  ...EXTENDED_PUBLISHED_FORM_DEFINITIONS,
};

export function getPublishedFormDefinition(slug: string): FormDefinition | null {
  return PUBLISHED_FORM_DEFINITIONS[slug] || null;
}

export function convertLegacyServiceToFormDefinition(
  service: ServiceDefinitionRecord
): FormDefinition {
  const existing = getPublishedFormDefinition(service.slug);
  if (existing) return existing;

  const fields: FormFieldDefinition[] = (service.fields || []).map((f) => ({
    key: f.name,
    type: f.type as FormFieldType,
    label: f.label,
    placeholder: f.placeholder,
    helpText: f.helpText,
    required: f.required,
    colSpan: f.colSpan || (f.type === "textarea" ? "full" : "half"),
    options: (f.options || []).map((opt) => ({ value: opt.value, label: opt.label })),
  }));

  return {
    id: `form-${service.slug}-legacy-v1`,
    serviceSlug: service.slug,
    title: service.title,
    divisionCode:
      service.divisionCode ||
      (service.category === "DESIGN_AND_SPACE"
        ? "DQ"
        : service.category === "CRAFT_AND_UPHOLSTERY"
        ? "E"
        : "R"),
    version: 1,
    status: "PUBLISHED",
    estimatedResponseTime: "24 hours",
    estimatedDuration: service.estimatedDurationLabel,
    workflowKey: service.slug.replace(/-/g, "_"),
    notificationRecipients: ["services@perrymatilda"],
    stages: [
      { key: "service_details", title: "Details", fields },
      {
        key: "contact",
        title: "Contact",
        fields: [
          { key: "contactName", type: "text", label: "Full name", required: true, colSpan: "half", populateFrom: "user.name" },
          { key: "contactEmail", type: "email", label: "Email", required: true, colSpan: "half", populateFrom: "user.email" },
          { key: "contactPhone", type: "tel", label: "Phone", required: true, colSpan: "half", populateFrom: "user.phone" },
          { key: "siteAddress", type: "address", label: "Address", required: Boolean(service.requiresSiteVisit), colSpan: "full" },
          { key: "consent", type: "consent", label: "Confirm team may contact me about this request.", required: true, colSpan: "full" },
        ],
      },
      { key: "review", title: "Review", fields: [] },
    ],
  };
}
