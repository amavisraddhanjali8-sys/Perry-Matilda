import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { App as AntdApp } from "antd";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookmarkCheck,
  Check,
  FileText,
  Mail,
  MessageSquare,
  Phone,
  Save,
  Send,
  Smartphone,
  Upload,
  UserPlus,
  X,
} from "lucide-react";
import PageMetadata from "../components/PageMetadata";
import DynamicFormEngine from "../components/services/DynamicFormEngine";
import FolderTabBar, { type FolderTabItem } from "../components/services/FolderTabBar";
import ServiceDynamicForm from "../components/services/ServiceDynamicForm";
import { useAuth } from "../Context/AuthContext";
import {
  createServiceRequest,
  fetchLiveServiceForm,
  fetchServiceAvailability,
  fetchServiceCatalog,
  fetchServiceRequestDetail,
  findResumeTokenForRef,
  updateRequestContactsConsent,
  updateServiceRequest,
} from "../lib/serviceCentreApi";
import {
  formatServicePricingHint,
  isValidServiceSubmission,
  type ServiceAppointmentSlotRecord,
  type ServiceDefinitionRecord,
} from "../../../shared/serviceCentreHelpers";
import { getDefaultCardConfig } from "../../../shared/serviceCardConfig";
import { getPublishedFormDefinition } from "../../../shared/formEngine/definitions";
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
        backgroundImage: `linear-gradient(135deg, ${cfg.overlayColor}dd 0%, #0b5aa8cc 100%)`,
      },
      imageUrl: cfg.imageUrl,
    };
  }
  if (isLightSolid) {
    return {
      style: {
        backgroundImage: "linear-gradient(125deg, #08417b 0%, #0094d4 52%, #2bb5c0 100%)",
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

const SPARKLES = [
  { x: "-48px", y: "-38px", color: "#0B5AA8" },
  { x: "46px", y: "-42px", color: "#0094D4" },
  { x: "-30px", y: "-54px", color: "#2BB5C0" },
  { x: "32px", y: "-52px", color: "#8CC135" },
  { x: "-62px", y: "-14px", color: "#33B387" },
  { x: "64px", y: "-12px", color: "#0B5AA8" },
  { x: "0px", y: "-58px", color: "#8CC135" },
];

export default function ServiceRequestFlow() {
  const { slug, id } = useParams<{ slug?: string; id?: string }>();
  const navigate = useNavigate();
  const { message } = AntdApp.useApp();
  const { user } = useAuth();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [service, setService] = useState<ServiceDefinitionRecord | null>(null);
  const [liveFormDef, setLiveFormDef] = useState<FormDefinition | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [busy, setBusy] = useState(false);

  const [activeTab, setActiveTab] = useState(1);
  const [slideDir, setSlideDir] = useState<"right" | "left">("right");
  const [draftId, setDraftId] = useState<number | null>(null);
  const [referenceCode, setReferenceCode] = useState("");
  const [resumeToken, setResumeToken] = useState<string | undefined>(undefined);
  const [savedCode, setSavedCode] = useState("");
  const [burstKey, setBurstKey] = useState(0);

  const [formData, setFormData] = useState<Record<string, unknown>>({});
  const [contactName, setContactName] = useState(user?.name || "");
  const [contactEmail, setContactEmail] = useState(user?.email || "");
  const [contactPhone, setContactPhone] = useState(user?.phone || "");
  const [location, setLocation] = useState("");
  const [summary, setSummary] = useState("");
  const [attachmentNames, setAttachmentNames] = useState<Array<{ name: string; sizeLabel: string }>>([]);
  const [isDragOver, setIsDragOver] = useState(false);

  const [useSeparateOnSite, setUseSeparateOnSite] = useState(false);
  const [onSiteContactName, setOnSiteContactName] = useState("");
  const [onSiteContactPhone, setOnSiteContactPhone] = useState("");
  const [onSiteContactRelation, setOnSiteContactRelation] = useState("");
  const [corporatePoNumber, setCorporatePoNumber] = useState("");
  const [consentGiven, setConsentGiven] = useState(true);
  const [shareOnSiteWithCrew, setShareOnSiteWithCrew] = useState(false);
  const [prefEmail, setPrefEmail] = useState(true);
  const [prefPhone, setPrefPhone] = useState(false);
  const [prefSms, setPrefSms] = useState(false);
  const [prefWhatsapp, setPrefWhatsapp] = useState(false);
  const [availableSlots, setAvailableSlots] = useState<ServiceAppointmentSlotRecord[]>([]);
  const [selectedSlotLabel, setSelectedSlotLabel] = useState("");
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
          if (!detail) throw new Error("Draft not found.");
          if (!alive) return;
          setService(detail.service);
          setDraftId(detail.id);
          setReferenceCode(detail.referenceCode);
          setResumeToken(token);
          const mappedTab = detail.currentStep >= 3 ? 4 : detail.currentStep === 2 ? 2 : 1;
          setActiveTab(mappedTab);
          setFormData(detail.formData || {});
          setContactName(detail.contactName || user?.name || "");
          setContactEmail(detail.contactEmail || user?.email || "");
          setContactPhone(detail.contactPhone || user?.phone || "");
          setLocation(detail.location || "");
          setSummary(detail.summary || "");
          if (detail.workOrder) {
            setUseSeparateOnSite(
              Boolean(detail.workOrder.onSiteContactName || detail.workOrder.onSiteContactPhone)
            );
            setOnSiteContactName(detail.workOrder.onSiteContactName || "");
            setOnSiteContactPhone(detail.workOrder.onSiteContactPhone || "");
            setOnSiteContactRelation(detail.workOrder.onSiteContactRelation || "");
            setCorporatePoNumber(detail.workOrder.corporatePoNumber || "");
            setConsentGiven(detail.workOrder.contactConsent?.consentGiven ?? true);
            setShareOnSiteWithCrew(Boolean(detail.workOrder.contactConsent?.shareOnSiteContactWithCrew));
            setPrefEmail(detail.workOrder.contactPreferences?.email ?? true);
            setPrefPhone(Boolean(detail.workOrder.contactPreferences?.phone));
            setPrefSms(Boolean(detail.workOrder.contactPreferences?.sms));
            setPrefWhatsapp(Boolean(detail.workOrder.contactPreferences?.whatsapp));
          }
          if (detail.service) {
            fetchLiveServiceForm(detail.service.slug)
              .then((res) => {
                if (alive && res?.form) setLiveFormDef(res.form);
              })
              .catch(() => {});
            fetchServiceAvailability({ category: detail.service.category })
              .then((res) => {
                if (alive) setAvailableSlots(res.slots);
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
          fetchServiceAvailability({ category: matched.category })
            .then((res) => {
              if (alive) setAvailableSlots(res.slots);
            })
            .catch(() => {});
        } else {
          throw new Error("Pick a service.");
        }
      } catch (err) {
        if (alive) setLoadError(err instanceof Error ? err.message : "Unable to load form.");
      } finally {
        if (alive) setLoading(false);
      }
    };

    void load();
    return () => {
      alive = false;
    };
  }, [slug, id, user?.email, user?.name, user?.phone]);

  const goToTab = useCallback(
    (next: number) => {
      setSlideDir(next >= activeTab ? "right" : "left");
      setActiveTab(next);
      setSubmitError("");
    },
    [activeTab]
  );

  const handleFilesSelected = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const added = Array.from(fileList)
      .slice(0, 6)
      .map((file) => ({
        name: file.name,
        sizeLabel:
          file.size > 1024 * 1024
            ? `${(file.size / (1024 * 1024)).toFixed(1)} MB`
            : `${Math.max(1, Math.round(file.size / 1024))} KB`,
      }));
    setAttachmentNames((prev) => {
      const merged = [...prev];
      for (const item of added) {
        if (!merged.some((m) => m.name === item.name)) merged.push(item);
      }
      return merged.slice(0, 6);
    });
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    handleFilesSelected(e.dataTransfer.files);
  };

  const composeFormDataWithExtras = (base: Record<string, unknown>) => {
    const out: Record<string, unknown> = { ...base };
    if (attachmentNames.length > 0) {
      out.notedAttachments = attachmentNames.map((a) => `${a.name} (${a.sizeLabel})`).join(", ");
    }
    if (selectedSlotLabel) {
      out.preferredSlot = selectedSlotLabel;
    }
    return out;
  };

  const handleLiveValuesChange = useCallback((vals: Record<string, unknown>) => {
    setFormData(vals);
  }, []);

  const persistDraft = async (
    targetTab: number,
    overrides?: { formData?: Record<string, unknown>; status?: "DRAFT" | "SUBMITTED" }
  ) => {
    if (!service) return null;
    setBusy(true);
    setSubmitError("");
    const backendStep = targetTab >= 4 ? 3 : targetTab >= 2 ? 2 : 1;
    const nextFormData = composeFormDataWithExtras(overrides?.formData ?? formData);
    const status = overrides?.status ?? "DRAFT";

    try {
      if (draftId) {
        const updated = await updateServiceRequest(
          draftId,
          {
            status,
            currentStep: backendStep,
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
        currentStep: backendStep,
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
      if (created.resumeToken) setResumeToken(created.resumeToken);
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
      const msg = err instanceof Error ? err.message : "Could not save.";
      setSubmitError(msg);
      message.error(msg);
      return null;
    } finally {
      setBusy(false);
    }
  };

  const handleSaveDraftClick = async (vals?: Record<string, unknown>) => {
    if (vals) setFormData(vals);
    const saved = await persistDraft(activeTab, { formData: vals ?? formData, status: "DRAFT" });
    if (saved) {
      setSavedCode(saved.referenceCode);
      message.success(`Saved ${saved.referenceCode}`);
    }
  };

  const validateContact = () => {
    const errs: Record<string, string> = {};
    if (!contactName.trim()) errs.contactName = "Required";
    if (!contactEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail.trim())) {
      errs.contactEmail = "Invalid email";
    }
    if (service?.requiresSiteVisit && !location.trim()) {
      errs.location = "Required";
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
      const firstErr = Object.keys(check.errors)[0] || "";
      setSubmitError(Object.values(check.errors)[0] || "Check required fields.");
      if (firstErr === "contactName" || firstErr === "contactEmail" || firstErr === "location") {
        validateContact();
        goToTab(2);
      } else {
        goToTab(1);
      }
      return;
    }
    setBurstKey((k) => k + 1);
    const result = await persistDraft(4, { status: "SUBMITTED" });
    if (result) {
      message.success(`Sent ${result.referenceCode}`);
      navigate(`/services/status/${encodeURIComponent(result.referenceCode)}`, {
        state: {
          justSubmitted: true,
          resumeToken: result.resumeToken || resumeToken,
          emailNotification:
            (result as { emailNotification?: { note?: string } }).emailNotification || null,
        },
      });
    }
  };

  const progressStats = useMemo(() => {
    if (!service) return { detailsDone: false, contactDone: false, filesDone: false, allReady: false, pct: 0 };
    const reqFields = service.fields.filter((f) => f.required);
    const detailsTotal = reqFields.length;
    const detailsFilled = reqFields.filter((f) => {
      const v = formData[f.name];
      return v !== undefined && v !== null && String(v).trim() !== "";
    }).length;
    const detailsDone = detailsFilled === detailsTotal;

    const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail.trim());
    const contactParts = [
      Boolean(contactName.trim()),
      emailOk,
      ...(service.requiresSiteVisit ? [Boolean(location.trim())] : []),
    ];
    const contactFilled = contactParts.filter(Boolean).length;
    const contactTotal = contactParts.length;
    const contactDone = contactFilled === contactTotal;

    const filesDone = attachmentNames.length > 0 || Boolean(summary.trim());
    const total = detailsTotal + contactTotal;
    const filled = detailsFilled + contactFilled;
    const pct = total > 0 ? Math.round((filled / total) * 100) : 0;

    return {
      detailsDone,
      contactDone,
      filesDone,
      allReady: detailsDone && contactDone,
      pct,
    };
  }, [service, formData, contactName, contactEmail, location, attachmentNames.length, summary]);

  const folderTabs: FolderTabItem[] = useMemo(
    () => [
      {
        id: 1,
        label: "DETAILS",
        color: "#0B5AA8",
        colorDark: "#08417B",
        colorLight: "#2582DC",
        orbBg: "#60A5FA",
        completed: progressStats.detailsDone,
      },
      {
        id: 2,
        label: "CONTACT",
        color: "#0094D4",
        colorDark: "#006E9E",
        colorLight: "#2BB8F2",
        orbBg: "#7DD3FC",
        completed: progressStats.contactDone,
      },
      {
        id: 3,
        label: "FILES",
        color: "#2BB5C0",
        colorDark: "#1D8A94",
        colorLight: "#4ED4DE",
        orbBg: "#99F6E4",
        completed: progressStats.filesDone,
      },
      {
        id: 4,
        label: "SEND",
        color: progressStats.allReady ? "#8CC135" : "#33B387",
        colorDark: progressStats.allReady ? "#628E1C" : "#218563",
        colorLight: progressStats.allReady ? "#A8DC4C" : "#52D2A5",
        orbBg: progressStats.allReady ? "#D9F99D" : "#86EFAC",
        completed: false,
      },
    ],
    [progressStats]
  );

  const activeTabMeta = folderTabs.find((t) => t.id === activeTab) || folderTabs[0];
  const panelAnimClass = slideDir === "right" ? "form-panel-right" : "form-panel-left";

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center bg-[#f3f6fa] p-8">
        <div className="h-9 w-9 rounded-full border-4 border-[#0094D4]/25 border-t-[#0B5AA8] animate-spin" aria-label="Loading" />
      </div>
    );
  }

  if (loadError || !service) {
    return (
      <div className="min-h-[60vh] bg-[#f3f6fa] px-4 py-16">
        <div className="max-w-md mx-auto bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-4 shadow-sm">
          <AlertCircle className="w-8 h-8 text-rose-500 mx-auto" aria-hidden="true" />
          <h1 className="text-lg font-bold text-slate-900 m-0">{loadError || "Service unavailable"}</h1>
          <Link
            to="/services"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0B5AA8] text-white text-sm font-bold no-underline"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Services</span>
          </Link>
        </div>
      </div>
    );
  }

  const heroTheme = resolveHeroTheme(service);
  const nameOk = Boolean(contactName.trim());
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail.trim());
  const locOk = Boolean(location.trim());

  const channelOptions = [
    { key: "email", label: "Email", Icon: Mail, active: prefEmail, toggle: () => setPrefEmail((v) => !v) },
    { key: "phone", label: "Phone", Icon: Phone, active: prefPhone, toggle: () => setPrefPhone((v) => !v) },
    { key: "sms", label: "SMS", Icon: Smartphone, active: prefSms, toggle: () => setPrefSms((v) => !v) },
    { key: "wa", label: "WhatsApp", Icon: MessageSquare, active: prefWhatsapp, toggle: () => setPrefWhatsapp((v) => !v) },
  ];

  return (
    <div className="min-h-screen bg-[#f2f6fa] text-slate-900 pb-20">
      <PageMetadata title={`${service.title} | Services`} description={service.summary} />

      {/* Compact animated geometric hero */}
      <section className="relative overflow-hidden text-white pt-6 pb-20 sm:pt-8 sm:pb-24" style={heroTheme.style}>
        {heroTheme.imageUrl && (
          <img
            src={heroTheme.imageUrl}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-25 mix-blend-overlay"
          />
        )}
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          <div className="form-hero-float-a absolute -left-14 top-4 h-44 w-44 rounded-full border-[14px] border-white/15" />
          <div className="form-hero-float-b absolute right-8 -top-10 h-40 w-40 rounded-full bg-white/12 blur-lg" />
          <div className="form-hero-float-a absolute left-[16%] bottom-8 h-12 w-12 rounded-full border-2 border-white/25" />
          <div className="form-hero-spin absolute right-[12%] bottom-10 h-16 w-16 rounded-2xl border-2 border-white/20" />
          <div className="form-hero-float-b absolute right-[28%] top-8 h-9 w-9 rounded-full bg-white/18" />
        </div>

        <div className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6 text-center">
          <div className="flex justify-start mb-3">
            <Link
              to="/services"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-bold no-underline transition-colors backdrop-blur-sm"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Services</span>
            </Link>
          </div>
          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white m-0 text-balance drop-shadow-sm">
            {service.title}
          </h1>
          <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2 text-xs font-semibold text-white/90 tabular-nums">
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

      {/* Overlapping Folder-Tab Deck + White Elevated Form Sheet */}
      {(() => {
        const dynamicFormDef =
          (liveFormDef && liveFormDef.serviceSlug === service.slug ? liveFormDef : null) ||
          getPublishedFormDefinition(service.slug);
        if (!dynamicFormDef) return null;

        const handleDynamicSaveDraft = async (answers: FormAnswers, step: number) => {
          setSubmitError("");
          const payload = {
            serviceSlug: service.slug,
            status: "DRAFT" as const,
            currentStep: Math.min(7, Math.max(1, step)),
            contactName: String(answers.contactName || contactName || ""),
            contactEmail: String(answers.contactEmail || contactEmail || ""),
            contactPhone: String(answers.contactPhone || contactPhone || ""),
            location: String(answers.siteAddress || location || ""),
            formData: {
              ...answers,
              formVersionId: dynamicFormDef.id,
              formVersionNo: dynamicFormDef.version,
            },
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

        const handleDynamicSubmit = async (answers: FormAnswers) => {
          setBusy(true);
          setSubmitError("");
          try {
            const payload = {
              serviceSlug: service.slug,
              status: "SUBMITTED" as const,
              currentStep: dynamicFormDef.stages.length,
              contactName: String(answers.contactName || contactName || ""),
              contactEmail: String(answers.contactEmail || contactEmail || ""),
              contactPhone: String(answers.contactPhone || contactPhone || ""),
              location: String(answers.siteAddress || location || ""),
              summary: `${service.title} (${dynamicFormDef.divisionCode})`,
              formData: {
                ...answers,
                formVersionId: dynamicFormDef.id,
                formVersionNo: dynamicFormDef.version,
              },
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
          <div className="relative z-20 max-w-4xl mx-auto px-3 sm:px-6 -mt-12 sm:-mt-16">
            <div className="bg-white rounded-3xl border border-slate-200/80 shadow-[0_24px_60px_-22px_rgba(11,90,168,0.22)] p-5 sm:p-9 space-y-5">
              {savedCode && (
                <div
                  role="status"
                  className="p-3 rounded-xl bg-teal-50 border border-teal-200 text-teal-900 text-xs font-bold flex items-center justify-between gap-3"
                >
                  <span className="inline-flex items-center gap-2">
                    <BookmarkCheck className="h-4 w-4 text-[#2BB5C0]" aria-hidden="true" />
                    <span>Saved: {savedCode}</span>
                  </span>
                </div>
              )}
              {submitError && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold flex items-center gap-2"
                >
                  <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{submitError}</span>
                </div>
              )}
              <DynamicFormEngine
                definition={dynamicFormDef}
                initialAnswers={{
                  ...formData,
                  ...(contactName ? { contactName } : {}),
                  ...(contactEmail ? { contactEmail } : {}),
                  ...(contactPhone ? { contactPhone } : {}),
                  ...(location ? { siteAddress: location } : {}),
                }}
                submitting={busy}
                requestId={draftId}
                resumeToken={resumeToken}
                onSaveDraft={handleDynamicSaveDraft}
                onSubmit={handleDynamicSubmit}
              />
            </div>
          </div>
        );
      })()}

      <div className={`relative z-20 max-w-4xl mx-auto px-3 sm:px-6 -mt-12 sm:-mt-16 ${getPublishedFormDefinition(service.slug) ? "hidden" : ""}`}>
        <FolderTabBar
          tabs={folderTabs}
          activeTab={activeTab}
          completionPercent={progressStats.pct}
          onSelectTab={goToTab}
        />

        <div className="bg-white rounded-b-3xl border-x border-b border-slate-200/80 shadow-[0_24px_60px_-22px_rgba(11,90,168,0.22)] p-5 sm:p-9 space-y-6">
          {savedCode && (
            <div
              role="status"
              className="form-field-cascade p-3 rounded-xl bg-teal-50 border border-teal-200 text-teal-900 text-xs font-bold flex items-center justify-between gap-3"
            >
              <span className="inline-flex items-center gap-2">
                <BookmarkCheck className="h-4 w-4 text-[#2BB5C0]" aria-hidden="true" />
                <span>Saved: {savedCode}</span>
              </span>
              {resumeToken && (
                <span className="font-mono select-all text-teal-800">{resumeToken}</span>
              )}
            </div>
          )}

          {submitError && (
            <div
              role="alert"
              className="form-field-shake p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold flex items-center gap-2"
            >
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{submitError}</span>
            </div>
          )}

          {/* TAB 1 — DETAILS */}
          {activeTab === 1 && (
            <div
              key="panel-1"
              id="folder-panel-1"
              role="tabpanel"
              aria-labelledby="folder-tab-1"
              className={panelAnimClass}
            >
              <ServiceDynamicForm
                key={service.slug + (draftId || "")}
                fields={service.fields}
                defaultValues={formData}
                accentColor={activeTabMeta.color}
                accentSoft="#EFF6FF"
                busy={busy}
                submitLabel="Next"
                secondaryLabel="Save"
                onValuesChange={handleLiveValuesChange}
                onSaveDraft={(vals) => void handleSaveDraftClick(vals)}
                onSubmitValues={(vals) => {
                  setFormData(vals);
                  goToTab(2);
                }}
              />
            </div>
          )}

          {/* TAB 2 — CONTACT */}
          {activeTab === 2 && (
            <form
              key="panel-2"
              id="folder-panel-2"
              role="tabpanel"
              aria-labelledby="folder-tab-2"
              className={`${panelAnimClass} space-y-6`}
              onSubmit={(e) => {
                e.preventDefault();
                if (validateContact()) goToTab(3);
              }}
              noValidate
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5">
                <div className="form-field-cascade space-y-1.5" style={{ ["--field-delay" as string]: "0ms" }}>
                  <div className="flex items-center justify-between">
                    <label htmlFor="sc-name" className="text-[13px] font-bold text-slate-800">
                      Name <span className="text-rose-500">*</span>
                    </label>
                    {contactErrors.contactName && (
                      <span role="alert" className="text-[11px] font-bold text-rose-600">{contactErrors.contactName}</span>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      id="sc-name"
                      type="text"
                      value={contactName}
                      onChange={(e) => {
                        setContactName(e.target.value);
                        if (contactErrors.contactName) setContactErrors((p) => ({ ...p, contactName: "" }));
                      }}
                      placeholder="Full name"
                      className={`w-full rounded-xl border-2 px-4 py-3 text-sm font-medium text-slate-900 placeholder-slate-400 focus:outline-none transition-all ${
                        contactErrors.contactName
                          ? "border-rose-400 bg-rose-50/40 form-field-shake"
                          : nameOk
                          ? "border-emerald-300/90 bg-emerald-50/15 pr-10"
                          : "border-slate-200 hover:border-slate-300"
                      }`}
                    />
                    {nameOk && !contactErrors.contactName && (
                      <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 inline-flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 text-white form-check-pop">
                        <Check className="h-3 w-3 stroke-[3]" />
                      </span>
                    )}
                  </div>
                </div>

                <div className="form-field-cascade space-y-1.5" style={{ ["--field-delay" as string]: "45ms" }}>
                  <div className="flex items-center justify-between">
                    <label htmlFor="sc-email" className="text-[13px] font-bold text-slate-800">
                      Email <span className="text-rose-500">*</span>
                    </label>
                    {contactErrors.contactEmail && (
                      <span role="alert" className="text-[11px] font-bold text-rose-600">{contactErrors.contactEmail}</span>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      id="sc-email"
                      type="email"
                      value={contactEmail}
                      onChange={(e) => {
                        setContactEmail(e.target.value);
                        if (contactErrors.contactEmail) setContactErrors((p) => ({ ...p, contactEmail: "" }));
                      }}
                      placeholder="you@email.com"
                      className={`w-full rounded-xl border-2 px-4 py-3 text-sm font-medium text-slate-900 placeholder-slate-400 focus:outline-none transition-all ${
                        contactErrors.contactEmail
                          ? "border-rose-400 bg-rose-50/40 form-field-shake"
                          : emailOk
                          ? "border-emerald-300/90 bg-emerald-50/15 pr-10"
                          : "border-slate-200 hover:border-slate-300"
                      }`}
                    />
                    {emailOk && !contactErrors.contactEmail && (
                      <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 inline-flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 text-white form-check-pop">
                        <Check className="h-3 w-3 stroke-[3]" />
                      </span>
                    )}
                  </div>
                </div>

                <div className="form-field-cascade space-y-1.5" style={{ ["--field-delay" as string]: "90ms" }}>
                  <label htmlFor="sc-phone" className="block text-[13px] font-bold text-slate-800">
                    Phone
                  </label>
                  <div className="relative">
                    <input
                      id="sc-phone"
                      type="tel"
                      value={contactPhone}
                      onChange={(e) => setContactPhone(e.target.value)}
                      placeholder="+94 7X XXX XXXX"
                      className={`w-full rounded-xl border-2 px-4 py-3 text-sm font-medium text-slate-900 placeholder-slate-400 focus:outline-none transition-all ${
                        contactPhone.trim()
                          ? "border-emerald-300/90 bg-emerald-50/15 pr-10"
                          : "border-slate-200 hover:border-slate-300"
                      }`}
                    />
                    {contactPhone.trim() && (
                      <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 inline-flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 text-white form-check-pop">
                        <Check className="h-3 w-3 stroke-[3]" />
                      </span>
                    )}
                  </div>
                </div>

                <div className="form-field-cascade space-y-1.5" style={{ ["--field-delay" as string]: "135ms" }}>
                  <div className="flex items-center justify-between">
                    <label htmlFor="sc-location" className="text-[13px] font-bold text-slate-800">
                      Address {service.requiresSiteVisit && <span className="text-rose-500">*</span>}
                    </label>
                    {contactErrors.location && (
                      <span role="alert" className="text-[11px] font-bold text-rose-600">{contactErrors.location}</span>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      id="sc-location"
                      type="text"
                      value={location}
                      onChange={(e) => {
                        setLocation(e.target.value);
                        if (contactErrors.location) setContactErrors((p) => ({ ...p, location: "" }));
                      }}
                      placeholder="Street, city"
                      className={`w-full rounded-xl border-2 px-4 py-3 text-sm font-medium text-slate-900 placeholder-slate-400 focus:outline-none transition-all ${
                        contactErrors.location
                          ? "border-rose-400 bg-rose-50/40 form-field-shake"
                          : locOk
                          ? "border-emerald-300/90 bg-emerald-50/15 pr-10"
                          : "border-slate-200 hover:border-slate-300"
                      }`}
                    />
                    {locOk && !contactErrors.location && (
                      <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 inline-flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 text-white form-check-pop">
                        <Check className="h-3 w-3 stroke-[3]" />
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Interactive contact channel selector */}
              <div className="form-field-cascade space-y-2" style={{ ["--field-delay" as string]: "175ms" }}>
                <div className="text-[13px] font-bold text-slate-800">Reply via</div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {channelOptions.map(({ key, label, Icon, active, toggle }) => (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={active}
                      onClick={toggle}
                      className={`no-btn-fx flex items-center justify-center gap-2 rounded-xl border-2 px-3 py-2.5 text-sm font-bold transition-all cursor-pointer active:scale-95 ${
                        active
                          ? "form-tile-selected border-[#0094D4] bg-[#E8F7FE] text-[#006E9E] shadow-[0_6px_14px_-6px_rgba(0,148,212,0.55)]"
                          : "border-slate-200 bg-slate-50/70 text-slate-600 hover:border-slate-300 hover:bg-white"
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Optional slots picker when available */}
              {service.requiresSiteVisit && availableSlots.length > 0 && (
                <div className="form-field-cascade space-y-2" style={{ ["--field-delay" as string]: "210ms" }}>
                  <div className="text-[13px] font-bold text-slate-800">Time slot</div>
                  <div className="flex flex-wrap gap-2">
                    {availableSlots.slice(0, 6).map((slot) => {
                      const label = `${slot.slotDate} · ${slot.timeWindow}`;
                      const picked = selectedSlotLabel === label;
                      return (
                        <button
                          key={slot.id}
                          type="button"
                          onClick={() => setSelectedSlotLabel(picked ? "" : label)}
                          className={`no-btn-fx rounded-xl border-2 px-3.5 py-2 text-xs font-bold tabular-nums cursor-pointer transition-all ${
                            picked
                              ? "form-tile-selected border-[#0094D4] bg-[#E8F7FE] text-[#006E9E]"
                              : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Smooth expandable on-site contact & PO */}
              <div className="form-field-cascade grid grid-cols-1 md:grid-cols-2 gap-4 items-start" style={{ ["--field-delay" as string]: "235ms" }}>
                <button
                  type="button"
                  aria-pressed={useSeparateOnSite}
                  onClick={() => setUseSeparateOnSite((v) => !v)}
                  className={`no-btn-fx w-full flex items-center justify-between gap-3 rounded-xl border-2 px-4 py-3 text-sm font-bold cursor-pointer transition-all ${
                    useSeparateOnSite
                      ? "border-[#0094D4] bg-[#E8F7FE] text-[#006E9E]"
                      : "border-slate-200 bg-slate-50/70 text-slate-700 hover:border-slate-300"
                  }`}
                >
                  <span className="inline-flex items-center gap-2">
                    <UserPlus className="h-4 w-4" aria-hidden="true" />
                    <span>On-site contact</span>
                  </span>
                  <span
                    className={`h-5 w-9 rounded-full p-0.5 transition-colors flex items-center ${
                      useSeparateOnSite ? "bg-[#0094D4] justify-end" : "bg-slate-300 justify-start"
                    }`}
                  >
                    <span className="h-4 w-4 rounded-full bg-white shadow-sm" />
                  </span>
                </button>

                <div>
                  <input
                    id="sc-po"
                    type="text"
                    value={corporatePoNumber}
                    onChange={(e) => setCorporatePoNumber(e.target.value)}
                    placeholder="PO # (optional)"
                    aria-label="Purchase order number"
                    className="w-full rounded-xl border-2 border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#0094D4]"
                  />
                </div>
              </div>

              {useSeparateOnSite && (
                <div className="form-field-cascade grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type="text"
                    value={onSiteContactName}
                    onChange={(e) => setOnSiteContactName(e.target.value)}
                    placeholder="Contact name"
                    className="rounded-xl border-2 border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium focus:outline-none focus:border-[#0094D4]"
                  />
                  <input
                    type="tel"
                    value={onSiteContactPhone}
                    onChange={(e) => setOnSiteContactPhone(e.target.value)}
                    placeholder="Phone"
                    className="rounded-xl border-2 border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium focus:outline-none focus:border-[#0094D4]"
                  />
                  <input
                    type="text"
                    value={onSiteContactRelation}
                    onChange={(e) => setOnSiteContactRelation(e.target.value)}
                    placeholder="Role"
                    className="rounded-xl border-2 border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium focus:outline-none focus:border-[#0094D4]"
                  />
                </div>
              )}

              <div className="pt-4 border-t border-slate-100 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => goToTab(1)}
                    className="inline-flex items-center gap-1.5 px-5 py-3 rounded-xl border-2 border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-bold cursor-pointer"
                  >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    <span>Back</span>
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleSaveDraftClick()}
                    className="inline-flex items-center gap-1.5 px-5 py-3 rounded-xl border-2 border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-bold cursor-pointer disabled:opacity-60"
                  >
                    <Save className="h-4 w-4" aria-hidden="true" />
                    <span>Save</span>
                  </button>
                </div>
                <button
                  type="submit"
                  className="form-btn-shine inline-flex items-center justify-center gap-2 px-8 py-3 rounded-xl text-white text-sm font-bold shadow-lg cursor-pointer hover:brightness-110"
                  style={{
                    backgroundColor: activeTabMeta.color,
                    boxShadow: `0 10px 24px -8px ${activeTabMeta.color}99`,
                  }}
                >
                  <span>Next</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </form>
          )}

          {/* TAB 3 — FILES */}
          {activeTab === 3 && (
            <div
              key="panel-3"
              id="folder-panel-3"
              role="tabpanel"
              aria-labelledby="folder-tab-3"
              className={`${panelAnimClass} space-y-6`}
            >
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragOver(true);
                }}
                onDragLeave={() => setIsDragOver(false)}
                onDrop={handleDrop}
                className={`form-field-cascade rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-all duration-200 ${
                  isDragOver
                    ? "scale-[1.01] border-[#2BB5C0] bg-[#E6FAFC] shadow-inner"
                    : "border-[#2BB5C0]/55 bg-[#F2FCFD] hover:border-[#2BB5C0]"
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept="image/*,.pdf,.dwg,.dxf"
                  className="hidden"
                  onChange={(e) => handleFilesSelected(e.target.files)}
                />
                <div
                  className={`mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#2BB5C0]/15 text-[#1D8A94] ${
                    isDragOver ? "form-drop-icon-hover" : ""
                  }`}
                >
                  <Upload className="h-7 w-7" aria-hidden="true" />
                </div>
                <div className="text-sm font-extrabold text-[#1D8A94]">Drop files here</div>
                <div className="mt-1 mb-5 text-xs font-medium text-slate-500">
                  JPG · PNG · PDF · CAD
                </div>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="form-btn-shine inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#2BB5C0] text-white text-sm font-bold shadow-md cursor-pointer hover:brightness-105"
                >
                  <Upload className="h-4 w-4" aria-hidden="true" />
                  <span>Choose Files</span>
                </button>

                {attachmentNames.length > 0 && (
                  <div className="mt-6 flex flex-wrap justify-center gap-2.5">
                    {attachmentNames.map((file) => (
                      <span
                        key={file.name}
                        className="form-check-pop inline-flex items-center gap-2 rounded-xl bg-white border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-800 shadow-xs"
                      >
                        <FileText className="h-3.5 w-3.5 text-[#2BB5C0]" aria-hidden="true" />
                        <span className="max-w-[180px] truncate">{file.name}</span>
                        <span className="text-slate-400 tabular-nums">{file.sizeLabel}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setAttachmentNames((prev) => prev.filter((f) => f.name !== file.name))
                          }
                          aria-label={`Remove ${file.name}`}
                          className="border-0 bg-transparent p-0 text-slate-400 hover:text-rose-500 cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="form-field-cascade space-y-1.5" style={{ ["--field-delay" as string]: "60ms" }}>
                <label htmlFor="sc-summary" className="block text-[13px] font-bold text-slate-800">
                  Extra notes
                </label>
                <textarea
                  id="sc-summary"
                  rows={3}
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="Anything else..."
                  className="w-full rounded-xl border-2 border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#2BB5C0]"
                />
              </div>

              <div className="pt-4 border-t border-slate-100 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3">
                <button
                  type="button"
                  onClick={() => goToTab(2)}
                  className="inline-flex items-center justify-center gap-1.5 px-5 py-3 rounded-xl border-2 border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-bold cursor-pointer"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  <span>Back</span>
                </button>
                <button
                  type="button"
                  onClick={() => goToTab(4)}
                  className="form-btn-shine inline-flex items-center justify-center gap-2 px-8 py-3 rounded-xl bg-[#2BB5C0] text-white text-sm font-bold shadow-lg cursor-pointer hover:brightness-105"
                  style={{ boxShadow: "0 10px 24px -8px rgba(43,181,192,0.7)" }}
                >
                  <span>Next</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}

          {/* TAB 4 — SEND */}
          {activeTab === 4 && (
            <div
              key="panel-4"
              id="folder-panel-4"
              role="tabpanel"
              aria-labelledby="folder-tab-4"
              className={`${panelAnimClass} space-y-6`}
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="form-field-cascade rounded-2xl bg-slate-50 border border-slate-200 p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-[#0B5AA8]">
                      Details
                    </span>
                    <button
                      type="button"
                      onClick={() => goToTab(1)}
                      className="text-xs font-bold text-[#0B5AA8] hover:underline border-0 bg-transparent cursor-pointer"
                    >
                      Edit
                    </button>
                  </div>
                  <dl className="space-y-2 text-sm m-0">
                    {service.fields.map((f) => {
                      const val = formData[f.name];
                      if (val === undefined || val === null || String(val).trim() === "") return null;
                      const optionLabel = f.options?.find((o) => o.value === String(val))?.label;
                      return (
                        <div key={f.name} className="flex justify-between gap-4">
                          <dt className="text-slate-500 font-medium">{f.label}</dt>
                          <dd className="text-slate-900 font-bold text-right m-0 tabular-nums">
                            {optionLabel || String(val)}
                          </dd>
                        </div>
                      );
                    })}
                    {attachmentNames.length > 0 && (
                      <div className="flex justify-between gap-4 pt-2 border-t border-slate-200">
                        <dt className="text-slate-500 font-medium">Files</dt>
                        <dd className="text-slate-900 font-bold text-right m-0 tabular-nums">
                          {attachmentNames.length}
                        </dd>
                      </div>
                    )}
                  </dl>
                </div>

                <div
                  className="form-field-cascade rounded-2xl bg-slate-50 border border-slate-200 p-5 space-y-3"
                  style={{ ["--field-delay" as string]: "60ms" }}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-[#0094D4]">
                      Contact
                    </span>
                    <button
                      type="button"
                      onClick={() => goToTab(2)}
                      className="text-xs font-bold text-[#0094D4] hover:underline border-0 bg-transparent cursor-pointer"
                    >
                      Edit
                    </button>
                  </div>
                  <dl className="space-y-2 text-sm m-0">
                    <div className="flex justify-between gap-4">
                      <dt className="text-slate-500 font-medium">Name</dt>
                      <dd className="text-slate-900 font-bold m-0">{contactName || "—"}</dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt className="text-slate-500 font-medium">Email</dt>
                      <dd className="text-slate-900 font-bold m-0 break-all">{contactEmail || "—"}</dd>
                    </div>
                    {contactPhone && (
                      <div className="flex justify-between gap-4">
                        <dt className="text-slate-500 font-medium">Phone</dt>
                        <dd className="text-slate-900 font-bold m-0 tabular-nums">{contactPhone}</dd>
                      </div>
                    )}
                    {location && (
                      <div className="flex justify-between gap-4">
                        <dt className="text-slate-500 font-medium">Address</dt>
                        <dd className="text-slate-900 font-bold text-right m-0">{location}</dd>
                      </div>
                    )}
                    {selectedSlotLabel && (
                      <div className="flex justify-between gap-4">
                        <dt className="text-slate-500 font-medium">Slot</dt>
                        <dd className="text-slate-900 font-bold text-right m-0 tabular-nums">
                          {selectedSlotLabel}
                        </dd>
                      </div>
                    )}
                    {corporatePoNumber && (
                      <div className="flex justify-between gap-4">
                        <dt className="text-slate-500 font-medium">PO #</dt>
                        <dd className="text-slate-900 font-mono font-bold text-right m-0">
                          {corporatePoNumber}
                        </dd>
                      </div>
                    )}
                  </dl>
                </div>
              </div>

              {/* Clean toggle consent */}
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  aria-pressed={consentGiven}
                  onClick={() => setConsentGiven((v) => !v)}
                  className={`no-btn-fx inline-flex items-center gap-2 rounded-xl border-2 px-4 py-2.5 text-xs font-bold cursor-pointer transition-all ${
                    consentGiven
                      ? "form-tile-selected border-[#8CC135] bg-[#F4FBE6] text-[#4E7412]"
                      : "border-slate-200 bg-white text-slate-600"
                  }`}
                >
                  <span
                    className={`inline-flex h-4 w-4 items-center justify-center rounded-full ${
                      consentGiven ? "bg-[#8CC135] text-white" : "bg-slate-200"
                    }`}
                  >
                    {consentGiven && <Check className="h-2.5 w-2.5 stroke-[3.5]" />}
                  </span>
                  <span>Okay to contact me</span>
                </button>

                {useSeparateOnSite && (
                  <button
                    type="button"
                    aria-pressed={shareOnSiteWithCrew}
                    onClick={() => setShareOnSiteWithCrew((v) => !v)}
                    className={`no-btn-fx inline-flex items-center gap-2 rounded-xl border-2 px-4 py-2.5 text-xs font-bold cursor-pointer transition-all ${
                      shareOnSiteWithCrew
                        ? "form-tile-selected border-[#33B387] bg-[#ECFDF5] text-[#17684D]"
                        : "border-slate-200 bg-white text-slate-600"
                    }`}
                  >
                    <span
                      className={`inline-flex h-4 w-4 items-center justify-center rounded-full ${
                        shareOnSiteWithCrew ? "bg-[#33B387] text-white" : "bg-slate-200"
                      }`}
                    >
                      {shareOnSiteWithCrew && <Check className="h-2.5 w-2.5 stroke-[3.5]" />}
                    </span>
                    <span>Share on-site contact</span>
                  </button>
                )}
              </div>

              {/* Primary submit CTA with celebratory sparkle burst */}
              <div className="pt-4 border-t border-slate-100 flex flex-col items-center gap-4">
                <div className="relative w-full sm:w-auto flex justify-center">
                  {burstKey > 0 && (
                    <div key={burstKey} className="pointer-events-none absolute inset-0 flex items-center justify-center" aria-hidden="true">
                      {SPARKLES.map((s, idx) => (
                        <span
                          key={idx}
                          className="form-sparkle-dot absolute h-2.5 w-2.5 rounded-full"
                          style={
                            {
                              backgroundColor: s.color,
                              ["--sp-x" as string]: s.x,
                              ["--sp-y" as string]: s.y,
                            } as React.CSSProperties
                          }
                        />
                      ))}
                    </div>
                  )}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleFinalSubmit()}
                    className="form-btn-shine w-full sm:w-auto min-w-[240px] inline-flex items-center justify-center gap-2.5 px-10 py-3.5 rounded-xl text-white text-base font-extrabold shadow-xl cursor-pointer transition-all hover:-translate-y-0.5 hover:brightness-105 disabled:opacity-60"
                    style={{
                      backgroundImage: progressStats.allReady
                        ? "linear-gradient(135deg, #6BA31E 0%, #8CC135 55%, #33B387 100%)"
                        : "linear-gradient(135deg, #0B5AA8 0%, #0094D4 55%, #2BB5C0 100%)",
                      boxShadow: progressStats.allReady
                        ? "0 14px 28px -10px rgba(107,163,30,0.65)"
                        : "0 14px 28px -10px rgba(11,90,168,0.55)",
                    }}
                  >
                    <Send className="h-4 w-4" aria-hidden="true" />
                    <span>{busy ? "Sending..." : "Send Request"}</span>
                  </button>
                </div>

                <div className="flex items-center gap-4 text-xs font-bold text-slate-500">
                  <button
                    type="button"
                    onClick={() => goToTab(3)}
                    className="border-0 bg-transparent text-slate-600 hover:text-slate-900 cursor-pointer"
                  >
                    ← Back
                  </button>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleSaveDraftClick()}
                    className="border-0 bg-transparent text-slate-600 hover:text-slate-900 cursor-pointer disabled:opacity-50"
                  >
                    Save draft
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
