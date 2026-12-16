import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  FiCheck,
  FiCheckCircle,
  FiEdit3,
  FiHelpCircle,
  FiStar,
  FiThumbsUp,
  FiX,
} from "react-icons/fi";
import AxiosConfig from "../../Context/AxiosConfig";
import { useAuth } from "../../Context/AuthContext";
import { auth } from "../../lib/firebase";
import {
  saveFeedbackToFirestore,
  toggleFeedbackHelpfulVoteInFirestore,
} from "../../lib/firestoreService";
import type { UnifiedProduct } from "../../../../shared/unifiedProductTypes";
import {
  DEFAULT_FEEDBACK_AVATAR,
  MAX_FEEDBACK_COMMENT_LENGTH,
  MAX_FEEDBACK_COMPANY_LENGTH,
  MAX_FEEDBACK_NAME_LENGTH,
  MAX_FEEDBACK_ROLE_LENGTH,
  buildCustomerFeedbackPayload,
  normalizeCustomerFeedbackRecord,
  resolveProductFeedbackRecords,
  sanitizeFeedbackImage,
  validateCustomerFeedbackForm,
  type CustomerFeedbackRecord,
} from "../../../../shared/customerFeedbackHelpers";

export interface FeedbackSummary {
  count: number;
  averageRating: number;
}

interface UnifiedReviewsAndQAProps {
  product: UnifiedProduct;
  onFeedbackSummaryChange?: (summary: FeedbackSummary) => void;
}

interface DisplayFeedbackItem {
  id: string;
  author: string;
  subtitle: string;
  avatarUrl: string | null;
  rating: number;
  title: string;
  comment: string;
  dateLabel: string;
  variantName?: string;
  verifiedLabel: string | null;
  helpfulCount: number;
  images: string[];
}

const REVIEW_TOPICS = ["All", "Quality", "Value for money", "Comfort", "Delivery"];

