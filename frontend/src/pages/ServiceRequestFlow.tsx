import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { App as AntdApp } from "antd";
import { AlertCircle, ArrowLeft, BookmarkCheck, CheckCircle2 } from "lucide-react";
import PageMetadata from "../components/PageMetadata";
import ServiceProgressSteps from "../components/services/ServiceProgressSteps";
import ServiceDynamicForm from "../components/services/ServiceDynamicForm";
import { useAuth } from "../Context/AuthContext";
import {
  createServiceRequest,
  fetchServiceAvailability,
  fetchServiceCatalog,
  fetchServiceRequestDetail,
  findResumeTokenForRef,
  updateRequestContactsConsent,
  updateServiceRequest,
} from "../lib/serviceCentreApi";
import {
  SERVICE_CATEGORY_META,
  STANDARD_SERVICE_STEPS,
  formatServicePricingHint,
  isValidServiceSubmission,
  type ServiceAppointmentSlotRecord,
  type ServiceDefinitionRecord,
} from "../../../shared/serviceCentreHelpers";

export default function ServiceRequestFlow() {
  const { slug, id } = useParams<{ slug?: string; id?: string }>();
  const navigate = useNavigate();
  const { message } = AntdApp.useApp();
  const { user } = useAuth();

  const [service, setService] = useState<ServiceDefinitionRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [busy, setBusy] = useState(false);

  const [currentStep, setCurrentStep] = useState(1);
  const [draftId, setDraftId] = useState<number | null>(null);
  const [referenceCode, setReferenceCode] = useState<string>("");
  const [resumeToken, setResumeToken] = useState<string | undefined>(undefined);
  const [savedNotice, setSavedNotice] = useState<string>("");

  const [formData, setFormData] = useState<Record<string, unknown>>({});
  const [contactName, setContactName] = useState(user?.name || "");
  const [contactEmail, setContactEmail] = useState(user?.email || "");
  const [contactPhone, setContactPhone] = useState(user?.phone || "");
  const [location, setLocation] = useState("");
  const [summary, setSummary] = useState("");
  const [useSeparateOnSite, setUseSeparateOnSite] = useState(false);
  const [onSiteContactName, setOnSiteContactName] = useState("");
  const [onSiteContactPhone, setOnSiteContactPhone] = useState("");
  const [onSiteContactRelation, setOnSiteContactRelation] = useState("");
  const [corporatePoNumber, setCorporatePoNumber] = useState("");
  const [consentGiven, setConsentGiven] = useState(false);
  const [shareOnSiteWithCrew, setShareOnSiteWithCrew] = useState(false);
  const [prefEmail, setPrefEmail] = useState(true);
  const [prefPhone, setPrefPhone] = useState(false);
  const [prefSms, setPrefSms] = useState(false);
  const [prefWhatsapp, setPrefWhatsapp] = useState(false);
  const [availableSlots, setAvailableSlots] = useState<ServiceAppointmentSlotRecord[]>([]);
  const [availabilityMessage, setAvailabilityMessage] = useState<string | null>(null);
  const [contactErrors, setContactErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState("");

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setLoadError("");

    const load = async () => {
      try {
        if (id) {
          const token = findResumeTokenForRef(id);
          const detail = await fetchServiceRequestDetail(id, token);
          if (!detail) {
            throw new Error("Draft request not found.");
          }
          if (!alive) return;
          setService(detail.service);
          setDraftId(detail.id);
          setReferenceCode(detail.referenceCode);
          setResumeToken(token);
          setCurrentStep(Math.min(Math.max(detail.currentStep || 1, 1), 3));
          setFormData(detail.formData || {});
          setContactName(detail.contactName || user?.name || "");
          setContactEmail(detail.contactEmail || user?.email || "");
          setContactPhone(detail.contactPhone || user?.phone || "");
          setLocation(detail.location || "");
          setSummary(detail.summary || "");
          if (detail.workOrder) {
            const hasOnSite = Boolean(
              detail.workOrder.onSiteContactName || detail.workOrder.onSiteContactPhone
            );
            setUseSeparateOnSite(hasOnSite);
            setOnSiteContactName(detail.workOrder.onSiteContactName || "");
            setOnSiteContactPhone(detail.workOrder.onSiteContactPhone || "");
            setOnSiteContactRelation(detail.workOrder.onSiteContactRelation || "");
            setCorporatePoNumber(detail.workOrder.corporatePoNumber || "");
            setConsentGiven(Boolean(detail.workOrder.contactConsent?.consentGiven));
            setShareOnSiteWithCrew(Boolean(detail.workOrder.contactConsent?.shareOnSiteContactWithCrew));
            setPrefEmail(detail.workOrder.contactPreferences?.email ?? true);
            setPrefPhone(Boolean(detail.workOrder.contactPreferences?.phone));
            setPrefSms(Boolean(detail.workOrder.contactPreferences?.sms));
            setPrefWhatsapp(Boolean(detail.workOrder.contactPreferences?.whatsapp));
          }
          if (detail.service) {
            fetchServiceAvailability({ category: detail.service.category })
              .then((res) => {
                if (!alive) return;
                setAvailableSlots(res.slots);
                setAvailabilityMessage(res.message);
              })
              .catch(() => {
                // non-blocking
              });
          }
        } else if (slug) {
          const all = await fetchServiceCatalog();
          const matched = all.find((s) => s.slug.toLowerCase() === slug.toLowerCase());
          if (!matched) {
            throw new Error("Selected service was not found.");
          }
          if (!alive) return;
          setService(matched);
          fetchServiceAvailability({ category: matched.category })
            .then((res) => {
              if (!alive) return;
              setAvailableSlots(res.slots);
              setAvailabilityMessage(res.message);
            })
            .catch(() => {
              // non-blocking
            });
        } else {
          throw new Error("Please select a service to start.");
        }
      } catch (err) {
        if (alive) {
          setLoadError(err instanceof Error ? err.message : "Could not load this service form.");
        }
      } finally {
        if (alive) setLoading(false);
      }
    };

    void load();
    return () => {
      alive = false;
    };
  }, [slug, id, user?.email, user?.name, user?.phone]);

  const persistDraft = async (
    nextStep: number,
    overrides?: { formData?: Record<string, unknown>; status?: "DRAFT" | "SUBMITTED" }
  ) => {
    if (!service) return null;
    setBusy(true);
    setSubmitError("");
    const nextFormData = overrides?.formData ?? formData;
    const status = overrides?.status ?? "DRAFT";

    try {
      if (draftId) {
        const updated = await updateServiceRequest(
          draftId,
          {
            status,
            currentStep: nextStep,
            contactName: contactName.trim(),
            contactEmail: contactEmail.trim(),
            contactPhone: contactPhone.trim(),
            location: location.trim(),
            summary: summary.trim(),
            formData: nextFormData,
          },
          resumeToken
        );
        if (updated) {
          setReferenceCode(updated.referenceCode);
          await updateRequestContactsConsent(
            updated.id,
            {
              onSiteContactName: useSeparateOnSite ? onSiteContactName.trim() : "",
              onSiteContactPhone: useSeparateOnSite ? onSiteContactPhone.trim() : "",
              onSiteContactRelation: useSeparateOnSite ? onSiteContactRelation.trim() : "",
              corporatePoNumber: corporatePoNumber.trim(),
              consentGiven,
              shareOnSiteContactWithCrew: shareOnSiteWithCrew,
              contactPreferences: {
                email: prefEmail,
                phone: prefPhone,
                sms: prefSms,
                whatsapp: prefWhatsapp,
              },
            },
            resumeToken
          ).catch(() => null);
          return updated;
        }
        return null;
      }

      const created = await createServiceRequest({
        serviceSlug: service.slug,
        status,
        currentStep: nextStep,
        contactName: contactName.trim(),
        contactEmail: contactEmail.trim(),
        contactPhone: contactPhone.trim(),
        location: location.trim(),
        summary: summary.trim(),
        formData: nextFormData,
      });
      setDraftId(created.id);
      setReferenceCode(created.referenceCode);
      const tokenToUse = created.resumeToken || resumeToken;
      if (created.resumeToken) {
        setResumeToken(created.resumeToken);
      }
      await updateRequestContactsConsent(
        created.id,
        {
          onSiteContactName: useSeparateOnSite ? onSiteContactName.trim() : "",
          onSiteContactPhone: useSeparateOnSite ? onSiteContactPhone.trim() : "",
          onSiteContactRelation: useSeparateOnSite ? onSiteContactRelation.trim() : "",
          corporatePoNumber: corporatePoNumber.trim(),
          consentGiven,
          shareOnSiteContactWithCrew: shareOnSiteWithCrew,
          contactPreferences: {
            email: prefEmail,
            phone: prefPhone,
            sms: prefSms,
            whatsapp: prefWhatsapp,
          },
        },
        tokenToUse
      ).catch(() => null);
      return created;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unable to save right now.";
      setSubmitError(msg);
      message.error(msg);
      return null;
    } finally {
      setBusy(false);
    }
  };

  const handleSaveDraftClick = async (vals?: Record<string, unknown>) => {
    if (vals) setFormData(vals);
    const saved = await persistDraft(currentStep, { formData: vals ?? formData, status: "DRAFT" });
    if (saved) {
      setSavedNotice(`Saved draft ${saved.referenceCode}. You can return to it anytime from this device.`);
      message.success(`Draft saved (${saved.referenceCode})`);
    }
  };

  const validateContactStep = () => {
    const errs: Record<string, string> = {};
    if (!contactName.trim()) errs.contactName = "Please enter your name.";
    if (!contactEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail.trim())) {
      errs.contactEmail = "Please enter a valid email address.";
    }
    if (service?.requiresSiteVisit && !location.trim()) {
      errs.location = "Please enter the address or area for this visit.";
    }
    setContactErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleFinalSubmit = async () => {
    if (!service) return;
    const check = isValidServiceSubmission(service, {
      contactName,
      contactEmail,
      location,
      formData,
    });
    if (!check.valid) {
      setSubmitError(Object.values(check.errors)[0] || "Please check all required fields.");
      return;
    }

    const result = await persistDraft(3, { status: "SUBMITTED" });
    if (result) {
      message.success(`Request ${result.referenceCode} sent!`);
      navigate(`/services/status/${encodeURIComponent(result.referenceCode)}`, {
        state: { justSubmitted: true, resumeToken: result.resumeToken || resumeToken },
      });
    }
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center bg-[#f8fafc] p-8">
        <div className="text-sm text-slate-600">Loading service form...</div>
      </div>
    );
  }

  if (loadError || !service) {
    return (
      <div className="min-h-[60vh] bg-[#f8fafc] px-4 py-12">
        <div className="max-w-lg mx-auto bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-4">
          <AlertCircle className="w-8 h-8 text-rose-500 mx-auto" aria-hidden="true" />
          <h1 className="text-lg font-bold text-slate-900 m-0">
            {loadError || "Service unavailable"}
          </h1>
          <Link
            to="/services"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0e4b5d] text-white text-sm font-bold no-underline"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to Service Centre</span>
          </Link>
        </div>
      </div>
    );
  }

  const steps = service.steps.length ? service.steps : STANDARD_SERVICE_STEPS;
  const catMeta = SERVICE_CATEGORY_META[service.category];

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900 py-8 sm:py-10">
      <PageMetadata title={`${service.title} | Service Centre`} description={service.summary} />

      <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-6">
        <Link
          to="/services"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0e4b5d] hover:underline no-underline"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>All services</span>
        </Link>

        {/* Header */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-1.5">
            <span className="inline-block text-[11px] font-bold uppercase tracking-wider text-teal-800 bg-teal-50 border border-teal-100 px-2.5 py-0.5 rounded-full">
              {catMeta?.label || service.category}
            </span>
            <h1 className="text-2xl font-extrabold text-slate-900 m-0">{service.title}</h1>
            <p className="text-sm text-slate-600 m-0">{service.description}</p>
          </div>
          <div className="shrink-0 text-left sm:text-right text-xs text-slate-500 space-y-1">
            <div className="font-bold text-sm text-slate-900">
              {formatServicePricingHint(service)}
            </div>
            <div>Est. {service.estimatedDurationLabel}</div>
            {referenceCode && (
              <div className="font-mono font-bold text-[#0e4b5d] bg-slate-50 border border-slate-200 px-2 py-1 rounded-lg">
                Ref: {referenceCode}
              </div>
            )}
          </div>
        </div>

        {/* Progress Steps */}
        <ServiceProgressSteps
          steps={steps}
          currentStep={currentStep}
          onStepSelect={(step) => setCurrentStep(step)}
        />

        {/* Draft Saved Banner */}
        {savedNotice && (
          <div
            role="status"
            className="p-3.5 rounded-2xl bg-teal-50 border border-teal-200 text-teal-900 text-sm flex items-start gap-2.5"
          >
            <BookmarkCheck className="w-4 h-4 shrink-0 mt-0.5 text-[#00A88F]" aria-hidden="true" />
            <div className="space-y-0.5">
              <div className="font-semibold">{savedNotice}</div>
              {resumeToken && (
                <div className="text-xs text-teal-800">
                  Keep your resume code private:{" "}
                  <span className="font-mono font-bold select-all">{resumeToken}</span>
                </div>
              )}
            </div>
          </div>
        )}

        {submitError && (
          <div
            role="alert"
            className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{submitError}</span>
          </div>
        )}

        {/* Step Body */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6">
          {currentStep === 1 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-lg font-bold text-slate-900 m-0">Service details</h2>
                <p className="text-sm text-slate-500 mt-1 mb-0">
                  Only questions needed for {service.title.toLowerCase()} are shown below.
                </p>
              </div>
              <ServiceDynamicForm
                key={service.slug + (draftId || "")}
                fields={service.fields}
                defaultValues={formData}
                busy={busy}
                submitLabel="Continue to contact details"
                secondaryLabel="Save draft & get code"
                onSaveDraft={(vals) => void handleSaveDraftClick(vals)}
                onSubmitValues={(vals) => {
                  setFormData(vals);
                  setCurrentStep(2);
                }}
              />
            </div>
          )}

          {currentStep === 2 && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (validateContactStep()) {
                  setCurrentStep(3);
                }
              }}
              className="space-y-5"
              noValidate
            >
              <div>
                <h2 className="text-lg font-bold text-slate-900 m-0">Contact &amp; location</h2>
                <p className="text-sm text-slate-500 mt-1 mb-0">
                  Tell us how to send your updates and where the service is needed.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="sc-name" className="block text-sm font-semibold text-slate-800">
                    Full name <span className="text-rose-600">*</span>
                  </label>
                  <input
                    id="sc-name"
                    type="text"
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    placeholder="Your name"
                    aria-invalid={Boolean(contactErrors.contactName)}
                    className={`w-full rounded-xl border px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0e4b5d]/20 focus:border-[#0e4b5d] ${
                      contactErrors.contactName ? "border-rose-400" : "border-slate-200"
                    }`}
                  />
                  {contactErrors.contactName && (
                    <p role="alert" className="text-xs text-rose-600 m-0">
                      {contactErrors.contactName}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="sc-email" className="block text-sm font-semibold text-slate-800">
                    Email address <span className="text-rose-600">*</span>
                  </label>
                  <input
                    id="sc-email"
                    type="email"
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder="you@example.com"
                    aria-invalid={Boolean(contactErrors.contactEmail)}
                    className={`w-full rounded-xl border px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0e4b5d]/20 focus:border-[#0e4b5d] ${
                      contactErrors.contactEmail ? "border-rose-400" : "border-slate-200"
                    }`}
                  />
                  {contactErrors.contactEmail && (
                    <p role="alert" className="text-xs text-rose-600 m-0">
                      {contactErrors.contactEmail}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="sc-phone" className="block text-sm font-semibold text-slate-800">
                    Phone number <span className="text-xs font-normal text-slate-400">(optional)</span>
                  </label>
                  <input
                    id="sc-phone"
                    type="tel"
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    placeholder="+94 7X XXX XXXX"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0e4b5d]/20 focus:border-[#0e4b5d]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="sc-location" className="block text-sm font-semibold text-slate-800">
                    Address or city{" "}
                    {service.requiresSiteVisit ? (
                      <span className="text-rose-600">*</span>
                    ) : (
                      <span className="text-xs font-normal text-slate-400">(optional)</span>
                    )}
                  </label>
                  <input
                    id="sc-location"
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="Street, city, or area"
                    aria-invalid={Boolean(contactErrors.location)}
                    className={`w-full rounded-xl border px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0e4b5d]/20 focus:border-[#0e4b5d] ${
                      contactErrors.location ? "border-rose-400" : "border-slate-200"
                    }`}
                  />
                  {contactErrors.location && (
                    <p role="alert" className="text-xs text-rose-600 m-0">
                      {contactErrors.location}
                    </p>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="sc-summary" className="block text-sm font-semibold text-slate-800">
                  Short note &amp; photo notes <span className="text-xs font-normal text-slate-400">(optional)</span>
                </label>
                <input
                  id="sc-summary"
                  type="text"
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="Anything helpful for our team before we reply"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0e4b5d]/20 focus:border-[#0e4b5d]"
                />
                <p className="text-xs text-slate-500 m-0">
                  Private photo/document storage is not connected on this environment, so files are not uploaded to public folders. Mention any photos you have and our team will coordinate a private channel.
                </p>
              </div>

              {/* Separate On-Site Contact */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <label className="flex items-center gap-2.5 text-sm font-semibold text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={useSeparateOnSite}
                    onChange={(e) => setUseSeparateOnSite(e.target.checked)}
                    className="rounded border-slate-300 text-[#0e4b5d] focus:ring-[#0e4b5d]"
                  />
                  <span>Use a different on-site contact for the visit</span>
                </label>
                {useSeparateOnSite && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                    <input
                      type="text"
                      value={onSiteContactName}
                      onChange={(e) => setOnSiteContactName(e.target.value)}
                      placeholder="On-site contact name"
                      className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                    />
                    <input
                      type="tel"
                      value={onSiteContactPhone}
                      onChange={(e) => setOnSiteContactPhone(e.target.value)}
                      placeholder="On-site phone"
                      className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                    />
                    <input
                      type="text"
                      value={onSiteContactRelation}
                      onChange={(e) => setOnSiteContactRelation(e.target.value)}
                      placeholder="Role (e.g. Site manager)"
                      className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                    />
                  </div>
                )}
                <div className="pt-1">
                  <label htmlFor="sc-po" className="block text-xs font-semibold text-slate-700 mb-1">
                    Corporate purchase-order (PO) reference <span className="font-normal text-slate-400">(optional)</span>
                  </label>
                  <input
                    id="sc-po"
                    type="text"
                    value={corporatePoNumber}
                    onChange={(e) => setCorporatePoNumber(e.target.value)}
                    placeholder="e.g. PO-2026-104 (if required by your company)"
                    className="w-full sm:w-80 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                  />
                </div>
              </div>

              {/* Contact Preferences & Explicit Consent */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Contact preferences &amp; consent
                </div>
                <div className="flex flex-wrap gap-4 text-sm text-slate-700">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={prefEmail} onChange={(e) => setPrefEmail(e.target.checked)} />
                    <span>Email</span>
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={prefPhone} onChange={(e) => setPrefPhone(e.target.checked)} />
                    <span>Phone</span>
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={prefSms} onChange={(e) => setPrefSms(e.target.checked)} />
                    <span>SMS</span>
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={prefWhatsapp} onChange={(e) => setPrefWhatsapp(e.target.checked)} />
                    <span>WhatsApp</span>
                  </label>
                </div>
                <div className="space-y-2 pt-1 text-xs text-slate-700">
                  <label className="flex items-start gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={consentGiven}
                      onChange={(e) => setConsentGiven(e.target.checked)}
                      className="mt-0.5"
                    />
                    <span>I consent to be contacted via my selected channels about this service request.</span>
                  </label>
                  <label className="flex items-start gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={shareOnSiteWithCrew}
                      onChange={(e) => setShareOnSiteWithCrew(e.target.checked)}
                      className="mt-0.5"
                    />
                    <span>Share my on-site contact details with the assigned crew strictly to coordinate this visit.</span>
                  </label>
                </div>
              </div>

              {/* Honest Real Visit Availability Preview */}
              {service.requiresSiteVisit && (
                <div className="p-4 rounded-xl bg-cyan-50/60 border border-cyan-100 space-y-2 text-xs text-slate-700">
                  <div className="font-bold text-[#0e4b5d]">Current visit availability</div>
                  {availableSlots.length === 0 ? (
                    <p className="m-0">
                      {availabilityMessage ||
                        "No published visit slots are configured yet. After you send this request, our team will confirm available dates with you."}
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {availableSlots.slice(0, 6).map((slot) => (
                        <span
                          key={slot.id}
                          className="px-2.5 py-1 rounded-lg bg-white border border-cyan-200 text-slate-800 font-semibold"
                        >
                          {slot.slotDate} · {slot.timeWindow}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="pt-2 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setCurrentStep(1)}
                    className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold cursor-pointer"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleSaveDraftClick()}
                    className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold cursor-pointer disabled:opacity-60"
                  >
                    Save draft
                  </button>
                </div>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-[#0e4b5d] hover:bg-[#09323e] text-white text-sm font-bold cursor-pointer"
                >
                  Review request
                </button>
              </div>
            </form>
          )}

          {currentStep === 3 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-lg font-bold text-slate-900 m-0">Review &amp; send</h2>
                <p className="text-sm text-slate-500 mt-1 mb-0">
                  Check your details before sending. You will receive a reference code immediately.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 m-0">
                      Service details
                    </h3>
                    <button
                      type="button"
                      onClick={() => setCurrentStep(1)}
                      className="text-xs font-semibold text-[#0e4b5d] hover:underline border-0 bg-transparent cursor-pointer"
                    >
                      Edit
                    </button>
                  </div>
                  <dl className="space-y-1.5 text-sm m-0">
                    {service.fields.map((f) => {
                      const val = formData[f.name];
                      if (val === undefined || val === null || String(val).trim() === "") return null;
                      const optionLabel = f.options?.find((o) => o.value === String(val))?.label;
                      return (
                        <div key={f.name} className="flex justify-between gap-4">
                          <dt className="text-slate-500">{f.label}</dt>
                          <dd className="text-slate-900 font-semibold text-right m-0">
                            {optionLabel || String(val)}
                          </dd>
                        </div>
                      );
                    })}
                  </dl>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 m-0">
                      Contact &amp; location
                    </h3>
                    <button
                      type="button"
                      onClick={() => setCurrentStep(2)}
                      className="text-xs font-semibold text-[#0e4b5d] hover:underline border-0 bg-transparent cursor-pointer"
                    >
                      Edit
                    </button>
                  </div>
                  <dl className="space-y-1.5 text-sm m-0">
                    <div className="flex justify-between gap-4">
                      <dt className="text-slate-500">Name</dt>
                      <dd className="text-slate-900 font-semibold m-0">{contactName}</dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt className="text-slate-500">Email</dt>
                      <dd className="text-slate-900 font-semibold m-0 break-all">{contactEmail}</dd>
                    </div>
                    {contactPhone && (
                      <div className="flex justify-between gap-4">
                        <dt className="text-slate-500">Phone</dt>
                        <dd className="text-slate-900 font-semibold m-0">{contactPhone}</dd>
                      </div>
                    )}
                    {location && (
                      <div className="flex justify-between gap-4">
                        <dt className="text-slate-500">Location</dt>
                        <dd className="text-slate-900 font-semibold text-right m-0">{location}</dd>
                      </div>
                    )}
                    {useSeparateOnSite && onSiteContactName && (
                      <div className="flex justify-between gap-4">
                        <dt className="text-slate-500">On-site contact</dt>
                        <dd className="text-slate-900 font-semibold text-right m-0">
                          {onSiteContactName}
                          {onSiteContactPhone ? ` (${onSiteContactPhone})` : ""}
                        </dd>
                      </div>
                    )}
                    {corporatePoNumber && (
                      <div className="flex justify-between gap-4">
                        <dt className="text-slate-500">Corporate PO</dt>
                        <dd className="text-slate-900 font-mono font-semibold text-right m-0">
                          {corporatePoNumber}
                        </dd>
                      </div>
                    )}
                    <div className="flex justify-between gap-4">
                      <dt className="text-slate-500">Contact consent</dt>
                      <dd className="text-slate-900 font-semibold text-right m-0">
                        {consentGiven ? "Given" : "Not ticked yet"}
                      </dd>
                    </div>
                  </dl>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-cyan-50/70 border border-cyan-100 text-xs text-slate-700 flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#0e4b5d] shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  {service.requiresEstimate
                    ? "We will review your request and share a clear itemised estimate before any payment is requested."
                    : "No card is charged today. After sending, you can book a preferred visit slot and manage payment separately."}
                </span>
              </div>

              <div className="pt-2 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setCurrentStep(2)}
                    className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold cursor-pointer"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleSaveDraftClick()}
                    className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold cursor-pointer disabled:opacity-60"
                  >
                    Save as draft
                  </button>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleFinalSubmit()}
                  className="px-6 py-2.5 rounded-xl bg-[#00A88F] hover:bg-[#008f7a] text-white text-sm font-bold cursor-pointer disabled:opacity-60"
                >
                  {busy ? "Sending..." : "Submit request"}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
