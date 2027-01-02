import React, { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { AlertCircle, CheckCircle2, Search, Star } from "lucide-react";
import AxiosConfig from "../../Context/AxiosConfig";
import { useAuth } from "../../Context/AuthContext";
import {
  buildCustomerFeedbackPayload,
  normalizeCustomerFeedbackRecord,
  validateCustomerFeedbackForm,
  type CustomerFeedbackRecord,
} from "../../../../shared/customerFeedbackHelpers";

export const CustomerReviewsPanel: React.FC = () => {
  const { user } = useAuth();
  const [reviews, setReviews] = useState<CustomerFeedbackRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [ratingFilter, setRatingFilter] = useState<number>(0);
  const [searchQuery, setSearchQuery] = useState("");

  // Composer state
  const [customerName, setCustomerName] = useState(user?.name || "");
  const [customerRole, setCustomerRole] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [designName, setDesignName] = useState("");
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const loadReviews = useCallback(async () => {
    setLoading(true);
    try {
      const res = await AxiosConfig.get<{ data?: unknown[] }>("/feedback/allFeedbacks");
      const raw = Array.isArray(res.data?.data) ? res.data.data : [];
      const normalized = raw
        .map((r, i) =>
          normalizeCustomerFeedbackRecord(
            (r && typeof r === "object" ? (r as Partial<CustomerFeedbackRecord>) : null),
            i
          )
        )
        .filter((r): r is CustomerFeedbackRecord => Boolean(r));
      setReviews(normalized);
    } catch {
      setReviews([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadReviews();
  }, [loadReviews]);

  const stats = useMemo(() => {
    if (reviews.length === 0) {
      return { avg: 0, total: 0, counts: [0, 0, 0, 0, 0] };
    }
    const counts = [0, 0, 0, 0, 0];
    let sum = 0;
    for (const r of reviews) {
      const clamped = Math.max(1, Math.min(5, Math.round(r.Rating || 5)));
      counts[5 - clamped] += 1;
      sum += clamped;
    }
    return {
      avg: sum / reviews.length,
      total: reviews.length,
      counts,
    };
  }, [reviews]);

  const filteredReviews = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return reviews.filter((r) => {
      if (ratingFilter > 0 && Math.round(r.Rating) !== ratingFilter) return false;
      if (q) {
        const hay = `${r.Customer.Cus_Name} ${r.Customer.Cus_CompanyName || ""} ${r.Design.Design_Name} ${r.Feed_back_comment}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [reviews, ratingFilter, searchQuery]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    const input = {
      customerName: customerName.trim(),
      customerRole: customerRole.trim() || "Verified Client",
      companyName: companyName.trim(),
      designName: designName.trim() || "Perry Matilda Furniture & Interiors",
      rating,
      comment: comment.trim(),
      showOnHome: true,
    };

    const validationError = validateCustomerFeedbackForm(input);
    if (validationError) {
      setErrorMsg(validationError);
      return;
    }

    setSubmitting(true);
    try {
      const payload = buildCustomerFeedbackPayload(input, 0);
      await AxiosConfig.post("/feedback/createFeedback", payload);
      setSuccessMsg("Thank you! Your verified review has been published.");
      setComment("");
      setDesignName("");
      setRating(5);
      await loadReviews();
    } catch {
      setErrorMsg("Unable to submit review right now. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Rating Summary + Verified Reviews Feed */}
      <div className="lg:col-span-7 space-y-5">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 grid grid-cols-1 sm:grid-cols-12 gap-5 items-center">
          <div className="sm:col-span-4 text-center sm:text-left space-y-1">
            <div className="text-4xl font-extrabold text-slate-900 tabular-nums">
              {stats.total > 0 ? stats.avg.toFixed(1) : "—"}
            </div>
            <div className="flex items-center justify-center sm:justify-start gap-0.5 text-amber-500">
              {Array.from({ length: 5 }).map((_, i) => (
                <Star
                  key={i}
                  className={`w-4 h-4 ${
                    i < Math.round(stats.avg) ? "fill-amber-400 text-amber-400" : "text-slate-300"
                  }`}
                />
              ))}
            </div>
            <p className="text-xs text-slate-500 m-0 tabular-nums">
              {stats.total} verified customer reviews
            </p>
          </div>

          <div className="sm:col-span-8 space-y-1.5">
            {[5, 4, 3, 2, 1].map((star, idx) => {
              const count = stats.counts[idx];
              const pct = stats.total > 0 ? Math.round((count / stats.total) * 100) : 0;
              const active = ratingFilter === star;
              return (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRatingFilter((prev) => (prev === star ? 0 : star))}
                  className={`w-full flex items-center gap-3 text-xs py-1 px-2 rounded-lg transition-colors cursor-pointer border-0 ${
                    active ? "bg-teal-50 text-teal-900 font-semibold" : "bg-transparent hover:bg-slate-50 text-slate-700"
                  }`}
                >
                  <span className="w-12 text-left tabular-nums">{star} star</span>
                  <div className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full bg-teal-600 rounded-full transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="w-10 text-right tabular-nums text-slate-500">{count}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Search & Filter Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search reviews by product, client, or comment..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0c3c4b]"
            />
          </div>
          {ratingFilter > 0 && (
            <button
              type="button"
              onClick={() => setRatingFilter(0)}
              className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Clear {ratingFilter}-star filter
            </button>
          )}
        </div>

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-28 rounded-2xl bg-white border border-slate-200 animate-pulse" />
            ))}
          </div>
        ) : filteredReviews.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-500">
            No matching reviews yet. Be the first to share your experience using the form.
          </div>
        ) : (
          <div className="space-y-3">
            {filteredReviews.map((rev, revIdx) => (
              <article
                key={`${rev.Feed_backId || "review"}-${revIdx}`}
                className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 m-0">{rev.Customer.Cus_Name}</h4>
                    <p className="text-xs text-slate-500 m-0">
                      {[rev.Customer.Cus_Role, rev.Customer.Cus_CompanyName].filter(Boolean).join(" · ") || "Verified Customer"}
                    </p>
                  </div>
                  <div className="flex items-center gap-0.5 text-amber-500" aria-label={`${rev.Rating} out of 5 stars`}>
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        className={`w-3.5 h-3.5 ${
                          i < rev.Rating ? "fill-amber-400 text-amber-400" : "text-slate-300"
                        }`}
                      />
                    ))}
                  </div>
                </div>
                <p className="text-sm text-slate-700 leading-relaxed m-0">{rev.Feed_back_comment}</p>
                <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-x-2">
                  <span className="font-semibold text-teal-800">{rev.Design.Design_Name}</span>
                  {rev.createdAt && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {new Date(rev.createdAt).toLocaleDateString()}
                      </span>
                    </>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {/* Right: Write a Review Form */}
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 space-y-4"
      >
        <div>
          <p className="text-xs font-semibold text-teal-700 m-0">Verified Client Feedback</p>
          <h3 className="text-lg font-bold text-slate-900 m-0 mt-0.5">Write a Customer Review</h3>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-800 flex items-center gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div
            role="status"
            className="rounded-xl bg-teal-50 border border-teal-200 px-3.5 py-2.5 text-xs text-teal-900 flex items-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4 text-teal-700 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">Your Rating *</label>
          <div className="flex items-center gap-1.5">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                aria-label={`Rate ${star} stars`}
                onClick={() => setRating(star)}
                className="p-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-amber-50 cursor-pointer"
              >
                <Star
                  className={`w-5 h-5 ${
                    star <= rating ? "fill-amber-400 text-amber-400" : "text-slate-300"
                  }`}
                />
              </button>
            ))}
            <span className="text-xs font-semibold text-slate-700 ml-2 tabular-nums">
              {rating} / 5
            </span>
          </div>
        </div>

        <div>
          <label htmlFor="rev-name" className="block text-xs font-semibold text-slate-700 mb-1">
            Your Name *
          </label>
          <input
            id="rev-name"
            type="text"
            required
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            placeholder="Full name"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0c3c4b]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="rev-role" className="block text-xs font-semibold text-slate-700 mb-1">
              Role / Title
            </label>
            <input
              id="rev-role"
              type="text"
              value={customerRole}
              onChange={(e) => setCustomerRole(e.target.value)}
              placeholder="Homeowner, Architect..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0c3c4b]"
            />
          </div>
          <div>
            <label htmlFor="rev-company" className="block text-xs font-semibold text-slate-700 mb-1">
              Organization / Residence
            </label>
            <input
              id="rev-company"
              type="text"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder="Optional"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0c3c4b]"
            />
          </div>
        </div>

        <div>
          <label htmlFor="rev-product" className="block text-xs font-semibold text-slate-700 mb-1">
            Furniture Piece or Service Reviewed
          </label>
          <input
            id="rev-product"
            type="text"
            value={designName}
            onChange={(e) => setDesignName(e.target.value)}
            placeholder="e.g. Sculptural Teal Sofa, Space Layout Consultation"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0c3c4b]"
          />
        </div>

        <div>
          <label htmlFor="rev-comment" className="block text-xs font-semibold text-slate-700 mb-1">
            Your Experience *
          </label>
          <textarea
            id="rev-comment"
            rows={4}
            required
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Tell others about build quality, comfort, delivery, or specialist support..."
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0c3c4b] resize-y"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full py-2.5 rounded-lg bg-[#0c3c4b] hover:bg-[#082c37] text-white text-xs font-bold disabled:opacity-60 cursor-pointer transition-colors"
        >
          {submitting ? "Publishing Review…" : "Publish Customer Review"}
        </button>
      </form>
    </div>
  );
};

export default CustomerReviewsPanel;
