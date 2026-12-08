import React, { useState, useMemo } from "react";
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

export default function UnifiedReviewsAndQA({ product }: UnifiedReviewsAndQAProps) {
  const [selectedVariantFilter, setSelectedVariantFilter] = useState("all");
  const [helpfulVotes, setHelpfulVotes] = useState<Record<string, number>>({});
  const [userVoted, setUserVoted] = useState<Record<string, boolean>>({});

  const reviews = useMemo(() => product.reviews || [], [product.reviews]);
  const qaItems = useMemo(() => product.qaItems || [], [product.qaItems]);

  // Filter reviews by variant
  const filteredReviews = useMemo(() => {
    if (selectedVariantFilter === "all") return reviews;
    return reviews.filter((r) => r.variantName?.toLowerCase().includes(selectedVariantFilter.toLowerCase()));
  }, [reviews, selectedVariantFilter]);

  // Star breakdown calculation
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
    <div id="reviews-section" className="w-full p-6 sm:p-8 rounded-3xl bg-white border border-slate-200/90 shadow-xs flex flex-col gap-8">
      {/* 1. Header & Star Distribution Section */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-8 pb-6 border-b border-slate-200">
        <div className="flex flex-col gap-2 max-w-sm">
          <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
            Verified Customer Feedback
          </span>
          <div className="flex items-baseline gap-3">
            <span className="text-4xl sm:text-5xl font-black text-slate-900">
              {product.rating.toFixed(1)}
            </span>
            <div className="flex flex-col">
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
              <span className="text-xs text-slate-500 font-semibold mt-0.5">
                Based on {product.reviewsCount} verified purchases
              </span>
            </div>
          </div>
        </div>

        {/* 5-Star to 1-Star Progress Bars */}
        <div className="flex-1 max-w-md flex flex-col gap-1.5 text-xs">
          {[5, 4, 3, 2, 1].map((star) => {
            const pct = starBreakdown[star as 1 | 2 | 3 | 4 | 5];
            return (
              <div key={star} className="flex items-center gap-2">
                <span className="w-12 text-slate-600 font-bold">{star} stars</span>
                <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-amber-400 rounded-full transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <span className="w-10 text-right text-slate-400 font-semibold">{pct}%</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* 2. Variant Filter Dropdown */}
      {product.variants.length > 1 && (
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2 text-xs">
            <span className="font-bold text-slate-600">Filter reviews by variant:</span>
            <select
              value={selectedVariantFilter}
              onChange={(e) => setSelectedVariantFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-800 font-bold focus:outline-none cursor-pointer"
            >
              <option value="all">All Variants ({reviews.length})</option>
              {product.variants.map((v) => (
                <option key={v.id} value={v.colorName || v.name}>
                  {v.colorName || v.name}
                </option>
              ))}
            </select>
          </div>

          <span className="text-xs text-slate-400">
            Showing {filteredReviews.length} of {reviews.length} reviews
          </span>
        </div>
      )}

      {/* 3. Review List */}
      <div className="flex flex-col gap-5">
        {filteredReviews.map((review) => {
          const currentHelpful = helpfulVotes[review.id] ?? review.helpfulCount;
          const hasVoted = userVoted[review.id];

          return (
            <div
              key={review.id}
              className="p-5 rounded-2xl bg-slate-50/70 border border-slate-200 flex flex-col gap-2.5"
            >
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-900 text-sm">{review.author}</span>
                  {review.verifiedPurchase && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                      <FiCheck className="text-xs" /> Verified Purchase
                    </span>
                  )}
                </div>
                <span className="text-xs text-slate-400 font-medium">{review.date}</span>
              </div>

              {/* Star Rating & Variant */}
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
                {review.variantName && (
                  <span className="text-slate-500 font-medium">· Variant: {review.variantName}</span>
                )}
              </div>

              <h4 className="text-sm font-extrabold text-slate-900 mt-0.5">{review.title}</h4>
              <p className="text-xs text-slate-600 leading-relaxed">{review.comment}</p>

              {/* Helpful Vote Counter */}
              <div className="flex items-center justify-between pt-2 border-t border-slate-200/60 mt-1">
                <button
                  type="button"
                  onClick={() => handleHelpfulClick(review.id, review.helpfulCount)}
                  disabled={hasVoted}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                    hasVoted
                      ? "bg-teal-50 text-teal-800 border-teal-200"
                      : "bg-white text-slate-600 hover:text-slate-900 border-slate-200"
                  }`}
                >
                  <FiThumbsUp className="text-xs" />
                  <span>{hasVoted ? "Voted Helpful" : "Found this helpful"} ({currentHelpful})</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* 4. Customer Q&A Section */}
      {qaItems.length > 0 && (
        <div className="flex flex-col gap-4 pt-6 border-t border-slate-200">
          <div className="flex items-center justify-between">
            <h4 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <FiHelpCircle className="text-[#0e4b5d]" />
              <span>Customer Questions &amp; Answers</span>
            </h4>
            <span className="text-xs text-slate-500">{qaItems.length} answered</span>
          </div>

          <div className="flex flex-col gap-3">
            {qaItems.map((qa) => (
              <div key={qa.id} className="p-4 rounded-2xl bg-white border border-slate-200 flex flex-col gap-1.5 text-xs">
                <span className="font-bold text-slate-900">
                  Q: {qa.question}
                </span>
                <p className="text-slate-600 pl-4 border-l-2 border-[#0e4b5d]/40">
                  <strong className="text-slate-800">A:</strong> {qa.answer}
                </p>
                <div className="flex items-center gap-2 text-[10px] text-slate-400 pt-1">
                  <span>Asked by {qa.askedBy}</span>
                  <span>·</span>
                  <span>Answered by {qa.answeredBy}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
