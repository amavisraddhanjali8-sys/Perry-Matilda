import type {
  CommercialReviewStatus,
  CompatibilityResult,
} from "../../../../shared/adviceSourcingHelpers";

export function AvailabilityBadge({ code, label }: { code: string; label: string }) {
  const tone =
    code === "IN_STOCK_VERIFIED" || code === "ACTIVE_HOLD"
      ? "bg-emerald-50 text-emerald-800 border-emerald-200"
      : code === "LOW_STOCK_VERIFY" || code === "MADE_TO_ORDER" || code === "PENDING_CONFIRMATION"
      ? "bg-amber-50 text-amber-800 border-amber-200"
      : code === "UNAVAILABLE" || code === "EXPIRED"
      ? "bg-rose-50 text-rose-800 border-rose-200"
      : "bg-slate-100 text-slate-700 border-slate-200";
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap ${tone}`}>
      {label}
    </span>
  );
}

export function CompatibilityBadge({ result }: { result: CompatibilityResult }) {
  const map: Record<CompatibilityResult, { cls: string; text: string }> = {
    COMPATIBLE: { cls: "bg-emerald-50 text-emerald-800 border-emerald-200", text: "Compatible" },
    CHECK_REQUIRED: { cls: "bg-amber-50 text-amber-800 border-amber-200", text: "Check required" },
    INCOMPATIBLE: { cls: "bg-rose-50 text-rose-800 border-rose-200", text: "Incompatible" },
  };
  const meta = map[result] || map.CHECK_REQUIRED;
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap ${meta.cls}`}>
      {meta.text}
    </span>
  );
}

export function CommercialStatusBadge({ status }: { status: CommercialReviewStatus }) {
  const map: Record<CommercialReviewStatus, { cls: string; text: string }> = {
    DRAFT: { cls: "bg-slate-100 text-slate-700 border-slate-200", text: "Draft" },
    PENDING_COMMERCIAL_REVIEW: {
      cls: "bg-amber-50 text-amber-800 border-amber-200",
      text: "Pending commercial review",
    },
    APPROVED_PUBLISHED: {
      cls: "bg-emerald-50 text-emerald-800 border-emerald-200",
      text: "Approved & published",
    },
    REJECTED: { cls: "bg-rose-50 text-rose-800 border-rose-200", text: "Rejected" },
    ARCHIVED: { cls: "bg-slate-100 text-slate-600 border-slate-200", text: "Archived" },
  };
  const meta = map[status] || map.PENDING_COMMERCIAL_REVIEW;
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap ${meta.cls}`}>
      {meta.text}
    </span>
  );
}

export function SourceTimingMeta({
  sourceLabel,
  timingLabel,
  expiresAt,
}: {
  sourceLabel: string;
  timingLabel?: string;
  expiresAt?: string;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
      <span>
        <strong className="font-semibold text-slate-700">Source:</strong> {sourceLabel}
      </span>
      {timingLabel && (
        <span>
          <strong className="font-semibold text-slate-700">Timing:</strong> {timingLabel}
        </span>
      )}
      {expiresAt && (
        <span>
          <strong className="font-semibold text-amber-700">Expires:</strong>{" "}
          {expiresAt.slice(0, 10)}
        </span>
      )}
    </div>
  );
}
