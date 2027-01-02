import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { App as AntdApp } from "antd";
import { AlertCircle, ArrowLeft, BookmarkCheck, ShieldCheck } from "lucide-react";
import PageMetadata from "../components/PageMetadata";
import DynamicFormEngine from "../components/services/DynamicFormEngine";
import GoogleWorkspaceSyncPanel from "../components/services/GoogleWorkspaceSyncPanel";
import SecureDocumentUploader, {
  type SecureUploadedDocument,
} from "../components/security/SecureDocumentUploader";
import { useAuth } from "../Context/AuthContext";
import {
  createServiceRequest,
  fetchLiveServiceForm,
  fetchServiceCatalog,
  fetchServiceRequestDetail,
  findResumeTokenForRef,
  updateServiceRequest,
} from "../lib/serviceCentreApi";
import {
  formatServicePricingHint,
  type ServiceDefinitionRecord,
} from "../../../shared/serviceCentreHelpers";
import {
  formatServiceCategoryLabel,
  inferServiceRequirementTags,
} from "../../../shared/serviceDiscoveryHelpers";
import { getDefaultCardConfig } from "../../../shared/serviceCardConfig";
import {
  convertLegacyServiceToFormDefinition,
  getPublishedFormDefinition,
} from "../../../shared/formEngine/definitions";
import type { FormAnswers, FormDefinition } from "../../../shared/formEngine/types";

function resolveHeroTheme(service: ServiceDefinitionRecord) {
  const cfg = service.cardConfig || getDefaultCardConfig(service.slug, service.title);
  const hasImage = cfg.backgroundMode === "image" && Boolean(cfg.imageUrl?.trim());
  const isLightSolid =
    cfg.backgroundMode === "color" &&
    ["#ffffff", "#f8fafc", "#f1f5f9"].includes(cfg.bgColor.toLowerCase());

  if (hasImage) {
    return {
      style: {
        backgroundImage: `linear-gradient(135deg, ${cfg.overlayColor}e0 0%, #0c3c4be6 100%)`,
      },
      imageUrl: cfg.imageUrl,
    };
  }
  if (isLightSolid) {
    return {
      style: {
        backgroundImage: "linear-gradient(125deg, #0c3c4b 0%, #0e5a6d 55%, #00897b 100%)",
      },
      imageUrl: "",
    };
  }
  if (cfg.backgroundMode === "gradient") {
    return {
      style: {
        backgroundImage: `linear-gradient(${cfg.gradientAngle}deg, ${cfg.gradientFrom} 0%, ${cfg.gradientTo} 100%)`,
      },
      imageUrl: "",
    };
  }
  return { style: { backgroundColor: cfg.bgColor }, imageUrl: "" };
}

