import React, { useEffect, useState, type FormEvent } from "react";
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  ClipboardList,
  ShieldCheck,
} from "lucide-react";
import { useAuth } from "../../Context/AuthContext";
import {
  fetchMyPartnerApplications,
  submitPartnerApplication,
} from "../../lib/partnerOperationsApi";
import { createSourcingRequest } from "../../lib/adviceSourcingApi";
import type {
  PartnerApplicationRecord,
  PartnerApplicationType,
} from "../../../../shared/partnerPortalHelpers";
import SecureDocumentUploader, {
  type SecureUploadedDocument,
} from "../security/SecureDocumentUploader";

const SUPPLIER_TYPES: Array<{
  value: PartnerApplicationType;
  label: string;
  desc: string;
}> = [
  {
    value: "SUPPLIER",
    label: "Furniture & Material Supplier",
    desc: "Timber, upholstery textiles, foam, marble, custom joinery, or finished seating",
  },
  {
    value: "SERVICE_INSTALLER",
    label: "Delivery & On-Site Installation Partner",
    desc: "White-glove logistics, assembly, and site fit-out teams",
  },
  {
    value: "TRADE_ACCOUNT",
    label: "Trade Showroom / Wholesale Partner",
    desc: "Bulk distribution, hospitality supply, and commercial tenders",
  },
];

const CAPABILITY_OPTIONS = [
  "Solid Hardwood & Timber",
  "Performance Upholstery & Leather",
  "Anodized Aluminium & Architectural Glass",
  "Custom CNC Joinery",
  "Lighting & Brass Hardware",
  "Hospitality / Contract Volume",
  "FSC / ISO Certified Production",
  "Islandwide Freight & Assembly",
];

