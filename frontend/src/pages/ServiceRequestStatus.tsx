import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { App as AntdApp } from "antd";
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  CheckSquare,
  ClipboardList,
  CreditCard,
  FileText,
  KeyRound,
  MessageSquareWarning,
  Search,
  Truck,
  UserCheck,
} from "lucide-react";
import PageMetadata from "../components/PageMetadata";
import GoogleWorkspaceSyncPanel from "../components/services/GoogleWorkspaceSyncPanel";
import {
  BookingStatusBadge,
  JobStatusBadge,
  PaymentReceiptBadge,
  RequestStatusBadge,
} from "../components/services/ServiceStatusBadge";
import {
  acceptServiceEstimate,
  cancelServiceBooking,
  createServiceBooking,
  createServiceClaim,
  createServicePaymentIntent,
  fetchRequestMessages,
  fetchServiceAvailability,
  fetchServiceRequestDetail,
  findResumeTokenForRef,
  postRequestMessage,
  rescheduleServiceBooking,
  updateRequestContactsConsent,
} from "../lib/serviceCentreApi";
import type { ServiceRequestMessageRecord } from "../../../shared/formEngine/builderSchema";
import {
  CLAIM_TYPES,
  TIME_WINDOWS,
  formatChargeCategoryLabel,
  formatDeliveryEventLabel,
  formatEstimatePriceKindLabel,
  formatServicePrice,
  getNextActionForRequest,
  type ServiceAppointmentSlotRecord,
  type ServiceClaimType,
  type ServicePaymentMethod,
  type ServiceRequestDetail,
} from "../../../shared/serviceCentreHelpers";

