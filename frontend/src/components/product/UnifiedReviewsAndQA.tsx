import { useMemo, useState } from "react";
import {
  FiCheck,
  FiHelpCircle,
  FiStar,
  FiThumbsUp,
} from "react-icons/fi";
import type { UnifiedProduct } from "../../../../shared/unifiedProductTypes";

interface UnifiedReviewsAndQAProps {
  product: UnifiedProduct;
}

const REVIEW_TOPICS = ["All", "Quality", "Value for money", "Comfort", "Delivery"];

export default function UnifiedReviewsAndQA({ product }: UnifiedReviewsAndQAProps) {
  const [selectedVariantFilter, setSelectedVariantFilter] = useState("all");
  const [selectedTopic, setSelectedTopic] = useState("All");
  const [helpfulVotes, setHelpfulVotes] = useState<Record<string, number>>({});
  const [userVoted, setUserVoted] = useState<Record<string, boolean>>({});
  const [howRatingsOpen, setHowRatingsOpen] = useState(false);

  const reviews = useMemo(() => product.reviews || [], [product.reviews]);
  const qaItems = useMemo(() => product.qaItems || [], [product.qaItems]);

  const filteredReviews = useMemo(() => {
    return reviews.filter((r) => {
      const variantOk =
        selectedVariantFilter === "all" ||
        r.variantName?.toLowerCase().includes(selectedVariantFilter.toLowerCase());
      if (!variantOk) return false;
      if (selectedTopic === "All") return true;
      const text = `${r.title} ${r.comment}`.toLowerCase();
      if (selectedTopic === "Value for money") {
        return text.includes("cost") || text.includes("value") || text.includes("price") || text.includes("fraction");
      }
      if (selectedTopic === "Delivery") {
        return text.includes("arriv") || text.includes("deliver") || text.includes("packag") || text.includes("setup");
      }
      if (selectedTopic === "Comfort") {
        return text.includes("comfort") || text.includes("ergonom") || text.includes("soft");
      }
      return text.includes("quality") || text.includes("finish") || text.includes("flawless") || text.includes("craft");
    });
  }, [reviews, selectedVariantFilter, selectedTopic]);

  const starBreakdown = useMemo(() => {
    const counts = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    reviews.forEach((r) => {
      const star = Math.max(1, Math.min(5, Math.round(r.rating))) as 1 | 2 | 3 | 4 | 5;
      counts[star] = (counts[star] || 0) + 1;
    });
    const total = reviews.length || 1;
    return {
      5: Math.round((counts[5] / total) * 100),
      4: Math.round((counts[4] / total) * 100),
      3: Math.round((counts[3] / total) * 100),
      2: Math.round((counts[2] / total) * 100),
      1: Math.round((counts[1] / total) * 100),
    };
  }, [reviews]);

  const handleHelpfulClick = (reviewId: string, initialCount: number) => {
    if (userVoted[reviewId]) return;
    setUserVoted((prev) => ({ ...prev, [reviewId]: true }));
    setHelpfulVotes((prev) => ({
      ...prev,
      [reviewId]: (prev[reviewId] ?? initialCount) + 1,
    }));
  };

  return (
    <section id="reviews-section" className="w-full pt-6 border-t border-slate-200 space-y-8">
      {/* Top 2-Column Reviews Summary: Left Star Bars, Right "Customers say" + Topic Pills */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Rating & Histogram */}
        <div className="lg:col-span-4 space-y-3">
          <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 m-0">
            Customer reviews
          </h2>

          <div className="flex items-center gap-2">
            <div className="flex items-center text-amber-400">
              {[1, 2, 3, 4, 5].map((star) => (
                <FiStar
                  key={star}
                  className={`text-base ${
                    star <= Math.round(product.rating)
                      ? "fill-amber-400 text-amber-400"
                      : "text-slate-200"
                  }`}
                />
              ))}
            </div>
            <span className="text-base font-extrabold text-slate-900">
              {product.rating.toFixed(1)} out of 5
            </span>
          </div>

          <p className="text-xs text-slate-500 m-0">
            {product.reviewsCount} customer ratings
          </p>

          <div className="space-y-1.5 pt-1 text-xs">
            {[5, 4, 3, 2, 1].map((star) => {
              const pct = starBreakdown[star as 1 | 2 | 3 | 4 | 5];
              return (
                <div key={star} className="flex items-center gap-2.5">
                  <span className="w-11 text-[#0e4b5d] font-semibold shrink-0">{star} star</span>
                  <div className="flex-1 h-4 bg-slate-100 rounded border border-slate-200 overflow-hidden">
                    <div
                      className="h-full bg-[#c85a32] transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="w-9 text-right text-[#0e4b5d] font-semibold">{pct}%</span>
                </div>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setHowRatingsOpen((v) => !v)}
            className="text-xs font-semibold text-[#0e4b5d] hover:underline bg-transparent border-0 cursor-pointer p-0"
          >
            {howRatingsOpen ? "Hide how ratings work" : "How customer reviews and ratings work"}
          </button>
          {howRatingsOpen && (
            <p className="text-[11px] text-slate-600 bg-slate-50 p-2.5 rounded-lg border border-slate-200 m-0">
              Ratings come from verified customer orders across our showroom and online store.
            </p>
          )}
        </div>

        {/* Right: Customers say + Topic Pills + Review List */}
        <div className="lg:col-span-8 space-y-5">
          <div className="space-y-2 pb-4 border-b border-slate-200">
            <h3 className="text-base font-extrabold text-slate-900 m-0">Customers say</h3>
            <p className="text-xs sm:text-sm text-slate-700 leading-relaxed m-0">
              Customers like the build quality, smooth finish, and comfort of the {product.title}. Many note that it matches the photos and feels sturdy for everyday use.
            </p>
            <div className="pt-1">
              <span className="text-xs font-bold text-slate-800 block mb-2">
                Select a topic to read reviews
              </span>
              <div className="flex items-center gap-2 flex-wrap">
                {REVIEW_TOPICS.map((topic) => (
                  <button
                    key={topic}
                    type="button"
                    onClick={() => setSelectedTopic(topic)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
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
                    value={selectedVariantFilter}
                    onChange={(e) => setSelectedVariantFilter(e.target.value)}
                    className="ml-auto px-3 py-1 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 cursor-pointer"
                  >
                    <option value="all">All options ({reviews.length})</option>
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

          {/* Review Cards */}
          <div className="space-y-4">
            {filteredReviews.length === 0 ? (
              <p className="text-xs text-slate-500 p-4 rounded-xl border border-dashed border-slate-300">
                No reviews match that filter yet.
              </p>
            ) : (
              filteredReviews.map((review) => {
                const currentHelpful = helpfulVotes[review.id] ?? review.helpfulCount;
                const hasVoted = userVoted[review.id];

                return (
                  <div
                    key={review.id}
                    className="pb-4 border-b border-slate-200 last:border-b-0 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900 text-xs sm:text-sm">
                          {review.author}
                        </span>
                        {review.verifiedPurchase && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#c85a32]">
                            <FiCheck className="text-xs" /> Verified Purchase
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-slate-400">{review.date}</span>
                    </div>

                    <div className="flex items-center gap-2 text-xs">
                      <div className="flex items-center text-amber-400">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <FiStar
                            key={s}
                            className={`text-xs ${
                              s <= review.rating ? "fill-amber-400 text-amber-400" : "text-slate-200"
                            }`}
                          />
                        ))}
                      </div>
                      <h4 className="text-xs sm:text-sm font-bold text-slate-900 m-0">
                        {review.title}
                      </h4>
                    </div>

                    {review.variantName && (
                      <div className="text-[11px] text-slate-500">
                        Option: {review.variantName}
                      </div>
                    )}

                    <p className="text-xs text-slate-700 leading-relaxed m-0">
                      {review.comment}
                    </p>

                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={() => handleHelpfulClick(review.id, review.helpfulCount)}
                        disabled={hasVoted}
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors ${
                          hasVoted
                            ? "bg-teal-50 text-[#0e4b5d] border-teal-200"
                            : "bg-white text-slate-600 hover:bg-slate-50 border-slate-300"
                        }`}
                      >
                        <FiThumbsUp className="text-[11px]" />
                        <span>
                          {hasVoted ? "Helpful" : "Helpful"} ({currentHelpful})
                        </span>
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Customer Q&A Section */}
      {qaItems.length > 0 && (
        <div className="pt-5 border-t border-slate-200 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2 m-0">
              <FiHelpCircle className="text-[#0e4b5d]" />
              <span>Customer questions &amp; answers</span>
            </h3>
            <span className="text-xs text-slate-500">{qaItems.length} answered</span>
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
                <div className="text-[10px] text-slate-400">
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
