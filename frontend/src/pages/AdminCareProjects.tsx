import { useCallback, useEffect, useState } from "react";
import { App as AntdApp } from "antd";
import AdminPortalShell from "../components/AdminPortalShell";
import {
  adminCreateMilestone,
  adminCreateProject,
  adminDecideChangeOrder,
  adminPublishProjectVersion,
  adminReviewCase,
  adminUpdateCallback,
  adminUpdateSnag,
  fetchAdminCareProjectsOverview,
  fetchCustomerProjectDetail,
} from "../lib/careProjectsApi";
import {
  ALLOWED_REFUND_TRANSITIONS,
  formatMinorMoney,
  majorToMinor,
  REFUND_STATE_LABELS,
  SELF_SERVICE_CASE_LABELS,
  type CallbackStatus,
  type ChannelAvailabilityItem,
  type CustomerCallbackRecord,
  type CustomerCareCaseRecord,
  type CustomerProjectDetail,
  type CustomerProjectRecord,
  type RefundLifecycleStatus,
  type SelfServiceCaseStatus,
} from "../../../shared/customerCareProjectsHelpers";

export default function AdminCareProjects() {
  const { message } = AntdApp.useApp();
  const [tab, setTab] = useState<"cases" | "callbacks" | "projects">("cases");
  const [cases, setCases] = useState<CustomerCareCaseRecord[]>([]);
  const [callbacks, setCallbacks] = useState<CustomerCallbackRecord[]>([]);
  const [projects, setProjects] = useState<CustomerProjectRecord[]>([]);
  const [channels, setChannels] = useState<ChannelAvailabilityItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Selected case review form
  const [selectedCase, setSelectedCase] = useState<CustomerCareCaseRecord | null>(null);
  const [revStatus, setRevStatus] = useState<SelfServiceCaseStatus>("UNDER_REVIEW");
  const [revEvidence, setRevEvidence] = useState("");
  const [revReason, setRevReason] = useState("");
  const [revOutcome, setRevOutcome] = useState("");
  const [revNextStep, setRevNextStep] = useState("");
  const [revUpdate, setRevUpdate] = useState("");
  const [revRefundStatus, setRevRefundStatus] = useState<string>("");
  const [revRefundMajor, setRevRefundMajor] = useState("");
  const [revGatewayRef, setRevGatewayRef] = useState("");

  // New project form
  const [projTitle, setProjTitle] = useState("");
  const [projSummary, setProjSummary] = useState("");
  const [projOwnerEmail, setProjOwnerEmail] = useState("");

  // Selected project detail
  const [projectDetail, setProjectDetail] = useState<CustomerProjectDetail | null>(null);
  const [verTitle, setVerTitle] = useState("");
  const [verNotes, setVerNotes] = useState("");
  const [verLineDesc, setVerLineDesc] = useState("");
  const [verLineQty, setVerLineQty] = useState("1");
  const [verLineUnitMajor, setVerLineUnitMajor] = useState("");
  const [verDocTitle, setVerDocTitle] = useState("");
  const [verDocFile, setVerDocFile] = useState("");

  // Milestone form
  const [msKind, setMsKind] = useState<"MILESTONE" | "SITE_VISIT">("MILESTONE");
  const [msTitle, setMsTitle] = useState("");
  const [msDue, setMsDue] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const ov = await fetchAdminCareProjectsOverview();
      setCases(ov.cases);
      setCallbacks(ov.callbacks);
      setProjects(ov.projects);
      setChannels(ov.channelAvailability);
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Could not load overview.");
    } finally {
      setLoading(false);
    }
  }, [message]);

  useEffect(() => {
    void load();
  }, [load]);

  const openCase = (c: CustomerCareCaseRecord) => {
    setSelectedCase(c);
    setRevStatus(c.status);
    setRevEvidence(c.evidenceReviewNote);
    setRevReason(c.decisionReason);
    setRevOutcome(c.approvedOutcome);
    setRevNextStep(c.requiredNextStep);
    setRevUpdate(c.customerUpdate);
    setRevRefundStatus("");
    setRevRefundMajor(c.refundApprovedMinor > 0 ? String(c.refundApprovedMinor / 100) : "");
    setRevGatewayRef(c.refundGatewayRef);
  };

  const saveCaseReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCase) return;
    try {
      const updated = await adminReviewCase(selectedCase.referenceCode, {
        status: revStatus,
        evidenceReviewNote: revEvidence,
        decisionReason: revReason,
        approvedOutcome: revOutcome,
        requiredNextStep: revNextStep,
        customerUpdate: revUpdate,
        refundStatus: revRefundStatus ? (revRefundStatus as Exclude<RefundLifecycleStatus, "NONE">) : undefined,
        refundApprovedMinor: revRefundMajor ? majorToMinor(Number(revRefundMajor), selectedCase.currency) : undefined,
        refundGatewayRef: revGatewayRef,
      });
      setSelectedCase(updated);
      message.success(`Updated case ${updated.referenceCode}`);
      await load();
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Could not save review.");
    }
  };

  const openProject = async (projectCode: string) => {
    try {
      const d = await fetchCustomerProjectDetail(projectCode);
      setProjectDetail(d);
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Could not load project.");
    }
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await adminCreateProject({
        title: projTitle,
        summary: projSummary,
        ownerEmail: projOwnerEmail,
      });
      setProjTitle("");
      setProjSummary("");
      setProjOwnerEmail("");
      message.success(`Created ${created.projectCode}`);
      await load();
      await openProject(created.projectCode);
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Could not create project.");
    }
  };

  const handlePublishVersion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectDetail) return;
    try {
      const boqItems =
        verLineDesc.trim() && verLineUnitMajor
          ? [
              {
                category: "Scope Item",
                description: verLineDesc.trim(),
                quantity: Number(verLineQty || 1),
                unit: "unit",
                unitPriceMinor: majorToMinor(Number(verLineUnitMajor), projectDetail.project.currency),
              },
            ]
          : [];
      const drawingDocs =
        verDocTitle.trim() && verDocFile.trim()
          ? [{ title: verDocTitle.trim(), fileName: verDocFile.trim(), revisionLabel: `v${projectDetail.project.currentVersionNumber + 1}` }]
          : [];
      await adminPublishProjectVersion(projectDetail.project.projectCode, {
        title: verTitle,
        notes: verNotes,
        currency: projectDetail.project.currency,
        boqItems,
        drawingDocs,
      });
      setVerTitle("");
      setVerNotes("");
      setVerLineDesc("");
      setVerLineUnitMajor("");
      setVerDocTitle("");
      setVerDocFile("");
      message.success("Published new version for customer review.");
      await openProject(projectDetail.project.projectCode);
      await load();
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Could not publish version.");
    }
  };

  const handleAddMilestone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectDetail) return;
    try {
      await adminCreateMilestone(projectDetail.project.projectCode, {
        kind: msKind,
        title: msTitle,
        dueDate: msDue,
        status: "PLANNED",
      });
      setMsTitle("");
      setMsDue("");
      message.success("Milestone recorded.");
      await openProject(projectDetail.project.projectCode);
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Could not save milestone.");
    }
  };

  const allowedNextRefunds = selectedCase
    ? ALLOWED_REFUND_TRANSITIONS[selectedCase.refundStatus] || []
    : [];

  return (
    <AdminPortalShell
      sectionTitle="Customer Care & Projects"
      stats={[
        { label: "Cases", value: cases.length, tone: "navy" },
        { label: "Callbacks", value: callbacks.length, tone: "default" },
        { label: "Customer Projects", value: projects.length, tone: "green" },
      ]}
    >
      <div className="space-y-5">
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["cases", `Cases & Refunds (${cases.length})`],
              ["callbacks", `Callbacks (${callbacks.length})`],
              ["projects", `Projects (${projects.length})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`px-4 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                tab === key
                  ? "bg-[#0e4b5d] text-white border-[#0e4b5d]"
                  : "bg-white text-slate-700 border-slate-200"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {channels.some((c) => !c.configured) && (
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
            Unconfigured channels: {channels.filter((c) => !c.configured).map((c) => c.label).join(", ")}. Customer updates are recorded inside the app; no outbound messages are sent to unconfigured channels.
          </div>
        )}

        {loading ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 text-sm text-slate-500">Loading...</div>
        ) : tab === "cases" ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <h2 className="text-sm font-bold m-0">Submitted cases</h2>
              {cases.length === 0 ? (
                <p className="text-xs text-slate-500 m-0">No cases yet.</p>
              ) : (
                cases.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => openCase(c)}
                    className={`w-full text-left p-3 rounded-xl border cursor-pointer text-xs space-y-1 ${
                      selectedCase?.id === c.id ? "border-[#0e4b5d] bg-[#0e4b5d]/5" : "border-slate-200 bg-white"
                    }`}
                  >
                    <div className="flex justify-between gap-2">
                      <span className="font-mono font-bold text-[#0e4b5d]">{c.referenceCode}</span>
                      <span className="font-bold">{c.status}</span>
                    </div>
                    <div className="font-semibold text-slate-900">{SELF_SERVICE_CASE_LABELS[c.caseType]}: {c.subject}</div>
                    {c.refundStatus !== "NONE" && (
                      <div className="text-slate-600">Refund: {REFUND_STATE_LABELS[c.refundStatus]}</div>
                    )}
                  </button>
                ))
              )}
            </div>

            <form onSubmit={(e) => void saveCaseReview(e)} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <h2 className="text-sm font-bold m-0">
                {selectedCase ? `Review ${selectedCase.referenceCode}` : "Select a case to review"}
              </h2>
              {selectedCase && (
                <>
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                    <div><strong>From:</strong> {selectedCase.contactName} ({selectedCase.contactEmail})</div>
                    <div>{selectedCase.description}</div>
                    <div><strong>Evidence count:</strong> {selectedCase.evidenceMetadata.length}</div>
                    {selectedCase.requestRefund && (
                      <div>
                        <strong>Refund requested:</strong> {formatMinorMoney(selectedCase.refundRequestedMinor, selectedCase.currency)} · Current stage: <strong>{REFUND_STATE_LABELS[selectedCase.refundStatus]}</strong>
                      </div>
                    )}
                  </div>
                  <select value={revStatus} onChange={(e) => setRevStatus(e.target.value as SelfServiceCaseStatus)} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white">
                    {["SUBMITTED", "UNDER_REVIEW", "AWAITING_INFO", "APPROVED", "REJECTED", "RESOLVED", "CLOSED"].map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                  <textarea rows={2} value={revEvidence} onChange={(e) => setRevEvidence(e.target.value)} placeholder="Evidence review notes" className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" />
                  <textarea rows={2} value={revReason} onChange={(e) => setRevReason(e.target.value)} placeholder="Decision reason" className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" />
                  <input value={revOutcome} onChange={(e) => setRevOutcome(e.target.value)} placeholder="Approved outcome (optional)" className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" />
                  <input value={revNextStep} onChange={(e) => setRevNextStep(e.target.value)} placeholder="Required next step" className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" />
                  <textarea rows={2} value={revUpdate} onChange={(e) => setRevUpdate(e.target.value)} placeholder="Customer-visible update" className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" />

                  <div className="p-3 rounded-xl border border-slate-200 space-y-2">
                    <div className="text-xs font-bold text-slate-700">Refund stage transition (distinct states)</div>
                    <select value={revRefundStatus} onChange={(e) => setRevRefundStatus(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white">
                      <option value="">Keep current ({REFUND_STATE_LABELS[selectedCase.refundStatus]})</option>
                      {allowedNextRefunds.map((next) => (
                        <option key={next} value={next}>Move to: {REFUND_STATE_LABELS[next]}</option>
                      ))}
                    </select>
                    <div className="grid grid-cols-2 gap-2">
                      <input type="number" step="0.01" value={revRefundMajor} onChange={(e) => setRevRefundMajor(e.target.value)} placeholder={`Approved (${selectedCase.currency})`} className="px-3 py-2 rounded-lg border border-slate-300 text-xs" />
                      <input value={revGatewayRef} onChange={(e) => setRevGatewayRef(e.target.value)} placeholder="Gateway ref" className="px-3 py-2 rounded-lg border border-slate-300 text-xs" />
                    </div>
                  </div>
                  <button type="submit" className="px-4 py-2 rounded-xl bg-[#0e4b5d] text-white text-xs font-bold border-0 cursor-pointer">
                    Save review
                  </button>
                </>
              )}
            </form>
          </div>
        ) : tab === "callbacks" ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h2 className="text-sm font-bold m-0">Callback requests</h2>
            {callbacks.length === 0 ? (
              <p className="text-xs text-slate-500 m-0">No callbacks yet.</p>
            ) : (
              callbacks.map((cb) => (
                <div key={cb.id} className="p-3.5 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div>
                    <div className="font-mono font-bold text-[#0e4b5d]">{cb.callbackRef} · {cb.contactName}</div>
                    <div>{cb.topic}</div>
                    <div className="text-slate-500">{cb.contactPhone} · {cb.preferredChannel} · {cb.preferredWindow}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      aria-label={`Callback status for ${cb.callbackRef}`}
                      value={cb.status}
                      onChange={(e) => {
                        void adminUpdateCallback(cb.callbackRef, { status: e.target.value as CallbackStatus, staffNote: cb.staffNote })
                          .then(() => {
                            message.success("Callback updated.");
                            return load();
                          })
                          .catch((err) => message.error(err instanceof Error ? err.message : "Failed."));
                      }}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                    >
                      {["REQUESTED", "SCHEDULED", "COMPLETED", "CANCELLED"].map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </div>
                </div>
              ))
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="space-y-4">
              <form onSubmit={(e) => void handleCreateProject(e)} className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5">
                <h2 className="text-sm font-bold m-0">New customer project</h2>
                <input required value={projTitle} onChange={(e) => setProjTitle(e.target.value)} placeholder="Project title" className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs" />
                <input required type="email" value={projOwnerEmail} onChange={(e) => setProjOwnerEmail(e.target.value)} placeholder="Customer owner email" className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs" />
                <textarea required rows={2} value={projSummary} onChange={(e) => setProjSummary(e.target.value)} placeholder="Summary" className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs" />
                <button type="submit" className="px-3.5 py-2 rounded-lg bg-[#0e4b5d] text-white text-xs font-bold border-0 cursor-pointer">
                  Create project
                </button>
              </form>

              <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2">
                <h3 className="text-xs font-bold uppercase text-slate-500 m-0">Projects</h3>
                {projects.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => void openProject(p.projectCode)}
                    className={`w-full text-left p-2.5 rounded-lg border text-xs cursor-pointer ${
                      projectDetail?.project.id === p.id ? "border-[#0e4b5d] bg-[#0e4b5d]/5" : "border-slate-200 bg-white"
                    }`}
                  >
                    <div className="font-mono font-bold text-[#0e4b5d]">{p.projectCode}</div>
                    <div className="font-semibold">{p.title}</div>
                    <div className="text-[11px] text-slate-500">{p.ownerEmail} · v{p.currentVersionNumber}</div>
                  </button>
                ))}
              </div>
            </div>

            <div className="lg:col-span-2 space-y-4">
              {!projectDetail ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-6 text-xs text-slate-500">
                  Select a project to publish versions, decide change orders, log milestones, or resolve snags.
                </div>
              ) : (
                <>
                  <form onSubmit={(e) => void handlePublishVersion(e)} className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5">
                    <h2 className="text-sm font-bold m-0">Publish new version for {projectDetail.project.projectCode}</h2>
                    <input required value={verTitle} onChange={(e) => setVerTitle(e.target.value)} placeholder="Version title" className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs" />
                    <textarea rows={2} value={verNotes} onChange={(e) => setVerNotes(e.target.value)} placeholder="Notes for customer" className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs" />
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <input value={verLineDesc} onChange={(e) => setVerLineDesc(e.target.value)} placeholder="BOQ item description" className="px-3 py-2 rounded-lg border border-slate-300 text-xs" />
                      <input type="number" min="1" value={verLineQty} onChange={(e) => setVerLineQty(e.target.value)} placeholder="Qty" className="px-3 py-2 rounded-lg border border-slate-300 text-xs" />
                      <input type="number" step="0.01" value={verLineUnitMajor} onChange={(e) => setVerLineUnitMajor(e.target.value)} placeholder={`Unit price (${projectDetail.project.currency})`} className="px-3 py-2 rounded-lg border border-slate-300 text-xs" />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input value={verDocTitle} onChange={(e) => setVerDocTitle(e.target.value)} placeholder="Drawing title (optional)" className="px-3 py-2 rounded-lg border border-slate-300 text-xs" />
                      <input value={verDocFile} onChange={(e) => setVerDocFile(e.target.value)} placeholder="Drawing filename (optional)" className="px-3 py-2 rounded-lg border border-slate-300 text-xs" />
                    </div>
                    <button type="submit" className="px-3.5 py-2 rounded-lg bg-[#00A88F] text-white text-xs font-bold border-0 cursor-pointer">
                      Publish version
                    </button>
                  </form>

                  <form onSubmit={(e) => void handleAddMilestone(e)} className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap gap-2 items-center">
                    <select value={msKind} onChange={(e) => setMsKind(e.target.value as "MILESTONE" | "SITE_VISIT")} className="px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white">
                      <option value="MILESTONE">Milestone</option>
                      <option value="SITE_VISIT">Site visit</option>
                    </select>
                    <input required value={msTitle} onChange={(e) => setMsTitle(e.target.value)} placeholder="Title" className="px-3 py-2 rounded-lg border border-slate-300 text-xs flex-1 min-w-[160px]" />
                    <input type="date" value={msDue} onChange={(e) => setMsDue(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 text-xs" />
                    <button type="submit" className="px-3.5 py-2 rounded-lg bg-[#0e4b5d] text-white text-xs font-bold border-0 cursor-pointer">
                      Add
                    </button>
                  </form>

                  {projectDetail.changeOrders.length > 0 && (
                    <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2">
                      <h3 className="text-xs font-bold uppercase text-slate-500 m-0">Change orders</h3>
                      {projectDetail.changeOrders.map((co) => (
                        <div key={co.id} className="p-2.5 rounded-lg border border-slate-200 text-xs flex flex-wrap justify-between gap-2">
                          <div>
                            <strong>{co.changeRef}:</strong> {co.title} ({co.status})
                          </div>
                          <div className="flex gap-1.5">
                            {(["APPROVED", "DECLINED"] as const).map((st) => (
                              <button
                                key={st}
                                type="button"
                                onClick={() => {
                                  void adminDecideChangeOrder(projectDetail.project.projectCode, co.id, { status: st })
                                    .then(() => openProject(projectDetail.project.projectCode))
                                    .catch((err) => message.error(err instanceof Error ? err.message : "Failed."));
                                }}
                                className="px-2 py-1 rounded border border-slate-300 bg-slate-50 text-[11px] font-bold cursor-pointer"
                              >
                                {st}
                              </button>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {projectDetail.snags.length > 0 && (
                    <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2">
                      <h3 className="text-xs font-bold uppercase text-slate-500 m-0">Snag list</h3>
                      {projectDetail.snags.map((sn) => (
                        <div key={sn.id} className="p-2.5 rounded-lg border border-slate-200 text-xs flex flex-wrap justify-between gap-2">
                          <div>
                            <strong>{sn.snagRef}:</strong> {sn.title} ({sn.ownerName})
                          </div>
                          <select
                            value={sn.status}
                            onChange={(e) => {
                              void adminUpdateSnag(projectDetail.project.projectCode, sn.id, {
                                status: e.target.value as typeof sn.status,
                              })
                                .then(() => openProject(projectDetail.project.projectCode))
                                .catch((err) => message.error(err instanceof Error ? err.message : "Failed."));
                            }}
                            className="px-2 py-1 rounded border border-slate-300 text-xs bg-white"
                          >
                            {["OPEN", "IN_PROGRESS", "RESOLVED", "VERIFIED_CLOSED"].map((s) => (
                              <option key={s} value={s}>{s}</option>
                            ))}
                          </select>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </AdminPortalShell>
  );
}
