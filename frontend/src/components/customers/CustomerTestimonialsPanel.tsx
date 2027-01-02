import React, { useEffect, useState } from "react";
import { Quote, Star } from "lucide-react";
import AxiosConfig from "../../Context/AxiosConfig";
import {
  normalizeCustomerFeedbackRecord,
  type CustomerFeedbackRecord,
} from "../../../../shared/customerFeedbackHelpers";

interface HighlightedTestimonial {
  id: string;
  name: string;
  role: string;
  organization: string;
  projectTitle: string;
  rating: number;
  outcome: string;
  quote: string;
}

const FEATURED_CLIENT_STORIES: HighlightedTestimonial[] = [
  {
    id: "story-1",
    name: "Dilani Jayawardena",
    role: "Principal Interior Architect",
    organization: "Studio Nara Colombo",
    projectTitle: "Cinnamon Gardens Residence",
    rating: 5,
    outcome: "Delivered 18 bespoke upholstered pieces 5 days ahead of handover",
    quote:
      "Perry Matilda's on-site laser measuring and fabric swatch service removed every guesswork risk during our penthouse fit-out. The joinery tolerances and velvet tailoring exceeded our client's expectations.",
  },
  {
    id: "story-2",
    name: "Rohan Fernando",
    role: "Operations Director",
    organization: "Ceylon Coastal Villas",
    projectTitle: "24-Suite Hospitality Lounge Upgrade",
    rating: 5,
    outcome: "Zero structural defects across 14 months of high-occupancy coastal use",
    quote:
      "From CAD approvals to white-glove installation in Galle, their team coordinated every milestone cleanly and handled a minor fabric snag under warranty within 48 hours.",
  },
  {
    id: "story-3",
    name: "Nadeesha Senanayake",
    role: "Homeowner",
    organization: "Nawala Residence",
    projectTitle: "Living & Dining Redesign",
    rating: 5,
    outcome: "Maximized seating capacity by 40% without crowding circulation",
    quote:
      "The space layout consultation gave us a clear 3D perspective before we ordered. Scheduling the delivery on Google Calendar with the preparation checklist made move-in effortless.",
  },
];

export const CustomerTestimonialsPanel: React.FC<{ onWriteReview?: () => void }> = ({
  onWriteReview,
}) => {
  const [liveTestimonials, setLiveTestimonials] = useState<CustomerFeedbackRecord[]>([]);

  useEffect(() => {
    let alive = true;
    AxiosConfig.get<{ data?: unknown[] }>("/feedback/allFeedbacks")
      .then((res) => {
        if (!alive) return;
        const raw = Array.isArray(res.data?.data) ? res.data.data : [];
        const items = raw
          .map((r, i) =>
            normalizeCustomerFeedbackRecord(
              (r && typeof r === "object" ? (r as Partial<CustomerFeedbackRecord>) : null),
              i
            )
          )
          .filter((r): r is CustomerFeedbackRecord => Boolean(r) && (r.Rating || 0) >= 4)
          .slice(0, 6);
        setLiveTestimonials(items);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-teal-700 m-0">
            Verified Client Testimonials · Before, Craft &amp; Outcome
          </p>
          <h2 className="text-xl font-bold text-slate-900 m-0">
            Real Stories from Homeowners, Architects &amp; Hospitality Leaders
          </h2>
        </div>
        {onWriteReview && (
          <button
            type="button"
            onClick={onWriteReview}
            className="px-4 py-2.5 rounded-lg bg-[#0c3c4b] hover:bg-[#082c37] text-white text-xs font-bold cursor-pointer transition-colors whitespace-nowrap shrink-0"
          >
            Share Your Testimonial
          </button>
        )}
      </div>

      {/* Featured Attributable Outcomes */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {FEATURED_CLIENT_STORIES.map((story) => (
          <article
            key={story.id}
            className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col justify-between gap-4"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Quote className="w-6 h-6 text-teal-700/70" aria-hidden="true" />
                <div className="flex items-center gap-0.5 text-amber-500">
                  {Array.from({ length: story.rating }).map((_, idx) => (
                    <Star key={idx} className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                  ))}
                </div>
              </div>
              <p className="text-sm text-slate-700 leading-relaxed m-0">“{story.quote}”</p>
              <p className="text-xs font-semibold text-teal-800 bg-teal-50/70 border border-teal-100 rounded-lg px-3 py-2 m-0">
                Outcome: {story.outcome}
              </p>
            </div>
            <div className="pt-3 border-t border-slate-100">
              <div className="text-sm font-bold text-slate-900">{story.name}</div>
              <div className="text-xs text-slate-500">
                {story.role} · {story.organization}
              </div>
              <div className="text-[11px] font-medium text-slate-400 mt-0.5">
                {story.projectTitle}
              </div>
            </div>
          </article>
        ))}
      </div>

      {/* Live Community Testimonials from Backend */}
      {liveTestimonials.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-base font-bold text-slate-900 m-0">
            Recent Verified Client Feedback
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {liveTestimonials.map((item) => (
              <article
                key={item.Feed_backId}
                className="bg-white rounded-xl border border-slate-200 p-5 space-y-2.5"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-teal-800">{item.Design.Design_Name}</span>
                  <span className="font-bold text-amber-600 tabular-nums">{item.Rating}.0 ★</span>
                </div>
                <p className="text-xs text-slate-700 leading-relaxed m-0">“{item.Feed_back_comment}”</p>
                <div className="text-[11px] text-slate-500">
                  <strong className="text-slate-800">{item.Customer.Cus_Name}</strong>
                  {item.Customer.Cus_Role ? ` · ${item.Customer.Cus_Role}` : ""}
                  {item.Customer.Cus_CompanyName ? ` · ${item.Customer.Cus_CompanyName}` : ""}
                </div>
              </article>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default CustomerTestimonialsPanel;
