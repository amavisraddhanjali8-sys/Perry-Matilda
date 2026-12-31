import { and, desc, eq } from "drizzle-orm";
import { db, isMemoryFallbackActive, markDatabaseOffline } from "./index.ts";
import { formDefinitions, formVersions } from "./schema.ts";
import {
  countFieldsInStages,
  type AdminFormDetail,
  type AdminFormSummary,
  type FormVersionSummary,
  type MessageInboxThread,
  type MessageSenderRole,
  type MessageVisibility,
  type SaveFormDraftInput,
  type ServiceRequestMessageRecord,
} from "../../shared/formEngine/builderSchema.ts";
import {
  convertLegacyServiceToFormDefinition,
  getPublishedFormDefinition,
} from "../../shared/formEngine/definitions.ts";
import type { FormDefinition, FormStageDefinition, ServiceDivisionCode } from "../../shared/formEngine/types.ts";
import type { ServiceDefinitionRecord } from "../../shared/serviceCentreHelpers.ts";

interface StoredFormDefMem {
  id: number;
  serviceSlug: string;
  name: string;
  divisionCode: string;
  isActive: boolean;
  createdByEmail: string;
  createdAt: string;
  updatedAt: string;
}

interface StoredFormVersionMem {
  id: number;
  formDefinitionId: number;
  serviceSlug: string;
  versionNo: number;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  definition: FormDefinition;
  publishedByEmail: string;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

interface FormBuilderMemoryState {
  nextDefId: number;
  nextVersionId: number;
  nextMessageId: number;
  defs: StoredFormDefMem[];
  versions: StoredFormVersionMem[];
  messages: ServiceRequestMessageRecord[];
}

declare global {
  var _perryFormBuilderMem: FormBuilderMemoryState | undefined;
}

function getFormMem(): FormBuilderMemoryState {
  if (!global._perryFormBuilderMem) {
    global._perryFormBuilderMem = {
      nextDefId: 1,
      nextVersionId: 1,
      nextMessageId: 1,
      defs: [],
      versions: [],
      messages: [],
    };
  }
  return global._perryFormBuilderMem;
}

function cloneForm<T>(val: T): T {
  return JSON.parse(JSON.stringify(val)) as T;
}

function buildDefinitionFromVersionRow(
  defRow: { id: number; serviceSlug: string; name: string; divisionCode: string },
  verRow: {
    id: number;
    versionNo: number;
    status: string;
    stagesJson: unknown;
    schemaJson: unknown;
  }
): FormDefinition {
  const schema = (verRow.schemaJson && typeof verRow.schemaJson === "object"
    ? verRow.schemaJson
    : {}) as Record<string, unknown>;
  const stages = (Array.isArray(verRow.stagesJson)
    ? verRow.stagesJson
    : []) as FormStageDefinition[];
  return {
    id: String(schema.id || `form-${defRow.serviceSlug}-v${verRow.versionNo}`),
    serviceSlug: defRow.serviceSlug,
    title: String(schema.title || defRow.name),
    divisionCode: String(schema.divisionCode || defRow.divisionCode || "R") as ServiceDivisionCode,
    version: verRow.versionNo,
    status: (verRow.status as "DRAFT" | "PUBLISHED" | "ARCHIVED") || "PUBLISHED",
    estimatedResponseTime: String(schema.estimatedResponseTime || "24 hours"),
    estimatedDuration: schema.estimatedDuration ? String(schema.estimatedDuration) : undefined,
    workflowKey: String(schema.workflowKey || defRow.serviceSlug.replace(/-/g, "_")),
    notificationRecipients: Array.isArray(schema.notificationRecipients)
      ? schema.notificationRecipients.map(String)
      : [],
    stages,
  };
}

function getFallbackPublishedForm(
  slug: string,
  service?: ServiceDefinitionRecord | null
): FormDefinition | null {
  const seeded = getPublishedFormDefinition(slug);
  if (seeded) return cloneForm(seeded);
  if (service) return cloneForm(convertLegacyServiceToFormDefinition(service));
  return null;
}

// ============================================================================
// FORM DEFINITIONS & VERSIONING
// ============================================================================

export async function resolveLivePublishedForm(
  slug: string,
  service?: ServiceDefinitionRecord | null
): Promise<FormDefinition | null> {
  const cleanSlug = slug.trim().toLowerCase();

  if (!isMemoryFallbackActive()) {
    try {
      const [defRow] = await db
        .select()
        .from(formDefinitions)
        .where(eq(formDefinitions.serviceSlug, cleanSlug))
        .limit(1);
      if (defRow) {
        const [verRow] = await db
          .select()
          .from(formVersions)
          .where(
            and(
              eq(formVersions.formDefinitionId, defRow.id),
              eq(formVersions.status, "PUBLISHED")
            )
          )
          .orderBy(desc(formVersions.versionNo))
          .limit(1);
        if (verRow) {
          return buildDefinitionFromVersionRow(defRow, verRow);
        }
      }
      return getFallbackPublishedForm(cleanSlug, service);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  const mem = getFormMem();
  const published = mem.versions
    .filter((v) => v.serviceSlug === cleanSlug && v.status === "PUBLISHED")
    .sort((a, b) => b.versionNo - a.versionNo)[0];
  if (published) return cloneForm(published.definition);
  return getFallbackPublishedForm(cleanSlug, service);
}

export async function listAdminFormSummaries(
  services: ServiceDefinitionRecord[]
): Promise<AdminFormSummary[]> {
  const mem = getFormMem();
  const dbMap = new Map<
    string,
    {
      publishedVersionNo: number | null;
      hasDraft: boolean;
      draftUpdatedAt: string | null;
      stages: FormStageDefinition[];
    }
  >();

  if (!isMemoryFallbackActive()) {
    try {
      const defs = await db.select().from(formDefinitions);
      const vers = await db.select().from(formVersions).orderBy(desc(formVersions.versionNo));
      for (const def of defs) {
        const defVers = vers.filter((v) => v.formDefinitionId === def.id);
        const pub = defVers.find((v) => v.status === "PUBLISHED");
        const drf = defVers.find((v) => v.status === "DRAFT");
        const active = pub || drf;
        dbMap.set(def.serviceSlug, {
          publishedVersionNo: pub?.versionNo ?? null,
          hasDraft: Boolean(drf),
          draftUpdatedAt: drf ? drf.createdAt.toISOString() : null,
          stages: (Array.isArray(active?.stagesJson)
            ? active.stagesJson
            : []) as FormStageDefinition[],
        });
      }
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  return services.map((svc) => {
    const slug = svc.slug;
    const dbEntry = dbMap.get(slug);
    if (dbEntry) {
      const baseStages = dbEntry.stages.length > 0
        ? dbEntry.stages
        : getFallbackPublishedForm(slug, svc)?.stages || [];
      return {
        serviceSlug: slug,
        serviceTitle: svc.title,
        divisionCode: svc.divisionCode || "R",
        publishedVersionNo: dbEntry.publishedVersionNo,
        hasDraft: dbEntry.hasDraft,
        draftUpdatedAt: dbEntry.draftUpdatedAt,
        stageCount: baseStages.length,
        fieldCount: countFieldsInStages(baseStages),
      };
    }

    const memPub = mem.versions
      .filter((v) => v.serviceSlug === slug && v.status === "PUBLISHED")
      .sort((a, b) => b.versionNo - a.versionNo)[0];
    const memDraft = mem.versions
      .filter((v) => v.serviceSlug === slug && v.status === "DRAFT")
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
    const fallback = getFallbackPublishedForm(slug, svc);
    const active = memPub?.definition || memDraft?.definition || fallback;
    const stages = active?.stages || [];

    return {
      serviceSlug: slug,
      serviceTitle: svc.title,
      divisionCode: active?.divisionCode || svc.divisionCode || "R",
      publishedVersionNo: memPub?.versionNo ?? (getPublishedFormDefinition(slug) ? 1 : null),
      hasDraft: Boolean(memDraft),
      draftUpdatedAt: memDraft?.updatedAt ?? null,
      stageCount: stages.length,
      fieldCount: countFieldsInStages(stages),
    };
  });
}

export async function getAdminFormDetail(
  service: ServiceDefinitionRecord
): Promise<AdminFormDetail> {
  const cleanSlug = service.slug.trim().toLowerCase();
  const fallback =
    getFallbackPublishedForm(cleanSlug, service) || convertLegacyServiceToFormDefinition(service);

  if (!isMemoryFallbackActive()) {
    try {
      const [defRow] = await db
        .select()
        .from(formDefinitions)
        .where(eq(formDefinitions.serviceSlug, cleanSlug))
        .limit(1);

      if (defRow) {
        const verRows = await db
          .select()
          .from(formVersions)
          .where(eq(formVersions.formDefinitionId, defRow.id))
          .orderBy(desc(formVersions.versionNo));

        const versions: FormVersionSummary[] = verRows.map((v) => {
          const def = buildDefinitionFromVersionRow(defRow, v);
          return {
            id: v.id,
            formDefinitionId: v.formDefinitionId,
            serviceSlug: cleanSlug,
            versionNo: v.versionNo,
            status: v.status as "DRAFT" | "PUBLISHED" | "ARCHIVED",
            stageCount: def.stages.length,
            fieldCount: countFieldsInStages(def.stages),
            publishedByEmail: v.publishedByEmail,
            publishedAt: v.publishedAt ? v.publishedAt.toISOString() : null,
            createdAt: v.createdAt.toISOString(),
            definition: def,
          };
        });

        const pub = versions.find((v) => v.status === "PUBLISHED")?.definition || fallback;
        const drfRow = versions.find((v) => v.status === "DRAFT");
        return {
          serviceSlug: cleanSlug,
          serviceTitle: service.title,
          divisionCode: pub.divisionCode || service.divisionCode || "R",
          published: pub,
          draft: drfRow?.definition || cloneForm(pub),
          draftMeta: drfRow
            ? { id: drfRow.id, updatedAt: drfRow.createdAt, authorEmail: drfRow.publishedByEmail }
            : null,
          versions,
        };
      }
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  const mem = getFormMem();
  const verList = mem.versions
    .filter((v) => v.serviceSlug === cleanSlug)
    .sort((a, b) => b.versionNo - a.versionNo || b.id - a.id);

  const versions: FormVersionSummary[] = verList.map((v) => ({
    id: v.id,
    formDefinitionId: v.formDefinitionId,
    serviceSlug: cleanSlug,
    versionNo: v.versionNo,
    status: v.status,
    stageCount: v.definition.stages.length,
    fieldCount: countFieldsInStages(v.definition.stages),
    publishedByEmail: v.publishedByEmail,
    publishedAt: v.publishedAt,
    createdAt: v.createdAt,
    definition: cloneForm(v.definition),
  }));

  const pub = versions.find((v) => v.status === "PUBLISHED")?.definition || fallback;
  const drf = verList.find((v) => v.status === "DRAFT");

  return {
    serviceSlug: cleanSlug,
    serviceTitle: service.title,
    divisionCode: pub.divisionCode || service.divisionCode || "R",
    published: cloneForm(pub),
    draft: drf ? cloneForm(drf.definition) : cloneForm(pub),
    draftMeta: drf
      ? { id: drf.id, updatedAt: drf.updatedAt, authorEmail: drf.publishedByEmail }
      : null,
    versions,
  };
}

export async function saveFormDraftRecord(
  service: ServiceDefinitionRecord,
  input: SaveFormDraftInput,
  actorEmail: string
): Promise<FormVersionSummary> {
  const cleanSlug = service.slug.trim().toLowerCase();
  const nowIso = new Date().toISOString();

  if (!isMemoryFallbackActive()) {
    try {
      let [defRow] = await db
        .select()
        .from(formDefinitions)
        .where(eq(formDefinitions.serviceSlug, cleanSlug))
        .limit(1);

      if (!defRow) {
        [defRow] = await db
          .insert(formDefinitions)
          .values({
            serviceSlug: cleanSlug,
            name: input.title,
            divisionCode: input.divisionCode,
            isActive: true,
            createdByEmail: actorEmail,
          })
          .returning();
      } else {
        [defRow] = await db
          .update(formDefinitions)
          .set({
            name: input.title,
            divisionCode: input.divisionCode,
            updatedAt: new Date(),
          })
          .where(eq(formDefinitions.id, defRow.id))
          .returning();
      }

      const existingVers = await db
        .select()
        .from(formVersions)
        .where(eq(formVersions.formDefinitionId, defRow.id))
        .orderBy(desc(formVersions.versionNo));
      const existingDraft = existingVers.find((v) => v.status === "DRAFT");
      const maxVer = existingVers.reduce((max, v) => Math.max(max, v.versionNo), 0);
      const nextVerNo = existingDraft ? existingDraft.versionNo : Math.max(1, maxVer + 1);

      const nextDef: FormDefinition = {
        id: `form-${cleanSlug}-v${nextVerNo}`,
        serviceSlug: cleanSlug,
        title: input.title,
        divisionCode: input.divisionCode,
        version: nextVerNo,
        status: "DRAFT",
        estimatedResponseTime: input.estimatedResponseTime || "24 hours",
        estimatedDuration: input.estimatedDuration,
        workflowKey: input.workflowKey || cleanSlug.replace(/-/g, "_"),
        notificationRecipients: input.notificationRecipients || [],
        stages: input.stages as FormStageDefinition[],
      };

      const schemaJson = {
        id: nextDef.id,
        title: nextDef.title,
        divisionCode: nextDef.divisionCode,
        estimatedResponseTime: nextDef.estimatedResponseTime,
        estimatedDuration: nextDef.estimatedDuration,
        workflowKey: nextDef.workflowKey,
        notificationRecipients: nextDef.notificationRecipients,
      };

      const [savedRow] = existingDraft
        ? await db
            .update(formVersions)
            .set({
              stagesJson: nextDef.stages as unknown[],
              schemaJson,
              publishedByEmail: actorEmail,
            })
            .where(eq(formVersions.id, existingDraft.id))
            .returning()
        : await db
            .insert(formVersions)
            .values({
              formDefinitionId: defRow.id,
              versionNo: nextVerNo,
              status: "DRAFT",
              stagesJson: nextDef.stages as unknown[],
              schemaJson,
              publishedByEmail: actorEmail,
            })
            .returning();

      return {
        id: savedRow.id,
        formDefinitionId: defRow.id,
        serviceSlug: cleanSlug,
        versionNo: savedRow.versionNo,
        status: "DRAFT",
        stageCount: nextDef.stages.length,
        fieldCount: countFieldsInStages(nextDef.stages),
        publishedByEmail: actorEmail,
        publishedAt: null,
        createdAt: savedRow.createdAt.toISOString(),
        definition: nextDef,
      };
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  const mem = getFormMem();
  let def = mem.defs.find((d) => d.serviceSlug === cleanSlug);
  if (!def) {
    def = {
      id: mem.nextDefId++,
      serviceSlug: cleanSlug,
      name: input.title,
      divisionCode: input.divisionCode,
      isActive: true,
      createdByEmail: actorEmail,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    mem.defs.push(def);
  } else {
    def.name = input.title;
    def.divisionCode = input.divisionCode;
    def.updatedAt = nowIso;
  }

  const existingVers = mem.versions.filter((v) => v.serviceSlug === cleanSlug);
  const existingDraft = existingVers.find((v) => v.status === "DRAFT");
  const maxVer = existingVers.reduce((max, v) => Math.max(max, v.versionNo), 0);
  const baselineVer = getPublishedFormDefinition(cleanSlug) ? 1 : 0;
  const nextVerNo = existingDraft ? existingDraft.versionNo : Math.max(1, maxVer + 1, baselineVer + 1);

  const nextDef: FormDefinition = {
    id: `form-${cleanSlug}-v${nextVerNo}`,
    serviceSlug: cleanSlug,
    title: input.title,
    divisionCode: input.divisionCode,
    version: nextVerNo,
    status: "DRAFT",
    estimatedResponseTime: input.estimatedResponseTime || "24 hours",
    estimatedDuration: input.estimatedDuration,
    workflowKey: input.workflowKey || cleanSlug.replace(/-/g, "_"),
    notificationRecipients: input.notificationRecipients || [],
    stages: cloneForm(input.stages as FormStageDefinition[]),
  };

  if (existingDraft) {
    existingDraft.definition = nextDef;
    existingDraft.publishedByEmail = actorEmail;
    existingDraft.updatedAt = nowIso;
    return {
      id: existingDraft.id,
      formDefinitionId: def.id,
      serviceSlug: cleanSlug,
      versionNo: existingDraft.versionNo,
      status: "DRAFT",
      stageCount: nextDef.stages.length,
      fieldCount: countFieldsInStages(nextDef.stages),
      publishedByEmail: actorEmail,
      publishedAt: null,
      createdAt: existingDraft.createdAt,
      definition: cloneForm(nextDef),
    };
  }

  const entry: StoredFormVersionMem = {
    id: mem.nextVersionId++,
    formDefinitionId: def.id,
    serviceSlug: cleanSlug,
    versionNo: nextVerNo,
    status: "DRAFT",
    definition: nextDef,
    publishedByEmail: actorEmail,
    publishedAt: null,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  mem.versions.push(entry);

  return {
    id: entry.id,
    formDefinitionId: def.id,
    serviceSlug: cleanSlug,
    versionNo: entry.versionNo,
    status: "DRAFT",
    stageCount: nextDef.stages.length,
    fieldCount: countFieldsInStages(nextDef.stages),
    publishedByEmail: actorEmail,
    publishedAt: null,
    createdAt: entry.createdAt,
    definition: cloneForm(nextDef),
  };
}

export async function publishFormVersionRecord(
  service: ServiceDefinitionRecord,
  actorEmail: string,
  optionalDraft?: SaveFormDraftInput
): Promise<FormVersionSummary> {
  if (optionalDraft) {
    await saveFormDraftRecord(service, optionalDraft, actorEmail);
  }
  const cleanSlug = service.slug.trim().toLowerCase();
  const now = new Date();
  const nowIso = now.toISOString();

  if (!isMemoryFallbackActive()) {
    try {
      const [defRow] = await db
        .select()
        .from(formDefinitions)
        .where(eq(formDefinitions.serviceSlug, cleanSlug))
        .limit(1);
      if (defRow) {
        const verRows = await db
          .select()
          .from(formVersions)
          .where(eq(formVersions.formDefinitionId, defRow.id))
          .orderBy(desc(formVersions.versionNo));
        const draftRow = verRows.find((v) => v.status === "DRAFT");
        if (!draftRow) {
          throw new Error("Save a draft before publishing.");
        }

        // Archive previous published versions (preserve immutable history)
        await db
          .update(formVersions)
          .set({ status: "ARCHIVED" })
          .where(
            and(
              eq(formVersions.formDefinitionId, defRow.id),
              eq(formVersions.status, "PUBLISHED")
            )
          );

        const [pubRow] = await db
          .update(formVersions)
          .set({
            status: "PUBLISHED",
            publishedByEmail: actorEmail,
            publishedAt: now,
          })
          .where(eq(formVersions.id, draftRow.id))
          .returning();

        const def = buildDefinitionFromVersionRow(defRow, pubRow);
        return {
          id: pubRow.id,
          formDefinitionId: defRow.id,
          serviceSlug: cleanSlug,
          versionNo: pubRow.versionNo,
          status: "PUBLISHED",
          stageCount: def.stages.length,
          fieldCount: countFieldsInStages(def.stages),
          publishedByEmail: actorEmail,
          publishedAt: nowIso,
          createdAt: pubRow.createdAt.toISOString(),
          definition: def,
        };
      }
    } catch (err) {
      if (err instanceof Error && err.message === "Save a draft before publishing.") throw err;
      markDatabaseOffline(err);
    }
  }

  const mem = getFormMem();
  const verList = mem.versions.filter((v) => v.serviceSlug === cleanSlug);
  const draft = verList.find((v) => v.status === "DRAFT");
  if (!draft) {
    throw new Error("Save a draft before publishing.");
  }

  for (const v of verList) {
    if (v.status === "PUBLISHED") v.status = "ARCHIVED";
  }
  draft.status = "PUBLISHED";
  draft.definition.status = "PUBLISHED";
  draft.publishedByEmail = actorEmail;
  draft.publishedAt = nowIso;
  draft.updatedAt = nowIso;

  return {
    id: draft.id,
    formDefinitionId: draft.formDefinitionId,
    serviceSlug: cleanSlug,
    versionNo: draft.versionNo,
    status: "PUBLISHED",
    stageCount: draft.definition.stages.length,
    fieldCount: countFieldsInStages(draft.definition.stages),
    publishedByEmail: actorEmail,
    publishedAt: nowIso,
    createdAt: draft.createdAt,
    definition: cloneForm(draft.definition),
  };
}

export async function restoreFormVersionToDraft(
  service: ServiceDefinitionRecord,
  versionId: number,
  actorEmail: string
): Promise<FormVersionSummary | null> {
  const detail = await getAdminFormDetail(service);
  const target = detail.versions.find((v) => v.id === versionId);
  if (!target) return null;

  return saveFormDraftRecord(
    service,
    {
      title: target.definition.title,
      divisionCode: target.definition.divisionCode,
      estimatedResponseTime: target.definition.estimatedResponseTime,
      estimatedDuration: target.definition.estimatedDuration,
      workflowKey: target.definition.workflowKey,
      notificationRecipients: target.definition.notificationRecipients,
      stages: target.definition.stages as SaveFormDraftInput["stages"],
    },
    actorEmail
  );
}

// ============================================================================
// LIFECYCLE INTERNAL NOTES & CUSTOMER MESSAGES
// (Strict server-side separation: INTERNAL notes never leave operator routes.)
// ============================================================================

export function createRequestMessageRecord(input: {
  requestId: number;
  referenceCode: string;
  visibility: MessageVisibility;
  senderRole: MessageSenderRole;
  senderName: string;
  senderEmail: string;
  body: string;
  emailEventKey?: string | null;
  emailJobId?: string | null;
}): ServiceRequestMessageRecord {
  const mem = getFormMem();
  const record: ServiceRequestMessageRecord = {
    id: mem.nextMessageId++,
    requestId: input.requestId,
    referenceCode: input.referenceCode,
    visibility: input.visibility,
    senderRole: input.senderRole,
    senderName: input.senderName.trim() || input.senderRole,
    senderEmail: input.senderEmail.trim(),
    body: input.body.trim(),
    emailEventKey: input.emailEventKey || null,
    emailJobId: input.emailJobId || null,
    createdAt: new Date().toISOString(),
  };
  mem.messages.push(record);
  return { ...record };
}

export function listRequestMessagesRecord(
  requestId: number,
  options: { includeInternal: boolean }
): ServiceRequestMessageRecord[] {
  const mem = getFormMem();
  return mem.messages
    .filter((m) => m.requestId === requestId && (options.includeInternal || m.visibility === "CUSTOMER"))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .map((m) => ({ ...m }));
}

export function listMessageInboxThreads(
  requests: Array<{
    id: number;
    referenceCode: string;
    serviceTitle: string;
    contactName: string;
    contactEmail: string;
    status: string;
    updatedAt: string;
  }>
): MessageInboxThread[] {
  const mem = getFormMem();
  const threads: MessageInboxThread[] = requests.map((r) => {
    const msgs = mem.messages
      .filter((m) => m.requestId === r.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const latest = msgs[0];
    return {
      requestId: r.id,
      referenceCode: r.referenceCode,
      serviceTitle: r.serviceTitle,
      contactName: r.contactName,
      contactEmail: r.contactEmail,
      status: r.status,
      messageCount: msgs.filter((m) => m.visibility === "CUSTOMER").length,
      internalNoteCount: msgs.filter((m) => m.visibility === "INTERNAL").length,
      lastMessageAt: latest?.createdAt || r.updatedAt,
      lastMessagePreview: latest
        ? latest.body.slice(0, 90)
        : "No messages yet",
      lastSenderRole: latest?.senderRole || "CUSTOMER",
    };
  });

  return threads.sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt));
}