export const SupplierRegistrationPanel: React.FC = () => {
  const { isLoggedIn, user } = useAuth();
  const [applications, setApplications] = useState<PartnerApplicationRecord[]>([]);
  const [loadingApps, setLoadingApps] = useState(false);

  const [applicationType, setApplicationType] = useState<PartnerApplicationType>("SUPPLIER");
  const [companyName, setCompanyName] = useState("");
  const [registrationNumber, setRegistrationNumber] = useState("");
  const [contactName, setContactName] = useState(user?.name || "");
  const [contactEmail, setContactEmail] = useState(user?.email || "");
  const [contactPhone, setContactPhone] = useState(user?.phone || "");
  const [serviceAreas, setServiceAreas] = useState("Colombo, Western Province, Islandwide");
  const [selectedCapabilities, setSelectedCapabilities] = useState<string[]>([
    "Solid Hardwood & Timber",
  ]);
  const [moqAndLeadTime, setMoqAndLeadTime] = useState("");
  const [notes, setNotes] = useState("");
  const [complianceDocs, setComplianceDocs] = useState<SecureUploadedDocument[]>([]);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [submittedRef, setSubmittedRef] = useState("");

  useEffect(() => {
    if (!isLoggedIn) return;
    let alive = true;
    setLoadingApps(true);
    fetchMyPartnerApplications()
      .then((res) => {
        if (alive) setApplications(res.applications || []);
      })
      .catch(() => {})
      .finally(() => {
        if (alive) setLoadingApps(false);
      });
    return () => {
      alive = false;
    };
  }, [isLoggedIn]);

  const toggleCapability = (cap: string) => {
    setSelectedCapabilities((prev) =>
      prev.includes(cap) ? prev.filter((item) => item !== cap) : [...prev, cap]
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSubmittedRef("");

    if (!companyName.trim() || !contactName.trim() || !contactEmail.trim() || !contactPhone.trim()) {
      setErrorMsg("Please fill in company name, contact name, email, and phone number.");
      return;
    }

    setSubmitting(true);
    try {
      const areas = serviceAreas
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const combinedNotes = [
        moqAndLeadTime.trim() ? `MOQ & Lead Time: ${moqAndLeadTime.trim()}` : "",
        notes.trim(),
        complianceDocs.length > 0
          ? `Encrypted Compliance Docs: ${complianceDocs
              .map((d) => `${d.fileName} (${d.uploadRef})`)
              .join(", ")}`
          : "",
      ]
        .filter(Boolean)
        .join("\n");

      if (isLoggedIn) {
        const created = await submitPartnerApplication({
          applicationType,
          companyName: companyName.trim(),
          registrationNumber: registrationNumber.trim() || undefined,
          contactName: contactName.trim(),
          contactEmail: contactEmail.trim(),
          contactPhone: contactPhone.trim(),
          serviceAreas: areas,
          capabilities: selectedCapabilities,
          notes: combinedNotes,
          documents: complianceDocs.map((d) => ({
            label: `Verified ${d.uploadRef}`,
            fileName: d.fileName,
            mimeType: d.mimeType,
            sizeBytes: d.sizeBytes,
          })),
          submitNow: true,
        });
        setApplications((prev) => [created, ...prev]);
        setSubmittedRef(created.applicationRef);
      } else {
        const created = await createSourcingRequest({
          requestType: "SUPPLIER_QUALIFICATION",
          title: `Supplier Registration: ${companyName.trim()} (${applicationType})`,
          contactName: contactName.trim(),
          contactEmail: contactEmail.trim(),
          contactPhone: contactPhone.trim(),
          projectSite: areas.join(", "),
          details: {
            companyName: companyName.trim(),
            registrationNumber: registrationNumber.trim() || undefined,
            capabilities: selectedCapabilities,
            notes: [
              `Company: ${companyName.trim()}`,
              registrationNumber.trim() ? `BR / Tax ID: ${registrationNumber.trim()}` : "",
              `Phone: ${contactPhone.trim()}`,
              `Capabilities: ${selectedCapabilities.join(", ")}`,
              combinedNotes,
            ]
              .filter(Boolean)
              .join("\n"),
          },
        });
        setSubmittedRef(created.referenceCode);
      }

      setCompanyName("");
      setRegistrationNumber("");
      setMoqAndLeadTime("");
      setNotes("");
      setComplianceDocs([]);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not submit supplier registration right now."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 p-6 sm:p-7 space-y-5"
      >
        <div className="space-y-1">
          <p className="text-xs font-semibold text-teal-700 m-0">
            Supplier Onboarding · Encrypted Compliance Vault
          </p>
          <h2 className="text-xl font-bold text-slate-900 m-0">
            Register as an Approved Perry Matilda Supplier
          </h2>
          <p className="text-xs text-slate-600 m-0">
            Submit your company credentials, capabilities, lead times, and compliance documents for procurement review.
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

        {submittedRef && (
          <div
            role="status"
            className="rounded-xl bg-teal-50 border border-teal-200 px-4 py-3.5 text-xs text-teal-950 flex items-center gap-2 font-semibold"
          >
            <CheckCircle2 className="w-4 h-4 text-teal-700 shrink-0" />
            <span>
              Supplier registration received — Reference{" "}
              <span className="font-mono font-bold">{submittedRef}</span>. Our procurement team will review your compliance files within 2 business days.
            </span>
          </div>
        )}

        {/* Supplier Role Selector */}
        <div className="space-y-2">
          <label className="block text-xs font-semibold text-slate-700">
            Supplier Classification *
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {SUPPLIER_TYPES.map((st) => {
              const active = applicationType === st.value;
              return (
                <button
                  key={st.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setApplicationType(st.value)}
                  className={`text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
                    active
                      ? "bg-[#0c3c4b] text-white border-[#0c3c4b]"
                      : "bg-slate-50/70 text-slate-800 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  <div className="text-xs font-bold">{st.label}</div>
                  <div className={`text-[11px] mt-0.5 ${active ? "text-cyan-100" : "text-slate-500"}`}>
                    {st.desc}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Company & Contact Details */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label htmlFor="sup-company" className="block text-xs font-semibold text-slate-700 mb-1">
              Registered Company Name *
            </label>
            <input
              id="sup-company"
              type="text"
              required
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder="e.g. Ceylon Artisan Timbers (Pvt) Ltd"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0c3c4b]"
            />
          </div>
          <div>
            <label htmlFor="sup-regno" className="block text-xs font-semibold text-slate-700 mb-1">
              Business Reg / Tax / VAT Number
            </label>
            <input
              id="sup-regno"
              type="text"
              value={registrationNumber}
              onChange={(e) => setRegistrationNumber(e.target.value)}
              placeholder="e.g. PV-00249182"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0c3c4b]"
            />
          </div>
          <div>
            <label htmlFor="sup-contact" className="block text-xs font-semibold text-slate-700 mb-1">
              Primary Contact Person *
            </label>
            <input
              id="sup-contact"
              type="text"
              required
              value={contactName}
              onChange={(e) => setContactName(e.target.value)}
              placeholder="Full name & title"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0c3c4b]"
            />
          </div>
          <div>
            <label htmlFor="sup-email" className="block text-xs font-semibold text-slate-700 mb-1">
              Business Email *
            </label>
            <input
              id="sup-email"
              type="email"
              required
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              placeholder="sales@supplier.com"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0c3c4b]"
            />
          </div>
          <div>
            <label htmlFor="sup-phone" className="block text-xs font-semibold text-slate-700 mb-1">
              Direct Phone / WhatsApp *
            </label>
            <input
              id="sup-phone"
              type="tel"
              required
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
              placeholder="+94 7X XXX XXXX"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0c3c4b]"
            />
          </div>
          <div>
            <label htmlFor="sup-regions" className="block text-xs font-semibold text-slate-700 mb-1">
              Delivery / Service Regions
            </label>
            <input
              id="sup-regions"
              type="text"
              value={serviceAreas}
              onChange={(e) => setServiceAreas(e.target.value)}
              placeholder="Colombo, Kandy, Export..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0c3c4b]"
            />
          </div>
        </div>

        {/* Capabilities Selector */}
        <div className="space-y-2">
          <label className="block text-xs font-semibold text-slate-700">
            Supply Capabilities &amp; Certifications
          </label>
          <div className="flex flex-wrap gap-2">
            {CAPABILITY_OPTIONS.map((cap) => {
              const active = selectedCapabilities.includes(cap);
              return (
                <button
                  key={cap}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleCapability(cap)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? "bg-teal-700 text-white border-teal-700"
                      : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  {cap}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label htmlFor="sup-moq" className="block text-xs font-semibold text-slate-700 mb-1">
              Typical MOQ &amp; Production Lead Time
            </label>
            <input
              id="sup-moq"
              type="text"
              value={moqAndLeadTime}
              onChange={(e) => setMoqAndLeadTime(e.target.value)}
              placeholder="e.g. MOQ 10 units · 14–21 days"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0c3c4b]"
            />
          </div>
          <div>
            <label htmlFor="sup-notes" className="block text-xs font-semibold text-slate-700 mb-1">
              Product Range &amp; Trade Terms Summary
            </label>
            <input
              id="sup-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Key SKUs, warranty, credit terms..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0c3c4b]"
            />
          </div>
        </div>

        {/* Encrypted Compliance Document Uploader */}
        <SecureDocumentUploader
          scope="PRIVATE_SUPPLIER"
          documents={complianceDocs}
          onChange={setComplianceDocs}
          label="Compliance & Catalog Documents (BR, Tax/VAT, ISO/FSC Certs, Spec Sheets)"
          helperText="PDF, JPG, PNG, WebP · Encrypted at rest with AES-256-GCM & active-script scanning"
        />

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
            <ShieldCheck className="w-4 h-4 text-teal-700" />
            Protected under Perry Matilda supplier NDA &amp; private vault
          </span>
          <button
            type="submit"
            disabled={submitting}
            className="px-5 py-2.5 rounded-lg bg-[#0c3c4b] hover:bg-[#082c37] text-white text-xs font-bold disabled:opacity-60 cursor-pointer transition-colors"
          >
            {submitting ? "Submitting Application…" : "Submit Supplier Registration"}
          </button>
        </div>
      </form>

      <aside className="lg:col-span-4 space-y-5">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <h3 className="text-base font-bold text-slate-900 m-0 flex items-center gap-2">
            <ClipboardList className="w-4 h-4 text-teal-700" />
            <span>Your Supplier Applications</span>
          </h3>
          {loadingApps ? (
            <div className="space-y-2">
              <div className="h-14 rounded-xl bg-slate-100 animate-pulse" />
              <div className="h-14 rounded-xl bg-slate-100 animate-pulse" />
            </div>
          ) : applications.length === 0 ? (
            <p className="text-xs text-slate-600 m-0 leading-relaxed">
              {isLoggedIn
                ? "You have not submitted a supplier onboarding application yet."
                : "Submit the form to receive an instant supplier qualification reference, or sign in to track applications across sessions."}
            </p>
          ) : (
            <ul className="divide-y divide-slate-200 m-0 p-0 list-none">
              {applications.map((app) => (
                <li key={app.id || app.applicationRef} className="py-3 first:pt-0 last:pb-0 space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono font-bold text-[#0c3c4b]">{app.applicationRef}</span>
                    <span className="font-semibold text-slate-700">{app.status}</span>
                  </div>
                  <div className="text-xs font-semibold text-slate-900">{app.companyName}</div>
                  <div className="text-[11px] text-slate-500">
                    {app.applicationType} · {new Date(app.createdAt).toLocaleDateString()}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="bg-slate-900 text-white rounded-2xl p-6 space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-cyan-200">
            <Building2 className="w-4 h-4" />
            <span>Required Onboarding Standards</span>
          </div>
          <ul className="m-0 pl-4 space-y-1.5 text-xs text-slate-200 list-disc">
            <li>Valid Business Registration &amp; Tax ID verification</li>
            <li>Material provenance &amp; quality warranty documentation</li>
            <li>Versioned RFQ pricing with explicit lead-time commitments</li>
            <li>Zero unapproved SKU substitutions on active POs</li>
          </ul>
        </div>
      </aside>
    </div>
  );
};

export default SupplierRegistrationPanel;
