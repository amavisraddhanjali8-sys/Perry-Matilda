import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { App as AntdApp } from "antd";
import {
  AlertCircle,
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  FileWarning,
  Info,
  Package,
  PhoneCall,
  RefreshCcw,
  ShieldCheck,
  Upload,
} from "lucide-react";
import PageMetadata from "../components/PageMetadata";
import { useAuth } from "../Context/AuthContext";
import {
  fetchMyCallbacks,
  fetchMySelfServiceCases,
  fetchSelfServicePolicy,
  makeIdempotencyKey,
  submitCallbackRequest,
  submitSelfServiceCase,
  type SelfServicePolicyPayload,
} from "../lib/careProjectsApi";
import {
  formatMinorMoney,
  majorToMinor,
  REFUND_STATE_LABELS,
  SELF_SERVICE_CASE_LABELS,
  type ContactChannel,
  type CustomerCallbackRecord,
  type CustomerCareCaseRecord,
  type RefundLifecycleStatus,
  type SelfServiceCaseType,
} from "../../../shared/customerCareProjectsHelpers";

const REFUND_STAGES: RefundLifecycleStatus[] = [
  "REQUESTED",
  "APPROVED",
  "GATEWAY_PROCESSED",
  "RECEIVED",
];

function CaseStatusBadge({ status }: { status: string }) {
  const tone =
    status === "APPROVED" || status === "RESOLVED"
      ? "bg-emerald-50 text-emerald-800 border-emerald-200"
      : status === "REJECTED"
        ? "bg-rose-50 text-rose-800 border-rose-200"
        : status === "AWAITING_INFO"
          ? "bg-amber-50 text-amber-800 border-amber-200"
          : "bg-slate-100 text-slate-800 border-slate-200";
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${tone}`}>
      {status.replace(/_/g, " ")}
    </span>
  );
}

function RefundProgress({ caseItem }: { caseItem: CustomerCareCaseRecord }) {
  if (!caseItem.requestRefund && caseItem.refundStatus === "NONE") return null;
  if (caseItem.refundStatus === "REJECTED") {
    return (
      <div className="mt-2 p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
        Refund status: <strong>Declined by staff</strong>
      </div>
    );
  }
  const activeIdx = REFUND_STAGES.indexOf(caseItem.refundStatus);
  return (
    <div className="mt-3 p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-bold text-slate-800">
          Refund status: {REFUND_STATE_LABELS[caseItem.refundStatus]}
        </span>
        <span className="text-slate-600">
          Requested: {formatMinorMoney(caseItem.refundRequestedMinor, caseItem.currency)}
          {caseItem.refundApprovedMinor > 0 && (
            <> · Approved: {formatMinorMoney(caseItem.refundApprovedMinor, caseItem.currency)}</>
          )}
        </span>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
        {REFUND_STAGES.map((stage, idx) => {
          const reached = idx <= activeIdx;
          return (
            <div
              key={stage}
              className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold text-center border ${
                reached
                  ? "bg-[#0e4b5d] text-white border-[#0e4b5d]"
                  : "bg-white text-slate-500 border-slate-200"
              }`}
            >
              {REFUND_STATE_LABELS[stage]}
            </div>
          );
        })}
      </div>
      {caseItem.refundGatewayRef && (
        <div className="text-[11px] text-slate-600">Gateway ref: <span className="font-mono">{caseItem.refundGatewayRef}</span></div>
      )}
    </div>
  );
}

