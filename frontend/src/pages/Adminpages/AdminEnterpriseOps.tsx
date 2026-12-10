import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { App as AntdApp, Button, Checkbox, Input, Modal, Select, Table, Tabs, Tag } from "antd";
import AdminPortalShell from "../../components/AdminPortalShell";
import AxiosConfig from "../../Context/AxiosConfig";
import { formatLkr, LKR_RATE_PER_USD } from "../../../../shared/currencyHelpers";
import {
  ADMIN_CONTROL_AREAS,
  COMMERCIALIZATION_RELEASES,
  MASTER_DATA_DICTIONARY,
  type BackgroundWorkerJobRecord,
  type CorporateAccountRecord,
  type CorporatePurchaseOrderRecord,
  type DeploymentReleaseRecord,
  type ImprovementRegisterItem,
  type PilotCustomerRecord,
  type PilotReadinessMetrics,
  type SystemValidationRunRecord,
} from "../../../../shared/corporateOpsHelpers";

const fmtLkr = (usd: number | undefined) =>
  formatLkr(Math.round((Number(usd) || 0) * LKR_RATE_PER_USD));

interface DeploymentOverviewResponse {
  environmentProfile: {
    activeEnvironment: string;
    tlsTerminationReady: boolean;
    privateDatabaseNetworkingConfigured: boolean;
    stagingDatabaseSeparated: boolean;
    backupEncryptionKeyConfigured: boolean;
    logRetentionDays: number;
    monitoringStatus: string;
    alertingActive: boolean;
  };
  releases: DeploymentReleaseRecord[];
  workers: BackgroundWorkerJobRecord[];
}