export default function ServiceRequestStatus() {
  const { id } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { message } = AntdApp.useApp();
  const navState = (location.state || {}) as { justSubmitted?: boolean; resumeToken?: string };

  const [lookupRef, setLookupRef] = useState(id || "");
  const [resumeTokenInput, setResumeTokenInput] = useState(
    navState.resumeToken || (id ? findResumeTokenForRef(id) || "" : "")
  );

  const [detail, setDetail] = useState<ServiceRequestDetail | null>(null);
  const [loading, setLoading] = useState(Boolean(id));
  const [errorMsg, setErrorMsg] = useState("");
  const [busyAction, setBusyAction] = useState("");

  // Booking form state
  const [bookingDate, setBookingDate] = useState(
    new Date(Date.now() + 86400_000 * 2).toISOString().slice(0, 10)
  );
  const [bookingWindow, setBookingWindow] = useState<string>(TIME_WINDOWS[0]);
  const [bookingAddress, setBookingAddress] = useState("");
  const [cancelReason, setCancelReason] = useState("");
  const [cancellingBookingId, setCancellingBookingId] = useState<number | null>(null);

  // Payment intent form state
  const [paymentMethod, setPaymentMethod] = useState<ServicePaymentMethod>("BANK_TRANSFER");
  const [receiptFileName, setReceiptFileName] = useState("");

  // Availability slots (only real staff-published slots)
  const [availableSlots, setAvailableSlots] = useState<ServiceAppointmentSlotRecord[]>([]);
  const [availabilityMessage, setAvailabilityMessage] = useState<string | null>(null);

  // Claim form state
  const [claimType, setClaimType] = useState<ServiceClaimType>("ISSUE");
  const [claimSubject, setClaimSubject] = useState("");
  const [claimDescription, setClaimDescription] = useState("");

  // Customer-visible message thread state (internal staff notes are strictly excluded server-side)
  const [threadMessages, setThreadMessages] = useState<ServiceRequestMessageRecord[]>([]);
  const [replyText, setReplyText] = useState("");

  // Separate on-site contact & consent editor
  const [onSiteName, setOnSiteName] = useState("");
  const [onSitePhone, setOnSitePhone] = useState("");
  const [onSiteRelation, setOnSiteRelation] = useState("");
  const [corporatePo, setCorporatePo] = useState("");
  const [consentGiven, setConsentGiven] = useState(false);
  const [shareOnSiteWithCrew, setShareOnSiteWithCrew] = useState(false);
  const [prefEmail, setPrefEmail] = useState(true);
  const [prefPhone, setPrefPhone] = useState(false);
  const [prefSms, setPrefSms] = useState(false);
  const [prefWhatsapp, setPrefWhatsapp] = useState(false);

  const loadRequest = useCallback(
    async (targetId: string, tokenOverride?: string) => {
      if (!targetId.trim()) return;
      setLoading(true);
      setErrorMsg("");
      try {
        const token = tokenOverride ?? (resumeTokenInput || findResumeTokenForRef(targetId));
        const res = await fetchServiceRequestDetail(targetId.trim(), token || undefined);
        setDetail(res);
        fetchRequestMessages(targetId.trim(), token || undefined)
          .then((msgs) => setThreadMessages(msgs || []))
          .catch(() => {});
        if (res?.location) setBookingAddress((prev) => prev || res.location);
        if (res?.workOrder) {
          setOnSiteName(res.workOrder.onSiteContactName || "");
          setOnSitePhone(res.workOrder.onSiteContactPhone || "");
          setOnSiteRelation(res.workOrder.onSiteContactRelation || "");
          setCorporatePo(res.workOrder.corporatePoNumber || "");
          setConsentGiven(Boolean(res.workOrder.contactConsent?.consentGiven));
          setShareOnSiteWithCrew(Boolean(res.workOrder.contactConsent?.shareOnSiteContactWithCrew));
          setPrefEmail(res.workOrder.contactPreferences?.email ?? true);
          setPrefPhone(Boolean(res.workOrder.contactPreferences?.phone));
          setPrefSms(Boolean(res.workOrder.contactPreferences?.sms));
          setPrefWhatsapp(Boolean(res.workOrder.contactPreferences?.whatsapp));
        }
        if (res?.service) {
          fetchServiceAvailability({ category: res.service.category })
            .then((avail) => {
              setAvailableSlots(avail.slots);
              setAvailabilityMessage(avail.message);
            })
            .catch(() => {
              // ignore non-critical availability read error
            });
        }
      } catch (err) {
        setDetail(null);
        setErrorMsg(
          err instanceof Error
            ? err.message
            : "We could not find or open this request. Check the reference and resume code."
        );
      } finally {
        setLoading(false);
      }
    },
    [resumeTokenInput]
  );

  useEffect(() => {
    if (id) {
      setLookupRef(id);
      const token = navState.resumeToken || findResumeTokenForRef(id) || "";
      if (token) setResumeTokenInput(token);
      void loadRequest(id, token);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const activeToken = resumeTokenInput || (detail ? findResumeTokenForRef(detail.referenceCode) : undefined);

  const handleLookupSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = lookupRef.trim().toUpperCase();
    if (!cleaned) return;
    if (cleaned !== (id || "").toUpperCase()) {
      navigate(`/services/status/${encodeURIComponent(cleaned)}`, {
        state: { resumeToken: resumeTokenInput.trim() || undefined },
      });
    } else {
      void loadRequest(cleaned, resumeTokenInput.trim() || undefined);
    }
  };

  const handleAcceptEstimate = async (estimateId: number) => {
    if (!detail) return;
    setBusyAction(`est-${estimateId}`);
    try {
      await acceptServiceEstimate(estimateId, activeToken);
      message.success("Estimate accepted!");
      await loadRequest(detail.referenceCode, activeToken);
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Could not accept estimate.");
    } finally {
      setBusyAction("");
    }
  };

  const handleCreateBooking = async (e: FormEvent) => {
    e.preventDefault();
    if (!detail) return;
    setBusyAction("booking");
    try {
      const idempKey = `bk-${detail.id}-${bookingDate}-${bookingWindow.replace(/\s+/g, "")}`;
      await createServiceBooking(
        {
          requestId: detail.id,
          preferredDate: bookingDate,
          timeWindow: bookingWindow,
          serviceAddress: bookingAddress.trim() || detail.location,
        },
        activeToken,
        idempKey
      );
      message.success("Visit slot requested (awaiting team confirmation).");
      await loadRequest(detail.referenceCode, activeToken);
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Could not book this slot.");
    } finally {
      setBusyAction("");
    }
  };

  const handleReschedule = async (bookingId: number) => {
    if (!detail) return;
    setBusyAction(`resched-${bookingId}`);
    try {
      await rescheduleServiceBooking(
        bookingId,
        { preferredDate: bookingDate, timeWindow: bookingWindow },
        activeToken
      );
      message.success("New date requested.");
      await loadRequest(detail.referenceCode, activeToken);
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Could not reschedule booking.");
    } finally {
      setBusyAction("");
    }
  };

  const handleCancelBooking = async (bookingId: number) => {
    if (!detail || !cancelReason.trim()) {
      message.warning("Please enter a short reason to cancel.");
      return;
    }
    setBusyAction(`cancel-${bookingId}`);
    try {
      await cancelServiceBooking(bookingId, cancelReason.trim(), activeToken);
      setCancellingBookingId(null);
      setCancelReason("");
      message.success("Booking cancelled.");
      await loadRequest(detail.referenceCode, activeToken);
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Could not cancel booking.");
    } finally {
      setBusyAction("");
    }
  };

  const handleStartPayment = async (e: FormEvent) => {
    e.preventDefault();
    if (!detail) return;
    setBusyAction("payment");
    try {
      const hasReceipt = Boolean(receiptFileName.trim());
      const activeEst =
        detail.estimates.find((item) => item.status === "ACCEPTED") ||
        detail.estimates.find((item) => item.status === "SENT");
      const idempKey = `pay-${detail.id}-${activeEst?.id || 0}-${paymentMethod}-${hasReceipt ? "rcpt" : "int"}`;
      await createServicePaymentIntent(
        {
          requestId: detail.id,
          estimateVersionId: activeEst?.id ?? null,
          method: paymentMethod,
          receiptFileName: hasReceipt ? receiptFileName.trim() : undefined,
          receiptMimeType: hasReceipt ? "application/pdf" : undefined,
          receiptSizeBytes: hasReceipt ? 24576 : undefined,
          markReceiptSubmitted: hasReceipt,
        },
        activeToken,
        idempKey
      );
      setReceiptFileName("");
      message.success(hasReceipt ? "Payment receipt recorded for review." : "Payment intent created.");
      await loadRequest(detail.referenceCode, activeToken);
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Could not start payment.");
    } finally {
      setBusyAction("");
    }
  };

  const handleSaveContactsConsent = async (e: FormEvent) => {
    e.preventDefault();
    if (!detail) return;
    setBusyAction("contacts");
    try {
      await updateRequestContactsConsent(
        detail.id,
        {
          onSiteContactName: onSiteName.trim(),
          onSiteContactPhone: onSitePhone.trim(),
          onSiteContactRelation: onSiteRelation.trim(),
          corporatePoNumber: corporatePo.trim(),
          consentGiven,
          shareOnSiteContactWithCrew: shareOnSiteWithCrew,
          contactPreferences: {
            email: prefEmail,
            phone: prefPhone,
            sms: prefSms,
            whatsapp: prefWhatsapp,
          },
        },
        activeToken
      );
      message.success("Contact and consent preferences saved.");
      await loadRequest(detail.referenceCode, activeToken);
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Could not save contact details.");
    } finally {
      setBusyAction("");
    }
  };

  const handleCreateClaim = async (e: FormEvent) => {
    e.preventDefault();
    if (!detail) return;
    setBusyAction("claim");
    try {
      await createServiceClaim(
        {
          requestId: detail.id,
          claimType,
          subject: claimSubject.trim(),
          description: claimDescription.trim(),
        },
        activeToken
      );
      setClaimSubject("");
      setClaimDescription("");
      message.success("Your message has been logged.");
      await loadRequest(detail.referenceCode, activeToken);
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Could not submit claim.");
    } finally {
      setBusyAction("");
    }
  };

  const nextAction = detail ? getNextActionForRequest(detail) : null;
  const activeBooking = detail?.bookings.find((b) => b.confirmationStatus !== "CANCELLED") || null;

  return (
    <div className="min-h-screen bg-[#f8f9fa] text-neutral-950 py-8 sm:py-10">
      <PageMetadata
        title="Service Request Status | Perry Matilda"
        description="Track your service request, estimates, visit booking confirmation, and payment receipt status."
      />

      <div className="max-w-5xl mx-auto px-4 sm:px-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/services"
            className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.12em] text-neutral-700 hover:text-neutral-950 no-underline"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Back to Service Centre</span>
          </Link>
          <Link
            to="/services/my-requests"
            className="text-xs font-bold uppercase tracking-[0.12em] text-neutral-700 hover:text-neutral-950 no-underline"
          >
            My Account Requests
          </Link>
        </div>

        {/* Lookup Bar */}
        <form
          onSubmit={handleLookupSubmit}
          className="bg-white rounded-none border border-neutral-200 p-5 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
          aria-label="Look up a service request"
        >
          <div className="md:col-span-5 space-y-1">
            <label htmlFor="lookup-ref" className="block text-[11px] font-extrabold uppercase tracking-[0.1em] text-neutral-700">
              Reference Code
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input
                id="lookup-ref"
                type="text"
                value={lookupRef}
                onChange={(e) => setLookupRef(e.target.value)}
                placeholder="e.g. SRQ-261228-AB12CD"
                className="w-full pl-9 pr-3 py-2.5 rounded-none border border-neutral-300 text-sm focus:outline-none focus:border-neutral-950"
              />
            </div>
          </div>
          <div className="md:col-span-5 space-y-1">
            <label htmlFor="lookup-token" className="block text-[11px] font-extrabold uppercase tracking-[0.1em] text-neutral-700">
              Resume Code <span className="font-normal text-neutral-400 normal-case">(guests only)</span>
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input
                id="lookup-token"
                type="text"
                value={resumeTokenInput}
                onChange={(e) => setResumeTokenInput(e.target.value)}
                placeholder="Optional if signed in"
                className="w-full pl-9 pr-3 py-2.5 rounded-none border border-neutral-300 text-sm focus:outline-none focus:border-neutral-950"
              />
            </div>
          </div>
          <div className="md:col-span-2">
            <button
              type="submit"
              className="w-full py-2.5 px-4 rounded-none bg-neutral-950 hover:bg-[#0e4b5d] text-white text-xs font-extrabold uppercase tracking-[0.12em] cursor-pointer transition-colors"
            >
              Find
            </button>
          </div>
        </form>

        {navState.justSubmitted && detail && (
          <div
            role="status"
            className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm flex items-start gap-3"
          >
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1">
              <div className="font-bold">
                Request received — reference{" "}
                <span className="font-mono">{detail.referenceCode}</span>
              </div>
              <p className="m-0 text-xs text-emerald-800">
                Save this reference code to return anytime.
                {navState.resumeToken && (
                  <>
                    {" "}
                    Your private guest resume code is{" "}
                    <strong className="font-mono select-all">{navState.resumeToken}</strong>.
                  </>
                )}
              </p>
            </div>
          </div>
        )}

        {loading && (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-600">
            Loading request details...
          </div>
        )}

        {!loading && errorMsg && (
          <div
            role="alert"
            className="bg-rose-50 rounded-2xl border border-rose-200 p-5 text-sm text-rose-800 flex items-center gap-2.5"
          >
            <AlertCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        )}

        {!loading && detail && (
          <div className="space-y-6">
            {/* Summary Card with separate Booking vs Payment status */}
            <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="text-xs font-mono font-bold text-[#0e4b5d]">
                    {detail.referenceCode}
                  </div>
                  <h1 className="text-2xl font-extrabold text-slate-900 m-0">
                    {detail.serviceTitle}
                  </h1>
                  <p className="text-xs text-slate-500 m-0">
                    Last updated {new Date(detail.updatedAt).toLocaleString()}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <RequestStatusBadge status={detail.status} />
                  {detail.status === "DRAFT" && (
                    <Link
                      to={`/services/requests/${encodeURIComponent(detail.referenceCode)}/edit`}
                      className="px-3.5 py-1.5 rounded-xl bg-[#0e4b5d] text-white text-xs font-bold no-underline"
                    >
                      Continue draft
                    </Link>
                  )}
                </div>
              </div>

              {/* 3 strictly separate status cards: Booking, Payment, Job Completion */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                    <Calendar className="w-3.5 h-3.5 text-[#0e4b5d]" aria-hidden="true" />
                    <span>Booking confirmation</span>
                  </div>
                  <div>
                    <BookingStatusBadge status={detail.bookingConfirmationStatus} />
                  </div>
                  <p className="text-xs text-slate-500 m-0">
                    Tracked separately from payment and completion.
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                    <CreditCard className="w-3.5 h-3.5 text-[#0e4b5d]" aria-hidden="true" />
                    <span>Payment / receipt</span>
                  </div>
                  <div>
                    <PaymentReceiptBadge status={detail.paymentReceiptStatus} />
                  </div>
                  <p className="text-xs text-slate-500 m-0">
                    Verified independently by our finance team.
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                    <CheckSquare className="w-3.5 h-3.5 text-[#0e4b5d]" aria-hidden="true" />
                    <span>Job completion</span>
                  </div>
                  <div>
                    <JobStatusBadge status={detail.workOrder?.jobStatus || detail.jobStatus || "NOT_STARTED"} />
                  </div>
                  <p className="text-xs text-slate-500 m-0">
                    {detail.workOrder?.completedAt
                      ? `Completed ${new Date(detail.workOrder.completedAt).toLocaleString()}`
                      : "Updated strictly as work progresses."}
                  </p>
                </div>
              </div>

              {/* Assigned contact — only shown when genuinely assigned */}
              <div className="p-3.5 rounded-xl border border-slate-200 bg-white flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2 text-slate-700">
                  <UserCheck className="w-4 h-4 text-[#0e4b5d]" aria-hidden="true" />
                  <span className="font-bold">Assigned contact:</span>
                  {detail.workOrder?.assignedStaffName ? (
                    <span>
                      {detail.workOrder.assignedStaffName}
                      {detail.workOrder.assignedStaffContact
                        ? ` · ${detail.workOrder.assignedStaffContact}`
                        : ""}
                    </span>
                  ) : (
                    <span className="text-slate-500">Not assigned yet</span>
                  )}
                </div>
                {detail.workOrder?.corporatePoNumber && (
                  <span className="font-mono font-semibold text-[#0e4b5d] bg-slate-50 border border-slate-200 px-2.5 py-0.5 rounded-lg">
                    PO: {detail.workOrder.corporatePoNumber}
                  </span>
                )}
              </div>

              {nextAction && (
                <div className="p-4 rounded-xl bg-cyan-50/70 border border-cyan-100 text-sm text-slate-800">
                  <span className="font-bold text-[#0e4b5d]">Next step: {nextAction.label}.</span>{" "}
                  <span className="text-slate-600">{nextAction.description}</span>
                </div>
              )}
            </section>

            {/* Estimates */}
            <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#0e4b5d]" aria-hidden="true" />
                <h2 className="text-base font-bold text-slate-900 m-0">Estimates</h2>
              </div>

              {detail.estimates.length === 0 ? (
                <p className="text-sm text-slate-500 m-0">
                  No estimate versions issued yet. When our team prepares a quote, it will appear here.
                </p>
              ) : (
                <div className="space-y-4">
                  {detail.estimates.map((est) => (
                    <div
                      key={est.id}
                      className={`p-4 rounded-xl border space-y-3 ${
                        est.status === "SENT"
                          ? "border-amber-300 bg-amber-50/40"
                          : est.status === "ACCEPTED"
                          ? "border-emerald-300 bg-emerald-50/40"
                          : "border-slate-200 bg-slate-50/50"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-slate-900">
                            <span>Version {est.versionNumber}</span>
                            <span
                              className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${
                                est.priceKind === "FINAL_PRICE"
                                  ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                                  : "bg-sky-50 text-sky-800 border-sky-200"
                              }`}
                            >
                              {formatEstimatePriceKindLabel(est.priceKind || "ESTIMATE")}
                            </span>
                            <span className="text-xs font-semibold text-slate-500">
                              ({est.status})
                            </span>
                          </div>
                          {est.validUntil && (
                            <div className="text-xs text-slate-500">Valid until {est.validUntil}</div>
                          )}
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-base font-extrabold text-slate-900 tabular-nums">
                            {formatServicePrice(est.totalAmount, est.currency)}
                          </span>
                          {est.status === "SENT" && (
                            <button
                              type="button"
                              disabled={busyAction === `est-${est.id}`}
                              onClick={() => void handleAcceptEstimate(est.id)}
                              className="px-4 py-2 rounded-xl bg-[#00A88F] hover:bg-[#008f7a] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                            >
                              {busyAction === `est-${est.id}` ? "Accepting..." : "Accept estimate"}
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="overflow-x-auto">
                        <table className="w-full text-xs text-left border-collapse">
                          <thead>
                            <tr className="border-b border-slate-200 text-slate-500">
                              <th className="py-1.5 pr-3 font-semibold">Category</th>
                              <th className="py-1.5 pr-3 font-semibold">Item</th>
                              <th className="py-1.5 px-2 font-semibold text-right">Qty</th>
                              <th className="py-1.5 px-2 font-semibold text-right">Unit price</th>
                              <th className="py-1.5 pl-2 font-semibold text-right">Total</th>
                            </tr>
                          </thead>
                          <tbody>
                            {est.lineItems.map((line) => (
                              <tr key={line.id} className="border-b border-slate-100 last:border-0">
                                <td className="py-1.5 pr-3 text-slate-500 font-semibold whitespace-nowrap">
                                  {formatChargeCategoryLabel(line.chargeCategory || "LABOR")}
                                </td>
                                <td className="py-1.5 pr-3 font-medium text-slate-800">
                                  {line.label}
                                  {line.description && (
                                    <div className="text-[11px] text-slate-400 font-normal">
                                      {line.description}
                                    </div>
                                  )}
                                </td>
                                <td className="py-1.5 px-2 text-right tabular-nums">{line.quantity}</td>
                                <td className="py-1.5 px-2 text-right tabular-nums">
                                  {formatServicePrice(line.unitPrice, est.currency)}
                                </td>
                                <td className="py-1.5 pl-2 text-right font-semibold tabular-nums">
                                  {formatServicePrice(line.lineTotal, est.currency)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                          <tfoot className="border-t border-slate-200 text-slate-700">
                            <tr>
                              <td colSpan={4} className="pt-2 pr-2 text-right">Subtotal</td>
                              <td className="pt-2 pl-2 text-right font-semibold tabular-nums">
                                {formatServicePrice(est.subtotalAmount, est.currency)}
                              </td>
                            </tr>
                            {est.taxAmount > 0 && (
                              <tr>
                                <td colSpan={4} className="pt-1 pr-2 text-right">Taxes</td>
                                <td className="pt-1 pl-2 text-right font-semibold tabular-nums">
                                  {formatServicePrice(est.taxAmount, est.currency)}
                                </td>
                              </tr>
                            )}
                            {Boolean(est.depositAmount && est.depositAmount > 0) && (
                              <tr>
                                <td colSpan={4} className="pt-1 pr-2 text-right text-[#0e4b5d] font-semibold">
                                  Deposit requested
                                </td>
                                <td className="pt-1 pl-2 text-right text-[#0e4b5d] font-bold tabular-nums">
                                  {formatServicePrice(est.depositAmount || 0, est.currency)}
                                </td>
                              </tr>
                            )}
                          </tfoot>
                        </table>
                      </div>

                      {(est.exclusions || est.corporatePoRequired || est.corporatePoRule || est.notes) && (
                        <div className="pt-2 border-t border-slate-200/70 space-y-1 text-xs text-slate-600">
                          {est.exclusions && (
                            <p className="m-0">
                              <strong className="text-slate-800">Exclusions:</strong> {est.exclusions}
                            </p>
                          )}
                          {(est.corporatePoRequired || est.corporatePoRule) && (
                            <p className="m-0">
                              <strong className="text-slate-800">Corporate PO rule:</strong>{" "}
                              {est.corporatePoRule || "A valid company purchase order is required before scheduling."}
                            </p>
                          )}
                          {est.notes && (
                            <p className="m-0">
                              <strong className="text-slate-800">Notes:</strong> {est.notes}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Booking & Payment Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Visit Booking */}
              <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
                <h2 className="text-base font-bold text-slate-900 m-0 flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-[#0e4b5d]" aria-hidden="true" />
                  <span>Visit booking</span>
                </h2>

                {activeBooking && (
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-[#0e4b5d]">{activeBooking.bookingRef}</span>
                      <BookingStatusBadge status={activeBooking.confirmationStatus} />
                    </div>
                    <div className="text-slate-700 font-semibold">
                      {activeBooking.preferredDate} · {activeBooking.timeWindow}
                    </div>
                    <div className="text-slate-500">{activeBooking.serviceAddress}</div>

                    <div className="pt-2 flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={busyAction === `resched-${activeBooking.id}`}
                        onClick={() => void handleReschedule(activeBooking.id)}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 font-semibold cursor-pointer hover:bg-slate-100"
                      >
                        Move to selected date
                      </button>
                      <button
                        type="button"
                        onClick={() => setCancellingBookingId(activeBooking.id)}
                        className="px-3 py-1.5 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 font-semibold cursor-pointer"
                      >
                        Cancel booking
                      </button>
                    </div>

                    {cancellingBookingId === activeBooking.id && (
                      <div className="pt-2 space-y-2">
                        <input
                          type="text"
                          value={cancelReason}
                          onChange={(e) => setCancelReason(e.target.value)}
                          placeholder="Reason for cancelling"
                          className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs bg-white"
                        />
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => void handleCancelBooking(activeBooking.id)}
                            className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-bold cursor-pointer"
                          >
                            Confirm cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => setCancellingBookingId(null)}
                            className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs cursor-pointer"
                          >
                            Keep
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Real published visit slots */}
                <div className="p-3 rounded-xl bg-cyan-50/60 border border-cyan-100 text-xs text-slate-700 space-y-2">
                  <div className="font-bold text-[#0e4b5d]">Published visit availability</div>
                  {availableSlots.length === 0 ? (
                    <p className="m-0">
                      {availabilityMessage ||
                        "No published visit slots are configured yet. Enter a preferred date below and our team will confirm."}
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {availableSlots.map((slot) => (
                        <button
                          key={slot.id}
                          type="button"
                          onClick={() => {
                            setBookingDate(slot.slotDate);
                            setBookingWindow(slot.timeWindow);
                          }}
                          className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                            bookingDate === slot.slotDate && bookingWindow === slot.timeWindow
                              ? "bg-[#0e4b5d] text-white border-[#0e4b5d]"
                              : "bg-white text-slate-700 border-cyan-200 hover:bg-cyan-50"
                          }`}
                        >
                          {slot.slotDate} · {slot.timeWindow}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <form onSubmit={handleCreateBooking} className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label htmlFor="bk-date" className="block text-xs font-semibold text-slate-700">
                        Preferred date
                      </label>
                      <input
                        id="bk-date"
                        type="date"
                        value={bookingDate}
                        onChange={(e) => setBookingDate(e.target.value)}
                        required
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                      />
                    </div>
                    <div className="space-y-1">
                      <label htmlFor="bk-win" className="block text-xs font-semibold text-slate-700">
                        Time slot
                      </label>
                      <select
                        id="bk-win"
                        value={bookingWindow}
                        onChange={(e) => setBookingWindow(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                      >
                        {TIME_WINDOWS.map((w) => (
                          <option key={w} value={w}>{w}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="bk-addr" className="block text-xs font-semibold text-slate-700">
                      Service address
                    </label>
                    <input
                      id="bk-addr"
                      type="text"
                      value={bookingAddress}
                      onChange={(e) => setBookingAddress(e.target.value)}
                      required
                      placeholder="Full address for visit"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busyAction === "booking"}
                    className="w-full py-2.5 rounded-xl bg-[#0e4b5d] hover:bg-[#09323e] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                  >
                    {busyAction === "booking" ? "Saving..." : "Request visit slot"}
                  </button>
                </form>
              </section>

              {/* Payments & Receipt Metadata */}
              <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
                <h2 className="text-base font-bold text-slate-900 m-0 flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-[#0e4b5d]" aria-hidden="true" />
                  <span>Payments &amp; receipts</span>
                </h2>

                {detail.payments.length > 0 && (
                  <div className="space-y-2">
                    {detail.payments.map((pay) => (
                      <div
                        key={pay.id}
                        className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs flex items-center justify-between gap-2"
                      >
                        <div>
                          <div className="font-mono font-bold text-[#0e4b5d]">{pay.paymentRef}</div>
                          <div className="text-slate-600 mt-0.5">
                            {pay.method.replace(/_/g, " ")} · {formatServicePrice(pay.amount, pay.currency)}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="font-semibold text-slate-800">{pay.paymentStatus.replace(/_/g, " ")}</div>
                          <div className="text-[11px] text-slate-500">{pay.receiptStatus.replace(/_/g, " ")}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <form onSubmit={handleStartPayment} className="space-y-3">
                  <div className="space-y-1">
                    <label htmlFor="pay-method" className="block text-xs font-semibold text-slate-700">
                      Payment method
                    </label>
                    <select
                      id="pay-method"
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value as ServicePaymentMethod)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                    >
                      <option value="BANK_TRANSFER">Bank transfer</option>
                      <option value="CARD">Card payment</option>
                      <option value="CASH_ON_VISIT">Cash on visit</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="pay-receipt" className="block text-xs font-semibold text-slate-700">
                      Receipt file name <span className="font-normal text-slate-400">(optional metadata)</span>
                    </label>
                    <input
                      id="pay-receipt"
                      type="text"
                      value={receiptFileName}
                      onChange={(e) => setReceiptFileName(e.target.value)}
                      placeholder="e.g. bank-slip-jan.pdf"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                  <p className="text-[11px] text-slate-500 m-0">
                    The amount is calculated on the server from your approved estimate or approved price list.{" "}
                    {!detail.privateStorageStatus?.configured && detail.privateStorageStatus?.message}
                  </p>
                  <button
                    type="submit"
                    disabled={busyAction === "payment"}
                    className="w-full py-2.5 rounded-xl bg-[#0e4b5d] hover:bg-[#09323e] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                  >
                    {busyAction === "payment" ? "Processing..." : "Create payment intent"}
                  </button>
                </form>
              </section>
            </div>

            {/* Delivery Tracking & Visit Checklist / Completion */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-bold text-slate-900 m-0 flex items-center gap-2">
                    <Truck className="w-4 h-4 text-[#0e4b5d]" aria-hidden="true" />
                    <span>Delivery &amp; fulfillment updates</span>
                  </h2>
                  {detail.deliveryEvents[0] && (
                    <span className="text-[11px] text-slate-500">
                      Latest: {new Date(detail.deliveryEvents[0].recordedAt).toLocaleString()}
                    </span>
                  )}
                </div>

                {detail.deliveryEvents.length === 0 ? (
                  <p className="text-sm text-slate-500 m-0">
                    No delivery or dispatch events have been recorded yet. Updates will appear here only when recorded by our team.
                  </p>
                ) : (
                  <ol className="space-y-3 list-none p-0 m-0">
                    {detail.deliveryEvents.map((ev) => (
                      <li key={ev.id} className="text-xs border-l-2 border-[#0e4b5d] pl-3 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-[#0e4b5d]">
                            {formatDeliveryEventLabel(ev.eventStatus)}
                          </span>
                          <span className="font-mono text-[11px] text-slate-400">{ev.eventRef}</span>
                        </div>
                        <div className="text-slate-800">{ev.summary}</div>
                        <div className="text-slate-400">
                          {new Date(ev.recordedAt).toLocaleString()}
                          {ev.locationNote ? ` · ${ev.locationNote}` : ""}
                        </div>
                      </li>
                    ))}
                  </ol>
                )}
              </section>

              <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
                <h2 className="text-base font-bold text-slate-900 m-0 flex items-center gap-2">
                  <ClipboardList className="w-4 h-4 text-[#0e4b5d]" aria-hidden="true" />
                  <span>Service checklist &amp; notes</span>
                </h2>

                {!detail.workOrder ||
                (detail.workOrder.checklist.length === 0 &&
                  !detail.workOrder.visitNotes &&
                  !detail.workOrder.completionSummary &&
                  detail.workOrder.completionEvidence.length === 0) ? (
                  <p className="text-sm text-slate-500 m-0">
                    No visit notes, checklist items, or completion evidence recorded yet.
                  </p>
                ) : (
                  <div className="space-y-3 text-xs">
                    {detail.workOrder.visitNotes && (
                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                        <div className="font-bold text-slate-700 mb-1">Visit notes</div>
                        <div className="text-slate-700 whitespace-pre-line">{detail.workOrder.visitNotes}</div>
                      </div>
                    )}
                    {detail.workOrder.checklist.length > 0 && (
                      <ul className="space-y-1.5 list-none p-0 m-0">
                        {detail.workOrder.checklist.map((item) => (
                          <li
                            key={item.id}
                            className="flex items-start gap-2 p-2 rounded-lg bg-slate-50 border border-slate-100"
                          >
                            <CheckCircle2
                              className={`w-4 h-4 shrink-0 mt-0.5 ${
                                item.done ? "text-emerald-600" : "text-slate-300"
                              }`}
                              aria-hidden="true"
                            />
                            <div className="min-w-0">
                              <div className={item.done ? "font-semibold text-slate-900" : "text-slate-600"}>
                                {item.label}
                              </div>
                              {item.note && <div className="text-slate-500">{item.note}</div>}
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                    {detail.workOrder.completionSummary && (
                      <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900">
                        <div className="font-bold mb-0.5">Completion summary</div>
                        <div>{detail.workOrder.completionSummary}</div>
                      </div>
                    )}
                    {detail.workOrder.completionEvidence.length > 0 && (
                      <div className="space-y-1">
                        <div className="font-bold text-slate-700">Completion evidence records</div>
                        {detail.workOrder.completionEvidence.map((ev) => (
                          <div key={ev.id} className="text-slate-600">
                            • {ev.fileName}
                            {ev.note ? ` — ${ev.note}` : ""}{" "}
                            {!ev.storageAvailable && "(metadata only — private file storage unavailable)"}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {!detail.privateStorageStatus?.configured && (
                  <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-2.5 m-0">
                    {detail.privateStorageStatus?.message}
                  </p>
                )}
              </section>
            </div>

            {/* Separate On-Site Contact & Consent Preferences */}
            <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
              <div>
                <h2 className="text-base font-bold text-slate-900 m-0">
                  On-site contact, PO reference &amp; consent
                </h2>
                <p className="text-xs text-slate-500 mt-1 mb-0">
                  Keep your account contact ({detail.contactName || detail.contactEmail}) separate from the person greeting our team on site.
                </p>
              </div>
              <form onSubmit={handleSaveContactsConsent} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <input
                    type="text"
                    value={onSiteName}
                    onChange={(e) => setOnSiteName(e.target.value)}
                    placeholder="On-site contact name"
                    className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
                  />
                  <input
                    type="tel"
                    value={onSitePhone}
                    onChange={(e) => setOnSitePhone(e.target.value)}
                    placeholder="On-site phone"
                    className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
                  />
                  <input
                    type="text"
                    value={onSiteRelation}
                    onChange={(e) => setOnSiteRelation(e.target.value)}
                    placeholder="Role (e.g. Site manager)"
                    className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
                  />
                  <input
                    type="text"
                    value={corporatePo}
                    onChange={(e) => setCorporatePo(e.target.value)}
                    placeholder="Corporate PO reference"
                    className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
                  />
                </div>
                <div className="flex flex-wrap gap-4 text-xs text-slate-700">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" checked={prefEmail} onChange={(e) => setPrefEmail(e.target.checked)} />
                    <span>Email</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" checked={prefPhone} onChange={(e) => setPrefPhone(e.target.checked)} />
                    <span>Phone</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" checked={prefSms} onChange={(e) => setPrefSms(e.target.checked)} />
                    <span>SMS</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" checked={prefWhatsapp} onChange={(e) => setPrefWhatsapp(e.target.checked)} />
                    <span>WhatsApp</span>
                  </label>
                </div>
                <div className="flex flex-wrap gap-5 text-xs text-slate-700">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" checked={consentGiven} onChange={(e) => setConsentGiven(e.target.checked)} />
                    <span>I consent to updates on my selected channels</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={shareOnSiteWithCrew}
                      onChange={(e) => setShareOnSiteWithCrew(e.target.checked)}
                    />
                    <span>Share on-site contact with the assigned crew</span>
                  </label>
                </div>
                <button
                  type="submit"
                  disabled={busyAction === "contacts"}
                  className="px-4 py-2 rounded-xl bg-[#0e4b5d] hover:bg-[#09323e] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                >
                  {busyAction === "contacts" ? "Saving..." : "Save contact preferences"}
                </button>
              </form>
            </section>

            {/* Claims & Activity */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
                <h2 className="text-base font-bold text-slate-900 m-0 flex items-center gap-2">
                  <MessageSquareWarning className="w-4 h-4 text-[#0e4b5d]" aria-hidden="true" />
                  <span>Report an issue or claim</span>
                </h2>
                <form onSubmit={handleCreateClaim} className="space-y-3">
                  <select
                    aria-label="Claim type"
                    value={claimType}
                    onChange={(e) => setClaimType(e.target.value as ServiceClaimType)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                  >
                    {CLAIM_TYPES.map((ct) => (
                      <option key={ct} value={ct}>{ct.replace(/_/g, " ")}</option>
                    ))}
                  </select>
                  <input
                    type="text"
                    required
                    minLength={3}
                    value={claimSubject}
                    onChange={(e) => setClaimSubject(e.target.value)}
                    placeholder="Short subject"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                  <textarea
                    rows={2}
                    required
                    minLength={8}
                    value={claimDescription}
                    onChange={(e) => setClaimDescription(e.target.value)}
                    placeholder="Describe what happened so our team can help"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                  <button
                    type="submit"
                    disabled={busyAction === "claim"}
                    className="px-4 py-2 rounded-xl border border-slate-200 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
                  >
                    Submit claim
                  </button>
                </form>

                {detail.claims.length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-slate-100">
                    {detail.claims.map((c) => (
                      <div key={c.id} className="p-3 rounded-xl bg-slate-50 text-xs space-y-1">
                        <div className="flex justify-between font-bold">
                          <span className="text-slate-900">{c.subject}</span>
                          <span className="text-[#0e4b5d]">{c.status}</span>
                        </div>
                        <div className="text-slate-600">{c.description}</div>
                        {c.resolutionNote && (
                          <div className="text-emerald-700 font-medium">Note: {c.resolutionNote}</div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
                <h2 className="text-base font-bold text-slate-900 m-0">Messages</h2>
                {threadMessages.length === 0 ? (
                  <p className="text-xs text-slate-500 m-0">No messages yet. Ask a question or send extra details below.</p>
                ) : (
                  <div className="space-y-2.5 max-h-64 overflow-y-auto">
                    {threadMessages.map((msg) => (
                      <div
                        key={msg.id}
                        className={`p-3 rounded-xl border text-xs space-y-1 ${
                          msg.senderRole === "CUSTOMER"
                            ? "border-slate-200 bg-slate-50"
                            : "border-sky-200 bg-sky-50/50"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                          <span className="font-semibold text-slate-800">{msg.senderName}</span>
                          <span className="tabular-nums">{new Date(msg.createdAt).toLocaleString()}</span>
                        </div>
                        <p className="text-slate-800 whitespace-pre-wrap m-0">{msg.body}</p>
                      </div>
                    ))}
                  </div>
                )}
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!detail || !replyText.trim()) return;
                    setBusyAction("reply");
                    try {
                      const token = resumeTokenInput || findResumeTokenForRef(detail.referenceCode);
                      const created = await postRequestMessage(
                        detail.referenceCode,
                        { body: replyText.trim(), visibility: "CUSTOMER" },
                        token || undefined
                      );
                      if (created) {
                        setThreadMessages((prev) => [...prev, created]);
                      }
                      setReplyText("");
                      message.success("Reply sent.");
                    } catch (err) {
                      message.error(err instanceof Error ? err.message : "Could not send reply.");
                    } finally {
                      setBusyAction("");
                    }
                  }}
                  className="space-y-2"
                >
                  <textarea
                    rows={2}
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Write a message to our service team..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs resize-y"
                  />
                  <button
                    type="submit"
                    disabled={busyAction === "reply" || !replyText.trim()}
                    className="px-4 py-2 rounded-xl bg-[#0e4b5d] hover:bg-[#09323e] text-white text-xs font-bold border-0 cursor-pointer disabled:opacity-50"
                  >
                    {busyAction === "reply" ? "Sending..." : "Send reply"}
                  </button>
                </form>
              </section>

              <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
                <h2 className="text-base font-bold text-slate-900 m-0">Activity history</h2>
                {detail.auditEvents.length === 0 ? (
                  <p className="text-sm text-slate-500 m-0">No activity recorded yet.</p>
                ) : (
                  <ol className="space-y-3 list-none p-0 m-0">
                    {detail.auditEvents.map((ev) => (
                      <li key={ev.id} className="text-xs border-l-2 border-teal-200 pl-3 space-y-0.5">
                        <div className="font-semibold text-slate-900">{ev.summary}</div>
                        <div className="text-slate-400">
                          {new Date(ev.createdAt).toLocaleString()} · {ev.actorRole}
                        </div>
                      </li>
                    ))}
                  </ol>
                )}
              </section>
            </div>

            <GoogleWorkspaceSyncPanel
              serviceTitle={detail.service?.title || detail.serviceSlug}
              serviceCategory={detail.service?.category}
              requiresSiteVisit={detail.service?.requiresSiteVisit}
              referenceCode={detail.referenceCode}
              customerName={detail.contactName}
              customerEmail={detail.contactEmail}
              customerPhone={detail.contactPhone}
              location={detail.location}
              answers={detail.formData}
              trackingUrl={
                typeof window !== "undefined"
                  ? `${window.location.origin}/#/services/status/${encodeURIComponent(detail.referenceCode)}`
                  : undefined
              }
            />
          </div>
        )}
      </div>
    </div>
  );
}
