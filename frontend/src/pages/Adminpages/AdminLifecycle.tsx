import { useCallback, useEffect, useState } from "react";
import { App as AntdApp, Button, Input, Modal, Select, Switch, Table, Tabs, Tag } from "antd";
import AdminPortalShell from "../../components/AdminPortalShell";
import AxiosConfig from "../../Context/AxiosConfig";
import { formatLkr, LKR_RATE_PER_USD } from "../../../../shared/currencyHelpers";
import {
  SUPPORTIVE_SERVICE_CATEGORIES,
  type CustomerAssetRecord,
  type CustomerComplaintRecord,
  type MaintenancePlanRecord,
  type ServiceBookingRecord,
  type SparePartRecord,
  type TechnicianPartnerRecord,
  type WarrantyCertificateRecord,
  type WarrantyClaimRecord,
  type WarrantyRuleRecord,
} from "../../../../shared/lifecycleCrmHelpers";

const fmtLkr = (usd: number | undefined) =>
  formatLkr(Math.round((Number(usd) || 0) * LKR_RATE_PER_USD));

export default function AdminLifecycle() {
  const { message } = AntdApp.useApp();
  const [loading, setLoading] = useState(true);
  const [assets, setAssets] = useState<CustomerAssetRecord[]>([]);
  const [rules, setRules] = useState<WarrantyRuleRecord[]>([]);
  const [certs, setCerts] = useState<WarrantyCertificateRecord[]>([]);
  const [claims, setClaims] = useState<WarrantyClaimRecord[]>([]);
  const [maintenance, setMaintenance] = useState<MaintenancePlanRecord[]>([]);
  const [bookings, setBookings] = useState<ServiceBookingRecord[]>([]);
  const [technicians, setTechnicians] = useState<TechnicianPartnerRecord[]>([]);
  const [spareParts, setSpareParts] = useState<SparePartRecord[]>([]);
  const [complaints, setComplaints] = useState<CustomerComplaintRecord[]>([]);

  // Rule modal
  const [ruleModal, setRuleModal] = useState(false);
  const [ruleName, setRuleName] = useState("");
  const [rulePeriod, setRulePeriod] = useState("");
  const [ruleComponent, setRuleComponent] = useState("STRUCTURAL_FRAME");
  const [ruleMonths, setRuleMonths] = useState("36");
  const [ruleInstallReq, setRuleInstallReq] = useState(false);

  // Claim action modal
  const [activeClaim, setActiveClaim] = useState<WarrantyClaimRecord | null>(null);
  const [claimStatus, setClaimStatus] = useState<WarrantyClaimRecord["status"]>("APPROVED");
  const [claimCoverage, setClaimCoverage] = useState<WarrantyClaimRecord["coverageDecision"]>("COVERED");
  const [claimReason, setClaimReason] = useState("");
  const [claimResolution, setClaimResolution] = useState<WarrantyClaimRecord["resolutionType"]>("REPAIR");
  const [claimTechId, setClaimTechId] = useState<number | undefined>(undefined);

  // Spare part modal
  const [partModal, setPartModal] = useState(false);
  const [partSku, setPartSku] = useState("");
  const [partName, setPartName] = useState("");
  const [partStock, setPartStock] = useState("15");
  const [partPrice, setPartPrice] = useState(String(Math.round(45 * LKR_RATE_PER_USD)));

  // Complaint update modal
  const [activeComplaint, setActiveComplaint] = useState<CustomerComplaintRecord | null>(null);
  const [cmpLevel, setCmpLevel] = useState<CustomerComplaintRecord["escalationLevel"]>("L2_SUPERVISOR");
  const [cmpStatus, setCmpStatus] = useState<CustomerComplaintRecord["status"]>("ACTION_TAKEN");
  const [cmpAction, setCmpAction] = useState("");
  const [cmpRefundAmt, setCmpRefundAmt] = useState("0");

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [aRes, rRes, cRes, clRes, mRes, bRes, tRes, spRes, cmpRes] = await Promise.all([
        AxiosConfig.get("/api/v1/lifecycle/assets"),
        AxiosConfig.get("/api/v1/lifecycle/warranties/rules"),
        AxiosConfig.get("/api/v1/lifecycle/warranties/certificates"),
        AxiosConfig.get("/api/v1/lifecycle/warranties/claims"),
        AxiosConfig.get("/api/v1/lifecycle/maintenance"),
        AxiosConfig.get("/api/v1/lifecycle/services/bookings"),
        AxiosConfig.get("/api/v1/lifecycle/technicians"),
        AxiosConfig.get("/api/v1/lifecycle/spare-parts"),
        AxiosConfig.get("/api/v1/lifecycle/complaints"),
      ]);
      setAssets(aRes.data?.data || []);
      setRules(rRes.data?.data || []);
      setCerts(cRes.data?.data || []);
      setClaims(clRes.data?.data || []);
      setMaintenance(mRes.data?.data || []);
      setBookings(bRes.data?.data || []);
      setTechnicians(tRes.data?.data || []);
      setSpareParts(spRes.data?.data || []);
      setComplaints(cmpRes.data?.data || []);
    } catch {
      message.error("Failed to load lifecycle operations.");
    } finally {
      setLoading(false);
    }
  }, [message]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleVerifyAsset = async (assetId: number, status: "VERIFIED" | "REJECTED") => {
    await AxiosConfig.patch(`/api/v1/lifecycle/assets/${assetId}/verify`, { status });
    message.success(`Asset ${status}`);
    await loadAll();
  };

  const handleIssueCertificate = async (asset: CustomerAssetRecord) => {
    await AxiosConfig.post("/api/v1/lifecycle/warranties/certificates", {
      assetId: asset.id,
      orderId: asset.orderId,
      customerUserId: asset.customerUserId,
      customerEmail: asset.customerEmail,
      customerName: asset.customerName,
      productId: asset.productId,
      productName: asset.productName,
      variantLabel: asset.variantLabel,
      installationCompleted: true,
    });
    message.success("Digital warranty certificate generated with policy snapshot.");
    await loadAll();
  };

  const handleSaveRule = async () => {
    if (!ruleName.trim() || !rulePeriod.trim()) return;
    await AxiosConfig.post("/api/v1/lifecycle/warranties/rules", {
      name: ruleName.trim(),
      periodLabel: rulePeriod.trim(),
      componentType: ruleComponent,
      durationMonths: Number(ruleMonths || 24),
      installationRequired: ruleInstallReq,
    });
    message.success("Warranty rule saved.");
    setRuleModal(false);
    setRuleName("");
    setRulePeriod("");
    await loadAll();
  };

  const handleUpdateClaim = async () => {
    if (!activeClaim) return;
    const tech = technicians.find((t) => t.id === claimTechId);
    await AxiosConfig.patch(`/api/v1/lifecycle/warranties/claims/${activeClaim.id}`, {
      status: claimStatus,
      coverageDecision: claimCoverage,
      decisionReason: claimReason.trim(),
      resolutionType: claimResolution,
      assignedTechnicianId: claimTechId ?? null,
      assignedTechnicianName: tech?.name || "",
    });
    message.success("Warranty claim updated.");
    setActiveClaim(null);
    await loadAll();
  };

  const handleSendMaintReminder = async (planId: number) => {
    await AxiosConfig.post(`/api/v1/lifecycle/maintenance/${planId}/remind`);
    message.success("Maintenance reminder dispatched via orchestration engine.");
    await loadAll();
  };

  const handleLogMaintService = async (planId: number) => {
    await AxiosConfig.post(`/api/v1/lifecycle/maintenance/${planId}/records`, {
      technicianName: technicians[0]?.name || "Ruwan Jayawardena",
      summary: "Inspection, track cleaning, gasket conditioning & hardware torque check completed.",
      conditionScore: 5,
    });
    message.success("Maintenance record logged.");
    await loadAll();
  };

  const handleAssignBookingTech = async (bookingId: number, techId: number) => {
    const tech = technicians.find((t) => t.id === techId);
    await AxiosConfig.patch(`/api/v1/lifecycle/services/bookings/${bookingId}`, {
      status: "CONFIRMED",
      assignedTechnicianId: techId,
      assignedTechnicianName: tech?.name || "",
      note: `Assigned to ${tech?.name || "Technician"}`,
    });
    message.success("Technician assigned.");
    await loadAll();
  };

  const handleCompleteBooking = async (bookingId: number) => {
    await AxiosConfig.patch(`/api/v1/lifecycle/services/bookings/${bookingId}`, {
      status: "COMPLETED",
      note: "Service work completed and handed over.",
    });
    message.success("Service booking completed.");
    await loadAll();
  };

  const handleSavePart = async () => {
    if (!partSku.trim() || !partName.trim()) return;
    const basePrice = Number((Number(partPrice || Math.round(45 * LKR_RATE_PER_USD)) / LKR_RATE_PER_USD).toFixed(2));
    await AxiosConfig.post("/api/v1/lifecycle/spare-parts", {
      partSku: partSku.trim(),
      name: partName.trim(),
      quantityInStock: Number(partStock || 10),
      replacementPrice: basePrice,
    });
    message.success("Spare part saved.");
    setPartModal(false);
    setPartSku("");
    setPartName("");
    await loadAll();
  };

  const handleSaveComplaint = async () => {
    if (!activeComplaint) return;
    const refundAmtUsd = Number((Number(cmpRefundAmt || 0) / LKR_RATE_PER_USD).toFixed(2));
    await AxiosConfig.patch(`/api/v1/lifecycle/complaints/${activeComplaint.id}`, {
      escalationLevel: cmpLevel,
      status: cmpStatus,
      correctiveAction: cmpAction.trim(),
      refundRecommended: refundAmtUsd > 0,
      refundAmount: refundAmtUsd,
    });
    message.success("Complaint & recovery action updated.");
    setActiveComplaint(null);
    await loadAll();
  };

  return (
    <AdminPortalShell
      sectionTitle="Lifecycle"
      stats={[
        { label: "Registered Assets", value: assets.length, tone: "navy" },
        { label: "Warranty Certs", value: certs.length, tone: "green" },
        { label: "Open Claims", value: claims.filter((c) => c.status !== "ACCEPTED_CLOSED").length, tone: "red" },
        { label: "Service Bookings", value: bookings.length, tone: "navy" },
        { label: "Open Complaints", value: complaints.filter((c) => c.status !== "CLOSED" && c.status !== "RESOLVED").length },
      ]}
      primaryAction={{ label: "Refresh", onClick: loadAll, loading }}
    >
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6">
        <Tabs
          items={[
            {
              key: "assets",
              label: `Ownership Register (${assets.length})`,
              children: (
                <Table
                  rowKey="id"
                  loading={loading}
                  dataSource={assets}
                  pagination={{ pageSize: 8 }}
                  columns={[
                    { title: "Tag", dataIndex: "assetTag", render: (v) => <span className="font-mono font-bold text-xs">{v}</span> },
                    { title: "Product", dataIndex: "productName", render: (v, r) => <div><div className="font-semibold text-xs">{v}</div><div className="text-[11px] text-slate-400">SN: {r.serialNumber}</div></div> },
                    { title: "Owner", dataIndex: "customerName", render: (v, r) => <div><div className="text-xs font-medium">{v}</div><div className="text-[11px] text-slate-400">{r.customerEmail}</div></div> },
                    { title: "Source", dataIndex: "ownershipSource", render: (v) => <Tag className="border-0 rounded-full text-[11px]">{v}</Tag> },
                    {
                      title: "Verification",
                      dataIndex: "verificationStatus",
                      render: (v) => <Tag color={v === "VERIFIED" ? "success" : v === "REJECTED" ? "error" : "gold"} className="border-0 rounded-full text-[11px]">{v}</Tag>,
                    },
                    {
                      title: "Actions",
                      render: (_, r) => (
                        <div className="flex flex-wrap gap-1.5">
                          {r.verificationStatus === "PENDING_VERIFICATION" && (
                            <>
                              <Button size="small" type="primary" className="bg-emerald-600 text-xs" onClick={() => handleVerifyAsset(r.id, "VERIFIED")}>Verify</Button>
                              <Button size="small" danger className="text-xs" onClick={() => handleVerifyAsset(r.id, "REJECTED")}>Reject</Button>
                            </>
                          )}
                          <Button size="small" className="text-xs" onClick={() => handleIssueCertificate(r)}>Issue Warranty</Button>
                        </div>
                      ),
                    },
                  ]}
                />
              ),
            },
            {
              key: "warranties",
              label: `Warranty Rules (${rules.length}) & Certs (${certs.length})`,
              children: (
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <div className="text-xs text-slate-600">Configure multi-period warranty rules matched at checkout &amp; handover.</div>
                    <Button type="primary" size="small" className="bg-[#22577A]" onClick={() => setRuleModal(true)}>+ Add Warranty Rule</Button>
                  </div>
                  <Table
                    rowKey="id"
                    size="small"
                    dataSource={rules}
                    pagination={false}
                    columns={[
                      { title: "Code", dataIndex: "ruleCode" },
                      { title: "Rule Name", dataIndex: "name" },
                      { title: "Component", dataIndex: "componentType" },
                      { title: "Period", render: (_, r) => `${r.periodLabel} (${r.durationMonths}m)` },
                      { title: "Install Req.", dataIndex: "installationRequired", render: (v) => (v ? "Yes" : "No") },
                      { title: "Provider", dataIndex: "providerName" },
                    ]}
                  />
                </div>
              ),
            },
            {
              key: "claims",
              label: `Warranty Claims (${claims.length})`,
              children: (
                <Table
                  rowKey="id"
                  dataSource={claims}
                  pagination={{ pageSize: 8 }}
                  columns={[
                    { title: "Claim #", dataIndex: "claimNumber", render: (v) => <span className="font-mono font-bold text-xs">{v}</span> },
                    { title: "Customer", dataIndex: "customerName" },
                    { title: "Product & Issue", render: (_, r) => <div><div className="font-semibold text-xs">{r.productName}</div><div className="text-[11px] text-slate-500">{r.issueSummary}</div></div> },
                    { title: "Status", dataIndex: "status", render: (v) => <Tag color="blue" className="border-0 rounded-full text-[11px]">{v}</Tag> },
                    { title: "Decision", dataIndex: "coverageDecision" },
                    {
                      title: "Action",
                      render: (_, r) => (
                        <Button
                          size="small"
                          type="primary"
                          className="bg-[#22577A] text-xs"
                          onClick={() => {
                            setActiveClaim(r);
                            setClaimStatus(r.status);
                            setClaimCoverage(r.coverageDecision || "COVERED");
                            setClaimReason(r.decisionReason || "");
                            setClaimResolution(r.resolutionType || "REPAIR");
                            setClaimTechId(r.assignedTechnicianId || technicians[0]?.id);
                          }}
                        >
                          Process Claim
                        </Button>
                      ),
                    },
                  ]}
                />
              ),
            },
            {
              key: "maintenance",
              label: `Maintenance (${maintenance.length})`,
              children: (
                <Table
                  rowKey="id"
                  dataSource={maintenance}
                  columns={[
                    { title: "Plan", dataIndex: "planCode" },
                    { title: "Product", dataIndex: "productName" },
                    { title: "Customer", dataIndex: "customerEmail" },
                    { title: "Basis", dataIndex: "basis" },
                    { title: "Next Due", dataIndex: "nextDueDate", render: (v) => new Date(v).toLocaleDateString() },
                    {
                      title: "Actions",
                      render: (_, r) => (
                        <div className="flex gap-1.5">
                          <Button size="small" onClick={() => handleSendMaintReminder(r.id)}>Send Reminder</Button>
                          <Button size="small" type="primary" className="bg-[#22577A]" onClick={() => handleLogMaintService(r.id)}>Log Service</Button>
                        </div>
                      ),
                    },
                  ]}
                />
              ),
            },
            {
              key: "services",
              label: `Services (${bookings.length}) & Techs (${technicians.length})`,
              children: (
                <div className="space-y-6">
                  <div>
                    <h3 className="text-sm font-bold text-slate-800 mb-2">Active Service Bookings ({SUPPORTIVE_SERVICE_CATEGORIES.length} Categories)</h3>
                    <Table
                      rowKey="id"
                      size="small"
                      dataSource={bookings}
                      columns={[
                        { title: "Booking", dataIndex: "bookingNumber" },
                        { title: "Category", dataIndex: "serviceCategoryLabel" },
                        { title: "Product", render: (_, r) => `${r.productName}${r.isExternalProduct ? " (External)" : ""}` },
                        { title: "Schedule", render: (_, r) => `${r.preferredDate} · ${r.preferredTimeWindow}` },
                        { title: "Quote", render: (_, r) => `${fmtLkr(r.quotedAmount)} (${r.quoteStatus})` },
                        { title: "Status", dataIndex: "status", render: (v) => <Tag color="processing" className="border-0 rounded-full text-[11px]">{v}</Tag> },
                        {
                          title: "Dispatch",
                          render: (_, r) => (
                            <div className="flex gap-1.5">
                              <Select
                                size="small"
                                placeholder="Assign Tech"
                                style={{ width: 150 }}
                                value={r.assignedTechnicianId || undefined}
                                onChange={(tid) => handleAssignBookingTech(r.id, tid)}
                                options={technicians.map((t) => ({ label: t.name, value: t.id }))}
                              />
                              {r.status !== "COMPLETED" && (
                                <Button size="small" type="primary" className="bg-emerald-600" onClick={() => handleCompleteBooking(r.id)}>Complete</Button>
                              )}
                            </div>
                          ),
                        },
                      ]}
                    />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-800 mb-2">Technicians &amp; Certified Partners</h3>
                    <Table
                      rowKey="id"
                      size="small"
                      dataSource={technicians}
                      pagination={false}
                      columns={[
                        { title: "Code", dataIndex: "technicianCode" },
                        { title: "Name", dataIndex: "name" },
                        { title: "Type", dataIndex: "partnerType" },
                        { title: "Skills", dataIndex: "skills", render: (s: string[]) => s.slice(0, 3).join(", ") },
                        { title: "Availability", dataIndex: "availabilityStatus", render: (v) => <Tag color="success" className="border-0 rounded-full text-[11px]">{v}</Tag> },
                        { title: "Completed", dataIndex: "completedJobsCount" },
                        { title: "Rating", dataIndex: "averageRating", render: (v) => `${v} ★` },
                      ]}
                    />
                  </div>
                </div>
              ),
            },
            {
              key: "parts-complaints",
              label: `Spare Parts (${spareParts.length}) & Complaints (${complaints.length})`,
              children: (
                <div className="space-y-6">
                  <div>
                    <div className="flex justify-between items-center mb-2">
                      <h3 className="text-sm font-bold text-slate-800 m-0">Compatible Spare Parts Inventory</h3>
                      <Button size="small" type="primary" className="bg-[#22577A]" onClick={() => setPartModal(true)}>+ Add Spare Part</Button>
                    </div>
                    <Table
                      rowKey="id"
                      size="small"
                      dataSource={spareParts}
                      pagination={false}
                      columns={[
                        { title: "SKU", dataIndex: "partSku" },
                        { title: "Part Name", dataIndex: "name" },
                        { title: "Models", dataIndex: "compatibleModels", render: (m: string[]) => m.join(", ") },
                        { title: "Qty", dataIndex: "quantityInStock" },
                        { title: "Price / Install", render: (_, r) => `${fmtLkr(r.replacementPrice)} / +${fmtLkr(r.installationFee)}` },
                        { title: "Supplier", dataIndex: "supplierAvailability" },
                      ]}
                    />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-800 mb-2">Customer Complaints &amp; Service Recovery</h3>
                    <Table
                      rowKey="id"
                      size="small"
                      dataSource={complaints}
                      columns={[
                        { title: "Ref", dataIndex: "complaintNumber" },
                        { title: "Customer", dataIndex: "customerName" },
                        { title: "Subject", dataIndex: "subject" },
                        { title: "Escalation", dataIndex: "escalationLevel", render: (v) => <Tag color="volcano" className="border-0 rounded-full text-[11px]">{v}</Tag> },
                        { title: "Status", dataIndex: "status" },
                        { title: "CSAT", dataIndex: "satisfactionScore", render: (v) => (v ? `${v}/5` : "Pending") },
                        {
                          title: "Recover",
                          render: (_, r) => (
                            <Button
                              size="small"
                              onClick={() => {
                                setActiveComplaint(r);
                                setCmpLevel(r.escalationLevel);
                                setCmpStatus(r.status);
                                setCmpAction(r.correctiveAction || "");
                                setCmpRefundAmt(String(Math.round((r.refundAmount || 0) * LKR_RATE_PER_USD)));
                              }}
                            >
                              Update Recovery
                            </Button>
                          ),
                        },
                      ]}
                    />
                  </div>
                </div>
              ),
            },
          ]}
        />
      </div>

      {/* Add Warranty Rule Modal */}
      <Modal title="Configure Warranty Rule" open={ruleModal} onCancel={() => setRuleModal(false)} onOk={handleSaveRule} okButtonProps={{ className: "bg-[#22577A]" }}>
        <div className="space-y-3 pt-2">
          <Input placeholder="Rule Name (e.g., Acoustic Glass Seal 3Yr)" value={ruleName} onChange={(e) => setRuleName(e.target.value)} />
          <Input placeholder="Period Label (e.g., Seal & Argon Gas Retention)" value={rulePeriod} onChange={(e) => setRulePeriod(e.target.value)} />
          <div className="grid grid-cols-2 gap-2">
            <Input placeholder="Component Type" value={ruleComponent} onChange={(e) => setRuleComponent(e.target.value)} />
            <Input type="number" placeholder="Duration Months" value={ruleMonths} onChange={(e) => setRuleMonths(e.target.value)} />
          </div>
          <div className="flex items-center gap-2">
            <Switch checked={ruleInstallReq} onChange={setRuleInstallReq} size="small" />
            <span className="text-xs text-slate-600">Requires certified Innovista installation</span>
          </div>
        </div>
      </Modal>

      {/* Process Claim Modal */}
      <Modal title={`Process Claim — ${activeClaim?.claimNumber || ""}`} open={Boolean(activeClaim)} onCancel={() => setActiveClaim(null)} onOk={handleUpdateClaim} okButtonProps={{ className: "bg-[#22577A]" }}>
        <div className="space-y-3 pt-2">
          <Select
            className="w-full"
            value={claimStatus}
            onChange={setClaimStatus}
            options={[
              { label: "Initial Review", value: "INITIAL_REVIEW" },
              { label: "Coverage Evaluated", value: "COVERAGE_EVALUATED" },
              { label: "Approved", value: "APPROVED" },
              { label: "Rejected (With Reason)", value: "REJECTED" },
              { label: "Technician Assigned", value: "TECHNICIAN_ASSIGNED" },
              { label: "Repair / Replace In Progress", value: "REPAIR_OR_REPLACE_IN_PROGRESS" },
              { label: "Send for Customer Acceptance", value: "AWAITING_CUSTOMER_ACCEPTANCE" },
            ]}
          />
          <Select
            className="w-full"
            value={claimCoverage}
            onChange={setClaimCoverage}
            options={[
              { label: "Covered", value: "COVERED" },
              { label: "Partial Coverage", value: "PARTIAL" },
              { label: "Excluded", value: "EXCLUDED" },
            ]}
          />
          <Select
            className="w-full"
            value={claimResolution}
            onChange={setClaimResolution}
            options={[
              { label: "Repair", value: "REPAIR" },
              { label: "Replacement", value: "REPLACEMENT" },
              { label: "Credit Note", value: "CREDIT" },
              { label: "None", value: "NONE" },
            ]}
          />
          <Select
            className="w-full"
            allowClear
            placeholder="Assign Technician"
            value={claimTechId}
            onChange={setClaimTechId}
            options={technicians.map((t) => ({ label: t.name, value: t.id }))}
          />
          <Input.TextArea rows={3} placeholder="Reasoned coverage evaluation / resolution notes" value={claimReason} onChange={(e) => setClaimReason(e.target.value)} />
        </div>
      </Modal>

      {/* Add Spare Part Modal */}
      <Modal title="Add OEM Spare Part" open={partModal} onCancel={() => setPartModal(false)} onOk={handleSavePart} okButtonProps={{ className: "bg-[#22577A]" }}>
        <div className="space-y-3 pt-2">
          <Input placeholder="Part SKU (e.g., SP-HINGE-99)" value={partSku} onChange={(e) => setPartSku(e.target.value)} />
          <Input placeholder="Part Name" value={partName} onChange={(e) => setPartName(e.target.value)} />
          <div className="grid grid-cols-2 gap-2">
            <Input type="number" placeholder="Qty In Stock" value={partStock} onChange={(e) => setPartStock(e.target.value)} />
            <Input type="number" placeholder="Replacement Price (LKR)" value={partPrice} onChange={(e) => setPartPrice(e.target.value)} />
          </div>
        </div>
      </Modal>

      {/* Complaint Recovery Modal */}
      <Modal title={`Service Recovery — ${activeComplaint?.complaintNumber || ""}`} open={Boolean(activeComplaint)} onCancel={() => setActiveComplaint(null)} onOk={handleSaveComplaint} okButtonProps={{ className: "bg-[#22577A]" }}>
        <div className="space-y-3 pt-2">
          <Select
            className="w-full"
            value={cmpLevel}
            onChange={setCmpLevel}
            options={[
              { label: "L1 Support", value: "L1_SUPPORT" },
              { label: "L2 Supervisor", value: "L2_SUPERVISOR" },
              { label: "L3 Management", value: "L3_MANAGEMENT" },
              { label: "Executive", value: "EXECUTIVE" },
            ]}
          />
          <Select
            className="w-full"
            value={cmpStatus}
            onChange={setCmpStatus}
            options={[
              { label: "Open", value: "OPEN" },
              { label: "Investigating", value: "INVESTIGATING" },
              { label: "Action Taken", value: "ACTION_TAKEN" },
              { label: "Resolved", value: "RESOLVED" },
              { label: "Closed", value: "CLOSED" },
            ]}
          />
          <Input.TextArea rows={3} placeholder="Corrective action taken" value={cmpAction} onChange={(e) => setCmpAction(e.target.value)} />
          <Input type="number" placeholder="Approved Recovery Refund (LKR)" value={cmpRefundAmt} onChange={(e) => setCmpRefundAmt(e.target.value)} />
        </div>
      </Modal>
    </AdminPortalShell>
  );
}
