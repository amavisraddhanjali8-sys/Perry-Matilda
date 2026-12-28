import { useCallback, useEffect, useState } from "react";
import { App as AntdApp } from "antd";
import { Download, RefreshCcw, ShieldCheck } from "lucide-react";
import AdminPortalShell from "../components/AdminPortalShell";
import {
  adminCreateCommercialItem,
  adminCreatePartnerAssignment,
  adminReviewPartnerApplication,
  adminTransitionCommercialItem,
  downloadSafeOperationsCsv,
  fetchAdminCommercialReview,
  fetchAdminOperationsRecords,
  fetchAdminOperationsSummary,
  fetchAdminPartnersOverview,
  fetchNonSecretSettings,
  saveNonSecretSettingsApi,
} from "../lib/partnerOperationsApi";
import {
  ALLOWED_COMMERCIAL_TRANSITIONS,
  COMMERCIAL_STATUS_LABELS,
  COMMERCIAL_TYPE_LABELS,
  PARTNER_STATUS_LABELS,
  PARTNER_TYPE_LABELS,
  type CommercialItemStatus,
  type CommercialItemType,
  type CommercialReviewItemRecord,
  type IntegrationReadinessItem,
  type NonSecretPortalSettings,
  type PartnerApplicationRecord,
  type PartnerAssignmentRecord,
} from "../../../shared/partnerPortalHelpers";
import { formatMinorMoney, majorToMinor } from "../../../shared/customerCareProjectsHelpers";

type AdminOpsTab = "dashboard" | "records" | "partners" | "commercial" | "settings" | "readiness";

