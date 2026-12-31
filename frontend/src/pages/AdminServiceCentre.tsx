import { useCallback, useEffect, useState, type FormEvent } from "react";
import { App as AntdApp } from "antd";
import { FiRefreshCw } from "react-icons/fi";
import AdminPortalShell from "../components/AdminPortalShell";
import {
  BookingStatusBadge,
  JobStatusBadge,
  PaymentReceiptBadge,
  RequestStatusBadge,
} from "../components/services/ServiceStatusBadge";
import AdminCardDesigner from "../components/services/AdminCardDesigner";
import AdminFormBuilder from "../components/services/AdminFormBuilder";
import AdminMessagingConsole from "../components/services/AdminMessagingConsole";
import {
  adminAddCompanyMember,
  adminAssignWorkOrder,
  adminCreateAppointmentSlot,
  adminCreateCompany,
  adminCreateDeliveryEvent,
  adminUpdateAppointmentSlot,
  adminUpdateServiceClaim,
  adminUpdateServiceRequestStatus,
  adminUpdateWorkOrder,
  adminVerifyServicePaymentReceipt,
  createServiceEstimateAdmin,
  fetchServiceCentreAdminOverview,
  fetchServiceRequestDetail,
  type ServiceCentreAdminOverview,
} from "../lib/serviceCentreApi";
import {
  DELIVERY_EVENT_STATUSES,
  ESTIMATE_CHARGE_CATEGORIES,
  JOB_COMPLETION_STATUSES,
  SERVICE_CATEGORY_CODES,
  SERVICE_REQUEST_STATUSES,
  TIME_WINDOWS,
  formatChargeCategoryLabel,
  formatDeliveryEventLabel,
  formatJobStatusLabel,
  formatServicePrice,
  type DeliveryEventStatus,
  type EstimateChargeCategory,
  type EstimatePriceKind,
  type JobCompletionStatus,
  type ServiceChecklistItem,
  type ServiceClaimStatus,
  type ServiceCompletionEvidenceItem,
  type ServiceRequestDetail,
  type ServiceRequestStatus,
} from "../../../shared/serviceCentreHelpers";

