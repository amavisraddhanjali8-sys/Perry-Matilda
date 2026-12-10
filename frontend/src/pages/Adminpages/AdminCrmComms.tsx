import { useCallback, useEffect, useState } from "react";
import { App as AntdApp, Button, Drawer, Input, Modal, Select, Switch, Table, Tabs, Tag } from "antd";
import AdminPortalShell from "../../components/AdminPortalShell";
import AxiosConfig from "../../Context/AxiosConfig";
import { formatLkr, LKR_RATE_PER_USD } from "../../../../shared/currencyHelpers";
import type {
  BusinessReportingSummary,
  ChannelGovernanceConfig,
  CrmFollowUpTaskRecord,
  DeliveryEventRecord,
  MarketingAutomationWorkflowRecord,
  MessageJobRecord,
  NotificationTemplateRecord,
  SuppressionEntryRecord,
} from "../../../../shared/lifecycleCrmHelpers";

const fmtLkr = (usd: number | undefined) =>
  formatLkr(Math.round((Number(usd) || 0) * LKR_RATE_PER_USD));

interface CrmCustomerRow {
  id: number;
  name: string;
  email: string;
  phone: string;
  company: string;
  businessTier: string;
  accountStatus: string;
  isVerified: boolean;
}

interface CrmCustomer360 {
  customer: CrmCustomerRow;
  productPreferences: string[];
  contactHistory: Array<{ type: string; ref: string; subject: string; date: string; status: string }>;
  purchaseHistory: { orders: unknown[]; enterpriseOrders: unknown[] };
  quotations: unknown[];
  assets: unknown[];
  warranties: unknown[];
  serviceRecords: unknown[];
  complaints: unknown[];
  followUpTasks: CrmFollowUpTaskRecord[];
}

