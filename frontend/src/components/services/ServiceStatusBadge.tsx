import {
  formatBookingConfirmationLabel,
  formatJobStatusLabel,
  formatPaymentReceiptLabel,
  formatRequestStatusLabel,
  type BookingConfirmationStatus,
  type JobCompletionStatus,
  type PaymentReceiptStatus,
  type ServiceRequestStatus,
} from "../../../../shared/serviceCentreHelpers";

export function RequestStatusBadge({ status }: { status: ServiceRequestStatus }) {
  const styles: Record<ServiceRequestStatus, string> = {
    DRAFT: "bg-slate-100 text-slate-700 border-slate-200",
    SUBMITTED: "bg-sky-50 text-sky-800 border-sky-200",
    UNDER_REVIEW: "bg-indigo-50 text-indigo-800 border-indigo-200",
    ESTIMATE_SENT: "bg-amber-50 text-amber-800 border-amber-200",
    ESTIMATE_ACCEPTED: "bg-teal-50 text-teal-800 border-teal-200",
    SCHEDULED: "bg-cyan-50 text-cyan-900 border-cyan-200",
    IN_PROGRESS: "bg-blue-50 text-blue-800 border-blue-200",
    COMPLETED: "bg-emerald-50 text-emerald-800 border-emerald-200",
    CANCELLED: "bg-rose-50 text-rose-800 border-rose-200",
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap ${styles[status] || styles.DRAFT}`}
    >
      {formatRequestStatusLabel(status)}
    </span>
  );
}

export function PaymentReceiptBadge({ status }: { status: PaymentReceiptStatus }) {
  const styles: Record<PaymentReceiptStatus, string> = {
    NOT_REQUIRED: "bg-slate-100 text-slate-600 border-slate-200",
    UNPAID: "bg-amber-50 text-amber-800 border-amber-200",
    RECEIPT_SUBMITTED: "bg-sky-50 text-sky-800 border-sky-200",
    RECEIPT_VERIFIED: "bg-emerald-50 text-emerald-800 border-emerald-200",
    REJECTED: "bg-rose-50 text-rose-800 border-rose-200",
    REFUNDED: "bg-purple-50 text-purple-800 border-purple-200",
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap ${styles[status] || styles.NOT_REQUIRED}`}
    >
      {formatPaymentReceiptLabel(status)}
    </span>
  );
}

export function BookingStatusBadge({ status }: { status: BookingConfirmationStatus }) {
  const styles: Record<BookingConfirmationStatus, string> = {
    NOT_BOOKED: "bg-slate-100 text-slate-600 border-slate-200",
    PENDING_CONFIRMATION: "bg-amber-50 text-amber-800 border-amber-200",
    CONFIRMED: "bg-emerald-50 text-emerald-800 border-emerald-200",
    RESCHEDULED: "bg-cyan-50 text-cyan-900 border-cyan-200",
    CANCELLED: "bg-rose-50 text-rose-800 border-rose-200",
    COMPLETED: "bg-teal-50 text-teal-800 border-teal-200",
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap ${styles[status] || styles.NOT_BOOKED}`}
    >
      {formatBookingConfirmationLabel(status)}
    </span>
  );
}

export function JobStatusBadge({ status }: { status: JobCompletionStatus }) {
  const styles: Record<JobCompletionStatus, string> = {
    NOT_STARTED: "bg-slate-100 text-slate-600 border-slate-200",
    ASSIGNED: "bg-indigo-50 text-indigo-800 border-indigo-200",
    EN_ROUTE: "bg-sky-50 text-sky-800 border-sky-200",
    IN_PROGRESS: "bg-blue-50 text-blue-800 border-blue-200",
    AWAITING_SIGN_OFF: "bg-amber-50 text-amber-800 border-amber-200",
    COMPLETED: "bg-emerald-50 text-emerald-800 border-emerald-200",
    ON_HOLD: "bg-orange-50 text-orange-800 border-orange-200",
    CANCELLED: "bg-rose-50 text-rose-800 border-rose-200",
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap ${styles[status] || styles.NOT_STARTED}`}
    >
      {formatJobStatusLabel(status)}
    </span>
  );
}
