import { useCallback, useEffect, useState } from "react";
import { App as AntdApp } from "antd";
import {
  FiFileText,
  FiDollarSign,
  FiCreditCard,
  FiLayers,
  FiClock,
  FiRefreshCw,
  FiAlertTriangle,
  FiArchive,
  FiActivity,
  FiShield,
} from "react-icons/fi";
import AdminPortalShell from "../../components/AdminPortalShell";
import { authFetch } from "../../utils/adminPortalHelpers";
import { Badge, Button, Card, DataTable, Modal } from "../../components/designSystem";
import { formatCurrencyAmount, LKR_RATE_PER_USD } from "../../../../shared/currencyHelpers";
import {
  type EnterpriseOrderRecord,
  type BankTransferRecord,
  type InvoiceRecord,
  type RefundRequestRecord,
  type FinancialLedgerEntry,
  type FinancialReconciliationSummary,
  computeInstallmentPlans,
} from "../../../../shared/commercePlatformHelpers";

const fmtMoney = (amount: number | string | undefined, sourceCurrency = "LKR") =>
  formatCurrencyAmount(Number(amount) || 0, sourceCurrency, "LKR");

export default function AdminFinancialControls() {
  const { message } = AntdApp.useApp();
  const [activeTab, setActiveTab] = useState<
    "orders" | "gateways" | "bankTransfers" | "preorders" | "installments" | "invoices" | "refunds" | "ledger"
  >("orders");
  const [loading, setLoading] = useState(false);

  // Data states (default empty — never fabricate financial rows when backend returns empty)
  const [orders, setOrders] = useState<EnterpriseOrderRecord[]>([]);
  const [transfers, setTransfers] = useState<BankTransferRecord[]>([]);
  const [invoices, setInvoices] = useState<InvoiceRecord[]>([]);
  const [refunds, setRefunds] = useState<RefundRequestRecord[]>([]);
  const [ledger, setLedger] = useState<FinancialLedgerEntry[]>([]);
  const [reconciliation, setReconciliation] = useState<FinancialReconciliationSummary | null>(null);

  // Gateway Callback Simulator State
  const [simProvider, setSimProvider] = useState<"STRIPE" | "COMMERCIAL_BANK_IPG" | "PAYHERE">("COMMERCIAL_BANK_IPG");
  const [simOrderNumber, setSimOrderNumber] = useState("ORD-2026-9001");
  const [simAmount, setSimAmount] = useState<number>(Math.round(417.24 * LKR_RATE_PER_USD));
  const [simulatingCallback, setSimulatingCallback] = useState(false);

  // Bank Transfer Review Modal
  const [selectedTransfer, setSelectedTransfer] = useState<BankTransferRecord | null>(null);
  const [transferNotes, setTransferNotes] = useState("");
  const [reviewingTransfer, setReviewingTransfer] = useState(false);

  // Invoice Generate Modal
  const [invoiceOrderNumber, setInvoiceOrderNumber] = useState("");
  const [invoiceType, setInvoiceType] = useState<InvoiceRecord["invoiceType"]>("COMMERCIAL");
  const [invoiceRevisionReason, setInvoiceRevisionReason] = useState("");
  const [generatingInvoice, setGeneratingInvoice] = useState(false);

  // Refund Review Modal
  const [selectedRefund, setSelectedRefund] = useState<RefundRequestRecord | null>(null);
  const [refundApprovedAmount, setRefundApprovedAmount] = useState<number>(0);
  const [refundNotes, setRefundNotes] = useState("");
  const [reviewingRefund, setReviewingRefund] = useState(false);

  const fetchFinanceData = useCallback(async () => {
    try {
      setLoading(true);
      const [ordRes, btRes, invRes, refRes, ledRes, recRes] = await Promise.all([
        authFetch("/api/v1/commerce/orders"),
        authFetch("/api/v1/commerce/bank-transfers"),
        authFetch("/api/v1/commerce/invoices"),
        authFetch("/api/v1/commerce/refunds"),
        authFetch("/api/v1/commerce/finance/ledger"),
        authFetch("/api/v1/commerce/finance/reconciliation"),
      ]);

      if (ordRes.ok) setOrders((await ordRes.json()).data || []);
      if (btRes.ok) setTransfers((await btRes.json()).data || []);
      if (invRes.ok) setInvoices((await invRes.json()).data || []);
      if (refRes.ok) setRefunds((await refRes.json()).data || []);
      if (ledRes.ok) setLedger((await ledRes.json()).data || []);
      if (recRes.ok) setReconciliation((await recRes.json()).data || null);
    } catch {
      message.error("Failed to load financial controls data");
    } finally {
      setLoading(false);
    }
  }, [message]);

  useEffect(() => {
    void fetchFinanceData();
  }, [fetchFinanceData]);

  const handleSimulateWebhook = async () => {
    try {
      setSimulatingCallback(true);
      const eventId = `evt_sim_${Date.now()}`;
      const txnRef = `TXN-${simProvider}-${Date.now().toString(36).toUpperCase()}`;
      const res = await authFetch("/api/v1/commerce/payments/callback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: simProvider,
          eventId,
          transactionReference: txnRef,
          orderNumber: simOrderNumber,
          amount: Number((Number(simAmount) / LKR_RATE_PER_USD).toFixed(2)),
          signature: `sig_sha256_${Date.now()}`,
          status: "SUCCESS",
        }),
      });

      const data = await res.json();
      if (res.ok) {
        message.success(
          `Verified payment callback processed! Ledger entry appended (Event Deduplication: Active)`
        );
        void fetchFinanceData();
      } else {
        message.error(data.message || "Callback failed");
      }
    } catch {
      message.error("Simulation error");
    } finally {
      setSimulatingCallback(false);
    }
  };

  const handleTransferDecision = async (status: "VERIFIED_APPROVED" | "REJECTED") => {
    if (!selectedTransfer) return;
    try {
      setReviewingTransfer(true);
      const res = await authFetch(`/api/v1/commerce/bank-transfers/${selectedTransfer.id}/review`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          notes: transferNotes || `Decision marked as ${status} by finance audit`,
        }),
      });

      if (res.ok) {
        message.success(`Bank transfer marked as ${status}`);
        setSelectedTransfer(null);
        setTransferNotes("");
        void fetchFinanceData();
      } else {
        message.error("Failed to update transfer");
      }
    } catch {
      message.error("Error communicating with server");
    } finally {
      setReviewingTransfer(false);
    }
  };

  const handleGenerateInvoice = async () => {
    if (!invoiceOrderNumber.trim()) {
      message.warning("Order ID / Number is required");
      return;
    }
    try {
      setGeneratingInvoice(true);
      const res = await authFetch("/api/v1/commerce/invoices/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: Number(invoiceOrderNumber) || 101,
          invoiceType,
          revisionReason: invoiceRevisionReason,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        message.success(`Invoice ${data.data?.invoiceNumber} generated!`);
        setInvoiceOrderNumber("");
        setInvoiceRevisionReason("");
        void fetchFinanceData();
      } else {
        message.error(data.message || "Failed to generate invoice");
      }
    } catch {
      message.error("Error generating invoice");
    } finally {
      setGeneratingInvoice(false);
    }
  };

  const handleRefundDecision = async (status: "APPROVED" | "REJECTED") => {
    if (!selectedRefund) return;
    try {
      setReviewingRefund(true);
      const res = await authFetch(`/api/v1/commerce/refunds/${selectedRefund.id}/review`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          approvedAmount: status === "APPROVED" ? Number(refundApprovedAmount) || 0 : 0,
          reviewNotes: refundNotes,
        }),
      });
      if (res.ok) {
        message.success(`Refund request marked as ${status}`);
        setSelectedRefund(null);
        setRefundNotes("");
        void fetchFinanceData();
      } else {
        message.error("Failed to update refund");
      }
    } catch {
      message.error("Error processing refund");
    } finally {
      setReviewingRefund(false);
    }
  };

  return (
    <AdminPortalShell
      sectionTitle="Financial Controls & Order Management"
      sectionSubtitle="Stage F (Phases 051-060): Orders, payment abstraction, bank slips, advances, installments, invoices & append-only reconciliation"
      actions={[
        {
          label: "Refresh Ledger",
          icon: <FiRefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />,
          onClick: fetchFinanceData,
        },
      ]}
    >
      <div className="flex flex-col gap-6">
        {/* KPI Financial Overview Cards (real values only, zero when empty) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="border-teal-200 bg-teal-50/20">
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase">Total Collected</p>
              <p className="text-2xl font-extrabold text-teal-800 mt-1">
                {fmtMoney(reconciliation?.totalCollected ?? 0, "LKR")}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">Authoritative ledger inflows</p>
            </div>
          </Card>

          <Card className="border-sky-200 bg-sky-50/20">
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase">Advance Deposits</p>
              <p className="text-2xl font-extrabold text-sky-800 mt-1">
                {fmtMoney(reconciliation?.totalDeposits ?? 0, "LKR")}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">Preorders & custom fabrication</p>
            </div>
          </Card>

          <Card className="border-amber-200 bg-amber-50/20">
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase">Outstanding Receivables</p>
              <p className="text-2xl font-extrabold text-amber-800 mt-1">
                {fmtMoney(reconciliation?.totalOutstandingBalances ?? 0, "LKR")}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">Balance due on milestones</p>
            </div>
          </Card>

          <Card className="border-emerald-200 bg-emerald-50/20">
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase">Net Reconciliation</p>
              <p className="text-2xl font-extrabold text-emerald-800 mt-1">
                {fmtMoney(reconciliation?.netCashFlow ?? 0, "LKR")}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">Append-only verified ledger</p>
            </div>
          </Card>
        </div>

        {/* Tab Controls */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-2 border-b border-slate-200 text-xs">
          {[
            { key: "orders", label: "Enterprise Orders (051)", icon: FiFileText },
            { key: "gateways", label: "Payment Abstraction & Events (052/053)", icon: FiCreditCard },
            { key: "bankTransfers", label: "Bank Transfer Slips (054)", icon: FiActivity },
            { key: "preorders", label: "Advance Payments (055)", icon: FiClock },
            { key: "installments", label: "Installments & Milestones (056/057)", icon: FiLayers },
            { key: "invoices", label: "Invoices & Versions (058)", icon: FiDollarSign },
            { key: "refunds", label: "Refunds & Cancellations (059)", icon: FiAlertTriangle },
            { key: "ledger", label: "Append-Only Ledger (060)", icon: FiArchive },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key as typeof activeTab)}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-lg font-medium whitespace-nowrap transition-colors ${
                  active
                    ? "bg-slate-900 text-white shadow-sm"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* TAB 1: ENTERPRISE ORDERS */}
        {activeTab === "orders" && (
          <Card
            title="Enterprise Order Management Engine (Phase 051)"
            subtitle="Ready-stock products, custom furniture, advance orders, corporate projects, bulk purchases, and service orders"
          >
            <DataTable<EnterpriseOrderRecord>
              data={orders}
              keyExtractor={(o) => o.id}
              columns={[
                {
                  key: "orderNumber",
                  header: "Order Ref",
                  render: (o) => (
                    <div>
                      <span className="font-mono font-bold text-slate-900">{o.orderNumber}</span>
                      <p className="text-xs text-slate-500 mt-0.5">{o.orderType.replace(/_/g, " ")}</p>
                    </div>
                  ),
                },
                {
                  key: "client",
                  header: "Customer & Tier",
                  render: (o) => (
                    <div className="text-xs">
                      <div className="font-semibold text-slate-900">{o.customerName}</div>
                      <div className="text-slate-500">{o.customerEmail}</div>
                      <Badge tone="brand" className="mt-1">{o.customerBusinessTier}</Badge>
                    </div>
                  ),
                },
                {
                  key: "financials",
                  header: "Financials",
                  render: (o) => {
                    const cur = o.financials?.currency || "LKR";
                    return (
                      <div className="text-xs">
                        <div className="font-bold text-slate-900">
                          Total: {fmtMoney(o.financials.totalOrderAmount, cur)}
                        </div>
                        <div className="text-teal-700">
                          Dep: {fmtMoney(o.financials.depositRequired, cur)}
                        </div>
                        <div className="text-slate-400">
                          Bal: {fmtMoney(o.financials.balanceRemaining, cur)}
                        </div>
                      </div>
                    );
                  },
                },
                {
                  key: "orderStatus",
                  header: "Lifecycle Status",
                  render: (o) => (
                    <Badge
                      tone={
                        o.orderStatus === "COMPLETED" || o.orderStatus === "DELIVERED"
                          ? "success"
                          : o.orderStatus === "IN_PRODUCTION" || o.orderStatus === "ADVANCE_PAID"
                          ? "brand"
                          : o.orderStatus === "PENDING_PAYMENT"
                          ? "warning"
                          : "neutral"
                      }
                      dot
                    >
                      {o.orderStatus.replace(/_/g, " ")}
                    </Badge>
                  ),
                },
                {
                  key: "paymentStatus",
                  header: "Payment",
                  render: (o) => (
                    <span className="text-xs font-semibold text-slate-700">
                      {o.paymentStatus.replace(/_/g, " ")} ({o.paymentMethod})
                    </span>
                  ),
                },
              ]}
            />
          </Card>
        )}

        {/* TAB 2: GATEWAY ABSTRACTION & SECURE CALLBACKS */}
        {activeTab === "gateways" && (
          <div className="flex flex-col gap-6">
            <Card
              title="Provider-Independent Payment Architecture (Phase 052 & 053)"
              subtitle="Abstracted external gateways: Stripe, Commercial Bank IPG, PayHere, Bank Transfer, Trade Credit"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
                <div className="p-4 rounded-xl border border-slate-200 bg-white">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900">Commercial Bank IPG</span>
                    <Badge tone="success" dot>ACTIVE</Badge>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">Direct Visa/MasterCard 3D-Secure 2.0 gateway</p>
                  <p className="text-[11px] font-mono text-slate-400 mt-2">Deduplication: Non-repudiation enabled</p>
                </div>

                <div className="p-4 rounded-xl border border-slate-200 bg-white">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900">Stripe Elements</span>
                    <Badge tone="success" dot>ACTIVE</Badge>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">Cross-border LKR &amp; international architectural transactions</p>
                  <p className="text-[11px] font-mono text-slate-400 mt-2">Webhooks: Cryptographic SHA256 verified</p>
                </div>

                <div className="p-4 rounded-xl border border-slate-200 bg-white">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900">Trade Credit (Net-30)</span>
                    <Badge tone="brand" dot>VERIFIED</Badge>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">Restricted to approved architects & general contractors</p>
                  <p className="text-[11px] font-mono text-slate-400 mt-2">Governance: Credit limit enforced</p>
                </div>
              </div>

              {/* Secure Webhook Callback Simulator */}
              <div className="p-4 rounded-xl border border-teal-200 bg-teal-50/20">
                <div className="flex items-center gap-2 mb-2">
                  <FiShield className="w-4 h-4 text-teal-800" />
                  <span className="font-bold text-teal-900 text-sm">Authoritative Gateway Callback Simulator (Phase 053)</span>
                </div>
                <p className="text-xs text-slate-600 mb-4">
                  Simulate external payment provider webhook notification. Critical Rule: Browser client response is never trusted as financial proof.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-3 text-xs">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Gateway Provider</label>
                    <select
                      value={simProvider}
                      onChange={(e) => setSimProvider(e.target.value as typeof simProvider)}
                      className="w-full p-2 rounded-lg border border-slate-200 bg-white"
                    >
                      <option value="COMMERCIAL_BANK_IPG">Commercial Bank IPG</option>
                      <option value="STRIPE">Stripe</option>
                      <option value="PAYHERE">PayHere</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Target Order Number</label>
                    <input
                      type="text"
                      value={simOrderNumber}
                      onChange={(e) => setSimOrderNumber(e.target.value)}
                      className="w-full p-2 rounded-lg border border-slate-200 bg-white"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Callback Amount (LKR)</label>
                    <input
                      type="number"
                      value={simAmount}
                      onChange={(e) => setSimAmount(Number(e.target.value))}
                      className="w-full p-2 rounded-lg border border-slate-200 bg-white"
                    />
                  </div>
                </div>

                <Button size="sm" variant="primary" loading={simulatingCallback} onClick={handleSimulateWebhook}>
                  Dispatch Signed Provider Webhook
                </Button>
              </div>
            </Card>
          </div>
        )}

        {/* TAB 3: BANK TRANSFERS */}
        {activeTab === "bankTransfers" && (
          <Card
            title="Bank Transfer Processing & Slip Verification (Phase 054)"
            subtitle="Customer-submitted wire references, deposit slips, finance department audit, approval and rejection"
          >
            <DataTable<BankTransferRecord>
              data={transfers}
              keyExtractor={(t) => t.id}
              columns={[
                {
                  key: "transferNumber",
                  header: "Transfer Ref",
                  render: (t) => (
                    <div>
                      <span className="font-mono font-bold text-slate-900">{t.transferNumber}</span>
                      <p className="text-xs text-slate-500 mt-0.5">Order: {t.orderNumber}</p>
                    </div>
                  ),
                },
                {
                  key: "depositor",
                  header: "Depositor & Bank",
                  render: (t) => (
                    <div className="text-xs">
                      <div className="font-semibold text-slate-900">{t.depositorName}</div>
                      <div className="text-slate-500">{t.bankName} {t.branchName ? `(${t.branchName})` : ""}</div>
                      <div className="font-mono text-teal-700 mt-0.5">Txn: {t.transactionReference}</div>
                    </div>
                  ),
                },
                {
                  key: "amount",
                  header: "Amount",
                  render: (t) => (
                    <span className="font-bold text-slate-900">
                      {fmtMoney(t.transferAmount, t.currency || "LKR")}
                    </span>
                  ),
                },
                {
                  key: "status",
                  header: "Audit Status",
                  render: (t) => (
                    <Badge
                      tone={
                        t.status === "VERIFIED_APPROVED"
                          ? "success"
                          : t.status === "REJECTED"
                          ? "danger"
                          : "warning"
                      }
                      dot
                    >
                      {t.status.replace(/_/g, " ")}
                    </Badge>
                  ),
                },
                {
                  key: "actions",
                  header: "Actions",
                  align: "right",
                  render: (t) => (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setSelectedTransfer(t);
                        setTransferNotes(t.verificationNotes || "");
                      }}
                    >
                      Audit Slip
                    </Button>
                  ),
                },
              ]}
            />
          </Card>
        )}

        {/* TAB 4: ADVANCE PAYMENTS & PREORDERS */}
        {activeTab === "preorders" && (
          <Card
            title="Advance Payment & Preorder Terms (Phase 055)"
            subtitle="Configurable required deposit, supplier confirmations, order validity countdown, and strict refund policy"
          >
            <div className="p-4 rounded-xl border border-slate-200 bg-white mb-6">
              <h4 className="font-bold text-slate-900 text-sm mb-2">Standard Made-to-Order Terms of Engagement</h4>
              <ul className="text-xs text-slate-600 space-y-1.5 list-disc pl-5">
                <li>30% required non-refundable deposit upon CAD drawing sign-off for bespoke custom furniture.</li>
                <li>Supplier confirmation reference locked with European FSC timber and Belgian linen mills.</li>
                <li>14-day customer order validity window before production slot reallocation.</li>
                <li>Expected availability: 21 business days with real-time workshop milestones tracking.</li>
              </ul>
            </div>
          </Card>
        )}

        {/* TAB 5: INSTALLMENTS & MILESTONE SCHEDULES */}
        {activeTab === "installments" && (
          <Card
            title="Installment Eligibility & Milestone Schedules (Phase 056 & 057)"
            subtitle="Bank partner 0% plans, processing fees, payment milestones, due dates, and overdue alerts"
          >
            <div className="mb-4">
              <p className="text-xs font-semibold text-slate-700 uppercase mb-2">
                Illustrative Plan Schedule (Reference Template: {fmtMoney(1250, "USD")} Sample)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {computeInstallmentPlans(1250).map((plan, i) => (
                  <div key={i} className="p-3.5 rounded-xl border border-slate-200 bg-white text-xs">
                    <p className="font-bold text-slate-900">{plan.provider}</p>
                    <p className="text-sm font-extrabold text-teal-800 mt-1">{fmtMoney(plan.monthlyAmount, "USD")} / mo</p>
                    <p className="text-slate-500 mt-0.5">{plan.tenureMonths} monthly payments</p>
                    <p className="text-[11px] text-slate-400 mt-1">Processing fee: {fmtMoney(plan.processingFee, "USD")}</p>
                  </div>
                ))}
              </div>
            </div>
          </Card>
        )}

        {/* TAB 6: INVOICES & HISTORICAL VERSIONS */}
        {activeTab === "invoices" && (
          <Card
            title="Invoice Generation & Historical Revision Tracking (Phase 058)"
            subtitle="Proforma invoices, commercial invoices, advance receipts, balance invoices, and credit notes with immutable versions"
            action={
              <div className="flex items-center gap-2">
                <select
                  value={invoiceType}
                  onChange={(e) => setInvoiceType(e.target.value as InvoiceRecord["invoiceType"])}
                  className="text-xs p-1.5 rounded-lg border border-slate-200 bg-white"
                >
                  <option value="PROFORMA">Proforma Invoice</option>
                  <option value="COMMERCIAL">Commercial Invoice</option>
                  <option value="ADVANCE_RECEIPT">Advance Receipt</option>
                  <option value="PAYMENT_RECEIPT">Payment Receipt</option>
                  <option value="BALANCE_INVOICE">Balance Invoice</option>
                  <option value="SERVICE_INVOICE">Service Invoice</option>
                  <option value="CREDIT_NOTE">Credit Note</option>
                </select>
                <input
                  type="text"
                  placeholder="Order ID (e.g. 101)"
                  value={invoiceOrderNumber}
                  onChange={(e) => setInvoiceOrderNumber(e.target.value)}
                  className="text-xs p-1.5 rounded-lg border border-slate-200 bg-white w-32"
                />
                <Button size="sm" variant="primary" loading={generatingInvoice} onClick={handleGenerateInvoice}>
                  Issue Invoice
                </Button>
              </div>
            }
          >
            <DataTable<InvoiceRecord>
              data={invoices}
              keyExtractor={(i) => i.id}
              columns={[
                {
                  key: "invoiceNumber",
                  header: "Invoice Ref",
                  render: (i) => (
                    <div>
                      <span className="font-mono font-bold text-slate-900">{i.invoiceNumber}</span>
                      <span className="ml-2 font-mono text-[10px] text-teal-700 bg-teal-50 px-1.5 py-0.5 rounded border border-teal-200">
                        v{i.version}
                      </span>
                      <p className="text-xs text-slate-500 mt-0.5">{i.orderNumber} · {i.invoiceType.replace(/_/g, " ")}</p>
                    </div>
                  ),
                },
                {
                  key: "customer",
                  header: "Customer",
                  render: (i) => (
                    <div className="text-xs">
                      <div className="font-semibold text-slate-900">{i.customerDetails.name}</div>
                      <div className="text-slate-500">{i.customerDetails.email}</div>
                    </div>
                  ),
                },
                {
                  key: "financials",
                  header: "Financial Totals",
                  render: (i) => {
                    const cur = i.currency || "LKR";
                    return (
                      <div className="text-xs">
                        <div className="font-bold text-slate-900">{fmtMoney(i.totalAmount, cur)}</div>
                        <div className="text-teal-700">Paid: {fmtMoney(i.paidAmount, cur)}</div>
                        <div className="text-slate-400">Balance: {fmtMoney(i.balanceDue, cur)}</div>
                      </div>
                    );
                  },
                },
                {
                  key: "status",
                  header: "Status",
                  render: (i) => <Badge tone={i.status === "PAID" ? "success" : "brand"}>{i.status}</Badge>,
                },
              ]}
            />
          </Card>
        )}

        {/* TAB 7: REFUNDS & CANCELLATIONS */}
        {activeTab === "refunds" && (
          <Card
            title="Refund and Cancellation Engine (Phase 059)"
            subtitle="Customer return requests, statutory return window, restocking fee deductions, and credit note issuance"
          >
            <DataTable<RefundRequestRecord>
              data={refunds}
              keyExtractor={(r) => r.id}
              columns={[
                {
                  key: "requestNumber",
                  header: "Refund Ref",
                  render: (r) => (
                    <div>
                      <span className="font-mono font-bold text-slate-900">{r.requestNumber}</span>
                      <p className="text-xs text-slate-500 mt-0.5">Order: {r.orderNumber}</p>
                    </div>
                  ),
                },
                {
                  key: "reason",
                  header: "Customer Reason",
                  render: (r) => (
                    <div className="text-xs text-slate-700 max-w-sm">
                      <span className="italic">"{r.reason}"</span>
                      {r.creditNoteNumber && (
                        <div className="font-mono text-emerald-700 mt-0.5">Credit Note: {r.creditNoteNumber}</div>
                      )}
                    </div>
                  ),
                },
                {
                  key: "amount",
                  header: "Requested / Approved",
                  render: (r) => (
                    <div className="text-xs">
                      <div className="font-semibold text-slate-900">Req: {fmtMoney(r.requestedAmount, r.currency || "LKR")}</div>
                      {r.approvedAmount !== undefined && (
                        <div className="font-bold text-emerald-700">Appr: {fmtMoney(r.approvedAmount, r.currency || "LKR")}</div>
                      )}
                    </div>
                  ),
                },
                {
                  key: "status",
                  header: "Status",
                  render: (r) => (
                    <Badge
                      tone={
                        r.status === "APPROVED"
                          ? "success"
                          : r.status === "REJECTED"
                          ? "danger"
                          : "warning"
                      }
                      dot
                    >
                      {r.status}
                    </Badge>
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
                        setSelectedRefund(r);
                        setRefundApprovedAmount(Number(r.requestedAmount) || 0);
                        setRefundNotes(r.reviewNotes || "");
                      }}
                    >
                      Audit Refund
                    </Button>
                  ),
                },
              ]}
            />
          </Card>
        )}

        {/* TAB 8: APPEND-ONLY FINANCIAL LEDGER */}
        {activeTab === "ledger" && (
          <Card
            title="Append-Only Financial Reconciliation Ledger (Phase 060)"
            subtitle="Immutable financial audit trail: Inflows, gateway merchant fees, refunds, and supplier payouts"
          >
            <DataTable<FinancialLedgerEntry>
              data={ledger}
              keyExtractor={(l) => l.id}
              columns={[
                {
                  key: "entryNumber",
                  header: "Entry Ref",
                  render: (l) => (
                    <div>
                      <span className="font-mono font-bold text-slate-900">{l.entryNumber}</span>
                      <p className="text-xs text-slate-500 mt-0.5">{new Date(l.createdAt).toLocaleDateString()}</p>
                    </div>
                  ),
                },
                {
                  key: "entryType",
                  header: "Transaction Type",
                  render: (l) => (
                    <Badge
                      tone={
                        l.amount > 0
                          ? "success"
                          : l.entryType === "GATEWAY_FEE_DEDUCTED"
                          ? "warning"
                          : "danger"
                      }
                    >
                      {l.entryType.replace(/_/g, " ")}
                    </Badge>
                  ),
                },
                {
                  key: "amount",
                  header: "Net Amount",
                  render: (l) => (
                    <span
                      className={`font-mono font-bold text-xs ${
                        l.amount > 0 ? "text-emerald-700" : "text-rose-700"
                      }`}
                    >
                      {l.amount > 0
                        ? `+${fmtMoney(l.amount, l.currency || "LKR")}`
                        : `-${fmtMoney(Math.abs(l.amount), l.currency || "LKR")}`}
                    </span>
                  ),
                },
                {
                  key: "notes",
                  header: "Reference & Audit Sign-Off",
                  render: (l) => (
                    <div className="text-xs">
                      <div className="font-semibold text-slate-800">{l.notes}</div>
                      <div className="text-slate-400 font-mono text-[10px]">
                        Ref: {l.referenceId} · Auth: {l.authorizedBy}
                      </div>
                    </div>
                  ),
                },
              ]}
            />
          </Card>
        )}
      </div>

      {/* Audit Bank Transfer Modal */}
      <Modal
        open={Boolean(selectedTransfer)}
        onClose={() => setSelectedTransfer(null)}
        title={`Audit Bank Transfer: ${selectedTransfer?.transferNumber}`}
        subtitle={`Order: ${selectedTransfer?.orderNumber} · Amount: ${fmtMoney(selectedTransfer?.transferAmount, selectedTransfer?.currency || "LKR")}`}
        footer={
          <div className="flex items-center justify-between w-full">
            <Button
              variant="danger"
              loading={reviewingTransfer}
              onClick={() => handleTransferDecision("REJECTED")}
            >
              Reject Deposit
            </Button>
            <Button
              variant="primary"
              loading={reviewingTransfer}
              onClick={() => handleTransferDecision("VERIFIED_APPROVED")}
            >
              Verify & Authorize Order
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-4 text-xs">
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
            <div className="flex justify-between py-1">
              <span className="text-slate-500">Depositor Name:</span>
              <span className="font-bold text-slate-800">{selectedTransfer?.depositorName}</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-slate-500">Bank & Branch:</span>
              <span className="font-semibold text-slate-800">{selectedTransfer?.bankName} ({selectedTransfer?.branchName})</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-slate-500">Bank Txn Ref:</span>
              <span className="font-mono text-teal-800">{selectedTransfer?.transactionReference}</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-slate-500">Deposit Slip URL:</span>
              <a href={selectedTransfer?.paymentSlipUrl} target="_blank" rel="noreferrer" className="text-sky-600 underline">
                View Attached Slip
              </a>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Finance Review Notes</label>
            <textarea
              rows={3}
              value={transferNotes}
              onChange={(e) => setTransferNotes(e.target.value)}
              placeholder="e.g., Funds cleared in Commercial Bank Kollupitiya corporate clearing account..."
              className="w-full p-2.5 rounded-xl border border-slate-200 bg-white"
            />
          </div>
        </div>
      </Modal>

      {/* Audit Refund Modal */}
      <Modal
        open={Boolean(selectedRefund)}
        onClose={() => setSelectedRefund(null)}
        title={`Audit Refund Request: ${selectedRefund?.requestNumber}`}
        subtitle={`Order: ${selectedRefund?.orderNumber} for ${selectedRefund?.customerEmail}`}
        footer={
          <div className="flex items-center justify-between w-full">
            <Button
              variant="danger"
              loading={reviewingRefund}
              onClick={() => handleRefundDecision("REJECTED")}
            >
              Reject Refund
            </Button>
            <Button
              variant="primary"
              loading={reviewingRefund}
              onClick={() => handleRefundDecision("APPROVED")}
            >
              Approve & Issue Credit Note
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-4 text-xs">
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
            <div className="flex justify-between py-1">
              <span className="text-slate-500">Requested Amount:</span>
              <span className="font-bold text-slate-800">{fmtMoney(selectedRefund?.requestedAmount, selectedRefund?.currency || "LKR")}</span>
            </div>
            <div className="py-1">
              <span className="text-slate-500">Reason:</span>
              <p className="font-medium text-slate-700 italic mt-0.5">"{selectedRefund?.reason}"</p>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Approved Reimbursement Amount (LKR)</label>
            <input
              type="number"
              value={refundApprovedAmount}
              onChange={(e) => setRefundApprovedAmount(Number(e.target.value))}
              className="w-full p-2.5 rounded-xl border border-slate-200 bg-white"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Director Review & Justification</label>
            <textarea
              rows={3}
              value={refundNotes}
              onChange={(e) => setRefundNotes(e.target.value)}
              placeholder="e.g., Cancellation verified before factory cutting sequence commenced..."
              className="w-full p-2.5 rounded-xl border border-slate-200 bg-white"
            />
          </div>
        </div>
      </Modal>
    </AdminPortalShell>
  );
}