export default function SelfServiceHub() {
  const { message } = AntdApp.useApp();
  const { user, isLoggedIn } = useAuth();
  const [policy, setPolicy] = useState<SelfServicePolicyPayload | null>(null);
  const [cases, setCases] = useState<CustomerCareCaseRecord[]>([]);
  const [callbacks, setCallbacks] = useState<CustomerCallbackRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [activeTab, setActiveTab] = useState<"new-case" | "my-cases" | "callback">("new-case");

  // Case form state
  const [caseType, setCaseType] = useState<SelfServiceCaseType>("COMPLAINT");
  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [linkedOrderRef, setLinkedOrderRef] = useState("");
  const [linkedProductRef, setLinkedProductRef] = useState("");
  const [linkedServiceRequestRef, setLinkedServiceRequestRef] = useState("");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [requestRefund, setRequestRefund] = useState(false);
  const [refundAmountMajor, setRefundAmountMajor] = useState("");
  const [evidenceFiles, setEvidenceFiles] = useState<Array<{ fileName: string; mimeType: string; sizeBytes: number; note: string }>>([]);
  const [submittingCase, setSubmittingCase] = useState(false);
  const [createdCaseRef, setCreatedCaseRef] = useState("");

  // Callback form state
  const [cbLinkedType, setCbLinkedType] = useState<"NONE" | "ORDER" | "SERVICE_REQUEST" | "PROJECT" | "CASE">("NONE");
  const [cbLinkedRef, setCbLinkedRef] = useState("");
  const [cbPhone, setCbPhone] = useState("");
  const [cbChannel, setCbChannel] = useState<ContactChannel>("phone");
  const [cbWindow, setCbWindow] = useState("");
  const [cbTopic, setCbTopic] = useState("");
  const [cbConsent, setCbConsent] = useState(false);
  const [submittingCb, setSubmittingCb] = useState(false);
  const [cbNotice, setCbNotice] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      setContactName((prev) => prev || user.name || "");
      setContactEmail((prev) => prev || user.email || "");
      setContactPhone((prev) => prev || user.phone || "");
      setCbPhone((prev) => prev || user.phone || "");
    }
  }, [user]);

  const load = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const pol = await fetchSelfServicePolicy();
      setPolicy(pol);
      if (isLoggedIn) {
        const [caseList, cbList] = await Promise.all([
          fetchMySelfServiceCases(),
          fetchMyCallbacks(),
        ]);
        setCases(caseList);
        setCallbacks(cbList);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not load support tools.");
    } finally {
      setLoading(false);
    }
  }, [isLoggedIn]);

  useEffect(() => {
    void load();
  }, [load]);

  const selectedPolicy = useMemo(
    () => policy?.policies.find((p) => p.caseType === caseType) || null,
    [policy, caseType]
  );

  const handleEvidenceSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).slice(0, 4);
    if (!files.length) return;
    setEvidenceFiles((prev) => [
      ...prev,
      ...files.map((f) => ({
        fileName: f.name,
        mimeType: f.type || "application/octet-stream",
        sizeBytes: f.size,
        note: "",
      })),
    ].slice(0, 6));
    e.target.value = "";
  };

  const handleCaseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isLoggedIn) {
      message.info("Please sign in to submit and track a support request.");
      return;
    }
    setSubmittingCase(true);
    setCreatedCaseRef("");
    try {
      const refundMinor = requestRefund && refundAmountMajor ? majorToMinor(Number(refundAmountMajor), "LKR") : 0;
      const created = await submitSelfServiceCase(
        {
          caseType,
          contactName,
          contactEmail,
          contactPhone,
          linkedOrderRef,
          linkedProductRef,
          linkedServiceRequestRef,
          subject,
          description,
          requestRefund,
          refundRequestedMinor: refundMinor,
          currency: "LKR",
          evidenceMetadata: evidenceFiles,
        },
        makeIdempotencyKey("care")
      );
      setCreatedCaseRef(created.referenceCode);
      setSubject("");
      setDescription("");
      setRequestRefund(false);
      setRefundAmountMajor("");
      setEvidenceFiles([]);
      setCases((prev) => [created, ...prev]);
      setActiveTab("my-cases");
      message.success(`Submitted with reference ${created.referenceCode}`);
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Could not submit your request.");
    } finally {
      setSubmittingCase(false);
    }
  };

  const handleCallbackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isLoggedIn) {
      message.info("Please sign in to request a callback.");
      return;
    }
    if (!cbConsent) {
      message.warning("Please confirm contact consent first.");
      return;
    }
    setSubmittingCb(true);
    setCbNotice(null);
    try {
      const res = await submitCallbackRequest({
        linkedType: cbLinkedType,
        linkedRef: cbLinkedRef,
        contactName,
        contactEmail,
        contactPhone: cbPhone,
        preferredChannel: cbChannel,
        preferredWindow: cbWindow,
        topic: cbTopic,
        consentGiven: true,
      });
      setCallbacks((prev) => [res.callback, ...prev]);
      setCbNotice(res.channelNotice);
      setCbTopic("");
      setCbWindow("");
      setCbLinkedRef("");
      setCbConsent(false);
      message.success(`Callback requested (${res.callback.callbackRef})`);
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Could not save callback request.");
    } finally {
      setSubmittingCb(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900 py-8 sm:py-10">
      <PageMetadata
        title="Customer Self-Service & Support | Perry Matilda"
        description="Submit complaints, warranty claims, returns, replacements, take-back requests, callbacks, and track refund status."
      />

      <div className="max-w-5xl mx-auto px-4 sm:px-6 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-neutral-200 pb-5">
          <div>
            <Link
              to="/services/my-requests"
              className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.12em] !text-neutral-600 hover:!text-neutral-950 no-underline"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>My Account</span>
            </Link>
            <h1 className="text-2xl sm:text-3xl font-extrabold uppercase tracking-[0.04em] text-neutral-950 mt-2 mb-0">
              CUSTOMER SELF-SERVICE
            </h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              to="/track-order"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-none border border-neutral-900 !bg-white hover:!bg-neutral-950 text-[11px] font-extrabold uppercase tracking-[0.12em] !text-neutral-950 hover:!text-white no-underline transition-colors"
            >
              <Package className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Track Order</span>
            </Link>
            <Link
              to="/services/my-requests"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-none border border-neutral-900 !bg-white hover:!bg-neutral-950 text-[11px] font-extrabold uppercase tracking-[0.12em] !text-neutral-950 hover:!text-white no-underline transition-colors"
            >
              <CalendarClock className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Manage Visits</span>
            </Link>
          </div>
        </div>

        {!isLoggedIn && (
          <div className="p-4 rounded-none bg-amber-50 border border-amber-200 text-amber-900 text-sm flex flex-wrap items-center justify-between gap-3">
            <span>Sign in to submit requests, track refund states, and view your case timeline.</span>
            <Link
              to="/profile-login?next=/support"
              className="px-4 py-2 rounded-none !bg-neutral-950 hover:!bg-[#0e4b5d] !text-white text-[11px] font-extrabold uppercase tracking-[0.12em] no-underline transition-colors"
            >
              Sign In
            </Link>
          </div>
        )}

        {errorMsg && (
          <div role="alert" className="p-4 rounded-none bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        )}

        {createdCaseRef && (
          <div role="status" className="p-4 rounded-none bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              Request received. Reference: <strong className="font-mono">{createdCaseRef}</strong>.
            </span>
          </div>
        )}

        <div role="tablist" aria-label="Self-service sections" className="flex flex-wrap gap-1.5 border-b border-neutral-200 pb-3">
          {(
            [
              ["new-case", "Submit Request", FileWarning],
              ["my-cases", `My Cases (${cases.length})`, ShieldCheck],
              ["callback", `Callbacks (${callbacks.length})`, PhoneCall],
            ] as const
          ).map(([key, label, Icon]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={activeTab === key}
              onClick={() => setActiveTab(key)}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-none text-[11px] font-extrabold uppercase tracking-[0.12em] cursor-pointer border transition-colors ${
                activeTab === key
                  ? "bg-neutral-950 text-white border-neutral-950"
                  : "bg-white text-neutral-700 border-neutral-300 hover:border-neutral-950 hover:text-neutral-950"
              }`}
            >
              <Icon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {loading ? (
          <div className="bg-white rounded-none border border-neutral-200 p-8 text-sm text-neutral-500">
            Loading support options...
          </div>
        ) : activeTab === "new-case" ? (
          <form onSubmit={(e) => void handleCaseSubmit(e)} className="bg-white rounded-none border border-neutral-200 p-6 space-y-5">
            <div>
              <h2 className="text-sm font-extrabold uppercase tracking-[0.06em] text-neutral-950 m-0">
                1. Issue Type
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 mt-3">
                {(Object.keys(SELF_SERVICE_CASE_LABELS) as SelfServiceCaseType[]).map((typeKey) => (
                  <button
                    key={typeKey}
                    type="button"
                    onClick={() => setCaseType(typeKey)}
                    className={`p-3 rounded-none text-left text-xs font-bold border cursor-pointer transition-colors ${
                      caseType === typeKey
                        ? "bg-neutral-950 border-neutral-950 text-white"
                        : "bg-white border-neutral-300 text-neutral-800 hover:border-neutral-950"
                    }`}
                  >
                    {SELF_SERVICE_CASE_LABELS[typeKey]}
                  </button>
                ))}
              </div>
            </div>

            {selectedPolicy && (
              <div className="p-4 rounded-none bg-[#f8f9fa] border border-neutral-200 text-xs text-neutral-700 space-y-1.5">
                <div className="flex items-center gap-1.5 font-extrabold uppercase tracking-[0.08em] text-neutral-950">
                  <Info className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Eligibility &amp; Review</span>
                </div>
                <p className="m-0">{selectedPolicy.eligibilitySummary}</p>
                <p className="m-0 text-neutral-600">
                  <strong>Next step:</strong> {selectedPolicy.reviewStepSummary}
                </p>
                <p className="m-0 text-[11px] text-neutral-500">
                  Source: {selectedPolicy.policySource}. Requests are reviewed manually.
                </p>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="ss-name" className="block text-[11px] font-extrabold uppercase tracking-[0.08em] text-neutral-700 mb-1.5">Full name</label>
                <input id="ss-name" required value={contactName} onChange={(e) => setContactName(e.target.value)} className="w-full px-3 py-2.5 rounded-none border border-neutral-300 focus:border-neutral-950 focus:outline-none text-sm" />
              </div>
              <div>
                <label htmlFor="ss-email" className="block text-[11px] font-extrabold uppercase tracking-[0.08em] text-neutral-700 mb-1.5">Email</label>
                <input id="ss-email" type="email" required value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} className="w-full px-3 py-2.5 rounded-none border border-neutral-300 focus:border-neutral-950 focus:outline-none text-sm" />
              </div>
              <div>
                <label htmlFor="ss-phone" className="block text-[11px] font-extrabold uppercase tracking-[0.08em] text-neutral-700 mb-1.5">Phone (optional)</label>
                <input id="ss-phone" value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} className="w-full px-3 py-2.5 rounded-none border border-neutral-300 focus:border-neutral-950 focus:outline-none text-sm" />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="ss-order" className="block text-[11px] font-extrabold uppercase tracking-[0.08em] text-neutral-700 mb-1.5">Order ref (optional)</label>
                <input id="ss-order" value={linkedOrderRef} onChange={(e) => setLinkedOrderRef(e.target.value)} placeholder="e.g. ORD-..." className="w-full px-3 py-2.5 rounded-none border border-neutral-300 focus:border-neutral-950 focus:outline-none text-sm" />
              </div>
              <div>
                <label htmlFor="ss-product" className="block text-[11px] font-extrabold uppercase tracking-[0.08em] text-neutral-700 mb-1.5">Product / SKU (optional)</label>
                <input id="ss-product" value={linkedProductRef} onChange={(e) => setLinkedProductRef(e.target.value)} className="w-full px-3 py-2.5 rounded-none border border-neutral-300 focus:border-neutral-950 focus:outline-none text-sm" />
              </div>
              <div>
                <label htmlFor="ss-service" className="block text-[11px] font-extrabold uppercase tracking-[0.08em] text-neutral-700 mb-1.5">Service request ref (optional)</label>
                <input id="ss-service" value={linkedServiceRequestRef} onChange={(e) => setLinkedServiceRequestRef(e.target.value)} placeholder="e.g. SRV-..." className="w-full px-3 py-2.5 rounded-none border border-neutral-300 focus:border-neutral-950 focus:outline-none text-sm" />
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label htmlFor="ss-subject" className="block text-[11px] font-extrabold uppercase tracking-[0.08em] text-neutral-700 mb-1.5">Short subject</label>
                <input id="ss-subject" required minLength={4} value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Briefly summarize the issue" className="w-full px-3 py-2.5 rounded-none border border-neutral-300 focus:border-neutral-950 focus:outline-none text-sm" />
              </div>
              <div>
                <label htmlFor="ss-desc" className="block text-[11px] font-extrabold uppercase tracking-[0.08em] text-neutral-700 mb-1.5">Description</label>
                <textarea id="ss-desc" required minLength={10} rows={4} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Share what happened, relevant dates, and the outcome you are asking us to review." className="w-full px-3 py-2.5 rounded-none border border-neutral-300 focus:border-neutral-950 focus:outline-none text-sm" />
              </div>
            </div>

            <div className="p-4 rounded-none border border-neutral-200 space-y-3">
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={requestRefund}
                  onChange={(e) => setRequestRefund(e.target.checked)}
                  className="mt-0.5 accent-[#0e4b5d]"
                />
                <span className="text-xs text-slate-800">
                  <strong>Request a refund review</strong> (optional — staff will verify eligibility; approval, gateway processing, and receipt are tracked separately).
                </span>
              </label>
              {requestRefund && (
                <div className="max-w-xs">
                  <label htmlFor="ss-refund" className="block text-xs font-bold text-slate-700 mb-1">Requested amount (LKR)</label>
                  <input
                    id="ss-refund"
                    type="number"
                    min="0"
                    step="0.01"
                    value={refundAmountMajor}
                    onChange={(e) => setRefundAmountMajor(e.target.value)}
                    placeholder="0.00"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              )}
            </div>

            <div className="p-4 rounded-xl border border-dashed border-slate-300 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800">
                  <Upload className="w-4 h-4 text-[#0e4b5d]" aria-hidden="true" />
                  <span>Supporting evidence details</span>
                </div>
                <label className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-800 cursor-pointer">
                  Select file(s)
                  <input type="file" multiple className="hidden" onChange={handleEvidenceSelect} />
                </label>
              </div>
              {policy && !policy.privateStorage.configured && (
                <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2 m-0">
                  Private file storage is not connected on this environment yet. File names and metadata will be recorded for staff follow-up, and no private files are published publicly.
                </p>
              )}
              {evidenceFiles.length > 0 && (
                <ul className="m-0 pl-4 text-xs text-slate-700 space-y-1">
                  {evidenceFiles.map((ev, i) => (
                    <li key={`${ev.fileName}-${i}`} className="flex items-center justify-between gap-2">
                      <span>{ev.fileName} ({Math.max(1, Math.round(ev.sizeBytes / 1024))} KB)</span>
                      <button
                        type="button"
                        onClick={() => setEvidenceFiles((prev) => prev.filter((_, idx) => idx !== i))}
                        className="text-rose-700 text-[11px] font-semibold bg-transparent border-0 cursor-pointer"
                      >
                        Remove
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <button
              type="submit"
              disabled={submittingCase || !isLoggedIn}
              className="px-5 py-2.5 rounded-xl bg-[#0e4b5d] hover:bg-[#09323e] disabled:opacity-50 text-white text-sm font-bold cursor-pointer border-0"
            >
              {submittingCase ? "Submitting..." : "Submit for staff review"}
            </button>
          </form>
        ) : activeTab === "my-cases" ? (
          <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-slate-900 m-0">Submitted cases &amp; refund tracking</h2>
              <button
                type="button"
                onClick={() => void load()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                <RefreshCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Refresh</span>
              </button>
            </div>
            {!isLoggedIn ? (
              <p className="text-sm text-slate-600 m-0">Sign in to view your submitted cases.</p>
            ) : cases.length === 0 ? (
              <p className="text-sm text-slate-600 m-0 py-6 text-center">You have no submitted cases yet.</p>
            ) : (
              <div className="space-y-4">
                {cases.map((item) => (
                  <article key={item.id} className="p-4 rounded-xl border border-slate-200 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[#0e4b5d]">{item.referenceCode}</span>
                        <span className="text-xs font-semibold text-slate-600">{SELF_SERVICE_CASE_LABELS[item.caseType]}</span>
                        <CaseStatusBadge status={item.status} />
                      </div>
                      <span className="text-[11px] text-slate-500">{new Date(item.updatedAt).toLocaleString()}</span>
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 m-0">{item.subject}</h3>
                    <p className="text-xs text-slate-600 m-0">{item.description}</p>
                    {(item.linkedOrderRef || item.linkedProductRef || item.linkedServiceRequestRef) && (
                      <div className="text-[11px] text-slate-500 flex flex-wrap gap-3">
                        {item.linkedOrderRef && <span>Order: {item.linkedOrderRef}</span>}
                        {item.linkedProductRef && <span>Product: {item.linkedProductRef}</span>}
                        {item.linkedServiceRequestRef && <span>Service: {item.linkedServiceRequestRef}</span>}
                      </div>
                    )}
                    <RefundProgress caseItem={item} />
                    {(item.approvedOutcome || item.decisionReason || item.requiredNextStep || item.customerUpdate) && (
                      <div className="p-3 rounded-xl bg-emerald-50/60 border border-emerald-200 text-xs text-slate-800 space-y-1">
                        {item.approvedOutcome && <div><strong>Outcome:</strong> {item.approvedOutcome}</div>}
                        {item.decisionReason && <div><strong>Reason:</strong> {item.decisionReason}</div>}
                        {item.requiredNextStep && <div><strong>Next step:</strong> {item.requiredNextStep}</div>}
                        {item.customerUpdate && <div><strong>Staff update:</strong> {item.customerUpdate}</div>}
                      </div>
                    )}
                    {item.timeline.length > 0 && (
                      <div className="pt-2 border-t border-slate-100 space-y-1">
                        <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">Timeline</div>
                        {item.timeline.map((ev) => (
                          <div key={ev.id} className="text-xs text-slate-600 flex flex-wrap justify-between gap-2">
                            <span><strong>{ev.label}:</strong> {ev.detail}</span>
                            <span className="text-[11px] text-slate-400">{new Date(ev.at).toLocaleString()}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <form onSubmit={(e) => void handleCallbackSubmit(e)} className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
              <h2 className="text-base font-bold text-slate-900 m-0">Request a callback</h2>
              {cbNotice && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs">{cbNotice}</div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="cb-type" className="block text-xs font-bold text-slate-700 mb-1">Link to (optional)</label>
                  <select id="cb-type" value={cbLinkedType} onChange={(e) => setCbLinkedType(e.target.value as typeof cbLinkedType)} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white">
                    <option value="NONE">General enquiry</option>
                    <option value="ORDER">Order</option>
                    <option value="SERVICE_REQUEST">Service request</option>
                    <option value="PROJECT">Project</option>
                    <option value="CASE">Support case</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="cb-ref" className="block text-xs font-bold text-slate-700 mb-1">Reference</label>
                  <input id="cb-ref" value={cbLinkedRef} onChange={(e) => setCbLinkedRef(e.target.value)} placeholder="Optional ref code" className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="cb-phone" className="block text-xs font-bold text-slate-700 mb-1">Phone number</label>
                  <input id="cb-phone" required value={cbPhone} onChange={(e) => setCbPhone(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
                </div>
                <div>
                  <label htmlFor="cb-channel" className="block text-xs font-bold text-slate-700 mb-1">Preferred channel</label>
                  <select id="cb-channel" value={cbChannel} onChange={(e) => setCbChannel(e.target.value as ContactChannel)} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white">
                    <option value="phone">Phone call</option>
                    <option value="email">Email</option>
                    <option value="sms">SMS</option>
                    <option value="whatsapp">WhatsApp</option>
                  </select>
                </div>
              </div>
              <div>
                <label htmlFor="cb-window" className="block text-xs font-bold text-slate-700 mb-1">Preferred time window</label>
                <input id="cb-window" required value={cbWindow} onChange={(e) => setCbWindow(e.target.value)} placeholder="e.g. Weekdays 10am–1pm" className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
              </div>
              <div>
                <label htmlFor="cb-topic" className="block text-xs font-bold text-slate-700 mb-1">How can we help?</label>
                <textarea id="cb-topic" required rows={3} value={cbTopic} onChange={(e) => setCbTopic(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
              </div>
              <label className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer">
                <input type="checkbox" checked={cbConsent} onChange={(e) => setCbConsent(e.target.checked)} className="mt-0.5 accent-[#0e4b5d]" />
                <span>I consent to Perry Matilda contacting me about this callback request.</span>
              </label>
              <button
                type="submit"
                disabled={submittingCb || !isLoggedIn}
                className="px-5 py-2.5 rounded-xl bg-[#0e4b5d] hover:bg-[#09323e] disabled:opacity-50 text-white text-sm font-bold cursor-pointer border-0"
              >
                {submittingCb ? "Saving..." : "Request callback"}
              </button>
            </form>

            <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
              <h2 className="text-base font-bold text-slate-900 m-0">Your callback history</h2>
              {callbacks.length === 0 ? (
                <p className="text-sm text-slate-500 m-0">No callback requests yet.</p>
              ) : (
                <div className="space-y-3">
                  {callbacks.map((cb) => (
                    <div key={cb.id} className="p-3.5 rounded-xl border border-slate-200 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-bold text-[#0e4b5d]">{cb.callbackRef}</span>
                        <CaseStatusBadge status={cb.status} />
                      </div>
                      <div className="text-xs font-semibold text-slate-800">{cb.topic}</div>
                      <div className="text-[11px] text-slate-500">
                        {cb.preferredChannel} · {cb.preferredWindow}
                        {cb.linkedRef ? ` · Ref: ${cb.linkedRef}` : ""}
                      </div>
                      {cb.scheduledFor && (
                        <div className="text-xs text-emerald-800 font-semibold">Scheduled: {cb.scheduledFor}</div>
                      )}
                      {cb.staffNote && <div className="text-xs text-slate-600">{cb.staffNote}</div>}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