export default function AdminCrmComms() {
  const { message } = AntdApp.useApp();
  const [loading, setLoading] = useState(true);
  const [customers, setCustomers] = useState<CrmCustomerRow[]>([]);
  const [tasks, setTasks] = useState<CrmFollowUpTaskRecord[]>([]);
  const [templates, setTemplates] = useState<NotificationTemplateRecord[]>([]);
  const [jobs, setJobs] = useState<MessageJobRecord[]>([]);
  const [events, setEvents] = useState<DeliveryEventRecord[]>([]);
  const [suppression, setSuppression] = useState<SuppressionEntryRecord[]>([]);
  const [governance, setGovernance] = useState<ChannelGovernanceConfig | null>(null);
  const [workflows, setWorkflows] = useState<MarketingAutomationWorkflowRecord[]>([]);
  const [biReport, setBiReport] = useState<BusinessReportingSummary | null>(null);

  // CRM 360 drawer
  const [profile360, setProfile360] = useState<CrmCustomer360 | null>(null);
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newTaskChannel, setNewTaskChannel] = useState<CrmFollowUpTaskRecord["channel"]>("CALL");

  // Template editor modal
  const [editTpl, setEditTpl] = useState<NotificationTemplateRecord | null>(null);

  // Dispatch modal
  const [dispatchOpen, setDispatchOpen] = useState(false);
  const [dispContact, setDispContact] = useState("");
  const [dispChannel, setDispChannel] = useState<"EMAIL" | "WHATSAPP" | "SMS">("EMAIL");
  const [dispTemplateKey, setDispTemplateKey] = useState("QUOTATION_GENERATION");
  const [dispPromo, setDispPromo] = useState(false);

  // Trigger workflow email
  const [triggerEmail, setTriggerEmail] = useState("");
  const [supContact, setSupContact] = useState("");

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [custRes, taskRes, tplRes, jobRes, evtRes, supRes, govRes, wfRes, biRes] = await Promise.all([
        AxiosConfig.get("/api/v1/lifecycle/crm/customers"),
        AxiosConfig.get("/api/v1/lifecycle/crm/tasks"),
        AxiosConfig.get("/api/v1/lifecycle/comms/templates"),
        AxiosConfig.get("/api/v1/lifecycle/comms/jobs"),
        AxiosConfig.get("/api/v1/lifecycle/comms/events"),
        AxiosConfig.get("/api/v1/lifecycle/comms/suppression"),
        AxiosConfig.get("/api/v1/lifecycle/comms/governance"),
        AxiosConfig.get("/api/v1/lifecycle/marketing/workflows"),
        AxiosConfig.get("/api/v1/lifecycle/reports/overview"),
      ]);
      setCustomers(custRes.data?.data || []);
      setTasks(taskRes.data?.data || []);
      setTemplates(tplRes.data?.data || []);
      setJobs(jobRes.data?.data || []);
      setEvents(evtRes.data?.data || []);
      setSuppression(supRes.data?.data || []);
      setGovernance(govRes.data?.data || null);
      setWorkflows(wfRes.data?.data || []);
      setBiReport(biRes.data?.data || null);
    } catch {
      message.error("Failed to load CRM & Communications hub.");
    } finally {
      setLoading(false);
    }
  }, [message]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const openCustomer360 = async (custId: number) => {
    const res = await AxiosConfig.get(`/api/v1/lifecycle/crm/customers/${custId}`);
    setProfile360(res.data?.data || null);
  };

  const handleAddCrmTask = async () => {
    if (!profile360 || !newTaskTitle.trim()) return;
    await AxiosConfig.post("/api/v1/lifecycle/crm/tasks", {
      customerUserId: profile360.customer.id,
      customerEmail: profile360.customer.email,
      title: newTaskTitle.trim(),
      channel: newTaskChannel,
    });
    message.success("Follow-up task added.");
    setNewTaskTitle("");
    await openCustomer360(profile360.customer.id);
    await loadAll();
  };

  const handleSaveTemplate = async () => {
    if (!editTpl) return;
    await AxiosConfig.post("/api/v1/lifecycle/comms/templates", editTpl);
    message.success("Template updated.");
    setEditTpl(null);
    await loadAll();
  };

  const handleSendMessageJob = async () => {
    if (!dispContact.trim()) return;
    const res = await AxiosConfig.post("/api/v1/lifecycle/comms/jobs", {
      recipientContact: dispContact.trim(),
      channel: dispChannel,
      templateKey: dispTemplateKey,
      isPromotional: dispPromo,
      variables: { customer_name: dispContact.split("@")[0], order_code: "ORD-LIVE", rfq_code: "RFQ-LIVE" },
    });
    message.info(res.data?.message || "Message queued");
    setDispatchOpen(false);
    await loadAll();
  };

  const handleRetryJob = async (jobId: number) => {
    await AxiosConfig.post(`/api/v1/lifecycle/comms/jobs/${jobId}/retry`);
    message.success("Message retry dispatched.");
    await loadAll();
  };

  const handleUpdateGov = async (patch: Partial<ChannelGovernanceConfig>) => {
    const res = await AxiosConfig.put("/api/v1/lifecycle/comms/governance", patch);
    setGovernance(res.data?.data || null);
    message.success("Channel governance updated.");
  };

  const handleToggleWorkflow = async (wf: MarketingAutomationWorkflowRecord, active: boolean) => {
    await AxiosConfig.patch(`/api/v1/lifecycle/marketing/workflows/${wf.id}`, { isActive: active });
    await loadAll();
  };

  const handleTriggerWorkflow = async (wf: MarketingAutomationWorkflowRecord) => {
    const target = triggerEmail.trim() || customers[0]?.email;
    if (!target) {
      message.warning("Enter a customer email first.");
      return;
    }
    const res = await AxiosConfig.post(`/api/v1/lifecycle/marketing/workflows/${wf.id}/trigger`, {
      recipientEmail: target,
    });
    message.info(res.data?.message || "Workflow triggered.");
    await loadAll();
  };

  const handleAddSuppression = async () => {
    if (!supContact.trim()) return;
    await AxiosConfig.post("/api/v1/lifecycle/comms/suppression", {
      contact: supContact.trim(),
      channel: "EMAIL",
      reason: "ADMIN_SUPPRESSED",
    });
    setSupContact("");
    await loadAll();
  };

  return (
    <AdminPortalShell
      sectionTitle="CRM"
      stats={[
        { label: "Total Customers", value: customers.length, tone: "navy" },
        { label: "Actual Revenue", value: fmtLkr(biReport?.actualRevenue), tone: "green" },
        { label: "Messages Delivered", value: biReport?.campaignMetrics.messagesDelivered || 0, tone: "navy" },
        { label: "Quote Acceptance", value: `${biReport?.quoteAcceptanceRate || 0}%`, tone: "green" },
        { label: "Net Margin", value: `${biReport?.contributionMargin.marginPercent || 0}%`, tone: "navy" },
      ]}
      primaryAction={{ label: "Send Message", onClick: () => setDispatchOpen(true) }}
    >
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6">
        <Tabs
          items={[
            {
              key: "crm360",
              label: `Centralized CRM (${customers.length})`,
              children: (
                <div className="space-y-6">
                  <Table
                    rowKey="id"
                    loading={loading}
                    dataSource={customers}
                    pagination={{ pageSize: 8 }}
                    columns={[
                      { title: "Client", dataIndex: "name", render: (v, r) => <div><div className="font-bold text-xs">{v}</div><div className="text-[11px] text-slate-400">{r.email}</div></div> },
                      { title: "Company", dataIndex: "company" },
                      { title: "Tier", dataIndex: "businessTier", render: (v) => <Tag color="blue" className="border-0 rounded-full text-[11px]">{v}</Tag> },
                      { title: "Status", dataIndex: "accountStatus" },
                      {
                        title: "360° Profile",
                        render: (_, r) => (
                          <Button size="small" type="primary" className="bg-[#22577A] text-xs" onClick={() => openCustomer360(r.id)}>
                            Open 360° CRM
                          </Button>
                        ),
                      },
                    ]}
                  />
                  <div>
                    <h3 className="text-sm font-bold text-slate-800 mb-2">CRM Follow-Up Tasks ({tasks.length})</h3>
                    <Table
                      rowKey="id"
                      size="small"
                      dataSource={tasks}
                      pagination={false}
                      columns={[
                        { title: "Task #", dataIndex: "taskNumber" },
                        { title: "Customer", dataIndex: "customerEmail" },
                        { title: "Title", dataIndex: "title" },
                        { title: "Channel", dataIndex: "channel" },
                        { title: "Status", dataIndex: "status" },
                      ]}
                    />
                  </div>
                </div>
              ),
            },
            {
              key: "comms",
              label: `Omnichannel Comms & SMTP (${templates.length})`,
              children: (
                <div className="space-y-6">
                  {governance && (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div className="border border-slate-200 rounded-2xl p-4 bg-slate-50 space-y-2 text-xs">
                        <div className="font-bold text-sm text-slate-900">Email &amp; SMTP Authentication</div>
                        <div>From: <strong>{governance.smtp.fromAddress}</strong></div>
                        <div>Host: {governance.smtp.host}:{governance.smtp.port} ({governance.smtp.configuredViaEnv ? "Configured via Env" : "Queue Sandbox"})</div>
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          <Tag color={governance.smtp.spfVerified ? "success" : "error"} className="border-0 rounded-full">SPF {governance.smtp.spfVerified ? "PASS" : "FAIL"}</Tag>
                          <Tag color={governance.smtp.dkimVerified ? "success" : "error"} className="border-0 rounded-full">DKIM {governance.smtp.dkimVerified ? "PASS" : "FAIL"}</Tag>
                          <Tag color={governance.smtp.dmarcVerified ? "success" : "error"} className="border-0 rounded-full">DMARC {governance.smtp.dmarcVerified ? "PASS" : "FAIL"}</Tag>
                        </div>
                      </div>
                      <div className="border border-slate-200 rounded-2xl p-4 bg-slate-50 space-y-2 text-xs">
                        <div className="font-bold text-sm text-slate-900 flex justify-between">
                          <span>WhatsApp Business</span>
                          <Switch size="small" checked={governance.whatsapp.enabled} onChange={(v) => handleUpdateGov({ whatsapp: { ...governance.whatsapp, enabled: v } })} />
                        </div>
                        <div>Daily Quota: {governance.whatsapp.sentToday} / {governance.whatsapp.dailyLimit}</div>
                        <div>Monthly Spend: {fmtLkr(governance.whatsapp.spentThisMonthUsd)} / {fmtLkr(governance.whatsapp.monthlyBudgetUsd)}</div>
                        <div className="text-[11px] text-slate-500">Strict Consent Required: {governance.whatsapp.requireExplicitConsent ? "Enforced" : "Off"}</div>
                      </div>
                      <div className="border border-slate-200 rounded-2xl p-4 bg-slate-50 space-y-2 text-xs">
                        <div className="font-bold text-sm text-slate-900 flex justify-between">
                          <span>SMS Gateway ({governance.sms.provider})</span>
                          <Switch size="small" checked={governance.sms.enabled} onChange={(v) => handleUpdateGov({ sms: { ...governance.sms, enabled: v } })} />
                        </div>
                        <div>Sender ID: {governance.sms.senderId} · {fmtLkr(governance.sms.costPerSegmentUsd)}/seg</div>
                        <div>Monthly Usage: {governance.sms.sentThisMonth} / {governance.sms.monthlyLimit} ({fmtLkr(governance.sms.totalSpendUsd)})</div>
                        <div>Weekly Promo Cap: {governance.marketingFrequencyCapPerWeek} msgs/customer</div>
                      </div>
                    </div>
                  )}

                  <div>
                    <h3 className="text-sm font-bold text-slate-800 mb-2">Editable Notification &amp; Email Templates</h3>
                    <Table
                      rowKey="id"
                      size="small"
                      dataSource={templates}
                      pagination={{ pageSize: 6 }}
                      columns={[
                        { title: "Key", dataIndex: "templateKey", render: (v) => <span className="font-mono text-xs">{v}</span> },
                        { title: "Name", dataIndex: "name" },
                        { title: "Channel", dataIndex: "channel" },
                        { title: "Subject", dataIndex: "subject" },
                        { title: "Edit", render: (_, r) => <Button size="small" onClick={() => setEditTpl(r)}>Edit Template</Button> },
                      ]}
                    />
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <div>
                      <h3 className="text-sm font-bold text-slate-800 mb-2">Message Jobs Queue ({jobs.length})</h3>
                      <Table
                        rowKey="id"
                        size="small"
                        dataSource={jobs}
                        pagination={{ pageSize: 5 }}
                        columns={[
                          { title: "Job", dataIndex: "jobKey" },
                          { title: "To", dataIndex: "recipientContact" },
                          { title: "Ch.", dataIndex: "channel" },
                          { title: "Status", dataIndex: "status", render: (v) => <Tag color={v === "DELIVERED" ? "success" : v === "FAILED" ? "error" : "gold"} className="border-0 rounded-full text-[11px]">{v}</Tag> },
                          { title: "Retry", render: (_, r) => (r.status === "FAILED" || r.status === "QUEUED" ? <Button size="small" onClick={() => handleRetryJob(r.id)}>Retry</Button> : "—") },
                        ]}
                      />
                    </div>
                    <div className="space-y-3">
                      <h3 className="text-sm font-bold text-slate-800 m-0">Suppression List ({suppression.length}) &amp; Events ({events.length})</h3>
                      <div className="flex gap-2">
                        <Input size="small" placeholder="Suppress email/phone" value={supContact} onChange={(e) => setSupContact(e.target.value)} />
                        <Button size="small" onClick={handleAddSuppression}>Suppress</Button>
                      </div>
                      <Table
                        rowKey="id"
                        size="small"
                        dataSource={events.slice(0, 15)}
                        pagination={{ pageSize: 5 }}
                        columns={[
                          { title: "Job", dataIndex: "jobKey" },
                          { title: "Event", dataIndex: "eventType" },
                          { title: "Contact", dataIndex: "recipientContact" },
                        ]}
                      />
                    </div>
                  </div>
                </div>
              ),
            },
            {
              key: "marketing",
              label: `Marketing Automation (${workflows.length})`,
              children: (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="text-xs text-slate-600">Automated lifecycle journeys respecting customer promotional consent &amp; weekly frequency caps.</div>
                    <Input
                      size="small"
                      style={{ width: 260 }}
                      placeholder="Test target email (defaults to first client)"
                      value={triggerEmail}
                      onChange={(e) => setTriggerEmail(e.target.value)}
                    />
                  </div>
                  <Table
                    rowKey="id"
                    size="small"
                    dataSource={workflows}
                    pagination={false}
                    columns={[
                      { title: "Trigger", dataIndex: "triggerType", render: (v) => <span className="font-mono text-[11px]">{v}</span> },
                      { title: "Workflow Name", dataIndex: "name" },
                      { title: "Channel", dataIndex: "channel" },
                      { title: "Consent Req.", dataIndex: "requiresPromotionalConsent", render: (v) => (v ? "Strict Opt-In" : "Transactional") },
                      { title: "Runs / Conv.", render: (_, r) => `${r.triggeredCount} / ${r.convertedCount}` },
                      { title: "Active", render: (_, r) => <Switch size="small" checked={r.isActive} onChange={(val) => handleToggleWorkflow(r, val)} /> },
                      { title: "Run", render: (_, r) => <Button size="small" onClick={() => handleTriggerWorkflow(r)}>Trigger Now</Button> },
                    ]}
                  />
                </div>
              ),
            },
            {
              key: "reports",
              label: "BI & Business Reporting",
              children: biReport ? (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 text-xs">
                  <div className="border border-slate-200 rounded-2xl p-5 bg-slate-50 space-y-2">
                    <div className="font-bold text-sm text-[#22577A]">Revenue &amp; Funnel Conversion</div>
                    <div className="flex justify-between"><span>Gross Revenue:</span><strong>{fmtLkr(biReport.actualRevenue)}</strong></div>
                    <div className="flex justify-between"><span>Outstanding Balances:</span><strong>{fmtLkr(biReport.outstandingBalances)}</strong></div>
                    <div className="flex justify-between"><span>Orders Placed (Paid):</span><strong>{biReport.totalOrdersCount} ({biReport.paidOrdersCount})</strong></div>
                    <div className="flex justify-between"><span>Quote Acceptance Rate:</span><strong>{biReport.quoteAcceptanceRate}%</strong></div>
                    <div className="flex justify-between"><span>Inquiry-to-Order Conversion:</span><strong>{biReport.inquiryToOrderConversionRate}%</strong></div>
                    <div className="flex justify-between"><span>Product Views Tracked:</span><strong>{biReport.productViewsTotal}</strong></div>
                    <div className="flex justify-between"><span>Returning Customer Rate:</span><strong>{biReport.returningCustomerRate}% ({biReport.returningCustomersCount})</strong></div>
                  </div>
                  <div className="border border-slate-200 rounded-2xl p-5 bg-slate-50 space-y-2">
                    <div className="font-bold text-sm text-[#22577A]">Campaign &amp; After-Sales Service</div>
                    <div className="flex justify-between"><span>Active Automations:</span><strong>{biReport.campaignMetrics.activeAutomations}</strong></div>
                    <div className="flex justify-between"><span>Messages Delivered:</span><strong>{biReport.campaignMetrics.messagesDelivered}</strong></div>
                    <div className="flex justify-between"><span>Campaign Conversions:</span><strong>{biReport.campaignMetrics.campaignConversions}</strong></div>
                    <div className="flex justify-between"><span>Service Bookings (Completed):</span><strong>{biReport.servicePerformance.totalBookings} ({biReport.servicePerformance.completedBookings})</strong></div>
                    <div className="flex justify-between"><span>Warranty Approval Rate:</span><strong>{biReport.servicePerformance.warrantyApprovalRate}%</strong></div>
                    <div className="flex justify-between"><span>Avg Technician Rating:</span><strong>{biReport.servicePerformance.averageTechnicianRating} ★</strong></div>
                    <div className="flex justify-between"><span>Avg Recovery CSAT:</span><strong>{biReport.servicePerformance.averageCsatScore} / 5</strong></div>
                  </div>
                  <div className="border border-slate-200 rounded-2xl p-5 bg-slate-50 space-y-2">
                    <div className="font-bold text-sm text-[#22577A]">Contribution Margin Breakdown</div>
                    <div className="flex justify-between"><span>Gross Revenue:</span><strong>{fmtLkr(biReport.contributionMargin.grossRevenue)}</strong></div>
                    <div className="flex justify-between"><span>Procurement &amp; Parts Cost:</span><strong>-{fmtLkr(biReport.contributionMargin.procurementAndPartsCost)}</strong></div>
                    <div className="flex justify-between"><span>Refunds &amp; Recovery Cost:</span><strong>-{fmtLkr(biReport.contributionMargin.refundsAndRecoveryCost)}</strong></div>
                    <div className="flex justify-between"><span>WhatsApp &amp; SMS Comms Cost:</span><strong>-{fmtLkr(biReport.contributionMargin.commsSpendCost)}</strong></div>
                    <div className="pt-2 border-t border-slate-200 flex justify-between text-sm font-bold text-emerald-700">
                      <span>Net Contribution ({biReport.contributionMargin.marginPercent}%):</span>
                      <span>{fmtLkr(biReport.contributionMargin.netContribution)}</span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="py-8 text-center text-xs text-slate-400">Loading analytics...</div>
              ),
            },
          ]}
        />
      </div>

      {/* Customer 360 Drawer */}
      <Drawer
        title={profile360 ? `Customer 360° — ${profile360.customer.name}` : "Customer 360°"}
        open={Boolean(profile360)}
        onClose={() => setProfile360(null)}
        width={620}
      >
        {profile360 && (
          <div className="space-y-4 text-xs">
            <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 space-y-1">
              <div className="font-bold text-sm">{profile360.customer.name} ({profile360.customer.businessTier})</div>
              <div>Email: {profile360.customer.email} · Phone: {profile360.customer.phone || "N/A"}</div>
              <div>Preferences: {profile360.productPreferences.join(", ") || "None recorded"}</div>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="p-2.5 bg-sky-50 rounded-xl"><strong>{profile360.purchaseHistory.orders.length + profile360.purchaseHistory.enterpriseOrders.length}</strong><div>Orders</div></div>
              <div className="p-2.5 bg-sky-50 rounded-xl"><strong>{profile360.assets.length}</strong><div>Owned Assets</div></div>
              <div className="p-2.5 bg-sky-50 rounded-xl"><strong>{profile360.warranties.length}</strong><div>Warranties</div></div>
            </div>
            <div className="space-y-2 border-t border-slate-200 pt-3">
              <div className="font-bold">Schedule Follow-Up Task</div>
              <div className="flex gap-2">
                <Input placeholder="Follow-up action title" value={newTaskTitle} onChange={(e) => setNewTaskTitle(e.target.value)} />
                <Select
                  value={newTaskChannel}
                  onChange={setNewTaskChannel}
                  style={{ width: 120 }}
                  options={["CALL", "EMAIL", "WHATSAPP", "SMS", "SITE_VISIT"].map((c) => ({ label: c, value: c }))}
                />
                <Button type="primary" className="bg-[#22577A]" onClick={handleAddCrmTask}>Add</Button>
              </div>
              {profile360.followUpTasks.map((t) => (
                <div key={t.id} className="p-2 bg-slate-50 rounded-lg border border-slate-200 flex justify-between">
                  <span>{t.title} ({t.channel})</span>
                  <Tag className="border-0 rounded-full">{t.status}</Tag>
                </div>
              ))}
            </div>
          </div>
        )}
      </Drawer>

      {/* Edit Template Modal */}
      <Modal title={`Edit Template — ${editTpl?.templateKey || ""}`} open={Boolean(editTpl)} onCancel={() => setEditTpl(null)} onOk={handleSaveTemplate} okButtonProps={{ className: "bg-[#22577A]" }}>
        {editTpl && (
          <div className="space-y-3 pt-2">
            <Input value={editTpl.subject} onChange={(e) => setEditTpl({ ...editTpl, subject: e.target.value })} placeholder="Subject" />
            <Input.TextArea rows={4} value={editTpl.bodyTemplate} onChange={(e) => setEditTpl({ ...editTpl, bodyTemplate: e.target.value })} />
          </div>
        )}
      </Modal>

      {/* Send Message Job Modal */}
      <Modal title="Dispatch Notification Job" open={dispatchOpen} onCancel={() => setDispatchOpen(false)} onOk={handleSendMessageJob} okButtonProps={{ className: "bg-[#22577A]" }}>
        <div className="space-y-3 pt-2">
          <Input placeholder="Recipient email or phone" value={dispContact} onChange={(e) => setDispContact(e.target.value)} />
          <Select className="w-full" value={dispChannel} onChange={setDispChannel} options={["EMAIL", "WHATSAPP", "SMS"].map((c) => ({ label: c, value: c }))} />
          <Select className="w-full" value={dispTemplateKey} onChange={setDispTemplateKey} options={templates.map((t) => ({ label: t.name, value: t.templateKey }))} />
          <div className="flex items-center gap-2">
            <Switch size="small" checked={dispPromo} onChange={setDispPromo} />
            <span className="text-xs text-slate-600">Promotional message (enforces consent &amp; weekly cap)</span>
          </div>
        </div>
      </Modal>
    </AdminPortalShell>
  );
}