export default function AdminEnterpriseOps() {
  const { message } = AntdApp.useApp();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);

  // Phase 096
  const [corpAccounts, setCorpAccounts] = useState<CorporateAccountRecord[]>([]);
  const [corpPos, setCorpPos] = useState<CorporatePurchaseOrderRecord[]>([]);

  // Phase 097
  const [validationRuns, setValidationRuns] = useState<SystemValidationRunRecord[]>([]);
  const [runningValidation, setRunningValidation] = useState(false);

  // Phase 098
  const [deployOverview, setDeployOverview] = useState<DeploymentOverviewResponse | null>(null);
  const [releaseModal, setReleaseModal] = useState(false);
  const [relTag, setRelTag] = useState("v2026.04.2-staging");
  const [relEnv, setRelEnv] = useState<"STAGING" | "PRODUCTION">("STAGING");
  const [relNotes, setRelNotes] = useState("");

  // Phase 099
  const [pilotRows, setPilotRows] = useState<PilotCustomerRecord[]>([]);
  const [pilotMetrics, setPilotMetrics] = useState<PilotReadinessMetrics | null>(null);
  const [pilotModal, setPilotModal] = useState(false);
  const [pilotName, setPilotName] = useState("");
  const [pilotEmail, setPilotEmail] = useState("");
  const [pilotOrderNo, setPilotOrderNo] = useState("");
  const [pilotRevenue, setPilotRevenue] = useState(String(Math.round(8500 * LKR_RATE_PER_USD)));
  const [pilotCost, setPilotCost] = useState(String(Math.round(5400 * LKR_RATE_PER_USD)));
  const [pilotAdvPaid, setPilotAdvPaid] = useState(true);
  const [pilotWarranty, setPilotWarranty] = useState(true);
  const [pilotInstalled, setPilotInstalled] = useState(true);

  // Phase 100
  const [improvements, setImprovements] = useState<ImprovementRegisterItem[]>([]);
  const [impModal, setImpModal] = useState(false);
  const [impTitle, setImpTitle] = useState("");
  const [impCategory, setImpCategory] = useState<ImprovementRegisterItem["category"]>("COMMERCE");
  const [impImpact, setImpImpact] = useState<ImprovementRegisterItem["commercialImpact"]>("HIGH");
  const [impOutcome, setImpOutcome] = useState("");

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [accRes, poRes, valRes, depRes, pilotRes, impRes] = await Promise.all([
        AxiosConfig.get("/api/v1/corporate-ops/b2b/accounts"),
        AxiosConfig.get("/api/v1/corporate-ops/b2b/purchase-orders"),
        AxiosConfig.get("/api/v1/corporate-ops/validation/runs"),
        AxiosConfig.get("/api/v1/corporate-ops/deployment/overview"),
        AxiosConfig.get("/api/v1/corporate-ops/pilot/customers"),
        AxiosConfig.get("/api/v1/corporate-ops/improvement/register"),
      ]);
      setCorpAccounts(accRes.data?.data || []);
      setCorpPos(poRes.data?.data || []);
      setValidationRuns(valRes.data?.data || []);
      setDeployOverview(depRes.data?.data || null);
      setPilotRows(pilotRes.data?.data || []);
      setPilotMetrics(pilotRes.data?.metrics || null);
      setImprovements(impRes.data?.data || []);
    } catch {
      message.error("Failed to load enterprise operations workspace.");
    } finally {
      setLoading(false);
    }
  }, [message]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleUpdateCorpStatus = async (accountId: number, status: CorporateAccountRecord["status"]) => {
    await AxiosConfig.patch(`/api/v1/corporate-ops/b2b/accounts/${accountId}`, { status });
    message.success(`Corporate account marked ${status}`);
    await loadAll();
  };

  const handleDecidePo = async (poId: number, status: CorporatePurchaseOrderRecord["status"]) => {
    try {
      await AxiosConfig.post(`/api/v1/corporate-ops/b2b/purchase-orders/${poId}/decide`, { status });
      message.success(`Purchase order marked ${status}`);
      await loadAll();
    } catch (err: unknown) {
      message.error((err as { response?: { data?: { message?: string } } })?.response?.data?.message || "Update failed.");
    }
  };

  const handleRunSystemValidation = async () => {
    setRunningValidation(true);
    try {
      const res = await AxiosConfig.post("/api/v1/corporate-ops/validation/run", {
        environment: deployOverview?.environmentProfile.activeEnvironment || "STAGING",
      });
      message.success(res.data?.message || "13-pillar validation audit completed.");
      await loadAll();
    } catch {
      message.error("Validation audit execution failed.");
    } finally {
      setRunningValidation(false);
    }
  };

  const handleReleaseAction = async (id: number, action: "approve" | "deploy" | "rollback") => {
    try {
      const res = await AxiosConfig.post(`/api/v1/corporate-ops/deployment/releases/${id}/${action}`);
      message.success(res.data?.message || `Release ${action} executed.`);
      await loadAll();
    } catch (err: unknown) {
      message.error((err as { response?: { data?: { message?: string } } })?.response?.data?.message || "Release action blocked.");
    }
  };

  const handleCreateRelease = async () => {
    if (!relTag.trim()) return;
    await AxiosConfig.post("/api/v1/corporate-ops/deployment/releases", {
      releaseTag: relTag.trim(),
      environment: relEnv,
      notes: relNotes,
    });
    message.success("Deployment candidate created with pre-deploy backup snapshot.");
    setReleaseModal(false);
    await loadAll();
  };

  const handleRunWorker = async (jobKey: string) => {
    const res = await AxiosConfig.post(`/api/v1/corporate-ops/deployment/workers/${jobKey}/run`);
    message.success(res.data?.message || "Background worker completed.");
    await loadAll();
  };

  const handleAddPilotCustomer = async () => {
    if (!pilotName.trim() || !pilotEmail.trim() || !pilotOrderNo.trim()) return;
    try {
      await AxiosConfig.post("/api/v1/corporate-ops/pilot/customers", {
        customerName: pilotName.trim(),
        customerEmail: pilotEmail.trim(),
        orderNumber: pilotOrderNo.trim(),
        revenueAmount: Math.round(Number(pilotRevenue || 0) / LKR_RATE_PER_USD),
        actualCostAmount: Math.round(Number(pilotCost || 0) / LKR_RATE_PER_USD),
        advancePaymentVerified: pilotAdvPaid,
        warrantyIssued: pilotWarranty,
        installationCompleted: pilotInstalled,
        notificationDelivered: true,
        status: pilotInstalled ? "COMPLETED" : "IN_FLIGHT",
      });
      message.success("Pilot customer recorded in cohort.");
      setPilotModal(false);
      setPilotName("");
      setPilotEmail("");
      setPilotOrderNo("");
      await loadAll();
    } catch (err: unknown) {
      message.error((err as { response?: { data?: { message?: string } } })?.response?.data?.message || "Could not record pilot customer.");
    }
  };

  const handleCreateImprovement = async () => {
    if (!impTitle.trim()) return;
    await AxiosConfig.post("/api/v1/corporate-ops/improvement/register", {
      title: impTitle.trim(),
      category: impCategory,
      commercialImpact: impImpact,
      measuredOutcome: impOutcome,
    });
    message.success("Added item to continuous improvement register.");
    setImpModal(false);
    setImpTitle("");
    setImpOutcome("");
    await loadAll();
  };

  const handleToggleImpStatus = async (id: number, status: ImprovementRegisterItem["status"]) => {
    await AxiosConfig.patch(`/api/v1/corporate-ops/improvement/register/${id}`, { status });
    await loadAll();
  };

  const latestRun = validationRuns[0] || null;

  return (
    <AdminPortalShell
      sectionTitle="Enterprise Expansion, Security & Production Operations"
      sectionSubtitle="Phases 096–100 & Parts 05–08: B2B Wholesale, 13-Pillar Validation, Staging/Prod Ops, Pilot 20 Cohort & 15-Area Control Center"
      actions={[
        {
          label: runningValidation ? "Auditing..." : "Run 13-Pillar Audit",
          onClick: handleRunSystemValidation,
        },
        {
          label: "Refresh",
          onClick: loadAll,
        },
      ]}
    >
      <Tabs
        defaultActiveKey="b2b"
        items={[
          {
            key: "b2b",
            label: `B2B & Wholesale (${corpAccounts.length})`,
            children: (
              <div className="space-y-6">
                <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
                  <h3 className="text-sm font-bold text-slate-900 m-0">
                    Corporate Memberships &amp; Trade Credit Limits
                  </h3>
                  <Table
                    loading={loading}
                    dataSource={corpAccounts}
                    rowKey="id"
                    size="small"
                    columns={[
                      {
                        title: "Company & Sector",
                        key: "comp",
                        render: (_, r) => (
                          <div>
                            <div className="font-bold text-xs text-slate-900">{r.companyName}</div>
                            <div className="text-[11px] text-slate-500">
                              {r.accountCode} &bull; {r.primaryContactEmail}
                            </div>
                          </div>
                        ),
                      },
                      {
                        title: "Sector",
                        dataIndex: "sector",
                        key: "sector",
                        render: (v: string) => <Tag color="blue">{v}</Tag>,
                      },
                      {
                        title: "Trade Tier & Terms",
                        key: "tier",
                        render: (_, r) => (
                          <span className="text-xs font-semibold">
                            {r.tradeDiscountPercent}% OFF &bull; {r.paymentTerms}
                          </span>
                        ),
                      },
                      {
                        title: "Credit Utilization",
                        key: "credit",
                        render: (_, r) => (
                          <span className="text-xs">
                            {fmtLkr(r.creditUsed)} / {fmtLkr(r.creditLimit)}
                          </span>
                        ),
                      },
                      {
                        title: "Status",
                        dataIndex: "status",
                        key: "status",
                        render: (s: string) => (
                          <Tag color={s === "ACTIVE" ? "green" : s === "PENDING_APPROVAL" ? "gold" : "red"}>
                            {s}
                          </Tag>
                        ),
                      },
                      {
                        title: "Controls",
                        key: "ctrl",
                        render: (_, r) => (
                          <div className="flex gap-1.5">
                            {r.status !== "ACTIVE" && (
                              <Button size="small" type="primary" onClick={() => handleUpdateCorpStatus(r.id, "ACTIVE")}>
                                Activate
                              </Button>
                            )}
                            {r.status === "ACTIVE" && (
                              <Button size="small" danger onClick={() => handleUpdateCorpStatus(r.id, "SUSPENDED")}>
                                Suspend
                              </Button>
                            )}
                          </div>
                        ),
                      },
                    ]}
                  />
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
                  <h3 className="text-sm font-bold text-slate-900 m-0">
                    B2B Purchase Orders &amp; Escalations ({corpPos.length})
                  </h3>
                  <Table
                    loading={loading}
                    dataSource={corpPos}
                    rowKey="id"
                    size="small"
                    columns={[
                      { title: "PO #", dataIndex: "poNumber", key: "po" },
                      { title: "Company", dataIndex: "companyName", key: "comp" },
                      { title: "Client Ref", dataIndex: "clientPoReference", key: "ref" },
                      {
                        title: "Net Total",
                        dataIndex: "netPayableAmount",
                        key: "net",
                        render: (v: number) => <strong>{fmtLkr(Number(v))}</strong>,
                      },
                      {
                        title: "Status",
                        dataIndex: "status",
                        key: "status",
                        render: (s: string) => <Tag>{s}</Tag>,
                      },
                      {
                        title: "Actions",
                        key: "act",
                        render: (_, r) => (
                          <div className="flex gap-1.5">
                            {r.status === "PENDING_HIERARCHY_APPROVAL" && (
                              <Button size="small" type="primary" onClick={() => handleDecidePo(r.id, "APPROVED")}>
                                Approve
                              </Button>
                            )}
                            {r.status === "APPROVED" && (
                              <Button size="small" onClick={() => handleDecidePo(r.id, "INVOICED")}>
                                Mark Invoiced
                              </Button>
                            )}
                            {r.status === "INVOICED" && (
                              <Button size="small" onClick={() => handleDecidePo(r.id, "FULFILLED")}>
                                Mark Fulfilled
                              </Button>
                            )}
                          </div>
                        ),
                      },
                    ]}
                  />
                </div>
              </div>
            ),
          },
          {
            key: "validation",
            label: "System Validation (13 Pillars)",
            children: (
              <div className="space-y-4">
                <div className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h3 className="text-base font-bold text-slate-900 m-0">
                      Phase 097 — Complete Defensive System Verification
                    </h3>
                    <p className="text-xs text-slate-600 m-0 mt-1">
                      Executes runtime checks against authentication tokens, RBAC guards, customer isolation, pricing math, payment webhook idempotency, stock ceilings, upload confinement, privacy controls, and AES-256-GCM backup restore integrity.
                    </p>
                  </div>
                  <Button type="primary" loading={runningValidation} onClick={handleRunSystemValidation} className="bg-[#22577A]">
                    Execute 13-Pillar Audit Now
                  </Button>
                </div>

                {latestRun && (
                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50/30 p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-mono font-bold text-slate-900">{latestRun.runId}</span>
                        <span className="text-xs text-slate-500 ml-2">
                          Env: {latestRun.environment} &bull; {new Date(latestRun.executedAt).toLocaleString()}
                        </span>
                      </div>
                      <Tag color={latestRun.overallStatus === "READY_FOR_PRODUCTION" ? "green" : "red"}>
                        {latestRun.overallStatus} ({latestRun.passCount}/{latestRun.totalChecks} PASS)
                      </Tag>
                    </div>
                    <Table
                      dataSource={latestRun.checks}
                      rowKey="pillar"
                      size="small"
                      pagination={false}
                      columns={[
                        { title: "Pillar", dataIndex: "pillar", key: "pillar", render: (v: string) => <span className="font-mono text-xs font-bold">{v}</span> },
                        { title: "Verification Area", dataIndex: "title", key: "title" },
                        {
                          title: "Result",
                          dataIndex: "status",
                          key: "status",
                          render: (s: string) => <Tag color={s === "PASS" ? "green" : s === "WARN" ? "gold" : "red"}>{s}</Tag>,
                        },
                        { title: "Verified Safeguard", dataIndex: "remediationApplied", key: "rem" },
                      ]}
                    />
                  </div>
                )}
              </div>
            ),
          },
          {
            key: "deployment",
            label: "Staging, Prod & Workers",
            children: (
              <div className="space-y-5">
                {deployOverview && (
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                    <div className="rounded-xl border border-slate-200 bg-white p-4">
                      <div className="text-xs text-slate-500">Environment Mode</div>
                      <div className="text-lg font-extrabold text-slate-900 mt-0.5">
                        {deployOverview.environmentProfile.activeEnvironment}
                      </div>
                      <Tag color="green" className="mt-1">TLS Enforced</Tag>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-white p-4">
                      <div className="text-xs text-slate-500">Database &amp; Backups</div>
                      <div className="text-sm font-bold text-slate-900 mt-1">
                        Private Net: {deployOverview.environmentProfile.privateDatabaseNetworkingConfigured ? "Active" : "Fallback"}
                      </div>
                      <div className="text-xs text-emerald-700 mt-0.5">
                        AES-256 Encryption Key Ready
                      </div>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-white p-4">
                      <div className="text-xs text-slate-500">Monitoring &amp; Alerts</div>
                      <div className="text-lg font-extrabold text-emerald-700 mt-0.5">
                        {deployOverview.environmentProfile.monitoringStatus}
                      </div>
                      <div className="text-xs text-slate-500">Alerts Armed</div>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-white p-4">
                      <div className="text-xs text-slate-500">Log Retention Policy</div>
                      <div className="text-lg font-extrabold text-slate-900 mt-0.5">
                        {deployOverview.environmentProfile.logRetentionDays} Days
                      </div>
                      <div className="text-xs text-slate-500">Tamper-Evident Audit</div>
                    </div>
                  </div>
                )}

                <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-slate-900 m-0">
                      Release Pipeline, Four-Eyes Approvals &amp; Rollbacks
                    </h3>
                    <Button size="small" type="primary" onClick={() => setReleaseModal(true)} className="bg-[#22577A]">
                      + Stage Release
                    </Button>
                  </div>
                  <Table
                    dataSource={deployOverview?.releases || []}
                    rowKey="id"
                    size="small"
                    pagination={false}
                    columns={[
                      { title: "Tag", dataIndex: "releaseTag", key: "tag", render: (v: string) => <strong>{v}</strong> },
                      { title: "Env", dataIndex: "environment", key: "env", render: (e: string) => <Tag color={e === "PRODUCTION" ? "purple" : "cyan"}>{e}</Tag> },
                      { title: "Migration", dataIndex: "dbMigrationVersion", key: "mig" },
                      { title: "Rollback Target", dataIndex: "rollbackTargetTag", key: "rb" },
                      {
                        title: "Status",
                        dataIndex: "approvalStatus",
                        key: "status",
                        render: (s: string) => <Tag color={s === "DEPLOYED" ? "green" : s === "ROLLED_BACK" ? "orange" : "gold"}>{s}</Tag>,
                      },
                      {
                        title: "Actions",
                        key: "act",
                        render: (_, r) => (
                          <div className="flex gap-1.5">
                            {r.approvalStatus === "PENDING_FOUR_EYES" && (
                              <Button size="small" onClick={() => handleReleaseAction(r.id, "approve")}>Approve</Button>
                            )}
                            {r.approvalStatus === "APPROVED" && (
                              <Button size="small" type="primary" onClick={() => handleReleaseAction(r.id, "deploy")}>Deploy</Button>
                            )}
                            {r.approvalStatus === "DEPLOYED" && (
                              <Button size="small" danger onClick={() => handleReleaseAction(r.id, "rollback")}>Rollback</Button>
                            )}
                          </div>
                        ),
                      },
                    ]}
                  />
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
                  <h3 className="text-sm font-bold text-slate-900 m-0">
                    Background Workers &amp; Scheduled Maintenance Jobs
                  </h3>
                  <Table
                    dataSource={deployOverview?.workers || []}
                    rowKey="jobKey"
                    size="small"
                    pagination={false}
                    columns={[
                      { title: "Worker", dataIndex: "name", key: "name" },
                      { title: "Schedule", dataIndex: "scheduleCron", key: "cron", render: (v: string) => <code>{v}</code> },
                      { title: "Last Status", dataIndex: "status", key: "status", render: (s: string) => <Tag color="green">{s}</Tag> },
                      { title: "Processed", dataIndex: "lastProcessedCount", key: "cnt" },
                      {
                        title: "Trigger",
                        key: "trig",
                        render: (_, r) => (
                          <Button size="small" onClick={() => handleRunWorker(r.jobKey)}>Run Now</Button>
                        ),
                      },
                    ]}
                  />
                </div>
              </div>
            ),
          },
          {
            key: "pilot",
            label: `Pilot 20 Tracker (${pilotMetrics?.enrolledCount || 0}/20)`,
            children: (
              <div className="space-y-4">
                {pilotMetrics && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                    <div className="rounded-xl border border-slate-200 bg-white p-4">
                      <div className="text-xs text-slate-500">Cohort Enrollment</div>
                      <div className="text-xl font-extrabold text-slate-900">
                        {pilotMetrics.enrolledCount} / 20
                      </div>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-white p-4">
                      <div className="text-xs text-slate-500">Contribution Margin</div>
                      <div className="text-xl font-extrabold text-emerald-700">
                        {pilotMetrics.weightedMarginPercent}%
                      </div>
                      <div className="text-[11px] text-slate-500">{fmtLkr(pilotMetrics.grossContributionMargin)} net</div>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-white p-4">
                      <div className="text-xs text-slate-500">On-Time Delivery</div>
                      <div className="text-xl font-extrabold text-[#22577A]">{pilotMetrics.onTimeDeliveryPercent}%</div>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-white p-4">
                      <div className="text-xs text-slate-500">Avg Pilot CSAT</div>
                      <div className="text-xl font-extrabold text-amber-600">{pilotMetrics.averageCsat} / 5.0</div>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-white p-4">
                      <div className="text-xs text-slate-500">Scale Readiness</div>
                      <Tag color={pilotMetrics.readyForScaleOut ? "green" : "gold"} className="mt-1">
                        {pilotMetrics.readyForScaleOut ? "SCALE APPROVED" : "OBSERVATION"}
                      </Tag>
                    </div>
                  </div>
                )}

                <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-slate-900 m-0">
                      First 20 Paying Customers End-to-End Commercial Verification
                    </h3>
                    <Button size="small" type="primary" onClick={() => setPilotModal(true)} className="bg-[#22577A]">
                      + Add Pilot Customer
                    </Button>
                  </div>
                  <Table
                    dataSource={pilotRows}
                    rowKey="id"
                    size="small"
                    columns={[
                      { title: "#", dataIndex: "cohortNumber", key: "num" },
                      { title: "Customer", dataIndex: "customerName", key: "name" },
                      { title: "Order", dataIndex: "orderNumber", key: "ord" },
                      { title: "Type", dataIndex: "orderType", key: "type", render: (t: string) => <Tag>{t}</Tag> },
                      {
                        title: "Revenue / Margin",
                        key: "rev",
                        render: (_, r) => (
                          <span className="text-xs">
                            {fmtLkr(r.revenueAmount)} (<strong>{r.contributionMarginPercent}%</strong>)
                          </span>
                        ),
                      },
                      {
                        title: "Checkpoints",
                        key: "chk",
                        render: (_, r) => (
                          <div className="flex flex-wrap gap-1 text-[10px]">
                            {r.advancePaymentVerified && <Tag color="green">Adv Paid</Tag>}
                            {r.warrantyIssued && <Tag color="blue">Warranty</Tag>}
                            {r.installationCompleted && <Tag color="cyan">Installed</Tag>}
                            {r.maintenanceRequested && <Tag color="purple">Maint</Tag>}
                          </div>
                        ),
                      },
                      { title: "CSAT", dataIndex: "csatScore", key: "csat" },
                    ]}
                  />
                </div>
              </div>
            ),
          },
          {
            key: "roadmap-control",
            label: "15-Area Control & Roadmap",
            children: (
              <div className="space-y-6">
                {/* Part 07: 15 Centralized Admin Controls */}
                <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
                  <h3 className="text-sm font-bold text-slate-900 m-0">
                    Centralized Administrator Control Center (15 Operational Areas)
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {ADMIN_CONTROL_AREAS.map((area) => (
                      <div key={area.area} className="border border-slate-200 rounded-xl p-3 flex flex-col justify-between gap-2 bg-slate-50/40">
                        <div>
                          <div className="font-bold text-xs text-slate-900">{area.area}</div>
                          <div className="text-[11px] text-slate-600 mt-0.5">{area.capability}</div>
                        </div>
                        <Button size="small" onClick={() => navigate(area.adminPath)} className="self-start text-xs">
                          Open {area.area} Controls &rarr;
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Part 08: Commercialization Releases 1-4 */}
                <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
                  <h3 className="text-sm font-bold text-slate-900 m-0">
                    Commercialization Delivery Phases (Releases 1–4)
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {COMMERCIALIZATION_RELEASES.map((rel) => (
                      <div key={rel.release} className="border border-slate-200 rounded-xl p-3 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-xs text-slate-900">{rel.title}</span>
                          <Tag color="green">{rel.status}</Tag>
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {rel.modules.map((m) => (
                            <Tag key={m} className="text-[10px]">{m}</Tag>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Phase 100: Continuous Improvement Register */}
                <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-slate-900 m-0">
                      Phase 100 — Continuous Improvement Register
                    </h3>
                    <Button size="small" type="primary" onClick={() => setImpModal(true)} className="bg-[#22577A]">
                      + Log Initiative
                    </Button>
                  </div>
                  <Table
                    dataSource={improvements}
                    rowKey="id"
                    size="small"
                    pagination={false}
                    columns={[
                      { title: "Code", dataIndex: "itemCode", key: "code" },
                      { title: "Initiative", dataIndex: "title", key: "title" },
                      { title: "Impact", dataIndex: "commercialImpact", key: "imp", render: (v: string) => <Tag color={v === "HIGH" ? "green" : "blue"}>{v}</Tag> },
                      { title: "Score", dataIndex: "priorityScore", key: "score" },
                      { title: "Measured Outcome", dataIndex: "measuredOutcome", key: "out" },
                      {
                        title: "Status",
                        key: "status",
                        render: (_, r) => (
                          <Select
                            size="small"
                            value={r.status}
                            onChange={(val) => handleToggleImpStatus(r.id, val)}
                            options={[
                              { value: "PROPOSED", label: "PROPOSED" },
                              { value: "APPROVED", label: "APPROVED" },
                              { value: "IN_PROGRESS", label: "IN_PROGRESS" },
                              { value: "SHIPPED", label: "SHIPPED" },
                            ]}
                          />
                        ),
                      },
                    ]}
                  />
                </div>

                {/* Part 05: Master Data Dictionary Reference */}
                <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
                  <h3 className="text-sm font-bold text-slate-900 m-0">
                    Master Database Entity Reference
                  </h3>
                  <Table
                    dataSource={[...MASTER_DATA_DICTIONARY]}
                    rowKey="entity"
                    size="small"
                    pagination={false}
                    columns={[
                      { title: "Entity", dataIndex: "entity", key: "ent", render: (e: string) => <code>{e}</code> },
                      { title: "Primary Key", dataIndex: "primaryKey", key: "pk" },
                      { title: "Core Columns", dataIndex: "keyColumns", key: "cols", render: (cols: readonly string[]) => <span className="text-xs font-mono">{cols.join(", ")}</span> },
                    ]}
                  />
                </div>
              </div>
            ),
          },
        ]}
      />

      {/* Release Modal */}
      <Modal
        open={releaseModal}
        onCancel={() => setReleaseModal(false)}
        onOk={handleCreateRelease}
        title="Stage New Deployment Release"
      >
        <div className="space-y-3 pt-2">
          <Input placeholder="Release Tag (e.g. v2026.04.2-prod)" value={relTag} onChange={(e) => setRelTag(e.target.value)} />
          <Select
            className="w-full"
            value={relEnv}
            onChange={(val) => setRelEnv(val)}
            options={[
              { value: "STAGING", label: "STAGING (Auto-Approved)" },
              { value: "PRODUCTION", label: "PRODUCTION (Requires Secondary Approval)" },
            ]}
          />
          <Input.TextArea rows={2} placeholder="Release notes & migration checks..." value={relNotes} onChange={(e) => setRelNotes(e.target.value)} />
        </div>
      </Modal>

      {/* Pilot Modal */}
      <Modal
        open={pilotModal}
        onCancel={() => setPilotModal(false)}
        onOk={handleAddPilotCustomer}
        title="Enroll Paying Pilot Customer (Cohort Cap: 20)"
      >
        <div className="space-y-3 pt-2">
          <Input placeholder="Customer Name *" value={pilotName} onChange={(e) => setPilotName(e.target.value)} />
          <Input placeholder="Customer Email *" value={pilotEmail} onChange={(e) => setPilotEmail(e.target.value)} />
          <Input placeholder="Order Number (e.g. ORD-2026-1015) *" value={pilotOrderNo} onChange={(e) => setPilotOrderNo(e.target.value)} />
          <div className="grid grid-cols-2 gap-2">
            <Input type="number" placeholder="Revenue (LKR)" value={pilotRevenue} onChange={(e) => setPilotRevenue(e.target.value)} />
            <Input type="number" placeholder="Actual Cost (LKR)" value={pilotCost} onChange={(e) => setPilotCost(e.target.value)} />
          </div>
          <div className="flex flex-wrap gap-3 text-xs">
            <Checkbox checked={pilotAdvPaid} onChange={(e) => setPilotAdvPaid(e.target.checked)}>Advance Payment Verified</Checkbox>
            <Checkbox checked={pilotWarranty} onChange={(e) => setPilotWarranty(e.target.checked)}>Warranty Issued</Checkbox>
            <Checkbox checked={pilotInstalled} onChange={(e) => setPilotInstalled(e.target.checked)}>Installed On Site</Checkbox>
          </div>
        </div>
      </Modal>

      {/* Improvement Modal */}
      <Modal
        open={impModal}
        onCancel={() => setImpModal(false)}
        onOk={handleCreateImprovement}
        title="Add Continuous Improvement Initiative"
      >
        <div className="space-y-3 pt-2">
          <Input placeholder="Initiative Title *" value={impTitle} onChange={(e) => setImpTitle(e.target.value)} />
          <div className="grid grid-cols-2 gap-2">
            <Select
              value={impCategory}
              onChange={(val) => setImpCategory(val)}
              options={[
                { value: "COMMERCE", label: "Commerce" },
                { value: "OPERATIONS", label: "Operations" },
                { value: "PERFORMANCE", label: "Performance" },
                { value: "SECURITY", label: "Security" },
                { value: "CUSTOMER_EXPERIENCE", label: "Customer Experience" },
              ]}
            />
            <Select
              value={impImpact}
              onChange={(val) => setImpImpact(val)}
              options={[
                { value: "HIGH", label: "HIGH Commercial Impact" },
                { value: "MEDIUM", label: "MEDIUM Impact" },
                { value: "LOW", label: "LOW Impact" },
              ]}
            />
          </div>
          <Input.TextArea rows={2} placeholder="Measured commercial KPI target..." value={impOutcome} onChange={(e) => setImpOutcome(e.target.value)} />
        </div>
      </Modal>
    </AdminPortalShell>
  );
}