export default function ServiceRequestFlow() {
  const { slug, id } = useParams<{ slug?: string; id?: string }>();
  const navigate = useNavigate();
  const { message } = AntdApp.useApp();
  const { user } = useAuth();

  const [service, setService] = useState<ServiceDefinitionRecord | null>(null);
  const [liveFormDef, setLiveFormDef] = useState<FormDefinition | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [busy, setBusy] = useState(false);

  const [draftId, setDraftId] = useState<number | null>(null);
  const [referenceCode, setReferenceCode] = useState("");
  const [resumeToken, setResumeToken] = useState<string | undefined>(undefined);
  const [savedCode, setSavedCode] = useState("");
  const [submitError, setSubmitError] = useState("");

  const [formData, setFormData] = useState<Record<string, unknown>>({});
  const [contactName, setContactName] = useState(user?.name || "");
  const [contactEmail, setContactEmail] = useState(user?.email || "");
  const [contactPhone, setContactPhone] = useState(user?.phone || "");
  const [location, setLocation] = useState("");
  const [secureDocuments, setSecureDocuments] = useState<SecureUploadedDocument[]>([]);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setLoadError("");
    setLiveFormDef(null);

    const load = async () => {
      try {
        if (id) {
          const token = findResumeTokenForRef(id);
          const detail = await fetchServiceRequestDetail(id, token);
          if (!detail) throw new Error("Draft not found.");
          if (!alive) return;
          setService(detail.service);
          setDraftId(detail.id);
          setReferenceCode(detail.referenceCode);
          setResumeToken(token);
          setFormData(detail.formData || {});
          setContactName(detail.contactName || user?.name || "");
          setContactEmail(detail.contactEmail || user?.email || "");
          setContactPhone(detail.contactPhone || user?.phone || "");
          setLocation(detail.location || "");
          if (detail.service) {
            fetchLiveServiceForm(detail.service.slug)
              .then((res) => {
                if (alive && res?.form) setLiveFormDef(res.form);
              })
              .catch(() => {});
          }
        } else if (slug) {
          const all = await fetchServiceCatalog();
          const matched = all.find((s) => s.slug.toLowerCase() === slug.toLowerCase());
          if (!matched) throw new Error("Service not found.");
          if (!alive) return;
          setService(matched);
          fetchLiveServiceForm(matched.slug)
            .then((res) => {
              if (alive && res?.form) setLiveFormDef(res.form);
            })
            .catch(() => {});
        } else {
          throw new Error("Pick a service to begin.");
        }
      } catch (err) {
        if (alive) setLoadError(err instanceof Error ? err.message : "Unable to load service form.");
      } finally {
        if (alive) setLoading(false);
      }
    };

    void load();
    return () => {
      alive = false;
    };
  }, [slug, id, user?.email, user?.name, user?.phone]);

  // Single canonical form definition — guarantees only ONE form ever mounts per service.
  const activeFormDef = useMemo<FormDefinition | null>(() => {
    if (!service) return null;
    if (liveFormDef && liveFormDef.serviceSlug === service.slug) return liveFormDef;
    return getPublishedFormDefinition(service.slug) || convertLegacyServiceToFormDefinition(service);
  }, [service, liveFormDef]);

  const requirementTags = useMemo(
    () => (service ? inferServiceRequirementTags(service) : []),
    [service]
  );

  const initialAnswers = useMemo<FormAnswers>(
    () => ({
      ...formData,
      ...(contactName ? { contactName } : {}),
      ...(contactEmail ? { contactEmail } : {}),
      ...(contactPhone ? { contactPhone } : {}),
      ...(location ? { siteAddress: location } : {}),
    }),
    [formData, contactName, contactEmail, contactPhone, location]
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f8fafc] py-16 px-4">
        <div className="max-w-4xl mx-auto space-y-4">
          <div className="h-36 rounded-2xl bg-slate-200/70 animate-pulse" />
          <div className="h-[460px] rounded-2xl bg-white border border-slate-200 animate-pulse" />
        </div>
      </div>
    );
  }

  if (loadError || !service || !activeFormDef) {
    return (
      <div className="min-h-screen bg-[#f8fafc] py-16 px-4">
        <div className="max-w-xl mx-auto bg-white rounded-none border border-neutral-200 p-8 text-center space-y-4">
          <AlertCircle className="w-10 h-10 text-rose-500 mx-auto" aria-hidden="true" />
          <h1 className="text-xl font-extrabold uppercase tracking-[0.04em] text-neutral-950 m-0">
            {loadError || "SERVICE UNAVAILABLE"}
          </h1>
          <Link
            to="/services"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-none bg-neutral-950 hover:bg-[#0e4b5d] text-white text-[11px] font-extrabold uppercase tracking-[0.14em] no-underline transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>BACK TO SERVICE CENTRE</span>
          </Link>
        </div>
      </div>
    );
  }

  const heroTheme = resolveHeroTheme(service);

  const attachSecurityPayload = (answers: FormAnswers): Record<string, unknown> => ({
    ...answers,
    formVersionId: activeFormDef.id,
    formVersionNo: activeFormDef.version,
    ...(secureDocuments.length > 0
      ? {
          secureAttachments: secureDocuments.map((d) => ({
            uploadRef: d.uploadRef,
            fileName: d.fileName,
            mimeType: d.mimeType,
            sizeBytes: d.sizeBytes,
            checksumSha256: d.checksumSha256,
            encryptedAtRest: true,
          })),
        }
      : {}),
  });

  const handleSaveDraft = async (answers: FormAnswers, step: number) => {
    setSubmitError("");
    setFormData(answers);
    const nextName = String(answers.contactName || contactName || "");
    const nextEmail = String(answers.contactEmail || contactEmail || "");
    const nextPhone = String(answers.contactPhone || contactPhone || "");
    const nextLoc = String(answers.siteAddress || location || "");
    if (nextName) setContactName(nextName);
    if (nextEmail) setContactEmail(nextEmail);
    if (nextPhone) setContactPhone(nextPhone);
    if (nextLoc) setLocation(nextLoc);

    const payload = {
      serviceSlug: service.slug,
      status: "DRAFT" as const,
      currentStep: Math.min(7, Math.max(1, step)),
      contactName: nextName,
      contactEmail: nextEmail,
      contactPhone: nextPhone,
      location: nextLoc,
      formData: attachSecurityPayload(answers),
    };
    const record = draftId
      ? await updateServiceRequest(draftId, payload, resumeToken)
      : await createServiceRequest(payload);
    if (record) {
      setDraftId(record.id);
      setReferenceCode(record.referenceCode);
      setSavedCode(record.referenceCode);
      if (record.resumeToken) setResumeToken(record.resumeToken);
      message.success(`Draft saved: ${record.referenceCode}`);
    }
  };

  const handleSubmit = async (answers: FormAnswers) => {
    setBusy(true);
    setSubmitError("");
    setFormData(answers);
    try {
      const nextName = String(answers.contactName || contactName || "");
      const nextEmail = String(answers.contactEmail || contactEmail || "");
      const nextPhone = String(answers.contactPhone || contactPhone || "");
      const nextLoc = String(answers.siteAddress || location || "");
      const payload = {
        serviceSlug: service.slug,
        status: "SUBMITTED" as const,
        currentStep: activeFormDef.stages.length,
        contactName: nextName,
        contactEmail: nextEmail,
        contactPhone: nextPhone,
        location: nextLoc,
        summary: `${service.title} (${formatServiceCategoryLabel(service.category)})`,
        formData: attachSecurityPayload(answers),
        dynamicFormValidated: true,
        consent: Boolean(answers.consent ?? true),
      };
      const record = draftId
        ? await updateServiceRequest(draftId, payload, resumeToken)
        : await createServiceRequest(payload);
      if (!record) throw new Error("Submission failed. Please try again.");
      message.success(`Request submitted: ${record.referenceCode}`);
      navigate(`/services/status/${encodeURIComponent(record.referenceCode)}`, {
        state: {
          justSubmitted: true,
          resumeToken: record.resumeToken || resumeToken,
          emailNotification:
            (record as { emailNotification?: { note?: string } }).emailNotification || null,
        },
      });
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Could not submit request.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900 pb-16">
      <PageMetadata title={`${service.title} | Perry Matilda Services`} description={service.summary} />

      {/* Clean architectural hero */}
      <section
        className="relative overflow-hidden text-white pt-7 pb-20 sm:pt-9 sm:pb-24"
        style={heroTheme.style}
      >
        {heroTheme.imageUrl && (
          <img
            src={heroTheme.imageUrl}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-20 mix-blend-overlay"
          />
        )}
        <div className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <Link
              to="/services"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-none !bg-white !text-neutral-950 border border-white hover:!bg-neutral-950 hover:!text-white text-[11px] font-extrabold uppercase tracking-[0.12em] no-underline transition-colors whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>ALL SERVICES</span>
            </Link>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-white/85">
              <span>{formatServiceCategoryLabel(service.category)}</span>
              {requirementTags.slice(0, 2).map((tag) => (
                <span key={tag.id} className="inline-flex items-center gap-2">
                  <span aria-hidden="true">·</span>
                  <span>{tag.label}</span>
                </span>
              ))}
            </div>
          </div>

          <h1 className="text-2xl sm:text-4xl font-extrabold uppercase tracking-[0.04em] text-white m-0 text-balance">
            {service.title}
          </h1>

          <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-cyan-100 tabular-nums">
            <span>{service.estimatedDurationLabel}</span>
            <span aria-hidden="true">·</span>
            <span>{formatServicePricingHint(service)}</span>
            {referenceCode && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono font-bold text-white">{referenceCode}</span>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Single unified elevated form container */}
      <div className="relative z-20 max-w-4xl mx-auto px-3 sm:px-6 -mt-12 sm:-mt-14 space-y-6">
        <div
          data-testid="unified-service-form-sheet"
          className="bg-white rounded-none border border-neutral-200 p-5 sm:p-8 space-y-6"
        >
          {savedCode && (
            <div
              role="status"
              className="p-3.5 rounded-xl bg-teal-50 border border-teal-200 text-teal-900 text-xs font-semibold flex flex-wrap items-center justify-between gap-3"
            >
              <span className="inline-flex items-center gap-2">
                <BookmarkCheck className="h-4 w-4 text-teal-700" aria-hidden="true" />
                <span>Draft saved: {savedCode}</span>
              </span>
              {resumeToken && (
                <span className="font-mono text-[11px] text-teal-800 select-all">
                  Resume key: {resumeToken}
                </span>
              )}
            </div>
          )}

          {submitError && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2"
            >
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{submitError}</span>
            </div>
          )}

          <DynamicFormEngine
            key={`${service.slug}-${activeFormDef.id}`}
            definition={activeFormDef}
            initialAnswers={initialAnswers}
            submitting={busy}
            requestId={draftId}
            resumeToken={resumeToken}
            onSaveDraft={handleSaveDraft}
            onSubmit={handleSubmit}
          />

          {/* Encrypted supporting document vault integrated directly into every service request */}
          <div className="pt-5 border-t border-slate-200/80 space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-teal-800">
              <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Optional Supporting Floor Plans, Room Photos &amp; Spec PDFs</span>
            </div>
            <SecureDocumentUploader
              scope="PRIVATE_REQUEST"
              documents={secureDocuments}
              onChange={setSecureDocuments}
              requestId={draftId}
              resumeToken={resumeToken}
              compact
            />
          </div>
        </div>

        {/* Google Calendar, Gmail & Checklist integration */}
        <GoogleWorkspaceSyncPanel
          serviceTitle={service.title}
          serviceCategory={service.category}
          requiresSiteVisit={service.requiresSiteVisit}
          referenceCode={referenceCode || undefined}
          customerName={contactName || user?.name || undefined}
          customerEmail={contactEmail || user?.email || undefined}
          customerPhone={contactPhone || user?.phone || undefined}
          location={location || undefined}
          answers={formData}
          trackingUrl={
            referenceCode && typeof window !== "undefined"
              ? `${window.location.origin}/#/services/status/${encodeURIComponent(referenceCode)}`
              : undefined
          }
        />
      </div>
    </div>
  );
}
