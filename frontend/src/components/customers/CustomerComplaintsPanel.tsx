import React, { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  MessageSquareWarning,
  ShieldCheck,
} from "lucide-react";
import { useAuth } from "../../Context/AuthContext";
import {
  fetchMySelfServiceCases,
  submitSelfServiceCase,
} from "../../lib/careProjectsApi";
import type {
  CustomerCareCaseRecord,
  SelfServiceCaseType,
} from "../../../../shared/customerCareProjectsHelpers";
import SecureDocumentUploader, {
  type SecureUploadedDocument,
} from "../security/SecureDocumentUploader";

const COMPLAINT_CATEGORIES: Array<{
  value: SelfServiceCaseType;
  label: string;
  hint: string;
}> = [
  { value: "COMPLAINT", label: "Service or Quality Complaint", hint: "General escalation to customer care leadership" },
  { value: "SERVICE_ISSUE", label: "Delivery & Installation Issue", hint: "Late arrival, missing parts, or site setup" },
  { value: "WARRANTY_CLAIM", label: "Defect & Warranty Claim", hint: "Joinery, upholstery, or hardware issue" },
  { value: "RETURN_REQUEST", label: "Return or Refund Request", hint: "Eligible return or billing adjustment" },
  { value: "REPLACEMENT_REQUEST", label: "Damaged Furniture / Replacement", hint: "Transit, delivery, or unpacking damage" },
  { value: "TAKE_BACK_REQUEST", label: "Take-Back & Removal Request", hint: "Item collection, disposal, or refurbishment" },
];

