import { useCallback, useEffect, useRef, useState } from "react";
import { App as AntdApp } from "antd";
import {
  CheckCircle2,
  Eye,
  Image as ImageIcon,
  Mail,
  Palette,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  Type,
  Upload,
  X,
} from "lucide-react";
import ServiceCard from "./ServiceCard";
import { SERVICE_CARD_ICONS } from "./serviceCardIcons";
import {
  adminFetchServiceEmailPreview,
  adminFetchServiceEmailStatus,
  adminResetServiceCardConfig,
  adminSaveServiceCardConfig,
  adminUploadServiceCardImage,
  fetchServiceCatalog,
  type ServiceEmailPreviewDto,
  type ServiceEmailStatusDto,
} from "../../lib/serviceCentreApi";
import type { ServiceDefinitionRecord } from "../../../../shared/serviceCentreHelpers";
import {
  SERVICE_CARD_EFFECTS,
  SERVICE_CARD_EFFECT_LABELS,
  SERVICE_CARD_ICON_KEYS,
  getDefaultCardConfig,
  type ServiceCardBgMode,
  type ServiceCardConfig,
  type ServiceCardEffect,
  type ServiceCardIconKey,
} from "../../../../shared/serviceCardConfig";

const COLORWAY_PRESETS: Array<{ label: string; swatch: string; patch: Partial<ServiceCardConfig> }> = [
  {
    label: "Crisp White",
    swatch: "#ffffff",
    patch: {
      backgroundMode: "color", bgColor: "#ffffff", textColor: "#0f172a", line2Color: "#7c8798",
      buttonBgColor: "#0f172a", buttonIconColor: "#ffffff", buttonTextColor: "#0f172a",
    },
  },
  {
    label: "Coral Flame",
    swatch: "linear-gradient(135deg,#ff4d29,#ff9b42)",
    patch: {
      backgroundMode: "gradient", gradientFrom: "#ff4d29", gradientTo: "#ff9b42", gradientAngle: 125,
      textColor: "#ffffff", line2Color: "#ffe2d3", buttonBgColor: "#ffffff", buttonIconColor: "#ff4d29", buttonTextColor: "#ffffff",
    },
  },
  {
    label: "Obsidian",
    swatch: "linear-gradient(135deg,#0b0d11,#272b36)",
    patch: {
      backgroundMode: "gradient", gradientFrom: "#0b0d11", gradientTo: "#272b36", gradientAngle: 130,
      textColor: "#ffffff", line2Color: "#9aa3b2", buttonBgColor: "#ffffff", buttonIconColor: "#111318", buttonTextColor: "#ffffff",
    },
  },
  {
    label: "Deep Teal",
    swatch: "linear-gradient(135deg,#092f3b,#008f7a)",
    patch: {
      backgroundMode: "gradient", gradientFrom: "#092f3b", gradientTo: "#008f7a", gradientAngle: 125,
      textColor: "#ffffff", line2Color: "#b4e7df", buttonBgColor: "#ffffff", buttonIconColor: "#0c3c4b", buttonTextColor: "#ffffff",
    },
  },
  {
    label: "Cobalt Sky",
    swatch: "linear-gradient(135deg,#1d4ed8,#0ea5e9)",
    patch: {
      backgroundMode: "gradient", gradientFrom: "#1d4ed8", gradientTo: "#0ea5e9", gradientAngle: 125,
      textColor: "#ffffff", line2Color: "#cce9ff", buttonBgColor: "#ffffff", buttonIconColor: "#1d4ed8", buttonTextColor: "#ffffff",
    },
  },
  {
    label: "Royal Violet",
    swatch: "linear-gradient(135deg,#4338ca,#7c3aed)",
    patch: {
      backgroundMode: "gradient", gradientFrom: "#4338ca", gradientTo: "#7c3aed", gradientAngle: 125,
      textColor: "#ffffff", line2Color: "#ddd6fe", buttonBgColor: "#ffffff", buttonIconColor: "#4338ca", buttonTextColor: "#ffffff",
    },
  },
  {
    label: "Timber Amber",
    swatch: "linear-gradient(135deg,#78350f,#d97706)",
    patch: {
      backgroundMode: "gradient", gradientFrom: "#78350f", gradientTo: "#d97706", gradientAngle: 130,
      textColor: "#ffffff", line2Color: "#fde68a", buttonBgColor: "#ffffff", buttonIconColor: "#78350f", buttonTextColor: "#ffffff",
    },
  },
];