function formatFeedbackDate(raw?: string): string {
  if (!raw) return "Recently";
  const parsed = Date.parse(raw);
  if (!Number.isFinite(parsed)) return "Recently";
  return new Date(parsed).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "C";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function UnifiedReviewsAndQA({
  product,
  onFeedbackSummaryChange,
}: UnifiedReviewsAndQAProps) {
  const { user } = useAuth();

  const [serverRecords, setServerRecords] = useState<CustomerFeedbackRecord[]>([]);
  const [loadingFeedback, setLoadingFeedback] = useState(false);

  const [selectedVariantFilter, setSelectedVariantFilter] = useState("all");
  const [selectedTopic, setSelectedTopic] = useState("All");
  const [selectedStar, setSelectedStar] = useState<number | null>(null);
  const [helpfulVotes, setHelpfulVotes] = useState<Record<string, number>>({});
  const [userVoted, setUserVoted] = useState<Record<string, boolean>>({});
  const [howRatingsOpen, setHowRatingsOpen] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [customerName, setCustomerName] = useState(user?.name || "");
  const [customerRole, setCustomerRole] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [rating, setRating] = useState(5);
  const [hoverRating, setHoverRating] = useState<number | null>(null);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [submitSuccess, setSubmitSuccess] = useState("");

  useEffect(() => {
    if (user?.name && !customerName) {
      setCustomerName(user.name);
    }
  }, [user?.name, customerName]);

  const fetchProductFeedback = useCallback(async () => {
    try {
      setLoadingFeedback(true);
      const response = await AxiosConfig.get<{
        data?: CustomerFeedbackRecord[];
      }>("/feedback/allFeedbacks", {
        params: {
          designId: product.id,
          designSlug: product.slug,
          designName: product.title,
          visibleOnly: true,
          limit: 100,
        },
        headers: { "x-no-cache": "true" },
      });
      const rawList = Array.isArray(response.data?.data) ? response.data.data : [];
      const normalized = rawList.map((item, idx) =>
        normalizeCustomerFeedbackRecord(item, idx)
      );
      setServerRecords(
        resolveProductFeedbackRecords(normalized, {
          id: product.id,
          slug: product.slug,
          title: product.title,
        })
      );
    } catch {
      setServerRecords([]);
    } finally {
      setLoadingFeedback(false);
    }
  }, [product.id, product.slug, product.title]);

  useEffect(() => {
    setSelectedVariantFilter("all");
    setSelectedTopic("All");
    setSelectedStar(null);
    setFormOpen(false);
    setFormError("");
    setSubmitSuccess("");
    setServerRecords([]);
    void fetchProductFeedback();
  }, [fetchProductFeedback]);

  const baselineReviews = useMemo(() => product.reviews || [], [product.reviews]);
  const qaItems = useMemo(() => product.qaItems || [], [product.qaItems]);

  const serverDisplayItems = useMemo<DisplayFeedbackItem[]>(() => {
    return serverRecords.map((rec) => {
      const roleParts = [rec.Customer?.Cus_Role, rec.Customer?.Cus_CompanyName]
        .map((v) => String(v || "").trim())
        .filter(Boolean);
      const rawAvatar = String(rec.Customer?.Cus_Avatar || "").trim();
      const safeAvatar = rawAvatar ? sanitizeFeedbackImage(rawAvatar, "") : "";
      const showPhotoAvatar =
        Boolean(safeAvatar) &&
        (safeAvatar !== DEFAULT_FEEDBACK_AVATAR || rec.Feed_backId <= 4);
      const safeImages = (rec.Feed_Back_Images || [])
        .map((img) => sanitizeFeedbackImage(img, ""))
        .filter(Boolean);

      return {
        id: `live-fb-${rec.Feed_backId}`,
        author: rec.Customer?.Cus_Name || "Valued Customer",
        subtitle: roleParts.join(" · "),
        avatarUrl: showPhotoAvatar ? safeAvatar : null,
        rating: Math.max(1, Math.min(5, Math.round(rec.Rating || 5))),
        title: "",
        comment: rec.Feed_back_comment || "",
        dateLabel: formatFeedbackDate(rec.createdAt),
        verifiedLabel: "Verified Customer",
        helpfulCount: 0,
        images: safeImages,
      };
    });
  }, [serverRecords]);

  const baselineDisplayItems = useMemo<DisplayFeedbackItem[]>(() => {
    return baselineReviews.map((rev) => ({
      id: `base-${rev.id}`,
      author: rev.author,
      subtitle: "",
      avatarUrl: null,
      rating: Math.max(1, Math.min(5, Math.round(rev.rating))),
      title: rev.title,
      comment: rev.comment,
      dateLabel: rev.date,
      variantName: rev.variantName,
      verifiedLabel: rev.verifiedPurchase ? "Verified Purchase" : null,
      helpfulCount: rev.helpfulCount || 0,
      images: [],
    }));
  }, [baselineReviews]);

  const combinedReviews = useMemo(
    () => [...serverDisplayItems, ...baselineDisplayItems],
    [serverDisplayItems, baselineDisplayItems]
  );

  const summary = useMemo<FeedbackSummary>(() => {
    const serverCount = serverDisplayItems.length;
    const baselineVisibleCount = baselineDisplayItems.length;
    const baselineReportedCount = Number.isFinite(product.reviewsCount)
      ? Math.max(0, product.reviewsCount)
      : 0;
    const baseRating = Number.isFinite(product.rating) ? Math.max(0, product.rating) : 0;
    const totalCount = serverCount + Math.max(baselineVisibleCount, baselineReportedCount);

    if (totalCount === 0) {
      return { count: 0, averageRating: 0 };
    }
    if (serverCount === 0 && baselineReportedCount > 0 && baseRating > 0) {
      return { count: totalCount, averageRating: Math.round(baseRating * 10) / 10 };
    }

    const serverSum = serverDisplayItems.reduce((acc, item) => acc + item.rating, 0);
    const useReportedBaseline = baselineReportedCount > 0 && baseRating > 0;
    const baselineWeight = useReportedBaseline ? baselineReportedCount : baselineVisibleCount;
    const baselineSum = useReportedBaseline
      ? baseRating * baselineReportedCount
      : baselineDisplayItems.reduce((acc, item) => acc + item.rating, 0);
    const denom = serverCount + baselineWeight;
    const averageRating = denom > 0 ? Math.round(((serverSum + baselineSum) / denom) * 10) / 10 : 0;

    return { count: totalCount, averageRating };
  }, [serverDisplayItems, baselineDisplayItems, product.reviewsCount, product.rating]);

  useEffect(() => {
    if (!onFeedbackSummaryChange) return;
    onFeedbackSummaryChange({
      count: summary.count,
      averageRating: summary.averageRating,
    });
  }, [onFeedbackSummaryChange, summary.count, summary.averageRating]);

  const filteredReviews = useMemo(() => {
    return combinedReviews.filter((r) => {
      if (selectedStar !== null && r.rating !== selectedStar) return false;
      const variantOk =
        selectedVariantFilter === "all" ||
        r.variantName?.toLowerCase().includes(selectedVariantFilter.toLowerCase());
      if (!variantOk) return false;
      if (selectedTopic === "All") return true;
      const text = `${r.title} ${r.comment}`.toLowerCase();
      if (selectedTopic === "Value for money") {
        return (
          text.includes("cost") ||
          text.includes("value") ||
          text.includes("price") ||
          text.includes("worth") ||
          text.includes("fraction")
        );
      }
      if (selectedTopic === "Delivery") {
        return (
          text.includes("arriv") ||
          text.includes("deliver") ||
          text.includes("packag") ||
          text.includes("install") ||
          text.includes("setup") ||
          text.includes("schedule")
        );
      }
      if (selectedTopic === "Comfort") {
        return (
          text.includes("comfort") ||
          text.includes("ergonom") ||
          text.includes("soft") ||
          text.includes("cushion") ||
          text.includes("support")
        );
      }
      return (
        text.includes("quality") ||
        text.includes("finish") ||
        text.includes("flawless") ||
        text.includes("craft") ||
        text.includes("sturdy") ||
        text.includes("solid")
      );
    });
  }, [combinedReviews, selectedStar, selectedVariantFilter, selectedTopic]);

  const starBreakdown = useMemo(() => {
    const counts: Record<1 | 2 | 3 | 4 | 5, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    combinedReviews.forEach((r) => {
      const star = Math.max(1, Math.min(5, Math.round(r.rating))) as 1 | 2 | 3 | 4 | 5;
      counts[star] += 1;
    });
    const total = combinedReviews.length;
    if (total === 0) {
      return { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    }
    return {
      5: Math.round((counts[5] / total) * 100),
      4: Math.round((counts[4] / total) * 100),
      3: Math.round((counts[3] / total) * 100),
      2: Math.round((counts[2] / total) * 100),
      1: Math.round((counts[1] / total) * 100),
    };
  }, [combinedReviews]);

  const handleHelpfulClick = (reviewId: string, initialCount: number) => {
    if (userVoted[reviewId]) return;
    setUserVoted((prev) => ({ ...prev, [reviewId]: true }));
    setHelpfulVotes((prev) => ({
      ...prev,
      [reviewId]: (prev[reviewId] ?? initialCount) + 1,
    }));
    if (auth.currentUser?.emailVerified) {
      void toggleFeedbackHelpfulVoteInFirestore(auth.currentUser, reviewId).catch(() => {});
    }
  };

  const handleSubmitFeedback = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError("");
    setSubmitSuccess("");

    const formInput = {
      customerName,
      customerRole,
      companyName,
      designId: product.id,
      designName: product.title,
      rating,
      comment,
      showOnHome: true,
    };

    const validationError = validateCustomerFeedbackForm(formInput);
    if (validationError) {
      setFormError(validationError);
      return;
    }

    try {
      setSubmitting(true);
      const payload = buildCustomerFeedbackPayload(formInput, 0);
      await AxiosConfig.post("/feedback/createFeedback", {
        ...payload,
        Customer: {
          Cus_Name: payload.Customer.Cus_Name,
          Cus_CompanyName: payload.Customer.Cus_CompanyName,
          ...(payload.Customer.Cus_Role ? { Cus_Role: payload.Customer.Cus_Role } : {}),
        },
      });
      if (auth.currentUser?.emailVerified) {
        void saveFeedbackToFirestore(auth.currentUser, {
          productId: String(product.id),
          authorName: customerName.trim() || auth.currentUser.displayName || "Customer",
          rating,
          comment: comment.trim(),
        }).catch(() => {});
      }
      setComment("");
      setCustomerRole("");
      setCompanyName("");
      setRating(5);
      setHoverRating(null);
      setFormOpen(false);
      setSelectedStar(null);
      setSelectedTopic("All");
      setSelectedVariantFilter("all");
      setSubmitSuccess("Thank you. Your customer feedback has been published below.");
      await fetchProductFeedback();
    } catch {
      setFormError("Could not submit your feedback right now. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const activeStarDisplay = hoverRating ?? rating;
  const hasActiveFilters =
    selectedStar !== null || selectedTopic !== "All" || selectedVariantFilter !== "all";

  return (
    <section
      id="reviews-section"
      aria-label="Customer feedback"
      className="w-full pt-8 border-t border-slate-200 space-y-8"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Rating Summary, Interactive Star Histogram & CTA */}
        <div className="lg:col-span-4 space-y-4">
          <div className="space-y-2">
            <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 m-0">
              Customer feedback
            </h2>

            <div className="flex items-center gap-2">
              <div className="flex items-center text-amber-400" aria-hidden="true">
                {[1, 2, 3, 4, 5].map((star) => (
                  <FiStar
                    key={star}
                    className={`text-base ${
                      summary.count > 0 && star <= Math.round(summary.averageRating)
                        ? "fill-amber-400 text-amber-400"
                        : "text-slate-200"
                    }`}
                  />
                ))}
              </div>
              <span className="text-base font-extrabold text-slate-900 tabular-nums">
                {summary.count > 0 ? `${summary.averageRating.toFixed(1)} out of 5` : "No ratings yet"}
              </span>
            </div>

            <p className="text-xs text-slate-500 m-0 tabular-nums">
              {summary.count} customer {summary.count === 1 ? "rating" : "ratings"}
              {serverDisplayItems.length > 0
                ? ` · ${serverDisplayItems.length} recent ${
                    serverDisplayItems.length === 1 ? "submission" : "submissions"
                  }`
                : ""}
            </p>
          </div>

          <div className="space-y-1.5 text-xs">
            {[5, 4, 3, 2, 1].map((star) => {
              const pct = starBreakdown[star as 1 | 2 | 3 | 4 | 5];
              const isSelected = selectedStar === star;
              return (
                <button
                  key={star}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setSelectedStar((prev) => (prev === star ? null : star))}
                  className={`w-full flex items-center gap-2.5 py-1 px-1.5 rounded-md border bg-transparent cursor-pointer transition-colors ${
                    isSelected
                      ? "border-[#0e4b5d] bg-teal-50/50"
                      : "border-transparent hover:bg-slate-50"
                  }`}
                >
                  <span className="w-11 text-left text-[#0e4b5d] font-semibold shrink-0 whitespace-nowrap">
                    {star} star
                  </span>
                  <span className="flex-1 h-4 bg-slate-100 rounded border border-slate-200 overflow-hidden block">
                    <svg
                      viewBox="0 0 100 10"
                      preserveAspectRatio="none"
                      aria-hidden="true"
                      className="w-full h-full block"
                    >
                      <rect
                        x="0"
                        y="0"
                        width={pct}
                        height="10"
                        rx="1.5"
                        className={isSelected ? "fill-[#0e4b5d]" : "fill-[#c85a32]"}
                      />
                    </svg>
                  </span>
                  <span className="w-9 text-right text-[#0e4b5d] font-semibold tabular-nums shrink-0">
                    {pct}%
                  </span>
                </button>
              );
            })}
          </div>

          <div className="pt-2 border-t border-slate-200 space-y-2.5">
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-slate-900 m-0">Share your experience</h3>
              <p className="text-xs text-slate-600 m-0 leading-relaxed">
                Tell other shoppers how the {product.title} looks, fits, and performs.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setFormError("");
                setSubmitSuccess("");
                setFormOpen((prev) => !prev);
              }}
              aria-expanded={formOpen}
              className="w-full inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2 rounded-lg bg-[#0e4b5d] hover:bg-[#0b3b49] text-white text-xs font-semibold border-0 cursor-pointer whitespace-nowrap transition-colors"
            >
              {formOpen ? <FiX aria-hidden="true" /> : <FiEdit3 aria-hidden="true" />}
              <span>{formOpen ? "Close feedback form" : "Write customer feedback"}</span>
            </button>
          </div>

          <div className="space-y-1.5">
            <button
              type="button"
              onClick={() => setHowRatingsOpen((v) => !v)}
              className="text-xs font-semibold text-[#0e4b5d] hover:underline bg-transparent border-0 cursor-pointer p-0"
            >
              {howRatingsOpen ? "Hide how ratings work" : "How customer feedback and ratings work"}
            </button>
            {howRatingsOpen && (
              <p className="text-[11px] text-slate-600 bg-slate-50 p-2.5 rounded-lg border border-slate-200 m-0 leading-relaxed">
                Ratings combine published customer submissions with showroom and online store feedback. Our team reviews submissions to keep product pages helpful and accurate.
              </p>
            )}
          </div>
        </div>

        {/* Right: Feedback Form, Summary, Filters & Feedback List */}
        <div className="lg:col-span-8 space-y-5">
          {submitSuccess && (
            <div
              role="status"
              className="flex items-start gap-2.5 p-3.5 rounded-xl border border-emerald-200 bg-emerald-50/70 text-xs text-emerald-900"
            >
              <FiCheckCircle className="text-base text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
              <span className="font-medium leading-relaxed">{submitSuccess}</span>
            </div>
          )}

          {formOpen && (
            <form
              onSubmit={handleSubmitFeedback}
              noValidate
              className="rounded-2xl border border-slate-200 bg-slate-50/60 p-5 sm:p-6 space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-sm sm:text-base font-extrabold text-slate-900 m-0">
                    Write customer feedback
                  </h3>
                  <p className="text-xs text-slate-600 mt-0.5 mb-0">
                    Reviewing {product.title}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  aria-label="Close feedback form"
                  className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 bg-transparent border-0 cursor-pointer"
                >
                  <FiX className="text-base" />
                </button>
              </div>

              <div className="space-y-1.5">
                <span className="block text-xs font-bold text-slate-800">Overall rating</span>
                <div className="flex items-center gap-1" role="radiogroup" aria-label="Star rating">
                  {[1, 2, 3, 4, 5].map((star) => {
                    const filled = star <= activeStarDisplay;
                    return (
                      <button
                        key={star}
                        type="button"
                        role="radio"
                        aria-checked={rating === star}
                        aria-label={`${star} ${star === 1 ? "star" : "stars"}`}
                        onMouseEnter={() => setHoverRating(star)}
                        onMouseLeave={() => setHoverRating(null)}
                        onClick={() => setRating(star)}
                        className="p-1 bg-transparent border-0 cursor-pointer transition-transform hover:scale-110"
                      >
                        <FiStar
                          className={`text-xl ${
                            filled ? "fill-amber-400 text-amber-400" : "text-slate-300"
                          }`}
                        />
                      </button>
                    );
                  })}
                  <span className="ml-2 text-xs font-semibold text-slate-700 tabular-nums">
                    {activeStarDisplay} / 5
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label
                    htmlFor="product-feedback-name"
                    className="block text-xs font-bold text-slate-800 mb-1"
                  >
                    Name *
                  </label>
                  <input
                    id="product-feedback-name"
                    type="text"
                    required
                    maxLength={MAX_FEEDBACK_NAME_LENGTH}
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Your name"
                    className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0e4b5d]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="product-feedback-role"
                    className="block text-xs font-bold text-slate-800 mb-1"
                  >
                    Role / Title
                  </label>
                  <input
                    id="product-feedback-role"
                    type="text"
                    maxLength={MAX_FEEDBACK_ROLE_LENGTH}
                    value={customerRole}
                    onChange={(e) => setCustomerRole(e.target.value)}
                    placeholder="Homeowner, Architect"
                    className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0e4b5d]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="product-feedback-company"
                    className="block text-xs font-bold text-slate-800 mb-1"
                  >
                    Company / City
                  </label>
                  <input
                    id="product-feedback-company"
                    type="text"
                    maxLength={MAX_FEEDBACK_COMPANY_LENGTH}
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="Optional"
                    className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0e4b5d]"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label
                    htmlFor="product-feedback-comment"
                    className="block text-xs font-bold text-slate-800"
                  >
                    Your feedback *
                  </label>
                  <span className="text-[11px] text-slate-500 tabular-nums">
                    {comment.length} / {MAX_FEEDBACK_COMMENT_LENGTH}
                  </span>
                </div>
                <textarea
                  id="product-feedback-comment"
                  rows={4}
                  required
                  maxLength={MAX_FEEDBACK_COMMENT_LENGTH}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Share details about the finish, comfort, delivery, or how it fits your space..."
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-200 bg-white text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0e4b5d] resize-y"
                />
              </div>

              {formError && (
                <p role="alert" className="text-xs font-medium text-rose-700 m-0">
                  {formError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer whitespace-nowrap"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-lg border-0 bg-[#0e4b5d] hover:bg-[#0b3b49] text-white text-xs font-semibold cursor-pointer whitespace-nowrap disabled:opacity-60 transition-colors"
                >
                  {submitting ? "Submitting..." : "Submit feedback"}
                </button>
              </div>
            </form>
          )}

          <div className="space-y-3 pb-4 border-b border-slate-200">
            <h3 className="text-base font-extrabold text-slate-900 m-0">Customers say</h3>
            <p className="text-xs sm:text-sm text-slate-700 leading-relaxed m-0">
              {summary.count > 0
                ? `Customers highlight the build quality, finish, and everyday comfort of the ${product.title}. Many note that it matches the photos and feels sturdy for daily use.`
                : `No customer feedback yet for the ${product.title}. Be the first to share how it looks and feels in your space.`}
            </p>
            <div className="pt-1">
              <div className="flex items-center justify-between gap-2 mb-2 flex-wrap">
                <span className="text-xs font-bold text-slate-800">
                  Filter feedback by topic
                  {selectedStar !== null ? ` · Showing ${selectedStar}-star only` : ""}
                </span>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedStar(null);
                      setSelectedTopic("All");
                      setSelectedVariantFilter("all");
                    }}
                    className="text-xs font-semibold text-[#0e4b5d] hover:underline bg-transparent border-0 p-0 cursor-pointer"
                  >
                    Clear filters
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                {REVIEW_TOPICS.map((topic) => (
                  <button
                    key={topic}
                    type="button"
                    onClick={() => setSelectedTopic(topic)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold border cursor-pointer whitespace-nowrap transition-colors ${
                      selectedTopic === topic
                        ? "bg-[#0e4b5d] text-white border-[#0e4b5d]"
                        : "bg-slate-50 text-slate-700 border-slate-200 hover:border-[#0e4b5d]"
                    }`}
                  >
                    {topic}
                  </button>
                ))}

                {product.variants.length > 1 && (
                  <select
                    aria-label="Filter feedback by product option"
                    value={selectedVariantFilter}
                    onChange={(e) => setSelectedVariantFilter(e.target.value)}
                    className="ml-auto px-3 py-1 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 cursor-pointer"
                  >
                    <option value="all">All options ({combinedReviews.length})</option>
                    {product.variants.map((v) => (
                      <option key={v.id} value={v.colorName || v.name}>
                        {v.colorName || v.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>
          </div>

          {/* Feedback Cards */}
          <div className="space-y-5">
            {loadingFeedback && combinedReviews.length === 0 ? (
              <p className="text-xs text-slate-500 m-0 py-4">Loading customer feedback...</p>
            ) : filteredReviews.length === 0 ? (
              <div className="p-5 rounded-xl border border-dashed border-slate-300 space-y-2">
                <p className="text-xs text-slate-600 m-0">
                  {hasActiveFilters
                    ? "No customer feedback matches the selected filter yet."
                    : "No customer feedback has been posted for this item yet."}
                </p>
                {hasActiveFilters ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedStar(null);
                      setSelectedTopic("All");
                      setSelectedVariantFilter("all");
                    }}
                    className="text-xs font-semibold text-[#0e4b5d] hover:underline bg-transparent border-0 p-0 cursor-pointer"
                  >
                    Show all feedback
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setFormOpen(true)}
                    className="text-xs font-semibold text-[#0e4b5d] hover:underline bg-transparent border-0 p-0 cursor-pointer"
                  >
                    Be the first to write feedback
                  </button>
                )}
              </div>
            ) : (
              filteredReviews.map((review) => {
                const currentHelpful = helpfulVotes[review.id] ?? review.helpfulCount;
                const hasVoted = Boolean(userVoted[review.id]);

                return (
                  <article
                    key={review.id}
                    className="pb-5 border-b border-slate-200 last:border-b-0 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-3 flex-wrap">
                      <div className="flex items-center gap-2.5 min-w-0">
                        {review.avatarUrl ? (
                          <img
                            src={review.avatarUrl}
                            alt={review.author}
                            referrerPolicy="no-referrer"
                            className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0"
                          />
                        ) : (
                          <span
                            aria-hidden="true"
                            className="w-8 h-8 rounded-full bg-slate-100 border border-slate-200 text-slate-700 text-[11px] font-bold inline-flex items-center justify-center shrink-0"
                          >
                            {getInitials(review.author)}
                          </span>
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-slate-900 text-xs sm:text-sm">
                              {review.author}
                            </span>
                            {review.verifiedLabel && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#c85a32]">
                                <FiCheck className="text-xs" aria-hidden="true" />
                                <span>{review.verifiedLabel}</span>
                              </span>
                            )}
                          </div>
                          {review.subtitle && (
                            <div className="text-[11px] text-slate-500 truncate">
                              {review.subtitle}
                            </div>
                          )}
                        </div>
                      </div>
                      <span className="text-[11px] text-slate-500 tabular-nums shrink-0">
                        {review.dateLabel}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 text-xs flex-wrap">
                      <div
                        className="flex items-center text-amber-400"
                        aria-label={`Rated ${review.rating} out of 5`}
                      >
                        {[1, 2, 3, 4, 5].map((s) => (
                          <FiStar
                            key={s}
                            aria-hidden="true"
                            className={`text-xs ${
                              s <= review.rating
                                ? "fill-amber-400 text-amber-400"
                                : "text-slate-200"
                            }`}
                          />
                        ))}
                      </div>
                      {review.title && (
                        <h4 className="text-xs sm:text-sm font-bold text-slate-900 m-0">
                          {review.title}
                        </h4>
                      )}
                    </div>

                    {review.variantName && (
                      <div className="text-[11px] text-slate-500">
                        Option: {review.variantName}
                      </div>
                    )}

                    <p className="text-xs sm:text-[13px] text-slate-700 leading-relaxed m-0 whitespace-pre-line">
                      {review.comment}
                    </p>

                    {review.images.length > 0 && (
                      <div className="flex items-center gap-2 flex-wrap pt-1">
                        {review.images.map((imgUrl, idx) => (
                          <img
                            key={`${review.id}-img-${idx}`}
                            src={imgUrl}
                            alt={`Customer photo ${idx + 1} from ${review.author}`}
                            referrerPolicy="no-referrer"
                            loading="lazy"
                            className="w-16 h-16 rounded-lg object-cover border border-slate-200"
                          />
                        ))}
                      </div>
                    )}

                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={() => handleHelpfulClick(review.id, review.helpfulCount)}
                        disabled={hasVoted}
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors tabular-nums ${
                          hasVoted
                            ? "bg-teal-50 text-[#0e4b5d] border-teal-200"
                            : "bg-white text-slate-600 hover:bg-slate-50 border-slate-300"
                        }`}
                      >
                        <FiThumbsUp className="text-[11px]" aria-hidden="true" />
                        <span>Helpful ({currentHelpful})</span>
                      </button>
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Customer Q&A Section */}
      {qaItems.length > 0 && (
        <div className="pt-5 border-t border-slate-200 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2 m-0">
              <FiHelpCircle className="text-[#0e4b5d]" aria-hidden="true" />
              <span>Customer questions &amp; answers</span>
            </h3>
            <span className="text-xs text-slate-500 tabular-nums">{qaItems.length} answered</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {qaItems.map((qa) => (
              <div
                key={qa.id}
                className="p-3.5 rounded-xl bg-slate-50/70 border border-slate-200 space-y-1 text-xs"
              >
                <div className="font-bold text-slate-900">Q: {qa.question}</div>
                <p className="text-slate-700 m-0">
                  <strong>A:</strong> {qa.answer}
                </p>
                <div className="text-[11px] text-slate-500">
                  {qa.askedBy} · Answered by {qa.answeredBy}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
