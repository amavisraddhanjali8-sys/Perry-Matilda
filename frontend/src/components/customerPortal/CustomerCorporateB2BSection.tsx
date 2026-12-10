import { useCallback, useEffect, useState } from "react";
import { App as AntdApp, Button, Input, Modal, Select, Table, Tag } from "antd";
import AxiosConfig from "../../Context/AxiosConfig";
import { formatLkr } from "../../../../shared/currencyHelpers";
import {
  CORPORATE_SECTORS,
  calculateB2BTradeQuote,
  type CorporateAccountRecord,
  type CorporateMemberRecord,
  type CorporateMemberRole,
  type CorporatePurchaseOrderRecord,
  type CorporateSector,
  type CorporateStatementRecord,
} from "../../../../shared/corporateOpsHelpers";

interface B2BWorkspaceData {
  accounts: CorporateAccountRecord[];
  primaryAccount: CorporateAccountRecord | null;
  members: CorporateMemberRecord[];
  purchaseOrders: CorporatePurchaseOrderRecord[];
  statements: CorporateStatementRecord[];
}

export default function CustomerCorporateB2BSection() {
  const { message } = AntdApp.useApp();
  const [loading, setLoading] = useState(true);
  const [workspace, setWorkspace] = useState<B2BWorkspaceData>({
    accounts: [],
    primaryAccount: null,
    members: [],
    purchaseOrders: [],
    statements: [],
  });

  // Enroll B2B Trade Account modal
  const [enrollOpen, setEnrollOpen] = useState(false);
  const [companyName, setCompanyName] = useState("");
  const [sector, setSector] = useState<CorporateSector>("ARCHITECT");
  const [regNumber, setRegNumber] = useState("");
  const [taxId, setTaxId] = useState("");
  const [billingAddress, setBillingAddress] = useState("");

  // Add Member modal
  const [memberModalOpen, setMemberModalOpen] = useState(false);
  const [memName, setMemName] = useState("");
  const [memEmail, setMemEmail] = useState("");
  const [memRole, setMemRole] = useState<CorporateMemberRole>("PROCUREMENT_OFFICER");
  const [memLimit, setMemLimit] = useState("5000");

  // Bulk PO builder
  const [poModalOpen, setPoModalOpen] = useState(false);
  const [clientPoRef, setClientPoRef] = useState("");
  const [deliverySite, setDeliverySite] = useState("");
  const [poProductName, setPoProductName] = useState("Slimline Thermal-Break Sliding Door System");
  const [poQty, setPoQty] = useState("6");
  const [poUnitPrice, setPoUnitPrice] = useState("2200");
  const [poNotes, setPoNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    try {
      const res = await AxiosConfig.get("/api/v1/corporate-ops/b2b/workspace");
      if (res.data?.data) {
        setWorkspace(res.data.data);
      }
    } catch {
      // keep clean empty state
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  const handleEnroll = async () => {
    if (!companyName.trim()) {
      message.warning("Company name is required.");
      return;
    }
    setSubmitting(true);
    try {
      await AxiosConfig.post("/api/v1/corporate-ops/b2b/enroll", {
        companyName: companyName.trim(),
        sector,
        registrationNumber: regNumber,
        taxId,
        billingAddress,
      });
      message.success("Corporate B2B application submitted.");
      setEnrollOpen(false);
      setCompanyName("");
      await loadWorkspace();
    } catch (err: unknown) {
      message.error((err as { response?: { data?: { message?: string } } })?.response?.data?.message || "Enrollment failed.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddMember = async () => {
    if (!workspace.primaryAccount || !memName.trim() || !memEmail.trim()) return;
    setSubmitting(true);
    try {
      await AxiosConfig.post(`/api/v1/corporate-ops/b2b/accounts/${workspace.primaryAccount.id}/members`, {
        name: memName.trim(),
        email: memEmail.trim(),
        role: memRole,
        approvalLimitAmount: Number(memLimit || 5000),
      });
      message.success("Authorized buyer added to corporate hierarchy.");
      setMemberModalOpen(false);
      setMemName("");
      setMemEmail("");
      await loadWorkspace();
    } catch (err: unknown) {
      message.error((err as { response?: { data?: { message?: string } } })?.response?.data?.message || "Could not add member.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitPo = async () => {
    if (!workspace.primaryAccount || !clientPoRef.trim() || !deliverySite.trim()) {
      message.warning("Client PO Reference and Delivery Site Address are required.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await AxiosConfig.post("/api/v1/corporate-ops/b2b/purchase-orders", {
        corporateAccountId: workspace.primaryAccount.id,
        clientPoReference: clientPoRef.trim(),
        deliverySiteAddress: deliverySite.trim(),
        notes: poNotes,
        items: [
          {
            productId: poProductName.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
            productName: poProductName.trim(),
            quantity: Number(poQty || 1),
            unitListPrice: Number(poUnitPrice || 1000),
          },
        ],
      });
      message.success(res.data?.message || "Corporate PO submitted.");
      setPoModalOpen(false);
      setClientPoRef("");
      await loadWorkspace();
    } catch (err: unknown) {
      message.error((err as { response?: { data?: { message?: string } } })?.response?.data?.message || "Failed to submit PO.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDecidePo = async (poId: number, status: "APPROVED" | "REJECTED") => {
    try {
      await AxiosConfig.post(`/api/v1/corporate-ops/b2b/purchase-orders/${poId}/decide`, { status });
      message.success(`Purchase Order ${status.toLowerCase()}.`);
      await loadWorkspace();
    } catch (err: unknown) {
      message.error((err as { response?: { data?: { message?: string } } })?.response?.data?.message || "Decision failed.");
    }
  };

  const handleGenerateStatement = async () => {
    if (!workspace.primaryAccount) return;
    try {
      await AxiosConfig.post(`/api/v1/corporate-ops/b2b/accounts/${workspace.primaryAccount.id}/statements`, {
        periodLabel: new Date().toISOString().slice(0, 7),
      });
      message.success("Monthly corporate statement generated.");
      await loadWorkspace();
    } catch {
      message.error("Could not generate statement.");
    }
  };

  const account = workspace.primaryAccount;
  const previewQuote = account
    ? calculateB2BTradeQuote(
        [
          {
            productId: "preview",
            productName: poProductName,
            quantity: Number(poQty || 1),
            unitListPrice: Number(poUnitPrice || 1000),
          },
        ],
        account.tradeDiscountPercent,
        account.sector === "HOTEL" || account.sector === "PROPERTY_DEVELOPER"
      )
    : null;

  return (
    <div className="pt-4 space-y-6">
      {!account ? (
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <h3 className="text-base font-bold text-slate-900 m-0">
              B2B &amp; Wholesale Corporate Trade Portal
            </h3>
            <p className="text-xs text-slate-600 m-0 max-w-2xl">
              Built for architects, contractors, interior designers, hotels, and commercial property developers. Enroll your company for negotiated trade discounts, Net-30 credit limits, authorized team buyer hierarchies, Purchase Order tracking, and monthly billing statements.
            </p>
          </div>
          <Button
            type="primary"
            onClick={() => setEnrollOpen(true)}
            className="bg-[#22577A] rounded-xl font-semibold shrink-0"
          >
            Enroll Corporate Account
          </Button>
        </div>
      ) : (
        <>
          {/* Account KPI Summary */}
          <div className="rounded-2xl border border-[#22577A]/20 bg-sky-50/40 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-base font-extrabold text-slate-900">{account.companyName}</span>
                <Tag color="blue">{account.sector}</Tag>
                <Tag color={account.status === "ACTIVE" ? "green" : "gold"}>{account.status}</Tag>
              </div>
              <div className="text-xs text-slate-600">
                Code: <span className="font-mono font-semibold">{account.accountCode}</span> &bull; Terms:{" "}
                <strong>{account.paymentTerms}</strong> &bull; Trade Discount:{" "}
                <strong className="text-emerald-700">{account.tradeDiscountPercent}% OFF</strong>
              </div>
              <div className="text-xs text-slate-500">
                Available Credit:{" "}
                <strong className="text-slate-900">
                  {formatLkr(Math.max(0, account.creditLimit - account.creditUsed))}
                </strong>{" "}
                of {formatLkr(account.creditLimit)} limit
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="small" onClick={() => setMemberModalOpen(true)} className="rounded-lg text-xs">
                + Authorize Team Buyer
              </Button>
              <Button size="small" onClick={handleGenerateStatement} className="rounded-lg text-xs">
                Generate Statement
              </Button>
              <Button
                type="primary"
                size="small"
                onClick={() => setPoModalOpen(true)}
                className="bg-[#22577A] rounded-lg text-xs font-semibold"
              >
                + Issue Bulk PO
              </Button>
            </div>
          </div>

          {/* Corporate Purchase Orders & Hierarchy Approval */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
            <h4 className="text-sm font-bold text-slate-900 m-0">
              Corporate Purchase Orders &amp; Approval Hierarchy
            </h4>
            <Table
              loading={loading}
              dataSource={workspace.purchaseOrders}
              rowKey="id"
              size="small"
              pagination={{ pageSize: 5 }}
              columns={[
                {
                  title: "PO #",
                  key: "po",
                  render: (_, r) => (
                    <div>
                      <div className="font-bold text-xs text-slate-900">{r.poNumber}</div>
                      <div className="text-[11px] text-slate-500">Client Ref: {r.clientPoReference}</div>
                    </div>
                  ),
                },
                {
                  title: "Submitted By",
                  dataIndex: "submittedByEmail",
                  key: "by",
                  render: (val: string) => <span className="text-xs text-slate-700">{val}</span>,
                },
                {
                  title: "Net Payable",
                  key: "amt",
                  render: (_, r) => (
                    <div className="text-xs">
                      <div className="font-bold text-slate-900">{formatLkr(r.netPayableAmount)}</div>
                      <div className="text-[10px] text-emerald-700">-{r.tradeDiscountPercent}% trade</div>
                    </div>
                  ),
                },
                {
                  title: "Status & Hierarchy Gate",
                  key: "status",
                  render: (_, r) => (
                    <div className="space-y-0.5">
                      <Tag
                        color={
                          r.status === "APPROVED" || r.status === "FULFILLED"
                            ? "green"
                            : r.status === "PENDING_HIERARCHY_APPROVAL"
                              ? "orange"
                              : r.status === "INVOICED"
                                ? "blue"
                                : "red"
                        }
                      >
                        {r.status}
                      </Tag>
                      <div className="text-[10px] text-slate-500">{r.approvalTierRequired}</div>
                    </div>
                  ),
                },
                {
                  title: "Actions",
                  key: "actions",
                  render: (_, r) =>
                    r.status === "PENDING_HIERARCHY_APPROVAL" ? (
                      <div className="flex gap-1.5">
                        <Button size="small" type="primary" onClick={() => handleDecidePo(r.id, "APPROVED")}>
                          Approve
                        </Button>
                        <Button size="small" danger onClick={() => handleDecidePo(r.id, "REJECTED")}>
                          Reject
                        </Button>
                      </div>
                    ) : (
                      <span className="text-xs text-slate-400">—</span>
                    ),
                },
              ]}
            />
          </div>

          {/* Authorized Team Members */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5">
              <h4 className="text-sm font-bold text-slate-900 m-0">
                Authorized Users ({workspace.members.length})
              </h4>
              {workspace.members.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between border border-slate-100 rounded-xl px-3 py-2 text-xs"
                >
                  <div>
                    <div className="font-semibold text-slate-900">{m.name}</div>
                    <div className="text-slate-500">{m.email}</div>
                  </div>
                  <div className="text-right">
                    <Tag>{m.role}</Tag>
                    <div className="text-[10px] text-slate-500 mt-0.5">
                      Limit: {formatLkr(m.approvalLimitAmount)}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5">
              <h4 className="text-sm font-bold text-slate-900 m-0">
                Company Statements ({workspace.statements.length})
              </h4>
              {workspace.statements.length === 0 ? (
                <p className="text-xs text-slate-500">
                  Click &ldquo;Generate Statement&rdquo; to compile your monthly corporate billing ledger.
                </p>
              ) : (
                workspace.statements.map((st) => (
                  <div
                    key={st.id}
                    className="flex items-center justify-between border border-slate-100 rounded-xl px-3 py-2 text-xs"
                  >
                    <div>
                      <div className="font-bold text-slate-900">{st.statementNumber}</div>
                      <div className="text-slate-500">
                        Period: {st.periodLabel} &bull; Due: {st.dueDate}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold text-[#22577A]">
                        Balance: {formatLkr(st.closingBalance)}
                      </div>
                      <Tag color={st.status === "SETTLED" ? "green" : "gold"}>{st.status}</Tag>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </>
      )}

      {/* Enroll Modal */}
      <Modal
        open={enrollOpen}
        onCancel={() => setEnrollOpen(false)}
        onOk={handleEnroll}
        confirmLoading={submitting}
        title="Apply for B2B Corporate Trade Membership"
        okText="Submit Application"
      >
        <div className="space-y-3 pt-2">
          <Input placeholder="Company Legal Name *" value={companyName} onChange={(e) => setCompanyName(e.target.value)} />
          <Select
            className="w-full"
            value={sector}
            onChange={(val) => setSector(val)}
            options={CORPORATE_SECTORS.map((s) => ({
              value: s.code,
              label: `${s.label} (${s.defaultDiscountPercent}% Trade Tier)`,
            }))}
          />
          <Input placeholder="Business Registration # (e.g. PV-12345)" value={regNumber} onChange={(e) => setRegNumber(e.target.value)} />
          <Input placeholder="Tax / VAT ID" value={taxId} onChange={(e) => setTaxId(e.target.value)} />
          <Input.TextArea rows={2} placeholder="Registered Billing Address" value={billingAddress} onChange={(e) => setBillingAddress(e.target.value)} />
        </div>
      </Modal>

      {/* Add Member Modal */}
      <Modal
        open={memberModalOpen}
        onCancel={() => setMemberModalOpen(false)}
        onOk={handleAddMember}
        confirmLoading={submitting}
        title="Authorize Corporate Buyer / Approver"
        okText="Add Member"
      >
        <div className="space-y-3 pt-2">
          <Input placeholder="Full Name *" value={memName} onChange={(e) => setMemName(e.target.value)} />
          <Input placeholder="Work Email *" value={memEmail} onChange={(e) => setMemEmail(e.target.value)} />
          <Select
            className="w-full"
            value={memRole}
            onChange={(val) => setMemRole(val)}
            options={[
              { value: "PROCUREMENT_OFFICER", label: "Procurement Officer (Buyer)" },
              { value: "FINANCE_APPROVER", label: "Finance Approver (Sign-off)" },
              { value: "ORG_ADMIN", label: "Organization Admin" },
              { value: "VIEWER", label: "Read-Only Viewer" },
            ]}
          />
          <Input
            type="number"
            placeholder="Spending / Approval Limit (LKR)"
            value={memLimit}
            onChange={(e) => setMemLimit(e.target.value)}
          />
        </div>
      </Modal>

      {/* Issue Bulk PO Modal */}
      <Modal
        open={poModalOpen}
        onCancel={() => setPoModalOpen(false)}
        onOk={handleSubmitPo}
        confirmLoading={submitting}
        title="Submit Corporate Purchase Order"
        okText="Submit PO"
      >
        <div className="space-y-3 pt-2">
          <Input placeholder="Your Internal PO Reference (e.g. PO-2026-88) *" value={clientPoRef} onChange={(e) => setClientPoRef(e.target.value)} />
          <Input placeholder="Delivery Site Address *" value={deliverySite} onChange={(e) => setDeliverySite(e.target.value)} />
          <Input placeholder="System / Furniture Item *" value={poProductName} onChange={(e) => setPoProductName(e.target.value)} />
          <div className="grid grid-cols-2 gap-2">
            <Input type="number" min={1} placeholder="Quantity" value={poQty} onChange={(e) => setPoQty(e.target.value)} />
            <Input type="number" min={1} placeholder="List Unit Price (LKR)" value={poUnitPrice} onChange={(e) => setPoUnitPrice(e.target.value)} />
          </div>
          {previewQuote && (
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs space-y-1">
              <div className="flex justify-between">
                <span>Gross List Subtotal:</span>
                <span>{formatLkr(previewQuote.grossSubtotal)}</span>
              </div>
              <div className="flex justify-between text-emerald-700 font-semibold">
                <span>Trade Discount ({previewQuote.tradeDiscountPercent}%):</span>
                <span>-{formatLkr(previewQuote.tradeDiscountAmount)}</span>
              </div>
              <div className="flex justify-between font-bold text-slate-900 border-t border-slate-200 pt-1">
                <span>Net Payable (incl. tax):</span>
                <span>{formatLkr(previewQuote.netPayableAmount)}</span>
              </div>
            </div>
          )}
          <Input.TextArea rows={2} placeholder="Schedule / Crane Access Notes" value={poNotes} onChange={(e) => setPoNotes(e.target.value)} />
        </div>
      </Modal>
    </div>
  );
}
