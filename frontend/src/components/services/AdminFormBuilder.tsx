import { useCallback, useEffect, useMemo, useState } from "react";
import { App as AntdApp } from "antd";
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Eye,
  History,
  Plus,
  RotateCcw,
  Save,
  Send,
  Sliders,
  Trash2,
} from "lucide-react";
import DynamicFormEngine from "./DynamicFormEngine";
import {
  adminFetchFormDetail,
  adminFetchForms,
  adminPublishForm,
  adminRestoreFormVersion,
  adminSaveFormDraft,
} from "../../lib/serviceCentreApi";
import type {
  AdminFormDetail,
  AdminFormSummary,
  SaveFormDraftInput,
} from "../../../../shared/formEngine/builderSchema";
import {
  FORM_FIELD_TYPES,
  FORM_STAGE_KEYS,
  SERVICE_DIVISION_CODES,
  SERVICE_DIVISIONS,
  type ConditionGroup,
  type ConditionOperator,
  type ConditionRule,
  type FieldOption,
  type FormDefinition,
  type FormFieldDefinition,
  type FormFieldType,
  type FormStageDefinition,
  type FormStageKey,
  type ServiceDivisionCode,
} from "../../../../shared/formEngine/types";

const OPTION_FIELD_TYPES = new Set<FormFieldType>([
  "select",
  "searchable_select",
  "radio",
  "multiselect",
  "color_selector",
  "material_selector",
]);

const CONDITION_OPERATORS: Array<{ value: ConditionOperator; label: string }> = [
  { value: "equals", label: "Equals" },
  { value: "not_equals", label: "Not equals" },
  { value: "contains", label: "Contains" },
  { value: "not_empty", label: "Is filled" },
  { value: "is_empty", label: "Is empty" },
  { value: "gt", label: "Greater than" },
  { value: "lt", label: "Less than" },
];

function sanitizeFieldKey(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_]/g, "_").replace(/^[0-9_]+/, "");
  return cleaned || `field_${Date.now().toString(36).slice(-4)}`;
}

function getFirstRule(group?: ConditionGroup): ConditionRule | null {
  if (!group || !Array.isArray(group.rules) || group.rules.length === 0) return null;
  const first = group.rules[0];
  return "field" in first ? first : null;
}

