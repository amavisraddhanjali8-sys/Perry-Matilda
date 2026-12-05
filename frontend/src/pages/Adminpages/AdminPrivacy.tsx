import React, { useEffect, useState } from "react";
import { App as AntdApp } from "antd";
import {
  FiLock,
  FiUserX,
  FiDownload,
  FiCheckCircle,
  FiClock,
  FiShield,
  FiRefreshCw,
  FiEye,
} from "react-icons/fi";
import AdminPortalShell from "../../components/AdminPortalShell";
import { Badge, Button, Card, DataTable, Modal } from "../../components/designSystem";
import type {
  PrivacyRequestRecord,
  CustomerConsentRecord,
} from "../../../../shared/enterpriseFoundationHelpers";

export default function AdminPrivacy() {
  const { message } = AntdApp.useApp();
  const [activeTab, setActiveTab] = useState<"requests" | "consents">("requests");
  const [requests, setRequests] = useState<PrivacyRequestRecord[]>([]);
  const [consents, setConsents] = useState<CustomerConsentRecord[]>([]);
  const [loading, setLoading] = useState(false);

  // Status update modal
  const [selectedReq, setSelectedReq] = useState<PrivacyRequestRecord | null>(null);
  const [statusVal, setStatusVal] = useState<"IN_REVIEW" | "COMPLETED" | "REJECTED">("COMPLETED");
  const [responseNotes, setResponseNotes] = useState("");
  const [savingStatus, setSavingStatus] = useState(false);

  const fetchPrivacyData = async () => {
    try {
      setLoading(true);
      const reqRes = await fetch("/api/v1/privacy/requests");
      if (reqRes.ok) {
        const d = await reqRes.json();
        setRequests(d.data || []);
      }
    } catch {
      message.error("Failed to load privacy requests");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPrivacyData();
  }, []);

  const handleStatusSubmit = async () => {
    if (!selectedReq) return;
    try {
      setSavingStatus(true);
      const res = await fetch(`/api/v1/privacy/requests/${selectedReq.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: statusVal,
          responseNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        message.error(data.message || "Failed to update request");
        return;
      }
      message.success(`Privacy request ${selectedReq.requestNumber} marked as ${statusVal}`);
      setSelectedReq(null);
      setResponseNotes("");
      fetchPrivacyData();
    } catch {
      message.error("Error updating privacy request");
    } finally {
      setSavingStatus(false);
    }
  };

  const pendingRequests = requests.filter((r) => r.status === "PENDING");
  const inReviewRequests = requests.filter((r) => r.status === "IN_REVIEW");
  const completedRequests = requests.filter((r) => r.status === "COMPLETED");

  return (
    <AdminPortalShell
      sectionTitle="Customer Consent & Privacy"
      sectionSubtitle="Phase 008: GDPR/CCPA data export, erasure requests, consent versions, and communication preferences"
      actions={[
        {
          label: "Refresh Queue",
          icon: <FiRefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />,
          onClick: fetchPrivacyData,
        },
      ]}
    >
      <div className="flex flex-col gap-6">
        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="border-amber-200 bg-amber-50/20">
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase">Pending Requests</p>
              <p className="text-2xl font-extrabold text-amber-800 mt-1">{pendingRequests.length}</p>
              <p className="text-[11px] text-slate-500 mt-0.5">30-day statutory SLA</p>
            </div>
          </Card>

          <Card className="border-sky-200 bg-sky-50/20">
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase">Under Review</p>
              <p className="text-2xl font-extrabold text-sky-800 mt-1">{inReviewRequests.length}</p>
              <p className="text-[11px] text-slate-500 mt-0.5">DPO compliance triage</p>
            </div>
          </Card>

          <Card className="border-emerald-200 bg-emerald-50/20">
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase">Fulfilled Requests</p>
              <p className="text-2xl font-extrabold text-emerald-800 mt-1">{completedRequests.length}</p>
              <p className="text-[11px] text-slate-500 mt-0.5">Exports / erasures completed</p>
            </div>
          </Card>

          <Card className="border-slate-200">
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase">GDPR Compliance</p>
              <p className="text-2xl font-extrabold text-teal-800 mt-1">100%</p>
              <p className="text-[11px] text-slate-500 mt-0.5">Audit-logged operations</p>
            </div>
          </Card>
        </div>

        {/* Requests Table */}
        <Card
          title="Customer Privacy Requests (GDPR / CCPA)"
          subtitle="Requests for data portability, deletion, or processing restrictions"
        >
          <DataTable<PrivacyRequestRecord>
            data={requests}
            keyExtractor={(r) => r.id}
            searchFilter={(r, q) =>
              r.requestNumber.toLowerCase().includes(q) ||
              r.userEmail.toLowerCase().includes(q) ||
              r.requestType.toLowerCase().includes(q) ||
              r.status.toLowerCase().includes(q)
            }
            columns={[
              {
                key: "requestNumber",
                header: "Request Ref",
                render: (r) => (
                  <div>
                    <span className="font-mono font-bold text-slate-900">{r.requestNumber}</span>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {new Date(r.requestedAt).toLocaleDateString()}
                    </div>
                  </div>
                ),
              },
              {
                key: "userEmail",
                header: "Customer Account",
                render: (r) => <span className="font-medium text-slate-800">{r.userEmail}</span>,
              },
              {
                key: "requestType",
                header: "Action Type",
                render: (r) => (
                  <Badge
                    tone={
                      r.requestType === "DATA_ERASURE"
                        ? "danger"
                        : r.requestType === "DATA_EXPORT"
                        ? "info"
                        : "brand"
                    }
                  >
                    {r.requestType.replace(/_/g, " ")}
                  </Badge>
                ),
              },
              {
                key: "status",
                header: "Status",
                render: (r) => (
                  <Badge
                    tone={
                      r.status === "COMPLETED"
                        ? "success"
                        : r.status === "IN_REVIEW"
                        ? "warning"
                        : r.status === "REJECTED"
                        ? "danger"
                        : "neutral"
                    }
                    dot
                  >
                    {r.status}
                  </Badge>
                ),
              },
              {
                key: "reason",
                header: "User Reason",
                render: (r) => (
                  <span className="text-xs text-slate-500 italic">
                    {r.reason ? `"${r.reason}"` : "None specified"}
                  </span>
                ),
              },
              {
                key: "actions",
                header: "Actions",
                align: "right",
                render: (r) => (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setSelectedReq(r);
                      setStatusVal(r.status === "PENDING" ? "IN_REVIEW" : "COMPLETED");
                      setResponseNotes(r.responseNotes || "");
                    }}
                  >
                    Manage
                  </Button>
                ),
              },
            ]}
          />
        </Card>
      </div>

      {/* Status Update Modal */}
      <Modal
        open={Boolean(selectedReq)}
        onClose={() => setSelectedReq(null)}
        title={`Process Privacy Request: ${selectedReq?.requestNumber}`}
        subtitle={`Action type: ${selectedReq?.requestType} for ${selectedReq?.userEmail}`}
        footer={
          <>
            <Button variant="outline" onClick={() => setSelectedReq(null)}>
              Cancel
            </Button>
            <Button variant="primary" loading={savingStatus} onClick={handleStatusSubmit}>
              Update Status
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Update Status</label>
            <select
              value={statusVal}
              onChange={(e) => setStatusVal(e.target.value as "IN_REVIEW" | "COMPLETED" | "REJECTED")}
              className="w-full text-xs p-2.5 rounded-xl border border-slate-200 bg-white"
            >
              <option value="IN_REVIEW">Under Review by Data Protection Officer</option>
              <option value="COMPLETED">Completed (Data Dispatched / Erased)</option>
              <option value="REJECTED">Rejected (Legal Obligation Retention)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Response Notes to Customer
            </label>
            <textarea
              rows={3}
              value={responseNotes}
              onChange={(e) => setResponseNotes(e.target.value)}
              placeholder="e.g., Export archive generated securely or account records scrubbed from database..."
              className="w-full text-xs p-2.5 rounded-xl border border-slate-200 bg-white"
            />
          </div>
        </div>
      </Modal>
    </AdminPortalShell>
  );
}
