import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { App as AntdApp } from "antd";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  FileText,
  FolderKanban,
  History,
  ShieldCheck,
  Users,
  Wrench,
} from "lucide-react";
import PageMetadata from "../components/PageMetadata";
import { useAuth } from "../Context/AuthContext";
import {
  approveProjectVersion,
  fetchCustomerProjectDetail,
  fetchMyCustomerProjects,
  makeIdempotencyKey,
  submitProjectChangeOrder,
  submitProjectSnag,
} from "../lib/careProjectsApi";
import {
  formatMinorMoney,
  type CustomerProjectDetail,
  type CustomerProjectRecord,
} from "../../../shared/customerCareProjectsHelpers";
import type { ServicePrivateStorageStatus } from "../../../shared/serviceCentreHelpers";

export default function CustomerProjectsHub() {
  const { id } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const { message } = AntdApp.useApp();
  const { isLoggedIn } = useAuth();

  const [projects, setProjects] = useState<CustomerProjectRecord[]>([]);
  const [detail, setDetail] = useState<(CustomerProjectDetail & { privateStorage: ServicePrivateStorageStatus }) | null>(null);
  const [selectedVersionId, setSelectedVersionId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [approving, setApproving] = useState(false);

  // Change order form
  const [coTitle, setCoTitle] = useState("");
  const [coReason, setCoReason] = useState("");
  const [submittingCo, setSubmittingCo] = useState(false);

  // Snag form
  const [snagTitle, setSnagTitle] = useState("");
  const [snagDesc, setSnagDesc] = useState("");
  const [snagOwner, setSnagOwner] = useState("");
  const [snagDue, setSnagDue] = useState("");
  const [submittingSnag, setSubmittingSnag] = useState(false);

  const loadList = useCallback(async () => {
    if (!isLoggedIn) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMsg("");
    try {
      const list = await fetchMyCustomerProjects();
      setProjects(list);
      if (id) {
        const d = await fetchCustomerProjectDetail(id);
        setDetail(d);
        setSelectedVersionId(d.versions[0]?.id ?? null);
      } else {
        setDetail(null);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not load your projects.");
    } finally {
      setLoading(false);
    }
  }, [id, isLoggedIn]);

  useEffect(() => {
    void loadList();
  }, [loadList]);

  const activeVersion = detail?.versions.find((v) => v.id === selectedVersionId) || detail?.versions[0] || null;

  const handleApproveVersion = async () => {
    if (!detail || !activeVersion) return;
    setApproving(true);
    try {
      const res = await approveProjectVersion(
        detail.project.projectCode,
        activeVersion.id,
        makeIdempotencyKey(`approve-${activeVersion.id}`)
      );
      message.success(
        res.alreadyApproved
          ? `Version v${res.version.versionNumber} was already approved.`
          : `Approved version v${res.version.versionNumber}.`
      );
      await loadList();
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Could not approve this version.");
    } finally {
      setApproving(false);
    }
  };

  const handleRequestChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail) return;
    setSubmittingCo(true);
    try {
      await submitProjectChangeOrder(detail.project.projectCode, {
        baseVersionId: activeVersion?.id ?? null,
        title: coTitle,
        reason: coReason,
      });
      setCoTitle("");
      setCoReason("");
      message.success("Change request sent to the project team.");
      await loadList();
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Could not submit change request.");
    } finally {
      setSubmittingCo(false);
    }
  };

  const handleReportSnag = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail) return;
    setSubmittingSnag(true);
    try {
      await submitProjectSnag(detail.project.projectCode, {
        title: snagTitle,
        description: snagDesc,
        ownerName: snagOwner || "Unassigned",
        dueDate: snagDue,
      });
      setSnagTitle("");
      setSnagDesc("");
      setSnagOwner("");
      setSnagDue("");
      message.success("Snag item recorded.");
      await loadList();
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Could not report snag item.");
    } finally {
      setSubmittingSnag(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900 py-8 sm:py-10">
      <PageMetadata
        title="My Projects | Perry Matilda"
        description="Review room and design project versions, bills of quantities, approvals, change orders, milestones, and snag lists."
      />

      <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link
              to={detail ? "/my-projects" : "/services/my-requests"}
              className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.12em] text-neutral-700 hover:text-neutral-950 no-underline"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>{detail ? "ALL MY PROJECTS" : "MY ACCOUNT"}</span>
            </Link>
            <h1 className="text-xl sm:text-2xl lg:text-[28px] font-extrabold uppercase tracking-[0.04em] text-neutral-950 mt-2 mb-0">
              {detail ? detail.project.title : "MY PROJECTS"}
            </h1>
            {detail && (
              <p className="text-xs text-slate-500 mt-1 mb-0">
                <span className="font-mono font-bold text-[#0e4b5d]">{detail.project.projectCode}</span>
                {" · "}
                Status: {detail.project.status.replace(/_/g, " ")}
              </p>
            )}
          </div>
          <Link
            to="/support"
            className="px-4 py-2 rounded-none border border-neutral-900 bg-white hover:bg-neutral-950 hover:text-white text-[11px] font-extrabold uppercase tracking-[0.12em] text-neutral-950 no-underline transition-colors"
          >
            SUPPORT &amp; CALLBACKS
          </Link>
        </div>

        {!isLoggedIn && (
          <div className="p-4 rounded-none bg-amber-50 border border-amber-200 text-amber-900 text-sm flex flex-wrap items-center justify-between gap-3">
            <span>Sign in to access your room and design projects.</span>
            <Link to="/profile-login?next=/my-projects" className="px-4 py-2 rounded-none bg-neutral-950 hover:bg-[#0e4b5d] text-white text-[11px] font-extrabold uppercase tracking-[0.14em] no-underline transition-colors">
              SIGN IN
            </Link>
          </div>
        )}

        {errorMsg && (
          <div role="alert" className="p-4 rounded-none bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        )}

        {loading ? (
          <div className="bg-white rounded-none border border-neutral-200 p-8 text-sm text-neutral-500">Loading projects...</div>
        ) : !detail ? (
          <section className="bg-white rounded-none border border-neutral-200 p-6 space-y-4">
            <div className="flex items-center gap-2">
              <FolderKanban className="w-4 h-4 text-[#0e4b5d]" aria-hidden="true" />
              <h2 className="text-sm sm:text-base font-extrabold uppercase tracking-[0.04em] text-neutral-950 m-0">ACTIVE &amp; PAST ROOM PROJECTS</h2>
            </div>
            {projects.length === 0 ? (
              <div className="py-8 text-center space-y-3">
                <p className="text-sm text-slate-600 m-0">
                  No customer projects are assigned to your account yet.
                </p>
                <Link to="/advice" className="inline-flex px-5 py-2.5 rounded-none bg-neutral-950 hover:bg-[#0e4b5d] text-white text-[11px] font-extrabold uppercase tracking-[0.14em] no-underline transition-colors">
                  START A ROOM ADVICE REQUEST
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {projects.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => navigate(`/my-projects/${encodeURIComponent(p.projectCode)}`)}
                    className="p-5 rounded-none border border-neutral-200 bg-white hover:border-neutral-950 text-left cursor-pointer space-y-2 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-[#0e4b5d]">{p.projectCode}</span>
                      <span className="px-2.5 py-0.5 rounded-none text-[10px] font-extrabold uppercase tracking-[0.08em] bg-neutral-100 text-neutral-800">
                        {p.status.replace(/_/g, " ")}
                      </span>
                    </div>
                    <div className="text-base font-bold text-slate-900">{p.title}</div>
                    <p className="text-xs text-slate-600 m-0 line-clamp-2">{p.summary}</p>
                    <div className="text-[11px] text-slate-500">
                      Current version: {p.currentVersionNumber > 0 ? `v${p.currentVersionNumber}` : "Pending first draft"}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>
        ) : (
          <div className="space-y-6">
            <section className="bg-white rounded-none border border-neutral-200 p-6 grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-2 space-y-1">
                <h2 className="text-sm font-extrabold uppercase tracking-[0.04em] text-neutral-950 m-0">PROJECT SUMMARY</h2>
                <p className="text-sm text-slate-600 m-0">{detail.project.summary}</p>
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                  <Users className="w-3.5 h-3.5 text-[#0e4b5d]" aria-hidden="true" />
                  <span>Participants</span>
                </div>
                {detail.project.participants.length === 0 ? (
                  <p className="text-xs text-slate-500 m-0">Owner: {detail.project.ownerEmail}</p>
                ) : (
                  <ul className="m-0 pl-4 text-xs text-slate-600 space-y-0.5">
                    {detail.project.participants.map((pt, idx) => (
                      <li key={idx}>{pt.name} ({pt.role})</li>
                    ))}
                  </ul>
                )}
              </div>
            </section>

            {/* Versions, Drawings & BOQ */}
            <section className="bg-white rounded-none border border-neutral-200 p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-[#0e4b5d]" aria-hidden="true" />
                  <h2 className="text-sm sm:text-base font-extrabold uppercase tracking-[0.04em] text-neutral-950 m-0">PLANS, DRAWINGS &amp; BILL OF QUANTITIES</h2>
                </div>
                {detail.versions.length > 0 && (
                  <select
                    aria-label="Select project version"
                    value={activeVersion?.id ?? ""}
                    onChange={(e) => setSelectedVersionId(Number(e.target.value))}
                    className="px-3 py-1.5 rounded-none border border-neutral-300 text-xs font-bold bg-white"
                  >
                    {detail.versions.map((v) => (
                      <option key={v.id} value={v.id}>
                        v{v.versionNumber}: {v.title} ({v.status.replace(/_/g, " ")})
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {!activeVersion ? (
                <p className="text-sm text-slate-500 m-0">No plan or cost breakdown version has been published yet.</p>
              ) : (
                <div className="space-y-4">
                  <div className="p-4 rounded-none bg-neutral-50 border border-neutral-200 flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="text-sm font-bold text-slate-900">
                        v{activeVersion.versionNumber} — {activeVersion.title}
                      </div>
                      <div className="text-xs text-slate-600">{activeVersion.notes || "No revision notes provided."}</div>
                      {activeVersion.approvedAt && (
                        <div className="text-xs text-emerald-800 font-semibold inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>
                            Approved by {activeVersion.approvedByEmail} on {new Date(activeVersion.approvedAt).toLocaleString()}
                          </span>
                        </div>
                      )}
                    </div>
                    {activeVersion.status === "SHARED_FOR_REVIEW" && (
                      <button
                        type="button"
                        disabled={approving}
                        onClick={() => void handleApproveVersion()}
                        className="px-4 py-2 rounded-none bg-neutral-950 hover:bg-[#0e4b5d] disabled:opacity-50 text-white text-[11px] font-extrabold uppercase tracking-[0.14em] cursor-pointer border-0 transition-colors"
                      >
                        {approving ? "RECORDING..." : `APPROVE V${activeVersion.versionNumber}`}
                      </button>
                    )}
                  </div>

                  {activeVersion.drawingDocs.length > 0 && (
                    <div className="space-y-2">
                      <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wide m-0">Drawing &amp; document metadata</h3>
                      {!detail.privateStorage.configured && (
                        <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2 m-0">
                          Private document storage is not configured in this environment yet; document references are shown as metadata only.
                        </p>
                      )}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {activeVersion.drawingDocs.map((doc) => (
                          <div key={doc.id} className="p-3 rounded-xl border border-slate-200 text-xs">
                            <div className="font-bold text-slate-900">{doc.title} ({doc.revisionLabel})</div>
                            <div className="text-slate-500">{doc.fileName}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {activeVersion.boqItems.length > 0 && (
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs border-collapse">
                        <thead>
                          <tr className="border-b border-slate-200 text-left text-slate-500">
                            <th className="py-2 pr-3">Category</th>
                            <th className="py-2 pr-3">Description</th>
                            <th className="py-2 pr-3">Qty</th>
                            <th className="py-2 pr-3 text-right">Unit price</th>
                            <th className="py-2 text-right">Line total</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {activeVersion.boqItems.map((line) => (
                            <tr key={line.id}>
                              <td className="py-2 pr-3 font-semibold text-slate-700">{line.category}</td>
                              <td className="py-2 pr-3 text-slate-800">
                                {line.description}
                                {line.itemCode && <span className="text-slate-400 ml-1">({line.itemCode})</span>}
                              </td>
                              <td className="py-2 pr-3">{line.quantity} {line.unit}</td>
                              <td className="py-2 pr-3 text-right">{formatMinorMoney(line.unitPriceMinor, activeVersion.currency)}</td>
                              <td className="py-2 text-right font-semibold">{formatMinorMoney(line.lineTotalMinor, activeVersion.currency)}</td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot className="border-t border-slate-200 text-slate-900">
                          <tr>
                            <td colSpan={4} className="pt-2 pr-3 text-right font-semibold">Subtotal</td>
                            <td className="pt-2 text-right font-semibold">{formatMinorMoney(activeVersion.subtotalMinor, activeVersion.currency)}</td>
                          </tr>
                          <tr>
                            <td colSpan={4} className="py-1 pr-3 text-right">Tax</td>
                            <td className="py-1 text-right">{formatMinorMoney(activeVersion.taxMinor, activeVersion.currency)}</td>
                          </tr>
                          <tr>
                            <td colSpan={4} className="pt-1 pr-3 text-right text-sm font-extrabold">Version total</td>
                            <td className="pt-1 text-right text-sm font-extrabold text-[#0e4b5d]">
                              {formatMinorMoney(activeVersion.totalMinor, activeVersion.currency)}
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </section>

            {/* Change orders & Milestones */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <section className="bg-white rounded-none border border-neutral-200 p-6 space-y-4">
                <div className="flex items-center gap-2">
                  <ClipboardList className="w-4 h-4 text-[#0e4b5d]" aria-hidden="true" />
                  <h2 className="text-sm sm:text-base font-extrabold uppercase tracking-[0.04em] text-neutral-950 m-0">CHANGE ORDERS</h2>
                </div>
                <form onSubmit={(e) => void handleRequestChange(e)} className="space-y-2.5 p-3.5 rounded-none bg-neutral-50 border border-neutral-200">
                  <input required value={coTitle} onChange={(e) => setCoTitle(e.target.value)} placeholder="Request a change (short title)" className="w-full px-3 py-2 rounded-none border border-neutral-300 text-xs bg-white" />
                  <textarea required rows={2} value={coReason} onChange={(e) => setCoReason(e.target.value)} placeholder="Describe what needs to change and why" className="w-full px-3 py-2 rounded-none border border-neutral-300 text-xs bg-white" />
                  <button type="submit" disabled={submittingCo} className="px-4 py-2 rounded-none bg-neutral-950 hover:bg-[#0e4b5d] text-white text-[11px] font-extrabold uppercase tracking-[0.12em] border-0 cursor-pointer transition-colors">
                    {submittingCo ? "SENDING..." : "ASK FOR A CHANGE"}
                  </button>
                </form>
                {detail.changeOrders.length === 0 ? (
                  <p className="text-xs text-slate-500 m-0">No change orders recorded.</p>
                ) : (
                  <div className="space-y-2">
                    {detail.changeOrders.map((co) => (
                      <div key={co.id} className="p-3 rounded-none border border-neutral-200 text-xs space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-bold text-[#0e4b5d]">{co.changeRef}</span>
                          <span className="px-2 py-0.5 rounded-none bg-neutral-100 text-[10px] font-extrabold uppercase">{co.status}</span>
                        </div>
                        <div className="font-bold text-slate-900">{co.title}</div>
                        <div className="text-slate-600">{co.reason}</div>
                        <div className="text-[11px] text-slate-500">
                          Requested by {co.requestedByRole.toLowerCase()}
                          {co.deltaMinor !== 0 ? ` · Cost delta: ${formatMinorMoney(co.deltaMinor, co.currency)}` : ""}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="bg-white rounded-none border border-neutral-200 p-6 space-y-4">
                <div className="flex items-center gap-2">
                  <History className="w-4 h-4 text-[#0e4b5d]" aria-hidden="true" />
                  <h2 className="text-sm sm:text-base font-extrabold uppercase tracking-[0.04em] text-neutral-950 m-0">MILESTONES &amp; SITE VISITS</h2>
                </div>
                {detail.milestones.length === 0 ? (
                  <p className="text-xs text-slate-500 m-0">No milestones or site visits logged yet.</p>
                ) : (
                  <div className="space-y-2">
                    {detail.milestones.map((ms) => (
                      <div key={ms.id} className="p-3 rounded-none border border-neutral-200 text-xs space-y-0.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-900">{ms.title}</span>
                          <span className="px-2 py-0.5 rounded-none bg-neutral-100 text-[10px] font-extrabold uppercase">{ms.status}</span>
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {ms.kind === "SITE_VISIT" ? "Site visit" : "Milestone"}
                          {ms.dueDate ? ` · Due ${ms.dueDate}` : ""}
                        </div>
                        {ms.notes && <div className="text-slate-600">{ms.notes}</div>}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>

            {/* Snag / Punch-list */}
            <section className="bg-white rounded-none border border-neutral-200 p-6 space-y-4">
              <div className="flex items-center gap-2">
                <Wrench className="w-4 h-4 text-[#0e4b5d]" aria-hidden="true" />
                <h2 className="text-sm sm:text-base font-extrabold uppercase tracking-[0.04em] text-neutral-950 m-0">SNAG &amp; PUNCH-LIST ITEMS</h2>
              </div>
              <form onSubmit={(e) => void handleReportSnag(e)} className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 p-3.5 rounded-none bg-neutral-50 border border-neutral-200">
                <input required value={snagTitle} onChange={(e) => setSnagTitle(e.target.value)} placeholder="Issue title" className="px-3 py-2 rounded-none border border-neutral-300 text-xs bg-white" />
                <input required value={snagDesc} onChange={(e) => setSnagDesc(e.target.value)} placeholder="Location / details" className="px-3 py-2 rounded-none border border-neutral-300 text-xs bg-white sm:col-span-2" />
                <button type="submit" disabled={submittingSnag} className="px-3.5 py-2 rounded-none bg-neutral-950 hover:bg-[#0e4b5d] text-white text-[11px] font-extrabold uppercase tracking-[0.12em] border-0 cursor-pointer transition-colors">
                  {submittingSnag ? "SAVING..." : "REPORT SNAG"}
                </button>
                <input value={snagOwner} onChange={(e) => setSnagOwner(e.target.value)} placeholder="Owner (optional)" className="px-3 py-2 rounded-none border border-neutral-300 text-xs bg-white" />
                <input type="date" value={snagDue} onChange={(e) => setSnagDue(e.target.value)} className="px-3 py-2 rounded-none border border-neutral-300 text-xs bg-white" />
              </form>

              {detail.snags.length === 0 ? (
                <p className="text-xs text-slate-500 m-0">No snag items reported.</p>
              ) : (
                <div className="space-y-2">
                  {detail.snags.map((sn) => (
                    <div key={sn.id} className="p-3 rounded-xl border border-slate-200 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-[#0e4b5d]">{sn.snagRef}</span>
                          <span className="font-bold text-slate-900">{sn.title}</span>
                        </div>
                        <div className="text-slate-600">{sn.description}</div>
                        <div className="text-[11px] text-slate-500">
                          Owner: {sn.ownerName}{sn.dueDate ? ` · Due: ${sn.dueDate}` : ""}
                        </div>
                      </div>
                      <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-[11px] font-bold self-start">{sn.status}</span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Linked Assets & Audit Trail */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <section className="bg-white rounded-none border border-neutral-200 p-6 space-y-3">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#0e4b5d]" aria-hidden="true" />
                  <h2 className="text-sm font-extrabold uppercase tracking-[0.04em] text-neutral-950 m-0">LINKED ASSETS &amp; WARRANTY TERMS</h2>
                </div>
                {detail.linkedAssets.length === 0 ? (
                  <p className="text-xs text-slate-500 m-0">No product assets linked to this project yet.</p>
                ) : (
                  detail.linkedAssets.map((a) => (
                    <div key={a.id} className="p-3 rounded-none border border-neutral-200 text-xs space-y-0.5">
                      <div className="font-bold text-slate-900">{a.productName}</div>
                      <div className="text-slate-500">Serial: {a.serialNumber || "Not recorded"} · Source: {a.warrantyExpirySource}</div>
                    </div>
                  ))
                )}
              </section>

              <section className="bg-white rounded-none border border-neutral-200 p-6 space-y-3">
                <h2 className="text-sm font-extrabold uppercase tracking-[0.04em] text-neutral-950 m-0">APPROVAL &amp; ACTIVITY TRAIL</h2>
                {detail.auditEvents.length === 0 ? (
                  <p className="text-xs text-slate-500 m-0">No recorded audit events yet.</p>
                ) : (
                  <div className="space-y-2 max-h-60 overflow-y-auto">
                    {detail.auditEvents.map((ev) => (
                      <div key={ev.eventRef} className="text-xs text-slate-700 border-b border-slate-100 pb-1.5">
                        <div className="font-semibold">{ev.summary}</div>
                        <div className="text-[11px] text-slate-400">
                          {ev.actorEmail} ({ev.actorRole}) · {new Date(ev.createdAt).toLocaleString()}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
