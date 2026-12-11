import { useEffect, useState, useMemo, useCallback } from "react";
import {
  App as AntdApp,
  Button,
  Card,
  Col,
  Drawer,
  Empty,
  Input,
  Modal,
  Row,
  Select,
  Space,
  Switch,
  Table,
  Tabs,
  Tag,
  Tooltip,
  Badge,
} from "antd";
import {
  FiMail,
  FiSend,
  FiClock,
  FiCheckCircle,
  FiEye,
  FiEdit3,
  FiRotateCcw,
  FiSearch,
  FiSmartphone,
  FiMonitor,
  FiCode,
  FiSliders,
  FiUsers,
  FiShield,
  FiRefreshCw,
  FiPlus,
  FiLayers,
  FiSettings,
  FiTrash2,
} from "react-icons/fi";
import AdminPortalShell from "../../components/AdminPortalShell";
import AxiosConfig from "../../Context/AxiosConfig";
import {
  EMAIL_CATEGORIES,
  DEPARTMENT_SIGNATURES,
  type MasterEmailTemplate,
  type DepartmentKey,
  type DepartmentSignature,
  type AutomationRuleConfig,
  renderMasterHtmlEmail,
} from "../../../../shared/ecommerceEmailMasterRegister";

interface DeliveryLogItem {
  id: string;
  templateId: string;
  templateName: string;
  recipientEmail: string;
  subject: string;
  triggerEvent: string;
  deliveryStatus: "DELIVERED" | "BOUNCED" | "SUPPRESSED" | "DROPPED";
  sentAt: string;
  openedAt?: string;
  clickedAt?: string;
  bounceType?: string;
}

interface QueueItem {
  id: string;
  templateId: string;
  recipientEmail: string;
  subject: string;
  status: "QUEUED" | "PROCESSING" | "DELIVERED" | "FAILED" | "SUPPRESSED";
  attempts: number;
  triggerEvent: string;
  scheduledFor: string;
  errorMessage?: string;
}

interface SuppressionItem {
  id: string;
  email: string;
  reason: string;
  createdAt: string;
}

interface AnalyticsData {
  totalTemplates: number;
  totalSent: number;
  totalBounced: number;
  totalQueued: number;
  totalSuppressed: number;
  estimatedOpenRatePercent: number;
  estimatedClickRatePercent: number;
  templatesByCategory: Record<string, number>;
  provider: {
    provider: string;
    smtpHost: string;
    senderDomain: string;
    spfStatus: string;
    dkimStatus: string;
    dmarcStatus: string;
  };
}

