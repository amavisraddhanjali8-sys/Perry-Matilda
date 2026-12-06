import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Button,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  Slider,
  Spin,
  Switch,
  Tag,
  message,
} from "antd";
import {
  ArrowDownOutlined,
  ArrowUpOutlined,
  DeleteOutlined,
  EditOutlined,
  PlusOutlined,
  ReloadOutlined,
  SaveOutlined,
  SendOutlined,
} from "@ant-design/icons";
import AxiosConfig from "../Context/AxiosConfig";
import { useAuth } from "../Context/AuthContext";
import { isAdminPublisherRole } from "../../../shared/roleHelpers";
import TopPromoRibbon, { TOP_RIBBON_UPDATED_EVENT } from "./furnish/TopPromoRibbon";
import { AD_APPROVALS_UPDATED_EVENT } from "./AdApprovalQueuePanel";
import {
  DEFAULT_TOP_RIBBON_CMS,
  TOP_RIBBON_CATEGORY_OPTIONS,
  TOP_RIBBON_SPEED_PRESETS,
  TOP_RIBBON_THEME_PRESETS,
  normalizeTopRibbonCms,
  normalizeTopRibbonItem,
  type TopRibbonCategory,
  type TopRibbonCmsPayload,
  type TopRibbonItem,
} from "../../../shared/topRibbonHelpers";
import { moveArrayItemToIndex } from "../../../shared/aboutContentHelpers";

const CTA_ROUTE_PRESETS = [
  { label: "Shop Furniture & Showroom (/shop)", value: "/shop" },
  { label: "Architectural Systems (/products)", value: "/products" },
  { label: "Request Free Quote / Site Visit (/request-quote)", value: "/request-quote" },
  { label: "Contact & Trade Desk (/contact)", value: "/contact" },
  { label: "About & Warranty (/about)", value: "/about" },
  { label: "Inspiration Blog (/blogs)", value: "/blogs" },
];

const QUICK_TEMPLATES: Array<Omit<TopRibbonItem, "id" | "sortOrder">> = [
  {
    category: "DELIVERY",
    badge: "FREE DELIVERY",
    message: "Free Islandwide White-Glove Delivery on orders above LKR 150,000 ($450)",
    ctaLabel: "Shop Now",
    ctaUrl: "/shop",
    isActive: true,
  },
  {
    category: "PROMOTION",
    badge: "FLASH PROMO",
    message: "Enjoy 20% Off Signature Sofas & Dining Tables — Use code",
    promoCode: "PERRY20",
    ctaLabel: "Redeem Code",
    ctaUrl: "/shop",
    isActive: true,
  },
  {
    category: "SERVICE",
    badge: "FREE SITE VISIT",
    message: "Book a Complimentary On-Site Laser Measurement & 3D Architectural Layout",
    ctaLabel: "Schedule Visit",
    ctaUrl: "/request-quote",
    isActive: true,
  },
];

const CATEGORY_TAG_COLOR: Record<TopRibbonCategory, string> = {
  DELIVERY: "green",
  PROMOTION: "volcano",
  SERVICE: "cyan",
  WARRANTY: "purple",
  ANNOUNCEMENT: "geekblue",
};