export const CustomerComplaintsPanel: React.FC = () => {
  const { isLoggedIn, user } = useAuth();
  const [cases, setCases] = useState<CustomerCareCaseRecord[]>([]);
  const [loadingCases, setLoadingCases] = useState(false);

  const [caseType, setCaseType] = useState<SelfServiceCaseType>("COMPLAINT");
  const [contactName, setContactName] = useState(user?.name || "");
  const [contactEmail, setContactEmail] = useState(user?.email || "");
  const [contactPhone, setContactPhone] = useState(user?.phone || "");
  const [orderRef, setOrderRef] = useState("");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [requestRefund, setRequestRefund] = useState(false);
  const [evidenceDocs, setEvidenceDocs] = useState<SecureUploadedDocument[]>([]);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [createdCase, setCreatedCase] = useState<CustomerCareCaseRecord | null>(null);

  useEffect(() => {
    if (!isLoggedIn) return;
    let alive = true;
    setLoadingCases(true);
    fetchMySelfServiceCases()
      .then((list) => {
        if (alive) setCases(list);
      })
      .catch(() => {})
      .finally(() => {
        if (alive) setLoadingCases(false);
      });
    return () => {
      alive = false;
    };
  }, [isLoggedIn]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setCreatedCase(null);

    if (!contactName.trim() || !contactEmail.trim() || !subject.trim() || !description.trim()) {
      setErrorMsg("Please complete your name, email, complaint subject, and details.");
      return;
    }

    setSubmitting(true);
    try {
      const created = await submitSelfServiceCase({
        caseType,
        contactName: contactName.trim(),
        contactEmail: contactEmail.trim(),
        contactPhone: contactPhone.trim() || undefined,
        linkedOrderRef: orderRef.trim() || undefined,
        subject: subject.trim(),
        description: description.trim(),
        requestRefund,
        evidenceMetadata: evidenceDocs.map((doc) => ({
          fileName: doc.fileName,
          mimeType: doc.mimeType,
          sizeBytes: doc.sizeBytes,
          note: `Encrypted Ref ${doc.uploadRef} · SHA-256 ${doc.checksumSha256.slice(0, 12)}`,
        })),
      });
      setCreatedCase(created);
      setCases((prev) => [created, ...prev]);
      setSubject("");
      setDescription("");
      setOrderRef("");
      setRequestRefund(false);
      setEvidenceDocs([]);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not submit your complaint right now."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 sm:p-7 space-y-5"
      >
        <div className="space-y-1">
          <p className="text-xs font-semibold text-teal-700 m-0">
            Customer Resolution Desk · Encrypted Evidence Vault
          </p>
          <h2 className="text-xl font-bold text-slate-900 m-0">
            Log a Complaint, Damage Report, or Service Escalation
          </h2>
          <p className="text-xs text-slate-600 m-0">
            Every complaint receives a tracked case code and SLA review by our customer care team.
          </p>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs text-rose-800 flex items-center gap-2"
          >
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {createdCase && (
          <div
            role="status"
            className="rounded-xl bg-teal-50 border border-teal-200 px-4 py-3.5 text-xs text-teal-950 space-y-1"
          >
            <div className="flex items-center gap-2 font-bold">
              <CheckCircle2 className="w-4 h-4 text-teal-700 shrink-0" />
              <span>Complaint logged — Reference {createdCase.referenceCode}</span>
            </div>
            <p className="m-0 text-teal-800">
              Status: {createdCase.status.replace(/_/g, " ")} · Our specialist desk has been notified.
            </p>
          </div>
        )}

        <div className="space-y-2">
          <label className="block text-xs font-semibold text-slate-700">
            Complaint Category
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {COMPLAINT_CATEGORIES.map((item) => {
              const active = caseType === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setCaseType(item.value)}
                  className={`text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                    active
                      ? "bg-[#0c3c4b] text-white border-[#0c3c4b]"
                      : "bg-slate-50/70 text-slate-800 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  <div className="text-xs font-bold">{item.label}</div>
                  <div
                    className={`text-[11px] mt-0.5 ${
                      active ? "text-cyan-100" : "text-slate-500"
                    }`}
                  >
                    {item.hint}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label htmlFor="cmp-name" className="block text-xs font-semibold text-slate-700 mb-1">
              Full Name *
            </label>
            <input
              id="cmp-name"
              type="text"
              required
              value={contactName}
              onChange={(e) => setContactName(e.target.value)}
              placeholder="Your full name"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0c3c4b]"
            />
          </div>
          <div>
            <label htmlFor="cmp-email" className="block text-xs font-semibold text-slate-700 mb-1">
              Email Address *
            </label>
            <input
              id="cmp-email"
              type="email"
              required
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              placeholder="name@example.com"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0c3c4b]"
            />
          </div>
          <div>
            <label htmlFor="cmp-phone" className="block text-xs font-semibold text-slate-700 mb-1">
              Phone Number
            </label>
            <input
              id="cmp-phone"
              type="tel"
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
              placeholder="+94 7X XXX XXXX"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0c3c4b]"
            />
          </div>
          <div>
            <label htmlFor="cmp-order" className="block text-xs font-semibold text-slate-700 mb-1">
              Order / Service Reference (optional)
            </label>
            <input
              id="cmp-order"
              type="text"
              value={orderRef}
              onChange={(e) => setOrderRef(e.target.value)}
              placeholder="e.g. ORD-2026-041 or SRQ-..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0c3c4b]"
            />
          </div>
        </div>

        <div>
          <label htmlFor="cmp-subject" className="block text-xs font-semibold text-slate-700 mb-1">
            Complaint Subject *
          </label>
          <input
            id="cmp-subject"
            type="text"
            required
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Briefly summarize the issue"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0c3c4b]"
          />
        </div>

        <div>
          <label htmlFor="cmp-desc" className="block text-xs font-semibold text-slate-700 mb-1">
            Detailed Description &amp; Preferred Resolution *
          </label>
          <textarea
            id="cmp-desc"
            rows={4}
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe what happened, dates/items affected, and how we can make it right..."
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0c3c4b] resize-y"
          />
        </div>

        <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={requestRefund}
            onChange={(e) => setRequestRefund(e.target.checked)}
            className="rounded border-slate-300 text-[#0c3c4b]"
          />
          <span>Request a refund or replacement review with this case</span>
        </label>

        <SecureDocumentUploader
          scope="PRIVATE_CUSTOMER"
          documents={evidenceDocs}
          onChange={setEvidenceDocs}
          label="Attach Protected Evidence (Damage Photos, Delivery Notes, Invoices)"
          helperText="Encrypted at rest · Magic-byte verified · Active PDF scripts blocked"
          compact
        />

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
            <ShieldCheck className="w-4 h-4 text-teal-700" />
            Private &amp; audited customer care record
          </span>
          <button
            type="submit"
            disabled={submitting}
            className="px-5 py-2.5 rounded-lg bg-[#0c3c4b] hover:bg-[#082c37] text-white text-xs font-bold disabled:opacity-60 cursor-pointer transition-colors"
          >
            {submitting ? "Submitting Complaint…" : "Submit Complaint Case"}
          </button>
        </div>
      </form>

      <aside className="lg:col-span-5 space-y-5">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-bold text-slate-900 m-0 flex items-center gap-2">
              <ClipboardCheck className="w-4 h-4 text-teal-700" />
              <span>Your Logged Cases</span>
            </h3>
            <Link
              to="/support"
              className="text-xs font-semibold text-[#0c3c4b] hover:underline no-underline"
            >
              Full Support Desk →
            </Link>
          </div>

          {loadingCases ? (
            <div className="space-y-2.5">
              <div className="h-16 rounded-xl bg-slate-100 animate-pulse" />
              <div className="h-16 rounded-xl bg-slate-100 animate-pulse" />
            </div>
          ) : cases.length === 0 ? (
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-xs text-slate-600 space-y-2">
              <p className="m-0 font-semibold text-slate-800">
                {isLoggedIn
                  ? "No active complaint or care cases on your account."
                  : "Sign in to view your full case history across devices."}
              </p>
              <p className="m-0">
                Submissions created here immediately generate a tracked reference code and alert our care team.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-200 m-0 p-0 list-none">
              {cases.slice(0, 6).map((item) => (
                <li key={item.id || item.referenceCode} className="py-3 first:pt-0 last:pb-0 space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono font-bold text-[#0c3c4b]">{item.referenceCode}</span>
                    <span className="font-semibold text-slate-700">
                      {item.status.replace(/_/g, " ")}
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-slate-900 m-0">{item.subject}</p>
                  <p className="text-[11px] text-slate-500 m-0">
                    {item.caseType.replace(/_/g, " ")} ·{" "}
                    {new Date(item.createdAt).toLocaleDateString()}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="bg-slate-900 text-white rounded-2xl p-6 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-cyan-200">
            <MessageSquareWarning className="w-4 h-4" />
            <span>Resolution Commitments</span>
          </div>
          <ul className="m-0 pl-4 space-y-1.5 text-xs text-slate-200 list-disc">
            <li>First human acknowledgement within 4 business hours</li>
            <li>On-site furniture inspection booked within 48 hours for damage claims</li>
            <li>All uploaded receipts &amp; damage photos encrypted at rest</li>
          </ul>
        </div>
      </aside>
    </div>
  );
};

export default CustomerComplaintsPanel;