function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (next: string) => void }) {
  return (
    <label className="block space-y-1">
      <span className="text-[11px] font-semibold text-slate-600">{label}</span>
      <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-2 py-1.5">
        <input
          type="color"
          value={/^#[0-9a-fA-F]{6}$/.test(value) ? value : "#000000"}
          onChange={(e) => onChange(e.target.value)}
          className="h-7 w-8 cursor-pointer rounded border-0 bg-transparent p-0"
        />
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          maxLength={7}
          className="w-full font-mono text-xs text-slate-800 border-0 outline-none bg-transparent"
        />
      </div>
    </label>
  );
}

export default function AdminCardDesigner() {
  const { message } = AntdApp.useApp();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [services, setServices] = useState<ServiceDefinitionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSlug, setSelectedSlug] = useState("");
  const [draft, setDraft] = useState<ServiceCardConfig | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [previewBackdrop, setPreviewBackdrop] = useState<"light" | "dark">("light");

  const [emailStatus, setEmailStatus] = useState<ServiceEmailStatusDto | null>(null);
  const [emailPreview, setEmailPreview] = useState<ServiceEmailPreviewDto | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewRole, setPreviewRole] = useState<"requester" | "company">("requester");
  const [loadingPreview, setLoadingPreview] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [list, smtp] = await Promise.all([
        fetchServiceCatalog(),
        adminFetchServiceEmailStatus().catch(() => null),
      ]);
      setServices(list);
      setEmailStatus(smtp);
      if (list.length > 0) {
        const first = list.find((s) => s.slug === selectedSlug) || list[0];
        setSelectedSlug(first.slug);
        setDraft(first.cardConfig ? { ...first.cardConfig } : getDefaultCardConfig(first.slug, first.title));
      }
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Could not load service cards.");
    } finally {
      setLoading(false);
    }
  }, [message, selectedSlug]);

  useEffect(() => {
    void loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectedService = services.find((s) => s.slug === selectedSlug) || null;

  const handleSelectService = (svc: ServiceDefinitionRecord) => {
    setSelectedSlug(svc.slug);
    setDraft(svc.cardConfig ? { ...svc.cardConfig } : getDefaultCardConfig(svc.slug, svc.title));
    setEmailPreview(null);
  };

  const patchDraft = (patch: Partial<ServiceCardConfig>) => {
    setDraft((prev) => (prev ? { ...prev, ...patch } : prev));
  };

  const handleSave = async () => {
    if (!draft || !selectedSlug) return;
    setSaving(true);
    try {
      const saved = await adminSaveServiceCardConfig(selectedSlug, {
        line1: draft.line1, line2: draft.line2, ctaLabel: draft.ctaLabel, tagline: draft.tagline,
        backgroundMode: draft.backgroundMode, bgColor: draft.bgColor,
        gradientFrom: draft.gradientFrom, gradientTo: draft.gradientTo, gradientAngle: draft.gradientAngle,
        textColor: draft.textColor, line2Color: draft.line2Color,
        buttonBgColor: draft.buttonBgColor, buttonIconColor: draft.buttonIconColor, buttonTextColor: draft.buttonTextColor,
        imageUrl: draft.imageUrl, overlayColor: draft.overlayColor, overlayOpacity: draft.overlayOpacity,
        effect: draft.effect, iconKey: draft.iconKey,
      });
      if (saved) {
        setDraft({ ...saved });
        setServices((prev) => prev.map((s) => (s.slug === selectedSlug ? { ...s, cardConfig: saved } : s)));
        message.success(`Saved card design for ${selectedService?.title || selectedSlug}.`);
      }
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Could not save card design.");
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    if (!selectedSlug) return;
    setSaving(true);
    try {
      const reset = await adminResetServiceCardConfig(selectedSlug);
      if (reset) {
        setDraft({ ...reset });
        setServices((prev) => prev.map((s) => (s.slug === selectedSlug ? { ...s, cardConfig: reset } : s)));
        message.success("Card reset to default preset.");
      }
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Could not reset card design.");
    } finally {
      setSaving(false);
    }
  };

  const handleImageFileChange = async (file: File | null) => {
    if (!file) return;
    setUploading(true);
    try {
      const { imageUrl } = await adminUploadServiceCardImage(file);
      patchDraft({
        backgroundMode: "image", imageUrl,
        textColor: "#ffffff", line2Color: "#e2e8f0",
        buttonBgColor: "#ffffff", buttonIconColor: "#0f172a", buttonTextColor: "#ffffff",
      });
      message.success("Image uploaded. Click Save Card Design to publish it.");
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Image upload failed.");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleOpenEmailPreview = async () => {
    if (!selectedSlug) return;
    setPreviewOpen(true);
    setLoadingPreview(true);
    try {
      const data = await adminFetchServiceEmailPreview(selectedSlug);
      setEmailPreview(data);
      if (data?.smtpStatus) setEmailStatus(data.smtpStatus);
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Could not load email preview.");
    } finally {
      setLoadingPreview(false);
    }
  };

  if (loading) {
    return <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">Loading service card designer...</div>;
  }

  return (
    <div className="space-y-5">
      <div className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${emailStatus?.configured ? "bg-emerald-50 border-emerald-200 text-emerald-950" : "bg-amber-50 border-amber-200 text-amber-950"}`}>
        <div className="flex items-start gap-3">
          <Mail className="w-5 h-5 shrink-0 mt-0.5" />
          <div className="space-y-0.5 text-xs">
            <div className="font-bold text-sm">{emailStatus?.configured ? "SMTP Email Notifications Active" : "SMTP Not Configured Yet (HTML templates ready)"}</div>
            <p className="m-0 opacity-90">{emailStatus?.setupNote}</p>
            {emailStatus?.configured && <div className="pt-1 font-mono text-[11px] opacity-80">Host: {emailStatus.host}:{emailStatus.port} · Company alert: {emailStatus.companyRecipientLabel}</div>}
          </div>
        </div>
        <button type="button" onClick={() => void handleOpenEmailPreview()} className="inline-flex items-center gap-2 shrink-0 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer">
          <Eye className="w-3.5 h-3.5" /><span>Preview HTML Emails</span>
        </button>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5">
        <div className="text-xs font-bold uppercase tracking-wider text-slate-500">Choose a service card to customize ({services.length})</div>
        <div className="flex flex-wrap gap-2">
          {services.map((svc) => {
            const active = svc.slug === selectedSlug;
            const cfg = svc.cardConfig || getDefaultCardConfig(svc.slug, svc.title);
            const dotBg = cfg.backgroundMode === "gradient" ? `linear-gradient(135deg, ${cfg.gradientFrom}, ${cfg.gradientTo})` : cfg.bgColor;
            return (
              <button key={svc.slug} type="button" onClick={() => handleSelectService(svc)} className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${active ? "bg-[#0e4b5d] text-white border-[#0e4b5d] shadow-sm" : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-white"}`}>
                <span className="h-3.5 w-3.5 rounded-full border border-black/15 shrink-0" style={{ background: dotBg }} />
                <span>{svc.title}</span>
              </button>
            );
          })}
        </div>
      </div>

      {selectedService && draft && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <div className="xl:col-span-5 xl:sticky xl:top-4 space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-800">Live Card Preview</span>
                <div className="inline-flex rounded-lg border border-slate-200 overflow-hidden text-[11px] font-semibold">
                  <button type="button" onClick={() => setPreviewBackdrop("light")} className={`px-2.5 py-1 cursor-pointer border-0 ${previewBackdrop === "light" ? "bg-slate-900 text-white" : "bg-white text-slate-600"}`}>Light</button>
                  <button type="button" onClick={() => setPreviewBackdrop("dark")} className={`px-2.5 py-1 cursor-pointer border-0 ${previewBackdrop === "dark" ? "bg-slate-900 text-white" : "bg-white text-slate-600"}`}>Dark</button>
                </div>
              </div>
              <div className={`p-6 sm:p-8 flex items-center justify-center ${previewBackdrop === "dark" ? "bg-slate-900" : "bg-[#f1f3f6]"}`}>
                <div className="w-full max-w-[420px]">
                  <ServiceCard service={selectedService} overrideConfig={draft} previewOnly />
                </div>
              </div>
              <div className="px-4 py-3 bg-slate-50 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                <button type="button" disabled={saving} onClick={() => void handleReset()} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer disabled:opacity-60">
                  <RotateCcw className="w-3.5 h-3.5" /><span>Reset Default</span>
                </button>
                <button type="button" disabled={saving} onClick={() => void handleSave()} className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#00A88F] hover:bg-[#008f7a] text-white text-xs font-bold shadow-sm cursor-pointer disabled:opacity-60">
                  <Save className="w-3.5 h-3.5" /><span>{saving ? "Saving..." : "Save Card Design"}</span>
                </button>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5">
              <div className="text-xs font-bold text-slate-700">Quick Reference Colorways</div>
              <div className="flex flex-wrap gap-2">
                {COLORWAY_PRESETS.map((preset) => (
                  <button key={preset.label} type="button" onClick={() => patchDraft(preset.patch)} className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:border-slate-400 text-[11px] font-semibold text-slate-700 cursor-pointer">
                    <span className="h-4 w-4 rounded-full border border-slate-300" style={{ background: preset.swatch }} />
                    <span>{preset.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="xl:col-span-7 space-y-4">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900"><Type className="w-4 h-4 text-[#0e4b5d]" /><span>Headings &amp; Button Copy</span></div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <label className="space-y-1"><span className="text-xs font-semibold text-slate-700">Line 1 (Bold)</span><input type="text" value={draft.line1} maxLength={48} onChange={(e) => patchDraft({ line1: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm" /></label>
                <label className="space-y-1"><span className="text-xs font-semibold text-slate-700">Line 2 (Lighter / Muted)</span><input type="text" value={draft.line2} maxLength={48} onChange={(e) => patchDraft({ line2: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm" /></label>
                <label className="space-y-1"><span className="text-xs font-semibold text-slate-700">CTA Button Label</span><input type="text" value={draft.ctaLabel} maxLength={28} onChange={(e) => patchDraft({ ctaLabel: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm uppercase" /></label>
                <label className="space-y-1"><span className="text-xs font-semibold text-slate-700">Short Tagline</span><input type="text" value={draft.tagline} maxLength={120} onChange={(e) => patchDraft({ tagline: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm" /></label>
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-bold text-slate-900"><ImageIcon className="w-4 h-4 text-[#0e4b5d]" /><span>Background Style &amp; Full-Card Image</span></div>
                <div className="inline-flex rounded-xl border border-slate-200 overflow-hidden text-xs font-bold">
                  {([["gradient", "Gradient"], ["color", "Solid Color"], ["image", "Full Image"]] as Array<[ServiceCardBgMode, string]>).map(([mode, label]) => (
                    <button key={mode} type="button" onClick={() => patchDraft({ backgroundMode: mode })} className={`px-3 py-1.5 cursor-pointer border-0 ${draft.backgroundMode === mode ? "bg-[#0e4b5d] text-white" : "bg-white text-slate-700 hover:bg-slate-50"}`}>{label}</button>
                  ))}
                </div>
              </div>

              {draft.backgroundMode === "image" && (
                <div className="space-y-3 p-4 rounded-xl bg-slate-50 border border-dashed border-slate-300">
                  <input ref={fileInputRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => void handleImageFileChange(e.target.files?.[0] || null)} />
                  <div className="flex flex-wrap items-center gap-3">
                    <button type="button" disabled={uploading} onClick={() => fileInputRef.current?.click()} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0e4b5d] text-white text-xs font-bold cursor-pointer disabled:opacity-60">
                      <Upload className="w-3.5 h-3.5" /><span>{uploading ? "Uploading..." : draft.imageUrl ? "Replace Image" : "Upload Card Image"}</span>
                    </button>
                    {draft.imageUrl && (
                      <button type="button" onClick={() => patchDraft({ imageUrl: "", backgroundMode: "gradient" })} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-rose-200 bg-white text-rose-700 text-xs font-semibold cursor-pointer">
                        <Trash2 className="w-3.5 h-3.5" /><span>Remove Image</span>
                      </button>
                    )}
                    <span className="text-[11px] text-slate-500">PNG, JPEG, or WebP up to 5MB.</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <ColorField label="Overlay Tint Color" value={draft.overlayColor} onChange={(val) => patchDraft({ overlayColor: val })} />
                    <label className="space-y-1">
                      <span className="text-[11px] font-semibold text-slate-600">Overlay Opacity ({Math.round(draft.overlayOpacity * 100)}%)</span>
                      <input type="range" min={0} max={0.85} step={0.05} value={draft.overlayOpacity} onChange={(e) => patchDraft({ overlayOpacity: Number(e.target.value) })} className="w-full accent-[#0e4b5d] mt-2" />
                    </label>
                  </div>
                </div>
              )}

              {draft.backgroundMode === "gradient" && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <ColorField label="Gradient Start" value={draft.gradientFrom} onChange={(val) => patchDraft({ gradientFrom: val })} />
                  <ColorField label="Gradient End" value={draft.gradientTo} onChange={(val) => patchDraft({ gradientTo: val })} />
                  <label className="space-y-1">
                    <span className="text-[11px] font-semibold text-slate-600">Angle ({draft.gradientAngle}°)</span>
                    <input type="range" min={0} max={360} step={5} value={draft.gradientAngle} onChange={(e) => patchDraft({ gradientAngle: Number(e.target.value) })} className="w-full accent-[#0e4b5d] mt-2.5" />
                  </label>
                </div>
              )}

              {draft.backgroundMode === "color" && (
                <div className="max-w-xs"><ColorField label="Card Background Color" value={draft.bgColor} onChange={(val) => patchDraft({ bgColor: val })} /></div>
              )}
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3.5">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900"><Palette className="w-4 h-4 text-[#0e4b5d]" /><span>Typography &amp; Arrow Button Colors</span></div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                <ColorField label="Line 1 Text" value={draft.textColor} onChange={(val) => patchDraft({ textColor: val })} />
                <ColorField label="Line 2 Muted" value={draft.line2Color} onChange={(val) => patchDraft({ line2Color: val })} />
                <ColorField label="Arrow Circle" value={draft.buttonBgColor} onChange={(val) => patchDraft({ buttonBgColor: val })} />
                <ColorField label="Arrow Icon" value={draft.buttonIconColor} onChange={(val) => patchDraft({ buttonIconColor: val })} />
                <ColorField label="CTA Label" value={draft.buttonTextColor} onChange={(val) => patchDraft({ buttonTextColor: val })} />
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900"><Sparkles className="w-4 h-4 text-[#0e4b5d]" /><span>Animated Card Effect &amp; 3D Icon</span></div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {SERVICE_CARD_EFFECTS.map((effectKey: ServiceCardEffect) => {
                  const meta = SERVICE_CARD_EFFECT_LABELS[effectKey];
                  const active = draft.effect === effectKey;
                  return (
                    <button key={effectKey} type="button" onClick={() => patchDraft({ effect: effectKey })} className={`text-left p-3 rounded-xl border cursor-pointer ${active ? "bg-[#0e4b5d] text-white border-[#0e4b5d]" : "bg-slate-50 text-slate-800 border-slate-200 hover:bg-white"}`}>
                      <div className="flex items-center justify-between gap-2 text-xs font-bold"><span>{meta.label}</span>{active && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}</div>
                      <p className={`mt-1 mb-0 text-[11px] ${active ? "text-cyan-100" : "text-slate-500"}`}>{meta.description}</p>
                    </button>
                  );
                })}
              </div>
              <div className="space-y-2 pt-2 border-t border-slate-100">
                <span className="text-xs font-semibold text-slate-700">Right-side 3D Icon</span>
                <div className="flex flex-wrap gap-2">
                  {SERVICE_CARD_ICON_KEYS.map((key: ServiceCardIconKey) => {
                    const entry = SERVICE_CARD_ICONS[key];
                    const Icon = entry.Icon;
                    const active = draft.iconKey === key;
                    return (
                      <button key={key} type="button" onClick={() => patchDraft({ iconKey: key })} className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${active ? "bg-slate-900 text-white border-slate-900" : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"}`}>
                        <Icon className="w-3.5 h-3.5" /><span>{entry.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>
          </div>
        </div>
      )}

      {previewOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="HTML Email Preview">
          <div className="w-full max-w-4xl max-h-[90vh] flex flex-col bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 m-0">HTML Email Preview — {selectedService?.title}</h3>
                <p className="text-xs text-slate-500 mt-0.5 mb-0">Rendered safely using sample request details (all fields HTML-escaped).</p>
              </div>
              <div className="flex items-center gap-2">
                <div className="inline-flex rounded-xl border border-slate-200 overflow-hidden text-xs font-bold">
                  <button type="button" onClick={() => setPreviewRole("requester")} className={`px-3 py-1.5 border-0 cursor-pointer ${previewRole === "requester" ? "bg-[#0e4b5d] text-white" : "bg-white text-slate-700"}`}>Requester Email</button>
                  <button type="button" onClick={() => setPreviewRole("company")} className={`px-3 py-1.5 border-0 cursor-pointer ${previewRole === "company" ? "bg-[#0e4b5d] text-white" : "bg-white text-slate-700"}`}>Company Alert Email</button>
                </div>
                <button type="button" onClick={() => setPreviewOpen(false)} aria-label="Close email preview" className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"><X className="w-4 h-4" /></button>
              </div>
            </div>
            {loadingPreview ? (
              <div className="p-12 text-center text-sm text-slate-500">Rendering HTML email template...</div>
            ) : emailPreview ? (
              <div className="flex-1 flex flex-col overflow-hidden bg-slate-100">
                <div className="px-5 py-2.5 bg-slate-50 border-b border-slate-200 text-xs text-slate-700">
                  <span className="font-bold text-slate-500 mr-2">Subject:</span>
                  <span className="font-semibold">{previewRole === "requester" ? emailPreview.requester.subject : emailPreview.company.subject}</span>
                </div>
                <iframe
                  title={`${previewRole} email HTML preview`}
                  sandbox=""
                  className="flex-1 w-full min-h-[520px] border-0 bg-slate-100"
                  srcDoc={previewRole === "requester" ? emailPreview.requester.html : emailPreview.company.html}
                />
              </div>
            ) : (
              <div className="p-10 text-center text-sm text-rose-600">Unable to render preview.</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
