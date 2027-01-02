import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Eye, Lock, Unlock } from "lucide-react";
import AdminPortalShell from "../components/AdminPortalShell";
import { CommercialStatusBadge } from "../components/advice/WorkflowBadges";
import {
  adminAddMilestone,
  adminIssueSourcingQuote,
  adminMarkSourcingRequestViewed,
  adminProposeSubstitution,
  adminReviewCommercialOffer,
  adminUpdateAdviceStatus,
  fetchAdminAdviceSourcingOverview,
  type AdminAdviceSourcingOverview,
} from "../lib/adviceSourcingApi";
import {
  isSafeReferenceUrl,
  type SourcingRequestRecord,
  type SupplierMilestoneCode,
} from "../../../shared/adviceSourcingHelpers";

export default function AdminAdviceSourcing() {
  const [data, setData] = useState<AdminAdviceSourcingOverview | null>(null);
  const [tab, setTab] = useState<"commercial" | "sourcing" | "advice" | "milestones" | "audit">("commercial");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [inspectedRfq, setInspectedRfq] = useState<SourcingRequestRecord | null>(null);

  // Commercial review notes
  const [reviewNotes, setReviewNotes] = useState<Record<number, string>>({});

  // Quote issuer state
  const [quoteTarget, setQuoteTarget] = useState("");
  const [quoteSource, setQuoteSource] = useState("Direct factory quote");
  const [quoteLead, setQuoteLead] = useState("3–4 weeks from PO");
  const [quoteExpiry, setQuoteExpiry] = useState(() =>
    new Date(Date.now() + 14 * 86400_000).toISOString().slice(0, 10)
  );
  const [quotePrice, setQuotePrice] = useState("1250");
  const [quoteDesc, setQuoteDesc] = useState("Quoted line item");

  // Substitution proposal state
  const [subTarget, setSubTarget] = useState("");
  const [origSku, setOrigSku] = useState("");
  const [altSku, setAltSku] = useState("");
  const [subReason, setSubReason] = useState("");

  // Milestone state
  const [msPo, setMsPo] = useState("PO-2026-001");
  const [msSupplier, setMsSupplier] = useState("");
  const [msCode, setMsCode] = useState<SupplierMilestoneCode>("PRODUCTION_STARTED");
  const [msStatus, setMsStatus] = useState<"PENDING" | "IN_PROGRESS" | "COMPLETED" | "DELAYED">("IN_PROGRESS");
  const [msExpected, setMsExpected] = useState("");

  const reload = useCallback(async () => {
    try {
      const ov = await fetchAdminAdviceSourcingOverview();
      setData(ov);
      if (ov.sourcingRequests.length > 0) {
        const firstRef = ov.sourcingRequests[0].referenceCode;
        setQuoteTarget((prev) => prev || firstRef);
        setSubTarget((prev) => prev || firstRef);
      }
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load workspace.");
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const handleReviewOffer = async (id: number, decision: "APPROVED_PUBLISHED" | "REJECTED") => {
    const note = (reviewNotes[id] || "").trim() || `${decision} via commercial review`;
    setBusy(true);
    try {
      await adminReviewCommercialOffer(id, decision, note);
      setNotice(`Offer updated to ${decision}.`);
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Review failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleInspectSourcingRequest = async (refCode: string) => {
    setBusy(true);
    setError("");
    try {
      const res = await adminMarkSourcingRequestViewed(refCode);
      setInspectedRfq(res.request);
      setQuoteTarget(res.request.referenceCode);
      setSubTarget(res.request.referenceCode);
      setNotice(
        res.newlyLocked
          ? `Viewed ${res.request.referenceCode} — supplier editing is now permanently locked.`
          : `Inspecting ${res.request.referenceCode} (supplier editing locked).`
      );
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not inspect sourcing request.");
    } finally {
      setBusy(false);
    }
  };

  const handleIssueQuote = async (e: FormEvent) => {
    e.preventDefault();
    if (!quoteTarget) return;
    setBusy(true);
    try {
      await adminIssueSourcingQuote(quoteTarget, {
        currency: "USD",
        taxRatePercent: 0,
        sourceLabel: quoteSource,
        leadTimeSummary: quoteLead,
        expiresAt: quoteExpiry,
        lineItems: [{ description: quoteDesc, quantity: 1, unit: "lot", unitPrice: Number(quotePrice) || 0 }],
      });
      setNotice(`Issued new quote version for ${quoteTarget}.`);
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Quote issuance failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleProposeSub = async (e: FormEvent) => {
    e.preventDefault();
    if (!subTarget) return;
    setBusy(true);
    try {
      await adminProposeSubstitution(subTarget, {
        originalSku: origSku,
        originalName: `Original ${origSku}`,
        originalAvailability: "Backordered",
        alternativeSku: altSku,
        alternativeName: `Alternative ${altSku}`,
        alternativeAvailability: "Available to confirm",
        sourceLabel: "Sourcing desk review",
        quoteExpiresAt: quoteExpiry,
        reason: subReason,
      });
      setNotice(`Substitution proposed for ${subTarget}. Waiting for authorized customer approval.`);
      setOrigSku("");
      setAltSku("");
      setSubReason("");
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not propose substitution.");
    } finally {
      setBusy(false);
    }
  };

  const handleAddMilestone = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await adminAddMilestone({
        poNumber: msPo,
        supplierName: msSupplier,
        milestoneCode: msCode,
        status: msStatus,
        expectedDate: msExpected,
      });
      setNotice(`Milestone recorded for ${msPo}.`);
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save milestone.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AdminPortalShell
      sectionTitle="Advice, Sourcing & Commercial Review"
      stats={[
        { label: "Advice", value: data?.counts.adviceRequests ?? 0 },
        { label: "Sourcing", value: data?.counts.sourcingRequests ?? 0 },
        { label: "Sub. Pending", value: data?.counts.pendingSubstitutions ?? 0, tone: "navy" },
        { label: "Commercial Queue", value: data?.counts.pendingCommercialReviews ?? 0, tone: "red" },
      ]}
    >
      <div className="space-y-5">
        {notice && <div role="status" className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold">{notice}</div>}
        {error && <div role="alert" className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">{error}</div>}

        <div className="flex flex-wrap gap-2">
          {(["commercial", "sourcing", "advice", "milestones", "audit"] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer capitalize ${
                tab === k ? "bg-[#0e4b5d] text-white border-[#0e4b5d]" : "bg-white text-slate-700 border-slate-200"
              }`}
            >
              {k === "commercial" ? "Commercial review" : k}
            </button>
          ))}
        </div>

        {tab === "commercial" && (
          <div className="space-y-3">
            {(data?.commercialOffers || []).length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-6 text-xs text-slate-500">No offers in review queue.</div>
            ) : (
              data?.commercialOffers.map((o) => (
                <div key={o.id} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2.5 text-xs">
                  <div className="flex flex-wrap justify-between gap-2">
                    <div>
                      <span className="font-mono font-bold text-[#0e4b5d] mr-2">{o.offerRef}</span>
                      <span className="font-bold text-slate-900">{o.title}</span>
                    </div>
                    <CommercialStatusBadge status={o.reviewStatus} />
                  </div>
                  <div className="text-slate-600">{o.summary}</div>
                  <div className="text-slate-500">Supplier: {o.supplierName} · Type: {o.offerType} · Source: {o.sourceLabel}</div>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <input
                      type="text"
                      value={reviewNotes[o.id] || ""}
                      onChange={(e) => setReviewNotes((p) => ({ ...p, [o.id]: e.target.value }))}
                      placeholder="Review note (required for audit)"
                      className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg border border-slate-300 text-xs"
                    />
                    <button type="button" disabled={busy} onClick={() => handleReviewOffer(o.id, "APPROVED_PUBLISHED")} className="px-3 py-1.5 rounded-lg bg-[#00A88F] text-white font-bold cursor-pointer">
                      Approve & publish
                    </button>
                    <button type="button" disabled={busy} onClick={() => handleReviewOffer(o.id, "REJECTED")} className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-bold cursor-pointer">
                      Reject
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {tab === "sourcing" && (
          <div className="space-y-5">
            {/* Incoming Supplier RFQs & Quotations with View-Lock Enforcement */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 m-0">
                    Supplier RFQs &amp; Quotations ({data?.sourcingRequests.length ?? 0})
                  </h3>
                  <p className="text-xs text-slate-500 m-0">
                    Opening an RFQ stamps an authorized view record and permanently locks supplier editing.
                  </p>
                </div>
              </div>

              {(data?.sourcingRequests || []).length === 0 ? (
                <p className="text-xs text-slate-500 m-0">No supplier RFQs submitted yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {data?.sourcingRequests.map((req) => {
                    const locked = Boolean(req.adminViewedAt || req.editLocked);
                    return (
                      <div
                        key={req.id}
                        className="p-3.5 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs"
                      >
                        <div className="space-y-0.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono font-bold text-[#0e4b5d]">{req.referenceCode}</span>
                            <span className="font-bold text-slate-900">{req.title}</span>
                            <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-semibold text-[10px]">
                              {req.status}
                            </span>
                            {locked ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-50 text-rose-800 border border-rose-200 text-[10px] font-bold">
                                <Lock className="w-3 h-3" aria-hidden="true" />
                                Viewed &amp; Locked
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold">
                                <Unlock className="w-3 h-3" aria-hidden="true" />
                                Unviewed (Supplier Editable)
                              </span>
                            )}
                          </div>
                          <div className="text-slate-500">
                            {req.contactName} ({req.contactEmail}) · {(req.linkedProducts || []).length} products ·{" "}
                            {(req.requestedServices || []).length} services · {(req.customRequirements || []).length} custom
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleInspectSourcingRequest(req.referenceCode)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0e4b5d] hover:bg-[#09323e] text-white font-bold border-0 cursor-pointer shrink-0"
                        >
                          <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                          {locked ? "Inspect RFQ" : "View & Lock Editing"}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Inspected RFQ Detail Panel with All Linked Images */}
            {inspectedRfq && (
              <div className="bg-white rounded-2xl border-2 border-[#0e4b5d]/30 p-5 space-y-4 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-[#0e4b5d]">{inspectedRfq.referenceCode}</span>
                      <span className="text-sm font-bold text-slate-900">{inspectedRfq.title}</span>
                    </div>
                    <div className="text-slate-500 mt-0.5">
                      Locked by {inspectedRfq.adminViewedByEmail || "authorized admin"} at{" "}
                      {inspectedRfq.adminViewedAt
                        ? new Date(inspectedRfq.adminViewedAt).toLocaleString()
                        : "now"}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setInspectedRfq(null)}
                    className="px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 font-bold border-0 cursor-pointer"
                  >
                    Close
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {(inspectedRfq.linkedProducts || []).map((p, idx) => (
                    <div key={`ap-${idx}`} className="flex items-center gap-2.5 p-2.5 rounded-xl border border-slate-200 bg-slate-50">
                      {p.image && isSafeReferenceUrl(p.image) && (
                        <img src={p.image} alt={p.name} className="w-12 h-12 rounded-lg object-cover shrink-0 border border-slate-200" />
                      )}
                      <div className="min-w-0">
                        <div className="text-[10px] font-bold uppercase text-emerald-700">Linked Product</div>
                        <div className="font-bold text-slate-900 truncate">{p.name}</div>
                        <div className="text-slate-500">Qty {p.quantity} · {p.sku}</div>
                      </div>
                    </div>
                  ))}
                  {(inspectedRfq.requestedServices || []).map((s, idx) => (
                    <div key={`as-${idx}`} className="flex items-center gap-2.5 p-2.5 rounded-xl border border-slate-200 bg-slate-50">
                      {s.image && isSafeReferenceUrl(s.image) && (
                        <img src={s.image} alt={s.title} className="w-12 h-12 rounded-lg object-cover shrink-0 border border-slate-200" />
                      )}
                      <div className="min-w-0">
                        <div className="text-[10px] font-bold uppercase text-sky-700">Requested Service</div>
                        <div className="font-bold text-slate-900 truncate">{s.title}</div>
                        <div className="text-slate-500">Units {s.quantity}{s.preferredDate ? ` · ${s.preferredDate}` : ""}</div>
                      </div>
                    </div>
                  ))}
                  {(inspectedRfq.customRequirements || []).map((c, idx) => (
                    <div key={`ac-${idx}`} className="flex items-center gap-2.5 p-2.5 rounded-xl border border-slate-200 bg-slate-50">
                      {c.imageUrl && isSafeReferenceUrl(c.imageUrl) && (
                        <img src={c.imageUrl} alt={c.title} className="w-12 h-12 rounded-lg object-cover shrink-0 border border-slate-200" />
                      )}
                      <div className="min-w-0">
                        <div className="text-[10px] font-bold uppercase text-amber-700">Custom Requirement</div>
                        <div className="font-bold text-slate-900 truncate">{c.title}</div>
                        <div className="text-slate-500">{c.quantity} {c.unit}{c.specification ? ` · ${c.specification}` : ""}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <form onSubmit={handleIssueQuote} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 text-xs">
                <h3 className="text-sm font-bold text-slate-900 m-0">Issue versioned quote</h3>
                <input required type="text" value={quoteTarget} onChange={(e) => setQuoteTarget(e.target.value)} placeholder="Sourcing ref (SRC-...)" className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono" />
                <input required type="text" value={quoteDesc} onChange={(e) => setQuoteDesc(e.target.value)} placeholder="Line description" className="w-full px-3 py-2 rounded-xl border border-slate-300" />
                <div className="grid grid-cols-2 gap-2">
                  <input required type="number" value={quotePrice} onChange={(e) => setQuotePrice(e.target.value)} placeholder="Amount (USD)" className="px-3 py-2 rounded-xl border border-slate-300" />
                  <input required type="date" value={quoteExpiry} onChange={(e) => setQuoteExpiry(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300" />
                </div>
                <input required type="text" value={quoteSource} onChange={(e) => setQuoteSource(e.target.value)} placeholder="Source" className="w-full px-3 py-2 rounded-xl border border-slate-300" />
                <input required type="text" value={quoteLead} onChange={(e) => setQuoteLead(e.target.value)} placeholder="Lead time summary" className="w-full px-3 py-2 rounded-xl border border-slate-300" />
                <button type="submit" disabled={busy} className="px-4 py-2 rounded-xl bg-[#0e4b5d] text-white font-bold cursor-pointer">Issue quote</button>
              </form>

              <form onSubmit={handleProposeSub} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 text-xs">
                <h3 className="text-sm font-bold text-slate-900 m-0">Propose SKU substitution</h3>
                <input required type="text" value={subTarget} onChange={(e) => setSubTarget(e.target.value)} placeholder="Sourcing ref (SRC-...)" className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono" />
                <div className="grid grid-cols-2 gap-2">
                  <input required type="text" value={origSku} onChange={(e) => setOrigSku(e.target.value)} placeholder="Original SKU" className="px-3 py-2 rounded-xl border border-slate-300 font-mono" />
                  <input required type="text" value={altSku} onChange={(e) => setAltSku(e.target.value)} placeholder="Alternative SKU" className="px-3 py-2 rounded-xl border border-slate-300 font-mono" />
                </div>
                <input required type="text" value={subReason} onChange={(e) => setSubReason(e.target.value)} placeholder="Reason for proposed substitute" className="w-full px-3 py-2 rounded-xl border border-slate-300" />
                <button type="submit" disabled={busy} className="px-4 py-2 rounded-xl bg-[#0e4b5d] text-white font-bold cursor-pointer">Send for customer approval</button>
              </form>
            </div>
          </div>
        )}

        {tab === "advice" && (
          <div className="space-y-2.5">
            {(data?.adviceRequests || []).map((a) => (
              <div key={a.id} className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap justify-between items-center gap-3 text-xs">
                <div>
                  <div className="font-bold text-slate-900">{a.referenceCode} — {a.title}</div>
                  <div className="text-slate-500">{a.workflowType} · {a.status} · {a.contactEmail}</div>
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => adminUpdateAdviceStatus(a.id, "PROPOSAL_READY", "Advisor proposal sent").then(reload)} className="px-3 py-1.5 rounded-lg bg-[#0e4b5d] text-white font-semibold cursor-pointer">Mark proposal ready</button>
                  <button type="button" onClick={() => adminUpdateAdviceStatus(a.id, "COMPLETED", "Completed").then(reload)} className="px-3 py-1.5 rounded-lg bg-[#00A88F] text-white font-semibold cursor-pointer">Complete</button>
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === "milestones" && (
          <form onSubmit={handleAddMilestone} className="max-w-xl bg-white rounded-2xl border border-slate-200 p-5 space-y-3 text-xs">
            <h3 className="text-sm font-bold text-slate-900 m-0">Record supplier production milestone</h3>
            <div className="grid grid-cols-2 gap-2">
              <input required type="text" value={msPo} onChange={(e) => setMsPo(e.target.value)} placeholder="PO Number" className="px-3 py-2 rounded-xl border border-slate-300 font-mono" />
              <input required type="text" value={msSupplier} onChange={(e) => setMsSupplier(e.target.value)} placeholder="Supplier name" className="px-3 py-2 rounded-xl border border-slate-300" />
              <select value={msCode} onChange={(e) => setMsCode(e.target.value as SupplierMilestoneCode)} className="px-3 py-2 rounded-xl border border-slate-300 bg-white">
                <option value="PO_ISSUED">PO issued</option>
                <option value="SUPPLIER_CONFIRMED">Supplier confirmed</option>
                <option value="PRODUCTION_STARTED">Production started</option>
                <option value="QC_INSPECTION">QC inspection</option>
                <option value="READY_TO_SHIP">Ready to ship</option>
                <option value="IN_TRANSIT">In transit</option>
                <option value="DELIVERED">Delivered</option>
              </select>
              <select value={msStatus} onChange={(e) => setMsStatus(e.target.value as typeof msStatus)} className="px-3 py-2 rounded-xl border border-slate-300 bg-white">
                <option value="PENDING">Pending</option>
                <option value="IN_PROGRESS">In progress</option>
                <option value="COMPLETED">Completed</option>
                <option value="DELAYED">Delayed</option>
              </select>
            </div>
            <input type="date" value={msExpected} onChange={(e) => setMsExpected(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            <button type="submit" disabled={busy} className="px-4 py-2 rounded-xl bg-[#0e4b5d] text-white font-bold cursor-pointer">Save milestone</button>
          </form>
        )}

        {tab === "audit" && (
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2 text-xs">
            <h3 className="text-sm font-bold text-slate-900 m-0">Approval & review audit log</h3>
            {(data?.auditEvents || []).map((ev) => (
              <div key={ev.id} className="py-2 border-b border-slate-100 flex flex-wrap justify-between gap-2">
                <div>
                  <span className="font-mono font-bold text-[#0e4b5d] mr-2">{ev.action}</span>
                  <span className="text-slate-700">{ev.summary}</span>
                </div>
                <div className="text-slate-400">{ev.actorEmail || "guest"} · {new Date(ev.createdAt).toLocaleString()}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AdminPortalShell>
  );
}