export default function AdminServiceCentre() {
  const { message } = AntdApp.useApp();
  const [overview, setOverview] = useState<ServiceCentreAdminOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<
    "requests" | "forms" | "messages" | "cards" | "availability" | "payments" | "claims" | "companies" | "audit"
  >("requests");

  // Estimate builder inline state (no invented default prices)
  const [estimateTargetRef, setEstimateTargetRef] = useState<string | null>(null);
  const [estimatePriceKind, setEstimatePriceKind] = useState<EstimatePriceKind>("ESTIMATE");
  const [estimateLines, setEstimateLines] = useState<
    Array<{ chargeCategory: EstimateChargeCategory; label: string; quantity: string; unitPrice: string }>
  >([{ chargeCategory: "LABOR", label: "", quantity: "1", unitPrice: "" }]);
  const [estimateTaxRate, setEstimateTaxRate] = useState("0");
  const [estimateDeposit, setEstimateDeposit] = useState("0");
  const [estimateValidUntil, setEstimateValidUntil] = useState("");
  const [estimateExclusions, setEstimateExclusions] = useState("");
  const [estimatePoRequired, setEstimatePoRequired] = useState(false);
  const [estimatePoRule, setEstimatePoRule] = useState("");
  const [estimateNotes, setEstimateNotes] = useState("");

  // Work order triage / assignment / checklist / completion / delivery event panel
  const [selectedJobDetail, setSelectedJobDetail] = useState<ServiceRequestDetail | null>(null);
  const [loadingJobDetail, setLoadingJobDetail] = useState(false);
  const [staffName, setStaffName] = useState("");
  const [staffContact, setStaffContact] = useState("");
  const [jobStatusInput, setJobStatusInput] = useState<JobCompletionStatus>("NOT_STARTED");
  const [visitNotesInput, setVisitNotesInput] = useState("");
  const [completionSummaryInput, setCompletionSummaryInput] = useState("");
  const [checklistItems, setChecklistItems] = useState<ServiceChecklistItem[]>([]);
  const [newChecklistLabel, setNewChecklistLabel] = useState("");
  const [evidenceItems, setEvidenceItems] = useState<ServiceCompletionEvidenceItem[]>([]);
  const [newEvidenceName, setNewEvidenceName] = useState("");
  const [newEvidenceNote, setNewEvidenceNote] = useState("");
  const [deliveryStatus, setDeliveryStatus] = useState<DeliveryEventStatus>("SCHEDULED");
  const [deliverySummary, setDeliverySummary] = useState("");
  const [deliveryLocation, setDeliveryLocation] = useState("");

  // Appointment slot publisher state
  const [slotDate, setSlotDate] = useState("");
  const [slotWindow, setSlotWindow] = useState<string>(TIME_WINDOWS[0]);
  const [slotCategory, setSlotCategory] = useState("ALL");
  const [slotCapacity, setSlotCapacity] = useState("1");
  const [slotStaff, setSlotStaff] = useState("");

  // Company creation state
  const [companyName, setCompanyName] = useState("");
  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [memberCompanyId, setMemberCompanyId] = useState<number | null>(null);
  const [memberName, setMemberName] = useState("");
  const [memberEmail, setMemberEmail] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchServiceCentreAdminOverview();
      setOverview(data);
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Unable to load Service Centre overview.");
    } finally {
      setLoading(false);
    }
  }, [message]);

  useEffect(() => {
    void load();
  }, [load]);

  const openJobPanel = async (ref: string) => {
    setLoadingJobDetail(true);
    try {
      const detail = await fetchServiceRequestDetail(ref);
      setSelectedJobDetail(detail);
      setStaffName(detail?.workOrder?.assignedStaffName || "");
      setStaffContact(detail?.workOrder?.assignedStaffContact || "");
      setJobStatusInput(detail?.workOrder?.jobStatus || "NOT_STARTED");
      setVisitNotesInput(detail?.workOrder?.visitNotes || "");
      setCompletionSummaryInput(detail?.workOrder?.completionSummary || "");
      setChecklistItems(detail?.workOrder?.checklist || []);
      setEvidenceItems(detail?.workOrder?.completionEvidence || []);
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Could not load job details.");
    } finally {
      setLoadingJobDetail(false);
    }
  };

  const handleStatusChange = async (ref: string, status: ServiceRequestStatus) => {
    try {
      await adminUpdateServiceRequestStatus(ref, status, "Updated from admin Service Centre.");
      message.success(`Updated ${ref} to ${status}`);
      await load();
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Status update failed.");
    }
  };

  const handleCreateEstimate = async (e: FormEvent) => {
    e.preventDefault();
    if (!estimateTargetRef) return;
    const cleanedLines = estimateLines
      .filter((l) => l.label.trim() && l.unitPrice.trim() !== "")
      .map((l) => ({
        chargeCategory: l.chargeCategory,
        label: l.label.trim(),
        quantity: Number(l.quantity) || 1,
        unitPrice: Number(l.unitPrice),
      }));
    if (cleanedLines.length === 0 || cleanedLines.some((l) => !Number.isFinite(l.unitPrice) || l.unitPrice < 0)) {
      message.warning("Add at least one line item with an approved unit price.");
      return;
    }
    try {
      await createServiceEstimateAdmin(estimateTargetRef, {
        currency: "LKR",
        priceKind: estimatePriceKind,
        taxRatePercent: Number(estimateTaxRate) || 0,
        depositAmount: Number(estimateDeposit) || 0,
        validUntil: estimateValidUntil.trim() || null,
        exclusions: estimateExclusions.trim(),
        corporatePoRequired: estimatePoRequired,
        corporatePoRule: estimatePoRule.trim(),
        notes: estimateNotes.trim(),
        lineItems: cleanedLines,
      });
      message.success(`Estimate issued for ${estimateTargetRef}`);
      setEstimateTargetRef(null);
      setEstimateLines([{ chargeCategory: "LABOR", label: "", quantity: "1", unitPrice: "" }]);
      setEstimateValidUntil("");
      setEstimateExclusions("");
      setEstimatePoRequired(false);
      setEstimatePoRule("");
      setEstimateDeposit("0");
      setEstimateTaxRate("0");
      setEstimateNotes("");
      await load();
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Could not issue estimate.");
    }
  };

  const handleAssignStaff = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedJobDetail || !staffName.trim()) return;
    try {
      await adminAssignWorkOrder(selectedJobDetail.referenceCode, {
        assignedStaffName: staffName.trim(),
        assignedStaffContact: staffContact.trim(),
        jobStatus: jobStatusInput === "NOT_STARTED" ? "ASSIGNED" : jobStatusInput,
        visitNotes: visitNotesInput.trim(),
      });
      message.success(`Assigned ${staffName.trim()}`);
      await openJobPanel(selectedJobDetail.referenceCode);
      await load();
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Could not assign staff.");
    }
  };

  const handleSaveWorkOrder = async () => {
    if (!selectedJobDetail) return;
    try {
      await adminUpdateWorkOrder(selectedJobDetail.referenceCode, {
        jobStatus: jobStatusInput,
        visitNotes: visitNotesInput.trim(),
        checklist: checklistItems,
        completionEvidence: evidenceItems,
        completionSummary: completionSummaryInput.trim(),
      });
      message.success("Work order updated.");
      await openJobPanel(selectedJobDetail.referenceCode);
      await load();
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Could not save work order.");
    }
  };

  const handleAddDeliveryEvent = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedJobDetail || !deliverySummary.trim()) return;
    try {
      await adminCreateDeliveryEvent(selectedJobDetail.referenceCode, {
        eventStatus: deliveryStatus,
        summary: deliverySummary.trim(),
        locationNote: deliveryLocation.trim(),
      });
      setDeliverySummary("");
      setDeliveryLocation("");
      message.success("Delivery update recorded.");
      await openJobPanel(selectedJobDetail.referenceCode);
      await load();
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Could not record delivery update.");
    }
  };

  const handleCreateSlot = async (e: FormEvent) => {
    e.preventDefault();
    if (!slotDate.trim()) return;
    try {
      await adminCreateAppointmentSlot({
        slotDate: slotDate.trim(),
        timeWindow: slotWindow,
        serviceCategory: slotCategory,
        capacity: Number(slotCapacity) || 1,
        assignedStaffName: slotStaff.trim(),
      });
      setSlotDate("");
      setSlotStaff("");
      message.success("Visit slot published.");
      await load();
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Could not publish slot.");
    }
  };

  const handleToggleSlot = async (slotId: number, nextActive: boolean) => {
    try {
      await adminUpdateAppointmentSlot(slotId, { isActive: nextActive });
      message.success(nextActive ? "Slot re-opened." : "Slot paused.");
      await load();
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Could not update slot.");
    }
  };

  const handleVerifyReceipt = async (paymentId: number, decision: "VERIFIED" | "REJECTED") => {
    try {
      await adminVerifyServicePaymentReceipt(paymentId, decision);
      message.success(`Receipt marked ${decision.toLowerCase()}.`);
      await load();
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Could not update receipt status.");
    }
  };

  const handleClaimStatus = async (claimId: number, status: ServiceClaimStatus) => {
    try {
      await adminUpdateServiceClaim(claimId, status, `Marked ${status} by staff.`);
      message.success("Claim updated.");
      await load();
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Could not update claim.");
    }
  };

  const handleCreateCompany = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await adminCreateCompany({
        companyName: companyName.trim(),
        primaryContactName: contactName.trim(),
        primaryContactEmail: contactEmail.trim(),
      });
      setCompanyName("");
      setContactName("");
      setContactEmail("");
      message.success("Company account added.");
      await load();
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Could not create company.");
    }
  };

  const handleAddMember = async (e: FormEvent) => {
    e.preventDefault();
    if (!memberCompanyId) return;
    try {
      await adminAddCompanyMember(memberCompanyId, {
        name: memberName.trim(),
        email: memberEmail.trim(),
      });
      setMemberName("");
      setMemberEmail("");
      setMemberCompanyId(null);
      message.success("Member added to company.");
      await load();
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Could not add member.");
    }
  };

  return (
    <AdminPortalShell
      sectionTitle="Service Centre"
      stats={[
        { label: "Total Requests", value: overview?.counts.totalRequests ?? 0, tone: "navy" },
        { label: "Open Requests", value: overview?.counts.openRequests ?? 0 },
        { label: "Receipts to Verify", value: overview?.counts.pendingReceipts ?? 0, tone: overview?.counts.pendingReceipts ? "red" : "green" },
        { label: "Open Claims", value: overview?.counts.openClaims ?? 0 },
        { label: "Companies", value: overview?.counts.companies ?? 0 },
      ]}
      actions={[
        {
          label: "Refresh",
          icon: <FiRefreshCw />,
          loading,
          onClick: () => void load(),
        },
      ]}
    >
      <div className="space-y-5">
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["requests", "Requests & Jobs"],
              ["forms", "Form Builder"],
              ["messages", "Messages & Email"],
              ["cards", "Card Designer & Emails"],
              ["availability", "Visit Slots"],
              ["payments", "Payments & Receipts"],
              ["claims", "Claims"],
              ["companies", "Companies"],
              ["audit", "Audit Events"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveTab(key)}
              className={`px-4 py-2 rounded-xl text-xs font-bold border cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                activeTab === key
                  ? "bg-[#0e4b5d] text-white border-[#0e4b5d]"
                  : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {activeTab === "forms" && <AdminFormBuilder />}
        {activeTab === "messages" && <AdminMessagingConsole />}
        {activeTab === "cards" && <AdminCardDesigner />}

        {activeTab === "requests" && (
          <div className="space-y-4">
            {estimateTargetRef && (
              <form
                onSubmit={handleCreateEstimate}
                className="bg-amber-50 border border-amber-200 rounded-2xl p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-900 m-0">
                    Issue versioned price for {estimateTargetRef}
                  </h3>
                  <div className="flex items-center gap-3">
                    <select
                      aria-label="Price kind"
                      value={estimatePriceKind}
                      onChange={(e) => setEstimatePriceKind(e.target.value as EstimatePriceKind)}
                      className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-xs font-semibold"
                    >
                      <option value="ESTIMATE">Estimate</option>
                      <option value="FINAL_PRICE">Final price</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => setEstimateTargetRef(null)}
                      className="text-xs font-semibold text-slate-600 cursor-pointer border-0 bg-transparent"
                    >
                      Cancel
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  {estimateLines.map((line, idx) => (
                    <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                      <select
                        value={line.chargeCategory}
                        onChange={(e) =>
                          setEstimateLines((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? { ...item, chargeCategory: e.target.value as EstimateChargeCategory }
                                : item
                            )
                          )
                        }
                        className="sm:col-span-2 px-2.5 py-2 rounded-lg border border-slate-200 bg-white text-xs"
                      >
                        {ESTIMATE_CHARGE_CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>{formatChargeCategoryLabel(cat)}</option>
                        ))}
                      </select>
                      <input
                        type="text"
                        required
                        value={line.label}
                        onChange={(e) =>
                          setEstimateLines((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, label: e.target.value } : item))
                          )
                        }
                        placeholder="Approved line description"
                        className="sm:col-span-5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs"
                      />
                      <input
                        type="number"
                        min="0.1"
                        step="any"
                        required
                        value={line.quantity}
                        onChange={(e) =>
                          setEstimateLines((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, quantity: e.target.value } : item))
                          )
                        }
                        placeholder="Qty"
                        className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs"
                      />
                      <input
                        type="number"
                        min="0"
                        step="any"
                        required
                        value={line.unitPrice}
                        onChange={(e) =>
                          setEstimateLines((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, unitPrice: e.target.value } : item))
                          )
                        }
                        placeholder="Approved unit price"
                        className="sm:col-span-3 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs"
                      />
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      setEstimateLines((prev) => [
                        ...prev,
                        { chargeCategory: "MATERIALS", label: "", quantity: "1", unitPrice: "" },
                      ])
                    }
                    className="text-xs font-bold text-[#0e4b5d] hover:underline border-0 bg-transparent cursor-pointer"
                  >
                    + Add charge line
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="number"
                    min="0"
                    max="50"
                    value={estimateTaxRate}
                    onChange={(e) => setEstimateTaxRate(e.target.value)}
                    placeholder="Tax % (e.g. 0)"
                    className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs"
                  />
                  <input
                    type="number"
                    min="0"
                    value={estimateDeposit}
                    onChange={(e) => setEstimateDeposit(e.target.value)}
                    placeholder="Deposit amount (LKR)"
                    className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs"
                  />
                  <input
                    type="date"
                    value={estimateValidUntil}
                    onChange={(e) => setEstimateValidUntil(e.target.value)}
                    placeholder="Valid until"
                    className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs"
                  />
                </div>
                <input
                  type="text"
                  value={estimateExclusions}
                  onChange={(e) => setEstimateExclusions(e.target.value)}
                  placeholder="Exclusions (e.g. wall reinforcement, lift booking fees)"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs"
                />
                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={estimatePoRequired}
                      onChange={(e) => setEstimatePoRequired(e.target.checked)}
                    />
                    <span>Corporate PO required</span>
                  </label>
                  <input
                    type="text"
                    value={estimatePoRule}
                    onChange={(e) => setEstimatePoRule(e.target.value)}
                    placeholder="Corporate PO rule (optional)"
                    className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                  />
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={estimateNotes}
                    onChange={(e) => setEstimateNotes(e.target.value)}
                    placeholder="Optional notes for the customer"
                    className="flex-1 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg bg-[#0e4b5d] text-white text-xs font-bold cursor-pointer"
                  >
                    Send version
                  </button>
                </div>
              </form>
            )}

            {/* Work Order Triage / Assignment / Checklist / Evidence / Delivery Event Panel */}
            {(loadingJobDetail || selectedJobDetail) && (
              <div className="bg-white border border-[#0e4b5d]/30 rounded-2xl p-5 space-y-5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 m-0">
                      {loadingJobDetail
                        ? "Loading job..."
                        : `Manage job: ${selectedJobDetail?.referenceCode} — ${selectedJobDetail?.serviceTitle}`}
                    </h3>
                    {selectedJobDetail?.workOrder?.onSiteContactName && (
                      <p className="text-xs text-slate-500 m-0 mt-0.5">
                        On-site contact: {selectedJobDetail.workOrder.onSiteContactName}{" "}
                        {selectedJobDetail.workOrder.onSiteContactPhone
                          ? `(${selectedJobDetail.workOrder.onSiteContactPhone})`
                          : ""}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedJobDetail(null)}
                    className="text-xs font-semibold text-slate-600 cursor-pointer border-0 bg-transparent"
                  >
                    Close
                  </button>
                </div>

                {selectedJobDetail && (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
                    {/* Assignment & Job Status */}
                    <form onSubmit={handleAssignStaff} className="space-y-2.5 p-4 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="font-bold text-slate-800">Staff assignment &amp; job completion</div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          required
                          value={staffName}
                          onChange={(e) => setStaffName(e.target.value)}
                          placeholder="Assigned staff / lead name"
                          className="px-3 py-2 rounded-lg border border-slate-200 bg-white"
                        />
                        <input
                          type="text"
                          value={staffContact}
                          onChange={(e) => setStaffContact(e.target.value)}
                          placeholder="Phone or email"
                          className="px-3 py-2 rounded-lg border border-slate-200 bg-white"
                        />
                      </div>
                      <select
                        value={jobStatusInput}
                        onChange={(e) => setJobStatusInput(e.target.value as JobCompletionStatus)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                      >
                        {JOB_COMPLETION_STATUSES.map((st) => (
                          <option key={st} value={st}>{formatJobStatusLabel(st)}</option>
                        ))}
                      </select>
                      <button
                        type="submit"
                        className="px-3.5 py-2 rounded-lg bg-[#0e4b5d] text-white font-bold cursor-pointer"
                      >
                        Save assignment
                      </button>
                    </form>

                    {/* Delivery Event Recorder */}
                    <form onSubmit={handleAddDeliveryEvent} className="space-y-2.5 p-4 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="font-bold text-slate-800">Record delivery / fulfillment update</div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <select
                          value={deliveryStatus}
                          onChange={(e) => setDeliveryStatus(e.target.value as DeliveryEventStatus)}
                          className="px-3 py-2 rounded-lg border border-slate-200 bg-white"
                        >
                          {DELIVERY_EVENT_STATUSES.map((st) => (
                            <option key={st} value={st}>{formatDeliveryEventLabel(st)}</option>
                          ))}
                        </select>
                        <input
                          type="text"
                          value={deliveryLocation}
                          onChange={(e) => setDeliveryLocation(e.target.value)}
                          placeholder="Location note (optional)"
                          className="px-3 py-2 rounded-lg border border-slate-200 bg-white"
                        />
                      </div>
                      <input
                        type="text"
                        required
                        value={deliverySummary}
                        onChange={(e) => setDeliverySummary(e.target.value)}
                        placeholder="Factual update (e.g. Left workshop with crew)"
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                      />
                      <button
                        type="submit"
                        className="px-3.5 py-2 rounded-lg bg-[#00A88F] text-white font-bold cursor-pointer"
                      >
                        Record update
                      </button>
                    </form>

                    {/* Visit Notes, Service Checklist & Completion Evidence */}
                    <div className="lg:col-span-2 p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                      <div className="font-bold text-slate-800">Visit notes, service checklist &amp; completion evidence</div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <textarea
                          rows={2}
                          value={visitNotesInput}
                          onChange={(e) => setVisitNotesInput(e.target.value)}
                          placeholder="Visit or access notes"
                          className="px-3 py-2 rounded-lg border border-slate-200 bg-white"
                        />
                        <textarea
                          rows={2}
                          value={completionSummaryInput}
                          onChange={(e) => setCompletionSummaryInput(e.target.value)}
                          placeholder="Completion summary (only once work is completed)"
                          className="px-3 py-2 rounded-lg border border-slate-200 bg-white"
                        />
                      </div>

                      <div className="space-y-2">
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={newChecklistLabel}
                            onChange={(e) => setNewChecklistLabel(e.target.value)}
                            placeholder="Add checklist item (e.g. Leveling checked)"
                            className="flex-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              if (!newChecklistLabel.trim()) return;
                              setChecklistItems((prev) => [
                                ...prev,
                                {
                                  id: `chk-${Date.now()}`,
                                  label: newChecklistLabel.trim(),
                                  done: false,
                                  note: "",
                                  updatedAt: new Date().toISOString(),
                                },
                              ]);
                              setNewChecklistLabel("");
                            }}
                            className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white font-semibold cursor-pointer"
                          >
                            Add item
                          </button>
                        </div>
                        {checklistItems.map((item) => (
                          <label key={item.id} className="flex items-center gap-2 text-slate-700 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={item.done}
                              onChange={(e) =>
                                setChecklistItems((prev) =>
                                  prev.map((c) =>
                                    c.id === item.id
                                      ? { ...c, done: e.target.checked, updatedAt: new Date().toISOString() }
                                      : c
                                  )
                                )
                              }
                            />
                            <span className={item.done ? "line-through text-slate-400" : ""}>{item.label}</span>
                          </label>
                        ))}
                      </div>

                      <div className="space-y-2 pt-2 border-t border-slate-200">
                        <div className="flex flex-wrap gap-2">
                          <input
                            type="text"
                            value={newEvidenceName}
                            onChange={(e) => setNewEvidenceName(e.target.value)}
                            placeholder="Evidence file name (metadata)"
                            className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white"
                          />
                          <input
                            type="text"
                            value={newEvidenceNote}
                            onChange={(e) => setNewEvidenceNote(e.target.value)}
                            placeholder="Short description"
                            className="flex-1 min-w-[160px] px-3 py-1.5 rounded-lg border border-slate-200 bg-white"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              if (!newEvidenceName.trim()) return;
                              setEvidenceItems((prev) => [
                                ...prev,
                                {
                                  id: `ev-${Date.now()}`,
                                  fileName: newEvidenceName.trim(),
                                  mimeType: "image/jpeg",
                                  sizeBytes: 1024,
                                  note: newEvidenceNote.trim(),
                                  storageAvailable: Boolean(overview?.privateStorageStatus?.configured),
                                  recordedAt: new Date().toISOString(),
                                },
                              ]);
                              setNewEvidenceName("");
                              setNewEvidenceNote("");
                            }}
                            className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white font-semibold cursor-pointer"
                          >
                            Log evidence
                          </button>
                        </div>
                        {!overview?.privateStorageStatus?.configured && (
                          <div className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2">
                            {overview?.privateStorageStatus?.message}
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => void handleSaveWorkOrder()}
                        className="px-4 py-2 rounded-lg bg-[#0e4b5d] text-white font-bold cursor-pointer"
                      >
                        Save notes &amp; checklist
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="p-3 font-bold">Reference</th>
                    <th className="p-3 font-bold">Service</th>
                    <th className="p-3 font-bold">Contact</th>
                    <th className="p-3 font-bold">Request</th>
                    <th className="p-3 font-bold">Booking</th>
                    <th className="p-3 font-bold">Payment</th>
                    <th className="p-3 font-bold">Job</th>
                    <th className="p-3 font-bold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(overview?.requests || []).length === 0 ? (
                    <tr>
                      <td colSpan={8} className="p-6 text-center text-slate-500">
                        No service requests yet.
                      </td>
                    </tr>
                  ) : (
                    overview?.requests.map((r) => (
                      <tr key={r.id}>
                        <td className="p-3 font-mono font-bold text-[#0e4b5d] whitespace-nowrap">
                          {r.referenceCode}
                        </td>
                        <td className="p-3 font-semibold text-slate-900">
                          {r.serviceTitle}
                          {r.assignedStaffName && (
                            <div className="text-[11px] text-slate-500 font-normal">
                              Lead: {r.assignedStaffName}
                            </div>
                          )}
                        </td>
                        <td className="p-3 text-slate-600">
                          <div>{r.contactName || "Guest"}</div>
                          <div className="text-[11px] text-slate-400">{r.contactEmail}</div>
                        </td>
                        <td className="p-3">
                          <RequestStatusBadge status={r.status} />
                        </td>
                        <td className="p-3">
                          <BookingStatusBadge status={r.bookingConfirmationStatus} />
                        </td>
                        <td className="p-3">
                          <PaymentReceiptBadge status={r.paymentReceiptStatus} />
                        </td>
                        <td className="p-3">
                          <JobStatusBadge status={r.jobStatus || "NOT_STARTED"} />
                        </td>
                        <td className="p-3 space-y-1.5 min-w-[180px]">
                          <select
                            aria-label={`Change status for ${r.referenceCode}`}
                            value={r.status}
                            onChange={(e) =>
                              void handleStatusChange(r.referenceCode, e.target.value as ServiceRequestStatus)
                            }
                            className="w-full px-2 py-1 rounded border border-slate-200 text-[11px] bg-white"
                          >
                            {SERVICE_REQUEST_STATUSES.map((s) => (
                              <option key={s} value={s}>{s}</option>
                            ))}
                          </select>
                          <div className="grid grid-cols-2 gap-1">
                            <button
                              type="button"
                              onClick={() => setEstimateTargetRef(r.referenceCode)}
                              className="px-2 py-1 rounded bg-slate-900 text-white text-[11px] font-semibold cursor-pointer"
                            >
                              Estimate
                            </button>
                            <button
                              type="button"
                              onClick={() => void openJobPanel(r.referenceCode)}
                              className="px-2 py-1 rounded bg-[#0e4b5d] text-white text-[11px] font-semibold cursor-pointer"
                            >
                              Manage job
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === "availability" && (
          <div className="space-y-4">
            <form
              onSubmit={handleCreateSlot}
              className="bg-white rounded-2xl border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-6 gap-3 items-end"
            >
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-600 block">Date</label>
                <input
                  type="date"
                  required
                  value={slotDate}
                  onChange={(e) => setSlotDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-600 block">Time window</label>
                <select
                  value={slotWindow}
                  onChange={(e) => setSlotWindow(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs bg-white"
                >
                  {TIME_WINDOWS.map((w) => (
                    <option key={w} value={w}>{w}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-600 block">Category</label>
                <select
                  value={slotCategory}
                  onChange={(e) => setSlotCategory(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs bg-white"
                >
                  <option value="ALL">All services</option>
                  {SERVICE_CATEGORY_CODES.map((c) => (
                    <option key={c} value={c}>{c.replace(/_/g, " ")}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-600 block">Capacity</label>
                <input
                  type="number"
                  min="1"
                  max="20"
                  value={slotCapacity}
                  onChange={(e) => setSlotCapacity(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-600 block">Staff (optional)</label>
                <input
                  type="text"
                  value={slotStaff}
                  onChange={(e) => setSlotStaff(e.target.value)}
                  placeholder="Assigned contact"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#0e4b5d] text-white text-xs font-bold cursor-pointer"
              >
                Publish slot
              </button>
            </form>

            <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="p-3 font-bold">Date</th>
                    <th className="p-3 font-bold">Window</th>
                    <th className="p-3 font-bold">Category</th>
                    <th className="p-3 font-bold">Staff</th>
                    <th className="p-3 font-bold">Capacity</th>
                    <th className="p-3 font-bold">Status</th>
                    <th className="p-3 font-bold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(overview?.appointmentSlots || []).length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-6 text-center text-slate-500">
                        No visit slots published yet. Publish real dates above so customers can choose them.
                      </td>
                    </tr>
                  ) : (
                    overview?.appointmentSlots?.map((slot) => (
                      <tr key={slot.id}>
                        <td className="p-3 font-semibold">{slot.slotDate}</td>
                        <td className="p-3">{slot.timeWindow}</td>
                        <td className="p-3">{slot.serviceCategory}</td>
                        <td className="p-3">{slot.assignedStaffName || "Unassigned"}</td>
                        <td className="p-3 tabular-nums">{slot.bookedCount} / {slot.capacity}</td>
                        <td className="p-3">{slot.isActive ? "Open" : "Paused"}</td>
                        <td className="p-3">
                          <button
                            type="button"
                            onClick={() => void handleToggleSlot(slot.id, !slot.isActive)}
                            className="px-2.5 py-1 rounded border border-slate-200 bg-slate-50 text-[11px] font-semibold cursor-pointer"
                          >
                            {slot.isActive ? "Pause" : "Re-open"}
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === "payments" && (
          <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="p-3 font-bold">Payment Ref</th>
                  <th className="p-3 font-bold">Method</th>
                  <th className="p-3 font-bold">Amount</th>
                  <th className="p-3 font-bold">Status</th>
                  <th className="p-3 font-bold">Receipt</th>
                  <th className="p-3 font-bold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(overview?.payments || []).length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-6 text-center text-slate-500">
                      No payment records yet.
                    </td>
                  </tr>
                ) : (
                  overview?.payments.map((p) => (
                    <tr key={p.id}>
                      <td className="p-3 font-mono font-bold text-[#0e4b5d]">{p.paymentRef}</td>
                      <td className="p-3">{p.method}</td>
                      <td className="p-3 font-bold tabular-nums">{formatServicePrice(p.amount, p.currency)}</td>
                      <td className="p-3">{p.paymentStatus}</td>
                      <td className="p-3">{p.receiptStatus}</td>
                      <td className="p-3 flex gap-2">
                        <button
                          type="button"
                          onClick={() => void handleVerifyReceipt(p.id, "VERIFIED")}
                          className="px-2.5 py-1 rounded bg-emerald-600 text-white text-[11px] font-bold cursor-pointer"
                        >
                          Verify
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleVerifyReceipt(p.id, "REJECTED")}
                          className="px-2.5 py-1 rounded bg-rose-600 text-white text-[11px] font-bold cursor-pointer"
                        >
                          Reject
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === "claims" && (
          <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="p-3 font-bold">Ref</th>
                  <th className="p-3 font-bold">Type</th>
                  <th className="p-3 font-bold">Subject</th>
                  <th className="p-3 font-bold">Status</th>
                  <th className="p-3 font-bold">Update</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(overview?.claims || []).length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-6 text-center text-slate-500">
                      No claims submitted yet.
                    </td>
                  </tr>
                ) : (
                  overview?.claims.map((c) => (
                    <tr key={c.id}>
                      <td className="p-3 font-mono font-bold text-[#0e4b5d]">{c.claimRef}</td>
                      <td className="p-3">{c.claimType}</td>
                      <td className="p-3">
                        <div className="font-semibold text-slate-900">{c.subject}</div>
                        <div className="text-slate-500">{c.description}</div>
                      </td>
                      <td className="p-3 font-semibold">{c.status}</td>
                      <td className="p-3">
                        <select
                          value={c.status}
                          onChange={(e) => void handleClaimStatus(c.id, e.target.value as ServiceClaimStatus)}
                          className="px-2 py-1 rounded border border-slate-200 text-[11px] bg-white"
                        >
                          <option value="OPEN">OPEN</option>
                          <option value="IN_REVIEW">IN_REVIEW</option>
                          <option value="RESOLVED">RESOLVED</option>
                          <option value="CLOSED">CLOSED</option>
                        </select>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === "companies" && (
          <div className="space-y-4">
            <form
              onSubmit={handleCreateCompany}
              className="bg-white rounded-2xl border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-4 gap-3"
            >
              <input
                type="text"
                required
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="Company name"
                className="px-3 py-2 rounded-lg border border-slate-200 text-xs"
              />
              <input
                type="text"
                required
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                placeholder="Primary contact name"
                className="px-3 py-2 rounded-lg border border-slate-200 text-xs"
              />
              <input
                type="email"
                required
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                placeholder="Primary contact email"
                className="px-3 py-2 rounded-lg border border-slate-200 text-xs"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#0e4b5d] text-white text-xs font-bold cursor-pointer"
              >
                Add company
              </button>
            </form>

            {memberCompanyId && (
              <form
                onSubmit={handleAddMember}
                className="bg-teal-50 rounded-2xl border border-teal-200 p-4 flex flex-wrap gap-3 items-center"
              >
                <span className="text-xs font-bold text-teal-900">
                  Add member to company #{memberCompanyId}
                </span>
                <input
                  type="text"
                  required
                  value={memberName}
                  onChange={(e) => setMemberName(e.target.value)}
                  placeholder="Member name"
                  className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs"
                />
                <input
                  type="email"
                  required
                  value={memberEmail}
                  onChange={(e) => setMemberEmail(e.target.value)}
                  placeholder="Member email"
                  className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs"
                />
                <button
                  type="submit"
                  className="px-3 py-2 rounded-lg bg-[#00A88F] text-white text-xs font-bold cursor-pointer"
                >
                  Save member
                </button>
                <button
                  type="button"
                  onClick={() => setMemberCompanyId(null)}
                  className="text-xs text-slate-600 cursor-pointer border-0 bg-transparent"
                >
                  Cancel
                </button>
              </form>
            )}

            <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="p-3 font-bold">Code</th>
                    <th className="p-3 font-bold">Company</th>
                    <th className="p-3 font-bold">Primary Contact</th>
                    <th className="p-3 font-bold">Status</th>
                    <th className="p-3 font-bold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(overview?.companies || []).map((c) => (
                    <tr key={c.id}>
                      <td className="p-3 font-mono font-bold text-[#0e4b5d]">{c.accountCode}</td>
                      <td className="p-3 font-semibold text-slate-900">{c.companyName}</td>
                      <td className="p-3 text-slate-600">{c.primaryContactName} ({c.primaryContactEmail})</td>
                      <td className="p-3">{c.status}</td>
                      <td className="p-3">
                        <button
                          type="button"
                          onClick={() => setMemberCompanyId(c.id)}
                          className="px-2.5 py-1 rounded border border-slate-200 bg-slate-50 text-[11px] font-semibold cursor-pointer"
                        >
                          Add member
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === "audit" && (
          <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
            {(overview?.auditEvents || []).length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">No audit events recorded yet.</div>
            ) : (
              overview?.auditEvents.map((ev) => (
                <div key={ev.id} className="p-3.5 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <span className="font-mono font-bold text-[#0e4b5d] mr-2">{ev.action}</span>
                    <span className="text-slate-800">{ev.summary}</span>
                  </div>
                  <div className="text-slate-400 whitespace-nowrap">
                    {ev.actorRole} · {new Date(ev.createdAt).toLocaleString()}
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </AdminPortalShell>
  );
}