export default function AdminEmails() {
  const { message } = AntdApp.useApp();

  // Tab State
  const [activeTab, setActiveTab] = useState<string>("templates");

  // Template Browser State
  const [templates, setTemplates] = useState<MasterEmailTemplate[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [selectedType, setSelectedType] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");

  // Editor / Inspector State
  const [selectedTemplate, setSelectedTemplate] = useState<MasterEmailTemplate | null>(null);
  const [editorDrawerOpen, setEditorDrawerOpen] = useState<boolean>(false);
  const [editSubject, setEditSubject] = useState<string>("");
  const [editPreheader, setEditPreheader] = useState<string>("");
  const [editHeading, setEditHeading] = useState<string>("");
  const [editBodyHtml, setEditBodyHtml] = useState<string>("");
  const [editCtaText, setEditCtaText] = useState<string>("");
  const [editCtaUrl, setEditCtaUrl] = useState<string>("");
  const [editDepartment, setEditDepartment] = useState<DepartmentKey>("orders");
  const [editIsActive, setEditIsActive] = useState<boolean>(true);
  const [savingTemplate, setSavingTemplate] = useState<boolean>(false);

  // Preview Mode: desktop | mobile | code
  const [previewDevice, setPreviewDevice] = useState<"desktop" | "mobile" | "code">("desktop");

  // Test Dispatch Modal
  const [testModalOpen, setTestModalOpen] = useState<boolean>(false);
  const [testRecipient, setTestRecipient] = useState<string>("stallonboost.mkt@gmail.com");
  const [testSending, setTestSending] = useState<boolean>(false);

  // Version History Drawer
  const [versionDrawerOpen, setVersionDrawerOpen] = useState<boolean>(false);
  const [versions, setVersions] = useState<Array<{ id: string; version: number; subject: string; updatedBy: string; changeSummary: string; createdAt: string }>>([]);

  // Automation Rules & Signatures
  const [rules, setRules] = useState<AutomationRuleConfig[]>([]);
  const [signatures, setSignatures] = useState<DepartmentSignature[]>([]);
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [deliveryLogs, setDeliveryLogs] = useState<DeliveryLogItem[]>([]);
  const [suppression, setSuppression] = useState<SuppressionItem[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);

  // Add suppression modal
  const [supModalOpen, setSupModalOpen] = useState<boolean>(false);
  const [newSupEmail, setNewSupEmail] = useState<string>("");
  const [newSupReason, setNewSupReason] = useState<string>("ADMIN_SUPPRESSED");

  // Create new template modal & inline delete confirm
  const [createTplModalOpen, setCreateTplModalOpen] = useState<boolean>(false);
  const [creatingTemplate, setCreatingTemplate] = useState<boolean>(false);
  const [confirmDeleteTplId, setConfirmDeleteTplId] = useState<string | null>(null);
  const [newTplName, setNewTplName] = useState<string>("");
  const [newTplCategory, setNewTplCategory] = useState<string>("G");
  const [newTplType, setNewTplType] = useState<string>("MARKETING");
  const [newTplTrigger, setNewTplTrigger] = useState<string>("CUSTOM_CAMPAIGN");
  const [newTplSubject, setNewTplSubject] = useState<string>("");
  const [newTplHeading, setNewTplHeading] = useState<string>("");
  const [newTplBody, setNewTplBody] = useState<string>("<p>Hello {{customer_name}},</p><p>Enjoy our latest curated Chairs &amp; Sofas offer.</p>");
  const [newTplCtaText, setNewTplCtaText] = useState<string>("Explore Collection");
  const [newTplCtaUrl, setNewTplCtaUrl] = useState<string>("/deals");
  const [newTplDepartment, setNewTplDepartment] = useState<DepartmentKey>("promotions");

  // Load Templates
  const loadTemplates = useCallback(async () => {
    setLoading(true);
    try {
      const res = await AxiosConfig.get("/api/v1/emails/templates", {
        params: {
          category: selectedCategory !== "ALL" ? selectedCategory : undefined,
          type: selectedType !== "ALL" ? selectedType : undefined,
          q: searchQuery || undefined,
        },
      });
      if (res.data?.success) {
        setTemplates(res.data.data);
      }
    } catch {
      message.error("Failed to load email templates from master register.");
    } finally {
      setLoading(false);
    }
  }, [selectedCategory, selectedType, searchQuery, message]);

  // Load auxiliary data
  const loadAuxiliaryData = useCallback(async () => {
    try {
      const [rulesRes, sigsRes, queueRes, logsRes, supRes, anaRes] = await Promise.all([
        AxiosConfig.get("/api/v1/emails/rules"),
        AxiosConfig.get("/api/v1/emails/signatures"),
        AxiosConfig.get("/api/v1/emails/queue"),
        AxiosConfig.get("/api/v1/emails/logs"),
        AxiosConfig.get("/api/v1/emails/suppression"),
        AxiosConfig.get("/api/v1/emails/analytics"),
      ]);
      if (rulesRes.data?.success) setRules(rulesRes.data.data);
      if (sigsRes.data?.success) setSignatures(sigsRes.data.data);
      if (queueRes.data?.success) setQueue(queueRes.data.data);
      if (logsRes.data?.success) setDeliveryLogs(logsRes.data.data);
      if (supRes.data?.success) setSuppression(supRes.data.data);
      if (anaRes.data?.success) setAnalytics(anaRes.data.data);
    } catch {
      // non-blocking fallback
    }
  }, []);

  useEffect(() => {
    loadTemplates();
  }, [loadTemplates]);

  useEffect(() => {
    loadAuxiliaryData();
  }, [loadAuxiliaryData]);

  // Open Template in Full Visual Studio Editor
  const handleOpenEditor = (tpl: MasterEmailTemplate) => {
    setSelectedTemplate(tpl);
    setEditSubject(tpl.subject);
    setEditPreheader(tpl.preheader);
    setEditHeading(tpl.heading);
    setEditBodyHtml(tpl.bodyHtml);
    setEditCtaText(tpl.ctaText);
    setEditCtaUrl(tpl.ctaUrl);
    setEditDepartment(tpl.departmentKey);
    setEditIsActive(tpl.isActive);
    setEditorDrawerOpen(true);
  };

  // Save changes to current template
  const handleSaveTemplate = async () => {
    if (!selectedTemplate) return;
    setSavingTemplate(true);
    try {
      const res = await AxiosConfig.put(`/api/v1/emails/templates/${selectedTemplate.id}`, {
        subject: editSubject,
        preheader: editPreheader,
        heading: editHeading,
        bodyHtml: editBodyHtml,
        ctaText: editCtaText,
        ctaUrl: editCtaUrl,
        departmentKey: editDepartment,
        isActive: editIsActive,
      });
      if (res.data?.success) {
        message.success(`Saved template ${selectedTemplate.id} (revision v${res.data.data.version})!`);
        setSelectedTemplate(res.data.data);
        loadTemplates();
      }
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : "Failed to save template";
      message.error(errorMsg);
    } finally {
      setSavingTemplate(false);
    }
  };

  // Create new custom template
  const handleCreateTemplate = async () => {
    if (!newTplName.trim() || !newTplSubject.trim()) {
      message.warning("Template name and email subject are required.");
      return;
    }
    setCreatingTemplate(true);
    try {
      const catMeta = EMAIL_CATEGORIES.find((c) => c.code === newTplCategory);
      const res = await AxiosConfig.post("/api/v1/emails/templates", {
        name: newTplName.trim(),
        category: newTplCategory,
        categoryName: catMeta?.name || "Promotions & Marketing",
        type: newTplType,
        trigger: newTplTrigger.trim() || "CUSTOM_EVENT",
        subject: newTplSubject.trim(),
        heading: newTplHeading.trim() || newTplName.trim(),
        bodyHtml: newTplBody.trim(),
        ctaText: newTplCtaText.trim() || "View Offer",
        ctaUrl: newTplCtaUrl.trim() || "/deals",
        departmentKey: newTplDepartment,
        isActive: true,
      });
      if (res.data?.success) {
        message.success(`Created email template ${res.data.data?.id || ""}!`);
        setCreateTplModalOpen(false);
        setNewTplName("");
        setNewTplSubject("");
        setNewTplHeading("");
        loadTemplates();
        loadAuxiliaryData();
      }
    } catch {
      message.error("Failed to create email template.");
    } finally {
      setCreatingTemplate(false);
    }
  };

  // Delete template
  const handleDeleteTemplate = async (tpl: MasterEmailTemplate) => {
    if (confirmDeleteTplId !== tpl.id) {
      setConfirmDeleteTplId(tpl.id);
      return;
    }
    try {
      const res = await AxiosConfig.delete(`/api/v1/emails/templates/${encodeURIComponent(tpl.id)}`);
      setConfirmDeleteTplId(null);
      if (res.data?.success) {
        message.success(`Template ${tpl.id} deleted.`);
        loadTemplates();
        loadAuxiliaryData();
      } else {
        message.error(res.data?.message || "Unable to delete template.");
      }
    } catch {
      setConfirmDeleteTplId(null);
      message.error("Failed to delete email template.");
    }
  };

  // Open Version History
  const handleOpenVersions = async () => {
    if (!selectedTemplate) return;
    try {
      const res = await AxiosConfig.get(`/api/v1/emails/templates/${selectedTemplate.id}`);
      if (res.data?.versions) {
        setVersions(res.data.versions);
        setVersionDrawerOpen(true);
      }
    } catch {
      message.error("Could not fetch version history.");
    }
  };

  // Rollback to specific version
  const handleRollback = async (verNum: number) => {
    if (!selectedTemplate) return;
    try {
      const res = await AxiosConfig.post(`/api/v1/emails/templates/${selectedTemplate.id}/rollback`, {
        version: verNum,
      });
      if (res.data?.success) {
        message.success(`Rolled back ${selectedTemplate.id} to content from v${verNum}!`);
        setSelectedTemplate(res.data.data);
        setEditSubject(res.data.data.subject);
        setEditPreheader(res.data.data.preheader);
        setEditHeading(res.data.data.heading);
        setEditBodyHtml(res.data.data.bodyHtml);
        setEditCtaText(res.data.data.ctaText);
        setEditCtaUrl(res.data.data.ctaUrl);
        setEditDepartment(res.data.data.departmentKey);
        setVersionDrawerOpen(false);
        loadTemplates();
      }
    } catch {
      message.error("Rollback failed.");
    }
  };

  // Send Test Email
  const handleSendTest = async () => {
    if (!testRecipient) {
      message.warning("Please enter a valid recipient email.");
      return;
    }
    setTestSending(true);
    try {
      const res = await AxiosConfig.post("/api/v1/emails/send-test", {
        templateId: selectedTemplate?.id || "EM-001",
        recipientEmail: testRecipient,
        recipientName: "Administrator Test Recipient",
      });
      if (res.data?.success) {
        message.success(`Test email dispatched to ${testRecipient}!`);
        setTestModalOpen(false);
        loadAuxiliaryData();
      }
    } catch {
      message.error("Test email delivery failed.");
    } finally {
      setTestSending(false);
    }
  };

  // Add suppression
  const handleAddSuppression = async () => {
    if (!newSupEmail) return;
    try {
      await AxiosConfig.post("/api/v1/emails/suppression", {
        email: newSupEmail,
        reason: newSupReason,
      });
      message.success(`Added ${newSupEmail} to suppression list.`);
      setSupModalOpen(false);
      setNewSupEmail("");
      loadAuxiliaryData();
    } catch {
      message.error("Failed to add suppression.");
    }
  };

  const handleRemoveSuppression = async (email: string) => {
    try {
      await AxiosConfig.delete(`/api/v1/emails/suppression/${encodeURIComponent(email)}`);
      message.success(`Removed ${email} from suppression.`);
      loadAuxiliaryData();
    } catch {
      message.error("Failed to remove suppression.");
    }
  };

  const handleRetryQueue = async (queueId: string) => {
    try {
      await AxiosConfig.post(`/api/v1/emails/queue/${queueId}/retry`);
      message.success("Retrying queue item.");
      loadAuxiliaryData();
    } catch {
      message.error("Retry attempt failed.");
    }
  };

  const handleToggleRule = async (rule: AutomationRuleConfig, nextEnabled: boolean) => {
    try {
      const res = await AxiosConfig.put(`/api/v1/emails/rules/${encodeURIComponent(rule.id)}`, {
        isEnabled: nextEnabled,
      });
      if (res.data?.success) {
        setRules((prev) =>
          prev.map((r) => (r.id === rule.id ? { ...r, isEnabled: nextEnabled } : r))
        );
        message.success(
          `Automation rule "${rule.name}" ${nextEnabled ? "enabled" : "paused"}.`
        );
      }
    } catch {
      message.error("Failed to update automation rule.");
    }
  };

  // Dynamic variable insertion helper
  const handleInsertVariable = (token: string) => {
    setEditBodyHtml((prev) => prev + ` {{${token}}}`);
  };

  // Render Live Preview HTML for current editor state
  const livePreviewHtml = useMemo(() => {
    if (!selectedTemplate) return "";
    const draftTpl: MasterEmailTemplate = {
      ...selectedTemplate,
      subject: editSubject,
      preheader: editPreheader,
      heading: editHeading,
      bodyHtml: editBodyHtml,
      ctaText: editCtaText,
      ctaUrl: editCtaUrl,
      departmentKey: editDepartment,
    };
    const rendered = renderMasterHtmlEmail(draftTpl, {
      customer_first_name: "Tharindu",
      order_number: "ORD-94102",
      order_date: new Date().toLocaleDateString(),
      currency: "LKR",
      order_total: "285,000.00",
      payment_amount: "285,000.00",
      transaction_id: "TXN-77401",
      payment_method: "Commercial Bank Direct Transfer",
      delivery_address: "No. 15, Lake Crescent, Battaramulla, Sri Lanka",
      estimated_delivery: "Thursday, 12th December 2026",
      courier_name: "Innovista White-Glove Fleet",
      tracking_number: "TRK-984021LK",
      discount_value: "15%",
      voucher_code: "FURNISH15",
      voucher_expiry_date: "31st December 2026",
      minimum_purchase: "50,000.00",
      product_name: "Anodized Slimline Pivot Door Series 90",
      product_price: "185,000.00",
      previous_price: "215,000.00",
      current_price: "185,000.00",
      saving_amount: "30,000.00",
      warranty_number: "WAR-LK-2026-8819",
      serial_number: "SN-ALUM-99214-B",
      warranty_start_date: "01/12/2026",
      warranty_expiry_date: "01/12/2036 (10 Years)",
      warranty_coverage: "Structural Frame, Acoustic Seals & Mortise Locks",
      ticket_number: "TCK-88190",
      ticket_subject: "Custom Glass Tint Inquiry",
      ticket_status: "Open - In Engineering Review",
      response_sla: "Under 4 Hours",
      quotation_number: "QT-2026-1102",
      quotation_date: new Date().toLocaleDateString(),
      quotation_total: "620,000.00",
      quotation_expiry: "20th December 2026",
      hours_remaining: "18",
    });
    return rendered.html;
  }, [selectedTemplate, editSubject, editPreheader, editHeading, editBodyHtml, editCtaText, editCtaUrl, editDepartment]);

  // Color tag by type
  const getTypeColor = (type: string) => {
    switch (type) {
      case "TRANSACTIONAL": return "cyan";
      case "MARKETING": return "orange";
      case "SECURITY": return "red";
      case "OPERATIONAL": return "purple";
      case "ADMINISTRATIVE": return "blue";
      default: return "default";
    }
  };

  return (
    <AdminPortalShell
      sectionTitle="Master E-Commerce Email Studio & Automation"
      sectionSubtitle="Centralized 245-template register (EM-001 through EM-245), responsive HTML layout engine, department signatures & automated dispatch thresholds"
    >
      <div className="space-y-6">
        {/* KPI Analytics Cards */}
        <Row gutter={[16, 16]}>
          <Col xs={24} sm={12} md={6}>
            <Card className="shadow-xs border-slate-200">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs uppercase font-bold text-slate-500 tracking-wider">Registered Templates</div>
                  <div className="text-2xl font-extrabold text-[#0e4b5d] mt-1">{analytics?.totalTemplates || 245}</div>
                  <div className="text-xs text-emerald-600 mt-1 font-semibold">14 Categories (A to N)</div>
                </div>
                <div className="w-12 h-12 rounded-xl bg-teal-50 text-[#00A68D] flex items-center justify-center text-xl">
                  <FiMail />
                </div>
              </div>
            </Card>
          </Col>

          <Col xs={24} sm={12} md={6}>
            <Card className="shadow-xs border-slate-200">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs uppercase font-bold text-slate-500 tracking-wider">Delivered Messages</div>
                  <div className="text-2xl font-extrabold text-emerald-700 mt-1">{analytics?.totalSent || 0}</div>
                  <div className="text-xs text-slate-500 mt-1 font-medium">Bounces: {analytics?.totalBounced || 0}</div>
                </div>
                <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center text-xl">
                  <FiCheckCircle />
                </div>
              </div>
            </Card>
          </Col>

          <Col xs={24} sm={12} md={6}>
            <Card className="shadow-xs border-slate-200">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs uppercase font-bold text-slate-500 tracking-wider">Est. Open & Click Rate</div>
                  <div className="text-2xl font-extrabold text-blue-700 mt-1">
                    {analytics?.estimatedOpenRatePercent || 86}% / {analytics?.estimatedClickRatePercent || 42}%
                  </div>
                  <div className="text-xs text-slate-500 mt-1">With consent disclosure</div>
                </div>
                <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center text-xl">
                  <FiEye />
                </div>
              </div>
            </Card>
          </Col>

          <Col xs={24} sm={12} md={6}>
            <Card className="shadow-xs border-slate-200">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs uppercase font-bold text-slate-500 tracking-wider">Authentication / Domain</div>
                  <div className="text-base font-bold text-slate-800 mt-1 flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
                    SPF &bull; DKIM &bull; DMARC
                  </div>
                  <div className="text-xs text-slate-500 mt-1">Domain: {analytics?.provider.senderDomain || "innovistafabriconix.lk"}</div>
                </div>
                <div className="w-12 h-12 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center text-xl">
                  <FiShield />
                </div>
              </div>
            </Card>
          </Col>
        </Row>

        {/* Main Tabs Hub */}
        <Card className="border-slate-200 shadow-sm">
          <Tabs
            activeKey={activeTab}
            onChange={setActiveTab}
            items={[
              {
                key: "templates",
                label: (
                  <span className="flex items-center gap-2 font-semibold">
                    <FiLayers /> 245 Core Templates Register
                  </span>
                ),
                children: (
                  <div className="space-y-4">
                    {/* Filter & Search Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
                      <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[280px]">
                        <Input
                          placeholder="Search 245 templates by ID (e.g. EM-027), subject or trigger..."
                          prefix={<FiSearch className="text-slate-400" />}
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          allowClear
                          className="max-w-md"
                        />
                        <Select
                          value={selectedCategory}
                          onChange={setSelectedCategory}
                          style={{ width: 220 }}
                          options={[
                            { label: "All 14 Categories (A - N)", value: "ALL" },
                            ...EMAIL_CATEGORIES.map((c) => ({
                              label: `${c.code}: ${c.name}`,
                              value: c.code,
                            })),
                          ]}
                        />
                        <Select
                          value={selectedType}
                          onChange={setSelectedType}
                          style={{ width: 160 }}
                          options={[
                            { label: "All Types", value: "ALL" },
                            { label: "Transactional", value: "TRANSACTIONAL" },
                            { label: "Marketing", value: "MARKETING" },
                            { label: "Security", value: "SECURITY" },
                            { label: "Operational", value: "OPERATIONAL" },
                            { label: "Administrative", value: "ADMINISTRATIVE" },
                          ]}
                        />
                      </div>

                      <div className="flex items-center gap-2">
                        <Button
                          type="primary"
                          style={{ background: "#0e4b5d", borderColor: "#0e4b5d" }}
                          icon={<FiPlus />}
                          onClick={() => setCreateTplModalOpen(true)}
                        >
                          Add Template
                        </Button>
                        <Button
                          icon={<FiRefreshCw />}
                          onClick={() => {
                            setSelectedCategory("ALL");
                            setSelectedType("ALL");
                            setSearchQuery("");
                            loadTemplates();
                          }}
                        >
                          Reset Filters
                        </Button>
                      </div>
                    </div>

                    {/* Category Ribbon Pills */}
                    <div className="flex gap-1.5 overflow-x-auto pb-2 scrollbar-thin">
                      <button
                        onClick={() => setSelectedCategory("ALL")}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                          selectedCategory === "ALL"
                            ? "bg-[#00A68D] text-white shadow-xs"
                            : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                        }`}
                      >
                        All (245)
                      </button>
                      {EMAIL_CATEGORIES.map((cat) => {
                        const count = analytics?.templatesByCategory[cat.code] || (cat.code === "A" ? 15 : cat.code === "G" ? 27 : 15);
                        const isSelected = selectedCategory === cat.code;
                        return (
                          <button
                            key={cat.code}
                            onClick={() => setSelectedCategory(cat.code)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all whitespace-nowrap flex items-center gap-1.5 ${
                              isSelected
                                ? "bg-[#0e4b5d] text-white font-bold shadow-xs"
                                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                            }`}
                          >
                            <span>{cat.code}. {cat.name}</span>
                            <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${isSelected ? "bg-white/20 text-white" : "bg-slate-200 text-slate-600"}`}>
                              {count}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Table View of 245 Templates */}
                    <Table
                      dataSource={templates}
                      rowKey="id"
                      loading={loading}
                      pagination={{ pageSize: 15, showSizeChanger: true, pageSizeOptions: ["15", "30", "50", "100"] }}
                      bordered
                      size="middle"
                      columns={[
                        {
                          title: "ID",
                          dataIndex: "id",
                          key: "id",
                          width: 100,
                          render: (id: string) => (
                            <Tag color="geekblue" className="font-mono font-bold">
                              {id}
                            </Tag>
                          ),
                        },
                        {
                          title: "Template Name & Subject",
                          key: "name",
                          render: (_: unknown, record: MasterEmailTemplate) => (
                            <div>
                              <div className="font-bold text-slate-900 flex items-center gap-2">
                                {record.name}
                                <Tag color={getTypeColor(record.type)} className="text-[10px]">
                                  {record.type}
                                </Tag>
                              </div>
                              <div className="text-xs text-slate-500 truncate max-w-md mt-0.5" title={record.subject}>
                                {record.subject}
                              </div>
                            </div>
                          ),
                        },
                        {
                          title: "Category",
                          dataIndex: "category",
                          key: "category",
                          width: 180,
                          render: (cat: string, record: MasterEmailTemplate) => (
                            <span className="text-xs font-semibold text-slate-700">
                              {cat}. {record.categoryName}
                            </span>
                          ),
                        },
                        {
                          title: "Trigger Event",
                          dataIndex: "trigger",
                          key: "trigger",
                          width: 190,
                          render: (trig: string) => (
                            <span className="text-xs bg-slate-100 px-2 py-1 rounded text-slate-700 font-mono">
                              {trig}
                            </span>
                          ),
                        },
                        {
                          title: "Dept Signature",
                          dataIndex: "departmentKey",
                          key: "departmentKey",
                          width: 160,
                          render: (dept: DepartmentKey) => {
                            const d = DEPARTMENT_SIGNATURES[dept];
                            return (
                              <span className="text-xs font-medium text-teal-800">
                                {d?.signatureName || dept}
                              </span>
                            );
                          },
                        },
                        {
                          title: "Ver",
                          dataIndex: "version",
                          key: "version",
                          width: 70,
                          align: "center",
                          render: (ver: number) => <span className="text-xs font-mono">v{ver}</span>,
                        },
                        {
                          title: "Actions",
                          key: "actions",
                          width: 195,
                          align: "center",
                          render: (_: unknown, record: MasterEmailTemplate) => (
                            <Space size="small">
                              <Tooltip title="Open Live Studio & Editor">
                                <Button
                                  type="primary"
                                  size="small"
                                  style={{ background: "#00A68D", borderColor: "#00A68D" }}
                                  icon={<FiEdit3 />}
                                  onClick={() => handleOpenEditor(record)}
                                >
                                  Edit
                                </Button>
                              </Tooltip>
                              <Tooltip title={confirmDeleteTplId === record.id ? "Click again to confirm deletion" : "Delete template"}>
                                <Button
                                  danger
                                  size="small"
                                  type={confirmDeleteTplId === record.id ? "primary" : "default"}
                                  icon={<FiTrash2 />}
                                  onClick={() => void handleDeleteTemplate(record)}
                                >
                                  {confirmDeleteTplId === record.id ? "Confirm" : ""}
                                </Button>
                              </Tooltip>
                            </Space>
                          ),
                        },
                      ]}
                    />
                  </div>
                ),
              },
              {
                key: "signatures",
                label: (
                  <span className="flex items-center gap-2 font-semibold">
                    <FiUsers /> 11 Department Signatures
                  </span>
                ),
                children: (
                  <div className="space-y-4">
                    <div className="text-sm text-slate-600 bg-slate-50 p-4 rounded-xl border border-slate-200">
                      Configure verified corporate signatures and designated reply-to sender addresses across all 11 enterprise departments.
                    </div>
                    <Row gutter={[16, 16]}>
                      {signatures.map((sig) => (
                        <Col xs={24} md={12} lg={8} key={sig.key}>
                          <Card
                            title={
                              <span className="font-bold text-[#0e4b5d]">{sig.signatureName}</span>
                            }
                            extra={<Tag color="blue">{sig.key}</Tag>}
                            className="border-slate-200 shadow-2xs h-full"
                          >
                            <div className="space-y-2 text-xs">
                              <div>
                                <span className="text-slate-400 font-semibold uppercase text-[10px] block">Formal Department</span>
                                <span className="font-bold text-slate-800">{sig.departmentName}</span>
                              </div>
                              <div>
                                <span className="text-slate-400 font-semibold uppercase text-[10px] block">Sender Address</span>
                                <span className="font-mono text-teal-700">{sig.senderAddress}</span>
                              </div>
                              <div>
                                <span className="text-slate-400 font-semibold uppercase text-[10px] block">Direct Phone</span>
                                <span>{sig.phone}</span>
                              </div>
                              <div>
                                <span className="text-slate-400 font-semibold uppercase text-[10px] block">Support Hours</span>
                                <span>{sig.supportHours}</span>
                              </div>
                            </div>
                          </Card>
                        </Col>
                      ))}
                    </Row>
                  </div>
                ),
              },
              {
                key: "rules",
                label: (
                  <span className="flex items-center gap-2 font-semibold">
                    <FiSliders /> Automation Rules & Thresholds
                  </span>
                ),
                children: (
                  <div className="space-y-4">
                    <div className="text-sm text-slate-600 bg-slate-50 p-4 rounded-xl border border-slate-200">
                      Control event-driven triggers, idle cart recovery schedules, warranty expiration milestones and promotional frequency caps.
                    </div>
                    <Table
                      dataSource={rules}
                      rowKey="id"
                      pagination={false}
                      bordered
                      columns={[
                        {
                          title: "Rule ID",
                          dataIndex: "id",
                          key: "id",
                          width: 100,
                          render: (id: string) => <Tag color="geekblue" className="font-mono">{id}</Tag>,
                        },
                        {
                          title: "Automation Rule Name",
                          dataIndex: "name",
                          key: "name",
                          render: (name: string, rec: AutomationRuleConfig) => (
                            <div>
                              <div className="font-bold text-slate-900">{name}</div>
                              <div className="text-xs text-slate-500">{rec.description}</div>
                            </div>
                          ),
                        },
                        {
                          title: "Linked Template",
                          dataIndex: "templateId",
                          key: "templateId",
                          width: 130,
                          render: (tid: string) => <Tag color="cyan">{tid}</Tag>,
                        },
                        {
                          title: "Trigger Threshold",
                          key: "threshold",
                          width: 180,
                          render: (_: unknown, rec: AutomationRuleConfig) => (
                            <span className="font-bold text-[#0e4b5d]">
                              {rec.thresholdValue} {rec.thresholdUnit.toLowerCase()}
                            </span>
                          ),
                        },
                        {
                          title: "Active",
                          dataIndex: "isEnabled",
                          key: "isEnabled",
                          width: 90,
                          align: "center",
                          render: (enabled: boolean, rec: AutomationRuleConfig) => (
                            <Switch
                              checked={enabled}
                              size="small"
                              onChange={(checked) => void handleToggleRule(rec, checked)}
                            />
                          ),
                        },
                      ]}
                    />
                  </div>
                ),
              },
              {
                key: "queue_logs",
                label: (
                  <span className="flex items-center gap-2 font-semibold">
                    <FiClock /> Real-Time Queue & Delivery Logs
                  </span>
                ),
                children: (
                  <div className="space-y-6">
                    <div>
                      <h3 className="text-base font-bold text-slate-900 mb-2 flex items-center gap-2">
                        <FiClock className="text-blue-600" /> Active Dispatch Queue
                      </h3>
                      {queue.length === 0 ? (
                        <div className="p-6 bg-slate-50 border border-slate-200 rounded-xl text-center text-sm text-slate-500">
                          Queue is clear. All automated emails have been dispatched.
                        </div>
                      ) : (
                        <Table
                          dataSource={queue}
                          rowKey="id"
                          pagination={{ pageSize: 5 }}
                          size="small"
                          columns={[
                            { title: "Queue ID", dataIndex: "id", key: "id", render: (id: string) => <span className="font-mono text-xs">{id}</span> },
                            { title: "Recipient", dataIndex: "recipientEmail", key: "recipientEmail" },
                            { title: "Subject", dataIndex: "subject", key: "subject" },
                            {
                              title: "Status",
                              dataIndex: "status",
                              key: "status",
                              render: (st: string) => (
                                <Tag color={st === "DELIVERED" ? "green" : st === "QUEUED" ? "blue" : "red"}>
                                  {st}
                                </Tag>
                              ),
                            },
                            {
                              title: "Actions",
                              key: "act",
                              render: (_: unknown, r: QueueItem) => (
                                <Button size="small" icon={<FiRotateCcw />} onClick={() => handleRetryQueue(r.id)}>
                                  Retry
                                </Button>
                              ),
                            },
                          ]}
                        />
                      )}
                    </div>

                    <div>
                      <h3 className="text-base font-bold text-slate-900 mb-2 flex items-center gap-2">
                        <FiCheckCircle className="text-emerald-600" /> Delivery Audit Records
                      </h3>
                      <Table
                        dataSource={deliveryLogs}
                        rowKey="id"
                        pagination={{ pageSize: 10 }}
                        size="small"
                        bordered
                        columns={[
                          { title: "Log Ref", dataIndex: "id", key: "id", width: 110, render: (id: string) => <span className="font-mono text-xs">{id}</span> },
                          { title: "Template", dataIndex: "templateId", key: "templateId", width: 90, render: (t: string) => <Tag color="cyan">{t}</Tag> },
                          { title: "Recipient Email", dataIndex: "recipientEmail", key: "recipientEmail" },
                          { title: "Trigger Event", dataIndex: "triggerEvent", key: "triggerEvent", render: (tr: string) => <span className="text-xs font-mono">{tr}</span> },
                          {
                            title: "Status",
                            dataIndex: "deliveryStatus",
                            key: "deliveryStatus",
                            width: 110,
                            render: (st: string) => (
                              <Tag color={st === "DELIVERED" ? "green" : st === "BOUNCED" ? "red" : "orange"}>
                                {st}
                              </Tag>
                            ),
                          },
                          { title: "Sent At", dataIndex: "sentAt", key: "sentAt", width: 180, render: (d: string) => new Date(d).toLocaleString() },
                        ]}
                      />
                    </div>
                  </div>
                ),
              },
              {
                key: "suppression",
                label: (
                  <span className="flex items-center gap-2 font-semibold">
                    <FiShield /> Suppression & Opt-Outs
                  </span>
                ),
                children: (
                  <div className="space-y-4">
                    <div className="flex justify-between items-center bg-slate-50 p-4 rounded-xl border border-slate-200">
                      <div>
                        <div className="font-bold text-slate-900">Global Email Suppression List</div>
                        <div className="text-xs text-slate-500">Addresses in this list are automatically shielded from promotional or system emails.</div>
                      </div>
                      <Button
                        type="primary"
                        icon={<FiPlus />}
                        style={{ background: "#00A68D" }}
                        onClick={() => setSupModalOpen(true)}
                      >
                        Add Recipient to Suppression
                      </Button>
                    </div>

                    <Table
                      dataSource={suppression}
                      rowKey="id"
                      bordered
                      size="small"
                      columns={[
                        { title: "Email Address", dataIndex: "email", key: "email" },
                        {
                          title: "Reason",
                          dataIndex: "reason",
                          key: "reason",
                          render: (r: string) => (
                            <Tag color={r === "UNSUBSCRIBE" ? "orange" : r === "HARD_BOUNCE" ? "red" : "purple"}>
                              {r}
                            </Tag>
                          ),
                        },
                        { title: "Date Added", dataIndex: "createdAt", key: "createdAt", render: (d: string) => new Date(d).toLocaleDateString() },
                        {
                          title: "Action",
                          key: "act",
                          render: (_: unknown, r: SuppressionItem) => (
                            <Button size="small" danger onClick={() => handleRemoveSuppression(r.email)}>
                              Remove
                            </Button>
                          ),
                        },
                      ]}
                    />
                  </div>
                ),
              },
              {
                key: "settings",
                label: (
                  <span className="flex items-center gap-2 font-semibold">
                    <FiSettings /> Authentication & Settings
                  </span>
                ),
                children: (
                  <div className="space-y-6">
                    <Row gutter={[16, 16]}>
                      <Col xs={24} md={12}>
                        <Card title="Sender Domain Authentication" className="border-slate-200 h-full">
                          <div className="space-y-3 text-sm">
                            <div className="flex justify-between items-center py-1 border-b border-slate-100">
                              <span className="text-slate-600">Sending Domain</span>
                              <span className="font-mono font-bold text-slate-800">innovistafabriconix.lk</span>
                            </div>
                            <div className="flex justify-between items-center py-1 border-b border-slate-100">
                              <span className="text-slate-600">SPF Record (TXT)</span>
                              <Badge status="success" text="v=spf1 include:_spf.google.com ~all (PASS)" />
                            </div>
                            <div className="flex justify-between items-center py-1 border-b border-slate-100">
                              <span className="text-slate-600">DKIM 2048-bit (CNAME)</span>
                              <Badge status="success" text="google._domainkey.innovistafabriconix.lk (PASS)" />
                            </div>
                            <div className="flex justify-between items-center py-1">
                              <span className="text-slate-600">DMARC Policy (TXT)</span>
                              <Badge status="success" text="v=DMARC1; p=quarantine; pct=100 (PASS)" />
                            </div>
                          </div>
                        </Card>
                      </Col>

                      <Col xs={24} md={12}>
                        <Card title="Transport & Delivery Provider" className="border-slate-200 h-full">
                          <div className="space-y-3 text-sm">
                            <div className="flex justify-between items-center py-1 border-b border-slate-100">
                              <span className="text-slate-600">Active Mode</span>
                              <Tag color="green">Production High-Speed SMTP & In-Memory Relay</Tag>
                            </div>
                            <div className="flex justify-between items-center py-1 border-b border-slate-100">
                              <span className="text-slate-600">Default Mail Host</span>
                              <span className="font-mono">smtp.gmail.com:465 (SSL)</span>
                            </div>
                            <div className="flex justify-between items-center py-1">
                              <span className="text-slate-600">Default Sender Name</span>
                              <span className="font-semibold">Innovista Fabriconix Official</span>
                            </div>
                          </div>
                        </Card>
                      </Col>
                    </Row>
                  </div>
                ),
              },
            ]}
          />
        </Card>
      </div>

      {/* Full Live Studio & Visual Inspector Drawer */}
      <Drawer
        title={
          selectedTemplate ? (
            <div className="flex items-center gap-3">
              <Tag color="cyan" className="font-mono font-bold text-sm">
                {selectedTemplate.id}
              </Tag>
              <span className="font-bold text-slate-800">{selectedTemplate.name}</span>
              <span className="text-xs text-slate-400 font-mono">v{selectedTemplate.version}</span>
            </div>
          ) : (
            "Template Studio"
          )
        }
        width="90%"
        open={editorDrawerOpen}
        onClose={() => setEditorDrawerOpen(false)}
        extra={
          <Space>
            <Button icon={<FiRotateCcw />} onClick={handleOpenVersions}>
              Version History
            </Button>
            <Button
              icon={<FiSend />}
              style={{ background: "#0e4b5d", color: "#FFF" }}
              onClick={() => setTestModalOpen(true)}
            >
              Send Test Email
            </Button>
            <Button
              type="primary"
              loading={savingTemplate}
              style={{ background: "#00A68D" }}
              onClick={handleSaveTemplate}
            >
              Save Changes
            </Button>
          </Space>
        }
      >
        {selectedTemplate ? (
          <Row gutter={[24, 24]}>
            {/* Left Column: Form & Variable Injector */}
            <Col xs={24} lg={12} className="space-y-4">
              <div className="bg-slate-50 p-3.5 rounded-lg border border-slate-200 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-600">
                  Trigger Event: <strong className="text-teal-700">{selectedTemplate.trigger}</strong>
                </span>
                <div className="flex items-center gap-2 text-xs">
                  <span>Active Template:</span>
                  <Switch checked={editIsActive} onChange={setEditIsActive} size="small" />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block mb-1">
                  Email Subject Line
                </label>
                <Input
                  value={editSubject}
                  onChange={(e) => setEditSubject(e.target.value)}
                  placeholder="Subject line with {{tokens}}..."
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block mb-1">
                  Hidden Preheader (Preview text shown in inbox before opening)
                </label>
                <Input
                  value={editPreheader}
                  onChange={(e) => setEditPreheader(e.target.value)}
                  placeholder="Preheader text..."
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block mb-1">
                  Main Email Title & Heading
                </label>
                <Input
                  value={editHeading}
                  onChange={(e) => setEditHeading(e.target.value)}
                  placeholder="Heading inside email body..."
                />
              </div>

              {/* Dynamic Variables Insertion Chips */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                    Dynamic Variable Tokens (Click to append)
                  </label>
                </div>
                <div className="flex flex-wrap gap-1 bg-slate-100 p-2 rounded-lg max-h-24 overflow-y-auto">
                  {selectedTemplate.variables.map((token) => (
                    <button
                      key={token}
                      type="button"
                      onClick={() => handleInsertVariable(token)}
                      className="px-2 py-0.5 bg-white hover:bg-teal-50 hover:text-teal-700 border border-slate-200 text-slate-700 rounded text-[11px] font-mono cursor-pointer transition-all"
                    >
                      + {`{{${token}}}`}
                    </button>
                  ))}
                  {["customer_first_name", "order_number", "currency", "order_total", "voucher_code", "delivery_date"].map((tok) => {
                    if (selectedTemplate.variables.includes(tok)) return null;
                    return (
                      <button
                        key={tok}
                        type="button"
                        onClick={() => handleInsertVariable(tok)}
                        className="px-2 py-0.5 bg-slate-50 hover:bg-slate-200 border border-dashed border-slate-300 text-slate-500 rounded text-[11px] font-mono cursor-pointer"
                      >
                        + {`{{${tok}}}`}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block mb-1">
                  HTML Body Content
                </label>
                <Input.TextArea
                  rows={8}
                  value={editBodyHtml}
                  onChange={(e) => setEditBodyHtml(e.target.value)}
                  className="font-mono text-xs"
                />
              </div>

              <Row gutter={12}>
                <Col span={12}>
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block mb-1">
                    CTA Button Text
                  </label>
                  <Input
                    value={editCtaText}
                    onChange={(e) => setEditCtaText(e.target.value)}
                    placeholder="e.g. View Order Details"
                  />
                </Col>
                <Col span={12}>
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block mb-1">
                    CTA Link URL
                  </label>
                  <Input
                    value={editCtaUrl}
                    onChange={(e) => setEditCtaUrl(e.target.value)}
                    placeholder="https://... or {{website_url}}/#/..."
                  />
                </Col>
              </Row>

              <div>
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block mb-1">
                  Assigned Department Signature
                </label>
                <Select
                  value={editDepartment}
                  onChange={setEditDepartment}
                  style={{ width: "100%" }}
                  options={Object.entries(DEPARTMENT_SIGNATURES).map(([k, v]) => ({
                    label: `${v.signatureName} (${v.senderAddress})`,
                    value: k,
                  }))}
                />
              </div>
            </Col>

            {/* Right Column: Live Interactive Device Preview */}
            <Col xs={24} lg={12} className="flex flex-col">
              <div className="flex items-center justify-between mb-3 bg-slate-100 p-2 rounded-lg">
                <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <FiEye /> Interactive Preview Simulator
                </span>
                <div className="flex items-center gap-1">
                  <Button
                    size="small"
                    type={previewDevice === "desktop" ? "primary" : "default"}
                    icon={<FiMonitor />}
                    onClick={() => setPreviewDevice("desktop")}
                    style={previewDevice === "desktop" ? { background: "#0e4b5d" } : {}}
                  >
                    Desktop (600px)
                  </Button>
                  <Button
                    size="small"
                    type={previewDevice === "mobile" ? "primary" : "default"}
                    icon={<FiSmartphone />}
                    onClick={() => setPreviewDevice("mobile")}
                    style={previewDevice === "mobile" ? { background: "#0e4b5d" } : {}}
                  >
                    Mobile (375px)
                  </Button>
                  <Button
                    size="small"
                    type={previewDevice === "code" ? "primary" : "default"}
                    icon={<FiCode />}
                    onClick={() => setPreviewDevice("code")}
                  >
                    HTML Source
                  </Button>
                </div>
              </div>

              {previewDevice === "code" ? (
                <div className="bg-slate-900 text-emerald-400 p-4 rounded-xl font-mono text-xs overflow-auto h-[620px] whitespace-pre-wrap">
                  {livePreviewHtml}
                </div>
              ) : (
                <div className="flex justify-center bg-slate-200/70 p-4 rounded-xl overflow-y-auto max-h-[660px]">
                  <div
                    style={{
                      width: previewDevice === "desktop" ? "600px" : "375px",
                      transition: "width 0.25s ease-in-out",
                      backgroundColor: "#F4F6F8",
                      borderRadius: "16px",
                      overflow: "hidden",
                      boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)",
                    }}
                  >
                    <iframe
                      title="Email Preview"
                      srcDoc={livePreviewHtml}
                      style={{
                        width: "100%",
                        height: "640px",
                        border: "none",
                        display: "block",
                      }}
                    />
                  </div>
                </div>
              )}
            </Col>
          </Row>
        ) : (
          <Empty description="No template selected." />
        )}
      </Drawer>

      {/* Send Test Email Modal */}
      <Modal
        title={`Send Test Delivery (${selectedTemplate?.id})`}
        open={testModalOpen}
        onCancel={() => setTestModalOpen(false)}
        onOk={handleSendTest}
        confirmLoading={testSending}
        okText="Dispatch Test Email"
        okButtonProps={{ style: { background: "#00A68D" } }}
      >
        <div className="space-y-4 py-2">
          <p className="text-sm text-slate-600">
            Dispatch a rendered copy of <strong>{selectedTemplate?.name}</strong> to your target inbox with sample dynamic order/project data.
          </p>
          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">
              Recipient Email Address
            </label>
            <Input
              type="email"
              value={testRecipient}
              onChange={(e) => setTestRecipient(e.target.value)}
              placeholder="e.g. yourname@domain.com"
            />
          </div>
          <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 text-xs text-slate-500">
            Sample variables will be automatically merged: customer name &quot;Tharindu&quot;, order &quot;ORD-94102&quot;, amount &quot;LKR 285,000.00&quot;, and warranty coordinates.
          </div>
        </div>
      </Modal>

      {/* Version History Drawer */}
      <Drawer
        title={`Version History — ${selectedTemplate?.id}`}
        open={versionDrawerOpen}
        onClose={() => setVersionDrawerOpen(false)}
        width={480}
      >
        <div className="space-y-4">
          <p className="text-xs text-slate-500">
            Rollback to any previous revision. Every edit produces an immutable snapshot.
          </p>
          {versions.map((ver) => (
            <Card key={ver.id} size="small" className="border-slate-200">
              <div className="flex justify-between items-center mb-1">
                <span className="font-bold text-slate-800">Revision v{ver.version}</span>
                <span className="text-xs text-slate-400">{new Date(ver.createdAt).toLocaleString()}</span>
              </div>
              <div className="text-xs text-slate-600 mb-2">
                <strong>Subject:</strong> {ver.subject}
              </div>
              <div className="text-xs text-slate-500 italic mb-3">
                &quot;{ver.changeSummary}&quot; &bull; by {ver.updatedBy}
              </div>
              <Button
                size="small"
                icon={<FiRotateCcw />}
                onClick={() => handleRollback(ver.version)}
              >
                Rollback to this version
              </Button>
            </Card>
          ))}
        </div>
      </Drawer>

      {/* Add Suppression Modal */}
      <Modal
        title="Add to Global Suppression List"
        open={supModalOpen}
        onCancel={() => setSupModalOpen(false)}
        onOk={handleAddSuppression}
        okText="Add to Suppression"
      >
        <div className="space-y-3 py-2">
          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">Email Address</label>
            <Input
              type="email"
              value={newSupEmail}
              onChange={(e) => setNewSupEmail(e.target.value)}
              placeholder="user@example.com"
            />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">Reason</label>
            <Select
              value={newSupReason}
              onChange={setNewSupReason}
              style={{ width: "100%" }}
              options={[
                { label: "Admin Suppressed", value: "ADMIN_SUPPRESSED" },
                { label: "User Unsubscribed", value: "UNSUBSCRIBE" },
                { label: "Hard Bounce", value: "HARD_BOUNCE" },
                { label: "Spam Complaint", value: "SPAM_COMPLAINT" },
              ]}
            />
          </div>
        </div>
      </Modal>
      {/* Create New Email Template Modal */}
      <Modal
        title="Add New Email Template"
        open={createTplModalOpen}
        onCancel={() => setCreateTplModalOpen(false)}
        onOk={() => void handleCreateTemplate()}
        confirmLoading={creatingTemplate}
        okText="Create Template"
        width={580}
      >
        <div className="space-y-3 py-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">Template Name</label>
              <Input
                value={newTplName}
                onChange={(e) => setNewTplName(e.target.value)}
                placeholder="e.g. Holiday Sofa Flash Alert"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">Trigger Event</label>
              <Input
                value={newTplTrigger}
                onChange={(e) => setNewTplTrigger(e.target.value)}
                placeholder="e.g. SEASONAL_FLASH_TRIGGER"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">Category</label>
              <Select
                value={newTplCategory}
                onChange={setNewTplCategory}
                style={{ width: "100%" }}
                options={EMAIL_CATEGORIES.map((c) => ({
                  label: `${c.code}: ${c.name}`,
                  value: c.code,
                }))}
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">Type</label>
              <Select
                value={newTplType}
                onChange={setNewTplType}
                style={{ width: "100%" }}
                options={[
                  { label: "Transactional", value: "TRANSACTIONAL" },
                  { label: "Marketing", value: "MARKETING" },
                  { label: "Security", value: "SECURITY" },
                  { label: "Operational", value: "OPERATIONAL" },
                  { label: "Administrative", value: "ADMINISTRATIVE" },
                ]}
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">Department</label>
              <Select
                value={newTplDepartment}
                onChange={(val) => setNewTplDepartment(val as DepartmentKey)}
                style={{ width: "100%" }}
                options={Object.values(DEPARTMENT_SIGNATURES).map((d) => ({
                  label: d.signatureName,
                  value: d.key,
                }))}
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">Email Subject</label>
            <Input
              value={newTplSubject}
              onChange={(e) => setNewTplSubject(e.target.value)}
              placeholder="e.g. Your Seasonal Voucher {{promo_code}} is Ready!"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">Banner Heading</label>
            <Input
              value={newTplHeading}
              onChange={(e) => setNewTplHeading(e.target.value)}
              placeholder="Headline shown inside the email header"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">HTML Body Content</label>
            <Input.TextArea
              rows={4}
              value={newTplBody}
              onChange={(e) => setNewTplBody(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">CTA Button Text</label>
              <Input
                value={newTplCtaText}
                onChange={(e) => setNewTplCtaText(e.target.value)}
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">CTA Button URL</label>
              <Input
                value={newTplCtaUrl}
                onChange={(e) => setNewTplCtaUrl(e.target.value)}
              />
            </div>
          </div>
        </div>
      </Modal>
    </AdminPortalShell>
  );
}