export default function AdminFormBuilder() {
  const { message } = AntdApp.useApp();
  const [summaries, setSummaries] = useState<AdminFormSummary[]>([]);
  const [selectedSlug, setSelectedSlug] = useState<string>("");
  const [detail, setDetail] = useState<AdminFormDetail | null>(null);
  const [draft, setDraft] = useState<FormDefinition | null>(null);
  const [loadingList, setLoadingList] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [busyAction, setBusyAction] = useState<"" | "save" | "publish" | "restore">("");
  const [dirty, setDirty] = useState(false);

  const [mode, setMode] = useState<"edit" | "preview" | "history">("edit");
  const [activeStageIdx, setActiveStageIdx] = useState(0);
  const [selectedFieldIdx, setSelectedFieldIdx] = useState<number | null>(null);
  const [recipientsText, setRecipientsText] = useState("");

  const loadList = useCallback(async () => {
    setLoadingList(true);
    try {
      const list = (await adminFetchForms()) || [];
      setSummaries(list);
      setSelectedSlug((prev) => prev || list[0]?.serviceSlug || "");
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Could not load service forms.");
    } finally {
      setLoadingList(false);
    }
  }, [message]);

  const loadDetail = useCallback(
    async (slug: string) => {
      if (!slug) return;
      setLoadingDetail(true);
      try {
        const res = await adminFetchFormDetail(slug);
        setDetail(res);
        if (res) {
          setDraft(res.draft);
          setRecipientsText((res.draft.notificationRecipients || []).join(", "));
          setActiveStageIdx(0);
          setSelectedFieldIdx(res.draft.stages[0]?.fields.length ? 0 : null);
        } else {
          setDraft(null);
          setRecipientsText("");
          setSelectedFieldIdx(null);
        }
        setDirty(false);
      } catch (err) {
        message.error(err instanceof Error ? err.message : "Could not load form detail.");
      } finally {
        setLoadingDetail(false);
      }
    },
    [message]
  );

  useEffect(() => {
    void loadList();
  }, [loadList]);

  useEffect(() => {
    if (selectedSlug) void loadDetail(selectedSlug);
  }, [selectedSlug, loadDetail]);

  const activeStage = draft?.stages[activeStageIdx] || null;
  const selectedField =
    activeStage && selectedFieldIdx !== null ? activeStage.fields[selectedFieldIdx] || null : null;

  const allFieldKeys = useMemo(() => {
    if (!draft) return [];
    const items: Array<{ key: string; label: string }> = [];
    for (const st of draft.stages) {
      for (const f of st.fields) {
        items.push({ key: f.key, label: f.label });
      }
    }
    return items;
  }, [draft]);

  const mutateDraft = (updater: (prev: FormDefinition) => FormDefinition) => {
    setDraft((prev) => (prev ? updater(prev) : prev));
    setDirty(true);
  };

  const buildPayload = (): SaveFormDraftInput | null => {
    if (!draft) return null;
    const recipients = recipientsText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    return {
      title: draft.title.trim(),
      divisionCode: draft.divisionCode,
      estimatedResponseTime: draft.estimatedResponseTime || "24 hours",
      estimatedDuration: draft.estimatedDuration || undefined,
      workflowKey: draft.workflowKey || draft.serviceSlug.replace(/-/g, "_"),
      notificationRecipients: recipients,
      stages: draft.stages as SaveFormDraftInput["stages"],
    };
  };

  const handleSaveDraft = async () => {
    const payload = buildPayload();
    if (!selectedSlug || !payload) return;
    setBusyAction("save");
    try {
      await adminSaveFormDraft(selectedSlug, payload);
      message.success("Draft saved.");
      await Promise.all([loadDetail(selectedSlug), loadList()]);
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Could not save draft.");
    } finally {
      setBusyAction("");
    }
  };

  const handlePublish = async () => {
    const payload = buildPayload();
    if (!selectedSlug || !payload) return;
    setBusyAction("publish");
    try {
      const pub = await adminPublishForm(selectedSlug, payload);
      message.success(pub ? `Published version ${pub.versionNo}.` : "Published.");
      await Promise.all([loadDetail(selectedSlug), loadList()]);
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Could not publish form.");
    } finally {
      setBusyAction("");
    }
  };

  const handleRestore = async (versionId: number) => {
    if (!selectedSlug) return;
    setBusyAction("restore");
    try {
      await adminRestoreFormVersion(selectedSlug, versionId);
      message.success("Restored version into draft.");
      setMode("edit");
      await Promise.all([loadDetail(selectedSlug), loadList()]);
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Could not restore version.");
    } finally {
      setBusyAction("");
    }
  };

  const addStage = () => {
    if (!draft) return;
    const usedKeys = new Set(draft.stages.map((s) => s.key));
    const nextKey: FormStageKey =
      FORM_STAGE_KEYS.find((k) => k !== "review" && k !== "success" && !usedKeys.has(k)) ||
      "project_details";
    const nextStage: FormStageDefinition = {
      key: nextKey,
      title: "New stage",
      fields: [],
    };
    const reviewIdx = draft.stages.findIndex((s) => s.key === "review");
    mutateDraft((prev) => {
      const next = [...prev.stages];
      if (reviewIdx >= 0) next.splice(reviewIdx, 0, nextStage);
      else next.push(nextStage);
      return { ...prev, stages: next };
    });
    setActiveStageIdx(reviewIdx >= 0 ? reviewIdx : draft.stages.length);
    setSelectedFieldIdx(null);
  };

  const updateStage = (idx: number, patch: Partial<FormStageDefinition>) => {
    mutateDraft((prev) => ({
      ...prev,
      stages: prev.stages.map((s, i) => (i === idx ? { ...s, ...patch } : s)),
    }));
  };

  const moveStage = (idx: number, dir: -1 | 1) => {
    if (!draft) return;
    const target = idx + dir;
    if (target < 0 || target >= draft.stages.length) return;
    mutateDraft((prev) => {
      const next = [...prev.stages];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return { ...prev, stages: next };
    });
    setActiveStageIdx(target);
  };

  const deleteStage = (idx: number) => {
    if (!draft || draft.stages.length <= 1) return;
    mutateDraft((prev) => ({
      ...prev,
      stages: prev.stages.filter((_, i) => i !== idx),
    }));
    setActiveStageIdx(Math.max(0, idx - 1));
    setSelectedFieldIdx(null);
  };

  const addField = () => {
    if (!activeStage) return;
    const suffix = activeStage.fields.length + 1;
    const field: FormFieldDefinition = {
      key: `customField_${Date.now().toString(36).slice(-4)}`,
      type: "text",
      label: `New field ${suffix}`,
      required: false,
      colSpan: "half",
    };
    mutateDraft((prev) => ({
      ...prev,
      stages: prev.stages.map((s, i) =>
        i === activeStageIdx ? { ...s, fields: [...s.fields, field] } : s
      ),
    }));
    setSelectedFieldIdx(activeStage.fields.length);
  };

  const updateField = (fieldIdx: number, patch: Partial<FormFieldDefinition>) => {
    mutateDraft((prev) => ({
      ...prev,
      stages: prev.stages.map((s, i) =>
        i === activeStageIdx
          ? {
              ...s,
              fields: s.fields.map((f, j) => (j === fieldIdx ? { ...f, ...patch } : f)),
            }
          : s
      ),
    }));
  };

  const moveField = (fieldIdx: number, dir: -1 | 1) => {
    if (!activeStage) return;
    const target = fieldIdx + dir;
    if (target < 0 || target >= activeStage.fields.length) return;
    mutateDraft((prev) => ({
      ...prev,
      stages: prev.stages.map((s, i) => {
        if (i !== activeStageIdx) return s;
        const fields = [...s.fields];
        const [item] = fields.splice(fieldIdx, 1);
        fields.splice(target, 0, item);
        return { ...s, fields };
      }),
    }));
    setSelectedFieldIdx(target);
  };

  const duplicateField = (fieldIdx: number) => {
    if (!activeStage) return;
    const src = activeStage.fields[fieldIdx];
    const copy: FormFieldDefinition = JSON.parse(JSON.stringify(src)) as FormFieldDefinition;
    copy.key = sanitizeFieldKey(`${src.key}_copy`);
    copy.label = `${src.label} copy`;
    mutateDraft((prev) => ({
      ...prev,
      stages: prev.stages.map((s, i) => {
        if (i !== activeStageIdx) return s;
        const fields = [...s.fields];
        fields.splice(fieldIdx + 1, 0, copy);
        return { ...s, fields };
      }),
    }));
    setSelectedFieldIdx(fieldIdx + 1);
  };

  const removeField = (fieldIdx: number) => {
    mutateDraft((prev) => ({
      ...prev,
      stages: prev.stages.map((s, i) =>
        i === activeStageIdx
          ? { ...s, fields: s.fields.filter((_, j) => j !== fieldIdx) }
          : s
      ),
    }));
    setSelectedFieldIdx(null);
  };

  const setConditionRule = (
    fieldIdx: number,
    target: "showWhen" | "requiredWhen",
    rule: ConditionRule | null
  ) => {
    if (!rule || !rule.field) {
      updateField(fieldIdx, { [target]: undefined });
      return;
    }
    const group: ConditionGroup = { logic: "AND", rules: [rule] };
    updateField(fieldIdx, { [target]: group });
  };

  const updateOption = (fieldIdx: number, optIdx: number, patch: Partial<FieldOption>) => {
    if (!selectedField) return;
    const next = (selectedField.options || []).map((o, i) =>
      i === optIdx ? { ...o, ...patch } : o
    );
    updateField(fieldIdx, { options: next });
  };

  if (loadingList) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-sm text-slate-500">
        Loading form definitions...
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left sidebar: Service form picker */}
      <aside className="lg:col-span-3 rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900 m-0">Service forms</h2>
          <span className="text-xs text-slate-500 tabular-nums">{summaries.length}</span>
        </div>
        <div className="divide-y divide-slate-100 max-h-[680px] overflow-y-auto">
          {summaries.map((item) => {
            const active = item.serviceSlug === selectedSlug;
            return (
              <button
                key={item.serviceSlug}
                type="button"
                onClick={() => setSelectedSlug(item.serviceSlug)}
                className={`w-full text-left px-4 py-3 border-0 cursor-pointer transition-colors ${
                  active ? "bg-slate-900 text-white" : "bg-white text-slate-800 hover:bg-slate-50"
                }`}
              >
                <div className="text-xs font-semibold truncate">{item.serviceTitle}</div>
                <div
                  className={`mt-1 text-[11px] tabular-nums flex items-center gap-1.5 ${
                    active ? "text-slate-300" : "text-slate-500"
                  }`}
                >
                  <span>{item.divisionCode}</span>
                  <span aria-hidden="true">·</span>
                  <span>{item.stageCount} stages</span>
                  <span aria-hidden="true">·</span>
                  <span>{item.fieldCount} fields</span>
                  {item.publishedVersionNo && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>v{item.publishedVersionNo}</span>
                    </>
                  )}
                  {item.hasDraft && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className={active ? "text-amber-300" : "text-amber-700 font-semibold"}>
                        Draft
                      </span>
                    </>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Main editor workspace */}
      <div className="lg:col-span-9 space-y-4">
        {loadingDetail || !draft ? (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-sm text-slate-500">
            Loading form configuration...
          </div>
        ) : (
          <>
            {/* Top action bar */}
            <div className="rounded-xl border border-slate-200 bg-white px-5 py-4 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-base font-bold text-slate-900 m-0 truncate">{draft.title}</h2>
                <div className="mt-0.5 text-xs text-slate-500 tabular-nums flex flex-wrap items-center gap-1.5">
                  <span>{draft.serviceSlug}</span>
                  <span aria-hidden="true">·</span>
                  <span>Published v{detail?.published.version ?? 1}</span>
                  {dirty && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-amber-700 font-semibold">Unsaved changes</span>
                    </>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-lg">
                  {(
                    [
                      ["edit", "Builder", Sliders],
                      ["preview", "Preview", Eye],
                      ["history", "History", History],
                    ] as const
                  ).map(([key, label, Icon]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setMode(key)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border-0 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                        mode === key
                          ? "bg-white text-slate-900 shadow-sm"
                          : "bg-transparent text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{label}</span>
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  disabled={busyAction !== ""}
                  onClick={() => void handleSaveDraft()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{busyAction === "save" ? "Saving..." : "Save draft"}</span>
                </button>

                <button
                  type="button"
                  disabled={busyAction !== ""}
                  onClick={() => void handlePublish()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border-0 bg-[#0e4b5d] hover:bg-[#09323e] text-xs font-semibold text-white cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{busyAction === "publish" ? "Publishing..." : "Publish"}</span>
                </button>
              </div>
            </div>

            {mode === "preview" && (
              <div className="rounded-xl border border-slate-200 bg-white p-6">
                <div className="mb-4 pb-3 border-b border-slate-100 flex items-center justify-between text-xs text-slate-500">
                  <span>Live customer form preview</span>
                  <span className="tabular-nums">{draft.stages.length} stages</span>
                </div>
                <DynamicFormEngine
                  key={`${draft.serviceSlug}-${draft.version}-${dirty ? "dirty" : "clean"}`}
                  definition={draft}
                  onSubmit={async () => {
                    message.info("Preview mode: form passed validation.");
                  }}
                />
              </div>
            )}

            {mode === "history" && (
              <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Version</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold">Structure</th>
                      <th className="px-4 py-3 font-semibold">Author</th>
                      <th className="px-4 py-3 font-semibold">Updated</th>
                      <th className="px-4 py-3 font-semibold text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(detail?.versions || []).length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                          No saved versions yet. Edit and click Save draft to create version history.
                        </td>
                      </tr>
                    ) : (
                      (detail?.versions || []).map((ver) => (
                        <tr key={ver.id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3 font-mono font-semibold text-slate-900 tabular-nums">
                            v{ver.versionNo}
                          </td>
                          <td className="px-4 py-3 text-slate-700 font-medium">{ver.status}</td>
                          <td className="px-4 py-3 text-slate-600 tabular-nums">
                            {ver.stageCount} stages · {ver.fieldCount} fields
                          </td>
                          <td className="px-4 py-3 text-slate-600">{ver.publishedByEmail || "system"}</td>
                          <td className="px-4 py-3 text-slate-500 tabular-nums">
                            {new Date(ver.publishedAt || ver.createdAt).toLocaleString()}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              disabled={busyAction !== ""}
                              onClick={() => void handleRestore(ver.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-semibold text-slate-700 cursor-pointer whitespace-nowrap disabled:opacity-50"
                            >
                              <RotateCcw className="w-3 h-3" aria-hidden="true" />
                              <span>Restore to draft</span>
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {mode === "edit" && (
              <div className="space-y-4">
                {/* Form metadata strip */}
                <div className="rounded-xl border border-slate-200 bg-white p-4 grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <label className="space-y-1 sm:col-span-2">
                    <span className="text-[11px] font-semibold text-slate-600">Form title</span>
                    <input
                      type="text"
                      value={draft.title}
                      onChange={(e) => mutateDraft((p) => ({ ...p, title: e.target.value }))}
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 bg-white"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] font-semibold text-slate-600">Division</span>
                    <select
                      value={draft.divisionCode}
                      onChange={(e) =>
                        mutateDraft((p) => ({
                          ...p,
                          divisionCode: e.target.value as ServiceDivisionCode,
                        }))
                      }
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 bg-white"
                    >
                      {SERVICE_DIVISION_CODES.map((code) => (
                        <option key={code} value={code}>
                          {code} · {SERVICE_DIVISIONS[code].label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] font-semibold text-slate-600">Response time</span>
                    <input
                      type="text"
                      value={draft.estimatedResponseTime}
                      onChange={(e) =>
                        mutateDraft((p) => ({ ...p, estimatedResponseTime: e.target.value }))
                      }
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 bg-white"
                    />
                  </label>
                  <label className="space-y-1 sm:col-span-2">
                    <span className="text-[11px] font-semibold text-slate-600">Workflow key</span>
                    <input
                      type="text"
                      value={draft.workflowKey}
                      onChange={(e) =>
                        mutateDraft((p) => ({ ...p, workflowKey: e.target.value }))
                      }
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs font-mono text-slate-900 bg-white"
                    />
                  </label>
                  <label className="space-y-1 sm:col-span-2">
                    <span className="text-[11px] font-semibold text-slate-600">
                      Notification emails (comma-separated)
                    </span>
                    <input
                      type="text"
                      value={recipientsText}
                      onChange={(e) => {
                        setRecipientsText(e.target.value);
                        setDirty(true);
                      }}
                      placeholder="team@example.com"
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 bg-white"
                    />
                  </label>
                </div>

                {/* Stage tabs bar */}
                <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {draft.stages.map((st, idx) => {
                        const active = idx === activeStageIdx;
                        return (
                          <button
                            key={`${st.key}-${idx}`}
                            type="button"
                            onClick={() => {
                              setActiveStageIdx(idx);
                              setSelectedFieldIdx(st.fields.length ? 0 : null);
                            }}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer whitespace-nowrap shrink-0 tabular-nums transition-colors ${
                              active
                                ? "bg-slate-900 text-white border-slate-900"
                                : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                            }`}
                          >
                            {idx + 1}. {st.title} ({st.fields.length})
                          </button>
                        );
                      })}
                    </div>
                    <button
                      type="button"
                      onClick={addStage}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Add stage</span>
                    </button>
                  </div>

                  {activeStage && (
                    <div className="space-y-4">
                      {/* Stage settings row */}
                      <div className="flex flex-wrap items-end gap-3 pb-3 border-b border-slate-100">
                        <label className="space-y-1 flex-1 min-w-[160px]">
                          <span className="text-[11px] font-semibold text-slate-600">Stage title</span>
                          <input
                            type="text"
                            value={activeStage.title}
                            onChange={(e) => updateStage(activeStageIdx, { title: e.target.value })}
                            className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-900 bg-white"
                          />
                        </label>
                        <label className="space-y-1 w-44">
                          <span className="text-[11px] font-semibold text-slate-600">Stage key</span>
                          <select
                            value={activeStage.key}
                            onChange={(e) =>
                              updateStage(activeStageIdx, { key: e.target.value as FormStageKey })
                            }
                            className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-900 bg-white"
                          >
                            {FORM_STAGE_KEYS.map((k) => (
                              <option key={k} value={k}>
                                {k}
                              </option>
                            ))}
                          </select>
                        </label>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            aria-label="Move stage left"
                            onClick={() => moveStage(activeStageIdx, -1)}
                            disabled={activeStageIdx === 0}
                            className="p-2 rounded-lg border border-slate-200 bg-white text-slate-600 cursor-pointer disabled:opacity-40"
                          >
                            <ArrowUp className="w-3.5 h-3.5 -rotate-90" />
                          </button>
                          <button
                            type="button"
                            aria-label="Move stage right"
                            onClick={() => moveStage(activeStageIdx, 1)}
                            disabled={activeStageIdx === draft.stages.length - 1}
                            className="p-2 rounded-lg border border-slate-200 bg-white text-slate-600 cursor-pointer disabled:opacity-40"
                          >
                            <ArrowDown className="w-3.5 h-3.5 -rotate-90" />
                          </button>
                          {draft.stages.length > 1 && (
                            <button
                              type="button"
                              aria-label="Remove stage"
                              onClick={() => deleteStage(activeStageIdx)}
                              className="p-2 rounded-lg border border-rose-200 bg-white text-rose-600 hover:bg-rose-50 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Two-pane field list + field inspector (separated by hairline border, zero card nesting) */}
                      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
                        <div className="xl:col-span-5 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-slate-700">Fields</span>
                            <button
                              type="button"
                              onClick={addField}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-semibold text-slate-800 cursor-pointer whitespace-nowrap"
                            >
                              <Plus className="w-3 h-3" aria-hidden="true" />
                              <span>Add field</span>
                            </button>
                          </div>

                          {activeStage.fields.length === 0 ? (
                            <p className="py-6 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-lg m-0">
                              {activeStage.key === "review"
                                ? "Review stage automatically summarizes all previous stages."
                                : "No fields in this stage yet. Click Add field."}
                            </p>
                          ) : (
                            <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
                              {activeStage.fields.map((f, fIdx) => {
                                const isSel = fIdx === selectedFieldIdx;
                                return (
                                  <div
                                    key={`${f.key}-${fIdx}`}
                                    onClick={() => setSelectedFieldIdx(fIdx)}
                                    className={`px-3 py-2.5 flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                                      isSel ? "bg-slate-100" : "bg-white hover:bg-slate-50"
                                    }`}
                                  >
                                    <div className="min-w-0">
                                      <div className="text-xs font-semibold text-slate-900 truncate">
                                        {f.label}
                                        {f.required ? " *" : ""}
                                      </div>
                                      <div className="text-[11px] text-slate-500 font-mono truncate">
                                        {f.key} · {f.type}
                                      </div>
                                    </div>
                                    <div
                                      className="flex items-center gap-0.5 shrink-0"
                                      onClick={(e) => e.stopPropagation()}
                                    >
                                      <button
                                        type="button"
                                        aria-label="Move field up"
                                        disabled={fIdx === 0}
                                        onClick={() => moveField(fIdx, -1)}
                                        className="p-1 text-slate-500 hover:text-slate-900 bg-transparent border-0 cursor-pointer disabled:opacity-30"
                                      >
                                        <ArrowUp className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        aria-label="Move field down"
                                        disabled={fIdx === activeStage.fields.length - 1}
                                        onClick={() => moveField(fIdx, 1)}
                                        className="p-1 text-slate-500 hover:text-slate-900 bg-transparent border-0 cursor-pointer disabled:opacity-30"
                                      >
                                        <ArrowDown className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        aria-label="Duplicate field"
                                        onClick={() => duplicateField(fIdx)}
                                        className="p-1 text-slate-500 hover:text-slate-900 bg-transparent border-0 cursor-pointer"
                                      >
                                        <Copy className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        aria-label="Remove field"
                                        onClick={() => removeField(fIdx)}
                                        className="p-1 text-rose-500 hover:text-rose-700 bg-transparent border-0 cursor-pointer"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>

                        {/* Field inspector */}
                        <div className="xl:col-span-7 xl:border-l xl:border-slate-200 xl:pl-5 space-y-4">
                          {!selectedField || selectedFieldIdx === null ? (
                            <p className="py-10 text-center text-xs text-slate-500 m-0">
                              Select a field to edit its label, type, options, and conditional rules.
                            </p>
                          ) : (
                            <>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <label className="space-y-1">
                                  <span className="text-[11px] font-semibold text-slate-600">Label</span>
                                  <input
                                    type="text"
                                    value={selectedField.label}
                                    onChange={(e) =>
                                      updateField(selectedFieldIdx, { label: e.target.value })
                                    }
                                    className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-900 bg-white"
                                  />
                                </label>
                                <label className="space-y-1">
                                  <span className="text-[11px] font-semibold text-slate-600">Field key</span>
                                  <input
                                    type="text"
                                    value={selectedField.key}
                                    onChange={(e) =>
                                      updateField(selectedFieldIdx, {
                                        key: sanitizeFieldKey(e.target.value),
                                      })
                                    }
                                    className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-mono text-slate-900 bg-white"
                                  />
                                </label>
                                <label className="space-y-1">
                                  <span className="text-[11px] font-semibold text-slate-600">Field type</span>
                                  <select
                                    value={selectedField.type}
                                    onChange={(e) => {
                                      const nextType = e.target.value as FormFieldType;
                                      updateField(selectedFieldIdx, {
                                        type: nextType,
                                        ...(OPTION_FIELD_TYPES.has(nextType) &&
                                        (!selectedField.options || selectedField.options.length === 0)
                                          ? { options: [{ value: "option_1", label: "Option 1" }] }
                                          : {}),
                                      });
                                    }}
                                    className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-900 bg-white"
                                  >
                                    {FORM_FIELD_TYPES.map((t) => (
                                      <option key={t} value={t}>
                                        {t}
                                      </option>
                                    ))}
                                  </select>
                                </label>
                                <label className="space-y-1">
                                  <span className="text-[11px] font-semibold text-slate-600">Width</span>
                                  <select
                                    value={selectedField.colSpan || "half"}
                                    onChange={(e) =>
                                      updateField(selectedFieldIdx, {
                                        colSpan: e.target.value as "half" | "full",
                                      })
                                    }
                                    className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-900 bg-white"
                                  >
                                    <option value="half">Half width</option>
                                    <option value="full">Full width</option>
                                  </select>
                                </label>
                                <label className="space-y-1">
                                  <span className="text-[11px] font-semibold text-slate-600">Placeholder</span>
                                  <input
                                    type="text"
                                    value={selectedField.placeholder || ""}
                                    onChange={(e) =>
                                      updateField(selectedFieldIdx, {
                                        placeholder: e.target.value || undefined,
                                      })
                                    }
                                    className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-900 bg-white"
                                  />
                                </label>
                                <label className="space-y-1">
                                  <span className="text-[11px] font-semibold text-slate-600">Unit (optional)</span>
                                  <input
                                    type="text"
                                    value={selectedField.unit || ""}
                                    placeholder="e.g. ft, LKR, mm"
                                    onChange={(e) =>
                                      updateField(selectedFieldIdx, {
                                        unit: e.target.value || undefined,
                                      })
                                    }
                                    className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-900 bg-white"
                                  />
                                </label>
                                <label className="space-y-1 sm:col-span-2">
                                  <span className="text-[11px] font-semibold text-slate-600">Help tooltip (optional)</span>
                                  <input
                                    type="text"
                                    value={selectedField.helpText || ""}
                                    onChange={(e) =>
                                      updateField(selectedFieldIdx, {
                                        helpText: e.target.value || undefined,
                                      })
                                    }
                                    className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-900 bg-white"
                                  />
                                </label>
                                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={Boolean(selectedField.required)}
                                    onChange={(e) =>
                                      updateField(selectedFieldIdx, { required: e.target.checked })
                                    }
                                  />
                                  <span>Required field</span>
                                </label>
                              </div>

                              {/* Options editor for select/radio/multiselect/material/color */}
                              {OPTION_FIELD_TYPES.has(selectedField.type) && (
                                <div className="pt-3 border-t border-slate-100 space-y-2">
                                  <div className="flex items-center justify-between">
                                    <span className="text-xs font-semibold text-slate-700">Options</span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateField(selectedFieldIdx, {
                                          options: [
                                            ...(selectedField.options || []),
                                            {
                                              value: `opt_${(selectedField.options?.length || 0) + 1}`,
                                              label: `Option ${(selectedField.options?.length || 0) + 1}`,
                                              ...(selectedField.type === "color_selector"
                                                ? { swatchHex: "#cbd5e1" }
                                                : {}),
                                            },
                                          ],
                                        })
                                      }
                                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-700 cursor-pointer"
                                    >
                                      <Plus className="w-3 h-3" />
                                      <span>Add option</span>
                                    </button>
                                  </div>
                                  <div className="space-y-1.5">
                                    {(selectedField.options || []).map((opt, optIdx) => (
                                      <div key={optIdx} className="flex items-center gap-2">
                                        {selectedField.type === "color_selector" && (
                                          <input
                                            type="color"
                                            value={opt.swatchHex || "#cbd5e1"}
                                            onChange={(e) =>
                                              updateOption(selectedFieldIdx, optIdx, {
                                                swatchHex: e.target.value,
                                              })
                                            }
                                            className="h-7 w-7 rounded border border-slate-200 p-0 cursor-pointer"
                                          />
                                        )}
                                        <input
                                          type="text"
                                          value={opt.label}
                                          placeholder="Label"
                                          onChange={(e) =>
                                            updateOption(selectedFieldIdx, optIdx, {
                                              label: e.target.value,
                                            })
                                          }
                                          className="flex-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs"
                                        />
                                        <input
                                          type="text"
                                          value={opt.value}
                                          placeholder="value"
                                          onChange={(e) =>
                                            updateOption(selectedFieldIdx, optIdx, {
                                              value: e.target.value.replace(/\s+/g, "_"),
                                            })
                                          }
                                          className="w-32 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-mono"
                                        />
                                        <button
                                          type="button"
                                          aria-label="Remove option"
                                          onClick={() =>
                                            updateField(selectedFieldIdx, {
                                              options: (selectedField.options || []).filter(
                                                (_, i) => i !== optIdx
                                              ),
                                            })
                                          }
                                          className="p-1 text-rose-500 bg-transparent border-0 cursor-pointer"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}

                              {/* Conditional visibility rule builder */}
                              <div className="pt-3 border-t border-slate-100 space-y-2.5">
                                <span className="text-xs font-semibold text-slate-700">
                                  Conditional display rule
                                </span>
                                {(() => {
                                  const rule = getFirstRule(selectedField.showWhen);
                                  return (
                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                      <select
                                        value={rule?.field || ""}
                                        onChange={(e) => {
                                          const nextField = e.target.value;
                                          if (!nextField) {
                                            setConditionRule(selectedFieldIdx, "showWhen", null);
                                          } else {
                                            setConditionRule(selectedFieldIdx, "showWhen", {
                                              field: nextField,
                                              operator: rule?.operator || "equals",
                                              value: rule?.value ?? "",
                                            });
                                          }
                                        }}
                                        className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs bg-white"
                                      >
                                        <option value="">Always show</option>
                                        {allFieldKeys
                                          .filter((k) => k.key !== selectedField.key)
                                          .map((k) => (
                                            <option key={k.key} value={k.key}>
                                              If {k.label}
                                            </option>
                                          ))}
                                      </select>
                                      <select
                                        disabled={!rule}
                                        value={rule?.operator || "equals"}
                                        onChange={(e) =>
                                          rule &&
                                          setConditionRule(selectedFieldIdx, "showWhen", {
                                            ...rule,
                                            operator: e.target.value as ConditionOperator,
                                          })
                                        }
                                        className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs bg-white disabled:opacity-40"
                                      >
                                        {CONDITION_OPERATORS.map((op) => (
                                          <option key={op.value} value={op.value}>
                                            {op.label}
                                          </option>
                                        ))}
                                      </select>
                                      <input
                                        type="text"
                                        disabled={
                                          !rule ||
                                          rule.operator === "is_empty" ||
                                          rule.operator === "not_empty"
                                        }
                                        value={String(rule?.value ?? "")}
                                        placeholder="Match value"
                                        onChange={(e) =>
                                          rule &&
                                          setConditionRule(selectedFieldIdx, "showWhen", {
                                            ...rule,
                                            value: e.target.value,
                                          })
                                        }
                                        className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs bg-white disabled:opacity-40"
                                      />
                                    </div>
                                  );
                                })()}
                              </div>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