export default function AdminOperationsHub() {
  const { message } = AntdApp.useApp();
  const [tab, setTab] = useState<AdminOpsTab>("dashboard");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [metrics, setMetrics] = useState<Record<string, number> | null>(null);
  const [readiness, setReadiness] = useState<IntegrationReadinessItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Records explorer
  const [dataset, setDataset] = useState<"requests" | "cases" | "partners" | "commercial">("requests");
  const [searchQ, setSearchQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [records, setRecords] = useState<Array<{ ref: string; title: string; status: string; companyId: number | null; contact: string; updatedAt: string }>>([]);
  const [totalRecords, setTotalRecords] = useState(0);

  // Partners
  const [partnerApps, setPartnerApps] = useState<PartnerApplicationRecord[]>([]);
  const [assignments, setAssignments] = useState<PartnerAssignmentRecord[]>([]);
  const [reviewReasons, setReviewReasons] = useState<Record<number, string>>({});
  const [asnUserId, setAsnUserId] = useState("");
  const [asnEmail, setAsnEmail] = useState("");
  const [asnTitle, setAsnTitle] = useState("");
  const [asnScope, setAsnScope] = useState("");
  const [asnPo, setAsnPo] = useState("");

  // Commercial review
  const [commItems, setCommItems] = useState<CommercialReviewItemRecord[]>([]);
  const [cType, setCType] = useState<CommercialItemType>("SPONSORED_COLLECTION");
  const [cSupplier, setCSupplier] = useState("");
  const [cTitle, setCTitle] = useState("");
  const [cSummary, setCSummary] = useState("");
  const [cPriceMajor, setCPriceMajor] = useState("");
  const [cFrom, setCFrom] = useState("");
  const [cTo, setCTo] = useState("");
  const [cInternal, setCInternal] = useState("");
  const [cReasons, setCReasons] = useState<Record<number, string>>({});

  // Non-secret settings
  const [settings, setSettings] = useState<NonSecretPortalSettings | null>(null);
  const [regionsText, setRegionsText] = useState("");

  const loadSummary = useCallback(async () => {
    setLoading(true);
    try {
      const [sum, pOv, comm, set] = await Promise.all([
        fetchAdminOperationsSummary(fromDate || undefined, toDate || undefined),
        fetchAdminPartnersOverview(),
        fetchAdminCommercialReview(),
        fetchNonSecretSettings(),
      ]);
      setMetrics(sum.metrics);
      setReadiness(sum.readiness);
      setPartnerApps(pOv.applications);
      setAssignments(pOv.assignments);
      setCommItems(comm);
      setSettings(set);
      setRegionsText(set.supportedRegions.join(", "));
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Could not load operations data.");
    } finally {
      setLoading(false);
    }
  }, [fromDate, toDate, message]);

  const loadRecords = useCallback(async () => {
    try {
      const res = await fetchAdminOperationsRecords({
        dataset,
        q: searchQ || undefined,
        status: statusFilter || undefined,
        page,
        limit: 15,
      });
      setRecords(res.items);
      setTotalRecords(res.total);
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Could not load records.");
    }
  }, [dataset, searchQ, statusFilter, page, message]);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  useEffect(() => {
    if (tab === "records") void loadRecords();
  }, [tab, loadRecords]);

  const handleExport = async () => {
    try {
      await downloadSafeOperationsCsv(dataset);
      message.success(`Safe CSV exported for ${dataset} (logged in audit trail).`);
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Export failed.");
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    try {
      const saved = await saveNonSecretSettingsApi({
        serviceCategoriesNote: settings.serviceCategoriesNote,
        eligibilityRulesNote: settings.eligibilityRulesNote,
        supportedRegions: regionsText.split(",").map((s) => s.trim()).filter(Boolean),
        workingHours: settings.workingHours,
        publicSupportNotice: settings.publicSupportNotice,
        notificationTemplates: settings.notificationTemplates,
      });
      setSettings(saved);
      message.success("Non-secret settings saved.");
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Could not save settings.");
    }
  };

  const handleCreateComm = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await adminCreateCommercialItem({
        itemType: cType,
        supplierName: cSupplier,
        title: cTitle,
        publicSummary: cSummary,
        isSponsored: cType === "SPONSORED_COLLECTION",
        priceMinor: cPriceMajor ? majorToMinor(Number(cPriceMajor), "LKR") : null,
        effectiveFrom: cFrom,
        effectiveTo: cTo,
        internalNotes: cInternal,
        submitNow: true,
      });
      setCSupplier("");
      setCTitle("");
      setCSummary("");
      setCPriceMajor("");
      setCInternal("");
      message.success("Commercial proposal created and submitted for review.");
      await loadSummary();
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Could not create item.");
    }
  };

  return (
    <AdminPortalShell
      sectionTitle="Operations, Partners & Commercial"
      stats={[
        { label: "Open Requests", value: metrics?.openRequests ?? 0, tone: "navy" },
        { label: "Pending Partners", value: metrics?.pendingPartnerApps ?? 0, tone: "default" },
        { label: "Commercial Queue", value: metrics?.pendingCommercialReviews ?? 0, tone: "green" },
      ]}
    >
      <div className="space-y-5">
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["dashboard", "Dashboard"],
              ["records", "Records & Export"],
              ["partners", `Partners (${partnerApps.length})`],
              ["commercial", `Commercial Review (${commItems.length})`],
              ["settings", "Settings"],
              ["readiness", "Readiness"],
            ] as Array<[AdminOpsTab, string]>
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`px-4 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                tab === key ? "bg-[#0e4b5d] text-white border-[#0e4b5d]" : "bg-white text-slate-700 border-slate-200"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {loading && tab === "dashboard" ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 text-sm text-slate-500">Loading...</div>
        ) : tab === "dashboard" ? (
          <div className="space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center gap-3 text-xs">
              <strong className="text-slate-700">Date range:</strong>
              <input type="date" aria-label="From date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="px-2.5 py-1.5 rounded-lg border border-slate-300" />
              <span>to</span>
              <input type="date" aria-label="To date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="px-2.5 py-1.5 rounded-lg border border-slate-300" />
              <button type="button" onClick={() => void loadSummary()} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0e4b5d] text-white font-bold border-0 cursor-pointer">
                <RefreshCcw className="w-3.5 h-3.5" aria-hidden="true" /> Refresh
              </button>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
              {[
                ["Open service requests", metrics?.openRequests ?? 0],
                ["Overdue next actions (>7d)", metrics?.overdueNextActions ?? 0],
                ["Upcoming visit slots", metrics?.upcomingVisits ?? 0],
                ["Unreviewed claims/cases", metrics?.unreviewedClaims ?? 0],
                ["Pending refund stages", metrics?.pendingRefunds ?? 0],
                ["Verified payments", metrics?.verifiedPayments ?? 0],
                ["Active customer projects", metrics?.activeProjects ?? 0],
                ["Pending partner apps", metrics?.pendingPartnerApps ?? 0],
                ["Pending commercial review", metrics?.pendingCommercialReviews ?? 0],
                ["Open sourcing quotes", metrics?.openSourcingQuotes ?? 0],
                ["Active supplier milestones", metrics?.activeMilestones ?? 0],
              ].map(([label, val]) => (
                <div key={String(label)} className="p-4 rounded-2xl bg-white border border-slate-200 space-y-1">
                  <div className="text-2xl font-extrabold text-[#0c3c4b]">{val}</div>
                  <div className="text-xs text-slate-600 font-semibold">{label}</div>
                </div>
              ))}
            </div>
          </div>
        ) : tab === "records" ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <div className="flex flex-wrap gap-2 items-center justify-between">
              <div className="flex flex-wrap gap-2 items-center">
                <select aria-label="Dataset" value={dataset} onChange={(e) => { setDataset(e.target.value as typeof dataset); setPage(1); }} className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs bg-white">
                  <option value="requests">Service requests</option>
                  <option value="cases">Claims &amp; support cases</option>
                  <option value="partners">Partner applications</option>
                  <option value="commercial">Commercial review items</option>
                </select>
                <input value={searchQ} onChange={(e) => { setSearchQ(e.target.value); setPage(1); }} placeholder="Search ref, title, contact..." className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs" />
                <input value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }} placeholder="Status filter" className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs w-36" />
              </div>
              <button type="button" onClick={() => void handleExport()} className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#0e4b5d] text-white text-xs font-bold border-0 cursor-pointer">
                <Download className="w-3.5 h-3.5" aria-hidden="true" /> Export safe CSV
              </button>
            </div>

            {records.length === 0 ? (
              <p className="text-xs text-slate-500 m-0 py-6 text-center">No records matched the current filter.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-left text-slate-500">
                      <th className="py-2 pr-3">Reference</th>
                      <th className="py-2 pr-3">Title</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2 pr-3">Contact</th>
                      <th className="py-2">Updated</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {records.map((r) => (
                      <tr key={r.ref}>
                        <td className="py-2 pr-3 font-mono font-bold text-[#0e4b5d]">{r.ref}</td>
                        <td className="py-2 pr-3">{r.title}</td>
                        <td className="py-2 pr-3 font-semibold">{r.status}</td>
                        <td className="py-2 pr-3 text-slate-600">{r.contact}</td>
                        <td className="py-2 text-slate-500">{new Date(r.updatedAt).toLocaleDateString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <div className="flex items-center justify-between text-xs text-slate-600">
              <span>Showing {records.length} of {totalRecords} record(s)</span>
              <div className="flex gap-2">
                <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="px-3 py-1 rounded border border-slate-300 bg-white cursor-pointer disabled:opacity-40">Prev</button>
                <button type="button" disabled={page * 15 >= totalRecords} onClick={() => setPage((p) => p + 1)} className="px-3 py-1 rounded border border-slate-300 bg-white cursor-pointer disabled:opacity-40">Next</button>
              </div>
            </div>
          </div>
        ) : tab === "partners" ? (
          <div className="space-y-5">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <h2 className="text-sm font-bold m-0">Partner applications review</h2>
              {partnerApps.length === 0 ? (
                <p className="text-xs text-slate-500 m-0">No partner applications yet.</p>
              ) : (
                partnerApps.map((a) => (
                  <div key={a.id} className="p-3.5 rounded-xl border border-slate-200 text-xs space-y-2">
                    <div className="flex flex-wrap justify-between gap-2">
                      <strong><span className="font-mono text-[#0e4b5d]">{a.applicationRef}</span> · {a.companyName} ({PARTNER_TYPE_LABELS[a.applicationType]})</strong>
                      <span className="font-bold">{PARTNER_STATUS_LABELS[a.status]}</span>
                    </div>
                    <div className="text-slate-600">{a.contactName} ({a.contactEmail}) · Areas: {a.serviceAreas.join(", ") || "—"}</div>
                    <div className="flex flex-wrap gap-2">
                      <input
                        placeholder="Required review reason"
                        value={reviewReasons[a.id] || ""}
                        onChange={(e) => setReviewReasons((p) => ({ ...p, [a.id]: e.target.value }))}
                        className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs flex-1 min-w-[180px]"
                      />
                      {(["APPROVED", "CHANGES_REQUESTED", "DECLINED"] as const).map((dec) => (
                        <button
                          key={dec}
                          type="button"
                          onClick={() => {
                            const reason = (reviewReasons[a.id] || "").trim();
                            if (reason.length < 3) {
                              message.warning("Please enter a review reason first.");
                              return;
                            }
                            void adminReviewPartnerApplication(a.applicationRef, dec, reason)
                              .then(() => {
                                message.success(`Marked ${dec}.`);
                                return loadSummary();
                              })
                              .catch((err) => message.error(err instanceof Error ? err.message : "Failed."));
                          }}
                          className="px-3 py-1.5 rounded-lg border border-slate-300 bg-slate-50 font-bold cursor-pointer"
                        >
                          {dec.replace(/_/g, " ")}
                        </button>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void adminCreatePartnerAssignment({
                  partnerUserId: Number(asnUserId),
                  partnerEmail: asnEmail,
                  assignmentKind: "SERVICE_JOB",
                  poNumber: asnPo,
                  title: asnTitle,
                  scopeSummary: asnScope,
                })
                  .then(() => {
                    setAsnTitle("");
                    setAsnScope("");
                    setAsnPo("");
                    message.success("Work assigned to partner.");
                    return loadSummary();
                  })
                  .catch((err) => message.error(err instanceof Error ? err.message : "Failed."));
              }}
              className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3"
            >
              <h2 className="text-sm font-bold m-0">Assign work to an approved partner ({assignments.length} active)</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input required type="number" value={asnUserId} onChange={(e) => setAsnUserId(e.target.value)} placeholder="Partner user ID" className="px-3 py-2 rounded-lg border border-slate-300 text-xs" />
                <input required type="email" value={asnEmail} onChange={(e) => setAsnEmail(e.target.value)} placeholder="Partner email" className="px-3 py-2 rounded-lg border border-slate-300 text-xs" />
                <input value={asnPo} onChange={(e) => setAsnPo(e.target.value)} placeholder="PO reference (optional)" className="px-3 py-2 rounded-lg border border-slate-300 text-xs" />
              </div>
              <input required value={asnTitle} onChange={(e) => setAsnTitle(e.target.value)} placeholder="Assignment title" className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs" />
              <textarea required rows={2} value={asnScope} onChange={(e) => setAsnScope(e.target.value)} placeholder="Scope summary" className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs" />
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#0e4b5d] text-white text-xs font-bold border-0 cursor-pointer">Assign work</button>
            </form>
          </div>
        ) : tab === "commercial" ? (
          <div className="space-y-5">
            <form onSubmit={(e) => void handleCreateComm(e)} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <h2 className="text-sm font-bold m-0">New commercial proposal (requires approval before publishing)</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <select value={cType} onChange={(e) => setCType(e.target.value as CommercialItemType)} className="px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white">
                  {(Object.keys(COMMERCIAL_TYPE_LABELS) as CommercialItemType[]).map((k) => (
                    <option key={k} value={k}>{COMMERCIAL_TYPE_LABELS[k]}</option>
                  ))}
                </select>
                <input required value={cSupplier} onChange={(e) => setCSupplier(e.target.value)} placeholder="Supplier name" className="px-3 py-2 rounded-lg border border-slate-300 text-xs" />
                <input type="number" step="0.01" value={cPriceMajor} onChange={(e) => setCPriceMajor(e.target.value)} placeholder="Proposed price (LKR, optional)" className="px-3 py-2 rounded-lg border border-slate-300 text-xs" />
              </div>
              <input required value={cTitle} onChange={(e) => setCTitle(e.target.value)} placeholder="Public title" className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs" />
              <textarea required rows={2} value={cSummary} onChange={(e) => setCSummary(e.target.value)} placeholder="Customer-visible summary" className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs" />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input type="date" aria-label="Effective from" value={cFrom} onChange={(e) => setCFrom(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 text-xs" />
                <input type="date" aria-label="Effective to" value={cTo} onChange={(e) => setCTo(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 text-xs" />
              </div>
              <textarea rows={2} value={cInternal} onChange={(e) => setCInternal(e.target.value)} placeholder="Private internal notes (never shown to customers)" className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs" />
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#0e4b5d] text-white text-xs font-bold border-0 cursor-pointer">Submit for commercial review</button>
            </form>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <h2 className="text-sm font-bold m-0">Commercial review queue</h2>
              {commItems.length === 0 ? (
                <p className="text-xs text-slate-500 m-0">No commercial items yet.</p>
              ) : (
                commItems.map((item) => {
                  const nextStates = ALLOWED_COMMERCIAL_TRANSITIONS[item.status] || [];
                  return (
                    <div key={item.id} className="p-3.5 rounded-xl border border-slate-200 text-xs space-y-2">
                      <div className="flex flex-wrap justify-between gap-2">
                        <strong><span className="font-mono text-[#0e4b5d]">{item.offerRef}</span> · {item.title}</strong>
                        <span className="font-bold">{COMMERCIAL_STATUS_LABELS[item.status]}</span>
                      </div>
                      <div className="text-slate-600">
                        {COMMERCIAL_TYPE_LABELS[item.itemType]} · {item.supplierName}
                        {item.priceMinor !== null ? ` · ${formatMinorMoney(item.priceMinor, item.currency)}` : ""}
                        {item.isSponsored ? " · SPONSORED" : ""}
                      </div>
                      {item.internalNotes && (
                        <div className="p-2 rounded bg-amber-50 border border-amber-200 text-amber-900">
                          <strong>Private internal note:</strong> {item.internalNotes}
                        </div>
                      )}
                      {nextStates.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          <input
                            placeholder="Required reviewer reason"
                            value={cReasons[item.id] || ""}
                            onChange={(e) => setCReasons((p) => ({ ...p, [item.id]: e.target.value }))}
                            className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs flex-1 min-w-[180px]"
                          />
                          {nextStates.map((next) => (
                            <button
                              key={next}
                              type="button"
                              onClick={() => {
                                const reason = (cReasons[item.id] || "").trim();
                                if (reason.length < 3) {
                                  message.warning("Enter a reviewer reason first.");
                                  return;
                                }
                                void adminTransitionCommercialItem(item.offerRef, {
                                  nextStatus: next as Exclude<CommercialItemStatus, "DRAFT">,
                                  reviewReason: reason,
                                  effectiveFrom: item.effectiveFrom || new Date().toISOString().slice(0, 10),
                                })
                                  .then(() => {
                                    message.success(`Moved to ${next}.`);
                                    return loadSummary();
                                  })
                                  .catch((err) => message.error(err instanceof Error ? err.message : "Failed."));
                              }}
                              className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-slate-50 font-bold cursor-pointer"
                            >
                              {next.replace(/_/g, " ")}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        ) : tab === "settings" ? (
          settings && (
            <form onSubmit={(e) => void handleSaveSettings(e)} className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 text-xs">
              <h2 className="text-base font-bold m-0">Non-secret portal configuration</h2>
              <p className="text-slate-500 m-0">Only public copy, service rules, regions, working hours, and templates are editable here. API keys and secrets remain server-side only.</p>
              <div>
                <label className="block font-bold mb-1">Service categories description</label>
                <textarea rows={2} value={settings.serviceCategoriesNote} onChange={(e) => setSettings({ ...settings, serviceCategoriesNote: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
              </div>
              <div>
                <label className="block font-bold mb-1">Eligibility &amp; policy notice</label>
                <textarea rows={2} value={settings.eligibilityRulesNote} onChange={(e) => setSettings({ ...settings, eligibilityRulesNote: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">Supported regions (comma-separated)</label>
                  <input value={regionsText} onChange={(e) => setRegionsText(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                </div>
                <div>
                  <label className="block font-bold mb-1">Working hours</label>
                  <input value={settings.workingHours} onChange={(e) => setSettings({ ...settings, workingHours: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
                </div>
              </div>
              <div>
                <label className="block font-bold mb-1">Public support notice</label>
                <textarea rows={2} value={settings.publicSupportNotice} onChange={(e) => setSettings({ ...settings, publicSupportNotice: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
              </div>
              <button type="submit" className="px-4 py-2 rounded-xl bg-[#0e4b5d] text-white font-bold border-0 cursor-pointer">Save non-secret settings</button>
            </form>
          )
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#0e4b5d]" aria-hidden="true" />
              <h2 className="text-base font-bold m-0">Integration readiness (read-only)</h2>
            </div>
            <p className="text-xs text-slate-500 m-0">
              Secrets are managed strictly through server environment variables and are never entered or shown in this portal.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {readiness.map((item) => (
                <div key={item.key} className="p-4 rounded-xl border border-slate-200 text-xs space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <strong className="text-slate-900">{item.label}</strong>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        item.status === "CONFIGURED"
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {item.status === "CONFIGURED" ? "Configured" : "Not configured"}
                    </span>
                  </div>
                  <div className="text-slate-600">{item.summary}</div>
                  <div className="text-[11px] text-slate-400 font-mono">Env: {item.requiredEnvHint}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </AdminPortalShell>
  );
}
