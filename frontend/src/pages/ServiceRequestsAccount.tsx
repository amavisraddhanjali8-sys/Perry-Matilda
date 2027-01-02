import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { App as AntdApp } from "antd";
import {
  ArrowLeft,
  Bell,
  Building2,
  CreditCard,
  FileText,
  FolderKanban,
  Gift,
  Package,
  PhoneCall,
  Plus,
  ShieldCheck,
  Tag,
} from "lucide-react";
import PageMetadata from "../components/PageMetadata";
import {
  BookingStatusBadge,
  PaymentReceiptBadge,
  RequestStatusBadge,
} from "../components/services/ServiceStatusBadge";
import { patchAccountNotificationPrefs } from "../lib/serviceCentreApi";
import {
  fetchAccountSummary,
  fetchReceiptMetadata,
  type AccountSummaryPayload,
} from "../lib/careProjectsApi";
import {
  formatMinorMoney,
  REFUND_STATE_LABELS,
  SELF_SERVICE_CASE_LABELS,
} from "../../../shared/customerCareProjectsHelpers";
import type { NotificationPreferenceSummary } from "../../../shared/serviceCentreHelpers";

const DEFAULT_PREFS: NotificationPreferenceSummary = {
  emailTransactional: true,
  emailMarketing: false,
  whatsappTransactional: false,
  whatsappMarketing: false,
  smsTransactional: false,
  smsMarketing: false,
};

type AccountTab =
  | "overview"
  | "orders-services"
  | "projects"
  | "payments"
  | "claims"
  | "callbacks"
  | "assets"
  | "benefits"
  | "preferences";