export default function TopRibbonEditor() {
  const { user } = useAuth();
  const isAdmin = isAdminPublisherRole(user?.role);

  const [msgApi, msgContextHolder] = message.useMessage();
  const [config, setConfig] = useState<TopRibbonCmsPayload>(DEFAULT_TOP_RIBBON_CMS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Modal state for Add / Edit ribbon announcement
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftCategory, setDraftCategory] = useState<TopRibbonCategory>("DELIVERY");
  const [draftBadge, setDraftBadge] = useState("FREE DELIVERY");
  const [draftMessage, setDraftMessage] = useState("");
  const [draftPromoCode, setDraftPromoCode] = useState("");
  const [draftCtaLabel, setDraftCtaLabel] = useState("Explore");
  const [draftCtaUrl, setDraftCtaUrl] = useState("/shop");
  const [draftActive, setDraftActive] = useState(true);

  const fetchRibbon = useCallback(async () => {
    try {
      setLoading(true);
      const res = await AxiosConfig.get<{ data?: Partial<TopRibbonCmsPayload> }>("/api/top-ribbon", {
        headers: { "x-no-cache": "true" },
      });
      if (res.data?.data) {
        setConfig(normalizeTopRibbonCms(res.data.data, DEFAULT_TOP_RIBBON_CMS));
      }
    } catch {
      msgApi.error("Could not load top navbar ribbon settings.");
    } finally {
      setLoading(false);
    }
  }, [msgApi]);

  useEffect(() => {
    void fetchRibbon();
    const handleLiveUpdate = (evt: Event) => {
      const customEvt = evt as CustomEvent<Partial<TopRibbonCmsPayload> | undefined>;
      if (customEvt.detail) {
        setConfig(normalizeTopRibbonCms(customEvt.detail, DEFAULT_TOP_RIBBON_CMS));
      } else {
        void fetchRibbon();
      }
    };
    window.addEventListener(TOP_RIBBON_UPDATED_EVENT, handleLiveUpdate);
    return () => {
      window.removeEventListener(TOP_RIBBON_UPDATED_EVENT, handleLiveUpdate);
    };
  }, [fetchRibbon]);

  const activeCount = useMemo(
    () => config.items.filter((i) => i.isActive).length,
    [config.items]
  );

  const persistRibbonConfig = async (
    nextPayload: TopRibbonCmsPayload,
    successNotice = "Top navbar ribbon published!"
  ) => {
    try {
      setSaving(true);
      const normalized = normalizeTopRibbonCms(nextPayload, DEFAULT_TOP_RIBBON_CMS);
      const res = await AxiosConfig.put<{
        status?: string;
        requiresApproval?: boolean;
        message?: string;
        data?: Partial<TopRibbonCmsPayload>;
      }>("/api/top-ribbon", normalized);

      if (res.status === 202 || res.data?.requiresApproval) {
        // Keep proposed draft visible in editor for preview while Administrator reviews
        setConfig(normalized);
        window.dispatchEvent(new CustomEvent(AD_APPROVALS_UPDATED_EVENT));
        msgApi.info(
          res.data?.message ||
            "Submitted for Administrator approval. It will go live on the storefront once approved."
        );
        return;
      }

      const saved = normalizeTopRibbonCms(
        res.data?.data || normalized,
        DEFAULT_TOP_RIBBON_CMS
      );
      setConfig(saved);
      window.dispatchEvent(new CustomEvent(TOP_RIBBON_UPDATED_EVENT, { detail: saved }));
      msgApi.success(successNotice);
    } catch {
      msgApi.error("Failed to save top navbar ribbon settings.");
    } finally {
      setSaving(false);
    }
  };

  const openAddModal = (template?: Omit<TopRibbonItem, "id" | "sortOrder">) => {
    setEditingId(null);
    if (template) {
      setDraftCategory(template.category);
      setDraftBadge(template.badge);
      setDraftMessage(template.message);
      setDraftPromoCode(template.promoCode || "");
      setDraftCtaLabel(template.ctaLabel || "");
      setDraftCtaUrl(template.ctaUrl || "/shop");
      setDraftActive(template.isActive);
    } else {
      setDraftCategory("DELIVERY");
      setDraftBadge("FREE DELIVERY");
      setDraftMessage("");
      setDraftPromoCode("");
      setDraftCtaLabel("Shop Now");
      setDraftCtaUrl("/shop");
      setDraftActive(true);
    }
    setModalOpen(true);
  };

  const openEditModal = (item: TopRibbonItem) => {
    setEditingId(item.id);
    setDraftCategory(item.category);
    setDraftBadge(item.badge);
    setDraftMessage(item.message);
    setDraftPromoCode(item.promoCode || "");
    setDraftCtaLabel(item.ctaLabel || "");
    setDraftCtaUrl(item.ctaUrl || "/shop");
    setDraftActive(item.isActive);
    setModalOpen(true);
  };

  const handleSaveModal = async () => {
    if (!draftMessage.trim()) {
      msgApi.warning("Please enter the promotion or service message.");
      return;
    }

    const nextItem = normalizeTopRibbonItem(
      {
        id: editingId || `ribbon-${Date.now()}`,
        category: draftCategory,
        badge: draftBadge,
        message: draftMessage,
        promoCode: draftPromoCode,
        ctaLabel: draftCtaLabel,
        ctaUrl: draftCtaUrl,
        isActive: draftActive,
        sortOrder: editingId
          ? config.items.findIndex((i) => i.id === editingId)
          : config.items.length,
      },
      config.items.length
    );

    const nextItems = editingId
      ? config.items.map((item) => (item.id === editingId ? nextItem : item))
      : [...config.items, nextItem];

    setModalOpen(false);
    await persistRibbonConfig(
      { ...config, items: nextItems },
      editingId ? "Ribbon item updated and published live!" : "New promotion/service item published live!"
    );
  };

  const handleToggleItemActive = async (itemId: string, isActive: boolean) => {
    const nextConfig: TopRibbonCmsPayload = {
      ...config,
      items: config.items.map((item) =>
        item.id === itemId ? { ...item, isActive } : item
      ),
    };
    setConfig(nextConfig);
    await persistRibbonConfig(
      nextConfig,
      isActive ? "Announcement enabled on live ribbon." : "Announcement paused."
    );
  };

  const handleDeleteItem = async (itemId: string) => {
    const nextConfig: TopRibbonCmsPayload = {
      ...config,
      items: config.items.filter((item) => item.id !== itemId),
    };
    setConfig(nextConfig);
    await persistRibbonConfig(nextConfig, "Ribbon announcement removed live.");
  };

  const handleMoveItem = (fromIdx: number, toIdx: number) => {
    const reordered = moveArrayItemToIndex(config.items, fromIdx, toIdx).map((item, idx) => ({
      ...item,
      sortOrder: idx,
    }));
    setConfig((prev) => ({ ...prev, items: reordered }));
  };

  return (
    <div className="space-y-5">
      {msgContextHolder}

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <Spin size="large" />
        </div>
      ) : (
        <>
          {/* Live Right-to-Left Ribbon Preview */}
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
            <div className="px-4 sm:px-5 py-3.5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900 m-0">
                  Top Navbar Promotion & Service Ribbon (Right → Left Marquee)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5 mb-0">
                  {isAdmin
                    ? "Admin Mode: Speed, theme, and announcement changes publish directly to the live navbar."
                    : "Advertising Mode: Configure ribbon speed and announcements, then submit for Administrator approval."}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Tag color={config.enabled && activeCount > 0 ? "green" : "default"}>
                  {config.enabled && activeCount > 0 ? `${activeCount} Active` : "Hidden"}
                </Tag>
                <Button
                  icon={<ReloadOutlined />}
                  size="small"
                  onClick={() => void fetchRibbon()}
                >
                  Reset to Live
                </Button>
                <Button
                  type="primary"
                  icon={isAdmin ? <SaveOutlined /> : <SendOutlined />}
                  loading={saving}
                  onClick={() => void persistRibbonConfig(config)}
                  style={{ background: "#0e4b5d", borderColor: "#0e4b5d" }}
                >
                  {isAdmin ? "Publish Ribbon Live" : "Submit for Admin Approval"}
                </Button>
              </div>
            </div>

            <div className="p-4 sm:p-5 bg-slate-50/70 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Draft / Live Preview (Flows Right to Left at {config.speedSeconds}s loop)
                </span>
              </div>
              <div className="rounded-lg overflow-hidden border border-slate-300 shadow-xs bg-white">
                {config.enabled && activeCount > 0 ? (
                  <TopPromoRibbon overrideConfig={config} previewMode />
                ) : (
                  <div className="h-9 flex items-center justify-center text-xs text-slate-500 bg-slate-100">
                    Top navbar ribbon is currently disabled or has no active items.
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Global Display, Speed & Theme Settings */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold text-slate-900 m-0">
                Flow Speed, Behavior & Colors
              </h3>
              <div className="flex flex-wrap items-center gap-5">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <span>Show Top Ribbon</span>
                  <Switch
                    checked={config.enabled}
                    onChange={(enabled) => setConfig((prev) => ({ ...prev, enabled }))}
                  />
                </label>
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <span>Pause on Hover</span>
                  <Switch
                    checked={config.pauseOnHover}
                    onChange={(pauseOnHover) => setConfig((prev) => ({ ...prev, pauseOnHover }))}
                  />
                </label>
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <span>Allow Close Button</span>
                  <Switch
                    checked={config.dismissible}
                    onChange={(dismissible) => setConfig((prev) => ({ ...prev, dismissible }))}
                  />
                </label>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Speed slider + exact numeric input + presets */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <span className="text-xs font-semibold text-slate-700 block">
                      Right-to-Left Flow Speed (Lower = Faster)
                    </span>
                    <span className="text-[11px] text-slate-400">
                      Adjust between 8s (fastest) and 120s (slowest)
                    </span>
                  </div>
                  <InputNumber
                    size="small"
                    min={8}
                    max={120}
                    step={1}
                    value={config.speedSeconds}
                    addonAfter="sec"
                    onChange={(val) =>
                      setConfig((prev) => ({
                        ...prev,
                        speedSeconds: typeof val === "number" ? val : prev.speedSeconds,
                      }))
                    }
                    className="w-28"
                  />
                </div>
                <Slider
                  min={8}
                  max={120}
                  step={1}
                  value={config.speedSeconds}
                  onChange={(speedSeconds) =>
                    setConfig((prev) => ({ ...prev, speedSeconds }))
                  }
                />
                <div className="flex flex-wrap gap-1.5">
                  {TOP_RIBBON_SPEED_PRESETS.map((preset) => (
                    <button
                      key={preset.seconds}
                      type="button"
                      onClick={() =>
                        setConfig((prev) => ({ ...prev, speedSeconds: preset.seconds }))
                      }
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border cursor-pointer transition-colors ${
                        config.speedSeconds === preset.seconds
                          ? "bg-[#0e4b5d] text-white border-[#0e4b5d]"
                          : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-white"
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Colors */}
              <div className="space-y-2.5">
                <span className="text-xs font-semibold text-slate-700 block">
                  Ribbon Theme & Accent Colors
                </span>
                <div className="flex flex-wrap gap-2">
                  {TOP_RIBBON_THEME_PRESETS.map((preset) => (
                    <button
                      key={preset.name}
                      type="button"
                      onClick={() =>
                        setConfig((prev) => ({
                          ...prev,
                          backgroundColor: preset.backgroundColor,
                          textColor: preset.textColor,
                          accentColor: preset.accentColor,
                        }))
                      }
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold border border-slate-200 bg-slate-50 hover:bg-white text-slate-700 cursor-pointer"
                    >
                      <span
                        className="w-3 h-3 rounded-full border border-black/15"
                        style={{ backgroundColor: preset.backgroundColor }}
                      />
                      <span>{preset.name}</span>
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-3 gap-3 pt-1">
                  <label className="text-[11px] text-slate-600 space-y-1 block">
                    <span className="font-semibold block">Background</span>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="color"
                        value={config.backgroundColor}
                        onChange={(e) =>
                          setConfig((prev) => ({ ...prev, backgroundColor: e.target.value }))
                        }
                        className="w-7 h-7 rounded border border-slate-300 cursor-pointer"
                      />
                      <Input
                        size="small"
                        value={config.backgroundColor}
                        onChange={(e) =>
                          setConfig((prev) => ({ ...prev, backgroundColor: e.target.value }))
                        }
                      />
                    </div>
                  </label>
                  <label className="text-[11px] text-slate-600 space-y-1 block">
                    <span className="font-semibold block">Text</span>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="color"
                        value={config.textColor}
                        onChange={(e) =>
                          setConfig((prev) => ({ ...prev, textColor: e.target.value }))
                        }
                        className="w-7 h-7 rounded border border-slate-300 cursor-pointer"
                      />
                      <Input
                        size="small"
                        value={config.textColor}
                        onChange={(e) =>
                          setConfig((prev) => ({ ...prev, textColor: e.target.value }))
                        }
                      />
                    </div>
                  </label>
                  <label className="text-[11px] text-slate-600 space-y-1 block">
                    <span className="font-semibold block">Accent / Links</span>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="color"
                        value={config.accentColor}
                        onChange={(e) =>
                          setConfig((prev) => ({ ...prev, accentColor: e.target.value }))
                        }
                        className="w-7 h-7 rounded border border-slate-300 cursor-pointer"
                      />
                      <Input
                        size="small"
                        value={config.accentColor}
                        onChange={(e) =>
                          setConfig((prev) => ({ ...prev, accentColor: e.target.value }))
                        }
                      />
                    </div>
                  </label>
                </div>
              </div>
            </div>
          </div>

          {/* Promotions, Free Delivery & Services Items */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 m-0">
                  Ribbon Announcements ({config.items.length})
                </h3>
                <p className="text-xs text-slate-500 mt-0.5 mb-0">
                  Configure Free Delivery details, discount promo codes, free site visits, and B2B notices.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {QUICK_TEMPLATES.map((tpl) => (
                  <Button
                    key={tpl.badge}
                    size="small"
                    onClick={() => openAddModal(tpl)}
                  >
                    + {tpl.badge}
                  </Button>
                ))}
                <Button
                  type="primary"
                  icon={<PlusOutlined />}
                  onClick={() => openAddModal()}
                  style={{ background: "#0e4b5d", borderColor: "#0e4b5d" }}
                >
                  Add Item
                </Button>
              </div>
            </div>

            {config.items.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 py-10 text-center space-y-2">
                <p className="text-xs text-slate-500 m-0">
                  No ribbon announcements configured yet.
                </p>
                <Button
                  type="primary"
                  icon={<PlusOutlined />}
                  onClick={() => openAddModal()}
                  style={{ background: "#0e4b5d", borderColor: "#0e4b5d" }}
                >
                  Add First Promotion or Delivery Detail
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                {config.items.map((item, idx) => (
                  <div
                    key={item.id}
                    className={`rounded-xl border p-3.5 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 transition-colors ${
                      item.isActive
                        ? "border-slate-200 bg-white"
                        : "border-amber-200 bg-amber-50/40"
                    }`}
                  >
                    <div className="space-y-1.5 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Tag color={CATEGORY_TAG_COLOR[item.category]} className="m-0 text-[10px] font-bold">
                          {item.category}
                        </Tag>
                        <span className="text-xs font-bold text-[#0e4b5d] uppercase tracking-wider">
                          {item.badge}
                        </span>
                        {item.promoCode && (
                          <code className="text-[11px] font-mono font-bold px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 text-[#c85a32]">
                            {item.promoCode}
                          </code>
                        )}
                        {!item.isActive && (
                          <Tag color="gold" className="m-0 text-[10px]">
                            Paused
                          </Tag>
                        )}
                      </div>
                      <p className="text-xs sm:text-sm font-medium text-slate-800 m-0">
                        {item.message}
                      </p>
                      {(item.ctaLabel || item.ctaUrl) && (
                        <div className="text-[11px] text-slate-500 font-mono">
                          Link: {item.ctaLabel || "CTA"} → {item.ctaUrl || "/shop"}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <Switch
                        size="small"
                        checked={item.isActive}
                        onChange={(checked) => void handleToggleItemActive(item.id, checked)}
                      />
                      <Button
                        size="small"
                        icon={<ArrowUpOutlined />}
                        disabled={idx === 0}
                        onClick={() => handleMoveItem(idx, idx - 1)}
                        aria-label="Move up"
                      />
                      <Button
                        size="small"
                        icon={<ArrowDownOutlined />}
                        disabled={idx === config.items.length - 1}
                        onClick={() => handleMoveItem(idx, idx + 1)}
                        aria-label="Move down"
                      />
                      <Button
                        size="small"
                        icon={<EditOutlined />}
                        onClick={() => openEditModal(item)}
                      >
                        Edit
                      </Button>
                      <Popconfirm
                        title={
                          isAdmin
                            ? "Delete this ribbon item immediately?"
                            : "Submit deletion for Administrator approval?"
                        }
                        okText={isAdmin ? "Delete" : "Submit"}
                        cancelText="Cancel"
                        onConfirm={() => void handleDeleteItem(item.id)}
                      >
                        <Button size="small" danger icon={<DeleteOutlined />} />
                      </Popconfirm>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {/* Add / Edit Item Modal */}
      <Modal
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={() => void handleSaveModal()}
        okText={
          isAdmin
            ? editingId
              ? "Update & Publish Live"
              : "Add & Publish Live"
            : "Submit for Admin Approval"
        }
        confirmLoading={saving}
        title={
          editingId
            ? "Edit Top Ribbon Promotion / Service"
            : "Add Top Ribbon Promotion / Service"
        }
        okButtonProps={{ style: { background: "#0e4b5d", borderColor: "#0e4b5d" } }}
      >
        <div className="space-y-4 pt-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Category
              </label>
              <Select
                className="w-full"
                value={draftCategory}
                onChange={(val: TopRibbonCategory) => {
                  setDraftCategory(val);
                  const found = TOP_RIBBON_CATEGORY_OPTIONS.find((o) => o.value === val);
                  if (found && !editingId) {
                    setDraftBadge(found.defaultBadge);
                  }
                }}
                options={TOP_RIBBON_CATEGORY_OPTIONS.map((opt) => ({
                  value: opt.value,
                  label: opt.label,
                }))}
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Highlight Label (e.g. FREE DELIVERY)
              </label>
              <Input
                value={draftBadge}
                maxLength={32}
                onChange={(e) => setDraftBadge(e.target.value)}
                placeholder="FREE DELIVERY"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-700 block mb-1">
              Promotion / Delivery / Service Details
            </label>
            <Input.TextArea
              rows={2}
              maxLength={220}
              value={draftMessage}
              onChange={(e) => setDraftMessage(e.target.value)}
              placeholder="Complimentary islandwide delivery & setup on orders over LKR 150,000 ($450)"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Promo / Coupon Code (optional)
              </label>
              <Input
                value={draftPromoCode}
                maxLength={24}
                onChange={(e) => setDraftPromoCode(e.target.value.toUpperCase())}
                placeholder="FURNISH30"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Link Text (optional)
              </label>
              <Input
                value={draftCtaLabel}
                maxLength={40}
                onChange={(e) => setDraftCtaLabel(e.target.value)}
                placeholder="Shop Collection"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-700 block mb-1">
              Destination Page / URL
            </label>
            <div className="space-y-2">
              <Select
                className="w-full"
                placeholder="Choose quick destination"
                value={
                  CTA_ROUTE_PRESETS.some((p) => p.value === draftCtaUrl)
                    ? draftCtaUrl
                    : undefined
                }
                onChange={(val) => setDraftCtaUrl(val)}
                options={CTA_ROUTE_PRESETS}
                allowClear
              />
              <Input
                value={draftCtaUrl}
                onChange={(e) => setDraftCtaUrl(e.target.value)}
                placeholder="/shop or /request-quote"
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="text-xs font-semibold text-slate-700">
              Active on Storefront Ribbon
            </span>
            <Switch checked={draftActive} onChange={setDraftActive} />
          </div>
        </div>
      </Modal>
    </div>
  );
}
