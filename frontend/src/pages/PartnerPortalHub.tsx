import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { App as AntdApp } from "antd";
import {
  Briefcase,
  CalendarClock,
  CheckCircle2,
  Lock,
  Package,
  ShieldCheck,
  Tag,
  Upload,
} from "lucide-react";
import PageMetadata from "../components/PageMetadata";
import { useAuth } from "../Context/AuthContext";
import {
  fetchMyPartnerApplications,
  fetchPartnerWorkspace,
  fetchPublishedCommercialOffers,
  savePartnerAvailability,
  submitPartnerApplication,
  submitPartnerSampleRequest,
  updatePartnerAssignment,
} from "../lib/partnerOperationsApi";
import {
  COMMERCIAL_TYPE_LABELS,
  PARTNER_STATUS_LABELS,
  PARTNER_TYPE_LABELS,
  type PartnerApplicationRecord,
  type PartnerApplicationType,
  type PartnerAssignmentRecord,
  type PartnerAvailabilityRecord,
  type PartnerSampleRequestRecord,
  type PublicCommercialOfferRecord,
} from "../../../shared/partnerPortalHelpers";
import { formatMinorMoney, majorToMinor } from "../../../shared/customerCareProjectsHelpers";

export default function PartnerPortalHub() {
  const { message } = AntdApp.useApp();
  const { user, isLoggedIn } = useAuth();
  const [tab, setTab] = useState<"apply" | "workspace" | "offers">("apply");
  const [applications, setApplications] = useState<PartnerApplicationRecord[]>([]);
  const [approved, setApproved] = useState(false);
  const [storageConfigured, setStorageConfigured] = useState(true);
  const [assignments, setAssignments] = useState<PartnerAssignmentRecord[]>([]);
  const [availability, setAvailability] = useState<PartnerAvailabilityRecord[]>([]);
  const [samples, setSamples] = useState<PartnerSampleRequestRecord[]>([]);
  const [offers, setOffers] = useState<PublicCommercialOfferRecord[]>([]);
  const [loading, setLoading] = useState(true);

  // Application form
  const [appType, setAppType] = useState<PartnerApplicationType>("TRADE_ACCOUNT");
  const [companyName, setCompanyName] = useState("");
  const [regNo, setRegNo] = useState("");
  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [areasText, setAreasText] = useState("");
  const [capsText, setCapsText] = useState("");
  const [notes, setNotes] = useState("");
  const [docs, setDocs] = useState<Array<{ label: string; fileName: string; mimeType: string; sizeBytes: number }>>([]);
  const [submitting, setSubmitting] = useState(false);

  // Availability form
  const [availDate, setAvailDate] = useState("");
  const [availWindow, setAvailWindow] = useState("09:00–13:00");
  const [availRegion, setAvailRegion] = useState("");

  // Sample form
  const [smpProduct, setSmpProduct] = useState("");
  const [smpQty, setSmpQty] = useState("1");
  const [smpAddress, setSmpAddress] = useState("");
  const [smpPurpose, setSmpPurpose] = useState("");

  // Assignment quote inputs
  const [quoteDrafts, setQuoteDrafts] = useState<Record<number, { amount: string; note: string; update: string }>>({});

  useEffect(() => {
    if (user) {
      setContactName((p) => p || user.name || "");
      setContactEmail((p) => p || user.email || "");
      setContactPhone((p) => p || user.phone || "");
    }
  }, [user]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const pub = await fetchPublishedCommercialOffers();
      setOffers(pub);
      if (isLoggedIn) {
        const [appRes, ws] = await Promise.all([
          fetchMyPartnerApplications(),
          fetchPartnerWorkspace(),
        ]);
        setApplications(appRes.applications);
        setStorageConfigured(appRes.privateStorage.configured);
        setApproved(ws.approved);
        setAssignments(ws.assignments);
        setAvailability(ws.availability);
        setSamples(ws.sampleRequests);
      }
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Could not load partner portal.");
    } finally {
      setLoading(false);
    }
  }, [isLoggedIn, message]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleDocPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).slice(0, 4);
    if (!files.length) return;
    setDocs((prev) =>
      [
        ...prev,
        ...files.map((f) => ({
          label: f.name.replace(/\.[^.]+$/, ""),
          fileName: f.name,
          mimeType: f.type || "application/pdf",
          sizeBytes: f.size,
        })),
      ].slice(0, 10)
    );
    e.target.value = "";
  };

  const handleSubmitApp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isLoggedIn) {
      message.info("Please sign in to submit a partner application.");
      return;
    }
    setSubmitting(true);
    try {
      const created = await submitPartnerApplication({
        applicationType: appType,
        companyName,
        registrationNumber: regNo,
        contactName,
        contactEmail,
        contactPhone,
        serviceAreas: areasText.split(",").map((s) => s.trim()).filter(Boolean),
        capabilities: capsText.split(",").map((s) => s.trim()).filter(Boolean),
        notes,
        documents: docs,
        submitNow: true,
      });
      setCompanyName("");
      setRegNo("");
      setAreasText("");
      setCapsText("");
      setNotes("");
      setDocs([]);
      message.success(`Application ${created.applicationRef} submitted for staff review.`);
      await load();
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Could not submit application.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveAvail = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await savePartnerAvailability({
        dateIso: availDate,
        timeWindow: availWindow,
        region: availRegion,
        isAvailable: true,
      });
      setAvailDate("");
      setAvailRegion("");
      message.success("Availability saved.");
      await load();
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Could not save availability.");
    }
  };

  const handleSampleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await submitPartnerSampleRequest({
        productRef: smpProduct,
        quantity: Number(smpQty || 1),
        deliveryAddress: smpAddress,
        purpose: smpPurpose,
      });
      setSmpProduct("");
      setSmpAddress("");
      setSmpPurpose("");
      message.success("Sample request submitted.");
      await load();
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Could not submit sample request.");
    }
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900 py-8 sm:py-10">
      <PageMetadata
        title="Partner Portal & Offers | Perry Matilda"
        description="Apply as a trade, supplier, or service partner, access your approved partner workspace, and browse approved commercial offers."
      />

      <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 m-0">
              Partner portal
            </h1>
            <p className="text-sm text-slate-600 mt-1 mb-0 max-w-2xl">
              Apply for a trade account, supplier qualification, or installation partnership. Partner pricing and assigned work unlock strictly after staff approval.
            </p>
          </div>
          <Link
            to="/services"
            className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-800 no-underline"
          >
            Service Centre
          </Link>
        </div>

        <div role="tablist" aria-label="Partner portal sections" className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
          {(
            [
              ["apply", "Applications", ShieldCheck],
              ["workspace", approved ? `Workspace (${assignments.length})` : "Workspace (Locked)", approved ? Briefcase : Lock],
              ["offers", `Published offers (${offers.length})`, Tag],
            ] as const
          ).map(([key, label, Icon]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              onClick={() => setTab(key)}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold border cursor-pointer ${
                tab === key
                  ? "bg-[#0e4b5d] text-white border-[#0e4b5d]"
                  : "bg-white text-slate-700 border-slate-200"
              }`}
            >
              <Icon className="w-4 h-4" aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {loading ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-sm text-slate-500">Loading...</div>
        ) : tab === "apply" ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <form onSubmit={(e) => void handleSubmitApp(e)} className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
              <h2 className="text-base font-bold m-0">Submit partner application</h2>
              {!isLoggedIn && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                  Please <Link to="/profile-login?next=/partners" className="font-bold underline">sign in</Link> to apply and track your review status.
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {(Object.keys(PARTNER_TYPE_LABELS) as PartnerApplicationType[]).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setAppType(k)}
                    className={`p-2.5 rounded-xl text-xs font-bold border cursor-pointer ${
                      appType === k
                        ? "bg-[#0e4b5d]/5 border-[#0e4b5d] text-[#0c3c4b]"
                        : "bg-white border-slate-200 text-slate-700"
                    }`}
                  >
                    {PARTNER_TYPE_LABELS[k]}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input required value={companyName} onChange={(e) => setCompanyName(e.target.value)} placeholder="Company / business name" className="px-3 py-2 rounded-xl border border-slate-300 text-sm" />
                <input value={regNo} onChange={(e) => setRegNo(e.target.value)} placeholder="Business reg. number (optional)" className="px-3 py-2 rounded-xl border border-slate-300 text-sm" />
                <input required value={contactName} onChange={(e) => setContactName(e.target.value)} placeholder="Primary contact name" className="px-3 py-2 rounded-xl border border-slate-300 text-sm" />
                <input required type="email" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} placeholder="Contact email" className="px-3 py-2 rounded-xl border border-slate-300 text-sm" />
                <input required value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} placeholder="Contact phone" className="px-3 py-2 rounded-xl border border-slate-300 text-sm sm:col-span-2" />
              </div>
              <input value={areasText} onChange={(e) => setAreasText(e.target.value)} placeholder="Service areas (comma-separated, e.g. Colombo, Kandy)" className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
              <input value={capsText} onChange={(e) => setCapsText(e.target.value)} placeholder="Capabilities (comma-separated, e.g. Joinery, Installation)" className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
              <textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Relevant experience or notes" className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />

              <div className="p-3.5 rounded-xl border border-dashed border-slate-300 space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-bold text-slate-800">
                    <Upload className="w-3.5 h-3.5 text-[#0e4b5d]" aria-hidden="true" />
                    <span>Required document metadata</span>
                  </span>
                  <label className="px-3 py-1 rounded-lg bg-slate-100 font-bold cursor-pointer">
                    Add files
                    <input type="file" multiple className="hidden" onChange={handleDocPick} />
                  </label>
                </div>
                {!storageConfigured && (
                  <p className="text-[11px] text-amber-800 m-0">
                    Private file storage is not connected yet. File names are recorded for staff review only.
                  </p>
                )}
                {docs.length > 0 && (
                  <ul className="m-0 pl-4 text-xs text-slate-600">
                    {docs.map((d, i) => <li key={i}>{d.fileName}</li>)}
                  </ul>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting || !isLoggedIn}
                className="px-5 py-2.5 rounded-xl bg-[#0e4b5d] hover:bg-[#09323e] disabled:opacity-50 text-white text-sm font-bold border-0 cursor-pointer"
              >
                {submitting ? "Submitting..." : "Submit for staff review"}
              </button>
            </form>

            <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
              <h2 className="text-base font-bold m-0">Your application status</h2>
              {applications.length === 0 ? (
                <p className="text-sm text-slate-500 m-0">No partner applications submitted yet.</p>
              ) : (
                <div className="space-y-3">
                  {applications.map((a) => (
                    <div key={a.id} className="p-4 rounded-xl border border-slate-200 text-xs space-y-1.5">
                      <div className="flex flex-wrap justify-between gap-2">
                        <span className="font-mono font-bold text-[#0e4b5d]">{a.applicationRef}</span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                            a.status === "APPROVED"
                              ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                              : a.status === "DECLINED"
                                ? "bg-rose-50 text-rose-800 border-rose-200"
                                : "bg-amber-50 text-amber-800 border-amber-200"
                          }`}
                        >
                          {PARTNER_STATUS_LABELS[a.status]}
                        </span>
                      </div>
                      <div className="font-bold text-slate-900">{PARTNER_TYPE_LABELS[a.applicationType]} — {a.companyName}</div>
                      {a.reviewReason && (
                        <div className="p-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-700">
                          <strong>Staff review note:</strong> {a.reviewReason}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        ) : tab === "workspace" ? (
          !approved ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-2">
              <Lock className="w-8 h-8 text-slate-400 mx-auto" aria-hidden="true" />
              <h2 className="text-base font-bold text-slate-900 m-0">Partner workspace is locked</h2>
              <p className="text-sm text-slate-600 m-0 max-w-md mx-auto">
                Assigned work, schedules, sample orders, and partner pricing are available only after staff approves your application.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
                <h2 className="text-base font-bold m-0">Assigned work &amp; quote responses</h2>
                {assignments.length === 0 ? (
                  <p className="text-sm text-slate-500 m-0">No work or quote requests assigned yet.</p>
                ) : (
                  <div className="space-y-4">
                    {assignments.map((asn) => {
                      const draft = quoteDrafts[asn.id] || {
                        amount: asn.quoteAmountMinor !== null ? String(asn.quoteAmountMinor / 100) : "",
                        note: asn.quoteNotes,
                        update: asn.customerSafeUpdate,
                      };
                      return (
                        <div key={asn.id} className="p-4 rounded-xl border border-slate-200 space-y-2.5 text-xs">
                          <div className="flex flex-wrap justify-between gap-2">
                            <span className="font-mono font-bold text-[#0e4b5d]">{asn.assignmentRef}</span>
                            <span className="px-2 py-0.5 rounded-full bg-slate-100 font-bold">{asn.status}</span>
                          </div>
                          <div className="text-sm font-bold text-slate-900">{asn.title}</div>
                          <div className="text-slate-600">{asn.scopeSummary}</div>
                          <div className="text-slate-500">
                            Kind: {asn.assignmentKind}
                            {asn.poNumber ? ` · PO: ${asn.poNumber}` : ""}
                            {asn.scheduledDate ? ` · Scheduled: ${asn.scheduledDate}` : ""}
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-slate-100">
                            <input
                              type="number"
                              step="0.01"
                              placeholder={`Quote (${asn.currency})`}
                              value={draft.amount}
                              onChange={(e) => setQuoteDrafts((p) => ({ ...p, [asn.id]: { ...draft, amount: e.target.value } }))}
                              className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs"
                            />
                            <input
                              placeholder="Customer-safe update"
                              value={draft.update}
                              onChange={(e) => setQuoteDrafts((p) => ({ ...p, [asn.id]: { ...draft, update: e.target.value } }))}
                              className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                void updatePartnerAssignment(asn.assignmentRef, {
                                  status: draft.amount ? "QUOTED" : "IN_PROGRESS",
                                  quoteAmountMinor: draft.amount ? majorToMinor(Number(draft.amount), asn.currency) : undefined,
                                  customerSafeUpdate: draft.update,
                                })
                                  .then(() => {
                                    message.success("Assignment updated.");
                                    return load();
                                  })
                                  .catch((err) => message.error(err instanceof Error ? err.message : "Failed."));
                              }}
                              className="px-3 py-1.5 rounded-lg bg-[#0e4b5d] text-white font-bold border-0 cursor-pointer"
                            >
                              Send response
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <form onSubmit={(e) => void handleSaveAvail(e)} className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
                  <div className="flex items-center gap-2">
                    <CalendarClock className="w-4 h-4 text-[#0e4b5d]" aria-hidden="true" />
                    <h2 className="text-sm font-bold m-0">Your availability</h2>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input required type="date" value={availDate} onChange={(e) => setAvailDate(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 text-xs" />
                    <input required value={availWindow} onChange={(e) => setAvailWindow(e.target.value)} placeholder="09:00–13:00" className="px-3 py-2 rounded-lg border border-slate-300 text-xs" />
                    <input value={availRegion} onChange={(e) => setAvailRegion(e.target.value)} placeholder="Region" className="px-3 py-2 rounded-lg border border-slate-300 text-xs" />
                  </div>
                  <button type="submit" className="px-4 py-2 rounded-lg bg-[#0e4b5d] text-white text-xs font-bold border-0 cursor-pointer">
                    Save availability
                  </button>
                  {availability.length > 0 && (
                    <div className="pt-2 space-y-1 text-xs text-slate-600">
                      {availability.map((av) => (
                        <div key={av.id}>{av.dateIso} · {av.timeWindow}{av.region ? ` · ${av.region}` : ""}</div>
                      ))}
                    </div>
                  )}
                </form>

                <form onSubmit={(e) => void handleSampleSubmit(e)} className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
                  <div className="flex items-center gap-2">
                    <Package className="w-4 h-4 text-[#0e4b5d]" aria-hidden="true" />
                    <h2 className="text-sm font-bold m-0">Request samples</h2>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input required value={smpProduct} onChange={(e) => setSmpProduct(e.target.value)} placeholder="Product / SKU" className="px-3 py-2 rounded-lg border border-slate-300 text-xs" />
                    <input required type="number" min="1" value={smpQty} onChange={(e) => setSmpQty(e.target.value)} placeholder="Quantity" className="px-3 py-2 rounded-lg border border-slate-300 text-xs" />
                  </div>
                  <input required value={smpAddress} onChange={(e) => setSmpAddress(e.target.value)} placeholder="Delivery address" className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs" />
                  <input required value={smpPurpose} onChange={(e) => setSmpPurpose(e.target.value)} placeholder="Purpose (e.g. client presentation)" className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs" />
                  <button type="submit" className="px-4 py-2 rounded-lg bg-[#0e4b5d] text-white text-xs font-bold border-0 cursor-pointer">
                    Request sample
                  </button>
                  {samples.length > 0 && (
                    <div className="pt-2 space-y-1 text-xs text-slate-600">
                      {samples.map((s) => (
                        <div key={s.id}><strong className="font-mono">{s.sampleRef}</strong>: {s.productRef} x{s.quantity} ({s.status})</div>
                      ))}
                    </div>
                  )}
                </form>
              </div>
            </div>
          )
        ) : (
          <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <h2 className="text-base font-bold m-0">Approved &amp; published offers</h2>
            <p className="text-xs text-slate-500 m-0">
              Only staff-approved offers within their active date window appear here. Sponsored collections are clearly labeled.
            </p>
            {offers.length === 0 ? (
              <p className="text-sm text-slate-500 m-0 py-6 text-center">No published commercial offers right now.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {offers.map((o) => (
                  <article key={o.id} className="p-4 rounded-xl border border-slate-200 space-y-2 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono font-bold text-[#0e4b5d]">{o.offerRef}</span>
                      {o.isSponsored && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-bold">
                          {o.sponsorshipDisclosure || "Sponsored"}
                        </span>
                      )}
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 m-0">{o.title}</h3>
                    <div className="text-slate-600">{o.publicSummary}</div>
                    <div className="text-[11px] text-slate-500 flex flex-wrap gap-3">
                      <span>{COMMERCIAL_TYPE_LABELS[o.itemType]}</span>
                      <span>Supplier: {o.supplierName}</span>
                      {o.priceMinor !== null && (
                        <span className="inline-flex items-center gap-1 font-bold text-emerald-800">
                          <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                          {formatMinorMoney(o.priceMinor, o.currency)}
                        </span>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
