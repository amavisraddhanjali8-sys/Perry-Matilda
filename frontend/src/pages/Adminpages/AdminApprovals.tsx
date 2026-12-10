import React, { useCallback, useEffect, useState } from "react";
import { App as AntdApp } from "antd";
import {
  FiCheckCircle,
  FiXCircle,
  FiClock,
  FiShield,
  FiUserCheck,
  FiRefreshCw,
  FiSend,
} from "react-icons/fi";
import AdminPortalShell from "../../components/AdminPortalShell";
import AdApprovalQueuePanel, { AD_APPROVALS_UPDATED_EVENT } from "../../components/AdApprovalQueuePanel";
import ProductDesignApprovalsPanel from "../../components/ProductDesignApprovalsPanel";
import { authFetch } from "../../utils/adminPortalHelpers";
import { Badge, Button, Card, DataTable, Modal } from "../../components/designSystem";
import { formatLkr, LKR_RATE_PER_USD } from "../../../../shared/currencyHelpers";
import type {
  ApprovalRequest,
  ApprovalRule,
  ApprovalActionType,
} from "../../../../shared/enterpriseFoundationHelpers";

export default function AdminApprovals() {
  const { message } = AntdApp.useApp();
  const [activeTab, setActiveTab] = useState<"pending" | "ad-approvals" | "product-designs" | "history" | "rules" | "trigger">("pending");
  const [requests, setRequests] = useState<ApprovalRequest[]>([]);
  const [rules, setRules] = useState<ApprovalRule[]>([]);
  const [pendingAdApprovalsCount, setPendingAdApprovalsCount] = useState(0);
  const [loading, setLoading] = useState(false);

  // Decision Modal State
  const [selectedReq, setSelectedReq] = useState<ApprovalRequest | null>(null);
  const [decisionType, setDecisionType] = useState<"APPROVED" | "REJECTED">("APPROVED");
  const [decisionComment, setDecisionComment] = useState("");
  const [submittingDecision, setSubmittingDecision] = useState(false);

  // Trigger test action state
  const [testActionType, setTestActionType] = useState<ApprovalActionType>("LARGE_REFUND");
  const [testAmount, setTestAmount] = useState<number>(Math.round(1250 * LKR_RATE_PER_USD));
  const [testReason, setTestReason] = useState("Customer requested partial reimbursement for field replacement glass panel");
  const [triggering, setTriggering] = useState(false);

  const fetchApprovalData = useCallback(async () => {
    try {
      setLoading(true);
      const [reqsRes, rulesRes, adRes] = await Promise.all([
        authFetch("/api/v1/approvals/requests"),
        authFetch("/api/v1/approvals/rules"),
        authFetch("/api/ad-approvals"),
      ]);

      if (reqsRes.ok) {
        const d = await reqsRes.json();
        setRequests(d.data || []);
      }
      if (rulesRes.ok) {
        const d = await rulesRes.json();
        setRules(d.data || []);
      }
      if (adRes.ok) {
        const d = await adRes.json();
        setPendingAdApprovalsCount(Number(d.pendingCount || 0));
      }
    } catch {
      message.error("Failed to load approval queues from server");
    } finally {
      setLoading(false);
    }
  }, [message]);

  useEffect(() => {
    void fetchApprovalData();
    const handleAdRefresh = () => {
      void fetchApprovalData();
    };
    window.addEventListener(AD_APPROVALS_UPDATED_EVENT, handleAdRefresh);
    return () => {
      window.removeEventListener(AD_APPROVALS_UPDATED_EVENT, handleAdRefresh);
    };
  }, [fetchApprovalData]);

  const handleDecisionSubmit = async () => {
    if (!selectedReq) return;
    try {
      setSubmittingDecision(true);
      const res = await authFetch(`/api/v1/approvals/requests/${selectedReq.id}/decide`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: decisionType,
          comment: decisionComment,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        message.error(data.message || "Failed to submit decision");
        return;
      }

      message.success(data.message || `Request ${decisionType.toLowerCase()} successfully`);
      setSelectedReq(null);
      setDecisionComment("");
      fetchApprovalData();
    } catch {
      message.error("Network error while submitting secondary approval decision");
    } finally {
      setSubmittingDecision(false);
    }
  };

  const handleTriggerTest = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setTriggering(true);
      let endpoint = "/api/v1/finance/refunds";
      const baseAmount = Math.round(Number(testAmount) / LKR_RATE_PER_USD);
      let payload: Record<string, unknown> = {
        orderId: 1004,
        amount: baseAmount,
        reason: testReason,
      };

      if (testActionType === "SUPPLIER_BANK_CHANGE") {
        endpoint = "/api/v1/procurement/suppliers/2/bank-account";
        payload = {
          bankName: "Standard Chartered Colombo",
          accountName: "Clarity Glass Ltd",
          accountNumber: "998877665544",
          businessReason: testReason,
        };
      } else if (testActionType === "INVENTORY_WRITE_OFF") {
        endpoint = "/api/v1/inventory/write-offs";
        payload = {
          sku: "ALU-6063-T6",
          itemName: "Extruded Window Frame Profiles",
          quantity: 45,
          estimatedValue: baseAmount,
          reason: testReason,
        };
      }

      const res = await authFetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (res.status === 202) {
        message.warning(`Four-Eyes Protection Triggered: ${data.message}`);
        setActiveTab("pending");
        fetchApprovalData();
      } else if (res.ok) {
        message.success(data.message || "Action processed directly (under threshold)");
      } else {
        message.error(data.message || "Action failed");
      }
    } catch {
      message.error("Error dispatching test action");
    } finally {
      setTriggering(false);
    }
  };

  const pendingRequests = requests.filter((r) => r.status === "PENDING_APPROVAL");
  const historyRequests = requests.filter((r) => r.status !== "PENDING_APPROVAL");

  return (
    <AdminPortalShell
      sectionTitle="Administrative Approvals"
      sectionSubtitle="Secondary four-eyes authorization for high-risk actions (Section 3.6)"
      actions={[
        {
          label: "Refresh Queue",
          icon: <FiRefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />,
          onClick: fetchApprovalData,
        },
      ]}
    >
      <div className="flex flex-col gap-6">
        {/* KPI Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="border-amber-200 bg-amber-50/20">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-slate-500 uppercase">Pending Approvals</p>
                <p className="text-2xl font-extrabold text-amber-700 mt-1">{pendingRequests.length}</p>
                <p className="text-[11px] text-slate-500 mt-0.5">Require secondary sign-off</p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-amber-100 flex items-center justify-center text-amber-600">
                <FiClock className="w-5 h-5" />
              </div>
            </div>
          </Card>

          <Card className="border-emerald-200 bg-emerald-50/20">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-slate-500 uppercase">Approved Actions</p>
                <p className="text-2xl font-extrabold text-emerald-700 mt-1">
                  {historyRequests.filter((r) => r.status === "APPROVED").length}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">Dual-verified operations</p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-emerald-100 flex items-center justify-center text-emerald-600">
                <FiCheckCircle className="w-5 h-5" />
              </div>
            </div>
          </Card>

          <Card className="border-slate-200">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-slate-500 uppercase">Active Policy Rules</p>
                <p className="text-2xl font-extrabold text-slate-800 mt-1">{rules.length}</p>
                <p className="text-[11px] text-slate-500 mt-0.5">Automated gating controls</p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center text-slate-600">
                <FiShield className="w-5 h-5" />
              </div>
            </div>
          </Card>

          <Card className="border-teal-200 bg-teal-50/20">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-slate-500 uppercase">Four-Eyes Enforcement</p>
                <p className="text-2xl font-extrabold text-teal-800 mt-1">100%</p>
                <p className="text-[11px] text-slate-500 mt-0.5">Self-approval strictly blocked</p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-teal-100 flex items-center justify-center text-teal-700">
                <FiUserCheck className="w-5 h-5" />
              </div>
            </div>
          </Card>
        </div>

        {/* Tab Navigation */}
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-2">
          <button
            type="button"
            onClick={() => setActiveTab("pending")}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 ${
              activeTab === "pending"
                ? "bg-amber-100 text-amber-900"
                : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
            }`}
          >
            <span>Four-Eyes Review</span>
            <span className="px-1.5 py-0.2 bg-white rounded-full text-[10px] font-bold text-amber-800">
              {pendingRequests.length}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("ad-approvals")}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 ${
              activeTab === "ad-approvals"
                ? "bg-[#0e4b5d] text-white"
                : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
            }`}
          >
            <span>Ads, Banners &amp; Ribbon</span>
            <span
              className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                activeTab === "ad-approvals"
                  ? "bg-white/20 text-white"
                  : pendingAdApprovalsCount > 0
                  ? "bg-amber-100 text-amber-800"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              {pendingAdApprovalsCount}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("product-designs")}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 ${
              activeTab === "product-designs"
                ? "bg-[#0e4b5d] text-white shadow-xs"
                : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
            }`}
          >
            <span>🎨 Product Designs &amp; Delegation</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("history")}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              activeTab === "history"
                ? "bg-slate-800 text-white"
                : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
            }`}
          >
            Decision History
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("rules")}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              activeTab === "rules"
                ? "bg-slate-800 text-white"
                : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
            }`}
          >
            Policy Rules &amp; Thresholds
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("trigger")}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              activeTab === "trigger"
                ? "bg-slate-800 text-white"
                : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
            }`}
          >
            Test Action Dispatch
          </button>
        </div>

        {/* TAB: PRODUCT PAGE DESIGNS & APPROVAL DELEGATION */}
        {activeTab === "product-designs" && (
          <ProductDesignApprovalsPanel />
        )}

        {/* TAB: ADS, BANNERS & RIBBON APPROVAL QUEUE */}
        {activeTab === "ad-approvals" && (
          <AdApprovalQueuePanel onApproved={() => void fetchApprovalData()} />
        )}

        {/* TAB 1: PENDING APPROVALS */}
        {activeTab === "pending" && (
          <Card title="Pending Administrative Review Queue" subtitle="Actions halted pending dual administrative authorization">
            <DataTable<ApprovalRequest>
              data={pendingRequests}
              keyExtractor={(r) => r.id}
              emptyMessage="No pending approval requests. All high-risk transactions are clear."
              searchFilter={(r, q) =>
                r.requestNumber.toLowerCase().includes(q) ||
                r.title.toLowerCase().includes(q) ||
                r.actionType.toLowerCase().includes(q) ||
                r.requestedByEmail.toLowerCase().includes(q)
              }
              columns={[
                {
                  key: "requestNumber",
                  header: "Request ID",
                  render: (r) => (
                    <div>
                      <span className="font-mono font-bold text-slate-900">{r.requestNumber}</span>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        {new Date(r.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                      </div>
                    </div>
                  ),
                },
                {
                  key: "actionType",
                  header: "Action Category",
                  render: (r) => (
                    <Badge tone="warning" dot>
                      {r.actionType.replace(/_/g, " ")}
                    </Badge>
                  ),
                },
                {
                  key: "title",
                  header: "Action Details & Reason",
                  render: (r) => (
                    <div className="max-w-md">
                      <p className="font-medium text-slate-900">{r.title}</p>
                      <p className="text-[11px] text-slate-500 mt-0.5 italic">"{r.businessReason}"</p>
                      <div className="text-[11px] text-slate-400 mt-1 font-mono">
                        Requester: {r.requestedByEmail}
                      </div>
                    </div>
                  ),
                },
                {
                  key: "thresholdAmount",
                  header: "Threshold",
                  align: "right",
                  render: (r) => (
                    <div className="font-semibold text-slate-800">
                      {r.thresholdAmount === 0
                        ? "Mandatory"
                        : formatLkr(Math.round(r.thresholdAmount * LKR_RATE_PER_USD))}
                    </div>
                  ),
                },
                {
                  key: "actions",
                  header: "Four-Eyes Decision",
                  align: "center",
                  render: (r) => (
                    <div className="flex items-center justify-center gap-1.5">
                      <Button
                        size="sm"
                        variant="primary"
                        icon={<FiCheckCircle />}
                        onClick={() => {
                          setSelectedReq(r);
                          setDecisionType("APPROVED");
                          setDecisionComment("");
                        }}
                      >
                        Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        icon={<FiXCircle />}
                        onClick={() => {
                          setSelectedReq(r);
                          setDecisionType("REJECTED");
                          setDecisionComment("");
                        }}
                      >
                        Reject
                      </Button>
                    </div>
                  ),
                },
              ]}
            />
          </Card>
        )}

        {/* TAB 2: DECISION HISTORY */}
        {activeTab === "history" && (
          <Card title="Approval History & Audit Trail" subtitle="Permanent record of two-person administrative decisions">
            <DataTable<ApprovalRequest>
              data={historyRequests}
              keyExtractor={(r) => r.id}
              emptyMessage="No historical approval records yet."
              searchFilter={(r, q) =>
                r.requestNumber.toLowerCase().includes(q) ||
                r.title.toLowerCase().includes(q) ||
                r.status.toLowerCase().includes(q)
              }
              columns={[
                {
                  key: "requestNumber",
                  header: "Request ID",
                  render: (r) => <span className="font-mono font-bold text-slate-900">{r.requestNumber}</span>,
                },
                {
                  key: "actionType",
                  header: "Action Type",
                  render: (r) => <Badge tone="neutral">{r.actionType.replace(/_/g, " ")}</Badge>,
                },
                {
                  key: "status",
                  header: "Outcome",
                  render: (r) => (
                    <Badge tone={r.status === "APPROVED" ? "success" : "danger"} dot>
                      {r.status}
                    </Badge>
                  ),
                },
                {
                  key: "decision",
                  header: "Decision Details",
                  render: (r) => (
                    <div className="text-xs">
                      <p className="text-slate-800 font-medium">
                        By: <span className="text-slate-900">{r.approvedByEmail || "Super Admin"}</span>
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Comment: {r.approvalComment || r.rejectionReason || "None provided"}
                      </p>
                    </div>
                  ),
                },
                {
                  key: "decisionAt",
                  header: "Timestamp",
                  align: "right",
                  render: (r) => (
                    <span className="text-slate-500 text-[11px]">
                      {r.decisionAt ? new Date(r.decisionAt).toLocaleString() : "—"}
                    </span>
                  ),
                },
              ]}
            />
          </Card>
        )}

        {/* TAB 3: POLICY RULES */}
        {activeTab === "rules" && (
          <Card title="Administrative Gating Rules (Section 3.6)" subtitle="Configured threshold levels requiring secondary approval">
            <DataTable<ApprovalRule>
              data={rules}
              keyExtractor={(rule) => rule.id}
              columns={[
                {
                  key: "actionType",
                  header: "High-Risk Action",
                  render: (rule) => (
                    <div>
                      <span className="font-semibold text-slate-900">{rule.title}</span>
                      <div className="text-[11px] font-mono text-slate-400 mt-0.5">{rule.actionType}</div>
                    </div>
                  ),
                },
                {
                  key: "thresholdAmount",
                  header: "Gating Threshold",
                  render: (rule) => (
                    <span className="font-bold text-slate-800">
                      {rule.thresholdAmount === 0
                        ? "Any amount (Mandatory 100%)"
                        : `≥ ${formatLkr(Math.round(rule.thresholdAmount * LKR_RATE_PER_USD))}`}
                    </span>
                  ),
                },
                {
                  key: "requiredApproverRoles",
                  header: "Required Roles",
                  render: (rule) => (
                    <div className="flex gap-1 flex-wrap">
                      {rule.requiredApproverRoles.map((r) => (
                        <Badge key={r} size="sm" tone="brand">
                          {r}
                        </Badge>
                      ))}
                    </div>
                  ),
                },
                {
                  key: "description",
                  header: "Policy Rationale",
                  render: (rule) => <span className="text-xs text-slate-600">{rule.description}</span>,
                },
              ]}
            />
          </Card>
        )}

        {/* TAB 4: TEST TRIGGER */}
        {activeTab === "trigger" && (
          <Card
            title="Simulate High-Risk Action"
            subtitle="Trigger a financial or operational operation to verify four-eyes gating"
          >
            <form onSubmit={handleTriggerTest} className="max-w-xl flex flex-col gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  High-Risk Action Type
                </label>
                <select
                  value={testActionType}
                  onChange={(e) => setTestActionType(e.target.value as ApprovalActionType)}
                  className="w-full text-xs p-2.5 rounded-xl border border-slate-200 bg-white focus:ring-2 focus:ring-teal-500/20"
                >
                  <option value="LARGE_REFUND">
                    Large Refund (Threshold: {formatLkr(Math.round(500 * LKR_RATE_PER_USD))})
                  </option>
                  <option value="SUPPLIER_BANK_CHANGE">Supplier Bank Change (Mandatory approval)</option>
                  <option value="INVENTORY_WRITE_OFF">
                    Inventory Stock Write-Off (Threshold: {formatLkr(Math.round(400 * LKR_RATE_PER_USD))})
                  </option>
                </select>
              </div>

              {testActionType !== "SUPPLIER_BANK_CHANGE" && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Transaction Amount (LKR)
                  </label>
                  <input
                    type="number"
                    value={testAmount}
                    onChange={(e) => setTestAmount(Number(e.target.value))}
                    className="w-full text-xs p-2.5 rounded-xl border border-slate-200 bg-white focus:ring-2 focus:ring-teal-500/20"
                    placeholder="Enter amount in LKR"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    Tip: Set amount ≥ {formatLkr(Math.round(500 * LKR_RATE_PER_USD))} to trigger secondary review.
                  </p>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Business Justification
                </label>
                <textarea
                  rows={3}
                  value={testReason}
                  onChange={(e) => setTestReason(e.target.value)}
                  className="w-full text-xs p-2.5 rounded-xl border border-slate-200 bg-white focus:ring-2 focus:ring-teal-500/20"
                  required
                />
              </div>

              <div>
                <Button
                  type="submit"
                  variant="primary"
                  loading={triggering}
                  icon={<FiSend />}
                >
                  Dispatch High-Risk Operation
                </Button>
              </div>
            </form>
          </Card>
        )}
      </div>

      {/* Decision Modal */}
      <Modal
        open={Boolean(selectedReq)}
        onClose={() => setSelectedReq(null)}
        title={
          decisionType === "APPROVED"
            ? `Authorize Action: ${selectedReq?.requestNumber}`
            : `Reject Action: ${selectedReq?.requestNumber}`
        }
        subtitle={`Action category: ${selectedReq?.actionType.replace(/_/g, " ")}`}
        footer={
          <>
            <Button variant="outline" onClick={() => setSelectedReq(null)}>
              Cancel
            </Button>
            <Button
              variant={decisionType === "APPROVED" ? "primary" : "danger"}
              loading={submittingDecision}
              onClick={handleDecisionSubmit}
            >
              Confirm {decisionType === "APPROVED" ? "Authorization" : "Rejection"}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs">
            <div className="font-semibold text-slate-900">{selectedReq?.title}</div>
            <div className="text-slate-600 mt-1">Reason: {selectedReq?.businessReason}</div>
            <div className="text-slate-500 mt-1 font-mono text-[11px]">
              Requested by: {selectedReq?.requestedByEmail}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Secondary Approver Signature / Comment
            </label>
            <textarea
              rows={3}
              value={decisionComment}
              onChange={(e) => setDecisionComment(e.target.value)}
              placeholder={
                decisionType === "APPROVED"
                  ? "Enter authorization comments or financial ledger reference..."
                  : "Provide specific rationale for rejecting this operation..."
              }
              className="w-full text-xs p-2.5 rounded-xl border border-slate-200 bg-white focus:ring-2 focus:ring-teal-500/20"
            />
          </div>
        </div>
      </Modal>
    </AdminPortalShell>
  );
}
