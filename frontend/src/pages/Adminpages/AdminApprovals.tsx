import React, { useCallback, useEffect, useState } from "react";
import { App as AntdApp } from "antd";
import {
  FiCheckCircle,
  FiXCircle,
  FiRefreshCw,
  FiSend,
} from "react-icons/fi";
import AdminPortalShell from "../../components/AdminPortalShell";
import AdApprovalQueuePanel, { AD_APPROVALS_UPDATED_EVENT } from "../../components/AdApprovalQueuePanel";
import ProductDesignApprovalsPanel from "../../components/ProductDesignApprovalsPanel";
import { useAuth } from "../../Context/AuthContext";
import { isAdminPublisherRole } from "../../../../shared/roleHelpers";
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
  const { user } = useAuth();
  const isAdmin = isAdminPublisherRole(user?.role);

  const [activeTab, setActiveTab] = useState<
    "pending" | "ad-approvals" | "product-designs" | "history" | "rules" | "trigger"
  >(isAdmin ? "pending" : "product-designs");
  const [requests, setRequests] = useState<ApprovalRequest[]>([]);
  const [rules, setRules] = useState<ApprovalRule[]>([]);
  const [pendingAdApprovalsCount, setPendingAdApprovalsCount] = useState(0);
  const [loading, setLoading] = useState(false);

  const [selectedReq, setSelectedReq] = useState<ApprovalRequest | null>(null);
  const [decisionType, setDecisionType] = useState<"APPROVED" | "REJECTED">("APPROVED");
  const [decisionComment, setDecisionComment] = useState("");
  const [submittingDecision, setSubmittingDecision] = useState(false);

  const [testActionType, setTestActionType] = useState<ApprovalActionType>("LARGE_REFUND");
  const [testAmount, setTestAmount] = useState<number>(Math.round(1250 * LKR_RATE_PER_USD));
  const [testReason, setTestReason] = useState("Field replacement refund");
  const [triggering, setTriggering] = useState(false);

  useEffect(() => {
    if (!isAdmin && activeTab !== "product-designs") {
      setActiveTab("product-designs");
    }
  }, [isAdmin, activeTab]);

  const fetchApprovalData = useCallback(async () => {
    if (!isAdmin) return;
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
      message.error("Load failed");
    } finally {
      setLoading(false);
    }
  }, [isAdmin, message]);

  useEffect(() => {
    if (!isAdmin) return;
    void fetchApprovalData();
    const handleAdRefresh = () => {
      void fetchApprovalData();
    };
    window.addEventListener(AD_APPROVALS_UPDATED_EVENT, handleAdRefresh);
    return () => {
      window.removeEventListener(AD_APPROVALS_UPDATED_EVENT, handleAdRefresh);
    };
  }, [isAdmin, fetchApprovalData]);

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
        message.error(data.message || "Action failed");
        return;
      }

      message.success(decisionType === "APPROVED" ? "Approved" : "Rejected");
      setSelectedReq(null);
      setDecisionComment("");
      void fetchApprovalData();
    } catch {
      message.error("Network error");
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
          itemName: "Window Frame Profiles",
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
        message.warning("Queued for review");
        setActiveTab("pending");
        void fetchApprovalData();
      } else if (res.ok) {
        message.success("Processed");
      } else {
        message.error(data.message || "Failed");
      }
    } catch {
      message.error("Network error");
    } finally {
      setTriggering(false);
    }
  };

  const pendingRequests = requests.filter((r) => r.status === "PENDING_APPROVAL");
  const historyRequests = requests.filter((r) => r.status !== "PENDING_APPROVAL");
  const approvedCount = historyRequests.filter((r) => r.status === "APPROVED").length;

  return (
    <AdminPortalShell
      sectionTitle="Approvals"
      stats={
        isAdmin
          ? [
              { label: "Pending", value: pendingRequests.length, tone: pendingRequests.length > 0 ? "amber" : "default" },
              { label: "Ads Queue", value: pendingAdApprovalsCount, tone: pendingAdApprovalsCount > 0 ? "amber" : "default" },
              { label: "Approved", value: approvedCount, tone: "green" },
              { label: "Rules", value: rules.length, tone: "navy" },
            ]
          : undefined
      }
      actions={
        isAdmin
          ? [
              {
                label: "Refresh",
                icon: <FiRefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />,
                onClick: () => void fetchApprovalData(),
              },
            ]
          : []
      }
    >
      <div className="flex flex-col gap-5">
        {isAdmin && (
          <div className="flex flex-wrap items-center gap-1.5 border-b border-neutral-200 pb-2">
            {[
              { id: "pending" as const, label: `Pending (${pendingRequests.length})` },
              { id: "ad-approvals" as const, label: `Ads (${pendingAdApprovalsCount})` },
              { id: "product-designs" as const, label: "Designs" },
              { id: "history" as const, label: "History" },
              { id: "rules" as const, label: "Rules" },
              { id: "trigger" as const, label: "Test" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`no-btn-fx px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider cursor-pointer border ${
                  activeTab === tab.id
                    ? "bg-[#111] text-white border-[#111]"
                    : "bg-white text-neutral-600 border-neutral-200 hover:border-[#111] hover:text-[#111]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}

        {activeTab === "product-designs" && <ProductDesignApprovalsPanel />}

        {isAdmin && activeTab === "ad-approvals" && (
          <AdApprovalQueuePanel onApproved={() => void fetchApprovalData()} />
        )}

        {isAdmin && activeTab === "pending" && (
          <Card title="Pending">
            <DataTable<ApprovalRequest>
              data={pendingRequests}
              keyExtractor={(r) => r.id}
              emptyMessage="Empty"
              searchFilter={(r, q) =>
                r.requestNumber.toLowerCase().includes(q) ||
                r.title.toLowerCase().includes(q) ||
                r.actionType.toLowerCase().includes(q) ||
                r.requestedByEmail.toLowerCase().includes(q)
              }
              columns={[
                {
                  key: "requestNumber",
                  header: "ID",
                  render: (r) => (
                    <span className="font-mono font-bold text-[#111]">{r.requestNumber}</span>
                  ),
                },
                {
                  key: "actionType",
                  header: "Type",
                  render: (r) => (
                    <Badge tone="warning">{r.actionType.replace(/_/g, " ")}</Badge>
                  ),
                },
                {
                  key: "title",
                  header: "Details",
                  render: (r) => (
                    <div className="max-w-md">
                      <div className="font-semibold text-[#111]">{r.title}</div>
                      <div className="text-[11px] text-neutral-500 font-mono">{r.requestedByEmail}</div>
                    </div>
                  ),
                },
                {
                  key: "thresholdAmount",
                  header: "Threshold",
                  align: "right",
                  render: (r) => (
                    <span className="font-semibold text-[#111] tabular-nums">
                      {r.thresholdAmount === 0
                        ? "Mandatory"
                        : formatLkr(Math.round(r.thresholdAmount * LKR_RATE_PER_USD))}
                    </span>
                  ),
                },
                {
                  key: "actions",
                  header: "Action",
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

        {isAdmin && activeTab === "history" && (
          <Card title="History">
            <DataTable<ApprovalRequest>
              data={historyRequests}
              keyExtractor={(r) => r.id}
              emptyMessage="Empty"
              searchFilter={(r, q) =>
                r.requestNumber.toLowerCase().includes(q) ||
                r.title.toLowerCase().includes(q) ||
                r.status.toLowerCase().includes(q)
              }
              columns={[
                {
                  key: "requestNumber",
                  header: "ID",
                  render: (r) => <span className="font-mono font-bold text-[#111]">{r.requestNumber}</span>,
                },
                {
                  key: "actionType",
                  header: "Type",
                  render: (r) => <Badge tone="neutral">{r.actionType.replace(/_/g, " ")}</Badge>,
                },
                {
                  key: "status",
                  header: "Status",
                  render: (r) => (
                    <Badge tone={r.status === "APPROVED" ? "success" : "danger"}>{r.status}</Badge>
                  ),
                },
                {
                  key: "decision",
                  header: "By",
                  render: (r) => (
                    <span className="text-xs text-neutral-700">{r.approvedByEmail || "Admin"}</span>
                  ),
                },
                {
                  key: "decisionAt",
                  header: "Date",
                  align: "right",
                  render: (r) => (
                    <span className="text-neutral-500 text-[11px]">
                      {r.decisionAt ? new Date(r.decisionAt).toLocaleString() : "—"}
                    </span>
                  ),
                },
              ]}
            />
          </Card>
        )}

        {isAdmin && activeTab === "rules" && (
          <Card title="Rules">
            <DataTable<ApprovalRule>
              data={rules}
              keyExtractor={(rule) => rule.id}
              columns={[
                {
                  key: "actionType",
                  header: "Action",
                  render: (rule) => (
                    <span className="font-semibold text-[#111]">{rule.title}</span>
                  ),
                },
                {
                  key: "thresholdAmount",
                  header: "Threshold",
                  render: (rule) => (
                    <span className="font-bold text-[#111] tabular-nums">
                      {rule.thresholdAmount === 0
                        ? "Mandatory"
                        : formatLkr(Math.round(rule.thresholdAmount * LKR_RATE_PER_USD))}
                    </span>
                  ),
                },
                {
                  key: "requiredApproverRoles",
                  header: "Roles",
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
              ]}
            />
          </Card>
        )}

        {isAdmin && activeTab === "trigger" && (
          <Card title="Test Action">
            <form onSubmit={handleTriggerTest} className="max-w-lg flex flex-col gap-3">
              <div>
                <label className="block text-[11px] font-bold uppercase text-neutral-600 mb-1">
                  Action
                </label>
                <select
                  value={testActionType}
                  onChange={(e) => setTestActionType(e.target.value as ApprovalActionType)}
                  className="w-full text-xs p-2 border border-neutral-300 bg-white"
                >
                  <option value="LARGE_REFUND">Large Refund</option>
                  <option value="SUPPLIER_BANK_CHANGE">Supplier Bank Change</option>
                  <option value="INVENTORY_WRITE_OFF">Stock Write-Off</option>
                </select>
              </div>

              {testActionType !== "SUPPLIER_BANK_CHANGE" && (
                <div>
                  <label className="block text-[11px] font-bold uppercase text-neutral-600 mb-1">
                    Amount (LKR)
                  </label>
                  <input
                    type="number"
                    value={testAmount}
                    onChange={(e) => setTestAmount(Number(e.target.value))}
                    className="w-full text-xs p-2 border border-neutral-300 bg-white"
                  />
                </div>
              )}

              <div>
                <label className="block text-[11px] font-bold uppercase text-neutral-600 mb-1">
                  Note
                </label>
                <textarea
                  rows={2}
                  value={testReason}
                  onChange={(e) => setTestReason(e.target.value)}
                  className="w-full text-xs p-2 border border-neutral-300 bg-white"
                  required
                />
              </div>

              <div>
                <Button type="submit" variant="primary" loading={triggering} icon={<FiSend />}>
                  Submit
                </Button>
              </div>
            </form>
          </Card>
        )}
      </div>

      <Modal
        open={Boolean(selectedReq)}
        onClose={() => setSelectedReq(null)}
        title={decisionType === "APPROVED" ? `Approve ${selectedReq?.requestNumber}` : `Reject ${selectedReq?.requestNumber}`}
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
              {decisionType === "APPROVED" ? "Approve" : "Reject"}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-3">
          <div className="p-3 bg-neutral-50 border border-neutral-200 text-xs">
            <div className="font-bold text-[#111]">{selectedReq?.title}</div>
            <div className="text-neutral-500 mt-1 font-mono text-[11px]">
              {selectedReq?.requestedByEmail}
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase text-neutral-600 mb-1">
              Note
            </label>
            <textarea
              rows={2}
              value={decisionComment}
              onChange={(e) => setDecisionComment(e.target.value)}
              placeholder="Note"
              className="w-full text-xs p-2 border border-neutral-300 bg-white"
            />
          </div>
        </div>
      </Modal>
    </AdminPortalShell>
  );
}