export default function ServiceRequestsAccount() {
  const { message } = AntdApp.useApp();
  const [summary, setSummary] = useState<AccountSummaryPayload | null>(null);
  const [prefs, setPrefs] = useState<NotificationPreferenceSummary>(DEFAULT_PREFS);
  const [activeTab, setActiveTab] = useState<AccountTab>("overview");
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [savingPref, setSavingPref] = useState("");
  const [receiptPreview, setReceiptPreview] = useState<{
    paymentRef: string;
    amountMinor: number;
    currency: string;
    receiptStatus: string;
    paymentStatus: string;
    method: string;
    storageConfigured: boolean;
  } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const data = await fetchAccountSummary();
      setSummary(data);
      if (data.notificationPreferences) {
        setPrefs(data.notificationPreferences);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not load your account summary.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const togglePref = async (key: keyof NotificationPreferenceSummary) => {
    const nextValue = !prefs[key];
    setSavingPref(key);
    try {
      const updated = await patchAccountNotificationPrefs({ [key]: nextValue });
      if (updated) setPrefs(updated);
      message.success("Contact preferences saved.");
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Could not save preference.");
    } finally {
      setSavingPref("");
    }
  };

  const openReceipt = async (paymentRef: string) => {
    try {
      const r = await fetchReceiptMetadata(paymentRef);
      setReceiptPreview({
        paymentRef: r.paymentRef,
        amountMinor: r.amountMinor,
        currency: r.currency,
        receiptStatus: r.receiptStatus,
        paymentStatus: r.paymentStatus,
        method: r.method,
        storageConfigured: r.privateStorage.configured,
      });
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Receipt not available.");
    }
  };

  const requests = summary?.serviceRequests || [];
  const orders = summary?.orders || [];
  const projects = summary?.projects || [];
  const careCases = summary?.careCases || [];
  const callbacks = summary?.callbacks || [];
  const assets = summary?.assets || [];
  const payments = summary?.paymentSummaries || [];
  const benefits = summary?.benefits || [];
  const channels = summary?.channelAvailability || [];

  const tabs: Array<[AccountTab, string]> = [
    ["overview", "Overview"],
    ["orders-services", `Orders & Services (${orders.length + requests.length})`],
    ["projects", `Projects (${projects.length})`],
    ["payments", `Payments (${payments.length})`],
    ["claims", `Claims & Refunds (${careCases.length})`],
    ["callbacks", `Callbacks (${callbacks.length})`],
    ["assets", `Assets (${assets.length})`],
    ["benefits", `Benefits (${benefits.filter((b) => b.eligible).length})`],
    ["preferences", "Contact preferences"],
  ];

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900 py-8 sm:py-10">
      <PageMetadata
        title="My Account | Perry Matilda"
        description="View your orders, service requests, projects, payments, receipts, claims, callbacks, warranties, benefits, and contact preferences."
      />

      <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-neutral-200 pb-5">
          <div>
            <Link
              to="/services"
              className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.12em] text-neutral-600 hover:text-neutral-950 no-underline"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Service Centre</span>
            </Link>
            <h1 className="text-2xl sm:text-3xl font-extrabold uppercase tracking-[0.04em] text-neutral-950 mt-2 mb-0">
              MY ACCOUNT
            </h1>
            {summary && summary.companyIds.length > 0 && (
              <p className="text-xs text-neutral-500 mt-1 mb-0 inline-flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-[#0e4b5d]" aria-hidden="true" />
                <span>Shared across {summary.companyIds.length} active company account(s).</span>
              </p>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <Link
              to="/support"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-none border border-neutral-900 bg-white hover:bg-neutral-950 text-neutral-950 hover:text-white text-[11px] font-extrabold uppercase tracking-[0.12em] no-underline transition-colors"
            >
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Self-Service</span>
            </Link>
            <Link
              to="/services"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-none bg-neutral-950 hover:bg-[#0e4b5d] text-white text-[11px] font-extrabold uppercase tracking-[0.12em] no-underline transition-colors"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>New Request</span>
            </Link>
          </div>
        </div>

        {errorMsg && (
          <div role="alert" className="p-4 rounded-none bg-rose-50 border border-rose-200 text-rose-800 text-sm">
            {errorMsg}
          </div>
        )}

        <div role="tablist" aria-label="Account sections" className="flex flex-wrap gap-1.5 border-b border-neutral-200 pb-3">
          {tabs.map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={activeTab === key}
              onClick={() => setActiveTab(key)}
              className={`px-3.5 py-2 rounded-none text-[11px] font-extrabold uppercase tracking-[0.1em] border cursor-pointer transition-colors ${
                activeTab === key
                  ? "bg-neutral-950 text-white border-neutral-950"
                  : "bg-white text-neutral-700 border-neutral-300 hover:border-neutral-950 hover:text-neutral-950"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="bg-white rounded-none border border-neutral-200 p-8 text-sm text-neutral-500">
            Loading your account records...
          </div>
        ) : activeTab === "overview" ? (
          <div className="space-y-6">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {[
                { label: "Orders", value: orders.length, tab: "orders-services" as AccountTab, Icon: Package },
                { label: "Service requests", value: requests.length, tab: "orders-services" as AccountTab, Icon: FileText },
                { label: "Projects", value: projects.length, tab: "projects" as AccountTab, Icon: FolderKanban },
                { label: "Open cases & refunds", value: careCases.length, tab: "claims" as AccountTab, Icon: ShieldCheck },
              ].map((stat) => (
                <button
                  key={stat.label}
                  type="button"
                  onClick={() => setActiveTab(stat.tab)}
                  className="p-4 rounded-none bg-white border border-neutral-200 hover:border-neutral-950 text-left cursor-pointer space-y-1 transition-colors"
                >
                  <stat.Icon className="w-4 h-4 text-[#0e4b5d]" aria-hidden="true" />
                  <div className="text-2xl font-extrabold text-neutral-950 tabular-nums">{stat.value}</div>
                  <div className="text-[11px] uppercase tracking-[0.08em] text-neutral-500 font-bold">{stat.label}</div>
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Link to="/support" className="p-5 rounded-none bg-white border border-neutral-200 hover:border-neutral-950 no-underline text-neutral-950 space-y-1 transition-colors">
                <ShieldCheck className="w-5 h-5 text-[#0e4b5d]" aria-hidden="true" />
                <div className="text-xs font-extrabold uppercase tracking-[0.08em]">Claims, Returns &amp; Callbacks</div>
                <p className="text-xs text-neutral-500 m-0">Report issues, warranty reviews, and refund tracking.</p>
              </Link>
              <Link to="/my-projects" className="p-5 rounded-none bg-white border border-neutral-200 hover:border-neutral-950 no-underline text-neutral-950 space-y-1 transition-colors">
                <FolderKanban className="w-5 h-5 text-[#0e4b5d]" aria-hidden="true" />
                <div className="text-xs font-extrabold uppercase tracking-[0.08em]">Room &amp; Design Projects</div>
                <p className="text-xs text-neutral-500 m-0">Plan versions, itemized costs, approvals, and snags.</p>
              </Link>
              <Link to="/track-order" className="p-5 rounded-none bg-white border border-neutral-200 hover:border-neutral-950 no-underline text-neutral-950 space-y-1 transition-colors">
                <Package className="w-5 h-5 text-[#0e4b5d]" aria-hidden="true" />
                <div className="text-xs font-extrabold uppercase tracking-[0.08em]">Order Tracking</div>
                <p className="text-xs text-neutral-500 m-0">Verified fulfillment updates from recorded order events.</p>
              </Link>
            </div>
          </div>
        ) : activeTab === "orders-services" ? (
          <div className="space-y-6">
            <section className="bg-white rounded-none border border-neutral-200 p-6 space-y-4">
              <h2 className="text-sm font-extrabold uppercase tracking-[0.06em] text-neutral-950 m-0">Orders</h2>
              {orders.length === 0 ? (
                <p className="text-sm text-slate-500 m-0">No verified orders found on your account yet.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {orders.map((ord) => (
                    <div key={ord.id} className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                      <div className="space-y-0.5">
                        <div className="font-mono font-bold text-[#0e4b5d]">{ord.orderCode}</div>
                        <div className="text-slate-600">
                          Status: <strong>{ord.status}</strong> · Payment: <strong>{ord.paymentState}</strong>
                          {ord.deliveryStatus ? ` · Delivery: ${ord.deliveryStatus}` : ""}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          Created {new Date(ord.createdAt).toLocaleString()}
                          {ord.trackingCode ? ` · Tracking: ${ord.trackingCode}` : ""}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-bold text-slate-900">{formatMinorMoney(ord.totalMinor, ord.currency)}</div>
                        <div className="text-[11px] text-slate-500">
                          Balance due: {formatMinorMoney(ord.balanceDueMinor, ord.currency)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#0e4b5d]" aria-hidden="true" />
                <h2 className="text-base font-bold text-slate-900 m-0">Service requests &amp; drafts</h2>
              </div>
              {requests.length === 0 ? (
                <p className="text-sm text-slate-500 m-0">You have not started any service requests yet.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {requests.map((reqItem) => (
                    <div key={reqItem.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-[#0e4b5d]">{reqItem.referenceCode}</span>
                          <span className="text-sm font-bold text-slate-900 truncate">{reqItem.serviceTitle}</span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <RequestStatusBadge status={reqItem.status} />
                          <BookingStatusBadge status={reqItem.bookingConfirmationStatus} />
                          <PaymentReceiptBadge status={reqItem.paymentReceiptStatus} />
                        </div>
                      </div>
                      <Link
                        to={
                          reqItem.status === "DRAFT"
                            ? `/services/requests/${encodeURIComponent(reqItem.referenceCode)}/edit`
                            : `/services/status/${encodeURIComponent(reqItem.referenceCode)}`
                        }
                        className="px-4 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-800 no-underline shrink-0 self-start sm:self-center"
                      >
                        {reqItem.status === "DRAFT" ? "Resume draft" : "Open status"}
                      </Link>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        ) : activeTab === "projects" ? (
          <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-slate-900 m-0">Customer projects</h2>
              <Link to="/my-projects" className="text-xs font-bold text-[#0e4b5d] hover:underline no-underline">Open full projects workspace</Link>
            </div>
            {projects.length === 0 ? (
              <p className="text-sm text-slate-500 m-0">No customer projects are linked to your account yet.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {projects.map((p) => (
                  <Link
                    key={p.id}
                    to={`/my-projects/${encodeURIComponent(p.projectCode)}`}
                    className="p-4 rounded-xl border border-slate-200 hover:border-[#0e4b5d] no-underline text-slate-900 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-[#0e4b5d]">{p.projectCode}</span>
                      <span className="text-[11px] font-semibold text-slate-600">{p.status.replace(/_/g, " ")}</span>
                    </div>
                    <div className="text-sm font-bold">{p.title}</div>
                    <div className="text-xs text-slate-500">Current version: {p.currentVersionNumber > 0 ? `v${p.currentVersionNumber}` : "Pending"}</div>
                  </Link>
                ))}
              </div>
            )}
          </section>
        ) : activeTab === "payments" ? (
          <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <div className="flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-[#0e4b5d]" aria-hidden="true" />
              <h2 className="text-base font-bold text-slate-900 m-0">Payments, deposits &amp; receipts</h2>
            </div>
            <p className="text-xs text-slate-500 m-0">
              Deposit and balance amounts appear only when recorded on an accepted estimate or order.
            </p>
            {receiptPreview && (
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                <div className="flex items-center justify-between">
                  <strong className="font-mono text-[#0e4b5d]">{receiptPreview.paymentRef}</strong>
                  <button type="button" onClick={() => setReceiptPreview(null)} className="text-slate-500 bg-transparent border-0 cursor-pointer text-xs">Close</button>
                </div>
                <div>Amount: {formatMinorMoney(receiptPreview.amountMinor, receiptPreview.currency)} · Method: {receiptPreview.method}</div>
                <div>Payment: {receiptPreview.paymentStatus} · Receipt: {receiptPreview.receiptStatus}</div>
                {!receiptPreview.storageConfigured && (
                  <div className="text-amber-800">Private receipt file storage is not configured in this environment yet.</div>
                )}
              </div>
            )}
            {payments.length === 0 ? (
              <p className="text-sm text-slate-500 m-0">No verified payment records yet.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {payments.map((pm) => (
                  <div key={`${pm.sourceType}-${pm.referenceCode}`} className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="space-y-0.5">
                      <div className="font-mono font-bold text-[#0e4b5d]">{pm.referenceCode}</div>
                      <div className="text-slate-600">
                        {pm.sourceType === "ORDER" ? "Order" : "Service payment"} · Status: {pm.paymentStatus} · Receipt: {pm.receiptStatus}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {pm.depositRequiredMinor !== null ? `Deposit required: ${formatMinorMoney(pm.depositRequiredMinor, pm.currency)} · ` : ""}
                        Paid: {formatMinorMoney(pm.paidMinor, pm.currency)}
                        {pm.balanceDueMinor !== null ? ` · Balance due: ${formatMinorMoney(pm.balanceDueMinor, pm.currency)}` : ""}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <strong className="text-slate-900">{formatMinorMoney(pm.totalMinor, pm.currency)}</strong>
                      {pm.sourceType === "SERVICE_REQUEST" && (
                        <button
                          type="button"
                          onClick={() => void openReceipt(pm.referenceCode)}
                          className="px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer"
                        >
                          Receipt info
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        ) : activeTab === "claims" ? (
          <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-slate-900 m-0">Claims, returns &amp; refund status</h2>
              <Link to="/support" className="text-xs font-bold text-[#0e4b5d] hover:underline no-underline">Submit a new case</Link>
            </div>
            {careCases.length === 0 ? (
              <p className="text-sm text-slate-500 m-0">No submitted claims or return requests yet.</p>
            ) : (
              <div className="space-y-2.5">
                {careCases.map((c) => (
                  <div key={c.id} className="p-3.5 rounded-xl border border-slate-200 text-xs space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono font-bold text-[#0e4b5d]">{c.referenceCode}</span>
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 text-[10px] font-bold">{c.status}</span>
                    </div>
                    <div className="font-bold text-slate-900">{SELF_SERVICE_CASE_LABELS[c.caseType]}: {c.subject}</div>
                    {c.refundStatus !== "NONE" && (
                      <div className="text-slate-600">
                        Refund stage: <strong>{REFUND_STATE_LABELS[c.refundStatus]}</strong> ({formatMinorMoney(c.refundRequestedMinor, c.currency)})
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        ) : activeTab === "callbacks" ? (
          <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <PhoneCall className="w-4 h-4 text-[#0e4b5d]" aria-hidden="true" />
                <h2 className="text-base font-bold text-slate-900 m-0">Callback requests</h2>
              </div>
              <Link to="/support" className="text-xs font-bold text-[#0e4b5d] hover:underline no-underline">Request callback</Link>
            </div>
            {callbacks.length === 0 ? (
              <p className="text-sm text-slate-500 m-0">No callback requests yet.</p>
            ) : (
              <div className="space-y-2">
                {callbacks.map((cb) => (
                  <div key={cb.id} className="p-3.5 rounded-xl border border-slate-200 text-xs">
                    <div className="flex justify-between gap-2">
                      <span className="font-mono font-bold text-[#0e4b5d]">{cb.callbackRef}</span>
                      <span className="font-bold text-slate-700">{cb.status}</span>
                    </div>
                    <div className="text-slate-800 font-semibold mt-0.5">{cb.topic}</div>
                    <div className="text-slate-500">{cb.preferredChannel} · {cb.preferredWindow}</div>
                  </div>
                ))}
              </div>
            )}
          </section>
        ) : activeTab === "assets" ? (
          <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#0e4b5d]" aria-hidden="true" />
              <h2 className="text-base font-bold text-slate-900 m-0">Registered products, warranties &amp; service history</h2>
            </div>
            {assets.length === 0 ? (
              <p className="text-sm text-slate-500 m-0">No product assets are registered on your account yet.</p>
            ) : (
              <div className="space-y-3">
                {assets.map((asset) => (
                  <div key={asset.id} className="p-4 rounded-xl border border-slate-200 text-xs space-y-1.5">
                    <div className="flex flex-wrap justify-between gap-2">
                      <strong className="text-sm text-slate-900">{asset.productName}</strong>
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 text-[10px] font-bold">{asset.warrantyStatus.replace(/_/g, " ")}</span>
                    </div>
                    <div className="text-slate-600">
                      Serial: {asset.serialNumber || "Not recorded"} · Model: {asset.modelLabel || "Not recorded"}
                      {asset.purchaseDate ? ` · Purchased: ${asset.purchaseDate.slice(0, 10)}` : ""}
                      {asset.installationDate ? ` · Installed: ${asset.installationDate.slice(0, 10)}` : ""}
                    </div>
                    <div className="text-slate-600">
                      <strong>Warranty terms:</strong> {asset.warrantyTermsSummary}
                      {asset.warrantyExpiryDate ? ` · Expires ${asset.warrantyExpiryDate.slice(0, 10)}` : ""}
                    </div>
                    <div className="text-[11px] text-slate-500">Expiry source: {asset.warrantyExpirySource}</div>
                    {(asset.linkedServiceRequests.length > 0 || asset.linkedCases.length > 0) && (
                      <div className="pt-1.5 border-t border-slate-100 text-[11px] text-slate-600">
                        Service history: {asset.linkedServiceRequests.length} service request(s), {asset.linkedCases.length} support case(s).
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        ) : activeTab === "benefits" ? (
          <div className="space-y-6">
            {summary?.installmentStatus && (
              <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-2">
                <div className="flex items-center gap-2">
                  <Gift className="w-4 h-4 text-[#0e4b5d]" aria-hidden="true" />
                  <h2 className="text-base font-bold text-slate-900 m-0">Installment options</h2>
                </div>
                <p className="text-xs text-slate-700 m-0">
                  {summary.installmentStatus.mode === "REFERRAL_INQUIRY_ONLY"
                    ? "Referral / inquiry only — "
                    : ""}
                  {summary.installmentStatus.notice}
                </p>
              </section>
            )}

            <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
              <div className="flex items-center gap-2">
                <Tag className="w-4 h-4 text-[#0e4b5d]" aria-hidden="true" />
                <h2 className="text-base font-bold text-slate-900 m-0">Vouchers, free delivery &amp; promotions</h2>
              </div>
              <p className="text-xs text-slate-500 m-0">
                Eligibility is calculated strictly from active configured rules and your verified order total.
              </p>
              {benefits.length === 0 ? (
                <p className="text-sm text-slate-500 m-0">No active promotions or voucher rules are currently configured.</p>
              ) : (
                <div className="space-y-2.5">
                  {benefits.map((b) => (
                    <div key={b.ruleId} className="p-4 rounded-xl border border-slate-200 text-xs space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="font-bold text-slate-900">
                          {b.title}
                          {b.code && <span className="ml-2 font-mono text-[#0e4b5d]">{b.code}</span>}
                        </div>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                            b.eligible
                              ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                              : "bg-slate-100 text-slate-600 border-slate-200"
                          }`}
                        >
                          {b.eligible ? "Eligible" : "Does not apply yet"}
                        </span>
                      </div>
                      <div className="text-slate-700 font-semibold">{b.discountSummary}</div>
                      <ul className="m-0 pl-4 text-slate-600 space-y-0.5">
                        {b.reasons.map((reason, idx) => (
                          <li key={idx}>{reason}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        ) : (
          <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#0e4b5d]" aria-hidden="true" />
              <h2 className="text-base font-bold text-slate-900 m-0">Contact preferences &amp; channel status</h2>
            </div>
            <p className="text-xs text-slate-500 m-0">
              Choose how we may contact you. Unconfigured channels are clearly marked below and will not send automated messages until connected.
            </p>
            {channels.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {channels.map((ch) => (
                  <div key={ch.channel} className="p-3 rounded-xl border border-slate-200 bg-slate-50 text-xs space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <strong>{ch.label}</strong>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          ch.configured ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {ch.configured ? "Connected" : "Not connected"}
                      </span>
                    </div>
                    <div className="text-slate-600">{ch.note}</div>
                  </div>
                ))}
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(
                [
                  ["emailTransactional", "Email status updates", "Estimates, bookings, and receipt updates"],
                  ["whatsappTransactional", "WhatsApp status updates", "Visit confirmations and reminders"],
                  ["smsTransactional", "SMS status updates", "Short arrival and status messages"],
                  ["emailMarketing", "Seasonal offers by email", "Optional promotions and care tips"],
                ] as Array<[keyof NotificationPreferenceSummary, string, string]>
              ).map(([key, title, desc]) => (
                <label
                  key={key}
                  className="flex items-start justify-between gap-3 p-3.5 rounded-xl border border-slate-200 hover:border-slate-300 cursor-pointer"
                >
                  <div>
                    <div className="text-sm font-semibold text-slate-900">{title}</div>
                    <div className="text-xs text-slate-500">{desc}</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={Boolean(prefs[key])}
                    disabled={savingPref === key}
                    onChange={() => void togglePref(key)}
                    className="w-4 h-4 mt-1 accent-[#0e4b5d] cursor-pointer"
                  />
                </label>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
